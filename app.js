const express = require('express');
const cors = require('cors');
const path = require('path');
const store = require('./data-layer/store');
const { startLatencyScanner } = require('./services/latency');
const { SYSTEM_START_TIME } = require('./config/system');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', require('./routes/providers'));
app.use('/api', require('./routes/models'));
app.use('/api', require('./routes/aggregated'));
app.use('/api', require('./routes/stats'));
app.use('/', require('./routes/chat'));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AI Router 服务已启动: http://localhost:${PORT}`);
  console.log(`下游API端点: http://localhost:${PORT}/v1/chat/completions`);
  startLatencyScanner();
  store.schedulePersistStats();
});

function setupGracefulShutdown() {
  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    store.stopPersistStats();
    await store.persistStatsAsync();
    console.log('Stats persisted successfully');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

setupGracefulShutdown();

module.exports = { app };
