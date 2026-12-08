# Zero-cost deployment plan (not deployed yet)

## Primary route: Vercel Hobby

Vercel Hobby is the primary zero-cost route. The static UI in `public/` is
served as the output directory, and `api/[...path].js` is a Node serverless
function handling `/api/health`, `/api/cohort`, and `/api/report?mint=...`.
Both the serverless function and the local Node server share
`src/api-handler.mjs` and `src/data-client.mjs`, so behaviour does not drift.

`vercel.json` records the configuration: no build command, `public/` as the
static output directory, a 30-second function duration cap, and the same
cache/security headers the local server sends.

### Ryan-only steps

1. Sign in to Vercel with GitHub and choose **Add New → Project**.
2. Import `qmg1314/exit-door-liquidity-lab`. Keep the root directory as the
   repository root and the framework preset as **Other**; `vercel.json`
   supplies the rest. Do not add a payment method or choose a paid plan.
3. Before deploying, add one environment variable in Vercel only:
   - `COINGECKO_API_KEY` = paste the Analyst key directly into Vercel;
     never commit it, put it in `vercel.json`, or send it in chat.
   Apply it to Production (and Preview if desired). If it is omitted, the
   app still deploys in the clearly labelled public GeckoTerminal fallback
   mode without megafilter/top-holders enhancements.
4. Deploy, then open `/api/health` on the Vercel URL. Confirm `mode` is
   `coingecko-pro` and `analystKeyConfigured` is `true` without exposing
   the key.
5. Open the home page, confirm the badge says **CoinGecko Analyst mode**,
   run the BONK example, and capture fresh live screenshots if replacing
   the labelled snapshots.
6. Add the Vercel URL to the Superteam submission and X Post 5 only after
   the health and BONK checks pass.

Notes: serverless instances are ephemeral, so the 60-second in-memory cache
only helps while an instance stays warm. That is acceptable for the demo;
the API responses themselves are sent with `cache-control: no-store`.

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
