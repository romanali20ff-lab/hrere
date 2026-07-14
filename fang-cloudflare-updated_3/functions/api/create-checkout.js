// Creates a Whop checkout session for the logged-in user, attaching their
// Supabase user_id as metadata. This is what lets the webhook (see
// functions/api/webhooks/whop.js) reliably match a completed payment back
// to the correct profile — a plain static checkout link can't do this.
//
// Requires WHOP_API_KEY and WHOP_PLAN_ID to be set as Cloudflare Pages
// environment variables. If either is missing, or the Whop API call fails
// for any reason, this returns a non-200 response so the frontend can fall
// back to the static checkout link instead of breaking the upgrade flow.

const WHOP_PLAN_ID_FALLBACK = "plan_6XzkxE9KevuWu"; // matches the static link already in the app

export async function onRequestPost({ request, env }) {
  try {
    const { user_id } = await request.json().catch(() => ({}));

    if (!user_id) {
      return json({ error: "Missing user_id" }, 400);
    }

    if (!env.WHOP_API_KEY) {
      return json({ error: "WHOP_API_KEY not configured" }, 500);
    }

    const planId = env.WHOP_PLAN_ID || WHOP_PLAN_ID_FALLBACK;

    const resp = await fetch("https://api.whop.com/api/v2/checkout-sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.WHOP_API_KEY}`,
      },
      body: JSON.stringify({
        plan_id: planId,
        metadata: { user_id },
        redirect_url: `${new URL(request.url).origin}/dashboard?upgraded=1`,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      console.error("Whop checkout session creation failed:", resp.status, errText);
      return json({ error: "Failed to create checkout session" }, 502);
    }

    const data = await resp.json();
    const checkoutUrl = data.purchase_url || data.url || (data.plan?.id ? `https://whop.com/checkout/${data.plan.id}` : null);

    if (!checkoutUrl) {
      return json({ error: "No checkout URL returned" }, 502);
    }

    return json({ url: checkoutUrl });
  } catch (err) {
    console.error("create-checkout error:", err);
    return json({ error: "Unexpected error" }, 500);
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

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
