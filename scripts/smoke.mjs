import { createAppServer } from '../server.mjs';
import { createDataClient } from '../src/data-client.mjs';

// Smoke test uses a synthetic provider stub. It verifies routing and UI delivery,
// not live market values.
const stubClient = createDataClient({
  fetchImpl: async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ data: [] }),
  }),
});
const server = createAppServer(stubClient);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
try {
  const home = await fetch(`http://127.0.0.1:${port}/`);
  const html = await home.text();
  if (!home.ok || !html.includes('Exit Door') || !html.includes('Data powered by CoinGecko API')) {
    throw new Error('Home page smoke check failed');
  }
  const health = await fetch(`http://127.0.0.1:${port}/api/health`).then((response) => response.json());
  if (!health.ok || health.mode !== 'geckoterminal-public') throw new Error('Health smoke check failed');
  const cohort = await fetch(`http://127.0.0.1:${port}/api/cohort`).then((response) => response.json());
  if (cohort.sampleSize !== 0 || cohort.cohorts.length !== 5) throw new Error('Cohort smoke check failed');
  console.log('Smoke test passed: home, health, and cohort routes respond.');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
