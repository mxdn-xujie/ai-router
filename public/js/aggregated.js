let modelLibraryCache = [];

async function loadAggregated() {
  const res = await fetch(`${API_BASE}/api/aggregated`);
  let aggModels = await res.json();
  const container = document.getElementById('aggregated-list');

  const searchText = (document.getElementById('agg-search').value || '').trim().toLowerCase();
  if (searchText) {
    aggModels = aggModels.filter(a =>
      a.name.toLowerCase().includes(searchText)
      || (a.description && a.description.toLowerCase().includes(searchText))
    );
  }

  if (!aggModels.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">⚡</div>
        <p>${searchText ? '未找到匹配的聚合模型' : '尚未创建聚合模型'}</p>
      </div>`;
    return;
  }

  const strategyLabels = { fastest: '能力优先 + 最快响应', round_robin: '能力优先 + 轮询', random: '能力优先 + 随机' };

  container.innerHTML = aggModels.map(a => `
    <div class="agg-card">
      <div class="agg-header">
        <div class="agg-name">⚡ ${escapeHtml(a.name)}</div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="agg-strategy-badge">${strategyLabels[a.routingStrategy] || a.routingStrategy}</span>
          <button class="btn btn-ghost btn-sm" onclick="editAggregated('${a.id}')">✏️ 编辑</button>
          <button class="btn btn-danger btn-sm" onclick="deleteAggregated('${a.id}')">🗑️ 删除</button>
        </div>
      </div>
      ${a.description ? `<p style="font-size:13px;color:var(--text-secondary);margin-bottom:8px;">${escapeHtml(a.description)}</p>` : ''}
      <div style="font-size:13px;color:var(--text-muted);margin-bottom:4px;">上游模型:</div>
      <div class="agg-models">
        ${a.modelIds.map(mid => {
          const m = modelLibraryCache.find(x => x.id === mid);
          return `<span class="agg-model-tag">${m ? escapeHtml(m.modelId) : mid}</span>`;
        }).join('')}
      </div>
      ${a.capabilities && a.capabilities.length ? `
        <div class="model-caps" style="margin-top:8px;">
          ${a.capabilities.map(c => {
            const labels = { vision: '图片识别', tool_call: '工具调用', reasoning: '推理' };
            return `<span class="cap-tag cap-${c}">${labels[c] || c}</span>`;
          }).join('')}
        </div>` : ''}
    </div>
  `).join('');
}

function renderAggModelSelect(checkedIds) {
  const searchText = (document.getElementById('agg-model-search').value || '').trim().toLowerCase();
  const selectContainer = document.getElementById('agg-model-select');

  let filtered = modelLibraryCache;
  if (searchText) {
    filtered = filtered.filter(m =>
      m.modelId.toLowerCase().includes(searchText)
      || m.providerName.toLowerCase().includes(searchText)
    );
  }

  filtered.sort((a, b) => {
    const aOk = a.latency && a.latency.status === 'ok';
    const bOk = b.latency && b.latency.status === 'ok';
    if (aOk && !bOk) return -1;
    if (!aOk && bOk) return 1;
    if (aOk && bOk) return (a.latency.latency || 0) - (b.latency.latency || 0);
    return 0;
  });

  if (!filtered.length) {
    selectContainer.innerHTML = '<div style="padding:12px;color:var(--text-muted);">' + (searchText ? '未找到匹配模型' : '模型库为空，请先搜索模型') + '</div>';
    return;
  }

  selectContainer.innerHTML = filtered.map(m => {
    const isChecked = checkedIds.includes(m.id);
    const latencyBadge = renderLatencyBadgeInline(m.latency);
    return `
      <label class="checkbox-item ${isChecked ? 'selected' : ''}" style="display:flex;justify-content:space-between;align-items:center;width:100%;">
        <span><input type="checkbox" value="${m.id}" class="agg-model-check" ${isChecked ? 'checked' : ''}> ${escapeHtml(m.modelId)} <span style="color:var(--text-muted);font-size:11px;">(${m.providerName})</span></span>
        ${latencyBadge}
      </label>
    `;
  }).join('');
}

function filterAggModelSelect() {
  const checkedIds = Array.from(document.querySelectorAll('.agg-model-check:checked')).map(c => c.value);
  renderAggModelSelect(checkedIds);
}

function selectAllAvailableModels() {
  const availableIds = modelLibraryCache
    .filter(m => m.latency && m.latency.status === 'ok')
    .map(m => m.id);
  renderAggModelSelect(availableIds);
}

async function showAddAggregatedModal() {
  document.getElementById('modal-agg-title').textContent = '创建聚合模型';
  document.getElementById('agg-edit-id').value = '';
  document.getElementById('agg-name').value = '';
  document.getElementById('agg-description').value = '';
  document.getElementById('agg-strategy').value = 'fastest';
  document.querySelectorAll('.agg-cap-check').forEach(c => c.checked = false);

  const res = await fetch(`${API_BASE}/api/models`);
  modelLibraryCache = await res.json();

  document.getElementById('agg-model-search').value = '';
  renderAggModelSelect([]);

  openModal('modal-aggregated');
}

async function editAggregated(id) {
  const res = await fetch(`${API_BASE}/api/aggregated`);
  const aggModels = await res.json();
  const a = aggModels.find(x => x.id === id);
  if (!a) return;

  document.getElementById('modal-agg-title').textContent = '编辑聚合模型';
  document.getElementById('agg-edit-id').value = a.id;
  document.getElementById('agg-name').value = a.name;
  document.getElementById('agg-description').value = a.description;
  document.getElementById('agg-strategy').value = a.routingStrategy;

  const modelRes = await fetch(`${API_BASE}/api/models`);
  modelLibraryCache = await modelRes.json();

  document.getElementById('agg-model-search').value = '';
  renderAggModelSelect(a.modelIds);

  document.querySelectorAll('.agg-cap-check').forEach(c => {
    c.checked = a.capabilities && a.capabilities.includes(c.value);
  });

  openModal('modal-aggregated');
}

async function saveAggregated() {
  const editId = document.getElementById('agg-edit-id').value;
  const modelIds = Array.from(document.querySelectorAll('.agg-model-check:checked')).map(c => c.value);
  const capabilities = Array.from(document.querySelectorAll('.agg-cap-check:checked')).map(c => c.value);

  const data = {
    name: document.getElementById('agg-name').value,
    description: document.getElementById('agg-description').value,
    routingStrategy: document.getElementById('agg-strategy').value,
    modelIds,
    capabilities,
  };

  if (!data.name) { toast('请输入聚合模型名称', 'error'); return; }
  if (!modelIds.length) { toast('请至少选择一个上游模型', 'error'); return; }

  try {
    let res;
    if (editId) {
      res = await fetch(`${API_BASE}/api/aggregated/${editId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } else {
      res = await fetch(`${API_BASE}/api/aggregated`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    }
    const result = await res.json();
    if (!res.ok) { toast(result.error || '保存失败', 'error'); return; }
    toast(editId ? '聚合模型已更新' : '聚合模型已创建', 'success');
    closeModal('modal-aggregated');
    loadAggregated();
  } catch (err) {
    toast('保存失败: ' + err.message, 'error');
  }
}

async function deleteAggregated(id) {
  if (!confirm('确定要删除此聚合模型吗？')) return;
  await fetch(`${API_BASE}/api/aggregated/${id}`, { method: 'DELETE' });
  toast('聚合模型已删除', 'success');
  loadAggregated();
}
