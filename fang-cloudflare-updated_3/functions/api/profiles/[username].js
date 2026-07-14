// GET  /api/profiles/:username  — public profile
// POST /api/profiles/:username/view — record a page view

import { createClient } from "@supabase/supabase-js";

function supabase(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function onRequestGet({ params, env }) {
  const db = supabase(env);
  const username = params.username.toLowerCase();

  const { data: profile, error } = await db
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, discord_username, template, is_pro, background_type, background_value, custom_cursor, accent_color, views_count, music_url, badges, created_at"
    )
    .eq("username", username)
    .single();

  if (error || !profile) {
    return new Response(JSON.stringify({ error: "Profile not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  const { data: links } = await db
    .from("links")
    .select("id, title, url, icon, clicks, order_index")
    .eq("user_id", profile.id)
    .order("order_index");

  const { data: socialLinksRaw } = await db
    .from("social_links")
    .select("platform, url")
    .eq("user_id", profile.id);

  const socialLinks = {};
  for (const s of socialLinksRaw ?? []) socialLinks[s.platform] = s.url;

  return new Response(
    JSON.stringify({ ...profile, links: links ?? [], social_links: socialLinks }),
    { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
  );
}

export async function onRequestPost({ params, request, env }) {
  const db = supabase(env);
  const username = params.username.toLowerCase();
  const body = await request.json().catch(() => ({}));
  const { referrer, country } = body;

  const { data: profile } = await db
    .from("profiles")
    .select("id")
    .eq("username", username)
    .single();

  if (!profile) {
    return new Response(JSON.stringify({ ok: false }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  await db.from("page_views").insert({
    profile_id: profile.id,
    username,
    referrer: referrer ?? null,
    country: country ?? null,
  });

  await db.rpc("increment_views", { p_profile_id: profile.id });

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
