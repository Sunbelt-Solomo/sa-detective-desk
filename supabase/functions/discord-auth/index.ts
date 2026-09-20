import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLIENT_ID = Deno.env.get("DISCORD_CLIENT_ID")!;
const CLIENT_SECRET = Deno.env.get("DISCORD_CLIENT_SECRET")!;
const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const ROLE_RANKING = ["officer", "detective", "lead_detective", "admin", "system_admin"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function derivePassword(discordId: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(CLIENT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("discord:" + discordId));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { action, code, redirect_uri } = await req.json();
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

    if (action === "authorize_url") {
      const url = new URL("https://discord.com/api/oauth2/authorize");
      url.searchParams.set("client_id", CLIENT_ID);
      url.searchParams.set("redirect_uri", redirect_uri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("scope", "identify email");
      url.searchParams.set("prompt", "consent");
      return json({ url: url.toString() });
    }

    if (action !== "callback" || !code || !redirect_uri) {
      return json({ error: "Invalid request" }, 400);
    }

    // 1. Exchange the code for a Discord access token
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri,
      }),
    });
    if (!tokenRes.ok) {
      console.error("token exchange failed", await tokenRes.text());
      return json({ error: "Discord sign-in failed. Please try again." }, 400);
    }
    const tokenJson = await tokenRes.json();

    // 2. Identify the Discord user
    const meRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!meRes.ok) return json({ error: "Could not read your Discord account." }, 400);
    const me = await meRes.json();
    const discordId: string = me.id;
    const discordUsername: string = me.global_name || me.username;
    const email: string = me.email || `${discordId}@discord.local`;

    // 3. Load all role mappings and check the user's roles in each mapped server
    const { data: mappings } = await admin.from("discord_role_mappings").select("*");
    const guilds = [...new Set((mappings ?? []).map((m) => m.guild_id))];

    const memberRoles = new Map<string, string[]>();
    const nicknames: string[] = [];
    for (const guildId of guilds) {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members/${discordId}`,
        { headers: { Authorization: `Bot ${BOT_TOKEN}` } },
      );
      if (!res.ok) continue;
      const member = await res.json();
      memberRoles.set(guildId, member.roles ?? []);
      if (member.nick) nicknames.push(member.nick);
    }

    const matched = (mappings ?? []).filter((m) =>
      (memberRoles.get(m.guild_id) ?? []).includes(m.discord_role_id)
    ).sort((a, b) => b.priority - a.priority);

    // 4. Find or create the auth user
    const password = await derivePassword(discordId);
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("*")
      .eq("discord_id", discordId)
      .maybeSingle();

    let userId = existingProfile?.user_id as string | undefined;

    if (!userId) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { discord_id: discordId, full_name: nicknames[0] || discordUsername },
      });
      if (createErr || !created.user) {
        // An account with this email may already exist (e.g. an older password login)
        const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const found = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (!found) {
          console.error("create user failed", createErr);
          return json({ error: "Could not create your account." }, 400);
        }
        userId = found.id;
        await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
      } else {
        userId = created.user.id;
      }
    } else {
      await admin.auth.admin.updateUserById(userId, { password });
    }

    // 5. Resolve department / rank / access level from the matched roles
    const topDepartmentId = matched[0]?.department_id ?? null;
    const deptMatches = matched.filter((m) => m.department_id === topDepartmentId);
    const rankName = deptMatches.find((m) => m.rank_name)?.rank_name ?? null;
    const appRole = deptMatches
      .map((m) => m.app_role)
      .filter(Boolean)
      .sort((a, b) => ROLE_RANKING.indexOf(b!) - ROLE_RANKING.indexOf(a!))[0] ?? null;

    let departmentName = existingProfile?.department ?? "Unassigned";
    if (topDepartmentId) {
      const { data: dept } = await admin
        .from("departments")
        .select("name")
        .eq("id", topDepartmentId)
        .maybeSingle();
      if (dept?.name) departmentName = dept.name;
    }

    const fullName = nicknames[0] || existingProfile?.full_name || discordUsername;

    if (existingProfile) {
      await admin.from("profiles").update({
        discord_username: discordUsername,
        full_name: fullName,
        rank: rankName ?? existingProfile.rank,
        department: departmentName,
        department_id: topDepartmentId ?? existingProfile.department_id,
      }).eq("id", existingProfile.id);
    } else {
      await admin.from("profiles").insert({
        user_id: userId,
        discord_id: discordId,
        discord_username: discordUsername,
        full_name: fullName,
        badge_number: String(Math.floor(100000 + Math.random() * 899999)),
        rank: rankName ?? "Pending",
        department: departmentName,
        department_id: topDepartmentId,
      });
    }

    // 6. Sync access level, never removing a system admin
    const HARDCODED_SYSTEM_ADMIN_DISCORD_IDS = ["290978568140488706"];
    const { data: currentRoles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isSystemAdmin = (currentRoles ?? []).some((r) => r.role === "system_admin");

    if (HARDCODED_SYSTEM_ADMIN_DISCORD_IDS.includes(discordId)) {
      if (!isSystemAdmin) {
        await admin.from("user_roles").delete().eq("user_id", userId);
        await admin.from("user_roles").insert({ user_id: userId, role: "system_admin" });
      }
    } else if (!isSystemAdmin) {
      await admin.from("user_roles").delete().eq("user_id", userId);
      if (appRole) {
        await admin.from("user_roles").insert({ user_id: userId, role: appRole });
      }
    }

    // 7. Issue a session for the app
    const signInRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY },
      body: JSON.stringify({ email, password }),
    });
    if (!signInRes.ok) {
      console.error("session issue failed", await signInRes.text());
      return json({ error: "Could not start your session." }, 400);
    }
    const sessionJson = await signInRes.json();

    return json({
      access_token: sessionJson.access_token,
      refresh_token: sessionJson.refresh_token,
      granted: isSystemAdmin ? "system_admin" : appRole,
      matched_roles: matched.length,
    });
  } catch (e) {
    console.error("discord-auth error", e);
    return json({ error: "Unexpected error during Discord sign-in." }, 500);
  }
});
