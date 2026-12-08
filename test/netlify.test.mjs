import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createNetlifyHandler, handler as netlifyHandler } from '../netlify/functions/api.mjs';

test('Netlify function adapter reuses the shared API handler', async () => {
  const handler = createNetlifyHandler({
    mode: 'coingecko-pro',
    hasAnalystKey: true,
    getCohort: async () => ({ sampleSize: 3, cohorts: [] }),
    getReport: async (mint) => ({ mint }),
  });

  // Rewritten function path, as produced by the netlify.toml redirect.
  const health = await handler({ path: '/.netlify/functions/api/health' });
  assert.equal(health.statusCode, 200);
  assert.equal(JSON.parse(health.body).mode, 'coingecko-pro');
  assert.equal(JSON.parse(health.body).analystKeyConfigured, true);
  assert.equal(health.headers['cache-control'], 'no-store');

  // Original /api/* path also works.
  const cohort = await handler({ path: '/api/cohort' });
  assert.equal(cohort.statusCode, 200);
  assert.deepEqual(JSON.parse(cohort.body), { sampleSize: 3, cohorts: [] });

  const report = await handler({
    path: '/.netlify/functions/api/report',
    queryStringParameters: { mint: 'abc' },
  });
  assert.equal(report.statusCode, 200);
  assert.deepEqual(JSON.parse(report.body), { mint: 'abc' });

  const missing = await handler({ path: '/.netlify/functions/api/nope' });
  assert.equal(missing.statusCode, 404);
  assert.equal(JSON.parse(missing.body).error.code, 'not_found');
});

test('Netlify entry point is wired without needing a secret in the repo', async () => {
  const health = await netlifyHandler({ path: '/.netlify/functions/api/health' });
  assert.equal(health.statusCode, 200);
  assert.equal(JSON.parse(health.body).ok, true);
  assert.equal(typeof JSON.parse(health.body).analystKeyConfigured, 'boolean');

  const invalid = await netlifyHandler({
    path: '/.netlify/functions/api/report',
    queryStringParameters: { mint: 'not-a-mint' },
  });
  assert.equal(invalid.statusCode, 400);
  assert.equal(JSON.parse(invalid.body).error.code, 'invalid_mint');

  const missing = await netlifyHandler({ path: '/api/nope' });
  assert.equal(missing.statusCode, 404);
  assert.equal(JSON.parse(missing.body).error.code, 'not_found');
});

test('netlify.toml serves public/ and routes /api/* to the function', async () => {
  const config = await readFile(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(config, /publish\s*=\s*"public"/);
  assert.match(config, /functions\s*=\s*"netlify\/functions"/);
  assert.match(config, /from\s*=\s*"\/api\/\*"/);
  assert.match(config, /to\s*=\s*"\/\.netlify\/functions\/api\/:splat"/);
  assert.match(config, /NODE_VERSION\s*=\s*"20"/);
  // The API key must live only in Netlify environment variables, never here.
  assert.doesNotMatch(config, /COINGECKO_API_KEY\s*=/);

  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /href="\/styles\.css"/);
  assert.match(html, /src="\/app\.js"/);
});
