import { createClient } from "@supabase/supabase-js";

function supabase(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

const RESERVED = [
  "admin","api","login","logout","dashboard","leaderboard","marketplace",
  "auth","fang","support","help","terms","privacy","404","callback",
];

export async function onRequestGet({ request, env }) {
  const db = supabase(env);
  const url = new URL(request.url);
  const username = (url.searchParams.get("username") ?? "").toLowerCase().trim();

  if (!username) {
    return new Response(JSON.stringify({ error: "username is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  const usernameRegex = /^[a-z0-9_-]{2,20}$/;
  if (!usernameRegex.test(username) || RESERVED.includes(username)) {
    return new Response(JSON.stringify({ available: false, username }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  const { data } = await db
    .from("profiles")
    .select("id")
    .eq("username", username)
    .single();

  return new Response(JSON.stringify({ available: !data, username }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
