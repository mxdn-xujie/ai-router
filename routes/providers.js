const express = require('express');
const router = express.Router();
const store = require('../data-layer/store');
const { PROVIDER_TEMPLATES } = require('../config/templates');
const { probeModelLatency } = require('../services/latency');

router.get('/provider-templates', (req, res) => {
  res.json(PROVIDER_TEMPLATES);
});

router.get('/providers', (req, res) => {
  res.json(store.providers);
});

router.post('/providers', async (req, res) => {
  const { type, name, apiKey, baseUrl, modelsEndpoint, chatEndpoint, authHeader, authPrefix, enabled, singleModel, singleModelId, skipLatencyScan, capabilities } = req.body;
  if (!apiKey) {
    return res.status(400).json({ error: 'API密钥不能为空' });
  }
  const template = PROVIDER_TEMPLATES[type] || PROVIDER_TEMPLATES.custom;
  const provider = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    type: type || 'custom',
    name: name || template.name,
    apiKey,
    baseUrl: baseUrl || template.baseUrl,
    modelsEndpoint: modelsEndpoint || template.modelsEndpoint,
    chatEndpoint: chatEndpoint || template.chatEndpoint,
    authHeader: authHeader || template.authHeader,
    authPrefix: authPrefix !== undefined ? authPrefix : template.authPrefix,
    enabled: enabled !== false,
    singleModel: !!singleModel,
    singleModelId: singleModel ? (singleModelId || '') : '',
    skipLatencyScan: !!skipLatencyScan,
    createdAt: new Date().toISOString(),
  };
  store.providers.push(provider);

  if (provider.singleModel && provider.singleModelId) {
    const existingModel = store.modelLibrary.find(
      m => m.modelId === provider.singleModelId && m.providerId === provider.id
    );
    if (!existingModel) {
      const modelCaps = (capabilities && capabilities.length > 0)
        ? capabilities
        : store.detectCapabilities(provider.singleModelId, {});

      const modelEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        modelId: provider.singleModelId,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type,
        displayName: provider.singleModelId,
        ownedBy: provider.name,
        capabilities: modelCaps,
        addedAt: new Date().toISOString(),
      };
      store.modelLibrary.push(modelEntry);
      store.persistModels();

      if (provider.enabled && provider.apiKey) {
        probeModelLatency(provider, provider.singleModelId).then(result => {
          store.modelLatency[modelEntry.id] = {
            latency: result.latency,
            status: result.status,
            error: result.error,
            updatedAt: new Date().toISOString(),
          };
          store.persistLatency();
          console.log(`[首次延迟扫描] ${provider.singleModelId}: ${result.status === 'ok' ? result.latency + 'ms' : result.error}`);
        }).catch(err => {
          console.error(`[首次延迟扫描] ${provider.singleModelId} 失败:`, err.message);
        });
      }
    }
  }

  store.persistProviders();
  res.json(provider);
});

router.put('/providers/:id', async (req, res) => {
  const idx = store.providers.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '提供商未找到' });
  store.providers[idx] = { ...store.providers[idx], ...req.body, id: store.providers[idx].id, createdAt: store.providers[idx].createdAt };

  if (req.body.singleModel && req.body.singleModelId) {
    const modelEntry = store.modelLibrary.find(
      m => m.modelId === req.body.singleModelId && m.providerId === store.providers[idx].id
    );
    if (modelEntry && req.body.capabilities) {
      modelEntry.capabilities = req.body.capabilities;
      store.persistModels();
    }
  }

  store.persistProviders();
  res.json(store.providers[idx]);
});

router.delete('/providers/:id', (req, res) => {
  store.providers = store.providers.filter(p => p.id !== req.params.id);
  store.modelLibrary = store.modelLibrary.filter(m => m.providerId !== req.params.id);
  store.persistProviders();
  store.persistModels();
  res.json({ success: true });
});

router.post('/providers/:id/scan-models', async (req, res) => {
  const provider = store.providers.find(p => p.id === req.params.id);
  if (!provider) return res.status(404).json({ error: '提供商未找到' });

  try {
    const url = `${provider.baseUrl}${provider.modelsEndpoint}`;
    const headers = { 'Content-Type': 'application/json' };
    headers[provider.authHeader] = `${provider.authPrefix}${provider.apiKey}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(url, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: `扫描失败: ${response.status} ${errText}` });
    }

    const data = await response.json();
    let models = data.data || data.models || [];
    if (!Array.isArray(models)) models = [];

    let addedCount = 0;
    let mergedCount = 0;
    let skippedCount = 0;
    let updatedCount = 0;

    const newModels = [];
    models.forEach((m, idx) => {
      const modelId = m.id || m.model || m.name;
      if (!modelId) return;

      const newCaps = store.detectCapabilities(modelId, m);
      const newOwnedBy = m.owned_by || m.owner || provider.name;

      const sameProviderExisting = store.modelLibrary.find(
        ex => ex.modelId === modelId && ex.providerId === provider.id
      );
      if (sameProviderExisting) {
        const mergedCaps = new Set([...sameProviderExisting.capabilities, ...newCaps]);
        const capsChanged = mergedCaps.size !== sameProviderExisting.capabilities.length;
        const ownerChanged = newOwnedBy && newOwnedBy !== sameProviderExisting.ownedBy;
        if (capsChanged || ownerChanged) {
          sameProviderExisting.capabilities = [...mergedCaps];
          if (ownerChanged) {
            sameProviderExisting.ownedBy = [sameProviderExisting.ownedBy, newOwnedBy].filter(Boolean).join(' / ');
          }
          updatedCount++;
        }
        skippedCount++;
        return;
      }

      const crossProviderExisting = store.modelLibrary.find(
        ex => ex.modelId === modelId && ex.providerId !== provider.id
      );
      if (crossProviderExisting) {
        const isIdentical = crossProviderExisting.ownedBy === newOwnedBy
          && JSON.stringify([...crossProviderExisting.capabilities].sort()) === JSON.stringify([...newCaps].sort());
        if (isIdentical) {
          skippedCount++;
          return;
        }
        mergedCount++;
      }

      addedCount++;
      newModels.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + idx,
        modelId,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type,
        displayName: m.id || m.name || modelId,
        ownedBy: newOwnedBy,
        capabilities: newCaps,
        addedAt: new Date().toISOString(),
      });
    });

    store.modelLibrary.push(...newModels);

    store.deduplicateModelLibrary();
    store.persistModels();

    res.json({ total: models.length, added: addedCount, merged: mergedCount, skipped: skippedCount, updated: updatedCount, models: newModels });
  } catch (err) {
    res.status(500).json({ error: `扫描出错: ${err.message}` });
  }
});

module.exports = router;
