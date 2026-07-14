# Fang — Cloudflare Pages Deployment

## What's in this zip

```
/                 ← static frontend (Vite build)
/functions/api/   ← Cloudflare Pages Functions (your backend)
/_redirects       ← SPA fallback routing
/wrangler.toml    ← Cloudflare config
```

---

## Deploy steps

### 1. Upload to Cloudflare Pages

Option A — Cloudflare dashboard (easiest):
1. Go to https://dash.cloudflare.com → Pages → Create a project → Upload assets
2. Extract this zip and drag the entire folder in
3. Click Deploy

Option B — Wrangler CLI:
```bash
npm install -g wrangler
wrangler pages deploy . --project-name=fang
```

---

### 2. Set environment variables

In Cloudflare Pages → your project → Settings → Environment variables, add:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | `https://zdjyzbauumprtafhvumg.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | (from your Supabase project → Settings → API → service_role key) |
| `WHOP_API_KEY` | (your Whop API key — needed to create checkout sessions and verify payments) |
| `WHOP_PLAN_ID` | (optional — defaults to `plan_6XzkxE9KevuWu` if not set) |
| `DISCORD_CLIENT_SECRET` | (your Discord app client secret) |

Set them for **Production** environment. Mark them as **Encrypted**.

---

### 3. Add your custom domain

In Cloudflare Pages → your project → Custom domains → Add domain → `discordbio.pages.dev`

Since `pages.dev` is managed by Cloudflare, it will activate automatically.

---

### 4. Configure Supabase redirect URLs

In Supabase dashboard → Authentication → URL Configuration:

- **Site URL**: `https://discordbio.pages.dev`
- **Redirect URLs** (add all three):
  - `https://discordbio.pages.dev/auth/callback`
  - `https://discordbio.pages.dev/**`
  - `https://*.replit.dev/**` (keep this for dev preview)

---

### 5. Configure Discord OAuth redirect

In Discord Developer Portal → your app → OAuth2 → Redirects, add:
```
https://discordbio.pages.dev/auth/callback
```

---

### 6. Set Whop webhook URL

In your Whop dashboard → Webhooks, set the endpoint to:
```
https://discordbio.pages.dev/api/webhooks/whop
```

---

## How the API works on Cloudflare

Each file in `/functions/api/` is a Cloudflare Worker that runs server-side:

| Route | Function |
|---|---|
| `GET /api/profiles/:username` | Fetch public profile + links |
| `POST /api/profiles/:username/view` | Record page view |
| `GET /api/leaderboard` | Top profiles by views |
| `GET /api/check-username` | Check if username is free |
| `GET /api/badges` | Badge definitions |
| `POST /api/discord/sync-badges` | Sync Discord server badges |
| `POST /api/webhooks/whop` | Whop payment webhook |

No separate server needed — it all runs on Cloudflare's edge for free.
