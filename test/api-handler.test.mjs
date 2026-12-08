import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vercelHandler from '../api/[...path].js';
import { createApiHandler } from '../src/api-handler.mjs';
import { UpstreamError } from '../src/data-client.mjs';

function mockResponse() {
  return {
    status: null,
    headers: null,
    body: '',
    writeHead(status, headers) {
      this.status = status;
      this.headers = headers;
    },
    end(body = '') {
      this.body = body;
    },
  };
}

async function call(handler, url) {
  const response = mockResponse();
  await handler({ url }, response);
  return { ...response, json: JSON.parse(response.body) };
}

test('shared API handler serves health, cohort, report, and JSON 404', async () => {
  const handler = createApiHandler({
    mode: 'coingecko-pro',
    hasAnalystKey: true,
    getCohort: async () => ({ sampleSize: 3, cohorts: [] }),
    getReport: async (mint) => ({ mint }),
  });

  const health = await call(handler, '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.mode, 'coingecko-pro');
  assert.equal(health.json.analystKeyConfigured, true);
  assert.equal(health.headers['cache-control'], 'no-store');

  assert.deepEqual((await call(handler, '/api/cohort')).json, { sampleSize: 3, cohorts: [] });
  assert.deepEqual((await call(handler, '/api/report?mint=abc')).json, { mint: 'abc' });

  const missing = await call(handler, '/api/nope');
  assert.equal(missing.status, 404);
  assert.equal(missing.json.error.code, 'not_found');
});

test('shared API handler preserves upstream error shape', async () => {
  const handler = createApiHandler({
    mode: 'geckoterminal-public',
    hasAnalystKey: false,
    getCohort: async () => {
      throw new UpstreamError('Slow down.', { status: 429, code: 'rate_limited', endpoint: '/x' });
    },
    getReport: async () => ({}),
  });
  const result = await call(handler, '/api/cohort');
  assert.equal(result.status, 429);
  assert.deepEqual(result.json, { error: { code: 'rate_limited', message: 'Slow down.', endpoint: '/x' } });
});

test('Vercel entry point is wired without needing a secret in the repo', async () => {
  const health = await call(vercelHandler, '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);
  assert.equal(typeof health.json.analystKeyConfigured, 'boolean');

  const invalid = await call(vercelHandler, '/api/report?mint=not-a-mint');
  assert.equal(invalid.status, 400);
  assert.equal(invalid.json.error.code, 'invalid_mint');
});

test('Vercel config serves public/ as the static output directory', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.outputDirectory, 'public');
  assert.equal(config.functions['api/[...path].js'].maxDuration, 30);

  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /href="\/styles\.css"/);
  assert.match(html, /src="\/app\.js"/);
  await readFile(new URL('../public/styles.css', import.meta.url), 'utf8');
  await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
});
