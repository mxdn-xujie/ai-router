const store = require('../data-layer/store');

async function probeModelLatency(provider, modelId) {
  const url = `${provider.baseUrl}${provider.chatEndpoint}`;
  const headers = { 'Content-Type': 'application/json' };
  headers[provider.authHeader] = `${provider.authPrefix}${provider.apiKey}`;

  const body = JSON.stringify({
    model: modelId,
    messages: [{ role: 'user', content: 'hi' }],
    max_tokens: 1,
    stream: false,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  const start = Date.now();
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    const elapsed = Date.now() - start;

    if (!response.ok) {
      return { latency: null, status: 'error', error: `HTTP ${response.status}` };
    }

    return { latency: elapsed, status: 'ok', error: null };
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      return { latency: null, status: 'timeout', error: '超时' };
    }
    return { latency: null, status: 'error', error: err.message };
  }
}

async function scanAllModelLatency() {
  const enabledProviders = store.providers.filter(p => p.enabled);
  if (!enabledProviders.length || !store.modelLibrary.length) return;

  const skipProviderIds = new Set(store.providers.filter(p => p.skipLatencyScan).map(p => p.id));
  const modelsToScan = store.modelLibrary.filter(m => !skipProviderIds.has(m.providerId));
  if (!modelsToScan.length) return;

  const batchSize = 30;
  const totalBatches = Math.ceil(modelsToScan.length / batchSize);
  for (let i = 0; i < modelsToScan.length; i += batchSize) {
    const batch = modelsToScan.slice(i, i + batchSize);
    const batchNum = Math.floor(i / batchSize) + 1;
    const tasks = batch.map(async (m) => {
      const provider = enabledProviders.find(p => p.id === m.providerId);
      if (!provider) {
        store.modelLatency[m.id] = { latency: null, status: 'no_provider', error: '提供商未启用', updatedAt: new Date().toISOString() };
        return;
      }

      const result = await probeModelLatency(provider, m.modelId);
      store.modelLatency[m.id] = {
        latency: result.latency,
        status: result.status,
        error: result.error,
        updatedAt: new Date().toISOString(),
      };
    });

    await Promise.allSettled(tasks);
    store.persistLatency();
    console.log(`[延迟扫描] 批次 ${batchNum}/${totalBatches} 完成`);

    if (i + batchSize < store.modelLibrary.length) {
      console.log(`[延迟扫描] 等待60秒后继续下一批...`);
      await new Promise(resolve => setTimeout(resolve, 60000));
    }
  }

  console.log(`[延迟扫描] 全部完成，共检测 ${modelsToScan.length} 个模型（跳过 ${store.modelLibrary.length - modelsToScan.length} 个）`);
}

function startLatencyScanner() {
  setTimeout(async () => {
    await runLatencyScanLoop();
  }, 5000);
}

async function runLatencyScanLoop() {
  while (true) {
    await scanAllModelLatency();
    console.log('[延迟扫描] 等待5小时后开始下一轮...');
    await new Promise(resolve => setTimeout(resolve, 18000000));
  }
}

module.exports = { probeModelLatency, scanAllModelLatency, startLatencyScanner };
