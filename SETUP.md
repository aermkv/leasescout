# Spec Scout — going live

About 30 minutes, mostly copying keys between dashboards. Everything is on free tiers.

## What's here

| Path | What it is |
|---|---|
| `index.html` | Landing page |
| `start/` | The intake: lease/buy → cars → features & colors → terms & area → hand it off |
| `assets/js/models.js` | Makes and models (2026 US lineup). Edit freely; "Other" lets people type any model |
| `api/request.js` | Saves a submitted request |
| `api/google/start.js`, `api/google/callback.js` | "Continue with Google": send-only Gmail access |
| `api/admin/send.js` | Sends a dealer email from a user's connected Gmail (operator only) |
| `supabase/schema.sql` | Database tables |
| `privacy.html` | Privacy policy (Google requires one). Fill in the three [BRACKETED] items |

## 1. Supabase (database)

1. supabase.com → New project. Any name; save the database password somewhere.
2. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. Project Settings → API: copy the **Project URL** and the **service_role** key (secret; never put it in the website code).

## 2. Ops inbox

Create a Gmail account for the service, e.g. `leasescout.requests@gmail.com`. It sends the "Spec Scout sends it" emails and receives dealer replies for Gmail-beta users.

## 3. Google Cloud (Gmail one-click)

1. console.cloud.google.com → New project "Spec Scout".
2. APIs & Services → Library → **Gmail API** → Enable.
3. Google Auth Platform → Branding: app name "Spec Scout", support email, and the privacy link `https://<your-site>/privacy`.
4. Audience: **External**, then **Publish app** (In production). While unverified, users see Google's "unverified app" notice and the app is capped at 100 users in total. That's fine for the beta. (Testing mode instead makes you add every user by hand, and their access expires after 7 days.)
5. Data access → Add scopes: `openid`, `.../auth/userinfo.email`, `https://www.googleapis.com/auth/gmail.send`.
6. Clients → Create client → **Web application**. Authorized redirect URI: `https://<your-site>/api/google/callback` (add `http://localhost:3000/api/google/callback` too, for local testing). Copy the **Client ID** and **Client secret**.

Verification (removes the warning and the cap) needs a domain you own, verified in Search Console. Do it once the name is picked.

## 4. Vercel (hosting)

1. vercel.com → Add New → Project → import the `leasescout` GitHub repo. Framework preset: **Other**. No build command.
2. Settings → Environment Variables (Production), then Redeploy:

| Name | Value |
|---|---|
| `SITE_URL` | `https://<your-project>.vercel.app` (later your domain) |
| `SUPABASE_URL` | from step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | from step 1 |
| `GOOGLE_CLIENT_ID` | from step 3 |
| `GOOGLE_CLIENT_SECRET` | from step 3 |
| `APP_SECRET` | any long random string: `openssl rand -hex 32` |
| `TOKEN_KEY` | 32 random bytes, base64: `openssl rand -base64 32` (losing it means users reconnect Gmail) |
| `ADMIN_KEY` | another random string, for `/api/admin/send` |
| `OPS_REPLY_TO` | the ops inbox from step 2 |
| `AUTODEV_BUILD` | leave empty. Set to `on` only with an Auto.dev Growth plan: looks up the factory record (about $0.10 a car, at most 12 cars per request plus the ones marked Interested) |
| `AUTODEV_API_KEY` | live dealer listings for the car finder. Free plan: 1,000 calls a month, about 2 to 4 per search and 1 per car opened. Without it, lists are added by hand in /admin |
| `SEARCH_MAX_RADIUS` | optional: how far "outside your area" reaches. 100 on MarketCheck Free/Basic, 500 on Standard, 3000+ on Enterprise (nationwide) |

## 5. Test it

1. Open the site on your phone → Start a search → fill it in → choose **Send from my Gmail** → Send request.
2. Tap **Continue with Google**. On the notice: Advanced → Go to Spec Scout → Allow.
3. Supabase → Table Editor: `requests` has your row; `gmail_grants` has an encrypted token.
4. Send yourself a test dealer email:

```bash
curl -X POST https://<your-site>/api/admin/send \
  -H "x-admin-key: $ADMIN_KEY" -H "content-type: application/json" \
  -d '{"requestId":"<id from requests>","to":"you@example.com","subject":"Test","text":"Hi — test from Spec Scout."}'
```

It arrives from your Gmail, cc's the user's email, and replies go to the ops inbox.

## How dealer emails work

- **Spec Scout sends it (default):** sent from the ops inbox in the user's name, user cc'd.
- **Gmail beta:** sent from the user's own address via `/api/admin/send`; `Reply-To` is the ops inbox so replies reach you; user cc'd. The app never reads the user's inbox.
- Each dealer conversation gets one voice (brief, friendly, businesslike) at random, logged in `dealer_threads` with reply and quote outcomes, so you can compare voices and senders by dealer.

## Dealer agent and sign-in (Dec 26)
Run `supabase/2026-12-26-agent.sql`, then reconnect deals@ in /admin so the agent can read replies. The database wakes `/api/admin/tick` every 5 minutes with its own secret.
Each run: finds dealers for new requests (new listings in range, then a sales address seen word for word on a page), drafts emails, reads replies to deals@, grades quotes, drafts reminders and pushback.
Nothing is sent without approval in /admin → To approve. Test requests are drafted but can never be sent. Shoppers sign in at /account with an emailed code.

## Two Google apps (Dec 26)
Reading mail makes a Google app need a yearly security assessment, so it can't share an app with shoppers. deals@ gets its own app: a Google Cloud project owned by the specscout.io Workspace, audience **Internal** (no Google review), Gmail API on, redirect `https://specscout.io/api/google/callback`. Put its ID and secret in Vercel as `OPS_GOOGLE_CLIENT_ID` and `OPS_GOOGLE_CLIENT_SECRET`, redeploy, then reconnect deals@ in /admin.
The original app then only asks shoppers to send (`gmail.send`) and goes through Google's sensitive-scope verification. When approved, set `GMAIL_ON = true` in `assets/js/flags.js`. For the review video, use `/start?gmail=preview`.
