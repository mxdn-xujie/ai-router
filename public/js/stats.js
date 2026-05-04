async function loadStats() {
  const res = await fetch(`${API_BASE}/api/stats`);
  const data = await res.json();
  const container = document.getElementById('stats-list');
  const summary = data.summary || {};
  const upstreamModels = data.upstreamModels || {};
  const aggregatedModels = data.aggregatedModels || {};

  const upstreamKeys = Object.keys(upstreamModels);
  const aggKeys = Object.keys(aggregatedModels);

  if (!upstreamKeys.length && !aggKeys.length && !summary.totalRequests) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <div class="icon">📊</div>
        <p>暂无调用统计数据</p>
      </div>`;
    return;
  }

  function formatUptime(ms) {
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    let parts = [];
    if (d > 0) parts.push(`${d}天`);
    if (h > 0) parts.push(`${h}小时`);
    if (m > 0) parts.push(`${m}分`);
    parts.push(`${sec}秒`);
    return parts.join(' ');
  }

  function formatTokens(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toString();
  }

  const uptimeStr = summary.uptimeMs ? formatUptime(summary.uptimeMs) : '0秒';

  function renderModelCard(key, s, typeLabel) {
    const [providerId, modelId] = key.split('::');
    const modelSuccessRate = s.totalRequests > 0 ? ((s.successRequests / s.totalRequests) * 100).toFixed(1) : '0.0';
    const providerName = s._providerName || providerId || '';
    return `
      <div class="stat-card">
        <div class="stat-model-id">${escapeHtml(modelId || key)}</div>
        ${providerName ? `<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">提供商: ${escapeHtml(providerName)}</div>` : ''}
        <div class="stat-row"><span>总请求</span><span class="stat-value">${s.totalRequests}</span></div>
        <div class="stat-row"><span>成功</span><span class="stat-value" style="color:var(--success)">${s.successRequests}</span></div>
        <div class="stat-row"><span>失败</span><span class="stat-value" style="color:var(--danger)">${s.failedRequests}</span></div>
        <div class="stat-row"><span>成功率</span><span class="stat-value">${modelSuccessRate}%</span></div>
        <div class="stat-row"><span>平均响应时间</span><span class="stat-value">${s.avgResponseTime}ms</span></div>
        <div class="stat-row"><span>最近响应时间</span><span class="stat-value">${s.lastResponseTime}ms</span></div>
        <div class="stat-row"><span>总Token</span><span class="stat-value">${formatTokens(s.totalTokens || 0)}</span></div>
        ${s.lastUsed ? `<div class="stat-row"><span>最近使用</span><span class="stat-value">${new Date(s.lastUsed).toLocaleString('zh-CN')}</span></div>` : ''}
      </div>
    `;
  }

  function renderAggCard(key, s) {
    const aggId = s._aggId || key.replace('rr_', '');
    const aggModel = null;
    const label = `聚合模型 (${aggId})`;
    const modelSuccessRate = s.totalRequests > 0 ? ((s.successRequests / s.totalRequests) * 100).toFixed(1) : '0.0';
    return `
      <div class="stat-card">
        <div class="stat-model-id">${escapeHtml(label)}</div>
        <div class="stat-row"><span>总请求</span><span class="stat-value">${s.totalRequests}</span></div>
        <div class="stat-row"><span>成功</span><span class="stat-value" style="color:var(--success)">${s.successRequests}</span></div>
        <div class="stat-row"><span>失败</span><span class="stat-value" style="color:var(--danger)">${s.failedRequests}</span></div>
        <div class="stat-row"><span>成功率</span><span class="stat-value">${modelSuccessRate}%</span></div>
        ${s.lastUsed ? `<div class="stat-row"><span>最近使用</span><span class="stat-value">${new Date(s.lastUsed).toLocaleString('zh-CN')}</span></div>` : ''}
      </div>
    `;
  }

  container.innerHTML = `
    <div style="grid-column:1/-1;">
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:16px;margin-bottom:24px;">
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:36px;font-weight:700;color:var(--accent);">${summary.totalRequests || 0}</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">总调用次数</div>
        </div>
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:36px;font-weight:700;color:var(--success);">${summary.successRate || '0.0'}%</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">成功率</div>
        </div>
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:36px;font-weight:700;color:var(--warning);">${summary.avgResponseTime || 0}ms</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">平均响应时间</div>
        </div>
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:36px;font-weight:700;color:var(--danger);">${summary.totalFailed || 0}</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">失败次数</div>
        </div>
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:36px;font-weight:700;color:var(--info);">${formatTokens(summary.totalTokens || 0)}</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">总使用Token</div>
        </div>
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-size:28px;font-weight:700;color:#a78bfa;">${uptimeStr}</div>
          <div style="font-size:14px;color:var(--text-secondary);margin-top:4px;">系统运行时间</div>
        </div>
      </div>
    </div>
    ${upstreamKeys.length > 0 ? `
      <div style="grid-column:1/-1;">
        <h3 style="font-size:16px;font-weight:600;margin-bottom:12px;">🔌 上游模型详情</h3>
      </div>
      ${upstreamKeys.map(key => renderModelCard(key, upstreamModels[key], 'upstream')).join('')}
    ` : ''}
    ${aggKeys.length > 0 ? `
      <div style="grid-column:1/-1;">
        <h3 style="font-size:16px;font-weight:600;margin-bottom:12px;margin-top:${upstreamKeys.length > 0 ? '24px' : '0'};">⚡ 聚合模型详情</h3>
      </div>
      ${aggKeys.map(key => renderAggCard(key, aggregatedModels[key])).join('')}
    ` : ''}
  `;
}
