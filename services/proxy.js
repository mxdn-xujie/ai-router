const { Readable } = require('stream');
const store = require('../data-layer/store');

function pipeWebResponse(webResponse, res) {
  const reader = webResponse.body.getReader();
  const nodeStream = new Readable({
    async read() {
      try {
        const { done, value } = await reader.read();
        if (done) {
          this.push(null);
        } else {
          this.push(Buffer.from(value));
        }
      } catch (err) {
        this.destroy(err);
      }
    },
  });

  nodeStream.on('error', (err) => {
    console.error('[流传输] 错误:', err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: `流传输失败: ${err.message}` });
    } else {
      res.end();
    }
  });

  nodeStream.pipe(res);
}

async function callProviderModel(provider, modelId, body, requestTimeout = 60000) {
  const url = `${provider.baseUrl}${provider.chatEndpoint}`;
  const headers = { 'Content-Type': 'application/json' };
  headers[provider.authHeader] = `${provider.authPrefix}${provider.apiKey}`;

  const reqBody = { ...body, model: modelId };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeout);

  const start = Date.now();
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqBody),
      signal: controller.signal,
    });
    const elapsed = Date.now() - start;

    if (!response.ok) {
      const errText = await response.text();
      store.updateModelStats(provider.id, modelId, elapsed, false);
      throw new Error(`HTTP ${response.status}: ${errText}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (body.stream && contentType.includes('text/event-stream')) {
      store.updateModelStats(provider.id, modelId, elapsed, true);
      clearTimeout(timer);
      return { stream: true, response, elapsed };
    }

    const data = await response.json();
    const tokenUsage = data.usage || null;
    store.updateModelStats(provider.id, modelId, elapsed, true, tokenUsage);
    clearTimeout(timer);
    return { stream: false, data, elapsed };
  } catch (err) {
    clearTimeout(timer);
    const elapsed = Date.now() - start;
    store.updateModelStats(provider.id, modelId, elapsed, false);
    throw err;
  }
}

function detectRequestCapabilities(body) {
  const requiredCaps = new Set();

  if (body.messages) {
    for (const msg of body.messages) {
      if (msg.content) {
        if (Array.isArray(msg.content)) {
          for (const part of msg.content) {
            if (part.type === 'image_url' || part.type === 'image') {
              requiredCaps.add('vision');
            }
          }
        }
      }
    }
  }

  if (body.tools && body.tools.length > 0) {
    requiredCaps.add('tool_call');
  }

  if (body.tool_choice && body.tool_choice !== 'none') {
    requiredCaps.add('tool_call');
  }

  if (body.reasoning_effort || body.reasoning) {
    requiredCaps.add('reasoning');
  }

  return [...requiredCaps];
}

function selectModelForAggregated(aggModel, body) {
  const candidateModels = aggModel.modelIds
    .map(mid => store.modelLibrary.find(m => m.id === mid))
    .filter(Boolean);

  if (!candidateModels.length) return null;

  const requiredCaps = detectRequestCapabilities(body);
  const strategy = aggModel.routingStrategy || 'fastest';

  let filtered = candidateModels;

  if (requiredCaps.length > 0) {
    const capableModels = candidateModels.filter(m =>
      requiredCaps.every(cap => m.capabilities && m.capabilities.includes(cap))
    );

    if (capableModels.length > 0) {
      filtered = capableModels;
    } else {
      console.log(`[路由] 没有模型同时具备 ${requiredCaps.join(',')} 能力，回退到全部候选模型`);
    }
  }

  if (strategy === 'round_robin') {
    const key = `rr_${aggModel.id}`;
    if (!store.modelStats[key]) store.modelStats[key] = { index: 0 };
    const idx = store.modelStats[key].index % filtered.length;
    store.modelStats[key].index = idx + 1;
    return filtered[idx];
  }

  if (strategy === 'random') {
    return filtered[Math.floor(Math.random() * filtered.length)];
  }

  const scored = filtered.map(m => {
    const key = store.getModelStatsKey(m.providerId, m.modelId);
    const stats = store.modelStats[key];
    const avgTime = stats ? stats.avgResponseTime : 99999;
    const failRate = stats ? stats.failedRequests / Math.max(stats.totalRequests, 1) : 0;
    const score = avgTime * (1 + failRate * 5);
    return { model: m, score };
  });
  scored.sort((a, b) => a.score - b.score);
  return scored[0].model;
}

async function handleAggregatedRequest(aggModel, body, res) {
  const maxRetries = Math.min(aggModel.modelIds.length, 3);
  let lastError = null;
  const triedModels = new Set();

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const selectedModel = selectModelForAggregated(aggModel, body);
    if (!selectedModel) {
      return res.status(503).json({ error: '没有可用的上游模型' });
    }

    if (triedModels.has(selectedModel.id)) {
      const untried = aggModel.modelIds
        .map(mid => store.modelLibrary.find(m => m.id === mid))
        .filter(m => m && !triedModels.has(m.id));
      if (!untried.length) break;
      const fallback = untried[0];
      triedModels.add(fallback.id);
      const provider = store.providers.find(p => p.id === fallback.providerId);
      if (!provider || !provider.enabled) continue;

      try {
        const result = await callProviderModel(provider, fallback.modelId, body);
        if (result.stream) {
          res.setHeader('Content-Type', 'text/event-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Connection', 'keep-alive');
          pipeWebResponse(result.response, res);
          return;
        }
        return res.json(result.data);
      } catch (err) {
        lastError = err;
        continue;
      }
    }

    triedModels.add(selectedModel.id);
    const provider = store.providers.find(p => p.id === selectedModel.providerId);
    if (!provider || !provider.enabled) {
      lastError = new Error(`提供商 ${selectedModel.providerName} 不可用`);
      continue;
    }

    try {
      const result = await callProviderModel(provider, selectedModel.modelId, body);

      if (result.stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        pipeWebResponse(result.response, res);
        return;
      }

      return res.json(result.data);
    } catch (err) {
      lastError = err;
      console.error(`Attempt ${attempt + 1} failed for model ${selectedModel.modelId}:`, err.message);
      continue;
    }
  }

  if (!res.headersSent) {
    res.status(502).json({ error: `所有上游模型均失败: ${lastError?.message}` });
  } else {
    res.end();
  }
}

module.exports = { pipeWebResponse, callProviderModel, selectModelForAggregated, handleAggregatedRequest, detectRequestCapabilities };
