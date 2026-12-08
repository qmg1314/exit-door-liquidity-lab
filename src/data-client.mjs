import {
  buildCohorts,
  dedupePools,
  durabilityBreakdown,
  exitStress,
  isSolanaAddress,
  normalizeToken,
  normalizeTokenInfo,
  normalizeTopHolders,
  poolsFromPayload,
} from './model.mjs';

export class UpstreamError extends Error {
  constructor(message, { status = 502, code = 'upstream_error', endpoint = null } = {}) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
    this.code = code;
    this.endpoint = endpoint;
  }
}

export function createDataClient({
  apiKey = '',
  fetchImpl = globalThis.fetch,
  timeoutMs = 12_000,
  cacheTtlMs = 60_000,
  now = () => Date.now(),
} = {}) {
  const cache = new Map();
  const mode = apiKey ? 'coingecko-pro' : 'geckoterminal-public';
  const baseUrl = apiKey
    ? 'https://pro-api.coingecko.com/api/v3/onchain'
    : 'https://api.geckoterminal.com/api/v2';

  async function getJson(path, { optional = false } = {}) {
    const cacheKey = `${mode}:${path}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now()) return { ...cached.value, cache: 'hit' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const fetchedAt = new Date(now()).toISOString();
    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          accept: 'application/json',
          ...(apiKey ? { 'x-cg-pro-api-key': apiKey } : {}),
        },
      });
      const text = await response.text();
      let payload = null;
      try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }

      if (!response.ok) {
        const status = response.status === 429 ? 429 : response.status === 404 ? 404 : 502;
        const code = response.status === 429
          ? 'rate_limited'
          : response.status === 404
            ? 'not_found'
            : response.status === 401 || response.status === 403
              ? 'upstream_auth_or_plan'
              : 'upstream_error';
        const message = response.status === 429
          ? 'The data provider rate-limited this request. Wait a moment and retry.'
          : response.status === 404
            ? 'No matching Solana token or pool data was returned.'
            : 'The data provider could not complete this request.';
        if (optional) return { ok: false, payload: null, endpoint: path, fetchedAt, cache: 'miss', error: { code, status: response.status, message } };
        throw new UpstreamError(message, { status, code, endpoint: path });
      }
      if (!payload || typeof payload !== 'object') {
        if (optional) return { ok: false, payload: null, endpoint: path, fetchedAt, cache: 'miss', error: { code: 'invalid_payload', message: 'Provider returned an unreadable payload.' } };
        throw new UpstreamError('Provider returned an unreadable payload.', { code: 'invalid_payload', endpoint: path });
      }
      const value = { ok: true, payload, endpoint: path, fetchedAt, cache: 'miss' };
      cache.set(cacheKey, { expiresAt: now() + cacheTtlMs, value });
      return value;
    } catch (error) {
      if (error instanceof UpstreamError) throw error;
      const timedOut = error?.name === 'AbortError';
      const wrapped = new UpstreamError(
        timedOut ? 'The data provider timed out.' : 'Could not reach the data provider.',
        { status: timedOut ? 504 : 502, code: timedOut ? 'upstream_timeout' : 'upstream_unreachable', endpoint: path },
      );
      if (optional) return { ok: false, payload: null, endpoint: path, fetchedAt, cache: 'miss', error: { code: wrapped.code, message: wrapped.message } };
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }
  }

  async function getCohort() {
    const requests = [
      ['trending', '/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1'],
      ['new', '/networks/solana/new_pools?include=base_token,quote_token,dex&page=1'],
    ];
    if (apiKey) {
      requests.push(
        ['megafilter-volume', '/pools/megafilter?networks=solana&include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc'],
        ['megafilter-age', '/pools/megafilter?networks=solana&include=base_token,quote_token,dex&page=1&sort=pool_created_at_desc'],
      );
    }
    const settled = await Promise.all(requests.map(async ([label, path]) => [label, await getJson(path, { optional: true })]));
    const successes = settled.filter(([, result]) => result.ok);
    if (!successes.length) {
      const first = settled[0]?.[1];
      throw new UpstreamError(first?.error?.message ?? 'Cohort data is unavailable.', {
        status: first?.error?.status === 429 ? 429 : 502,
        code: first?.error?.code ?? 'cohort_unavailable',
        endpoint: first?.endpoint ?? null,
      });
    }
    const pools = dedupePools(successes.flatMap(([, result]) => poolsFromPayload(result.payload, now())));
    return {
      mode,
      generatedAt: new Date(now()).toISOString(),
      sampleSize: pools.length,
      cohorts: buildCohorts(pools),
      pools,
      sources: settled.map(([label, result]) => sourceRecord(label, result)),
      limitations: cohortLimitations(mode),
    };
  }

  async function getReport(mint) {
    if (!isSolanaAddress(mint)) {
      throw new UpstreamError('Enter a valid Solana mint address (32–44 base58 characters).', {
        status: 400,
        code: 'invalid_mint',
      });
    }
    const encoded = encodeURIComponent(mint.trim());
    const [tokenResult, infoResult, cohort, holdersResult] = await Promise.all([
      getJson(`/networks/solana/tokens/${encoded}?include=top_pools`),
      getJson(`/networks/solana/tokens/${encoded}/info`, { optional: true }),
      getCohort(),
      apiKey
        ? getJson(`/networks/solana/tokens/${encoded}/top_holders?holders=10`, { optional: true })
        : Promise.resolve({ ok: false, payload: null, endpoint: `/networks/solana/tokens/${encoded}/top_holders?holders=10`, fetchedAt: null, cache: 'not-requested', error: { code: 'analyst_key_required', message: 'Top holders enhancement requires the CoinGecko Analyst key.' } }),
    ]);

    const token = normalizeToken(tokenResult.payload);
    const includedById = new Map((tokenResult.payload.included ?? []).map((item) => [item.id, item]));
    const topPoolIds = tokenResult.payload.data?.relationships?.top_pools?.data?.map((item) => item.id) ?? [];
    const includedPools = (tokenResult.payload.included ?? []).filter((item) => item.type === 'pool');
    const orderedPools = [
      ...topPoolIds.map((id) => includedPools.find((pool) => pool.id === id)).filter(Boolean),
      ...includedPools.filter((pool) => !topPoolIds.includes(pool.id)),
    ];
    const topPools = poolsFromPayload({ data: orderedPools, included: tokenResult.payload.included ?? [] }, now())
      .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
    const topPool = topPools[0] ?? null;
    const info = infoResult.ok ? normalizeTokenInfo(infoResult.payload) : null;
    const durability = durabilityBreakdown({ token, info, topPool, cohortPools: cohort.pools });

    return {
      mode,
      generatedAt: new Date(now()).toISOString(),
      mint: mint.trim(),
      token,
      info,
      topPool,
      topPools: topPools.slice(0, 5),
      topHolders: holdersResult.ok ? normalizeTopHolders(holdersResult.payload) : null,
      cohort: {
        sampleSize: cohort.sampleSize,
        cohorts: cohort.cohorts,
        comparison: durability.cohortComparison,
        limitations: cohort.limitations,
      },
      durability,
      exitStress: exitStress(token.totalReserveUsd ?? topPool?.reserveUsd ?? null),
      sources: [
        sourceRecord('token', tokenResult),
        sourceRecord('token-info', infoResult),
        sourceRecord('top-holders', holdersResult),
        ...cohort.sources,
      ],
      warnings: [
        ...(infoResult.ok ? [] : ['Token info was unavailable, so GT Score, authority, and holder-distribution inputs may be missing.']),
        ...(holdersResult.ok ? [] : [holdersResult.error?.message ?? 'Top holders enhancement was unavailable.']),
        ...(topPool ? [] : ['No top pool was returned for this mint.']),
      ],
    };
  }

  return {
    mode,
    hasAnalystKey: Boolean(apiKey),
    getCohort,
    getReport,
  };
}

function sourceRecord(label, result) {
  return {
    label,
    endpoint: result.endpoint,
    fetchedAt: result.fetchedAt,
    cache: result.cache,
    ok: result.ok,
    ...(result.error ? { error: result.error } : {}),
  };
}

function cohortLimitations(mode) {
  return mode === 'coingecko-pro'
    ? 'Age cohorts are a live cross-section from trending, new, and megafilter pool samples—not a historical survival panel. Older buckets are subject to survivorship and discovery bias.'
    : 'Public fallback cohorts use trending and new pools only; megafilter and top holders require the CoinGecko Analyst key. This is a live cross-section, not a historical survival panel.';
}
