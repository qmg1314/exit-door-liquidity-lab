# Zero-cost deployment (live on Netlify Free, Analyst mode verified)

## Primary route: Netlify Free — deployed

Live demo: <https://exit-door-liquidity-lab.netlify.app/>

Verified state (2026-12-08): Netlify Free site with public visibility.
Ryan saved `COINGECKO_API_KEY` in Netlify's server-side environment
variables himself, and a no-cache redeploy of GitHub `main` (`da203a4`)
succeeded. `/api/health` reports `mode: coingecko-pro` with
`analystKeyConfigured: true`; the homepage shows CoinGecko Analyst mode
and loaded a 60-unique-Solana-pool cohort; a BONK report was generated
in `coingecko-pro` mode. Analyst mode is live.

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
  <https://exit-door-liquidity-lab.netlify.app/>.
- Ryan saved `COINGECKO_API_KEY` in Netlify's server-side environment
  variables himself (never committed, never in `netlify.toml`).
- No-cache redeploy of `main` (`da203a4`) succeeded on 2026-12-08.
- Verified: `/api/health` reports `mode: coingecko-pro` and
  `analystKeyConfigured: true`; homepage shows **CoinGecko Analyst
  mode** with a 60-unique-Solana-pool cohort; BONK report generated in
  `coingecko-pro` mode.

### Remaining steps

- Optionally capture fresh live UI screenshots to replace the labelled
  Analyst snapshot images.
- Keep the key only in Netlify's server-side environment variables;
  never commit it or put it in `netlify.toml`.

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
