import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const BOT_TOKEN = Deno.env.get("DISCORD_BOT_TOKEN");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function postToChannel(channelId: string, payload: unknown) {
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bot ${BOT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error("Discord post failed", res.status, text);
    throw new Error(
      res.status === 403 || res.status === 404
        ? "The bot can't post in that channel. Check the channel ID and that the bot has access."
        : `Discord error ${res.status}: ${text}`,
    );
  }
  return text;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!BOT_TOKEN) return json({ error: "Discord bot token is not configured." }, 500);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (!user) return json({ error: "Not signed in." }, 401);

    const { action, caseId, departmentId } = await req.json();

    // ---- Resolve target department settings ----
    let deptId: string | null = departmentId ?? null;
    let caseRow: Record<string, unknown> | null = null;

    if (caseId) {
      const { data } = await admin
        .from("cases")
        .select("id, case_number, title, description, priority, status, location, department_id, created_by")
        .eq("id", caseId)
        .maybeSingle();
      if (!data) return json({ error: "Case not found." }, 404);
      caseRow = data;
      deptId = (data.department_id as string) ?? deptId;
    }

    if (!deptId) return json({ error: "No department to notify." }, 400);

    const { data: settings } = await admin
      .from("discord_notification_settings")
      .select("channel_id, role_id, enabled")
      .eq("department_id", deptId)
      .maybeSingle();

    if (!settings || !settings.enabled || !settings.channel_id) {
      return json({ skipped: true, reason: "No Discord channel configured for this department." });
    }

    const { data: dept } = await admin
      .from("departments")
      .select("name, short_name")
      .eq("id", deptId)
      .maybeSingle();

    const mention = settings.role_id ? `<@&${settings.role_id}>` : "";

    if (action === "test") {
      await postToChannel(settings.channel_id, {
        content: mention || undefined,
        allowed_mentions: settings.role_id ? { roles: [settings.role_id] } : { parse: [] },
        embeds: [
          {
            title: "Test notification",
            description: `Case Commander is connected to this channel for **${dept?.name ?? "this department"}**.`,
            color: 0x3b82f6,
            timestamp: new Date().toISOString(),
          },
        ],
      });
      return json({ success: true });
    }

    if (action !== "case_pending" || !caseRow) {
      return json({ error: "Unknown action." }, 400);
    }

    const { data: submitter } = await admin
      .from("profiles")
      .select("full_name, badge_number, rank")
      .eq("user_id", caseRow.created_by as string)
      .maybeSingle();

    const priority = String(caseRow.priority ?? "medium");
    const colors: Record<string, number> = {
      low: 0x64748b,
      medium: 0x3b82f6,
      high: 0xf59e0b,
      critical: 0xef4444,
    };

    await postToChannel(settings.channel_id, {
      content: mention ? `${mention} A new case is pending detective review.` : "A new case is pending detective review.",
      allowed_mentions: settings.role_id ? { roles: [settings.role_id] } : { parse: [] },
      embeds: [
        {
          title: `Pending Case — ${caseRow.case_number}`,
          description: String(caseRow.title ?? ""),
          color: colors[priority] ?? 0x3b82f6,
          fields: [
            { name: "Department", value: dept?.name ?? "Unknown", inline: true },
            { name: "Priority", value: priority.toUpperCase(), inline: true },
            {
              name: "Submitted by",
              value: submitter
                ? `${submitter.full_name}${submitter.rank ? ` (${submitter.rank})` : ""}`
                : "Unknown officer",
              inline: true,
            },
            { name: "Location", value: String(caseRow.location || "Not specified"), inline: false },
            {
              name: "Summary",
              value: String(caseRow.description || "No description provided.").slice(0, 900),
              inline: false,
            },
          ],
          footer: { text: "Awaiting lead detective assignment" },
          timestamp: new Date().toISOString(),
        },
      ],
    });

    return json({ success: true });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});
