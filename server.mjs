import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDataClient, UpstreamError } from './src/data-client.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(root, 'public');

await loadDotEnv(join(root, '.env'));

const port = Number(process.env.PORT || 4173);
const client = createDataClient({ apiKey: process.env.COINGECKO_API_KEY || '' });

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

export function createAppServer(dataClient = client) {
  return createServer(async (request, response) => {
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
      if (url.pathname.startsWith('/api/')) {
        return sendJson(response, 404, { error: { code: 'not_found', message: 'Unknown API route.' } });
      }
      return serveStatic(url.pathname, response);
    } catch (error) {
      const status = error instanceof UpstreamError ? error.status : 500;
      const code = error instanceof UpstreamError ? error.code : 'internal_error';
      const message = error instanceof UpstreamError ? error.message : 'Unexpected server error.';
      return sendJson(response, status, { error: { code, message, endpoint: error.endpoint ?? null } });
    }
  });
}

async function serveStatic(pathname, response) {
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const safe = normalize(requested).replace(/^(\.\.[/\\])+/, '');
  const filePath = join(publicDir, safe);
  if (!filePath.startsWith(publicDir)) {
    response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    return response.end('Forbidden');
  }
  try {
    const body = await readFile(filePath);
    response.writeHead(200, {
      'content-type': mime[extname(filePath)] || 'application/octet-stream',
      'cache-control': extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=300',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    return response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return response.end('Not found');
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

async function loadDotEnv(path) {
  try {
    const text = await readFile(path, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || line.trimStart().startsWith('#')) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = raw.replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch {
    // .env is optional; public fallback mode is a supported setup state.
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createAppServer().listen(port, () => {
    console.log(`Exit Door listening on http://localhost:${port} (${client.mode})`);
  });
}
