async function loadModels() {
  const providerId = document.getElementById('filter-provider').value;
  const capability = document.getElementById('filter-capability').value;
  const searchText = (document.getElementById('filter-search').value || '').trim().toLowerCase();
  const showUnavailable = document.getElementById('filter-show-unavailable').checked;
  let url = `${API_BASE}/api/models?`;
  if (providerId) url += `providerId=${providerId}&`;
  if (capability) url += `capability=${capability}&`;

  const res = await fetch(url);
  let models = await res.json();

  if (searchText) {
    models = models.filter(m =>
      m.modelId.toLowerCase().includes(searchText)
      || m.providerName.toLowerCase().includes(searchText)
      || m.ownedBy.toLowerCase().includes(searchText)
      || (m.displayName && m.displayName.toLowerCase().includes(searchText))
    );
  }

  const sortLatency = document.getElementById('filter-sort-latency').checked;
  if (sortLatency) {
    models.sort((a, b) => {
      const aOk = a.latency && a.latency.status === 'ok';
      const bOk = b.latency && b.latency.status === 'ok';
      if (aOk && !bOk) return -1;
      if (!aOk && bOk) return 1;
      if (aOk && bOk) return (a.latency.latency || 0) - (b.latency.latency || 0);
      return 0;
    });
  }

  if (!showUnavailable) {
    models = models.filter(m => m.latency && m.latency.status === 'ok');
  }

  const container = document.getElementById('models-list');

  if (!models.length) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <div class="icon">📦</div>
        <p>${searchText ? '未找到匹配的模型' : '模型库为空，请先添加提供商并搜索模型'}</p>
      </div>`;
    return;
  }

  container.innerHTML = models.map(m => {
    const latencyHtml = renderLatencyBadge(m.latency);
    return `
    <div class="model-item">
      <div class="model-main">
        <div class="model-id">${escapeHtml(m.modelId)}</div>
        <div class="model-provider">${escapeHtml(m.providerName)} · ${escapeHtml(m.ownedBy)}</div>
        <div class="model-caps">
          ${m.capabilities.map(c => {
            const labels = { vision: '图片识别', tool_call: '工具调用', reasoning: '推理' };
            return `<span class="cap-tag cap-${c}">${labels[c] || c}</span>`;
          }).join('')}
        </div>
      </div>
      ${latencyHtml}
    </div>`;
  }).join('');
}
