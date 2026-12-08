# Zero-cost deployment plan (not deployed yet)

Recommended route: a Render Free web service connected to the public GitHub repository. This keeps the Node server online without refactoring and keeps `COINGECKO_API_KEY` in server-side environment variables. Free services can spin down after inactivity, so the first request may be slow.

## Ryan-only steps

1. Sign in to Render with GitHub and choose **New → Web Service**.
2. Connect `qmg1314/exit-door-liquidity-lab` on the `main` branch.
3. Use these settings:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   - Plan: Free
   - Health check path: `/api/health`
4. Add environment variables in Render only:
   - `NODE_VERSION=20`
   - `COINGECKO_API_KEY=<paste the Analyst key directly into Render; never commit it or send it in chat>`
5. Deploy, then open `/api/health` on the Render URL. Confirm `mode` is `coingecko-pro` and `analystKeyConfigured` is `true` without exposing the key.
6. Open the home page, confirm the badge says **CoinGecko Analyst mode**, run the BONK example, and capture fresh live screenshots if replacing the labelled snapshots.
7. Add the Render URL to the Superteam submission and X Post 5 only after the health and BONK checks pass.

`render.yaml` in the repository root records the same service settings. The API key is marked `sync: false`, so Render prompts for it instead of reading a committed value.

## Alternatives considered

- Vercel or Netlify would require adapting the long-running Node server into serverless functions.
- GitHub Pages cannot keep an API key server-side because it only hosts static files.
- A local tunnel is not a durable public demo and depends on Ryan's computer staying online.
