const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const PROVIDERS_FILE = path.join(DATA_DIR, 'providers.json');
const MODELS_FILE = path.join(DATA_DIR, 'models.json');
const AGGREGATED_FILE = path.join(DATA_DIR, 'aggregated.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
const LATENCY_FILE = path.join(DATA_DIR, 'latency.json');

function loadJSON(filepath, defaultVal) {
  try {
    if (fs.existsSync(filepath)) {
      return JSON.parse(fs.readFileSync(filepath, 'utf-8'));
    }
  } catch (e) {
    console.error(`Error loading ${filepath}:`, e.message);
  }
  return defaultVal;
}

function saveJSON(filepath, data) {
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
}

let providers = loadJSON(PROVIDERS_FILE, []);
let modelLibrary = loadJSON(MODELS_FILE, []);
let aggregatedModels = loadJSON(AGGREGATED_FILE, []);
let modelStats = loadJSON(STATS_FILE, {});
let modelLatency = loadJSON(LATENCY_FILE, {});

function persistProviders() { saveJSON(PROVIDERS_FILE, providers); }
function persistModels() { saveJSON(MODELS_FILE, modelLibrary); }
function persistAggregated() { saveJSON(AGGREGATED_FILE, aggregatedModels); }
function persistStats() { saveJSON(STATS_FILE, modelStats); }
function persistLatency() { saveJSON(LATENCY_FILE, modelLatency); }

const STATS_PERSIST_INTERVAL = 10000;
let statsPersistTimer = null;
let isPersistingStats = false;
let pendingStatsPersist = false;

async function persistStatsAsync() {
  if (isPersistingStats) {
    pendingStatsPersist = true;
    return;
  }

  isPersistingStats = true;
  pendingStatsPersist = false;

  try {
    const tempFile = STATS_FILE + '.tmp';
    const data = JSON.stringify(modelStats, null, 2);
    await fs.promises.writeFile(tempFile, data, 'utf-8');
    await fs.promises.rename(tempFile, STATS_FILE);
  } catch (err) {
    console.error('Failed to persist stats:', err);
  } finally {
    isPersistingStats = false;
    if (pendingStatsPersist) {
      setImmediate(persistStatsAsync);
    }
  }
}

function schedulePersistStats() {
  if (statsPersistTimer) return;
  statsPersistTimer = setInterval(() => {
    persistStatsAsync();
  }, STATS_PERSIST_INTERVAL);
}

function stopPersistStats() {
  if (statsPersistTimer) {
    clearInterval(statsPersistTimer);
    statsPersistTimer = null;
  }
}

function deduplicateModelLibrary() {
  const seen = new Map();
  const toRemove = new Set();

  for (const m of modelLibrary) {
    const key = `${m.modelId}::${m.providerId}`;
    if (seen.has(key)) {
      const existing = seen.get(key);
      const isIdentical = existing.ownedBy === m.ownedBy
        && JSON.stringify([...existing.capabilities].sort()) === JSON.stringify([...m.capabilities].sort());
      if (isIdentical) {
        toRemove.add(m.id);
      } else {
        const mergedCaps = new Set([...existing.capabilities, ...m.capabilities]);
        existing.capabilities = [...mergedCaps];
        if (m.ownedBy && m.ownedBy !== existing.ownedBy) {
          existing.ownedBy = [existing.ownedBy, m.ownedBy].filter(Boolean).join(' / ');
        }
        toRemove.add(m.id);
      }
    } else {
      seen.set(key, m);
    }
  }

  if (toRemove.size > 0) {
    modelLibrary = modelLibrary.filter(m => !toRemove.has(m.id));
  }
}

function detectCapabilities(modelId, modelInfo) {
  const caps = [];
  const id = modelId.toLowerCase();
  if (/vision|image|gpt-4o|gpt-4-turbo|claude-3|gemini|qwen-vl|glm-4v/.test(id)) {
    caps.push('vision');
  }
  if (/tool|function|gpt-4|gpt-3.5-turbo|claude|qwen|glm-4|deepseek/.test(id)) {
    caps.push('tool_call');
  }
  if (/reason|o1|o3|deepseek-r1|deepseek-reasoner|qwq|think/.test(id)) {
    caps.push('reasoning');
  }
  return caps;
}

function getModelStatsKey(providerId, modelId) {
  return `${providerId}::${modelId}`;
}

function updateModelStats(providerId, modelId, responseTime, success, tokenUsage) {
  const key = getModelStatsKey(providerId, modelId);
  if (!modelStats[key]) {
    modelStats[key] = {
      totalRequests: 0,
      successRequests: 0,
      failedRequests: 0,
      avgResponseTime: 0,
      lastResponseTime: 0,
      lastUsed: null,
      totalTokens: 0,
      totalPromptTokens: 0,
      totalCompletionTokens: 0,
    };
  }
  const s = modelStats[key];
  s.totalRequests++;
  if (success) {
    s.successRequests++;
    s.avgResponseTime = Math.round((s.avgResponseTime * (s.successRequests - 1) + responseTime) / s.successRequests);
    s.lastResponseTime = responseTime;
    if (tokenUsage) {
      s.totalTokens += tokenUsage.total_tokens || 0;
      s.totalPromptTokens += tokenUsage.prompt_tokens || 0;
      s.totalCompletionTokens += tokenUsage.completion_tokens || 0;
    }
  } else {
    s.failedRequests++;
  }
  s.lastUsed = new Date().toISOString();
}

module.exports = {
  providers, modelLibrary, aggregatedModels, modelStats, modelLatency,
  persistProviders, persistModels, persistAggregated, persistStats, persistLatency,
  persistStatsAsync, schedulePersistStats, stopPersistStats,
  deduplicateModelLibrary, detectCapabilities,
  getModelStatsKey, updateModelStats,
  set providers(v) { providers = v; },
  set modelLibrary(v) { modelLibrary = v; },
  set aggregatedModels(v) { aggregatedModels = v; },
  set modelStats(v) { modelStats = v; },
  set modelLatency(v) { modelLatency = v; },
  get providers() { return providers; },
  get modelLibrary() { return modelLibrary; },
  get aggregatedModels() { return aggregatedModels; },
  get modelStats() { return modelStats; },
  get modelLatency() { return modelLatency; },
};
