const express = require('express');
const router = express.Router();
const store = require('../data-layer/store');
const { callProviderModel, handleAggregatedRequest, pipeWebResponse } = require('../services/proxy');

router.post('/v1/chat/completions', async (req, res) => {
  const body = req.body;
  const requestedModel = body.model;

  if (!requestedModel) {
    return res.status(400).json({ error: '模型名称不能为空' });
  }

  const aggModel = store.aggregatedModels.find(a => a.name === requestedModel || a.id === requestedModel);
  if (aggModel) {
    try {
      return await handleAggregatedRequest(aggModel, body, res);
    } catch (err) {
      if (!res.headersSent) {
        return res.status(502).json({ error: `聚合模型调用失败: ${err.message}` });
      }
      res.end();
      return;
    }
  }

  const libraryModel = store.modelLibrary.find(m => m.modelId === requestedModel || m.id === requestedModel);
  if (libraryModel) {
    const provider = store.providers.find(p => p.id === libraryModel.providerId);
    if (!provider) {
      return res.status(503).json({ error: `提供商未找到: ${libraryModel.providerName}` });
    }
    if (!provider.enabled) {
      return res.status(503).json({ error: `提供商已禁用: ${provider.name}` });
    }

    try {
      const result = await callProviderModel(provider, libraryModel.modelId, body);

      if (result.stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        pipeWebResponse(result.response, res);
        return;
      }

      return res.json(result.data);
    } catch (err) {
      if (!res.headersSent) {
        return res.status(502).json({ error: `调用失败: ${err.message}` });
      }
      res.end();
      return;
    }
  }

  for (const provider of store.providers.filter(p => p.enabled)) {
    try {
      const result = await callProviderModel(provider, requestedModel, body);
      if (result.stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        pipeWebResponse(result.response, res);
        return;
      }

      return res.json(result.data);
    } catch (err) {
      continue;
    }
  }

  if (!res.headersSent) {
    return res.status(404).json({ error: `模型未找到: ${requestedModel}` });
  }
  res.end();
});

router.get('/v1/models', (req, res) => {
  const models = [
    ...store.modelLibrary.map(m => ({
      id: m.modelId,
      object: 'model',
      created: Math.floor(new Date(m.addedAt).getTime() / 1000),
      owned_by: m.ownedBy,
    })),
    ...store.aggregatedModels.map(a => ({
      id: a.name,
      object: 'model',
      created: Math.floor(new Date(a.createdAt).getTime() / 1000),
      owned_by: 'ai-router',
    })),
  ];
  res.json({ object: 'list', data: models });
});

module.exports = router;
