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
    const { action, code, redirect_uri, guild_id } = await req.json();
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await admin.auth.getUser(token);
    let isAdmin = false;
    if (userData?.user) {
      const { data } = await admin.rpc("has_role", {
        _user_id: userData.user.id,
        _role: "system_admin",
      });
      isAdmin = !!data;
    }

    if (action === "debug") {
      if (!isAdmin) return json({ error: "Not allowed" }, 403);
      const meRes = await fetch("https://discord.com/api/v10/users/@me", {
        headers: { Authorization: `Bot ${BOT_TOKEN}` },
      });
      const me = meRes.ok ? await meRes.json() : null;
      const guildsRes = await fetch("https://discord.com/api/v10/users/@me/guilds?limit=200", {
        headers: { Authorization: `Bot ${BOT_TOKEN}` },
      });
      const guilds = guildsRes.ok ? await guildsRes.json() : [];
      return json({
        bot_user: me ? { id: me.id, username: me.username } : null,
        bot_client_id: CLIENT_ID,
        guilds: Array.isArray(guilds) ? guilds.map((g: { id: string; name: string }) => ({ id: g.id, name: g.name })) : [],
      });
    }

    if (action === "guild_roles") {
      // Only system admins may browse a server's roles
      if (!userData?.user) return json({ error: "Not authenticated" }, 401);
      if (!isAdmin) return json({ error: "Not allowed" }, 403);

      if (!guild_id || !/^\d{5,25}$/.test(String(guild_id))) {
        return json({ error: "Enter a valid Discord server ID." }, 400);
      }

      const [guildRes, rolesRes] = await Promise.all([
        fetch(`https://discord.com/api/v10/guilds/${guild_id}`, {
          headers: { Authorization: `Bot ${BOT_TOKEN}` },
        }),
        fetch(`https://discord.com/api/v10/guilds/${guild_id}/roles`, {
          headers: { Authorization: `Bot ${BOT_TOKEN}` },
        }),
      ]);

      if (!rolesRes.ok) {
        const detail = await rolesRes.text();
        console.error("guild roles failed", rolesRes.status, detail);
        return json(
          {
            error:
              rolesRes.status === 404 || rolesRes.status === 403
                ? "The bot is not in that server. Invite it first, then try again."
                : "Could not read that server's roles.",
          },
          400,
        );
      }

      const guild = guildRes.ok ? await guildRes.json() : null;
      const roles = (await rolesRes.json()) as Array<{
        id: string;
        name: string;
        position: number;
        managed: boolean;
      }>;

      return json({
        guild_id: String(guild_id),
        guild_name: guild?.name ?? null,
        roles: roles
          .filter((r) => r.name !== "@everyone" && !r.managed)
          .sort((a, b) => b.position - a.position)
          .map((r) => ({ id: r.id, name: r.name })),
      });
    }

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
    const guildNames = new Map<string, string>();
    for (const guildId of guilds) {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members/${discordId}`,
        { headers: { Authorization: `Bot ${BOT_TOKEN}` } },
      );
      if (!res.ok) continue;
      const member = await res.json();
      memberRoles.set(guildId, member.roles ?? []);
      if (member.nick) nicknames.push(member.nick);
      guildNames.set(guildId, member.nick || me.global_name || me.username);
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

    // 4b. A profile may already exist for this user (created by the signup trigger
    // with a default department) without a discord_id — always match on user_id too.
    let profileRow = existingProfile;
    if (!profileRow && userId) {
      const { data } = await admin
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      profileRow = data ?? null;
    }

    // 5. Resolve department / rank / access level from the matched roles
    const topDepartmentId = matched[0]?.department_id ?? null;
    const deptMatches = matched.filter((m) => m.department_id === topDepartmentId);
    const rankName = deptMatches.find((m) => m.rank_name)?.rank_name ?? null;
    const appRole = deptMatches
      .map((m) => m.app_role)
      .filter(Boolean)
      .sort((a, b) => ROLE_RANKING.indexOf(b!) - ROLE_RANKING.indexOf(a!))[0] ?? null;

    let departmentName: string | null = null;
    if (topDepartmentId) {
      const { data: dept } = await admin
        .from("departments")
        .select("name")
        .eq("id", topDepartmentId)
        .maybeSingle();
      departmentName = dept?.name ?? null;
    }

    // Per-department display name = nickname in that department's Discord server
    const deptNames = new Map<string, string>();
    for (const m of matched) {
      if (!deptNames.has(m.department_id) && guildNames.has(m.guild_id)) {
        deptNames.set(m.department_id, guildNames.get(m.guild_id)!);
      }
    }
    for (const [deptId, name] of deptNames) {
      const { data: row } = await admin.from("user_department_badges")
        .select("id").eq("user_id", userId).eq("department_id", deptId).maybeSingle();
      if (row) {
        await admin.from("user_department_badges").update({ display_name: name }).eq("id", row.id);
      } else {
        await admin.from("user_department_badges").insert({
          user_id: userId, department_id: deptId, badge_number: "", display_name: name,
        });
      }
    }

    const fullName = (topDepartmentId && deptNames.get(topDepartmentId)) || nicknames[0] || profileRow?.full_name || discordUsername;

    if (profileRow) {
      await admin.from("profiles").update({
        discord_id: discordId,
        discord_username: discordUsername,
        full_name: fullName,
        rank: rankName ?? profileRow.rank,
        // Discord mappings are the source of truth for department
        department: topDepartmentId
          ? (departmentName ?? profileRow.department)
          : profileRow.department,
        department_id: topDepartmentId ?? profileRow.department_id,
      }).eq("id", profileRow.id);
    } else {
      await admin.from("profiles").insert({
        user_id: userId,
        discord_id: discordId,
        discord_username: discordUsername,
        full_name: fullName,
        badge_number: String(Math.floor(100000 + Math.random() * 899999)),
        rank: rankName ?? "Pending",
        department: departmentName ?? "Unassigned",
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
