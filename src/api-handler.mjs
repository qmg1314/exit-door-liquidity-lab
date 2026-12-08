import { UpstreamError } from './data-client.mjs';

// Shared JSON API used by the long-running local/Render Node server
// (server.mjs), the Vercel serverless function (api/[...path].js), and the
// Netlify Function (netlify/functions/api.mjs).
// The data client is injected so the CoinGecko key stays server-side in
// whichever environment constructs it.
export function createApiHandler(dataClient) {
  return async function apiHandler(request, response) {
    const url = new URL(request.url || '/', 'http://localhost');
    try {
      if (url.pathname === '/api/health') {
        return sendJson(response, 200, {
          ok: true,
          mode: dataClient.mode,
          analystKeyConfigured: dataClient.hasAnalystKey,
          attribution: 'Data powered by CoinGecko API / GeckoTerminal',
        });
      }
      if (url.pathname === '/api/cohort') {
        return sendJson(response, 200, await dataClient.getCohort());
      }
      if (url.pathname === '/api/report') {
        return sendJson(response, 200, await dataClient.getReport(url.searchParams.get('mint') || ''));
      }
      return sendJson(response, 404, { error: { code: 'not_found', message: 'Unknown API route.' } });
    } catch (error) {
      const status = error instanceof UpstreamError ? error.status : 500;
      const code = error instanceof UpstreamError ? error.code : 'internal_error';
      const message = error instanceof UpstreamError ? error.message : 'Unexpected server error.';
      return sendJson(response, status, { error: { code, message, endpoint: error.endpoint ?? null } });
    }
  };
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}
