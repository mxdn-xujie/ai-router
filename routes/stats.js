const express = require('express');
const router = express.Router();
const store = require('../data-layer/store');
const { SYSTEM_START_TIME } = require('../config/system');

router.get('/stats', (req, res) => {
  let totalRequests = 0;
  let totalSuccess = 0;
  let totalFailed = 0;
  let totalTokens = 0;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let weightedTimeSum = 0;
  let weightedTimeCount = 0;

  const upstreamModels = {};
  const aggregatedModels = {};

  const providerIds = new Set(store.providers.map(p => p.id));
  const aggModelIds = new Set(store.aggregatedModels.map(a => a.id));
  const rrKeys = new Set();

  for (const agg of store.aggregatedModels) {
    rrKeys.add(`rr_${agg.id}`);
  }

  for (const key of Object.keys(store.modelStats)) {
    const s = store.modelStats[key];
    totalRequests += s.totalRequests || 0;
    totalSuccess += s.successRequests || 0;
    totalFailed += s.failedRequests || 0;
    totalTokens += s.totalTokens || 0;
    totalPromptTokens += s.totalPromptTokens || 0;
    totalCompletionTokens += s.totalCompletionTokens || 0;
    if (s.avgResponseTime > 0 && s.successRequests > 0) {
      weightedTimeSum += s.avgResponseTime * s.successRequests;
      weightedTimeCount += s.successRequests;
    }

    if (rrKeys.has(key)) {
      aggregatedModels[key] = { ...s, _type: 'aggregated', _aggId: key.replace('rr_', '') };
    } else {
      const [providerId, modelId] = key.split('::');
      if (providerId && providerIds.has(providerId)) {
        const provider = store.providers.find(p => p.id === providerId);
        upstreamModels[key] = { ...s, _type: 'upstream', _providerName: provider ? provider.name : providerId };
      } else {
        upstreamModels[key] = { ...s, _type: 'upstream', _providerName: providerId || '' };
      }
    }
  }

  const uptimeMs = Date.now() - SYSTEM_START_TIME.getTime();

  res.json({
    upstreamModels,
    aggregatedModels,
    models: store.modelStats,
    summary: {
      totalRequests,
      totalSuccess,
      totalFailed,
      successRate: totalRequests > 0 ? ((totalSuccess / totalRequests) * 100).toFixed(1) : '0.0',
      avgResponseTime: weightedTimeCount > 0 ? Math.round(weightedTimeSum / weightedTimeCount) : 0,
      totalTokens,
      totalPromptTokens,
      totalCompletionTokens,
      uptimeMs,
      startTime: SYSTEM_START_TIME.toISOString(),
    },
  });
});

module.exports = router;
