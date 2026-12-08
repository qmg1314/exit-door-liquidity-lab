# Superteam submission draft

Do not submit until Ryan has reviewed the live/demo URL, public repository, video, screenshots, and configured data mode.

## Project name

Exit Door — Solana Liquidity Half-Life Lab

## Track

Analytics, Data & Media

## One-line summary

Exit Door turns CoinGecko Solana onchain data into shareable liquidity-durability reports, same-age pool cohort comparisons, and transparent modelled exit-stress scenarios.

## Description

Most long-tail token tools focus on price direction. Exit Door focuses on exitability. A user pastes a Solana mint and receives a report combining total reserve, 24h volume, top pools, pool age, GT Score, mint/freeze authority, and holder concentration. The target pool is compared with live Solana pools in the same age bucket, while a published 0–100 durability model explains its components instead of hiding them behind a verdict.

The cohort view buckets trending/new pools—and megafilter pools when the Analyst key is configured—into `<24h`, `1–7d`, `7–30d`, `30–90d`, and `90d+` groups. It reports median reserve, volume, volume/reserve, price change, and the share of pools above $10,000 reserve. The product explicitly labels this as a live cross-section with survivorship/discovery bias, not a historical survival panel.

Exit Stress estimates $100, $1,000, and $10,000 exits using a disclosed constant-product approximation. It is labelled as a model estimate, not a DEX quote or investment advice. Reports include endpoint provenance and fetch times, and can be copied as share text, downloaded as JSON, or printed to PDF.

## How CoinGecko API is used

The server-side API calls CoinGecko Pro onchain endpoints for Solana token data/top pools, token info, trending pools, new pools, megafilter cohort enrichment, and top holders. The API key stays server-side (local `.env` or the hosting provider's environment variables). Ryan saved `COINGECKO_API_KEY` in Netlify himself, and after a no-cache redeploy of GitHub `main` (`da203a4`) on 2026-12-08 the live demo was verified in CoinGecko Analyst mode: `/api/health` reported `mode: coingecko-pro` and `analystKeyConfigured: true`, the homepage loaded a 60-unique-Solana-pool cohort, and a BONK report was generated in `coingecko-pro` mode.

## How Solana is used

The product is built around Solana mint addresses, Solana DEX pools, SPL token authority/holder fields, and Solana pool-age cohorts from CoinGecko/GeckoTerminal onchain data.

## Links

- Live app/demo: https://exit-door-liquidity-lab.netlify.app/ (Netlify Free, public visibility; no-cache redeploy of GitHub `main` at `da203a4` verified 2026-12-08 in CoinGecko Analyst mode — `/api/health` reports `mode: coingecko-pro` and `analystKeyConfigured: true`, homepage loaded a 60-unique-Solana-pool cohort, and a BONK report was generated in `coingecko-pro` mode.)
- Public GitHub repository: https://github.com/qmg1314/exit-door-liquidity-lab
- Demo video (84 seconds): https://github.com/qmg1314/exit-door-liquidity-lab/blob/main/docs/exit-door-demo.mp4
- Build-in-public X post 1: https://x.com/odocsq/status/2130213100431540596
- Screenshots: `docs/screenshots/01-home-cohort.png`, `docs/screenshots/02-token-report.png`, `docs/screenshots/03-mobile.png` (local snapshot renders from real CoinGecko Analyst payloads fetched 2026-12-08 08:03:58 UTC; each image is labelled as a snapshot, not a live deployed UI capture)

## Built during the hackathon

Exit Door was built from scratch during the 1–15 December 2026 Long Tail build window. It is not a Builder Kit recipe or reskin.
