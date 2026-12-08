const $ = (selector) => document.querySelector(selector);
let currentReport = null;

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compactMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function fmtMoney(value, compact = false) {
  return Number.isFinite(value) ? (compact ? compactMoney : money).format(value) : 'Not returned';
}
function fmtNumber(value, suffix = '') {
  return Number.isFinite(value) ? `${number.format(value)}${suffix}` : 'Not returned';
}
function fmtPrice(value) {
  if (!Number.isFinite(value)) return 'Not returned';
  return value >= 1 ? money.format(value) : `$${value.toPrecision(4)}`;
}
function fmtAge(hours) {
  if (!Number.isFinite(hours)) return 'Unknown';
  if (hours < 24) return `${number.format(hours)}h`;
  if (hours < 24 * 90) return `${number.format(hours / 24)}d`;
  return `${number.format(hours / (24 * 365))}y`;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}
function sourceText(report, label) {
  const source = report.sources.find((item) => item.label === label);
  return source ? `${source.endpoint} · fetched ${source.fetchedAt ?? 'not requested'}` : '';
}

async function loadHealth() {
  try {
    const response = await fetch('/api/health');
    const health = await response.json();
    $('#mode-badge').textContent = health.analystKeyConfigured
      ? 'CoinGecko Analyst mode'
      : 'Setup: public GeckoTerminal fallback · Analyst key not configured';
  } catch {
    $('#mode-badge').textContent = 'Data mode unavailable';
  }
}

async function loadCohort() {
  try {
    const response = await fetch('/api/cohort');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Cohort request failed.');
    renderCohort(data);
  } catch (error) {
    $('#cohort-meta').textContent = error.message;
    $('#cohort-table').innerHTML = '<tr><td colspan="7">Cohort data unavailable. No substitute data has been inserted.</td></tr>';
    $('#cohort-chart').innerHTML = '<p class="muted">Chart unavailable until the provider responds.</p>';
  }
}

function renderCohort(data) {
  $('#cohort-meta').textContent = `${data.sampleSize} unique Solana pools · generated ${data.generatedAt} · ${data.mode}`;
  $('#cohort-limitations').textContent = data.limitations;
  const max = Math.max(...data.cohorts.map((row) => row.medianReserveUsd || 0), 1);
  $('#cohort-chart').innerHTML = data.cohorts.map((row) => `
    <div class="cohort-bar">
      <strong>${fmtMoney(row.medianReserveUsd, true)}</strong>
      <div class="bar-track"><div class="bar-fill" style="height:${Math.max(2, ((row.medianReserveUsd || 0) / max) * 100)}%"></div></div>
      <span>${escapeHtml(row.bucket)}</span><span>${row.count} pools</span>
    </div>`).join('');
  $('#cohort-table').innerHTML = data.cohorts.map((row) => `
    <tr>
      <td>${escapeHtml(row.bucket)}</td><td>${row.count}</td><td>${fmtMoney(row.medianReserveUsd)}</td>
      <td>${fmtMoney(row.medianVolume24hUsd)}</td><td>${fmtNumber(row.medianVolumeReserveRatio, '×')}</td>
      <td>${fmtNumber(row.medianPriceChange24hPct, '%')}</td><td>${fmtNumber(row.shareReserveAtLeast10kPct, '%')}</td>
    </tr>`).join('');
}

async function buildReport(mint) {
  const status = $('#status');
  const button = $('#submit-button');
  status.className = 'status';
  status.textContent = 'Fetching Solana token, pool, holder, and cohort data…';
  button.disabled = true;
  try {
    const response = await fetch(`/api/report?mint=${encodeURIComponent(mint)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Report request failed.');
    currentReport = data;
    renderReport(data);
    status.textContent = `Report generated ${data.generatedAt}.`;
    $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    status.className = 'status error';
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function renderReport(report) {
  const token = report.token;
  const info = report.info;
  const name = info?.name || token.name || 'Solana token';
  const symbol = info?.symbol || token.symbol || '';
  $('#report').hidden = false;
  $('#report-title').textContent = `${name}${symbol ? ` (${symbol})` : ''}`;
  $('#report-subtitle').textContent = `${report.mint} · price ${fmtPrice(token.priceUsd)} · generated ${report.generatedAt} · ${report.mode}`;
  $('#report-warnings').innerHTML = report.warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join('');

  $('#durability-score').textContent = report.durability.score;
  $('#durability-label').textContent = report.durability.label;
  $('#metric-reserve').textContent = fmtMoney(token.totalReserveUsd ?? report.topPool?.reserveUsd);
  $('#metric-reserve-source').textContent = sourceText(report, 'token');
  $('#metric-volume').textContent = fmtMoney(token.volume24hUsd ?? report.topPool?.volume24hUsd);
  $('#metric-volume-source').textContent = sourceText(report, 'token');
  $('#metric-gt').textContent = fmtNumber(info?.gtScore);
  $('#metric-gt-source').textContent = sourceText(report, 'token-info');

  $('#components').innerHTML = report.durability.components.map((component) => `
    <div class="component">
      <span>${escapeHtml(component.label)} <small>· ${component.weight}% weight</small></span>
      <strong>${component.score}</strong>
      <div class="meter" aria-label="${escapeHtml(component.label)} score ${component.score} of 100"><span style="width:${component.score}%"></span></div>
    </div>`).join('');

  const comparison = report.cohort.comparison;
  $('#cohort-comparison').innerHTML = definitionRows([
    ['Top-pool age bucket', comparison.bucket],
    ['Pools in bucket', comparison.poolCount],
    ['Reserve percentile', fmtNumber(comparison.reservePercentile, 'th')],
    ['Volume/reserve percentile', fmtNumber(comparison.volumeReservePercentile, 'th')],
    ['Bucket median reserve', fmtMoney(comparison.medianReserveUsd)],
    ['Bucket median volume/reserve', fmtNumber(comparison.medianVolumeReserveRatio, '×')],
  ]);

  const distribution = info?.holders?.distributionPercentage;
  $('#risk-list').innerHTML = definitionRows([
    ['Mint authority', authorityLabel(info?.mintAuthority)],
    ['Freeze authority', authorityLabel(info?.freezeAuthority)],
    ['Holder count', fmtNumber(info?.holders?.count)],
    ['Top 10 holders', fmtNumber(distribution?.top10, '%')],
    ['Holders 11–20', fmtNumber(distribution?.next10, '%')],
    ['Holders 21–40', fmtNumber(distribution?.next20, '%')],
    ['Analyst top-10 check', report.topHolders ? `${number.format(report.topHolders.top10Percentage)}%` : 'Unavailable in current mode'],
  ]);

  $('#stress-table').innerHTML = report.exitStress.map((row) => `
    <tr><td>${fmtMoney(row.spotValueUsd)}</td><td>${fmtMoney(row.modelledProceedsUsd)}</td>
    <td>${fmtNumber(row.proceedsRatioPct, '%')}</td><td>${fmtNumber(row.modelledImpactPct, '%')}</td></tr>`).join('');

  $('#pool-table').innerHTML = report.topPools.length ? report.topPools.map((pool) => `
    <tr><td>${escapeHtml(pool.name)}</td><td>${escapeHtml(pool.dex)}</td><td>${fmtAge(pool.ageHours)}</td>
    <td>${fmtMoney(pool.reserveUsd)}</td><td>${fmtMoney(pool.volume24hUsd)}</td>
    <td>${fmtNumber(pool.volumeReserveRatio, '×')}</td><td>${fmtNumber(pool.priceChange24hPct, '%')}</td></tr>`).join('')
    : '<tr><td colspan="7">No top pools returned.</td></tr>';

  $('#source-list').innerHTML = report.sources.map((source) => `
    <li><strong>${escapeHtml(source.label)}</strong>: <code>${escapeHtml(source.endpoint)}</code> · ${source.ok ? `fetched ${escapeHtml(source.fetchedAt)} · cache ${escapeHtml(source.cache)}` : escapeHtml(source.error?.message || 'unavailable')}</li>`).join('');
}

function definitionRows(rows) {
  return rows.map(([term, value]) => `<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd>`).join('');
}
function authorityLabel(value) {
  if (value === 'no') return 'Disabled / no';
  if (value === 'yes') return 'Active / yes';
  return 'Unknown / not returned';
}

$('#report-form').addEventListener('submit', (event) => {
  event.preventDefault();
  buildReport($('#mint').value.trim());
});
document.querySelectorAll('[data-mint]').forEach((button) => {
  button.addEventListener('click', () => {
    $('#mint').value = button.dataset.mint;
    buildReport(button.dataset.mint);
  });
});
$('#copy-share').addEventListener('click', async () => {
  if (!currentReport) return;
  const token = currentReport.token;
  const symbol = currentReport.info?.symbol || token.symbol || 'token';
  const stress = currentReport.exitStress.find((row) => row.spotValueUsd === 1000);
  const text = `Exit Door report: ${symbol} scores ${currentReport.durability.score}/100 (${currentReport.durability.label}) for liquidity durability. Total reserve ${fmtMoney(token.totalReserveUsd)}; modelled $1k exit impact ${fmtNumber(stress?.modelledImpactPct, '%')}. Model estimate, not a quote. Data powered by CoinGecko API. Mint: ${currentReport.mint}`;
  await navigator.clipboard.writeText(text);
  $('#status').textContent = 'Share text copied.';
});
$('#download-report').addEventListener('click', () => {
  if (!currentReport) return;
  const blob = new Blob([JSON.stringify(currentReport, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `exit-door-${currentReport.mint}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});
$('#print-report').addEventListener('click', () => window.print());

const initialMint = new URLSearchParams(location.search).get('mint');
if (initialMint) {
  $('#mint').value = initialMint;
  buildReport(initialMint);
}
loadHealth();
loadCohort();
