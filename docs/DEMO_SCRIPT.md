# Exit Door demo script (≤3 minutes)

## 0:00–0:25 — The question

“Most token dashboards ask whether price might go up. Exit Door asks a prior question for Solana long-tail tokens: can you actually get out, and how durable is the liquidity?”

Show the first screen, CoinGecko attribution, and data-mode badge. If recording before the Analyst key is configured, explicitly say the demo is in public GeckoTerminal fallback mode; do not describe it as Analyst mode.

## 0:25–0:55 — Age cohorts

Scroll to the cohort chart and table.

“These are live Solana pools bucketed by pool age. The chart compares median reserve; the table adds volume, volume-to-reserve, price change, and the share above ten thousand dollars reserve. This is a cross-section, not a historical survival panel, so older buckets carry survivorship bias. We label that limitation in the product.”

## 0:55–1:35 — Build a report

Paste a real Solana mint or click BONK/JUP/WIF. Wait for the live report.

“The report combines token reserve and volume, top pools, GT Score, mint and freeze authority, and holder distribution. Every key number has endpoint provenance and a fetch time.”

Point to total reserve, 24h volume, GT Score, authority, and top-10 holder concentration.

## 1:35–2:10 — Durability and cohort position

“The durability score is our model, not a CoinGecko field. Its weights are published: reserve depth, turnover balance, pool age, holder concentration, authorities, and GT Score. Beside it, the token's top pool is ranked against pools in the same age bucket.”

Show the component bars and same-age percentile.

## 2:10–2:40 — Exit Stress

“Exit Stress models one hundred, one thousand, and ten thousand dollar exits with a disclosed constant-product approximation. It is not a DEX quote. Fees, routing, concentrated liquidity, and MEV can change the real result.”

Show proceeds ratio and modelled impact.

## 2:40–3:00 — Share and close

Copy the share text or download JSON.

“Exit Door turns CoinGecko Solana onchain data into a shareable answer to a practical question: how wide is the exit door, and what evidence supports that view?”

End on the report with attribution visible.
