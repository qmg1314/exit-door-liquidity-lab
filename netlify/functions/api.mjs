import { createApiHandler } from '../../src/api-handler.mjs';
import { createDataClient } from '../../src/data-client.mjs';

// Netlify Function entry point for every /api/* route
// (/api/health, /api/cohort, /api/report?mint=...), reached through the
// redirects in netlify.toml. COINGECKO_API_KEY is read only from the
// server-side Netlify environment variable; it is never sent to browser
// code. Without it the app runs in the clearly labelled public
// GeckoTerminal fallback mode.
//
// The shared handler in src/api-handler.mjs speaks the Node
// (request, response) shape, so this adapter translates the Netlify
// (Lambda-style) event into that shape and captures the JSON response.

const FUNCTION_PREFIX = '/.netlify/functions/api';

export function createNetlifyHandler(dataClient) {
  const apiHandler = createApiHandler(dataClient);
  return async function netlifyHandler(event = {}) {
    const captured = { status: 500, headers: {}, body: '' };
    const response = {
      writeHead(status, headers) {
        captured.status = status;
        captured.headers = headers;
      },
      end(body = '') {
        captured.body = body;
      },
    };
    await apiHandler({ url: requestUrl(event) }, response);
    return {
      statusCode: captured.status,
      headers: captured.headers,
      body: captured.body,
    };
  };
}

function requestUrl(event) {
  // event.path may be the original /api/* path or the rewritten
  // /.netlify/functions/api/* path depending on how Netlify invoked us;
  // normalize both to /api/* for the shared handler.
  let pathname = event.path || '/api';
  if (pathname === FUNCTION_PREFIX) pathname = '/api';
  else if (pathname.startsWith(`${FUNCTION_PREFIX}/`)) {
    pathname = `/api/${pathname.slice(FUNCTION_PREFIX.length + 1)}`;
  }

  const params = new URLSearchParams();
  for (const [key, values] of Object.entries(event.multiValueQueryStringParameters || {})) {
    for (const value of values || []) params.append(key, value);
  }
  if (![...params.keys()].length) {
    for (const [key, value] of Object.entries(event.queryStringParameters || {})) {
      if (value != null) params.set(key, value);
    }
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

const client = createDataClient({ apiKey: process.env.COINGECKO_API_KEY || '' });

export const handler = createNetlifyHandler(client);
