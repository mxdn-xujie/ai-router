const API_BASE = '';

function toast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function switchPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');
  if (page === 'providers') loadProviders();
  if (page === 'models') loadModels();
  if (page === 'aggregated') loadAggregated();
  if (page === 'stats') loadStats();
  if (page === 'test') loadTestModels();
}

function openModal(id) {
  document.getElementById(id).classList.add('show');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('show');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function maskKey(key) {
  if (!key) return '未设置';
  if (key.length <= 8) return '****';
  return key.slice(0, 4) + '****' + key.slice(-4);
}

function renderLatencyBadge(latency) {
  if (!latency) {
    return '<span class="model-latency-badge latency-unknown">未检测</span>';
  }
  if (latency.status === 'error' || latency.status === 'timeout') {
    const label = latency.status === 'timeout' ? '超时' : '错误';
    return `<span class="model-latency-badge latency-error" title="${escapeHtml(latency.error || '')}">${label}</span>`;
  }
  if (latency.status === 'no_provider') {
    return '<span class="model-latency-badge latency-error">不可用</span>';
  }
  if (latency.latency !== null && latency.latency !== undefined) {
    const ms = latency.latency;
    let cls = 'latency-fast';
    if (ms > 5000) cls = 'latency-very-slow';
    else if (ms > 3000) cls = 'latency-slow';
    else if (ms > 1500) cls = 'latency-medium';
    return `<span class="model-latency-badge ${cls}">${ms}ms</span>`;
  }
  return '<span class="model-latency-badge latency-unknown">未检测</span>';
}

function renderLatencyBadgeInline(latency) {
  if (!latency || !latency.status || latency.status !== 'ok' || latency.latency === null) {
    return '<span style="font-size:11px;color:#6b7280;">—</span>';
  }
  const ms = latency.latency;
  let color = '#22c55e';
  if (ms > 5000) color = '#ef4444';
  else if (ms > 3000) color = '#f97316';
  else if (ms > 1500) color = '#eab308';
  return `<span style="font-size:11px;color:${color};font-weight:600;">${ms}ms</span>`;
}

let providerTemplates = {};

async function loadProviderTemplates() {
  const res = await fetch(`${API_BASE}/api/provider-templates`);
  providerTemplates = await res.json();
  buildProviderSearchIndex();
}
