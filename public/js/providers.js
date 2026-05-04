async function loadProviders() {
  const res = await fetch(`${API_BASE}/api/providers`);
  const providers = await res.json();
  const container = document.getElementById('providers-list');

  if (!providers.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">🔌</div>
        <p>尚未添加任何提供商，点击上方按钮添加</p>
      </div>`;
    return;
  }

  container.innerHTML = providers.map(p => `
    <div class="provider-card">
      <div class="provider-header">
        <div class="provider-name">
          <span class="status-dot ${p.enabled ? 'active' : 'inactive'}"></span>
          ${escapeHtml(p.name)}
          <span class="provider-type-badge">${p.type}</span>
          ${p.singleModel ? '<span class="provider-type-badge" style="background:var(--info-light);color:var(--info);">单独模型</span>' : ''}
        </div>
        <div class="provider-actions">
          ${!p.singleModel ? `<button class="btn btn-success btn-sm" onclick="scanModels('${p.id}')">🔍 搜索模型</button>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="editProvider('${p.id}')">✏️ 编辑</button>
          <button class="btn btn-danger btn-sm" onclick="deleteProvider('${p.id}')">🗑️ 删除</button>
        </div>
      </div>
      <div class="provider-meta">
        <span>🌐 ${escapeHtml(p.baseUrl)}</span>
        <span>🔑 ${maskKey(p.apiKey)}</span>
      </div>
    </div>
  `).join('');

  updateProviderFilter(providers);
}

function updateProviderFilter(providers) {
  const select = document.getElementById('filter-provider');
  const current = select.value;
  select.innerHTML = '<option value="">全部提供商</option>' +
    providers.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
  select.value = current;
}

function showAddProviderModal() {
  document.getElementById('modal-provider-title').textContent = '添加提供商';
  document.getElementById('provider-edit-id').value = '';
  document.getElementById('provider-type').value = 'openai';
  document.getElementById('provider-type-search').value = 'OpenAI';
  document.getElementById('provider-name').value = '';
  document.getElementById('provider-apikey').value = '';
  document.getElementById('provider-single-model').checked = false;
  document.getElementById('provider-single-model-id').value = '';
  document.getElementById('single-model-id-group').style.display = 'none';
  document.getElementById('single-model-caps-group').style.display = 'none';
  document.querySelectorAll('.single-model-cap-check').forEach(c => c.checked = false);
  document.getElementById('skip-latency-group').style.display = 'none';
  document.getElementById('provider-skip-latency').checked = false;
  document.getElementById('provider-enabled').checked = true;
  onProviderTypeChange();
  openModal('modal-provider');
}

function toggleSingleModel() {
  const checked = document.getElementById('provider-single-model').checked;
  document.getElementById('single-model-id-group').style.display = checked ? 'block' : 'none';
  document.getElementById('single-model-caps-group').style.display = checked ? 'block' : 'none';
  document.getElementById('skip-latency-group').style.display = checked ? 'block' : 'none';
}

async function editProvider(id) {
  const res = await fetch(`${API_BASE}/api/providers`);
  const providers = await res.json();
  const p = providers.find(x => x.id === id);
  if (!p) return;

  const modelRes = await fetch(`${API_BASE}/api/models`);
  const modelLibraryCache = await modelRes.json();

  document.getElementById('modal-provider-title').textContent = '编辑提供商';
  document.getElementById('provider-edit-id').value = p.id;
  document.getElementById('provider-type').value = p.type;
  const template = providerTemplates[p.type];
  document.getElementById('provider-type-search').value = template ? template.name : p.type;
  document.getElementById('provider-name').value = p.name;
  document.getElementById('provider-apikey').value = p.apiKey;
  document.getElementById('provider-baseurl').value = p.baseUrl;
  document.getElementById('provider-models-endpoint').value = p.modelsEndpoint;
  document.getElementById('provider-chat-endpoint').value = p.chatEndpoint;
  document.getElementById('provider-auth-header').value = p.authHeader;
  document.getElementById('provider-auth-prefix').value = p.authPrefix;
  document.getElementById('provider-single-model').checked = !!p.singleModel;
  document.getElementById('provider-single-model-id').value = p.singleModelId || '';
  document.getElementById('single-model-id-group').style.display = p.singleModel ? 'block' : 'none';
  document.getElementById('single-model-caps-group').style.display = p.singleModel ? 'block' : 'none';
  document.getElementById('skip-latency-group').style.display = p.singleModel ? 'block' : 'none';

  if (p.singleModel && p.singleModelId) {
    const modelEntry = modelLibraryCache ? modelLibraryCache.find(m => m.modelId === p.singleModelId && m.providerId === p.id) : null;
    const caps = modelEntry ? modelEntry.capabilities : [];
    document.querySelectorAll('.single-model-cap-check').forEach(c => {
      c.checked = caps.includes(c.value);
    });
  } else {
    document.querySelectorAll('.single-model-cap-check').forEach(c => c.checked = false);
  }
  document.getElementById('provider-skip-latency').checked = !!p.skipLatencyScan;
  document.getElementById('provider-enabled').checked = p.enabled;
  openModal('modal-provider');
}

async function saveProvider() {
  const editId = document.getElementById('provider-edit-id').value;
  const singleModel = document.getElementById('provider-single-model').checked;
  const capabilities = singleModel
    ? Array.from(document.querySelectorAll('.single-model-cap-check:checked')).map(c => c.value)
    : [];
  const data = {
    type: document.getElementById('provider-type').value,
    name: document.getElementById('provider-name').value,
    apiKey: document.getElementById('provider-apikey').value,
    baseUrl: document.getElementById('provider-baseurl').value,
    modelsEndpoint: document.getElementById('provider-models-endpoint').value,
    chatEndpoint: document.getElementById('provider-chat-endpoint').value,
    authHeader: document.getElementById('provider-auth-header').value,
    authPrefix: document.getElementById('provider-auth-prefix').value,
    enabled: document.getElementById('provider-enabled').checked,
    singleModel,
    singleModelId: singleModel ? document.getElementById('provider-single-model-id').value : '',
    skipLatencyScan: singleModel ? document.getElementById('provider-skip-latency').checked : false,
    capabilities,
  };

  try {
    let res;
    if (editId) {
      res = await fetch(`${API_BASE}/api/providers/${editId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } else {
      res = await fetch(`${API_BASE}/api/providers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    }
    const result = await res.json();
    if (!res.ok) {
      toast(result.error || '保存失败', 'error');
      return;
    }
    toast(editId ? '提供商已更新' : '提供商已添加', 'success');
    closeModal('modal-provider');
    loadProviders();
  } catch (err) {
    toast('保存失败: ' + err.message, 'error');
  }
}

async function deleteProvider(id) {
  if (!confirm('确定要删除此提供商吗？相关模型也将被移除。')) return;
  try {
    await fetch(`${API_BASE}/api/providers/${id}`, { method: 'DELETE' });
    toast('提供商已删除', 'success');
    loadProviders();
  } catch (err) {
    toast('删除失败', 'error');
  }
}

async function scanModels(providerId) {
  toast('正在扫描模型...', 'info');
  try {
    const res = await fetch(`${API_BASE}/api/providers/${providerId}/scan-models`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || '扫描失败', 'error');
      return;
    }
    let msg = `扫描完成！发现 ${data.total} 个模型，新增 ${data.added} 个`;
    if (data.updated > 0) msg += `，更新 ${data.updated} 个`;
    if (data.merged > 0) msg += `，合并 ${data.merged} 个`;
    if (data.skipped > 0) msg += `，跳过 ${data.skipped} 个`;
    toast(msg, 'success');
  } catch (err) {
    toast('扫描出错: ' + err.message, 'error');
  }
}
