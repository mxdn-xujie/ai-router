const express = require('express');
const router = express.Router();
const store = require('../data-layer/store');

router.get('/aggregated', (req, res) => {
  res.json(store.aggregatedModels);
});

router.post('/aggregated', (req, res) => {
  const { name, description, routingStrategy, modelIds, capabilities } = req.body;
  if (!name) return res.status(400).json({ error: '聚合模型名称不能为空' });
  if (!modelIds || !modelIds.length) return res.status(400).json({ error: '至少选择一个上游模型' });

  const aggModel = {
    id: 'agg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    name,
    description: description || '',
    routingStrategy: routingStrategy || 'fastest',
    modelIds,
    capabilities: capabilities || [],
    createdAt: new Date().toISOString(),
  };
  store.aggregatedModels.push(aggModel);
  store.persistAggregated();
  res.json(aggModel);
});

router.put('/aggregated/:id', (req, res) => {
  const idx = store.aggregatedModels.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '聚合模型未找到' });
  store.aggregatedModels[idx] = { ...store.aggregatedModels[idx], ...req.body, id: store.aggregatedModels[idx].id, createdAt: store.aggregatedModels[idx].createdAt };
  store.persistAggregated();
  res.json(store.aggregatedModels[idx]);
});

router.delete('/aggregated/:id', (req, res) => {
  store.aggregatedModels = store.aggregatedModels.filter(a => a.id !== req.params.id);
  store.persistAggregated();
  res.json({ success: true });
});

module.exports = router;
