const express = require('express');
const router = express.Router();
const store = require('../data-layer/store');
const { scanAllModelLatency } = require('../services/latency');

router.get('/models', (req, res) => {
  const { providerId, capability } = req.query;
  let filtered = store.modelLibrary;
  if (providerId) filtered = filtered.filter(m => m.providerId === providerId);
  if (capability) filtered = filtered.filter(m => m.capabilities && m.capabilities.includes(capability));
  const result = filtered.map(m => ({
    ...m,
    latency: store.modelLatency[m.id] || null,
  }));
  res.json(result);
});

router.get('/latency', (req, res) => {
  res.json(store.modelLatency);
});

router.post('/latency/scan', async (req, res) => {
  res.json({ message: '延迟扫描已触发' });
  scanAllModelLatency();
});

router.delete('/models/:id', (req, res) => {
  store.modelLibrary = store.modelLibrary.filter(m => m.id !== req.params.id);
  store.persistModels();
  res.json({ success: true });
});

module.exports = router;
