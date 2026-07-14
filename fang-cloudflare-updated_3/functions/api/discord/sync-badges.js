import { createClient } from "@supabase/supabase-js";

function supabase(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

const GUILD_ID = "1525378474540404866";

export async function onRequestPost({ request, env }) {
  const db = supabase(env);
  const body = await request.json().catch(() => ({}));
  const { discord_access_token, profile_id } = body;

  if (!discord_access_token || !profile_id) {
    return new Response(
      JSON.stringify({ error: "discord_access_token and profile_id are required" }),
      { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { data: profile } = await db
    .from("profiles")
    .select("id, badges, views_count, created_at")
    .eq("id", profile_id)
    .single();

  if (!profile) {
    return new Response(JSON.stringify({ error: "Profile not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  let isMember = false, isBooster = false;
  try {
    const r = await fetch(
      `https://discord.com/api/v10/users/@me/guilds/${GUILD_ID}/member`,
      { headers: { Authorization: `Bearer ${discord_access_token}` } }
    );
    if (r.ok) {
      const m = await r.json();
      isMember = true;
      isBooster = !!m.premium_since;
    }
  } catch {}

  const [{ count: linkCount }, { count: socialCount }] = await Promise.all([
    db.from("links").select("id", { count: "exact", head: true }).eq("user_id", profile_id),
    db.from("social_links").select("id", { count: "exact", head: true }).eq("user_id", profile_id),
  ]);

  const earned = new Set(Array.isArray(profile.badges) ? profile.badges : []);
  if (isMember)  earned.add("fang_member"); else earned.delete("fang_member");
  if (isBooster) earned.add("fang_booster"); else earned.delete("fang_booster");

  const earlyAdopterCutoff = new Date("2026-09-01T00:00:00Z");
  if (new Date(profile.created_at) < earlyAdopterCutoff) earned.add("early_adopter");
  if ((profile.views_count ?? 0) >= 100) earned.add("century_club");
  if ((linkCount   ?? 0) >= 5)          earned.add("link_master");
  if ((socialCount ?? 0) >= 3)          earned.add("social_butterfly");

  const newBadges = Array.from(earned);
  await db.from("profiles").update({ badges: newBadges }).eq("id", profile_id);

  return new Response(JSON.stringify({ badges: newBadges }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
