# Build-in-public X post drafts

These are drafts for Ryan to review and publish personally. Do not post results that have not been verified in the configured data mode.

Status note (not part of any post): verified 2026-12-08 — the live demo
at https://exit-door-liquidity-lab.netlify.app/ is in CoinGecko Analyst
mode (`/api/health`: `mode: coingecko-pro`,
`analystKeyConfigured: true`), with a 60-unique-Solana-pool cohort and a
BONK report generated in `coingecko-pro` mode.
Build-in-public X post 1 (published):
https://x.com/odocsq/status/2130213100431540596

## Next post — ready to publish

Exit Door is live in CoinGecko Analyst mode.

It compares Solana long-tail pools by age cohort and models exit stress — now verified with a 60-pool cohort and a live BONK report.

Demo: https://exit-door-liquidity-lab.netlify.app/

@coingecko_api @superteam

## Post 1 — Problem

Building Exit Door for the @coingecko_api × @superteam Long Tail hackathon.

Most token pages ask: “Will it go up?”
Exit Door asks: “Can you actually get out?”

It compares Solana pool liquidity by age cohort and models exit stress with transparent assumptions.

## Post 2 — Method

Exit Door's cohort view buckets live Solana pools by age and compares median reserve, 24h volume, and volume/reserve.

Important caveat: it is a live cross-section, not a historical survival panel. Older buckets have survivorship bias, and the UI says so.

@coingecko_api @superteam

## Post 3 — Report

Paste a Solana mint → get a shareable liquidity report:

• reserve + turnover
• same-age cohort percentile
• GT Score, authorities, holder concentration
• $100 / $1k / $10k modelled exit stress
• endpoint provenance + fetch times

Model estimate, not a quote.

@coingecko_api @superteam

## Post 4 — Transparency

The Exit Door durability score is our calculation, not a CoinGecko field.

Weights are published in the UI and README, missing inputs stay missing, and every key figure points back to its endpoint.

Data powered by CoinGecko API.

@coingecko_api @superteam

## Post 5 — Demo / submission

Exit Door is ready for demo: a Solana Liquidity Half-Life Lab for the Analytics, Data & Media track.

Repo: https://github.com/qmg1314/exit-door-liquidity-lab
Demo: https://exit-door-liquidity-lab.netlify.app/
Video: [add video URL]

Built for @coingecko_api × @superteam Long Tail.
