import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataClient } from '../src/data-client.mjs';

// Synthetic provider payloads for tests only; no fixture is exposed by the app.
function jsonResponse(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(payload) };
}

test('public fallback labels mode and does not send an API key', async () => {
  const calls = [];
  const client = createDataClient({
    fetchImpl: async (url, options) => {
      calls.push({ url, headers: options.headers });
      return jsonResponse({ data: [] });
    },
  });
  const cohort = await client.getCohort();
  assert.equal(cohort.mode, 'geckoterminal-public');
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.url.startsWith('https://api.geckoterminal.com/api/v2/')));
  assert.ok(calls.every((call) => !('x-cg-pro-api-key' in call.headers)));
});

test('Analyst mode uses Pro base URL, megafilter, and server-side key header', async () => {
  const calls = [];
  const client = createDataClient({
    apiKey: 'test-only-placeholder',
    fetchImpl: async (url, options) => {
      calls.push({ url, headers: options.headers });
      return jsonResponse({ data: [] });
    },
  });
  await client.getCohort();
  assert.equal(calls.length, 4);
  assert.ok(calls.every((call) => call.url.startsWith('https://pro-api.coingecko.com/api/v3/onchain/')));
  assert.ok(calls.some((call) => call.url.includes('/pools/megafilter')));
  assert.ok(calls.every((call) => call.headers['x-cg-pro-api-key'] === 'test-only-placeholder'));
});

test('report rejects malformed mint before provider calls', async () => {
  let called = false;
  const client = createDataClient({ fetchImpl: async () => { called = true; return jsonResponse({}); } });
  await assert.rejects(() => client.getReport('bad mint'), /valid Solana mint/);
  assert.equal(called, false);
});
