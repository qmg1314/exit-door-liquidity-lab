import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ageBucket,
  buildCohorts,
  durabilityBreakdown,
  exitStress,
  isSolanaAddress,
  normalizeTokenInfo,
  poolsFromPayload,
} from '../src/model.mjs';

// Synthetic fixture for unit tests only. It is never served as live market data.
const syntheticPoolPayload = {
  data: [{
    id: 'solana_poolFixture',
    type: 'pool',
    attributes: {
      address: 'poolFixture',
      name: 'FIX / SOL',
      pool_created_at: '2026-12-02T00:00:00Z',
      reserve_in_usd: '20000',
      volume_usd: { h24: '5000' },
      price_change_percentage: { h24: '-4.5' },
      transactions: { h24: { buys: 10, sells: 8, buyers: 9, sellers: 7 } },
    },
    relationships: {
      base_token: { data: { id: 'solana_mintFixture', type: 'token' } },
      quote_token: { data: { id: 'solana_quoteFixture', type: 'token' } },
      dex: { data: { id: 'fixture-dex', type: 'dex' } },
    },
  }],
  included: [
    { id: 'solana_mintFixture', type: 'token', attributes: { address: 'mintFixture', symbol: 'FIX' } },
    { id: 'fixture-dex', type: 'dex', attributes: { name: 'Fixture DEX' } },
  ],
};

test('validates Solana base58 mint shape', () => {
  assert.equal(isSolanaAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'), true);
  assert.equal(isSolanaAddress('not a mint'), false);
  assert.equal(isSolanaAddress('0OIl-invalid'), false);
});

test('normalizes pool fields and age cohort', () => {
  const [pool] = poolsFromPayload(syntheticPoolPayload, Date.parse('2026-12-08T00:00:00Z'));
  assert.equal(pool.reserveUsd, 20000);
  assert.equal(pool.volumeReserveRatio, 0.25);
  assert.equal(pool.ageBucket, '1–7d');
  assert.equal(pool.dex, 'Fixture DEX');
  assert.equal(ageBucket(2), '<24h');
  assert.equal(buildCohorts([pool]).find((row) => row.bucket === '1–7d').count, 1);
});

test('exit stress follows the published constant-product approximation', () => {
  const [row] = exitStress(20000, [1000]);
  assert.equal(Math.round(row.modelledProceedsUsd), 909);
  assert.equal(Math.round(row.modelledImpactPct * 10) / 10, 9.1);
  assert.equal(exitStress(null)[0].modelledProceedsUsd, null);
});

test('token info normalization preserves authority and holder fields', () => {
  const info = normalizeTokenInfo({ data: { attributes: {
    gt_score: '72.5',
    mint_authority: 'no',
    freeze_authority: null,
    holders: { count: 123, distribution_percentage: { top_10: '31.2', '11_20': '8.1', '21_40': '9.4', rest: '51.3' } },
  } } });
  assert.equal(info.gtScore, 72.5);
  assert.equal(info.mintAuthority, 'no');
  assert.equal(info.freezeAuthority, 'unknown');
  assert.equal(info.holders.distributionPercentage.top10, 31.2);
});

test('durability score is bounded and component weights sum to 100', () => {
  const [pool] = poolsFromPayload(syntheticPoolPayload, Date.parse('2026-12-08T00:00:00Z'));
  const result = durabilityBreakdown({
    token: { totalReserveUsd: 20000, volume24hUsd: 5000 },
    info: { gtScore: 70, mintAuthority: 'no', freezeAuthority: 'no', holders: { distributionPercentage: { top10: 25 } } },
    topPool: pool,
    cohortPools: [pool],
  });
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.equal(result.components.reduce((sum, item) => sum + item.weight, 0), 100);
  assert.equal(result.cohortComparison.reservePercentile, 100);
});
