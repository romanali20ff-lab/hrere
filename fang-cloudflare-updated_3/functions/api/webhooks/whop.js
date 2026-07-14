import { createClient } from "@supabase/supabase-js";

function supabase(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

// Event names Whop has used across API versions — we accept both so this
// keeps working regardless of which webhook version is configured.
const ACTIVATED_EVENTS = ["membership.went_valid", "membership.created", "membership.activated", "payment.succeeded"];
const DEACTIVATED_EVENTS = ["membership.went_invalid", "membership.expired", "membership.deactivated"];

async function setPro(db, { data, isPro }) {
  const metadata = data?.metadata ?? {};
  // metadata.user_id is the Supabase profiles.user_id we attach when the
  // checkout session is created (see functions/api/create-checkout.js).
  // This is the most reliable match — prefer it whenever it's present.
  const supabaseUserId = metadata?.user_id;
  const discordId = data?.discord_user_id;
  const whopUserId = data?.user_id ?? data?.member?.user_id ?? data?.whop_user_id;

  if (supabaseUserId) {
    const { data: updated, error } = await db
      .from("profiles")
      .update({ is_pro: isPro, whop_user_id: whopUserId ?? undefined })
      .eq("user_id", supabaseUserId)
      .select();
    if (error) throw error;
    if (updated && updated.length > 0) return true;
    // Fall through to other matchers if no row matched (e.g. bad/stale metadata)
  }

  if (discordId) {
    const { data: updated, error } = await db
      .from("profiles")
      .update({ is_pro: isPro, whop_user_id: whopUserId ?? undefined })
      .eq("discord_id", discordId)
      .select();
    if (error) throw error;
    if (updated && updated.length > 0) return true;
  }

  if (whopUserId) {
    const { data: updated, error } = await db
      .from("profiles")
      .update({ is_pro: isPro })
      .eq("whop_user_id", whopUserId)
      .select();
    if (error) throw error;
    if (updated && updated.length > 0) return true;
  }

  return false;
}

export async function onRequestPost({ request, env }) {
  const db = supabase(env);
  const body = await request.json().catch(() => ({}));
  const { event, data } = body;

  try {
    let matched = false;
    if (ACTIVATED_EVENTS.includes(event)) {
      matched = await setPro(db, { data, isPro: true });
    } else if (DEACTIVATED_EVENTS.includes(event)) {
      matched = await setPro(db, { data, isPro: false });
    }

    if (!matched && (ACTIVATED_EVENTS.includes(event) || DEACTIVATED_EVENTS.includes(event))) {
      console.error("Whop webhook: could not match any profile for event", event, JSON.stringify(data));
    }
  } catch (err) {
    console.error("Whop webhook handler error:", err);
    // Still return 200 below — Whop retries on non-2xx, and retrying a
    // deterministic bug won't fix it. The console.error above is what
    // surfaces the problem for debugging.
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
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
