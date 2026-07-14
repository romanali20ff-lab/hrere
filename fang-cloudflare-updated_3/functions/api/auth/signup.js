import { createClient } from "@supabase/supabase-js";

function supabase(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

const RESERVED = [
  "admin","api","login","logout","dashboard","leaderboard","marketplace",
  "auth","fang","support","help","terms","privacy","404","callback","profile"
];

export async function onRequestPost({ request, env }) {
  const db = supabase(env);
  const body = await request.json().catch(() => ({}));
  const { email, username, password } = body;

  if (!email || !username || !password) {
    return new Response(
      JSON.stringify({ error: "Email, username, and password are required" }),
      { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Validate username
  const usernameRegex = /^[a-z0-9_-]{2,20}$/;
  if (!usernameRegex.test(username.toLowerCase())) {
    return new Response(
      JSON.stringify({ error: "Username must be 2-20 chars, alphanumeric, underscore or dash only" }),
      { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  if (RESERVED.includes(username.toLowerCase())) {
    return new Response(
      JSON.stringify({ error: "This username is reserved" }),
      { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Check if username is available
  const { data: existing } = await db
    .from("profiles")
    .select("id")
    .eq("username", username.toLowerCase())
    .single();

  if (existing) {
    return new Response(
      JSON.stringify({ error: "Username already taken" }),
      { status: 409, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  try {
    // Create user in Supabase Auth
    const { data: authData, error: authError } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username: username.toLowerCase() }
    });

    if (authError) {
      return new Response(
        JSON.stringify({ error: authError.message || "Signup failed" }),
        { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Create profile with username
    const { error: profileError } = await db
      .from("profiles")
      .insert({
        user_id: authData.user.id,
        username: username.toLowerCase(),
        email,
        display_name: username,
      });

    if (profileError) {
      return new Response(
        JSON.stringify({ error: "Profile creation failed" }),
        { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Sign in to get session
    const { data: session, error: sessionError } = await db.auth.signInWithPassword({
      email,
      password,
    });

    if (sessionError) {
      return new Response(
        JSON.stringify({ error: "Login after signup failed" }),
        { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    return new Response(
      JSON.stringify({
        token: session.session.access_token,
        user: session.user,
        username: username.toLowerCase(),
      }),
      { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Signup failed: " + err.message }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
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
