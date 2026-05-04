async function loadTestModels() {
  const endpoint = `${window.location.origin}/v1/chat/completions`;
  document.getElementById('endpoint-url').textContent = endpoint;

  try {
    const res = await fetch(`${API_BASE}/api/models`);
    const models = await res.json();

    const available = models.filter(m => m.latency && m.latency.status === 'ok');
    available.sort((a, b) => (a.latency.latency || 0) - (b.latency.latency || 0));

    const select = document.getElementById('test-model');
    select.innerHTML = available.map(m =>
      `<option value="${escapeHtml(m.modelId)}">${escapeHtml(m.modelId)} (${m.providerName}) ${m.latency ? m.latency.latency + 'ms' : ''}</option>`
    ).join('');
  } catch (err) {
    console.error('Failed to load test models:', err);
  }
}

async function sendTestRequest() {
  const model = document.getElementById('test-model').value;
  const message = document.getElementById('test-message').value;
  const stream = document.getElementById('test-stream').checked;
  const output = document.getElementById('test-output');
  const btn = document.getElementById('test-btn');

  if (!model) { toast('请选择模型', 'error'); return; }
  if (!message) { toast('请输入消息', 'error'); return; }

  output.style.display = 'block';
  output.textContent = '请求中...';
  btn.disabled = true;
  btn.textContent = '请求中...';

  const body = {
    model,
    messages: [{ role: 'user', content: message }],
    stream,
  };

  try {
    const start = Date.now();
    const res = await fetch(`${API_BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (stream && res.ok) {
      output.textContent = '';
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;
            try {
              const json = JSON.parse(data);
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) output.textContent += delta;
            } catch {}
          }
        }
      }
      const elapsed = Date.now() - start;
      output.textContent += `\n\n--- 完成 (${elapsed}ms) ---`;
    } else {
      const data = await res.json();
      const elapsed = Date.now() - start;
      if (res.ok) {
        const content = data.choices?.[0]?.message?.content || JSON.stringify(data, null, 2);
        output.textContent = content + `\n\n--- 完成 (${elapsed}ms) ---`;
      } else {
        output.textContent = `错误 ${res.status}: ${JSON.stringify(data, null, 2)}`;
      }
    }
  } catch (err) {
    output.textContent = `请求失败: ${err.message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = '发送请求';
  }
}
