let providerSearchIndex = [];
let providerSearchActiveIdx = -1;
let providerSearchItems = [];

function buildProviderSearchIndex() {
  providerSearchIndex = [];
  const aliasMap = {
    openai: ['gpt', 'chatgpt', 'o1', 'o3', 'dall-e', 'whisper'],
    deepseek: ['deep', 'seek', 'r1', 'v3', 'deepseek-r1', 'deepseek-chat'],
    zhipu: ['智谱', 'glm', 'bigmodel', 'chatglm', '清言'],
    nvidia: ['nim', 'gpu', 'cuda', '英伟达'],
    openrouter: ['router', 'open router', '开放路由'],
    anthropic: ['claude', '克劳德'],
    google: ['gemini', 'bard', '谷歌'],
    mistral: ['mixtral', 'codestral'],
    groq: ['快速推理'],
    cohere: ['command', 'embed'],
    aliyun: ['阿里云', '百炼', '通义', 'qwen', 'dashscope'],
    baidu: ['百度', '千帆', 'ernie', '文心'],
    moonshot: ['月之暗面', 'kimi', 'moonshot'],
    iflytek: ['讯飞', '星火', 'spark'],
    minimax: ['abab'],
    yi: ['零一万物', 'yi-large'],
    baichuan: ['百川'],
    bytedance: ['字节', '豆包', 'doubao'],
    siliconflow: ['硅基流动', 'silicon'],
    stepfun: ['阶跃星辰', 'step'],
    azure_openai: ['azure', '微软云'],
    aws_bedrock: ['aws', '亚马逊', 'bedrock'],
    google_vertex: ['vertex', 'gcp'],
    together: ['together ai'],
    fireworks: ['fireworks ai', '烟花'],
    perplexity: ['pplx'],
    ai21: ['jurassic'],
    reka: ['reka ai'],
    writer: ['palmyra'],
    cerebras: ['cerebras', '快速'],
    sambanova: ['samba'],
    replicate: ['replicate'],
    octoai: ['octo'],
    lepton: ['lepton ai'],
    cloudflare: ['cf', 'workers ai'],
    databricks: ['databricks', 'dbrx'],
    anyscale: ['anyscale'],
    baseten: ['baseten'],
    modal: ['modal labs'],
    runpod: ['runpod'],
    lambda: ['lambda labs'],
    coreweave: ['coreweave'],
    infini: ['无问芯穹', 'infini'],
    sensenova: ['商汤', '日日新'],
    hunyuan: ['腾讯', '混元'],
    spark: ['360', '智脑'],
    doubao: ['火山引擎', '豆包'],
    xinghuo: ['讯飞开放平台'],
    huggingface: ['hf', 'hugging face', '抱抱脸'],
    deepinfra: ['deep infra'],
    novita: ['novita ai'],
    monsterapi: ['monster'],
    alephalpha: ['aleph', 'luminous'],
    stability: ['stable', 'stable diffusion'],
    voyage: ['voyage ai', 'embedding'],
    jina: ['jina ai', 'reader'],
    upstage: ['upstage ai'],
    nlpcloud: ['nlp cloud'],
    forefront: ['forefront ai'],
    banana: ['banana dev'],
    modelscope: ['modelscope', '魔搭'],
    zhipu_emb: ['智谱embedding', '智谱向量'],
    aliyun_emb: ['阿里云embedding', '阿里云向量'],
    tencentcloud: ['腾讯云', 'ti平台'],
    huawei: ['华为', '盘古'],
    xiaomi: ['小米', 'mi'],
    netease: ['网易', '有道'],
    kuai: ['快手', 'kling'],
    snowflake: ['snowflake', 'cortex'],
    oracle: ['oracle', 'oci'],
    ibm: ['watsonx', 'ibm'],
    dell: ['dell ai'],
    hp: ['hp ai'],
    lenovo: ['lenovo ai'],
    alibaba_intl: ['alibaba cloud intl', '阿里云国际'],
    volcengine: ['火山引擎国际'],
    zhipu_intl: ['智谱国际'],
    deepseek_intl: ['deepseek国际'],
    meta_llama: ['meta', 'llama'],
    xai: ['grok', 'x.ai'],
    glhf: ['glhf'],
    friendli: ['friendli ai'],
    chutes: ['chutes ai'],
    cerebras_intl: ['cerebras国际'],
    akash: ['akash network'],
    blackbox: ['blackbox ai'],
    kluster: ['kluster ai'],
    infermatic: ['infermatic'],
    helicone: ['helicone'],
    portkey: ['portkey ai'],
    litellm: ['litellm', 'proxy'],
    oneapi: ['one api'],
    newapi: ['new api'],
    ollama: ['ollama', '本地'],
    lmstudio: ['lm studio', '本地'],
    vllm: ['vllm', '本地'],
    tabbyapi: ['tabbyapi', '本地'],
    aphrodite: ['aphrodite', '本地'],
    localai: ['local ai', '本地'],
    textgen: ['text generation webui', '本地'],
    koboldcpp: ['kobold', '本地'],
    custom: ['自定义', 'other', '其他'],
  };

  for (const [type, template] of Object.entries(providerTemplates)) {
    providerSearchIndex.push({
      type,
      name: template.name,
      category: template.category || '其他',
      aliases: aliasMap[type] || [],
      searchText: `${type} ${template.name} ${(aliasMap[type] || []).join(' ')} ${template.category || ''}`.toLowerCase(),
    });
  }
}

function matchProvider(item, query) {
  const q = query.toLowerCase().trim();
  if (!q) return { matched: true, score: 0 };

  const nameLower = item.name.toLowerCase();
  const typeLower = item.type.toLowerCase();

  if (nameLower === q) return { matched: true, score: 1000 };
  if (typeLower === q) return { matched: true, score: 900 };
  if (nameLower.startsWith(q)) return { matched: true, score: 800 };
  if (typeLower.startsWith(q)) return { matched: true, score: 700 };

  for (const alias of item.aliases) {
    const aliasLower = alias.toLowerCase();
    if (aliasLower === q) return { matched: true, score: 600 };
    if (aliasLower.startsWith(q)) return { matched: true, score: 500 };
  }

  if (nameLower.includes(q)) return { matched: true, score: 400 };
  if (typeLower.includes(q)) return { matched: true, score: 300 };

  for (const alias of item.aliases) {
    if (alias.toLowerCase().includes(q)) return { matched: true, score: 200 };
  }

  const qChars = q.split('');
  let idx = 0;
  for (const ch of nameLower) {
    if (ch === qChars[idx]) idx++;
    if (idx === qChars.length) return { matched: true, score: 100 };
  }

  return { matched: false, score: 0 };
}

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const q = query.toLowerCase().trim();
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q);
  if (idx === -1) return escapeHtml(text);
  return escapeHtml(text.substring(0, idx)) + '<span class="highlight">' + escapeHtml(text.substring(idx, idx + q.length)) + '</span>' + escapeHtml(text.substring(idx + q.length));
}

function renderProviderDropdown(query) {
  const dropdown = document.getElementById('provider-type-dropdown');
  if (!providerSearchIndex.length) buildProviderSearchIndex();

  const q = (query || '').trim();
  let results;

  if (!q) {
    results = providerSearchIndex.map(item => ({ item, score: 0 }));
  } else {
    results = providerSearchIndex
      .map(item => ({ item, ...matchProvider(item, q) }))
      .filter(r => r.matched)
      .sort((a, b) => b.score - a.score);
  }

  providerSearchItems = results.map(r => r.item);

  if (!providerSearchItems.length) {
    dropdown.innerHTML = '<div class="autocomplete-empty">未找到匹配的提供商</div>';
    dropdown.classList.add('show');
    return;
  }

  const currentType = document.getElementById('provider-type').value;
  let html = '';
  let lastCategory = '';

  for (const item of providerSearchItems) {
    if (item.category !== lastCategory) {
      lastCategory = item.category;
      html += `<div class="autocomplete-category-header">${escapeHtml(item.category)}</div>`;
    }
    const isActive = item.type === currentType;
    html += `
      <div class="autocomplete-item${isActive ? ' active' : ''}" data-type="${item.type}" onmousedown="selectProviderFromDropdown('${item.type}')">
        <span class="autocomplete-item-name">${highlightMatch(item.name, q)}</span>
        <span class="autocomplete-item-category">${escapeHtml(item.category)}</span>
        <span class="autocomplete-item-type">${item.type}</span>
      </div>
    `;
  }

  dropdown.innerHTML = html;
  dropdown.classList.add('show');
  providerSearchActiveIdx = -1;
}

function onProviderSearchInput() {
  const val = document.getElementById('provider-type-search').value;
  renderProviderDropdown(val);
}

function onProviderSearchFocus() {
  const val = document.getElementById('provider-type-search').value;
  renderProviderDropdown(val);
}

function onProviderSearchKeydown(e) {
  const dropdown = document.getElementById('provider-type-dropdown');
  if (!dropdown.classList.contains('show')) return;

  const items = dropdown.querySelectorAll('.autocomplete-item');
  if (!items.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    providerSearchActiveIdx = Math.min(providerSearchActiveIdx + 1, items.length - 1);
    updateActiveItem(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    providerSearchActiveIdx = Math.max(providerSearchActiveIdx - 1, 0);
    updateActiveItem(items);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (providerSearchActiveIdx >= 0 && providerSearchActiveIdx < providerSearchItems.length) {
      selectProviderFromDropdown(providerSearchItems[providerSearchActiveIdx].type);
    }
  } else if (e.key === 'Escape') {
    dropdown.classList.remove('show');
  }
}

function updateActiveItem(items) {
  items.forEach((el, i) => {
    el.classList.toggle('active', i === providerSearchActiveIdx);
  });
  if (providerSearchActiveIdx >= 0 && items[providerSearchActiveIdx]) {
    items[providerSearchActiveIdx].scrollIntoView({ block: 'nearest' });
  }
}

function selectProviderFromDropdown(type) {
  document.getElementById('provider-type').value = type;
  const template = providerTemplates[type];
  document.getElementById('provider-type-search').value = template ? template.name : type;
  document.getElementById('provider-type-dropdown').classList.remove('show');
  providerSearchActiveIdx = -1;
  onProviderTypeChange();
}

function hideProviderDropdown() {
  setTimeout(() => {
    document.getElementById('provider-type-dropdown').classList.remove('show');
  }, 200);
}

function onProviderTypeChange() {
  const type = document.getElementById('provider-type').value;
  const t = providerTemplates[type];
  if (t) {
    document.getElementById('provider-name').value = t.name;
    document.getElementById('provider-baseurl').value = t.baseUrl;
    document.getElementById('provider-models-endpoint').value = t.modelsEndpoint;
    document.getElementById('provider-chat-endpoint').value = t.chatEndpoint;
    document.getElementById('provider-auth-header').value = t.authHeader;
    document.getElementById('provider-auth-prefix').value = t.authPrefix;
  }
}
