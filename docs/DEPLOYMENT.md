# Zero-cost deployment (live on Netlify Free, Analyst key pending)

## Primary route: Netlify Free — deployed

Live demo: <https://exit-door-liquidity-lab.netlify.app/>

Verified state: Netlify Free site deployed from GitHub `main` with public
visibility. The homepage loads a 40-pool public GeckoTerminal fallback
cohort, and `/api/health` reports `mode: geckoterminal-public` with
`analystKeyConfigured: false` because Ryan has not yet added
`COINGECKO_API_KEY` to Netlify's server-side environment variables.
Analyst mode is **not** live yet.

The static UI in
`public/` is the publish directory, and `netlify/functions/api.mjs` is a
Netlify Function handling `/api/health`, `/api/cohort`, and
`/api/report?mint=...`. The function, the Vercel entry point, and the
local Node server all share `src/api-handler.mjs` and
`src/data-client.mjs`, so behaviour does not drift.

`netlify.toml` records the configuration: no build command, `public/` as
the publish directory, `netlify/functions` as the functions directory,
`/api/*` redirected (status 200, forced) to `/.netlify/functions/api/:splat`,
Node 20, and the same cache/security headers the local server sends.

### Completed

- Signed in to Netlify with GitHub and imported
  `qmg1314/exit-door-liquidity-lab` on the Free plan (no card, no paid
  plan/add-on), using `netlify.toml` with the repository root as base.
- Deployed from GitHub `main` with public visibility at
  <https://exit-door-liquidity-lab.netlify.app/>; homepage verified
  loading a 40-pool public GeckoTerminal fallback cohort.

### Remaining Ryan-only steps

1. In **Site configuration → Environment variables**, add one environment
   variable in Netlify only:
   - `COINGECKO_API_KEY` = paste the Analyst key directly into Netlify;
     never commit it, put it in `netlify.toml`, or send it in chat.
   Scope it to Functions (and Builds if the UI requires a scope choice),
   then redeploy. Until this is done the live demo stays in the clearly
   labelled public GeckoTerminal fallback mode without
   megafilter/top-holders enhancements.
2. After redeploying, open `/api/health` on the Netlify URL. Confirm
   `mode` is `coingecko-pro` and `analystKeyConfigured` is `true`
   without exposing the key.
3. Open the home page, confirm the badge says **CoinGecko Analyst mode**,
   run the BONK example, and capture fresh live screenshots if replacing
   the labelled snapshots.
4. The Netlify URL is already recorded in the Superteam submission draft
   and X Post 5 with the pending-key status; update that status only
   after the health and BONK checks pass.

Notes: function instances are ephemeral, so the 60-second in-memory cache
only helps while an instance stays warm. That is acceptable for the demo;
the API responses themselves are sent with `cache-control: no-store`.

## Why not Vercel

Vercel Hobby was tried on 2026-12-08 after Render. GitHub authorization
completed, but Vercel required SMS phone verification and the
verification code did not arrive after two attempts, so sign-in could not
be completed. No Vercel project was created, no card was added, and no
fee was incurred.

`vercel.json` and `api/[...path].js` are kept as a fallback: `public/` as
static output, the JSON API as a Node serverless function with a
30-second duration cap, and `COINGECKO_API_KEY` set only in Vercel's
server-side environment variables if that route is ever retried.

## Why not Render

Render was tried first on 2026-12-08. The free Web Service configuration was
completed, but clicking deploy required adding a credit card for a $1
temporary authorization hold. Ryan chose another zero-cost route instead of
adding a card, so no Render service was created and no fee was incurred.

`render.yaml` and the long-running `server.mjs` are kept as a fallback: the
same repository still runs with `npm start` locally or on Render if a card
is ever acceptable. Render settings would be Node runtime, build command
`npm install`, start command `npm start`, Free plan, health check path
`/api/health`, `NODE_VERSION=20`, and `COINGECKO_API_KEY` added only in
Render's environment settings (`sync: false` in `render.yaml`).

## Alternatives considered

- GitHub Pages cannot keep an API key server-side because it only hosts
  static files.
- A local tunnel is not a durable public demo and depends on Ryan's
  computer staying online.
