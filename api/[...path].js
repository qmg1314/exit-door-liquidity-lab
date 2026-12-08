import { createApiHandler } from '../src/api-handler.mjs';
import { createDataClient } from '../src/data-client.mjs';

// Vercel serverless entry point for every /api/* route
// (/api/health, /api/cohort, /api/report?mint=...).
// COINGECKO_API_KEY is read only from the server-side Vercel environment
// variable; it is never sent to browser code. Without it the app runs in
// the clearly labelled public GeckoTerminal fallback mode.
const client = createDataClient({ apiKey: process.env.COINGECKO_API_KEY || '' });

export default createApiHandler(client);
