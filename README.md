# Exit Door — Solana Liquidity Half-Life Lab

Exit Door is a Solana analytics tool for the Superteam × CoinGecko **Long Tail: Analytics, Data & Media** track. Instead of predicting whether a long-tail token will rise, it asks whether liquidity looks durable enough to exit: how much reserve exists, how turnover compares with reserve, how the top pool compares with same-age Solana pools, how concentrated holders are, and what a transparent modelled exit might cost.

> Data powered by CoinGecko API / GeckoTerminal. Exit Door durability scores, labels, cohort calculations, and Exit Stress scenarios are our calculations—not CoinGecko fields, DEX quotes, or investment advice.

Public repository: <https://github.com/qmg1314/exit-door-liquidity-lab>

Live demo: <https://exit-door-liquidity-lab.netlify.app/>

The live demo is running in verified **CoinGecko Analyst mode**.
On 2026-12-08, after Ryan saved `COINGECKO_API_KEY` in Netlify's
server-side environment variables and the site was redeployed without
cache from GitHub `main` (`da203a4`), `/api/health` reported
`mode: coingecko-pro` and `analystKeyConfigured: true`. The homepage
loaded a 60-unique-Solana-pool cohort in Analyst mode, and a BONK report
was generated in `coingecko-pro` mode.

## What it does

- Accepts any Solana mint address and builds a shareable liquidity report.
- Shows total token reserve, 24h volume, price, FDV/market cap when returned, top pools, pool age, DEX, and volume/reserve.
- Uses token-info GT Score, mint/freeze authority, holder count, and holder distribution when returned.
- Builds live pool-age cohorts (`<24h`, `1–7d`, `7–30d`, `30–90d`, `90d+`) and compares the target top pool with its age bucket.
- Publishes a 0–100 durability breakdown rather than a black-box verdict.
- Models $100, $1,000, and $10,000 exit scenarios with a disclosed constant-product approximation.
- Shows endpoint-level provenance and server fetch times.
- Supports copying share text, downloading the report JSON, and printing/saving as PDF.

## Setup

Requirements: Node.js 20 or newer. There are no runtime dependencies.

```bash
cp .env.example .env
# Add the hackathon CoinGecko Analyst key to .env:
# Set COINGECKO_API_KEY in .env (value intentionally not shown here).
npm start
```

Open <http://localhost:4173>.

Run tests and the local smoke test:

```bash
npm test
npm run smoke
```

### No-key setup state

If `COINGECKO_API_KEY` is empty, the UI explicitly shows **public GeckoTerminal fallback** mode. That mode uses keyless GeckoTerminal endpoints for trending/new pools, token data, and token info. It does **not** claim Analyst access: megafilter cohorts and top-holders enhancement are unavailable until the key is configured. No fixture or invented market data is served as live data; synthetic fixtures exist only in unit tests.

## Deployment

The app is deployed on **Netlify Free** at
<https://exit-door-liquidity-lab.netlify.app/>, from the GitHub `main`
branch with public visibility: `public/` is served as the static publish
directory and `netlify/functions/api.mjs` runs the JSON API as a Netlify
Function, configured by `netlify.toml` (`/api/*` redirects to the
function). Ryan saved `COINGECKO_API_KEY` in Netlify's server-side
environment variables, and a no-cache redeploy of GitHub `main`
(`da203a4`) was verified on 2026-12-08: `/api/health` reports
`mode: coingecko-pro` and `analystKeyConfigured: true`, the homepage
shows CoinGecko Analyst mode with a 60-unique-Solana-pool cohort, and a
BONK report was generated in `coingecko-pro` mode. See
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for details.

Render was tried first, but its free Web Service required adding a credit
card for a temporary authorization hold, so it was not used. Vercel Hobby
was tried next, but its SMS verification code did not arrive after two
attempts, so no Vercel project was created. The Vercel configuration
(`vercel.json`, `api/[...path].js`), the long-running `server.mjs`, and
`render.yaml` remain as fallbacks, and `npm start` still runs the same app
locally.

## How CoinGecko API is used

All provider calls are made server-side—by the local Node server, the
Netlify Function, or the Vercel serverless function. The Analyst key is
read only from the server
environment as `COINGECKO_API_KEY` (local `.env` or the hosting provider's
environment variables), sent only in the server-side `x-cg-pro-api-key`
header, and never sent to browser code or logged.

With an Analyst key, the server uses the CoinGecko Pro onchain base URL and these endpoints:

| Purpose | Endpoint |
| --- | --- |
| Token price, reserve, volume, top pools | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` |
| GT Score, authorities, holder distribution | `GET /onchain/networks/solana/tokens/{address}/info` |
| Trending cohort sample | `GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1` |
| New-pool cohort sample | `GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1` |
| Analyst cohort enrichment | `GET /onchain/pools/megafilter?networks=solana&include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc` |
| Analyst cohort enrichment | `GET /onchain/pools/megafilter?networks=solana&include=base_token,quote_token,dex&page=1&sort=pool_created_at_desc` |
| Analyst holder enhancement | `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=10` |

The server applies a 12-second timeout, 60-second in-memory cache, field-level null handling, and explicit rate-limit/not-found/upstream error states. Optional endpoint failures produce partial reports with warnings rather than fabricated substitutes.

Without a key, equivalent public GeckoTerminal paths are used under `https://api.geckoterminal.com/api/v2` for token, token-info, trending-pool, and new-pool data. The UI and API response label this mode and its limitations.

## How Solana is used

Exit Door is Solana-specific. It validates Solana mint addresses, queries CoinGecko/GeckoTerminal data on the `solana` network, analyzes Solana DEX pools and SPL token holder/authority fields, and compares pools by Solana pool creation time. It does not connect a wallet, sign transactions, custody assets, or execute trades.

## Model method

### Age cohorts

The cohort is a **live cross-section**, not a historical survival panel. Pools from trending/new samples—and megafilter samples in Analyst mode—are deduplicated and bucketed by `pool_created_at`. Each bucket reports count, median reserve, median 24h volume, median volume/reserve, median 24h price change, and share of pools with at least $10,000 reserve.

This reveals how today's discoverable pools differ by age. It does not prove that a young pool will follow the older bucket's path: older buckets have survivorship and discovery bias, and trending/new samples are not a census.

### Durability score

The Exit Door score is a weighted 0–100 model:

- Reserve depth: 30%
- Volume/reserve balance: 15%
- Top-pool age: 15%
- Holder concentration: 15%
- Mint/freeze authority: 10%
- GT Score input: 15%

Missing inputs score conservatively and remain visible as “not returned” or warnings. Labels are `Wide door`, `Usable door`, `Narrow door`, and `Trapdoor risk`. They describe modelled liquidity durability only.

### Exit Stress

For spot value `S` and modelled one-sided depth `D ≈ total reserve ÷ 2`:

```text
modelled proceeds = D × S ÷ (D + S)
modelled impact   = 1 − proceeds ÷ S
```

This constant-product approximation is deliberately transparent. It is not a quote and does not model concentrated-liquidity ranges, routing across pools, fees, taxes, MEV, quote-token composition, or rapidly changing reserves.

## Built during the hackathon

Exit Door was built from scratch during the 1–15 December 2026 Long Tail build window for the Analytics, Data & Media track. It is not a Builder Kit recipe or a reskin of a reference project. The product concept, model, server, UI, tests, and submission materials in this repository were created for this entry.

## Screenshots

The current submission images are local snapshot renders built from real CoinGecko Analyst endpoint payloads fetched on 2026-12-08 at 08:03:58 UTC. Each image carries a visible snapshot label because the standalone app could not receive the secure connector credential. The live Netlify demo has since been verified in CoinGecko Analyst mode, but these images remain labelled snapshots rather than live Analyst UI captures until replaced.

1. `docs/screenshots/01-home-cohort.png` — first screen and age cohorts (1440×1500)
2. `docs/screenshots/02-token-report.png` — BONK token durability report and provenance (1440×2200)
3. `docs/screenshots/03-mobile.png` — responsive mobile snapshot (390×900)

The seven Analyst endpoints used for the snapshot—Solana trending/new pools, both megafilter sorts, BONK token, token info, and top holders—returned HTTP 200. Replace these with live UI captures after deployment if time permits; do not relabel the snapshots as live captures.

## Project structure

```text
public/              Browser UI (Netlify/Vercel static output directory)
netlify/functions/   Netlify Function entry point for /api/*
netlify.toml         Netlify Free publish dir, /api/* redirect, headers
api/[...path].js     Vercel serverless entry point for /api/* (fallback)
src/model.mjs        Normalization, cohorts, durability, Exit Stress
src/data-client.mjs  CoinGecko/GeckoTerminal client, cache, errors
src/api-handler.mjs  Shared JSON API handler (server + serverless)
server.mjs           Local/Render static server and JSON API proxy
vercel.json          Vercel Hobby routing, headers, function settings
render.yaml          Render fallback service settings
test/                Unit tests with clearly labelled synthetic fixtures
scripts/smoke.mjs    Local route smoke test
docs/                Demo script, X drafts, submission draft, screenshots
```

## Limitations and safety

- Provider coverage and field availability vary by token.
- Holder and authority fields can be delayed, incomplete, or unknown.
- Cohort samples are biased by trending/new/megafilter discovery.
- A high durability score does not mean a token is safe, legitimate, or likely to appreciate.
- Always verify the mint address and obtain a real DEX quote before making any transaction decision.
