const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isSolanaAddress(value) {
  return typeof value === 'string' && BASE58.test(value.trim());
}

export function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

export function median(values) {
  const clean = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!clean.length) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

export function percentileRank(values, target) {
  const clean = values.filter(Number.isFinite);
  if (!clean.length || !Number.isFinite(target)) return null;
  const belowOrEqual = clean.filter((value) => value <= target).length;
  return Math.round((belowOrEqual / clean.length) * 100);
}

export function ageBucket(ageHours) {
  if (!Number.isFinite(ageHours)) return 'Unknown age';
  if (ageHours < 24) return '<24h';
  if (ageHours < 24 * 7) return '1–7d';
  if (ageHours < 24 * 30) return '7–30d';
  if (ageHours < 24 * 90) return '30–90d';
  return '90d+';
}

const BUCKETS = ['<24h', '1–7d', '7–30d', '30–90d', '90d+'];

export function normalizePool(raw, includedById = new Map(), now = Date.now()) {
  const attrs = raw?.attributes ?? {};
  const createdAt = attrs.pool_created_at ?? null;
  const createdMs = createdAt ? Date.parse(createdAt) : NaN;
  const ageHours = Number.isFinite(createdMs) ? Math.max(0, (now - createdMs) / 3_600_000) : null;
  const reserveUsd = num(attrs.reserve_in_usd);
  const volume24hUsd = num(attrs.volume_usd?.h24);
  const baseId = raw?.relationships?.base_token?.data?.id;
  const quoteId = raw?.relationships?.quote_token?.data?.id;
  const dexId = raw?.relationships?.dex?.data?.id;
  const base = includedById.get(baseId)?.attributes ?? {};
  const quote = includedById.get(quoteId)?.attributes ?? {};
  const dex = includedById.get(dexId)?.attributes ?? {};

  return {
    id: raw?.id ?? attrs.address ?? null,
    address: attrs.address ?? null,
    name: attrs.name ?? 'Unnamed pool',
    dex: dex.name ?? dexId ?? 'Unknown DEX',
    baseToken: {
      address: base.address ?? stripNetworkPrefix(baseId),
      symbol: base.symbol ?? null,
      name: base.name ?? null,
    },
    quoteToken: {
      address: quote.address ?? stripNetworkPrefix(quoteId),
      symbol: quote.symbol ?? null,
      name: quote.name ?? null,
    },
    createdAt,
    ageHours,
    ageBucket: ageBucket(ageHours),
    reserveUsd,
    volume24hUsd,
    volumeReserveRatio: reserveUsd > 0 && volume24hUsd !== null ? volume24hUsd / reserveUsd : null,
    priceChange24hPct: num(attrs.price_change_percentage?.h24),
    transactions24h: {
      buys: num(attrs.transactions?.h24?.buys),
      sells: num(attrs.transactions?.h24?.sells),
      buyers: num(attrs.transactions?.h24?.buyers),
      sellers: num(attrs.transactions?.h24?.sellers),
    },
    fdvUsd: num(attrs.fdv_usd),
    marketCapUsd: num(attrs.market_cap_usd),
  };
}

function stripNetworkPrefix(id) {
  if (!id || typeof id !== 'string') return null;
  const index = id.indexOf('_');
  return index >= 0 ? id.slice(index + 1) : id;
}

export function poolsFromPayload(payload, now = Date.now()) {
  const includedById = new Map((payload?.included ?? []).map((item) => [item.id, item]));
  const data = Array.isArray(payload?.data) ? payload.data : [];
  return data.map((pool) => normalizePool(pool, includedById, now));
}

export function dedupePools(pools) {
  const seen = new Map();
  for (const pool of pools) {
    const key = pool.address || pool.id;
    if (key && !seen.has(key)) seen.set(key, pool);
  }
  return [...seen.values()];
}

export function buildCohorts(pools) {
  return BUCKETS.map((bucket) => {
    const rows = pools.filter((pool) => pool.ageBucket === bucket);
    return {
      bucket,
      count: rows.length,
      medianReserveUsd: median(rows.map((pool) => pool.reserveUsd)),
      medianVolume24hUsd: median(rows.map((pool) => pool.volume24hUsd)),
      medianVolumeReserveRatio: median(rows.map((pool) => pool.volumeReserveRatio)),
      medianPriceChange24hPct: median(rows.map((pool) => pool.priceChange24hPct)),
      shareReserveAtLeast10kPct: rows.length
        ? Math.round((rows.filter((pool) => (pool.reserveUsd ?? 0) >= 10_000).length / rows.length) * 100)
        : null,
    };
  });
}

/**
 * Transparent constant-product style approximation.
 * reserveUsd is treated as total two-sided pool value, so one-sided depth ≈ reserve / 2.
 * For a sale with spot value S against one-sided depth D:
 * modelled proceeds = D * S / (D + S); impact = 1 - proceeds / S = S / (D + S).
 * This is an Exit Door model estimate, not a DEX quote.
 */
export function exitStress(reserveUsd, sizes = [100, 1_000, 10_000]) {
  const depth = Number.isFinite(reserveUsd) && reserveUsd > 0 ? reserveUsd / 2 : null;
  return sizes.map((spotValueUsd) => {
    if (!depth) {
      return { spotValueUsd, modelledProceedsUsd: null, modelledImpactPct: null, proceedsRatioPct: null };
    }
    const proceeds = (depth * spotValueUsd) / (depth + spotValueUsd);
    return {
      spotValueUsd,
      modelledProceedsUsd: proceeds,
      modelledImpactPct: (1 - proceeds / spotValueUsd) * 100,
      proceedsRatioPct: (proceeds / spotValueUsd) * 100,
    };
  });
}

function logScore(value, floor, ceiling) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const ratio = (Math.log10(value) - Math.log10(floor)) / (Math.log10(ceiling) - Math.log10(floor));
  return clamp(ratio * 100);
}

export function durabilityBreakdown({ token, info, topPool, cohortPools = [] }) {
  const reserve = token?.totalReserveUsd ?? topPool?.reserveUsd ?? null;
  const volume = token?.volume24hUsd ?? topPool?.volume24hUsd ?? null;
  const ratio = reserve > 0 && volume !== null ? volume / reserve : null;
  const top10 = info?.holders?.distributionPercentage?.top10 ?? null;
  const gtScore = info?.gtScore ?? null;

  const depthScore = logScore(reserve, 1_000, 1_000_000);
  // Activity is useful, but extreme churn relative to reserve is not treated as durability.
  const activityScore = ratio === null ? 0 : clamp(100 - Math.abs(Math.log10(Math.max(ratio, 0.001)) + 0.3) * 42);
  const ageScore = topPool?.ageHours === null || topPool?.ageHours === undefined
    ? 0
    : clamp((Math.log10(topPool.ageHours + 1) / Math.log10(24 * 90 + 1)) * 100);
  const holderScore = top10 === null ? 0 : clamp(100 - Math.max(0, top10 - 15) * 1.35);
  const authorityScore = authorityPoints(info?.mintAuthority) + authorityPoints(info?.freezeAuthority);
  const gtComponent = gtScore === null ? 0 : clamp(gtScore);

  const components = [
    { key: 'depth', label: 'Reserve depth', score: round1(depthScore), weight: 30, evidence: reserve },
    { key: 'activity', label: 'Volume / reserve balance', score: round1(activityScore), weight: 15, evidence: ratio },
    { key: 'age', label: 'Top-pool age', score: round1(ageScore), weight: 15, evidence: topPool?.ageHours ?? null },
    { key: 'holders', label: 'Holder concentration', score: round1(holderScore), weight: 15, evidence: top10 },
    { key: 'authority', label: 'Mint / freeze authority', score: round1(authorityScore), weight: 10, evidence: null },
    { key: 'gt', label: 'GT Score input', score: round1(gtComponent), weight: 15, evidence: gtScore },
  ];
  const score = components.reduce((sum, item) => sum + (item.score * item.weight) / 100, 0);
  const sameBucket = cohortPools.filter((pool) => pool.ageBucket === topPool?.ageBucket);

  return {
    label: durabilityLabel(score),
    score: round1(score),
    components,
    cohortComparison: {
      bucket: topPool?.ageBucket ?? 'Unknown age',
      poolCount: sameBucket.length,
      reservePercentile: percentileRank(sameBucket.map((pool) => pool.reserveUsd), topPool?.reserveUsd),
      volumeReservePercentile: percentileRank(
        sameBucket.map((pool) => pool.volumeReserveRatio),
        topPool?.volumeReserveRatio,
      ),
      medianReserveUsd: median(sameBucket.map((pool) => pool.reserveUsd)),
      medianVolumeReserveRatio: median(sameBucket.map((pool) => pool.volumeReserveRatio)),
    },
  };
}

function authorityPoints(value) {
  if (value === 'no' || value === false) return 50;
  if (value === 'yes' || value === true) return 0;
  return 20; // unknown/null is neither rewarded as safe nor treated as confirmed active
}

export function durabilityLabel(score) {
  if (score >= 75) return 'Wide door';
  if (score >= 55) return 'Usable door';
  if (score >= 35) return 'Narrow door';
  return 'Trapdoor risk';
}

export function normalizeToken(payload) {
  const attrs = payload?.data?.attributes ?? {};
  return {
    address: attrs.address ?? null,
    name: attrs.name ?? null,
    symbol: attrs.symbol ?? null,
    decimals: num(attrs.decimals),
    imageUrl: safeHttpUrl(attrs.image_url),
    coingeckoCoinId: attrs.coingecko_coin_id ?? null,
    priceUsd: num(attrs.price_usd),
    fdvUsd: num(attrs.fdv_usd),
    marketCapUsd: num(attrs.market_cap_usd),
    totalReserveUsd: num(attrs.total_reserve_in_usd),
    volume24hUsd: num(attrs.volume_usd?.h24),
    normalizedTotalSupply: num(attrs.normalized_total_supply),
    lastTradeTimestamp: attrs.last_trade_timestamp ?? null,
  };
}

export function normalizeTokenInfo(payload) {
  const attrs = payload?.data?.attributes ?? {};
  const distribution = attrs.holders?.distribution_percentage ?? {};
  return {
    address: attrs.address ?? null,
    name: attrs.name ?? null,
    symbol: attrs.symbol ?? null,
    imageUrl: safeHttpUrl(attrs.image_url),
    coingeckoCoinId: attrs.coingecko_coin_id ?? null,
    gtScore: num(attrs.gt_score),
    gtScoreDetails: attrs.gt_score_details ?? null,
    gtVerified: typeof attrs.gt_verified === 'boolean' ? attrs.gt_verified : null,
    mintAuthority: normalizeAuthority(attrs.mint_authority),
    freezeAuthority: normalizeAuthority(attrs.freeze_authority),
    isHoneypot: attrs.is_honeypot ?? null,
    developerHoldingPercentage: num(attrs.developer_holding_percentage),
    holders: {
      count: num(attrs.holders?.count),
      lastUpdated: attrs.holders?.last_updated ?? null,
      distributionPercentage: {
        top10: num(distribution.top_10),
        next10: num(distribution['11_20']),
        next20: num(distribution['21_40']),
        rest: num(distribution.rest),
      },
    },
  };
}

function normalizeAuthority(value) {
  if (value === 'no' || value === false) return 'no';
  if (value === 'yes' || value === true) return 'yes';
  return 'unknown';
}

export function normalizeTopHolders(payload) {
  const attrs = payload?.data?.attributes ?? {};
  const holders = Array.isArray(attrs.holders) ? attrs.holders : [];
  return {
    lastUpdatedAt: attrs.last_updated_at ?? null,
    holders: holders.slice(0, 10).map((holder) => ({
      rank: num(holder.rank),
      address: holder.address ?? null,
      label: holder.label ?? null,
      percentage: num(holder.percentage),
      valueUsd: num(holder.value),
    })),
    top10Percentage: holders.slice(0, 10).reduce((sum, holder) => sum + (num(holder.percentage) ?? 0), 0),
  };
}

function safeHttpUrl(value) {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function round1(value) {
  return Math.round(value * 10) / 10;
}
