import { createServer } from 'node:http';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { promisify } from 'node:util';
import { copyFile,mkdir,readdir,readFile,rename,rm,writeFile } from 'node:fs/promises';
import { dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { activeWritingRules,bookWritingRules,cleanChapterTitle,dayKey,globalPreferences,loreSettingSection,normalizeLocalContextLength,summarizeConstraintTitle } from './data.js';
import { buildChapterWritingPackText } from './mcp-presets.js';

const execFileAsync = promisify(execFile);

const port = Number(process.env.SHANHAI_PORT || 4173);
const dataDir=process.env.SHANHAI_DATA_DIR || fileURLToPath(new URL('./.shanhai',import.meta.url));
const preferencesFile=process.env.SHANHAI_SETTINGS_FILE || join(dataDir,'preferences.json');
const workspaceFile=join(dataDir,'workspace.json');
const backupsDir=join(dataDir,'backups');
const secretsFile=join(dataDir,'secrets.json');
const avatarsDir=join(dataDir,'avatars');
let preferencesWrite=Promise.resolve();
let workspaceWrite=Promise.resolve();
let secretsWrite=Promise.resolve();
let avatarsWrite=Promise.resolve();
let liveLocalContextLength=normalizeLocalContextLength(Number(process.env.OLLAMA_CONTEXT_LENGTH || 32768));
const types = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml',
  webp: 'image/webp', png: 'image/png'
};
const files = new Set([
  'index.html', 'style.css', 'app.js', 'views.js', 'data.js', 'ui.js', 'maps.js', 'forms.js', 'stories.js',
  'model-settings.js', 'chapter-elements.js', 'world-guide.js', 'avatar-store.js', 'mcp-presets.js', 'character-minds.js', 'voice-butler.js', 'book-market.js', 'deai-engine.js', 'export-center.js', 'memory-recall.js',
  'assets/mark.svg', 'assets/terrain.webp', 'assets/cover.webp', 'assets/relationship-landscape.webp'
]);
const providers = {
  deepseek: 'https://api.deepseek.com/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  volcano: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
  local: 'http://127.0.0.1:11434/v1/chat/completions'
};
function customModelURL(value,route='/chat/completions') {
  try {
    const url = new URL(value);
    const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if ((url.protocol!=='https:' && !(local && url.protocol==='http:')) ||
        url.username || url.password || url.search || url.hash) return '';
    url.pathname=url.pathname.replace(/\/+$/,'');
    if (!url.pathname.endsWith(route)) url.pathname+=route;
    return url.href;
  } catch { return ''; }
}

function send(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

async function readPreferences() {
  try { return globalPreferences(JSON.parse(await readFile(preferencesFile,'utf8'))); }
  catch (error) { if (error.code==='ENOENT') return {}; throw error; }
}

async function writePreferences(patch) {
  const preferences={...await readPreferences(),...patch};
  await mkdir(dirname(preferencesFile),{recursive:true});
  const temporary=preferencesFile+'.'+crypto.randomUUID()+'.tmp';
  try {
    await writeFile(temporary,JSON.stringify(preferences,null,2)+'\n',{flag:'wx',mode:0o600});
    await rename(temporary,preferencesFile);
  } finally { await rm(temporary,{force:true}).catch(()=>{}); }
  return preferences;
}

async function handlePreferences(request,response) {
  if (request.method==='GET') {
    try { return send(response,200,await readPreferences()); }
    catch { return send(response,500,{error:'暂时读不到全局设置。'}); }
  }
  if (request.method!=='PATCH') return send(response,405,{error:'不支持的设置请求。'});
  if (request.headers.origin && request.headers.origin!==`http://${request.headers.host}`) return send(response,403,{error:'请从工作台保存设置。'});
  if (!request.headers['content-type']?.startsWith('application/json')) return send(response,415,{error:'请求格式无效。'});
  let input;
  try {
    let body='';
    request.setEncoding('utf8');
    for await (const chunk of request) {
      body+=chunk;
      if (body.length>8192) return send(response,413,{error:'设置内容过长。'});
    }
    input=JSON.parse(body);
  } catch { return send(response,400,{error:'请求格式无效。'}); }
  const patch=globalPreferences(input);
  if (!input || !Object.keys(patch).length || Object.keys(patch).length!==Object.keys(input).length) return send(response,400,{error:'设置值无效。'});
  if (patch.localContextLength) liveLocalContextLength=normalizeLocalContextLength(patch.localContextLength);
  const job=preferencesWrite.then(()=>writePreferences(patch));
  preferencesWrite=job.catch(()=>{});
  try { return send(response,200,await job); }
  catch { return send(response,500,{error:'暂时无法保存全局设置。'}); }
}

function upstreamStatusMessage(status, detail = '') {
  if (/context length|too long|maximum context/i.test(detail)) {
    return '输入内容超出模型当前上下文长度限制，请缩短输入或增大模型上下文窗口后重试。';
  }
  const details = {
    400: '请检查模型 ID 或接入点 ID，以及模型是否支持当前请求。',
    401: '请检查 API Key 是否正确且已启用。',
    403: '请检查 API Key 是否有该模型的调用权限。',
    404: '请检查模型 ID、接入点 ID 或自定义接口地址。',
    429: '已触发用量或频率限制，请检查配额后重试。'
  };
  const suffix = detail ? `（${detail.slice(0, 140)}）` : '';
  return `模型服务返回 ${status}。${details[status] || '请检查模型服务状态后重试。'}${suffix}`;
}
async function readUpstreamErrorDetail(result) {
  try {
    const raw = await result.text();
    try {
      const parsed = JSON.parse(raw);
      return String(parsed?.error?.message || parsed?.message || parsed?.error || '').trim();
    } catch { return raw.trim().slice(0, 140); }
  } catch { return ''; }
}

function sendConnectionError(response, error) {
  const codes = [error.code, error.cause?.code, ...(error.cause?.errors || []).map((cause) => cause.code)];
  if (error.name==='TimeoutError') {
    return send(response,504,{error:'模型服务响应超时。请稍后重试，或换一个响应更快的模型。'});
  }
  if (codes.some((code) => ['ENOTFOUND','EAI_AGAIN'].includes(code))) {
    return send(response,502,{error:'无法解析模型服务域名。请检查网络或自定义接口地址。'});
  }
  if (codes.some((code) => code && /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code))) {
    return send(response,502,{error:'模型服务的 HTTPS 证书验证失败。请检查接口地址或代理的证书配置。'});
  }
  if (codes.some((code) => ['UND_ERR_CONNECT_TIMEOUT','ETIMEDOUT'].includes(code))) {
    return send(response,504,{error:'与模型服务建立连接超时。请检查到该服务的网络或代理。'});
  }
  if (codes.includes('ECONNREFUSED')) {
    return send(response,502,{error:'模型服务拒绝连接。请确认接口地址和端口正确，本地模型服务已启动。'});
  }
  return send(response,502,{error:'连接模型服务时中断。请稍后重试，或检查到该服务的网络。'});
}

const STRUCTURED_PURPOSES = new Set([
  'connection-test', 'world-outline', 'world-deep', 'story-proposals',
  'chapter-elements', 'world-audit', 'consistency', 'outline-sync', 'recognize', 'breakdown'
]);
const LOCAL_PROSE_CRAFT_HINT = '\n\n【小说去AI味四律与七专项硬约束】\n1. 意外感与呼吸感：长短句自然交错（重要处短句或独句成段、铺陈处长句，但绝不为断而断）；形容词一次只用一个，四字格每段不超过 1 个，少比喻多具体白描与非视觉感官细节（气味/触感/声响），环境描写超 3 句压成 1 句。\n2. 信息留白与单视角：藏一半让读者自己补，严禁「他不知道的是」全知旁白、「他想起了…原来…」即时复盘与「只会让……而对于……任何一丁点都会成为……」式议论文推演；章尾落在具体动作或画面上，严禁每段金句收尾或说教升华。\n3. 活人对话与克制情绪：拉开角色语癖差异，允许说半截、打断与语气词，藏潜台词；严禁直接命名情绪，严禁「咬唇+攥拳+喉头滚动」三连套路与「——那不是……也不是……」「不像是……倒像是……」「XX而YY的」等 AI 招牌句法。';

async function postUpstreamCompletion({ upstream, headers, payload, signal, quickVolcano, maxTokens, creativeLocal = false, polishMode = false, disableLocalThinking = false, enforceJson = false }) {
  const sendOnce = (bodyObj) => fetch(upstream, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyObj),
    redirect: 'error',
    signal
  });
  // Anti-Zhuque high-perplexity sampling for de-AI polish (works on both local & cloud, with safe 400 fallback)
  const tuned = polishMode
    ? { ...payload, temperature: 0.96, top_p: 0.94, presence_penalty: 0.45, frequency_penalty: 0.35 }
    : creativeLocal
      ? { ...payload, temperature: 0.9, top_p: 0.93, presence_penalty: 0.3, frequency_penalty: 0.2 }
      : payload;
  const withReason = disableLocalThinking ? { ...tuned, reasoning_effort: 'none' } : tuned;
  const withJson = enforceJson ? { ...withReason, response_format: { type: 'json_object' } } : withReason;
  const base = maxTokens ? { ...withJson, max_tokens: maxTokens } : withJson;
  let result = await sendOnce(quickVolcano ? { ...base, thinking: { type: 'disabled' } } : base);
  if (result.status === 400 && quickVolcano) {
    void result.body?.cancel().catch(() => {});
    result = await sendOnce(base);
  }
  if (result.status === 400 && enforceJson) {
    void result.body?.cancel().catch(() => {});
    result = await sendOnce(maxTokens ? { ...withReason, max_tokens: maxTokens } : withReason);
  }
  if (result.status === 400 && disableLocalThinking) {
    void result.body?.cancel().catch(() => {});
    result = await sendOnce(maxTokens ? { ...tuned, max_tokens: maxTokens } : tuned);
  }
  if (result.status === 400 && (creativeLocal || polishMode)) {
    void result.body?.cancel().catch(() => {});
    const safeTempOnly = polishMode ? { ...payload, temperature: 0.95 } : payload;
    result = await sendOnce(maxTokens ? { ...safeTempOnly, max_tokens: maxTokens } : safeTempOnly);
  }
  if (result.status === 400 && maxTokens && maxTokens > 8192) {
    void result.body?.cancel().catch(() => {});
    result = await sendOnce({ ...payload, max_tokens: 8192 });
  }
  if (result.status === 400 && maxTokens) {
    void result.body?.cancel().catch(() => {});
    result = await sendOnce(payload);
  }
  return result;
}
// Per-startup WorkBuddy / CodeBuddy CLI session registry (isolated by category: prose / outline / world / deai)
const mcpCategorySessions = new Map();

function mcpCategoryForPurpose(purpose = '') {
  const p = String(purpose || '').trim();
  if (p === 'polish') return 'deai';
  if (p === 'world-outline' || p === 'story-proposals' || p === 'outline-sync') return 'outline';
  if (['world-deep', 'world-audit', 'consistency', 'chapter-elements', 'recognize', 'breakdown'].includes(p)) return 'world';
  return 'prose';
}

function findCodeBuddyCli() {
  const isWin = process.platform === 'win32';
  const candidates = isWin
    ? [
        join(process.env.APPDATA || '', 'npm', 'codebuddy.cmd'),
        join(process.env.LOCALAPPDATA || '', 'npm', 'codebuddy.cmd'),
        join(homedir(), 'AppData', 'Roaming', 'npm', 'codebuddy.cmd'),
        'codebuddy.cmd',
        'codebuddy.exe'
      ]
    : ['codebuddy'];
  for (const c of candidates) {
    if (!c) continue;
    if ((c.includes('\\') || c.includes('/')) && existsSync(c)) return c;
  }
  try {
    const out = execFileSync(isWin ? 'where' : 'which', ['codebuddy'], { encoding: 'utf8', timeout: 2500, windowsHide: true });
    const first = out.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first && existsSync(first)) return first;
  } catch { /* not in PATH */ }
  return '';
}

function extractCliStreamText(evt, alreadyEmittedLen = 0) {
  if (!evt || typeof evt !== 'object') return { delta: '', full: '' };
  if (evt.type === 'stream_event' && typeof evt.event?.delta?.text === 'string') {
    return { delta: evt.event.delta.text, full: '' };
  }
  if (typeof evt.delta?.text === 'string') return { delta: evt.delta.text, full: '' };
  if (typeof evt.text === 'string' && evt.type !== 'system') return { delta: evt.text, full: '' };
  if (evt.type === 'assistant' && Array.isArray(evt.message?.content)) {
    const full = evt.message.content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('');
    if (full && full.length > alreadyEmittedLen) return { delta: full.slice(alreadyEmittedLen), full };
    return { delta: '', full };
  }
  if (evt.type === 'result' && typeof evt.result === 'string') {
    if (evt.result.length > alreadyEmittedLen) return { delta: evt.result.slice(alreadyEmittedLen), full: evt.result };
    return { delta: '', full: evt.result };
  }
  return { delta: '', full: '' };
}

async function completeViaWorkBuddyCli(response, { instructions, context, purpose = '', stream = false }) {
  if (typeof instructions !== 'string' || typeof context !== 'string') {
    return send(response, 400, { error: '写作上下文格式无效。' });
  }
  const cliPath = findCodeBuddyCli();
  if (!cliPath) {
    return send(response, 503, {
      error: '当前电脑只装了 WorkBuddy 桌面端，未检测到官方 CodeBuddy CLI（codebuddy），无法在后台直接调起执笔。请先在终端运行 npm i -g @tencent-ai/codebuddy-code && codebuddy login，或切回本地/云端模型直写。'
    });
  }

  const category = mcpCategoryForPurpose(purpose);
  const categoryLabels = { prose: '正文创作', outline: '大纲编排', world: '世界设定', deai: '去AI味精修' };
  const existing = mcpCategorySessions.get(category);
  const isFirstTurn = !existing?.sessionId;
  const fullPrompt = [
    isFirstTurn ? `【本会话专用类别：山海诡卷 · ${categoryLabels[category]}（仅处理本类任务，请直接按以下要求输出最终结果，不要寒暄或解释）】` : '',
    instructions.trim(),
    '---',
    context.trim()
  ].filter(Boolean).join('\n\n');

  const args = ['-p', '--tools', '', '--output-format', 'stream-json', '--include-partial-messages'];
  if (existing?.sessionId) {
    args.push('-r', existing.sessionId);
  }

  const isWinCmd = process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(cliPath);
  const child = spawn(isWinCmd ? 'cmd.exe' : cliPath, isWinCmd ? ['/d', '/s', '/c', cliPath, ...args] : args, {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let opened = false;
  let emittedText = '';
  let rawNonJsonBuf = '';
  let stderrBuf = '';
  let lineBuf = '';
  let capturedSessionId = existing?.sessionId || '';
  const openStream = () => {
    if (opened || !stream) return;
    opened = true;
    response.writeHead(200, {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-accel-buffering': 'no'
    });
  };
  const writeStream = (obj) => {
    if (!stream || response.writableEnded) return;
    openStream();
    response.write(JSON.stringify(obj) + '\n');
  };

  const onClose = () => {
    try { child.kill(); } catch { /* ignore */ }
  };
  response.once('close', onClose);
  const timeout = setTimeout(() => {
    try { child.kill(); } catch { /* ignore */ }
  }, 300_000);

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    lineBuf += chunk;
    const lines = lineBuf.split(/\r?\n/);
    lineBuf = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/authentication required|please use \/login/i.test(trimmed)) {
        rawNonJsonBuf += trimmed + '\n';
        continue;
      }
      try {
        const evt = JSON.parse(trimmed);
        const sid = evt.session_id || evt.sessionId;
        if (typeof sid === 'string' && sid.trim()) {
          capturedSessionId = sid.trim();
        }
        const { delta } = extractCliStreamText(evt, emittedText.length);
        if (delta) {
          emittedText += delta;
          writeStream({ text: delta });
        }
      } catch {
        rawNonJsonBuf += trimmed + '\n';
      }
    }
  });
  child.stderr.on('data', (chunk) => {
    if (stderrBuf.length < 4000) stderrBuf += chunk;
  });

  child.on('error', (err) => {
    clearTimeout(timeout);
    response.off('close', onClose);
    const msg = `调起 WorkBuddy CLI 失败：${err?.message || '请确认 codebuddy 已安装并登录'}`;
    if (opened) { writeStream({ error: msg }); response.end(); }
    else if (!response.writableEnded) send(response, 502, { error: msg });
  });

  child.on('close', (code) => {
    clearTimeout(timeout);
    response.off('close', onClose);
    if (lineBuf.trim()) {
      const trimmed = lineBuf.trim();
      if (/authentication required|please use \/login/i.test(trimmed)) {
        rawNonJsonBuf += trimmed + '\n';
      } else {
        try {
          const evt = JSON.parse(trimmed);
          const sid = evt.session_id || evt.sessionId;
          if (typeof sid === 'string' && sid.trim()) capturedSessionId = sid.trim();
          const { delta } = extractCliStreamText(evt, emittedText.length);
          if (delta) { emittedText += delta; writeStream({ text: delta }); }
        } catch {
          rawNonJsonBuf += trimmed + '\n';
        }
      }
    }
    if (/authentication required|please use \/login/i.test(rawNonJsonBuf + stderrBuf)) {
      const authMsg = 'CodeBuddy / WorkBuddy CLI 尚未登录：请打开命令行输入 codebuddy，然后输入 /login 完成一次扫码登录即可直接在山海诡卷内执笔！';
      if (opened) { writeStream({ error: authMsg }); response.end(); }
      else if (!response.writableEnded) send(response, 401, { error: authMsg });
      return;
    }
    if (!emittedText.trim() && rawNonJsonBuf.trim() && code === 0) {
      emittedText = rawNonJsonBuf.trim();
      writeStream({ text: emittedText });
    }
    if (capturedSessionId) {
      mcpCategorySessions.set(category, {
        sessionId: capturedSessionId,
        turns: (existing?.turns || 0) + 1,
        updatedAt: Date.now()
      });
    }
    if (code !== 0 && !emittedText.trim()) {
      if (existing?.sessionId) mcpCategorySessions.delete(category);
      const errMsg = `WorkBuddy CLI 执行失败（退出码 ${code}）：${(stderrBuf || rawNonJsonBuf).trim().slice(0, 220) || '请确认已完成 /login 登录'}`;
      if (opened) { writeStream({ error: errMsg }); response.end(); }
      else if (!response.writableEnded) send(response, 502, { error: errMsg });
      return;
    }
    if (!emittedText.trim()) {
      const errMsg = 'WorkBuddy CLI 未返回正文，请稍后重试。';
      if (opened) { writeStream({ error: errMsg }); response.end(); }
      else if (!response.writableEnded) send(response, 502, { error: errMsg });
      return;
    }
    if (stream) {
      writeStream({ done: true, category, sessionId: capturedSessionId });
      response.end();
    } else if (!response.writableEnded) {
      send(response, 200, { reply: emittedText.trim(), category, sessionId: capturedSessionId });
    }
  });

  child.stdin.end(fullPrompt, 'utf8');
}

async function complete(request, response) {
  if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) {
    return send(response, 403, { error: '仅支持从工作台发起请求。' });
  }
  if (!request.headers['content-type']?.startsWith('application/json')) {
    return send(response, 415, { error: '请求格式无效。' });
  }
  let input;
  try {
    let body = '';
    request.setEncoding('utf8');
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 250_000) return send(response, 413, { error: '写作上下文过长。' });
    }
    input = JSON.parse(body);
  } catch {
    return send(response,400,{error:'请求格式无效。'});
  }
  const { provider, key = '', model, instructions, context, endpoint, purpose, contextLength } = input ?? {};
  if (provider === 'mcp') {
    return completeViaWorkBuddyCli(response, { instructions, context, purpose, stream: input.stream === true });
  }
  const upstream = provider==='custom' ? customModelURL(endpoint)
    : typeof provider==='string' && Object.hasOwn(providers,provider) ? providers[provider] : '';
  const requiresKey = !['local','custom'].includes(provider);
  if (!upstream || typeof model !== 'string' || !model.trim()
      || typeof instructions !== 'string' || typeof context !== 'string'
      || (requiresKey && (typeof key !== 'string' || !key.trim()))) {
    return send(response, 400, { error: '请检查模型名称、接口地址和 API Key。' });
  }
  if (provider!=='local' && key && (typeof key!=='string' || /[^\x21-\x7e]/.test(key))) {
    return send(response,400,{error:'API Key 含有空格或无效字符，请从模型服务控制台重新复制。'});
  }
  const isLocalTarget = isLocalOllamaTarget(provider, upstream);
  if (isLocalTarget) {
    const localState = await ensureOllamaRunning({ waitReady: true, model: model.trim() });
    if (!localState.running) {
      return send(response, 502, { error: localState.error || '本地 Ollama 启动失败，请检查本机 Ollama 安装。' });
    }
  }
  const testing = purpose==='connection-test';
  const wantsLongJson = purpose === 'world-outline' || purpose === 'world-deep';
  const polishMode = purpose === 'polish';
  const creativeLocal = isLocalTarget && !polishMode && !STRUCTURED_PURPOSES.has(purpose || '');
  const disableLocalThinking = isLocalTarget;
  const finalInstructions = creativeLocal ? `${instructions}${LOCAL_PROSE_CRAFT_HINT}` : instructions;
  // Dynamically fit max_tokens inside local Ollama's context window so input + max_tokens NEVER triggers 400 on ANY local model!
  const desiredMax = testing ? undefined : wantsLongJson ? 16384 : isLocalTarget ? 12288 : 8192;
  const localCtxWindow = contextLength ? normalizeLocalContextLength(Number(contextLength)) : liveLocalContextLength;
  const estInputTokens = Math.ceil((finalInstructions.length + context.length) * 0.78);
  const maxTokens = desiredMax && isLocalTarget
    ? Math.max(2048, Math.min(desiredMax, localCtxWindow - estInputTokens - 512))
    : desiredMax;
  const quickVolcano = provider==='volcano' && /^(?:doubao-seed-2-1-(?:lite|pro)|deepseek-v[34])(?:-|$)/i.test(model.trim()) &&
    (testing || wantsLongJson || purpose==='story-proposals' || purpose==='chapter-elements');
  const enforceJson = purpose === 'world-outline';
  if (input.stream === true) {
    return streamAnswer(response, {
      upstream, key, provider, model, instructions: finalInstructions, context, quickVolcano, creativeLocal, polishMode, disableLocalThinking, enforceJson,
      maxTokens,
      allowLengthTruncate: wantsLongJson
    });
  }
  try {
    const headers = { 'Content-Type': 'application/json', ...(provider!=='local' && typeof key==='string' && key ? { Authorization: `Bearer ${key}` } : {}) };
    const payload = { model, messages: [
      { role: 'system', content: finalInstructions }, { role: 'user', content: context }
    ] };
    const result = await postUpstreamCompletion({
      upstream, headers, payload,
      signal: AbortSignal.timeout(testing ? 45_000 : 300_000),
      quickVolcano,
      creativeLocal,
      polishMode,
      disableLocalThinking,
      enforceJson,
      maxTokens
    });
    if (!result.ok) {
      const detail = await readUpstreamErrorDetail(result);
      return send(response,502,{error:upstreamStatusMessage(result.status, detail),upstreamStatus:result.status});
    }
    const choice = (await result.json()).choices?.[0];
    const reply = choice?.message?.content;
    if (!reply || typeof reply !== 'string') return send(response, 502, { error: '模型未返回正文。' });
    send(response, 200, { reply, ...(choice?.finish_reason === 'length' ? { truncated: true } : {}) });
  } catch (error) {
    if (error instanceof SyntaxError) return send(response,502,{error:'模型服务返回了无法解析的响应，请检查接口地址或稍后重试。'});
    return sendConnectionError(response,error);
  }
}

async function streamAnswer(response, { upstream, key, provider, model, instructions, context, quickVolcano, creativeLocal = false, polishMode = false, disableLocalThinking = false, enforceJson = false, maxTokens, allowLengthTruncate = false }) {
  const controller = new AbortController();
  const disconnect=()=>{
    if (!response.writableEnded) controller.abort();
  };
  response.once('close',disconnect);
  const write=(value)=>response.write(JSON.stringify(value)+'\n');
  const open=()=>response.writeHead(200,{
    'content-type':'application/x-ndjson; charset=utf-8',
    'cache-control':'no-store','x-content-type-options':'nosniff','x-accel-buffering':'no'
  });
  let idle;
  const isLocalStream = provider === 'local' || isLocalOllamaTarget(provider, upstream);
  const firstByteMs = isLocalStream ? 240_000 : 150_000;
  const chunkIdleMs = 120_000;
  const keepAlive = (ms = chunkIdleMs) => {
    clearTimeout(idle);
    idle = setTimeout(() => controller.abort(new Error(`模型超过 ${Math.round(ms / 1000)} 秒未返回新内容`)), ms);
  };
  const ceiling = setTimeout(() => controller.abort(new Error('单次生成超过 10 分钟')), 600_000);
  try {
    keepAlive(firstByteMs);
    const headers = { 'Content-Type': 'application/json', ...(provider!=='local' && typeof key==='string' && key ? { Authorization: `Bearer ${key}` } : {}) };
    const payload = { model, messages: [
      { role: 'system', content: instructions }, { role: 'user', content: context }
    ], stream: true };
    const result = await postUpstreamCompletion({
      upstream, headers, payload, signal: controller.signal, quickVolcano, creativeLocal, polishMode, disableLocalThinking, enforceJson, maxTokens
    });
    if (!result.ok) {
      const detail = await readUpstreamErrorDetail(result);
      return send(response, 502, { error: upstreamStatusMessage(result.status, detail) });
    }
    const upstreamType = result.headers.get('content-type') || '';
    if (!upstreamType.includes('text/event-stream')) {
      const raw = await result.text();
      const whole=upstreamType.includes('text/plain')?raw:JSON.parse(raw)?.choices?.[0]?.message?.content;
      if (typeof whole!=='string' || !whole.trim()) return send(response,502,{error:'模型未返回正文。'});
      open();
      write({text:whole});
      write({done:true});
      response.end();
      return;
    }
    open();
    const reader = result.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', finished=false, ended=false, emittedChars=0;
    while (!ended) {
      const { done, value } = await reader.read();
      keepAlive();
      buffer += done ? decoder.decode()+'\n' : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload) continue;
        if (payload==='[DONE]') { finished=true; ended=true; break; }
        let item;
        try {
          item=JSON.parse(payload);
        } catch { continue; }
        if (item.error) throw new Error('模型服务报告生成失败');
        const choice=item.choices?.[0];
        const delta=choice?.delta?.content;
        if (typeof delta==='string' && delta) { emittedChars += delta.length; write({text:delta}); }
        if (choice?.finish_reason==='length') {
          if (allowLengthTruncate || emittedChars > 0) finished=true;
          else throw new Error('模型已达到单次输出长度限制');
        }
        if (choice?.finish_reason==='content_filter') throw new Error('模型服务中止了本次输出');
        if (choice?.finish_reason==='stop') finished=true;
      }
      if (done) break;
    }
    if (ended) void reader.cancel().catch(()=>{});
    if (!finished) throw new Error('模型连接在生成完成前断开');
    write({done:true});
    response.end();
  } catch (error) {
    if (response.destroyed) return;
    if (response.headersSent) {
      const message=controller.signal.reason instanceof Error?controller.signal.reason.message:error.message;
      write({error:'生成中断。'+(message || '与模型服务的连接已断开')+'。'});
      response.end();
      return;
    }
    if (error instanceof SyntaxError) return send(response, 502, { error: '模型服务返回了无法解析的响应，请检查接口地址或稍后重试。' });
    if (controller.signal.aborted && controller.signal.reason instanceof Error) {
      return send(response, 504, { error: `${controller.signal.reason.message}（若本地模型首次加载显存较慢，稍后再试通常会秒出）。` });
    }
    return sendConnectionError(response, error);
  } finally {
    clearTimeout(idle);
    clearTimeout(ceiling);
    response.off('close',disconnect);
  }
}

async function generateImage(request,response) {
  if (request.headers.origin && request.headers.origin!==`http://${request.headers.host}`) {
    return send(response,403,{error:'仅支持从工作台发起请求。'});
  }
  if (!request.headers['content-type']?.startsWith('application/json')) return send(response,415,{error:'请使用 JSON 请求。'});
  let input;
  try {
    let body='';
    request.setEncoding('utf8');
    for await (const chunk of request) {
      body+=chunk;
      if (body.length>16000) return send(response,413,{error:'头像描述过长。'});
    }
    input=JSON.parse(body);
  } catch {
    return send(response,400,{error:'生图请求格式无效。'});
  }
  const {provider,model,prompt,key='',endpoint,requestBase64,size}=input || {};
  const upstream=provider==='volcano'?'https://ark.cn-beijing.volces.com/api/v3/images/generations':
    provider==='openai'?'https://api.openai.com/v1/images/generations':
    provider==='siliconflow'?'https://api.siliconflow.cn/v1/images/generations':
    provider==='custom'?customModelURL(endpoint,'/images/generations'):'';
  if (!upstream || typeof model!=='string' || !model.trim() || typeof prompt!=='string' || !prompt.trim() ||
    typeof key!=='string' || (key && /[^\x21-\x7e]/.test(key)) || (['volcano','openai','siliconflow'].includes(provider) && !key)) {
    return send(response,400,{error:'请检查生图模型名称、接口地址和 API Key。'});
  }
  try {
    const reqBody = {
      model: model.trim(),
      prompt: prompt.trim(),
      ...(typeof size === 'string' && /^\d{3,4}x\d{3,4}$/.test(size.trim()) ? (provider === 'siliconflow' ? { image_size: size.trim() } : { size: size.trim() }) : {}),
      ...(provider==='volcano' || provider==='openai' || requestBase64 ? { response_format:'b64_json' } : {})
    };
    const result=await fetch(upstream,{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
      headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
      body:JSON.stringify(reqBody)});
    if (!result.ok) {
      const detail = await readUpstreamErrorDetail(result);
      return send(response,502,{error:upstreamStatusMessage(result.status, detail)});
    }
    const parts=[];
    let bytes=0;
    for await (const part of result.body) {
      bytes+=part.length;
      if (bytes>28_000_000) return send(response,502,{error:'模型返回的图片太大，请调整生图模型的尺寸。'});
      parts.push(part);
    }
    const parsedJson = JSON.parse(Buffer.concat(parts).toString());
    const item = parsedJson.data?.[0] || parsedJson.images?.[0] || {};
    let imageBuf = null;
    if (typeof item.b64_json === 'string' && /^[a-z0-9+/]+={0,2}$/i.test(item.b64_json)) {
      imageBuf = Buffer.from(item.b64_json, 'base64');
    } else if (typeof item.url === 'string' && /^https?:\/\//i.test(item.url)) {
      const imgRes = await fetch(item.url, { signal: AbortSignal.timeout(60000) });
      if (!imgRes.ok) return send(response, 502, { error: '下载生成的图片链接失败，请重试。' });
      imageBuf = Buffer.from(await imgRes.arrayBuffer());
      if (imageBuf.length > 20_000_000) return send(response, 502, { error: '生成的图片体积过大。' });
    } else {
      return send(response,502,{error:'生图接口没有返回有效图片数据，请检查模型名称与接口格式。'});
    }
    const signature=imageBuf.subarray(0,12).toString('hex');
    const type=signature.startsWith('89504e470d0a1a0a')?'png':signature.startsWith('ffd8ff')?'jpeg':
      signature.startsWith('52494646') && signature.endsWith('57454250')?'webp':'';
    if (!type) return send(response,502,{error:'生图接口返回了不支持的图片格式。'});
    return send(response,200,{image:`data:image/${type};base64,${imageBuf.toString('base64')}`});
  } catch (error) {
    if (error instanceof SyntaxError) return send(response,502,{error:'生图接口返回的格式无效。'});
    return sendConnectionError(response,error);
  }
}

async function atomicWriteJSON(file,value,pretty=false) {
  await mkdir(dirname(file),{recursive:true});
  const temporary=file+'.'+crypto.randomUUID()+'.tmp';
  const payload=pretty?JSON.stringify(value,null,2)+'\n':JSON.stringify(value);
  try {
    await writeFile(temporary,payload,{flag:'wx',mode:0o600});
    await rename(temporary,file);
  } finally { await rm(temporary,{force:true}).catch(()=>{}); }
}

async function readBodyJSON(request,maxBytes) {
  let body='';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body+=chunk;
    if (body.length>maxBytes) return {tooLarge:true};
  }
  return {data:JSON.parse(body)};
}

function sameOrigin(request) {
  return !request.headers.origin || request.headers.origin===`http://${request.headers.host}`;
}

async function readWorkspaceDisk() {
  try {
    const parsed=JSON.parse(await readFile(workspaceFile,'utf8'));
    if (parsed?.workspace?.version===1 && Array.isArray(parsed.workspace.books)) {
      return {exists:true,revision:Number(parsed.revision) || 1,updatedAt:parsed.updatedAt || '',workspace:parsed.workspace};
    }
    if (parsed?.version===1 && Array.isArray(parsed.books)) {
      return {exists:true,revision:1,updatedAt:'',workspace:parsed};
    }
    return {exists:false,revision:0,updatedAt:'',workspace:null};
  } catch (error) {
    if (error.code==='ENOENT') return {exists:false,revision:0,updatedAt:'',workspace:null};
    throw error;
  }
}

async function ensureDailyBackup(record) {
  try {
    await mkdir(backupsDir,{recursive:true});
    const todayFile=join(backupsDir,`workspace-${dayKey()}.json`);
    try { await readFile(todayFile); }
    catch (error) {
      if (error.code==='ENOENT') await atomicWriteJSON(todayFile,record.workspace,false);
    }
    const entries=(await readdir(backupsDir)).filter((name)=>/^workspace-\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort();
    for (const stale of entries.slice(0,Math.max(0,entries.length-7))) {
      await rm(join(backupsDir,stale),{force:true}).catch(()=>{});
    }
  } catch { /* 每日备份失败不影响主库保存 */ }
}

async function handleWorkspace(request,response,url) {
  if (!sameOrigin(request)) return send(response,403,{error:'请从工作台访问作品数据。'});
  if (request.method==='GET') {
    try {
      const record=await readWorkspaceDisk();
      if (url.searchParams.get('meta')==='1') {
        return send(response,200,{exists:record.exists,revision:record.revision,updatedAt:record.updatedAt});
      }
      return send(response,200,record);
    } catch {
      return send(response,500,{error:'暂时无法读取本地作品库。'});
    }
  }
  if (request.method!=='PUT') return send(response,405,{error:'不支持的工作区请求。'});
  if (!request.headers['content-type']?.startsWith('application/json')) return send(response,415,{error:'请求格式无效。'});
  let input;
  try {
    const parsed=await readBodyJSON(request,50_000_000);
    if (parsed.tooLarge) return send(response,413,{error:'作品数据超出 50 MB 上限。'});
    input=parsed.data;
  } catch { return send(response,400,{error:'请求格式无效。'}); }
  const {workspace,baseRevision,force=false}=input ?? {};
  if (!workspace || workspace.version!==1 || !Array.isArray(workspace.books)) {
    return send(response,400,{error:'作品数据格式无效。'});
  }
  const job=workspaceWrite.then(async ()=>{
    const current=await readWorkspaceDisk();
    if (current.exists && !force && Number.isInteger(baseRevision) && baseRevision!==current.revision) {
      return {conflict:true,revision:current.revision,updatedAt:current.updatedAt};
    }
    const revision=current.revision+1;
    const updatedAt=new Date().toISOString();
    const record={revision,updatedAt,workspace};
    await atomicWriteJSON(workspaceFile,record,false);
    void ensureDailyBackup(record);
    return {ok:true,revision,updatedAt};
  });
  workspaceWrite=job.catch(()=>{});
  try {
    const result=await job;
    if (result.conflict) return send(response,409,{error:'其他窗口已更新作品，请先同步最新内容。',revision:result.revision,updatedAt:result.updatedAt});
    return send(response,200,result);
  } catch {
    return send(response,500,{error:'无法将作品保存到本地硬盘。'});
  }
}

const safeRef=(value)=>typeof value==='string' && /^[a-z0-9-]{8,80}$/i.test(value);

async function readSecretsDisk() {
  try {
    const parsed=JSON.parse(await readFile(secretsFile,'utf8'));
    return parsed && typeof parsed==='object' && !Array.isArray(parsed)?parsed:{};
  } catch (error) {
    if (error.code==='ENOENT') return {};
    throw error;
  }
}

async function handleCredentials(request,response,url) {
  if (!sameOrigin(request) || request.headers['x-shanhai-client']!=='1') {
    return send(response,403,{error:'仅支持从本地工作台读写密钥。'});
  }
  if (request.method==='GET') {
    const ref=url.searchParams.get('ref');
    if (!safeRef(ref)) return send(response,400,{error:'密钥标识无效。'});
    try {
      const secrets=await readSecretsDisk();
      const entry=secrets[ref];
      return send(response,200,{key:typeof entry==='string'?entry:''});
    } catch { return send(response,500,{error:'暂时无法读取本地密钥。'}); }
  }
  if (request.method==='PUT') {
    if (!request.headers['content-type']?.startsWith('application/json')) return send(response,415,{error:'请求格式无效。'});
    let input;
    try {
      const parsed=await readBodyJSON(request,16384);
      if (parsed.tooLarge) return send(response,413,{error:'密钥内容过长。'});
      input=parsed.data;
    } catch { return send(response,400,{error:'请求格式无效。'}); }
    const {ref,key}=input ?? {};
    if (!safeRef(ref) || typeof key!=='string' || !key.trim() || /[^\x21-\x7e]/.test(key)) {
      return send(response,400,{error:'密钥格式无效。'});
    }
    const job=secretsWrite.then(async ()=>{
      const secrets=await readSecretsDisk();
      secrets[ref]=key;
      await atomicWriteJSON(secretsFile,secrets,true);
    });
    secretsWrite=job.catch(()=>{});
    try { await job; return send(response,200,{ok:true}); }
    catch { return send(response,500,{error:'暂时无法保存本地密钥。'}); }
  }
  if (request.method==='DELETE') {
    const ref=url.searchParams.get('ref');
    if (!safeRef(ref)) return send(response,400,{error:'密钥标识无效。'});
    const job=secretsWrite.then(async ()=>{
      const secrets=await readSecretsDisk();
      if (Object.hasOwn(secrets,ref)) {
        delete secrets[ref];
        await atomicWriteJSON(secretsFile,secrets,true);
      }
    });
    secretsWrite=job.catch(()=>{});
    try { await job; return send(response,200,{ok:true}); }
    catch { return send(response,500,{error:'暂时无法删除本地密钥。'}); }
  }
  return send(response,405,{error:'不支持的密钥请求。'});
}

const validAvatarData=(value)=>typeof value==='string' && value.length<300000 &&
  /^data:image\/(?:webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(value);

async function handleAvatars(request,response,url) {
  if (!sameOrigin(request)) return send(response,403,{error:'请从工作台访问头像。'});
  if (request.method==='GET') {
    const refs=(url.searchParams.get('refs') || '').split(',').filter(safeRef).slice(0,200);
    const avatars={};
    await Promise.all(refs.map(async (ref)=>{
      try {
        const data=await readFile(join(avatarsDir,ref+'.txt'),'utf8');
        if (validAvatarData(data)) avatars[ref]=data;
      } catch { /* 未落盘的头像跳过 */ }
    }));
    return send(response,200,{avatars});
  }
  if (!request.headers['content-type']?.startsWith('application/json')) return send(response,415,{error:'请求格式无效。'});
  let input;
  try {
    const parsed=await readBodyJSON(request,15_000_000);
    if (parsed.tooLarge) return send(response,413,{error:'头像内容过大。'});
    input=parsed.data;
  } catch { return send(response,400,{error:'请求格式无效。'}); }
  if (request.method==='PUT') {
    const entries=Array.isArray(input?.entries)?input.entries.filter(([ref,data])=>safeRef(ref) && validAvatarData(data)).slice(0,100):[];
    const job=avatarsWrite.then(async ()=>{
      await mkdir(avatarsDir,{recursive:true});
      for (const [ref,data] of entries) {
        const file=join(avatarsDir,ref+'.txt');
        const tmp=file+'.'+crypto.randomUUID()+'.tmp';
        try {
          await writeFile(tmp,data,{flag:'wx',mode:0o600});
          await rename(tmp,file);
        } finally { await rm(tmp,{force:true}).catch(()=>{}); }
      }
    });
    avatarsWrite=job.catch(()=>{});
    try { await job; return send(response,200,{ok:true}); }
    catch { return send(response,500,{error:'无法保存头像到本地硬盘。'}); }
  }
  if (request.method==='DELETE') {
    const refs=Array.isArray(input?.refs)?input.refs.filter(safeRef).slice(0,200):[];
    const job=avatarsWrite.then(async ()=>{
      for (const ref of refs) await rm(join(avatarsDir,ref+'.txt'),{force:true}).catch(()=>{});
    });
    avatarsWrite=job.catch(()=>{});
    try { await job; return send(response,200,{ok:true}); }
    catch { return send(response,500,{error:'无法删除本地头像。'}); }
  }
  return send(response,405,{error:'不支持的头像请求。'});
}

// --- Built-in Standard MCP Server (Streamable HTTP JSON-RPC 2.0) + Agent Detection + Balance ---
const mcpStats = {
  startedAt: new Date().toISOString(),
  callsCount: 0,
  lastClient: '',
  lastTool: '',
  lastCallAt: '',
  recentCalls: []
};

async function isMcpEnabled() {
  try {
    const prefs = await readPreferences();
    return prefs.mcpEnabled !== false;
  } catch { return true; }
}
function serverOrigin(request) {
  return `http://${request.headers.host || `127.0.0.1:${port}`}`;
}
function stripHtmlToPlain(markup = '') {
  return String(markup || '')
    .replace(/<\/(?:div|p|li|blockquote|h[1-6])>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
function escapeHtmlText(text = '') {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
}
function stripLeadingHeadingText(raw, title = '') {
  const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
  const norm = (s) => s.replace(/^[#>*\s_【\[「《（(]+|[#>*\s_】\]」》）)]+$/g, '').replace(/\s+/g, '').toLowerCase();
  const titleNorm = norm(cleanChapterTitle(title));
  while (lines.length) {
    const first = lines[0].trim();
    if (!first) { lines.shift(); continue; }
    if (/^[-—=*_]{3,}$/.test(first)) { lines.shift(); continue; }
    const cleaned = first.replace(/^#{1,6}\s*/, '').replace(/^\*{1,2}(.+?)\*{1,2}$/, '$1').trim();
    const isHeader = /^#{1,6}\s+/.test(first) ||
      /^(?:第\s*[0-9零〇一二两三四五六七八九十百千]+\s*[章回节幕](?:\s*[·・:：—–\-\s].*)?)$/.test(cleaned) ||
      (titleNorm && norm(cleaned) === titleNorm);
    if (isHeader && cleaned.length <= 60) { lines.shift(); continue; }
    break;
  }
  return lines.join('\n').trimStart();
}
function plainToParagraphHtml(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => '<p>' + escapeHtmlText(para).replace(/\n/g, '<br>') + '</p>')
    .join('');
}
function countChineseWords(markup = '') {
  return [...stripHtmlToPlain(markup).replace(/\s/g, '')].length;
}
function resolveTargetBook(ws, bookIdOrTitle) {
  const books = ws?.books || [];
  if (!books.length) return null;
  if (bookIdOrTitle) {
    const q = String(bookIdOrTitle).trim();
    const matched = books.find((b) => b.id === q || b.title === q);
    if (matched) return matched;
  }
  return books.find((b) => b.id === ws.active) || books[0];
}
function resolveTargetChapter(book, { chapterId, chapterNumber, chapterTitle } = {}) {
  const chapters = book?.chapters || [];
  if (chapterId) {
    const byId = chapters.find((c) => c.id === chapterId);
    if (byId) return { chapter: byId, index: chapters.indexOf(byId) };
  }
  if (Number.isInteger(chapterNumber) && chapterNumber >= 1 && chapterNumber <= chapters.length) {
    return { chapter: chapters[chapterNumber - 1], index: chapterNumber - 1 };
  }
  if (chapterTitle) {
    const q = cleanChapterTitle(chapterTitle);
    const byTitle = chapters.find((c) => cleanChapterTitle(c.title) === q || c.title === chapterTitle);
    if (byTitle) return { chapter: byTitle, index: chapters.indexOf(byTitle) };
  }
  const active = chapters.find((c) => c.id === book.activeChapter) || chapters[0];
  return active ? { chapter: active, index: chapters.indexOf(active) } : { chapter: null, index: -1 };
}

const mcpTools = [
  {
    name: 'list_books',
    description: '列出山海诡卷工作区中的全部小说作品及当前激活作品。',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_story_context',
    description: '读取指定或当前作品的完整设定：世界观、故事核心、角色、关系网、势力、地点、器物、伏笔、时间线、支线、全书总纲与全部卷纲。',
    inputSchema: {
      type: 'object',
      properties: { book: { type: 'string', description: '可选，作品 ID 或书名，默认读取当前激活作品' } }
    }
  },
  {
    name: 'list_chapters',
    description: '列出作品的分卷、卷纲与章节清单（含章号、ID、标题、字数、阶段与细纲）。',
    inputSchema: {
      type: 'object',
      properties: { book: { type: 'string', description: '可选，作品 ID 或书名' } }
    }
  },
  {
    name: 'get_chapter_writing_pack',
    description: '一键获取某章的完整写作提示包（含作者已启用的全部去AI味/情绪/心理写作规则、全书总纲、本卷卷纲、前3章细纲、上一章末尾3200字实际正文、本章细纲、后2章细纲、角色关系与伏笔）。写正文前优先调用此工具！',
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '可选，作品 ID 或书名' },
        chapterNumber: { type: 'integer', description: '章号（从 1 开始）' },
        chapterId: { type: 'string', description: '可选，章节 ID' },
        chapterTitle: { type: 'string', description: '可选，章节标题' },
        extraIdea: { type: 'string', description: '可选，作者附加写作想法' }
      }
    }
  },
  {
    name: 'save_chapter_prose',
    description: '将写好的纯正文内容保存（替换或追加）到山海诡卷的指定章节中，自动去标题行、排版为段落、更新当日字数并同步刷新到工作台界面。',
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '可选，作品 ID 或书名' },
        chapterNumber: { type: 'integer', description: '章号（从 1 开始）' },
        chapterId: { type: 'string', description: '可选，章节 ID' },
        prose: { type: 'string', description: '纯正文内容（段落间以空行分隔，不要带章节标题行）' },
        mode: { type: 'string', enum: ['replace', 'append'], description: 'replace 覆盖整章正文（默认），append 追加到当前正文末尾' }
      },
      required: ['prose']
    }
  },
  {
    name: 'save_chapter_outline',
    description: '更新或新增指定分卷的卷纲，或更新指定章节的标题与细纲。',
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '可选，作品 ID 或书名' },
        volumeNumber: { type: 'integer', description: '可选，分卷序号（从 1 开始）' },
        volumeTitle: { type: 'string', description: '可选，分卷名称' },
        volumeOutline: { type: 'string', description: '可选，本卷卷纲' },
        chapterNumber: { type: 'integer', description: '可选，要更新的章号（从 1 开始）' },
        chapterTitle: { type: 'string', description: '可选，章节标题' },
        chapterOutline: { type: 'string', description: '可选，章节细纲' }
      }
    }
  },
  {
    name: 'upsert_world_entity',
    description: '新增或更新作品中的世界设定条目（角色、地点、势力、器物、伏笔、时间线事件、支线故事）。',
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '可选，作品 ID 或书名' },
        kind: { type: 'string', enum: ['characters', 'places', 'factions', 'items', 'foreshadows', 'events', 'subplots'], description: '条目类型' },
        name: { type: 'string', description: '名称或标题' },
        role: { type: 'string', description: '角色定位（characters 可选）' },
        note: { type: 'string', description: '详细说明' }
      },
      required: ['kind', 'name']
    }
  },
  {
    name: 'get_writing_rules',
    description: '读取当前作品在「写作规则中心」中已启用的全部写文规则（含本书硬性限制、去AI味、情绪、心理、承上启下等）。',
    inputSchema: {
      type: 'object',
      properties: { book: { type: 'string', description: '可选，作品 ID 或书名' } }
    }
  },
  {
    name: 'add_story_constraint',
    description: '将作者在写作交流中提出的人设底线或剧情限制（例如「男主绝不会说闺中闲言碎语」）永久记入本书的「本书限制」规则，后续章节和改写都将以最高优先级强制遵守。',
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '可选，作品 ID 或书名' },
        detail: { type: 'string', description: '具体限制内容（必填）' },
        title: { type: 'string', description: '可选，简短标题' },
        source: { type: 'string', description: '可选，来源说明（如「来自第3章交流」）' }
      },
      required: ['detail']
    }
  }
];

async function mutateWorkspaceDisk(mutator) {
  const job = workspaceWrite.then(async () => {
    const current = await readWorkspaceDisk();
    if (!current.exists || !current.workspace) throw new Error('工作区尚未初始化，请先在浏览器打开山海诡卷。');
    const output = await mutator(current.workspace);
    const revision = current.revision + 1;
    const updatedAt = new Date().toISOString();
    const record = { revision, updatedAt, workspace: current.workspace };
    await atomicWriteJSON(workspaceFile, record, false);
    void ensureDailyBackup(record);
    return { output, revision, updatedAt };
  });
  workspaceWrite = job.catch(() => {});
  return job;
}

async function executeMcpTool(name, args = {}) {
  const record = await readWorkspaceDisk();
  if (!record.exists || !record.workspace) throw new Error('本地作品库尚未创建，请先在浏览器打开一次山海诡卷。');
  const ws = record.workspace;
  const book = resolveTargetBook(ws, args.book);
  if (!book) throw new Error('工作区中没有找到作品。');

  if (name === 'list_books') {
    return {
      activeBookId: ws.active,
      books: ws.books.map((b) => ({
        id: b.id, title: b.title, genre: b.settings?.genre || '',
        volumes: (b.volumes || []).length, chapters: (b.chapters || []).length,
        totalWords: (b.chapters || []).reduce((sum, c) => sum + countChineseWords(c.html), 0)
      }))
    };
  }
  if (name === 'get_writing_rules') {
    const rules = activeWritingRules(book, ws.global);
    return {
      book: book.title,
      style: book.settings?.style || '',
      sensitive: book.settings?.sensitive || '',
      activeCount: rules.length,
      rules: rules.map(({ category, title, detail }) => ({ category, title, detail }))
    };
  }
  if (name === 'list_chapters') {
    const volIndex = new Map((book.volumes || []).map((v, i) => [v.id, { number: i + 1, title: v.title }]));
    return {
      book: book.title,
      volumes: (book.volumes || []).map((v, i) => ({ number: i + 1, id: v.id, title: v.title, outline: v.outline || '' })),
      chapters: (book.chapters || []).map((c, i) => ({
        number: i + 1, id: c.id, volume: volIndex.get(c.volume) || null,
        title: cleanChapterTitle(c.title), stage: c.stage, words: countChineseWords(c.html),
        outline: c.outline || ''
      }))
    };
  }
  if (name === 'get_story_context') {
    const peopleById = new Map((book.characters || []).map((c) => [c.id, c.name]));
    return {
      id: book.id, title: book.title, settings: book.settings,
      bookOutline: (book.lore || []).find((l) => l.guideOutline && !l.guideScope)?.note || '',
      volumes: (book.volumes || []).map((v, i) => ({ number: i + 1, title: v.title, outline: v.outline || '' })),
      characters: (book.characters || []).map(({ name, gender, role, faction, level, note }) => ({ name, gender, role, faction, level, note })),
      relations: (book.relations || []).map((r) => ({ from: peopleById.get(r.from) || r.from, to: peopleById.get(r.to) || r.to, type: r.type, note: r.note || '' })),
      places: (book.places || []).map(({ name, kind, note }) => ({ name, kind, note })),
      factions: (book.factions || []).map(({ name, kind, region, note }) => ({ name, kind, region, note })),
      items: (book.items || []).map(({ name, kind, note }) => ({ name, kind, note })),
      foreshadows: (book.foreshadows || []).map(({ title, state, note }) => ({ title, state, note })),
      events: (book.events || []).map(({ title, date, place, progress, note }) => ({ title, date, place, progress, note })),
      subplots: (book.lore || []).filter((l) => loreSettingSection(l) === 'subplots').map(({ name, note }) => ({ name, note })),
      writingRules: activeWritingRules(book, ws.global).map(({ category, title, detail }) => ({ category, title, detail }))
    };
  }
  if (name === 'get_chapter_writing_pack') {
    const { chapter, index } = resolveTargetChapter(book, args);
    if (!chapter) throw new Error('没有找到指定章节。');
    const vol = (book.volumes || []).find((v) => v.id === chapter.volume);
    const prev = index > 0 ? book.chapters[index - 1] : null;
    const recentChapters = index > 0
      ? book.chapters.slice(Math.max(0, index - 3), index).map((c, i) => ({
          number: Math.max(0, index - 3) + i + 1, title: cleanChapterTitle(c.title), outline: c.outline || ''
        }))
      : [];
    const upcomingChapters = book.chapters.slice(index + 1, index + 3).map((c, i) => ({
      number: index + 2 + i, title: cleanChapterTitle(c.title), outline: c.outline || ''
    }));
    const peopleById = new Map((book.characters || []).map((c) => [c.id, c.name]));
    const packText = buildChapterWritingPackText({
      book, chapter, chapterNumber: index + 1,
      volumeTitle: vol?.title || '', volumeOutline: vol?.outline || '',
      bookOutline: (book.lore || []).find((l) => l.guideOutline && !l.guideScope)?.note || '',
      previousChapter: prev ? { title: cleanChapterTitle(prev.title), ending: stripHtmlToPlain(prev.html).slice(-3200) } : null,
      recentChapters, upcomingChapters,
      relations: (book.relations || []).map((r) => ({ from: peopleById.get(r.from) || r.from, to: peopleById.get(r.to) || r.to, type: r.type, note: r.note || '' })),
      chapterEvents: (book.events || []).filter((ev) => ev.chapter === chapter.id),
      foreshadows: (book.foreshadows || []).filter((f) => f.plant === chapter.id || f.payoff === chapter.id),
      activeRules: activeWritingRules(book, ws.global),
      globalSettings: ws.global,
      currentProse: stripHtmlToPlain(chapter.html),
      userPrompt: args.extraIdea || ''
    });
    return {
      book: book.title, chapterId: chapter.id, chapterNumber: index + 1,
      chapterTitle: cleanChapterTitle(chapter.title), currentWords: countChineseWords(chapter.html),
      writingPack: packText
    };
  }
  if (name === 'save_chapter_prose') {
    const proseRaw = String(args.prose || '').trim();
    if (!proseRaw) throw new Error('prose 不能为空。');
    const mode = args.mode === 'append' ? 'append' : 'replace';
    const { output, revision } = await mutateWorkspaceDisk((liveWs) => {
      const targetBook = resolveTargetBook(liveWs, args.book);
      if (!targetBook) throw new Error('未找到作品。');
      const { chapter, index } = resolveTargetChapter(targetBook, args);
      if (!chapter) throw new Error('未找到目标章节。');
      const cleanedText = stripLeadingHeadingText(proseRaw, chapter.title);
      const nextHtmlChunk = plainToParagraphHtml(cleanedText);
      const beforeWords = countChineseWords(chapter.html);
      chapter.html = mode === 'append' && chapter.html?.trim() ? chapter.html + nextHtmlChunk : nextHtmlChunk;
      const afterWords = countChineseWords(chapter.html);
      if (afterWords > 0 && ['灵感', '大纲', '细纲'].includes(chapter.stage)) chapter.stage = '草稿';
      const today = dayKey();
      targetBook.journal ||= {};
      targetBook.journal[today] = Math.max(0, (targetBook.journal[today] || 0) + (afterWords - beforeWords));
      return {
        saved: true, book: targetBook.title, chapterNumber: index + 1,
        chapterTitle: cleanChapterTitle(chapter.title), mode, words: afterWords
      };
    });
    return { ...output, revision };
  }
  if (name === 'save_chapter_outline') {
    const { output, revision } = await mutateWorkspaceDisk((liveWs) => {
      const targetBook = resolveTargetBook(liveWs, args.book);
      if (!targetBook) throw new Error('未找到作品。');
      const changes = [];
      if (Number.isInteger(args.volumeNumber) && args.volumeNumber >= 1) {
        const vol = targetBook.volumes[args.volumeNumber - 1];
        if (vol) {
          if (args.volumeTitle) vol.title = String(args.volumeTitle).trim();
          if (typeof args.volumeOutline === 'string') vol.outline = args.volumeOutline.trim();
          changes.push(`已更新第${args.volumeNumber}卷卷纲`);
        }
      }
      if (Number.isInteger(args.chapterNumber) && args.chapterNumber >= 1) {
        const ch = targetBook.chapters[args.chapterNumber - 1];
        if (ch) {
          if (args.chapterTitle) ch.title = cleanChapterTitle(args.chapterTitle);
          if (typeof args.chapterOutline === 'string') ch.outline = args.chapterOutline.trim();
          changes.push(`已更新第${args.chapterNumber}章细纲`);
        }
      }
      if (!changes.length) throw new Error('请指定有效的 volumeNumber 或 chapterNumber。');
      return { saved: true, changes };
    });
    return { ...output, revision };
  }
  if (name === 'upsert_world_entity') {
    const entityKind = args.kind;
    const entityName = String(args.name || '').trim();
    if (!entityName) throw new Error('name 不能为空。');
    const { output, revision } = await mutateWorkspaceDisk((liveWs) => {
      const targetBook = resolveTargetBook(liveWs, args.book);
      if (!targetBook) throw new Error('未找到作品。');
      if (entityKind === 'subplots') {
        targetBook.lore ||= [];
        const existing = targetBook.lore.find((l) => loreSettingSection(l) === 'subplots' && l.name === entityName);
        if (existing) { existing.note = String(args.note || existing.note || ''); return { action: 'updated', kind: 'subplots', name: entityName }; }
        targetBook.lore.push({ id: crypto.randomUUID(), name: entityName, category: '世界规则', section: 'subplots', note: String(args.note || '') });
        return { action: 'created', kind: 'subplots', name: entityName };
      }
      const list = (targetBook[entityKind] ||= []);
      const titleField = ['foreshadows', 'events'].includes(entityKind) ? 'title' : 'name';
      const existing = list.find((item) => item[titleField] === entityName);
      if (existing) {
        if (args.role && entityKind === 'characters') existing.role = String(args.role);
        if (args.note) existing.note = String(args.note);
        return { action: 'updated', kind: entityKind, name: entityName };
      }
      const created = entityKind === 'characters'
        ? { id: crypto.randomUUID(), name: entityName, gender: '', role: String(args.role || ''), faction: '', level: '', aliases: '', color: 'mint', banned: '', note: String(args.note || '') }
        : entityKind === 'places'
          ? { id: crypto.randomUUID(), name: entityName, kind: '地标', parent: '', x: 45, y: 45, note: String(args.note || '') }
          : entityKind === 'factions'
            ? { id: crypto.randomUUID(), name: entityName, kind: '其他', region: '', color: 'mint', rival: '', x: 45, y: 45, note: String(args.note || '') }
            : entityKind === 'items'
              ? { id: crypto.randomUUID(), name: entityName, kind: '其他', holder: '', chapter: '', note: String(args.note || '') }
              : entityKind === 'foreshadows'
                ? { id: crypto.randomUUID(), title: entityName, plant: '', payoff: '', state: '未收', note: String(args.note || '') }
                : { id: crypto.randomUUID(), title: entityName, date: '', place: '', placeId: '', chapter: '', subplot: '', progress: '待发生', note: String(args.note || '') };
      list.push(created);
      return { action: 'created', kind: entityKind, name: entityName };
    });
    return { ...output, revision };
  }
  if (name === 'add_story_constraint') {
    const detail = String(args.detail || '').trim();
    if (!detail) throw new Error('detail 不能为空。');
    const { output, revision } = await mutateWorkspaceDisk((liveWs) => {
      const targetBook = resolveTargetBook(liveWs, args.book);
      if (!targetBook) throw new Error('未找到作品。');
      if (!Array.isArray(targetBook.writingRules) || !targetBook.writingRules.length) {
        targetBook.writingRules = bookWritingRules(targetBook, liveWs.global).map((r) => ({ ...r }));
      }
      const norm = (s) => String(s || '').trim().replace(/\s+/g, '');
      const existing = targetBook.writingRules.find((r) => r.category === '本书限制' && norm(r.detail) === norm(detail));
      if (existing) {
        existing.enabled = true;
        return { saved: true, duplicate: true, title: existing.title, detail: existing.detail };
      }
      const rule = {
        id: 'rule-' + crypto.randomUUID(),
        category: '本书限制',
        title: String(args.title || '').trim() || summarizeConstraintTitle(detail),
        detail,
        source: String(args.source || 'MCP 记录').trim().slice(0, 30),
        enabled: true,
        builtin: false
      };
      targetBook.writingRules.unshift(rule);
      return { saved: true, duplicate: false, title: rule.title, detail: rule.detail };
    });
    return { ...output, revision };
  }
  throw new Error(`未知 MCP 工具：${name}`);
}

async function handleMcp(request, response) {
  if (request.method === 'GET') {
    const enabled = await isMcpEnabled();
    return send(response, 200, {
      name: 'shanhai-scroll',
      protocol: 'MCP Streamable HTTP (JSON-RPC 2.0)',
      enabled,
      endpoint: `${serverOrigin(request)}/mcp`,
      tools: mcpTools.map((t) => t.name)
    });
  }
  if (request.method !== 'POST') return send(response, 405, { error: 'MCP 仅支持 POST/GET。' });
  const enabled = await isMcpEnabled();
  let rpc;
  try {
    const parsed = await readBodyJSON(request, 2_000_000);
    if (parsed.tooLarge) return send(response, 413, { jsonrpc: '2.0', id: null, error: { code: -32600, message: '请求体过大。' } });
    rpc = parsed.data;
  } catch {
    return send(response, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: '无效的 JSON-RPC 请求。' } });
  }
  const id = rpc?.id ?? null;
  if (!enabled) {
    return send(response, 200, { jsonrpc: '2.0', id, error: { code: -32000, message: '山海诡卷内置 MCP 服务当前已关闭，请在全局设置 → MCP 智能体中开启。' } });
  }
  const method = rpc?.method || '';
  if (method === 'notifications/initialized' || (method.startsWith('notifications/') && id === null)) {
    response.writeHead(202);
    return response.end();
  }
  if (method === 'initialize') {
    const clientName = rpc?.params?.clientInfo?.name || request.headers['user-agent']?.slice(0, 40) || 'MCP 客户端';
    mcpStats.lastClient = clientName;
    mcpStats.lastCallAt = new Date().toISOString();
    return send(response, 200, {
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'shanhai-scroll', version: '1.0.0' }
      }
    });
  }
  if (method === 'ping') return send(response, 200, { jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') {
    return send(response, 200, { jsonrpc: '2.0', id, result: { tools: mcpTools } });
  }
  if (method === 'tools/call') {
    const toolName = rpc?.params?.name;
    const toolArgs = rpc?.params?.arguments || {};
    mcpStats.callsCount += 1;
    mcpStats.lastTool = toolName || '';
    mcpStats.lastCallAt = new Date().toISOString();
    mcpStats.recentCalls.unshift({ tool: toolName, client: mcpStats.lastClient || 'MCP 客户端', at: mcpStats.lastCallAt });
    mcpStats.recentCalls = mcpStats.recentCalls.slice(0, 8);
    try {
      const output = await executeMcpTool(toolName, toolArgs);
      return send(response, 200, {
        jsonrpc: '2.0', id,
        result: { content: [{ type: 'text', text: typeof output === 'string' ? output : JSON.stringify(output, null, 2) }] }
      });
    } catch (error) {
      return send(response, 200, {
        jsonrpc: '2.0', id,
        result: { isError: true, content: [{ type: 'text', text: error.message || '工具执行失败。' }] }
      });
    }
  }
  return send(response, 200, { jsonrpc: '2.0', id, error: { code: -32601, message: `不支持的 MCP 方法：${method}` } });
}

async function commandPath(cmd) {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  try {
    const { stdout } = await execFileAsync(finder, [cmd], { timeout: 1400, windowsHide: true });
    return stdout.trim().split(/\r?\n/)[0] || '';
  } catch { return ''; }
}
async function commandExists(cmd) {
  return Boolean(await commandPath(cmd));
}
async function detectLocalService(url, parseModels) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(900) });
    if (!res.ok) return { running: false, models: [] };
    const data = await res.json();
    return { running: true, models: parseModels(data).slice(0, 20) };
  } catch { return { running: false, models: [] }; }
}

const HOME_DIR = homedir();
const WIN_APPDATA = process.env.APPDATA || join(HOME_DIR, 'AppData', 'Roaming');
const WIN_LOCALAPPDATA = process.env.LOCALAPPDATA || join(HOME_DIR, 'AppData', 'Local');

function shortenHomePath(p) {
  if (!p) return '';
  return p.startsWith(HOME_DIR) ? '~' + p.slice(HOME_DIR.length).replace(/\\/g, '/') : p;
}
function firstExistingPath(candidates) {
  return candidates.find((p) => p && existsSync(p)) || '';
}
function getAgentRegistry() {
  const isWin = process.platform === 'win32';
  const isMac = process.platform === 'darwin';
  const claudeDesktopDir = isWin
    ? join(WIN_APPDATA, 'Claude')
    : isMac ? join(HOME_DIR, 'Library', 'Application Support', 'Claude')
    : join(HOME_DIR, '.config', 'Claude');
  return [
    {
      id: 'antigravity',
      name: 'Antigravity',
      cliNames: ['antigravity', 'agy'],
      detectPaths: [
        join(HOME_DIR, '.gemini', 'antigravity'),
        ...(isWin ? [join(WIN_LOCALAPPDATA, 'Programs', 'Antigravity'), join(WIN_APPDATA, 'Antigravity')] : []),
        ...(isMac ? ['/Applications/Antigravity.app'] : [])
      ],
      configFormat: 'json',
      configPath: join(HOME_DIR, '.gemini', 'antigravity', 'mcp_config.json'),
      makeEntry: (url) => ({ serverUrl: url }),
      downloadUrl: 'https://antigravity.google/',
      quotaUrl: '',
      quotaNote: '订阅额度与登录态由 Antigravity 客户端托管（请在客户端内查看）',
      restartHint: '已自动写入 Antigravity 的 mcp_config.json，刷新 MCP 或重启 Antigravity 后即可直接读写小说库。'
    },
    {
      id: 'cursor',
      name: 'Cursor',
      cliNames: ['cursor'],
      detectPaths: [
        join(HOME_DIR, '.cursor'),
        ...(isWin ? [join(WIN_LOCALAPPDATA, 'Programs', 'cursor'), join(WIN_APPDATA, 'Cursor')] : []),
        ...(isMac ? ['/Applications/Cursor.app'] : [])
      ],
      configFormat: 'json',
      configPath: join(HOME_DIR, '.cursor', 'mcp.json'),
      makeEntry: (url) => ({ url }),
      wingetId: 'Anysphere.Cursor',
      downloadUrl: 'https://cursor.com/downloads',
      quotaUrl: 'https://www.cursor.com/settings',
      quotaNote: '订阅额度请在 Cursor 账号设置页查看',
      restartHint: '已自动写入 Cursor 的 ~/.cursor/mcp.json，回到 Cursor 的 MCP 设置中点击刷新即可启用。'
    },
    {
      id: 'codex',
      name: 'Codex',
      cliNames: ['codex'],
      detectPaths: [join(HOME_DIR, '.codex')],
      configFormat: 'toml',
      configPath: join(HOME_DIR, '.codex', 'config.toml'),
      npmPackage: '@openai/codex',
      downloadUrl: 'https://developers.openai.com/codex/cli',
      quotaUrl: 'https://chatgpt.com/codex/settings/usage',
      quotaNote: 'ChatGPT Plus/Pro 会员额度请在 Codex 用量页查看',
      restartHint: '已自动写入 Codex 的 ~/.codex/config.toml，重启 Codex 会话即可直接调用山海诡卷。'
    },
    {
      id: 'claude',
      name: 'Claude Code / Desktop',
      cliNames: ['claude'],
      detectPaths: [join(HOME_DIR, '.claude'), join(HOME_DIR, '.claude.json'), claudeDesktopDir],
      configFormat: 'json',
      configPath: join(HOME_DIR, '.claude.json'),
      extraDesktopConfig: existsSync(claudeDesktopDir) ? join(claudeDesktopDir, 'claude_desktop_config.json') : '',
      makeEntry: (url) => ({ type: 'http', url }),
      npmPackage: '@anthropic-ai/claude-code',
      downloadUrl: 'https://claude.ai/download',
      quotaUrl: 'https://claude.ai/settings/usage',
      quotaNote: 'Claude Pro/Max 会员额度请在官方用量页查看',
      restartHint: '已自动写入 Claude MCP 配置，重新打开 Claude Code 或 Claude Desktop 即可生效。'
    },
    {
      id: 'workbuddy',
      name: 'WorkBuddy',
      cliNames: ['workbuddy'],
      detectPaths: [
        join(HOME_DIR, '.workbuddy'),
        ...(isWin ? [join(WIN_APPDATA, 'WorkBuddy'), join(WIN_LOCALAPPDATA, 'Programs', 'WorkBuddy')] : [])
      ],
      configFormat: 'json',
      configPath: join(HOME_DIR, '.workbuddy', 'mcp.json'),
      makeEntry: (url) => ({ type: 'http', url }),
      downloadUrl: 'https://workbuddy.qq.com/',
      quotaUrl: '',
      quotaNote: '账号与额度由 WorkBuddy 客户端托管',
      restartHint: '已自动写入 WorkBuddy MCP 配置文件（~/.workbuddy/mcp.json），在 WorkBuddy 中刷新 MCP 列表即可使用。'
    },
    {
      id: 'windsurf',
      name: 'Windsurf',
      cliNames: ['windsurf'],
      detectPaths: [
        join(HOME_DIR, '.codeium', 'windsurf'),
        ...(isWin ? [join(WIN_LOCALAPPDATA, 'Programs', 'Windsurf'), join(WIN_APPDATA, 'Windsurf')] : []),
        ...(isMac ? ['/Applications/Windsurf.app'] : [])
      ],
      configFormat: 'json',
      configPath: join(HOME_DIR, '.codeium', 'windsurf', 'mcp_config.json'),
      makeEntry: (url) => ({ serverUrl: url }),
      wingetId: 'Codeium.Windsurf',
      downloadUrl: 'https://windsurf.com/download',
      quotaUrl: 'https://windsurf.com/subscription/usage',
      quotaNote: '订阅额度请在 Windsurf 官方用量页查看',
      restartHint: '已自动写入 Windsurf 的 mcp_config.json，刷新 Windsurf MCP 面板即可启用。'
    }
  ];
}

function readCodexMcpUrl(content) {
  const text = String(content || '');
  const sectionRe = /^\[mcp_servers\.(?:shanhai_scroll|"shanhai-scroll"|'shanhai-scroll')\]\s*$/m;
  const match = sectionRe.exec(text);
  if (!match) return '';
  const rest = text.slice(match.index + match[0].length);
  const nextHeader = rest.search(/^\[/m);
  const body = nextHeader >= 0 ? rest.slice(0, nextHeader) : rest;
  const urlMatch = body.match(/^\s*url\s*=\s*["']([^"']+)["']/m);
  return urlMatch ? urlMatch[1].trim() : '';
}
function removeCodexMcpToml(content) {
  const lines = String(content || '').split(/\r?\n/);
  const out = [];
  let skipping = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[/.test(trimmed)) {
      skipping = /^\[mcp_servers\.(?:shanhai_scroll|"shanhai-scroll"|'shanhai-scroll')\]$/.test(trimmed);
      if (skipping) continue;
    }
    if (!skipping) out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + (out.some((l) => l.trim()) ? '\n' : '');
}
function upsertCodexMcpToml(content, mcpUrl) {
  const cleaned = removeCodexMcpToml(content).trimEnd();
  const block = `[mcp_servers.shanhai_scroll]\nurl = "${mcpUrl}"\n`;
  return cleaned ? `${cleaned}\n\n${block}` : block;
}
async function readConfiguredUrl(agent) {
  if (!agent.configPath || !existsSync(agent.configPath)) return '';
  try {
    const raw = await readFile(agent.configPath, 'utf8');
    if (agent.configFormat === 'toml') return readCodexMcpUrl(raw);
    const parsed = JSON.parse(raw);
    const srv = parsed?.mcpServers?.['shanhai-scroll'] || parsed?.mcpServers?.shanhai_scroll;
    return typeof srv?.serverUrl === 'string' ? srv.serverUrl.trim()
      : typeof srv?.url === 'string' ? srv.url.trim() : '';
  } catch { return ''; }
}
async function backupOnce(filePath) {
  if (!existsSync(filePath)) return;
  const bak = `${filePath}.shanhai.bak`;
  if (!existsSync(bak)) {
    try { await copyFile(filePath, bak); } catch { /* ignore */ }
  }
}
async function writeFileAtomic(filePath, content) {
  await mkdir(dirname(filePath), { recursive: true });
  const temp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, content, 'utf8');
  await rename(temp, filePath);
}
async function connectAgentConfig(agent, mcpUrl) {
  await backupOnce(agent.configPath);
  if (agent.configFormat === 'toml') {
    const existing = existsSync(agent.configPath) ? await readFile(agent.configPath, 'utf8') : '';
    const updated = upsertCodexMcpToml(existing, mcpUrl);
    await writeFileAtomic(agent.configPath, updated);
    return;
  }
  const writeJsonTarget = async (targetPath) => {
    await backupOnce(targetPath);
    let data = {};
    if (existsSync(targetPath)) {
      const raw = (await readFile(targetPath, 'utf8')).trim();
      if (raw) data = JSON.parse(raw);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
    if (!data.mcpServers || typeof data.mcpServers !== 'object' || Array.isArray(data.mcpServers)) {
      data.mcpServers = {};
    }
    data.mcpServers['shanhai-scroll'] = agent.makeEntry(mcpUrl);
    await writeFileAtomic(targetPath, JSON.stringify(data, null, 2) + '\n');
  };
  await writeJsonTarget(agent.configPath);
  if (agent.extraDesktopConfig) {
    try { await writeJsonTarget(agent.extraDesktopConfig); } catch { /* best effort */ }
  }
}
async function disconnectAgentConfig(agent) {
  if (agent.configFormat === 'toml') {
    if (!existsSync(agent.configPath)) return;
    const existing = await readFile(agent.configPath, 'utf8');
    const updated = removeCodexMcpToml(existing);
    await writeFileAtomic(agent.configPath, updated);
    return;
  }
  const removeJsonTarget = async (targetPath) => {
    if (!existsSync(targetPath)) return;
    const raw = (await readFile(targetPath, 'utf8')).trim();
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data?.mcpServers && typeof data.mcpServers === 'object') {
      delete data.mcpServers['shanhai-scroll'];
      delete data.mcpServers.shanhai_scroll;
      await writeFileAtomic(targetPath, JSON.stringify(data, null, 2) + '\n');
    }
  };
  await removeJsonTarget(agent.configPath);
  if (agent.extraDesktopConfig) {
    try { await removeJsonTarget(agent.extraDesktopConfig); } catch { /* best effort */ }
  }
}
async function readCliAccountStatus(agent, cliPath) {
  const base = {
    status: 'managed',
    label: '由客户端管理登录',
    plan: '',
    quotaNote: agent.quotaNote || '',
    quotaUrl: agent.quotaUrl || ''
  };
  if (!cliPath) {
    if (agent.npmPackage) {
      base.label = '已检测到配置目录（安装 CLI 可同步登录状态）';
    }
    return base;
  }
  if (agent.id === 'claude') {
    try {
      const { stdout } = await execFileAsync(cliPath, ['auth', 'status'], { timeout: 2500, windowsHide: true });
      const text = String(stdout || '').trim();
      try {
        const parsed = JSON.parse(text);
        if (parsed.loggedIn) {
          const email = typeof parsed.email === 'string' ? parsed.email : '';
          const plan = typeof parsed.subscriptionType === 'string' ? parsed.subscriptionType : (typeof parsed.authMethod === 'string' ? parsed.authMethod : '');
          return { ...base, status: 'logged_in', label: email ? `已登录：${email}` : '已登录 Claude 账号', plan };
        }
        return { ...base, status: 'logged_out', label: '未登录（请在终端运行 claude login）' };
      } catch {
        const firstLine = text.split(/\r?\n/).find((l) => l.trim() && !/token|key|secret|bearer/i.test(l)) || '';
        if (/logged\s*in|authenticated/i.test(firstLine)) return { ...base, status: 'logged_in', label: firstLine.slice(0, 80) };
        if (/not\s*logged/i.test(firstLine)) return { ...base, status: 'logged_out', label: '未登录 Claude 账号' };
      }
    } catch { /* fallback */ }
  }
  if (agent.id === 'codex') {
    try {
      const { stdout } = await execFileAsync(cliPath, ['login', 'status'], { timeout: 2500, windowsHide: true });
      const line = String(stdout || '').split(/\r?\n/).find((l) => l.trim() && !/token|key|secret|bearer/i.test(l))?.trim() || '';
      if (/logged\s*in/i.test(line)) {
        const plan = /chatgpt/i.test(line) ? 'ChatGPT 会员' : /api/i.test(line) ? 'API Key' : '';
        return { ...base, status: 'logged_in', label: `已登录（${line.slice(0, 60)}）`, plan };
      }
      if (/not\s*logged/i.test(line)) return { ...base, status: 'logged_out', label: '未登录（请在终端运行 codex login）' };
    } catch { /* fallback */ }
  }
  return base;
}
async function inspectSingleAgent(agent, mcpUrl, installer) {
  let cliPath = '';
  let cliCommand = '';
  for (const name of agent.cliNames) {
    const found = await commandPath(name);
    if (found) { cliPath = found; cliCommand = name; break; }
  }
  const detectedDir = firstExistingPath(agent.detectPaths);
  const configExists = Boolean(agent.configPath && existsSync(agent.configPath));
  const installed = Boolean(cliPath || detectedDir || configExists);
  const configuredUrl = await readConfiguredUrl(agent);
  const connected = Boolean(configuredUrl && configuredUrl === mcpUrl);
  const urlMismatch = Boolean(configuredUrl && configuredUrl !== mcpUrl);
  const account = installed ? await readCliAccountStatus(agent, cliPath) : {
    status: 'not_installed',
    label: '尚未安装',
    plan: '',
    quotaNote: agent.quotaNote || '',
    quotaUrl: agent.quotaUrl || ''
  };
  const canAutoInstall = Boolean((agent.npmPackage && installer.npm) || (agent.wingetId && installer.winget));
  const installMethod = agent.npmPackage && installer.npm ? 'npm'
    : agent.wingetId && installer.winget ? 'winget' : 'download';
  const installLabel = installMethod === 'npm' ? '一键下载并连接'
    : installMethod === 'winget' ? '一键下载安装' : '前往官网下载';
  return {
    id: agent.id,
    name: agent.name,
    installed,
    cliInstalled: Boolean(cliPath),
    cliCommand,
    detectedDir: shortenHomePath(detectedDir),
    configPath: shortenHomePath(agent.configPath),
    configExists,
    configuredUrl,
    connected,
    urlMismatch,
    canAutoConnect: true,
    canAutoInstall,
    canInstallCli: Boolean(agent.npmPackage && installer.npm && !cliPath),
    installMethod,
    installLabel,
    downloadUrl: agent.downloadUrl || '',
    account
  };
}
async function inspectAllAgents(mcpUrl) {
  const [npm, winget] = await Promise.all([
    commandExists('npm'),
    process.platform === 'win32' ? commandExists('winget') : Promise.resolve(false)
  ]);
  const installer = { npm, winget };
  const registry = getAgentRegistry();
  const entries = await Promise.all(registry.map((agent) => inspectSingleAgent(agent, mcpUrl, installer)));
  const agents = Object.fromEntries(entries.map((item) => [item.id, item]));
  return { installer, agents };
}
async function handleAgentsDetect(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台发起检测。' });
  const mcpUrl = `${serverOrigin(request)}/mcp`;
  const [mcpEnabled, ollamaCli, ollamaSvc, lmstudioSvc, inspected] = await Promise.all([
    isMcpEnabled(),
    commandExists('ollama'),
    detectLocalService('http://127.0.0.1:11434/api/tags', (d) => (d?.models || []).map((m) => m.name || m.model).filter(Boolean)),
    detectLocalService('http://127.0.0.1:1234/v1/models', (d) => (d?.data || []).map((m) => m.id).filter(Boolean)),
    inspectAllAgents(mcpUrl)
  ]);
  const { installer, agents } = inspected;
  return send(response, 200, {
    mcpUrl,
    mcpEnabled,
    mcpStats,
    installer,
    agents,
    clis: {
      agy: Boolean(agents.antigravity?.installed),
      codex: Boolean(agents.codex?.installed),
      claude: Boolean(agents.claude?.installed),
      cursor: Boolean(agents.cursor?.installed),
      workbuddy: Boolean(agents.workbuddy?.installed),
      windsurf: Boolean(agents.windsurf?.installed),
      ollama: ollamaCli
    },
    localServices: {
      ollama: { endpoint: 'http://127.0.0.1:11434/v1', installed: ollamaCli, ...ollamaSvc },
      lmstudio: { endpoint: 'http://127.0.0.1:1234/v1', ...lmstudioSvc }
    }
  });
}
async function handleMcpConnect(request, response, disconnect = false) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台操作连接。' });
  if (request.method !== 'POST') return send(response, 405, { error: '仅支持 POST。' });
  let input;
  try {
    const parsed = await readBodyJSON(request, 8192);
    input = parsed.data || {};
  } catch { return send(response, 400, { error: '请求格式无效。' }); }
  const agentId = String(input.agentId || '').trim();
  const agent = getAgentRegistry().find((a) => a.id === agentId);
  if (!agent) return send(response, 400, { error: '该客户端暂不支持自动写入配置，请展开配置手动复制。' });
  const mcpUrl = `${serverOrigin(request)}/mcp`;
  try {
    if (disconnect) {
      await disconnectAgentConfig(agent);
    } else {
      // Ensure built-in MCP server is enabled when user clicks Connect
      if (!(await isMcpEnabled())) {
        const job = preferencesWrite.then(() => writePreferences({ mcpEnabled: true }));
        preferencesWrite = job.catch(() => {});
        await job;
      }
      await connectAgentConfig(agent, mcpUrl);
    }
    const { installer, agents } = await inspectAllAgents(mcpUrl);
    return send(response, 200, {
      ok: true,
      agent: agents[agentId],
      agents,
      installer,
      mcpEnabled: await isMcpEnabled(),
      message: disconnect ? `已断开「${agent.name}」的 MCP 连接` : agent.restartHint
    });
  } catch (error) {
    return send(response, 500, { error: `写入配置文件失败：${error.message || '请检查文件权限'}` });
  }
}
async function runOfficialInstall(agentId) {
  const isWin = process.platform === 'win32';
  const runShellCmd = (args, timeoutMs) => isWin
    ? execFileAsync('cmd.exe', ['/d', '/s', '/c', ...args], { timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
    : execFileAsync(args[0], args.slice(1), { timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });

  if (agentId === 'codex') {
    await runShellCmd(['npm', 'install', '-g', '@openai/codex'], 180000);
    return { installed: true, method: 'npm', message: '已通过 npm 自动下载并安装 OpenAI Codex CLI。' };
  }
  if (agentId === 'claude') {
    await runShellCmd(['npm', 'install', '-g', '@anthropic-ai/claude-code'], 180000);
    return { installed: true, method: 'npm', message: '已通过 npm 自动下载并安装 Claude Code CLI。' };
  }
  const wingetMap = {
    cursor: { id: 'Anysphere.Cursor', name: 'Cursor', url: 'https://cursor.com/downloads' },
    windsurf: { id: 'Codeium.Windsurf', name: 'Windsurf', url: 'https://windsurf.com/download' },
    ollama: { id: 'Ollama.Ollama', name: 'Ollama', url: 'https://ollama.com/download' }
  };
  if (wingetMap[agentId]) {
    const spec = wingetMap[agentId];
    if (!isWin || !(await commandExists('winget'))) {
      return { installed: false, fallbackUrl: spec.url, message: `当前环境不支持 winget 自动安装，请前往 ${spec.name} 官网下载。` };
    }
    try {
      await execFileAsync('winget', ['install', '--id', spec.id, '-e', '--accept-source-agreements', '--accept-package-agreements', '--silent'], {
        timeout: 240000, windowsHide: true, maxBuffer: 4 * 1024 * 1024
      });
      return { installed: true, method: 'winget', message: `已通过 winget 自动下载安装 ${spec.name}。` };
    } catch {
      return { installed: false, fallbackUrl: spec.url, message: `winget 自动安装 ${spec.name} 未完成，已为你提供官网下载入口。` };
    }
  }
  const registryItem = getAgentRegistry().find((a) => a.id === agentId);
  return {
    installed: false,
    fallbackUrl: registryItem?.downloadUrl || '',
    message: `${registryItem?.name || agentId} 为桌面安装包，请前往官网下载安装后再点击「一键连接」。`
  };
}
async function handleMcpInstall(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台发起安装。' });
  if (request.method !== 'POST') return send(response, 405, { error: '仅支持 POST。' });
  let input;
  try {
    const parsed = await readBodyJSON(request, 8192);
    input = parsed.data || {};
  } catch { return send(response, 400, { error: '请求格式无效。' }); }
  const agentId = String(input.agentId || '').trim();
  const autoConnect = input.autoConnect !== false;
  const allowed = new Set(['antigravity', 'cursor', 'codex', 'claude', 'workbuddy', 'windsurf', 'ollama']);
  if (!allowed.has(agentId)) return send(response, 400, { error: '不支持自动安装此项。' });
  const mcpUrl = `${serverOrigin(request)}/mcp`;
  try {
    const result = await runOfficialInstall(agentId);
    const agentDef = getAgentRegistry().find((a) => a.id === agentId);
    if (result.installed && autoConnect && agentDef) {
      if (!(await isMcpEnabled())) {
        const job = preferencesWrite.then(() => writePreferences({ mcpEnabled: true }));
        preferencesWrite = job.catch(() => {});
        await job;
      }
      await connectAgentConfig(agentDef, mcpUrl);
      result.connected = true;
      result.message += ' 并已自动完成山海诡卷 MCP 连接！';
    }
    const { installer, agents } = await inspectAllAgents(mcpUrl);
    return send(response, 200, { ...result, agents, installer, mcpEnabled: await isMcpEnabled() });
  } catch (error) {
    const agentDef = getAgentRegistry().find((a) => a.id === agentId);
    return send(response, 200, {
      installed: false,
      fallbackUrl: agentDef?.downloadUrl || '',
      error: `自动下载失败：${String(error.stderr || error.message || '请检查网络连接或 npm 源').slice(0, 180)}`
    });
  }
}
async function handleMcpStatus(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台访问 MCP 状态。' });
  if (request.method === 'GET') {
    return send(response, 200, { enabled: await isMcpEnabled(), mcpUrl: `${serverOrigin(request)}/mcp`, stats: mcpStats });
  }
  if (request.method === 'POST') {
    try {
      const parsed = await readBodyJSON(request, 4096);
      const enabled = Boolean(parsed.data?.enabled);
      const job = preferencesWrite.then(() => writePreferences({ mcpEnabled: enabled }));
      preferencesWrite = job.catch(() => {});
      await job;
      return send(response, 200, { enabled, mcpUrl: `${serverOrigin(request)}/mcp`, stats: mcpStats });
    } catch { return send(response, 400, { error: '请求格式无效。' }); }
  }
  return send(response, 405, { error: '不支持的请求方法。' });
}
async function handleBalance(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台查询余额。' });
  if (request.method !== 'POST') return send(response, 405, { error: '仅支持 POST。' });
  let input;
  try {
    const parsed = await readBodyJSON(request, 8192);
    input = parsed.data || {};
  } catch { return send(response, 400, { error: '请求格式无效。' }); }
  const { provider, key = '' } = input;
  if (provider === 'deepseek') {
    if (!key) return send(response, 400, { error: '请先填写 DeepSeek API Key。' });
    try {
      const res = await fetch('https://api.deepseek.com/user/balance', {
        headers: { authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(8000)
      });
      if (!res.ok) return send(response, 200, { supported: true, error: `余额接口返回 ${res.status}，请检查 API Key 权限。` });
      const data = await res.json();
      return send(response, 200, {
        supported: true,
        available: Boolean(data?.is_available),
        balances: (data?.balance_infos || []).map((b) => ({
          currency: b.currency || 'CNY',
          total: b.total_balance ?? '0',
          granted: b.granted_balance ?? '0',
          toppedUp: b.topped_up_balance ?? '0'
        }))
      });
    } catch {
      return send(response, 200, { supported: true, error: '连接 DeepSeek 余额接口超时，请稍后重试。' });
    }
  }
  return send(response, 200, { supported: false, message: '该服务商未开放公开余额查询接口，系统已为你记录本地调用次数与估算用量。' });
}

const projectDir = dirname(fileURLToPath(import.meta.url));
const ollamaState = { child: null, pid: 0, owned: false, starting: null, binary: '', modelsDir: '' };

function isLocalOllamaTarget(provider, upstream = '') {
  if (provider === 'local') return true;
  return /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):11434(\/|$)/i.test(String(upstream || ''));
}

async function resolveOllamaBinary() {
  if (ollamaState.binary && existsSync(ollamaState.binary)) return ollamaState.binary;
  const fromPath = await commandPath('ollama');
  if (fromPath) { ollamaState.binary = fromPath; return fromPath; }
  if (process.platform === 'win32') {
    const candidates = [
      join(WIN_LOCALAPPDATA, 'Programs', 'Ollama', 'ollama.exe'),
      join(process.env.ProgramFiles || 'C:\\Program Files', 'Ollama', 'ollama.exe')
    ];
    const hit = candidates.find((p) => existsSync(p));
    if (hit) { ollamaState.binary = hit; return hit; }
  }
  return '';
}

function resolveOllamaModelsDir() {
  if (process.env.OLLAMA_MODELS) return process.env.OLLAMA_MODELS;
  const localModels = join(projectDir, 'OllamaModels');
  if (existsSync(localModels)) return localModels;
  return '';
}

async function checkOllamaHealth() {
  return detectLocalService('http://127.0.0.1:11434/api/tags', (d) => (d.models || []).map((m) => m.name).filter(Boolean));
}

async function unloadOtherOllamaModels(targetModel) {
  try {
    const res = await fetch('http://127.0.0.1:11434/api/ps', { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return;
    const data = await res.json();
    const loaded = (data.models || []).map((m) => m.name).filter(Boolean);
    for (const name of loaded) {
      if (targetModel && (name === targetModel || name.startsWith(targetModel + ':'))) continue;
      await fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: name, keep_alive: 0 }),
        signal: AbortSignal.timeout(4000)
      }).catch(() => {});
    }
  } catch {}
}

async function warmupOllamaModel(modelName, ctxOverride = 0) {
  if (!modelName) return true;
  try {
    await unloadOtherOllamaModels(modelName);
    const numCtx = ctxOverride ? normalizeLocalContextLength(ctxOverride) : liveLocalContextLength;
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: modelName, prompt: '', keep_alive: '30m', options: { num_ctx: numCtx } }),
      signal: AbortSignal.timeout(45_000)
    });
    return res.ok;
  } catch { return false; }
}

async function ensureOllamaRunning({ waitReady = true, model = '', contextLength = 0, restartIfContextChanged = false } = {}) {
  if (contextLength) liveLocalContextLength = normalizeLocalContextLength(contextLength);
  const targetCtx = liveLocalContextLength;
  if (restartIfContextChanged && ollamaState.owned && ollamaState.contextLength && ollamaState.contextLength !== targetCtx) {
    stopManagedOllama();
    await new Promise((r) => setTimeout(r, 350));
  }
  const probe = await checkOllamaHealth();
  if (probe.running) {
    if (model) {
      const hasModel = probe.models.some((m) => m === model || m === `${model}:latest` || m.startsWith(`${model}:`));
      if (!hasModel) {
        return { running: true, owned: ollamaState.owned, models: probe.models, contextLength: targetCtx, modelsDir: ollamaState.modelsDir || resolveOllamaModelsDir(), error: `本地 Ollama 未找到模型「${model}」，请确认已下载。` };
      }
      await warmupOllamaModel(model, targetCtx);
    }
    return { running: true, owned: ollamaState.owned, models: probe.models, activeModel: model || '', contextLength: targetCtx, modelsDir: ollamaState.modelsDir || resolveOllamaModelsDir() };
  }
  if (!ollamaState.starting) {
    const task = (async () => {
      const bin = await resolveOllamaBinary();
      if (!bin) return { running: false, owned: false, models: [], error: '未在本机检测到 Ollama 可执行程序。' };
      const modelsDir = resolveOllamaModelsDir();
      const env = {
        ...process.env,
        ...(modelsDir ? { OLLAMA_MODELS: modelsDir } : {}),
        OLLAMA_CONTEXT_LENGTH: String(targetCtx),
        OLLAMA_FLASH_ATTENTION: process.env.OLLAMA_FLASH_ATTENTION || '1',
        OLLAMA_KV_CACHE_TYPE: process.env.OLLAMA_KV_CACHE_TYPE || 'q8_0'
      };
      let child;
      try {
        child = spawn(bin, ['serve'], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (err) {
        return { running: false, owned: false, models: [], error: `启动本地 Ollama 失败：${err.message || err}` };
      }
      ollamaState.child = child;
      ollamaState.pid = child.pid || 0;
      ollamaState.owned = true;
      ollamaState.modelsDir = modelsDir;
      ollamaState.contextLength = targetCtx;
      child.stdout?.resume();
      child.stderr?.resume();
      child.once('exit', () => {
        if (ollamaState.child === child) {
          ollamaState.child = null;
          ollamaState.pid = 0;
          ollamaState.owned = false;
        }
      });
      if (!waitReady) return { running: false, starting: true, owned: true, models: [], modelsDir };
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        if (ollamaState.child !== child) break;
        const status = await checkOllamaHealth();
        if (status.running) {
          return { running: true, owned: true, models: status.models, modelsDir };
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      const last = await checkOllamaHealth();
      return {
        running: last.running,
        owned: ollamaState.owned,
        models: last.models,
        modelsDir,
        ...(last.running ? {} : { error: '本地 Ollama 正在启动中，请稍候片刻重试。' })
      };
    })();
    ollamaState.starting = task;
    try {
      const booted = await task;
      if (booted.running && model) {
        const hasModel = booted.models.some((m) => m === model || m === `${model}:latest` || m.startsWith(`${model}:`));
        if (!hasModel) return { ...booted, error: `本地 Ollama 未找到模型「${model}」，请确认已下载。` };
        await warmupOllamaModel(model);
        return { ...booted, activeModel: model };
      }
      return booted;
    } finally {
      if (ollamaState.starting === task) ollamaState.starting = null;
    }
  }
  const waited = await ollamaState.starting;
  if (waited?.running && model) {
    await warmupOllamaModel(model);
    return { ...waited, activeModel: model };
  }
  return waited;
}

function stopManagedOllama() {
  const pid = ollamaState.pid;
  const owned = ollamaState.owned;
  ollamaState.child = null;
  ollamaState.pid = 0;
  ollamaState.owned = false;
  if (!owned || !pid) return;
  try {
    if (process.platform === 'win32') {
      // Kill full process tree (ollama serve + GPU runner) so VRAM is freed immediately
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGTERM');
    }
  } catch {}
}

async function readStartupModelSelection() {
  try {
    const raw = JSON.parse(await readFile(workspaceFile, 'utf8'));
    const ws = raw.workspace || raw.state || raw.data || raw;
    const prefs = await readPreferences().catch(() => ({}));
    const profiles = ws?.global?.modelProfiles || [];
    const chosenId = ws?.global?.preferredModelId || prefs?.preferredModelId || ws?.global?.activeModelId || '';
    if (!chosenId || chosenId === 'offline') return { mode: 'offline', profile: null };
    if (chosenId === 'mcp') return { mode: 'mcp', profile: null };
    const profile = profiles.find((p) => p.id === chosenId) || null;
    return { mode: profile ? 'model' : 'offline', profile };
  } catch { return { mode: 'offline', profile: null }; }
}

async function handleOllama(request, response, mode) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台访问本地模型状态。' });
  if (mode === 'stop') {
    const wasOwned = ollamaState.owned;
    stopManagedOllama();
    return send(response, 200, { running: false, stopped: wasOwned });
  }
  if (mode === 'ensure') {
    let model = '', contextLength = 0, restartIfContextChanged = false;
    try {
      const parsed = await readBodyJSON(request, 4096);
      model = String(parsed.data?.model || '').trim();
      contextLength = Number(parsed.data?.contextLength || 0);
      restartIfContextChanged = Boolean(parsed.data?.restartIfContextChanged);
    } catch {}
    const result = await ensureOllamaRunning({ waitReady: true, model, contextLength, restartIfContextChanged });
    return send(response, 200, result);
  }
  const status = await checkOllamaHealth();
  return send(response, 200, { ...status, owned: ollamaState.owned, contextLength: liveLocalContextLength, modelsDir: ollamaState.modelsDir || resolveOllamaModelsDir() });
}

let edgeTtsReadyCache = null;
let activeTtsChild = null;
function stopActiveTtsPlayback() {
  if (!activeTtsChild) return;
  const child = activeTtsChild;
  activeTtsChild = null;
  try {
    if (process.platform === 'win32' && child.pid) {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {}
}

async function checkEdgeTtsReady() {
  if (edgeTtsReadyCache !== null) return edgeTtsReadyCache;
  try {
    await execFileAsync('python', ['-c', 'import edge_tts'], { timeout: 5000, windowsHide: true });
    edgeTtsReadyCache = true;
    return true;
  } catch {
    edgeTtsReadyCache = false;
    return false;
  }
}

function playMp3OnWindowsHost(mp3Buffer, volume = 0.92) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') return reject(new Error('仅支持 Windows 本机直出播放'));
    stopActiveTtsPlayback();
    const pyScript = [
      'import sys, os, ctypes, tempfile',
      'vol = max(50, min(1000, int(float(sys.argv[1]) * 1000)))',
      'data = sys.stdin.buffer.read()',
      'fd, path = tempfile.mkstemp(prefix="shanhai_tts_", suffix=".mp3")',
      'try:',
      '    with os.fdopen(fd, "wb") as f: f.write(data)',
      '    winmm = ctypes.windll.winmm',
      '    buf = ctypes.create_unicode_buffer(256)',
      '    alias = f"sh{os.getpid()}"',
      '    err = winmm.mciSendStringW(f\'open "{path}" type mpegvideo alias {alias}\', buf, 255, 0)',
      '    if err != 0: raise RuntimeError(f"MCI_OPEN_{err}")',
      '    winmm.mciSendStringW(f"setaudio {alias} volume to {vol}", buf, 255, 0)',
      '    winmm.mciSendStringW(f"status {alias} length", buf, 255, 0)',
      '    dur = buf.value',
      '    err2 = winmm.mciSendStringW(f"play {alias} wait", buf, 255, 0)',
      '    winmm.mciSendStringW(f"close {alias}", buf, 255, 0)',
      '    if err2 != 0: raise RuntimeError(f"MCI_PLAY_{err2}")',
      '    print(dur or "0")',
      'finally:',
      '    try: os.remove(path)',
      '    except: pass'
    ].join('\n');
    const child = spawn('python', ['-u', '-c', pyScript, String(volume)], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    activeTtsChild = child;
    let out = '', errText = '';
    const timer = setTimeout(() => {
      stopActiveTtsPlayback();
      reject(new Error('本机语音播放超时'));
    }, 35000);
    child.stdout.on('data', (b) => { out += b.toString('utf8'); });
    child.stderr.on('data', (b) => { errText += b.toString('utf8'); });
    child.on('error', (err) => {
      clearTimeout(timer);
      if (activeTtsChild === child) activeTtsChild = null;
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (activeTtsChild === child) activeTtsChild = null;
      if (code === 0) resolve(Number(out.trim()) || 0);
      else reject(new Error((errText || '本机播放中断').trim().slice(0, 180)));
    });
    child.stdin.end(mp3Buffer);
  });
}

function synthesizeEdgeTts(text, voice, rateStr) {
  return new Promise((resolve, reject) => {
    const pyScript = [
      'import sys, json, asyncio, edge_tts',
      'data = json.loads(sys.stdin.read())',
      'async def run():',
      '    comm = edge_tts.Communicate(data["text"], data["voice"], rate=data["rate"])',
      '    out = sys.stdout.buffer',
      '    async for chunk in comm.stream():',
      '        if chunk.get("type") == "audio":',
      '            out.write(chunk["data"])',
      '    out.flush()',
      'asyncio.run(run())'
    ].join('\n');
    const child = spawn('python', ['-u', '-c', pyScript], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let errText = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch {}
      reject(new Error('语音合成超时，请检查网络连接。'));
    }, 18000);
    child.stdout.on('data', (buf) => chunks.push(buf));
    child.stderr.on('data', (buf) => { errText += buf.toString('utf8'); });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error('无法启动 Python Edge-TTS：' + (err?.message || '请确认已安装 Python')));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const audio = Buffer.concat(chunks);
      if (code === 0 && audio.length > 100) resolve(audio);
      else reject(new Error((errText || '语音合成失败').trim().slice(0, 220)));
    });
    child.stdin.end(JSON.stringify({ text, voice, rate: rateStr }));
  });
}

async function handleTtsStatus(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台访问语音状态。' });
  const edgeReady = await checkEdgeTtsReady();
  return send(response, 200, { edgeReady });
}

async function handleTtsStop(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台控制语音播放。' });
  stopActiveTtsPlayback();
  return send(response, 200, { stopped: true });
}

async function handleTts(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从工作台调用语音合成。' });
  let body;
  try {
    const parsed = await readBodyJSON(request, 16384);
    body = parsed.data || {};
  } catch {
    return send(response, 400, { error: '语音请求格式无效。' });
  }
  const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 320);
  if (!text) return send(response, 400, { error: '待朗读文本为空。' });
  const provider = String(body.provider || 'edge');
  const rateNum = Math.min(1.4, Math.max(0.7, Number(body.rate) || 1));
  const playLocally = Boolean(body.playLocally) && process.platform === 'win32';
  const volume = Math.min(1, Math.max(0.05, Number(body.volume) || 0.92));

  let audioBuffer = null;
  let contentType = 'audio/mpeg';

  if (provider === 'custom') {
    const endpoint = customModelURL(String(body.customEndpoint || '').trim(), '/audio/speech');
    if (!endpoint) return send(response, 400, { error: '请填写有效的自定义语音接口地址（本地 http 或 https）。' });
    try {
      const headers = { 'content-type': 'application/json' };
      const apiKey = String(body.customKey || '').trim();
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: String(body.customModel || 'tts-1').trim(),
          voice: String(body.customVoice || 'alloy').trim(),
          input: text,
          speed: rateNum,
          response_format: 'mp3'
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) return send(response, 502, { error: `自定义语音服务返回 HTTP ${res.status}` });
      audioBuffer = Buffer.from(await res.arrayBuffer());
      contentType = res.headers.get('content-type') || 'audio/mpeg';
    } catch (err) {
      return send(response, 502, { error: `连接自定义语音服务失败：${err?.message || '请检查地址'}` });
    }
  } else {
    const rawVoice = String(body.voice || 'zh-CN-XiaoyiNeural').trim();
    const voice = /^[a-zA-Z]{2,3}-[a-zA-Z0-9-]{2,40}$/.test(rawVoice) ? rawVoice : 'zh-CN-XiaoyiNeural';
    const pct = Math.round((rateNum - 1) * 100);
    const rateStr = `${pct >= 0 ? '+' : ''}${pct}%`;
    try {
      audioBuffer = await synthesizeEdgeTts(text, voice, rateStr);
      edgeTtsReadyCache = true;
    } catch (err) {
      return send(response, 502, { error: err?.message || 'Edge-TTS 合成失败' });
    }
  }

  if (playLocally) {
    try {
      const durationMs = await playMp3OnWindowsHost(audioBuffer, volume);
      return send(response, 200, { playedOnHost: true, durationMs });
    } catch (err) {
      return send(response, 502, { error: err?.message || '本机扬声器播放失败' });
    }
  }

  response.writeHead(200, { 'content-type': contentType, 'cache-control': 'no-store' });
  return response.end(audioBuffer);
}

// ── 山海书市：公开网文榜单抓取（15分钟缓存）与免费试读前10章提取 ───────────
const MARKET_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
const marketRankCache = new Map();
const MARKET_CACHE_TTL = 15 * 60_000;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripTagsClean(htmlStr) {
  return decodeHtmlEntities(
    String(htmlStr || '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
  ).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function isRecentDateStr(dateStr, days = 210) {
  const m = String(dateStr || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return false;
  const ts = Date.parse(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`);
  return Number.isFinite(ts) && (Date.now() - ts) <= days * 86400_000;
}

const MARKET_MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const marketSearchCache = new Map();
const MARKET_SEARCH_TTL = 5 * 60_000;
let gbkEncodeMap = null;

function encodeGBKQuery(str = '') {
  if (!gbkEncodeMap) {
    const dec = new TextDecoder('gb18030');
    gbkEncodeMap = new Map();
    for (let b1 = 0x81; b1 <= 0xfe; b1++) {
      const buf = new Uint8Array((0xfe - 0x40 + 1) * 2);
      let k = 0;
      for (let b2 = 0x40; b2 <= 0xfe; b2++) {
        if (b2 === 0x7f) continue;
        buf[k++] = b1; buf[k++] = b2;
      }
      const decoded = dec.decode(buf.subarray(0, k));
      let idx = 0;
      for (let b2 = 0x40; b2 <= 0xfe; b2++) {
        if (b2 === 0x7f) continue;
        const ch = decoded[idx++];
        if (ch && ch !== '\ufffd' && !gbkEncodeMap.has(ch)) {
          gbkEncodeMap.set(ch, `%${b1.toString(16).toUpperCase()}%${b2.toString(16).toUpperCase()}`);
        }
      }
    }
  }
  return [...String(str || '')].map((c) => {
    const code = c.charCodeAt(0);
    if ((code >= 0x30 && code <= 0x39) || (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) return c;
    if (code < 0x80) return encodeURIComponent(c);
    return gbkEncodeMap.get(c) || encodeURIComponent(c);
  }).join('');
}

function parseChineseWordsNum(text = '') {
  const s = String(text || '').replace(/,/g, '').trim();
  const wan = s.match(/(\d+(?:\.\d+)?)\s*万/);
  if (wan) return Math.round(Number(wan[1]) * 10000);
  const num = s.match(/(\d+)/);
  return num ? Number(num[1]) : 0;
}

function extractQidianSsrData(html = '') {
  const m = html.match(/<script[^>]*id="vite-plugin-ssr_pageContext"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try { return JSON.parse(m[1])?.pageContext?.pageProps?.pageData || null; }
  catch { return null; }
}

function mapQidianRecord(rec, rankNum, forceRising = false) {
  const bid = String(rec?.bid || rec?.bookId || '').replace(/\D/g, '');
  const title = stripTagsClean(rec?.bName || rec?.bookName || '').slice(0, 60);
  if (!bid || !title) return null;
  const genre = [rec?.cat, rec?.subCat || rec?.subCateName].filter(Boolean).join(' · ').slice(0, 40);
  const words = parseChineseWordsNum(rec?.cnt || rec?.wordsCnt || '');
  const status = String(rec?.state || '').trim() || '连载中';
  const isRising = forceRising || (/连载/.test(status) && words > 0 && words <= 350000);
  return {
    rank: Number(rec?.rankNum) || rankNum,
    platform: '起点中文网',
    platformId: bid,
    title,
    author: stripTagsClean(rec?.bAuth || rec?.author || '').slice(0, 36),
    genre,
    channel: '男频',
    status,
    words,
    score: String(rec?.rankCnt || rec?.favoriteCnt || '').trim().slice(0, 32),
    publishedAt: '',
    synopsis: stripTagsClean(rec?.desc || '').slice(0, 500),
    url: `https://m.qidian.com/book/${bid}/`,
    coverUrl: `/api/market/cover?platform=qidian&id=${encodeURIComponent(bid)}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent((rec?.cat || '').slice(0, 12))}`,
    isRisingStar: isRising,
    supportsFreeFetch: true
  };
}

async function fetchQidianRank(rankPath = '/rank/yuepiao', forceRising = false, limit = 40) {
  const fetchPage = async (pageNum) => {
    const sep = rankPath.includes('?') ? '&' : '?';
    const url = pageNum > 1 ? `https://m.qidian.com${rankPath}${sep}pageNum=${pageNum}` : `https://m.qidian.com${rankPath}`;
    const res = await fetch(url, { headers: { 'User-Agent': MARKET_MOBILE_UA }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`起点榜单请求返回 HTTP ${res.status}`);
    const pd = extractQidianSsrData(await res.text());
    return Array.isArray(pd?.records) ? pd.records : [];
  };
  const [p1, p2] = await Promise.all([fetchPage(1), fetchPage(2).catch(() => [])]);
  const items = [];
  const seen = new Set();
  for (const rec of [...p1, ...p2]) {
    const mapped = mapQidianRecord(rec, items.length + 1, forceRising);
    if (!mapped || seen.has(mapped.platformId)) continue;
    seen.add(mapped.platformId);
    mapped.rank = items.length + 1;
    items.push(mapped);
    if (items.length >= limit) break;
  }
  return items;
}

function mapZonghengRecord(rec, rankNum) {
  const bookId = String(rec?.bookId || '').replace(/\D/g, '');
  const title = stripTagsClean(rec?.name || '').slice(0, 60);
  if (!bookId || !title) return null;
  const genre = stripTagsClean(rec?.catePName || rec?.cateFineName || rec?.keyword || '').slice(0, 40);
  const words = Number(rec?.totalWord) || 0;
  const status = Number(rec?.serialStatus) === 1 ? '完结' : '连载中';
  const coverPath = String(rec?.coverUrl || '').trim();
  const safePath = /^\/cover\/[a-zA-Z0-9/_.-]+\.(?:jpe?g|png|webp)$/i.test(coverPath) ? coverPath : '';
  const publishedAt = String(rec?.updateTime || '').slice(0, 10);
  return {
    rank: rankNum,
    platform: '纵横中文网',
    platformId: bookId,
    title,
    author: stripTagsClean(rec?.authorName || '').slice(0, 36),
    genre,
    channel: '男频',
    status,
    words,
    score: rec?.chapterName ? `更新至 ${stripTagsClean(rec.chapterName).slice(0, 16)}` : '',
    publishedAt,
    synopsis: stripTagsClean(rec?.description || '').slice(0, 500),
    url: `https://book.zongheng.com/book/${bookId}.html`,
    coverUrl: `/api/market/cover?platform=zongheng&id=${encodeURIComponent(bookId)}${safePath ? `&path=${encodeURIComponent(safePath)}` : ''}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent(genre.slice(0, 12))}`,
    isRisingStar: status === '连载中' && words > 0 && words <= 450000,
    supportsFreeFetch: true
  };
}

async function searchZonghengBooks(keyword, limit = 16) {
  const url = `https://search.zongheng.com/search/book?keyword=${encodeURIComponent(keyword)}&pageNo=1&pageNum=${Math.min(24, limit)}`;
  const res = await fetch(url, { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`纵横搜索返回 HTTP ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data?.data?.datas?.list) ? data.data.datas.list : [];
  const items = [];
  for (const rec of list) {
    const mapped = mapZonghengRecord(rec, items.length + 1);
    if (mapped) items.push(mapped);
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchZonghengCuratedRank(keywords = ['剑', '仙'], limit = 36) {
  const lists = await Promise.all(keywords.map((kw) => searchZonghengBooks(kw, 20).catch(() => [])));
  const seen = new Set();
  const items = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.platformId)) continue;
      seen.add(item.platformId);
      item.rank = items.length + 1;
      items.push(item);
      if (items.length >= limit) return items;
    }
  }
  return items;
}

async function searchQidianBooks(keyword, limit = 16) {
  const url = `https://m.qidian.com/search?kw=${encodeURIComponent(keyword)}`;
  const res = await fetch(url, { headers: { 'User-Agent': MARKET_MOBILE_UA }, signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`起点搜索返回 HTTP ${res.status}`);
  const pd = extractQidianSsrData(await res.text());
  const records = Array.isArray(pd?.bookInfo?.records) ? pd.bookInfo.records : [];
  const items = [];
  const seen = new Set();
  for (const rec of records) {
    const mapped = mapQidianRecord(rec, items.length + 1, false);
    if (!mapped || seen.has(mapped.platformId)) continue;
    seen.add(mapped.platformId);
    items.push(mapped);
    if (items.length >= limit) break;
  }
  return items;
}

async function searchJjwxcBooks(keyword, limit = 16) {
  const url = `https://www.jjwxc.net/search.php?kw=${encodeGBKQuery(keyword)}&t=1`;
  const res = await fetch(url, { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`晋江搜索返回 HTTP ${res.status}`);
  const html = new TextDecoder('gb18030').decode(Buffer.from(await res.arrayBuffer()));
  const blocks = html.split(/<h3[^>]*class="title"[^>]*>/i).slice(1);
  const items = [];
  const seen = new Set();
  for (const blk of blocks) {
    const idM = blk.match(/onebook\.php\?novelid=(\d+)/i);
    if (!idM) continue;
    const novelId = idM[1];
    if (seen.has(novelId)) continue;
    const titleM = blk.match(/onebook\.php\?novelid=\d+[^>]*>([\s\S]*?)<\/a>/i);
    const title = stripTagsClean(titleM?.[1] || '').slice(0, 60);
    if (!title) continue;
    seen.add(novelId);
    const introM = blk.match(/<div[^>]*class="intro"[^>]*>([\s\S]*?)<\/div>/i);
    const infoM = blk.match(/<div[^>]*class="info"[^>]*>([\s\S]*?)<\/div>/i);
    const infoText = stripTagsClean(infoM?.[1] || '');
    const authorM = infoText.match(/作者[：:]\s*([^\s|┃]+(?:\s+[^\s|┃]+)?)/);
    const genreM = infoText.match(/类型[：:]\s*([^\s|┃]+)/);
    const statusM = infoText.match(/进度[：:]\s*([^\s|┃]+)/);
    const wordsM = infoText.match(/字数[：:]\s*(\d+)/);
    const dateM = blk.match(/\((\d{4}-\d{2}-\d{2})\)/);
    const wordsNum = Number(wordsM?.[1] || 0);
    const status = statusM?.[1] || '';
    const genre = genreM?.[1] || '晋江原创';
    items.push({
      rank: items.length + 1,
      platform: '晋江文学城',
      platformId: novelId,
      title,
      author: (authorM?.[1] || '').replace(/┃.*$/, '').trim().slice(0, 32),
      genre: genre.slice(0, 36),
      channel: /纯爱/.test(genre) ? '纯爱' : /无CP/.test(genre) ? '无CP' : '女频言情',
      status,
      words: wordsNum,
      score: '',
      publishedAt: dateM?.[1] || '',
      synopsis: stripTagsClean(introM?.[1] || '').slice(0, 420),
      url: `https://www.jjwxc.net/onebook.php?novelid=${novelId}`,
      coverUrl: `/api/market/cover?platform=jjwxc&id=${encodeURIComponent(novelId)}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent(genre.slice(0, 12))}`,
      isRisingStar: status.includes('连载') && wordsNum > 0 && wordsNum <= 180000,
      supportsFreeFetch: true
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function handleMarketSearch(request, response, url) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 60);
  const platform = String(url.searchParams.get('platform') || 'all').trim();
  if (!q) return send(response, 400, { error: '请输入书名、作者或题材关键词。' });
  const cacheKey = `${platform}:${q.toLowerCase()}`;
  const cached = marketSearchCache.get(cacheKey);
  if (cached && (Date.now() - cached.updatedAt) < MARKET_SEARCH_TTL) {
    return send(response, 200, cached);
  }
  try {
    const tasks = [];
    if (platform === 'all' || platform === 'qidian') tasks.push(searchQidianBooks(q, platform === 'all' ? 12 : 20).catch(() => []));
    if (platform === 'all' || platform === 'jjwxc') tasks.push(searchJjwxcBooks(q, platform === 'all' ? 12 : 20).catch(() => []));
    if (platform === 'all' || platform === 'zongheng') tasks.push(searchZonghengBooks(q, platform === 'all' ? 12 : 20).catch(() => []));
    const groups = await Promise.all(tasks);
    // Interleave multi-platform results so the top rows showcase all platforms evenly
    const merged = [];
    const seen = new Set();
    const maxLen = Math.max(0, ...groups.map((g) => g.length));
    for (let i = 0; i < maxLen; i++) {
      for (const g of groups) {
        const item = g[i];
        if (!item) continue;
        const k = `${item.platform}:${item.platformId}`;
        if (seen.has(k)) continue;
        seen.add(k);
        merged.push({ ...item, rank: merged.length + 1 });
      }
    }
    const payload = { query: q, platform, updatedAt: Date.now(), count: merged.length, items: merged };
    if (marketSearchCache.size >= 80) marketSearchCache.delete(marketSearchCache.keys().next().value);
    marketSearchCache.set(cacheKey, payload);
    return send(response, 200, payload);
  } catch (err) {
    return send(response, 502, { error: `全网搜书失败：${err?.message || '请稍后重试'}` });
  }
}

async function fetchJjwxcRank(orderstr = 5, limit = 60) {
  const url = `https://www.jjwxc.net/topten.php?orderstr=${orderstr}&t=0`;
  const res = await fetch(url, { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`晋江榜单请求返回 HTTP ${res.status}`);
  const text = new TextDecoder('gb18030').decode(Buffer.from(await res.arrayBuffer()));
  const trs = text.split(/<tr[^>]*>/i).filter((tr) => tr.includes('onebook.php?novelid=') && tr.includes('oneauthor.php'));
  const items = [];
  const seen = new Set();
  for (const tr of trs) {
    if (items.length >= limit) break;
    const novelId = tr.match(/onebook\.php\?novelid=(\d+)/)?.[1];
    if (!novelId || seen.has(novelId)) continue;
    seen.add(novelId);
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tds.length < 6) continue;
    const rankNum = Number(stripTagsClean(tds[0]).replace(/\D/g, '')) || (items.length + 1);
    const author = stripTagsClean(tds[1]);
    const titleCell = tds[2];
    const titleAttrM = titleCell.match(/\btitle="([^"]{1,80})"/i);
    const innerTitleM = titleCell.match(/>([^<>]{1,60})<\/a>/i);
    const title = decodeHtmlEntities(titleAttrM?.[1] || innerTitleM?.[1] || '').trim().slice(0, 60);
    const relM = titleCell.match(/\brel="([\s\S]*?)"/i);
    const synopsis = decodeHtmlEntities((relM?.[1] || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 500);
    const genre = stripTagsClean(tds[3]);
    const status = stripTagsClean(tds[4]);
    const wordsNum = Number(stripTagsClean(tds[5]).replace(/[^\d]/g, '')) || 0;
    const score = stripTagsClean(tds[6] || '');
    const publishedAt = stripTagsClean(tds[7] || '').slice(0, 10);
    const isRisingStar = status.includes('连载') && wordsNum > 0 && wordsNum <= 180000;
    items.push({
      rank: rankNum,
      platform: '晋江文学城',
      platformId: novelId,
      title,
      author,
      genre,
      channel: /纯爱/.test(genre) ? '纯爱' : /无CP/.test(genre) ? '无CP' : '女频言情',
      status,
      words: wordsNum,
      score,
      publishedAt,
      synopsis,
      url: `https://www.jjwxc.net/onebook.php?novelid=${novelId}`,
      coverUrl: `/api/market/cover?platform=jjwxc&id=${encodeURIComponent(novelId)}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent(genre.slice(0, 12))}`,
      isRisingStar,
      supportsFreeFetch: true
    });
  }
  return items;
}

async function fetch17kRank(channelMode = 'all', limit = 60) {
  const url = channelMode === 'male'
    ? 'https://www.17k.com/top/refactor/top100/06_vipclick/06_vipclick_cnl_man_top_100_pc.html'
    : channelMode === 'female'
      ? 'https://www.17k.com/top/refactor/top100/06_vipclick/06_vipclick_cnl_mm_top_100_pc.html'
      : 'https://www.17k.com/top/refactor/top100/06_vipclick/06_click_freeBook_top_100_pc.html';
  const res = await fetch(url, { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`17K 榜单请求返回 HTTP ${res.status}`);
  const text = await res.text();
  const trs = text.split(/<tr[^>]*>/i).filter((tr) => tr.includes('/book/') && tr.includes('.html'));
  const items = [];
  const seen = new Set();
  const isFemaleGenre = (g) => /言情|青春|古言|现言|幻想言情|宫斗|总裁|豪门|甜宠|女尊/.test(g);
  for (const tr of trs) {
    const idM = tr.match(/\/book\/(\d+)\.html/);
    if (!idM) continue;
    const bookId = idM[1];
    if (seen.has(bookId)) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTagsClean(m[1]));
    if (tds.length < 6) continue;
    const genre = tds[1].replace(/^\[|\]$/g, '').trim();
    const title = tds[2].slice(0, 60);
    const latestChapter = tds[3] || '';
    const updatedAt = (tds[4] || '').slice(0, 10);
    const author = tds[5] || '';
    const status = tds[6] || '';
    const score = tds[7] || '';
    const female = channelMode === 'female' || isFemaleGenre(genre);
    seen.add(bookId);
    const chNumM = latestChapter.match(/第([0-9零一二三四五六七八九十百千]+)章/);
    const isLowCh = Boolean(chNumM && (/^\d+$/.test(chNumM[1]) ? Number(chNumM[1]) <= 180 : !/[千百]/.test(chNumM[1])));
    items.push({
      rank: items.length + 1,
      platform: '17K小说网',
      platformId: bookId,
      title,
      author,
      genre,
      channel: female ? '女频' : '男频',
      status,
      words: 0,
      score,
      publishedAt: updatedAt,
      synopsis: latestChapter ? `最新章节：${latestChapter}` : '',
      url: `https://www.17k.com/book/${bookId}.html`,
      coverUrl: `/api/market/cover?platform=17k&id=${encodeURIComponent(bookId)}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent(genre.slice(0, 12))}`,
      isRisingStar: status.includes('连载') && isLowCh,
      supportsFreeFetch: true
    });
    if (items.length >= limit) break;
  }
  return items;
}

const fanqieCoverUrls = new Map();

function mapFanqieBook(raw, rankNum, { channel = '', forceRising = false } = {}) {
  const bookId = String(raw?.bookId || raw?.book_id || '').replace(/\D/g, '');
  const title = stripTagsClean(raw?.bookName || raw?.book_name || '').slice(0, 60);
  if (!bookId || !title || /[\uE000-\uF8FF]/.test(title)) return null;
  const author = stripTagsClean(raw?.author || '').slice(0, 36);
  const genre = stripTagsClean(raw?.category || '').slice(0, 36);
  const rawAbstract = stripTagsClean(raw?.abstract || '');
  const latestCh = stripTagsClean(raw?.title || '');
  const synopsis = (/[\uE000-\uF8FF]/.test(rawAbstract) ? '' : rawAbstract).slice(0, 480)
    || (latestCh ? `最新更新：${latestCh}` : '');
  const thumb = String(raw?.thumbUri || '').trim();
  if (thumb && /^https:\/\/[a-z0-9.-]+\.(?:fqnovelpic\.com|byteimg\.com)\//i.test(thumb)) {
    if (fanqieCoverUrls.size >= 400) fanqieCoverUrls.delete(fanqieCoverUrls.keys().next().value);
    fanqieCoverUrls.set(bookId, thumb);
  }
  const updatedAt = raw?.updateTime && Number(raw.updateTime) > 1_000_000_000
    ? new Date(Number(raw.updateTime) * 1000).toISOString().slice(0, 10)
    : '';
  return {
    rank: rankNum,
    platform: '番茄小说',
    platformId: bookId,
    title,
    author: /[\uE000-\uF8FF]/.test(author) ? '' : author,
    genre,
    channel: channel || (/女|言情|现言|古言|甜宠|宫斗|团宠/.test(genre) ? '女频' : '男频'),
    status: '连载中',
    words: 0,
    score: latestCh ? latestCh.slice(0, 18) : '',
    publishedAt: updatedAt,
    synopsis,
    url: `https://fanqienovel.com/page/${bookId}`,
    coverUrl: `/api/market/cover?platform=fanqie&id=${encodeURIComponent(bookId)}&title=${encodeURIComponent(title.slice(0, 16))}&genre=${encodeURIComponent(genre.slice(0, 12))}`,
    isRisingStar: forceRising || Boolean(latestCh),
    supportsFreeFetch: false
  };
}

async function fetchFanqieRank(mode = 'hot') {
  const [homeRes, apiRes] = await Promise.all([
    fetch('https://fanqienovel.com/', { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(10_000) }),
    fetch('https://fanqienovel.com/api/rank/list', { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(8_000) }).catch(() => null)
  ]);
  if (!homeRes.ok) throw new Error(`番茄公开主页返回 HTTP ${homeRes.status}`);
  const homeHtml = await homeRes.text();
  const initM = homeHtml.match(/window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});/);
  const home = initM ? (JSON.parse(initM[1])?.home || {}) : {};
  const apiJson = apiRes?.ok ? await apiRes.json().catch(() => null) : null;
  const apiList = Array.isArray(apiJson?.data?.list) ? apiJson.data.list : [];
  const editorList = Array.isArray(home.editorList) ? home.editorList : [];
  const weekList = Array.isArray(home.weekList) ? home.weekList : [];
  const boyList = Array.isArray(home.boyList) ? home.boyList : [];
  const girlList = Array.isArray(home.girlList) ? home.girlList : [];
  const updateList = Array.isArray(home.updateList) ? home.updateList : [];

  const isFemale = (b) => /言情|女|古言|现言|甜宠|团宠|宫斗|豪门|总裁|青春|年代|穿书|萌宝/.test(`${b?.category || ''} ${b?.bookName || ''}`);
  let pool = [];
  let forceRising = false;
  let chHint = '';
  if (mode === 'male') {
    chHint = '男频';
    pool = [...boyList, ...apiList.filter((b) => !isFemale(b)), ...editorList.filter((b) => !isFemale(b)), ...weekList.filter((b) => !isFemale(b)), ...updateList.filter((b) => !isFemale(b))];
  } else if (mode === 'female') {
    chHint = '女频';
    pool = [...girlList, ...weekList.filter(isFemale), ...editorList.filter(isFemale), ...apiList.filter(isFemale), ...updateList.filter(isFemale)];
  } else if (mode === 'new') {
    forceRising = true;
    pool = [...updateList, ...weekList];
  } else {
    pool = [...editorList, ...weekList, ...boyList, ...girlList, ...apiList];
  }
  const items = [];
  const seen = new Set();
  for (const raw of pool) {
    const mapped = mapFanqieBook(raw, items.length + 1, { channel: chHint, forceRising });
    if (!mapped || seen.has(mapped.platformId)) continue;
    seen.add(mapped.platformId);
    mapped.rank = items.length + 1;
    items.push(mapped);
  }
  return items;
}

async function handleMarketRanks(request, response, url) {
  const source = String(url.searchParams.get('source') || 'fanqie_hot').trim();
  const forceRefresh = url.searchParams.get('refresh') === '1';
  const cached = marketRankCache.get(source);
  if (!forceRefresh && cached && (Date.now() - cached.updatedAt) < MARKET_CACHE_TTL) {
    return send(response, 200, cached);
  }
  try {
    let items = [];
    if (source === 'fanqie_hot') items = await fetchFanqieRank('hot');
    else if (source === 'fanqie_male') items = await fetchFanqieRank('male');
    else if (source === 'fanqie_female') items = await fetchFanqieRank('female');
    else if (source === 'fanqie_new') items = await fetchFanqieRank('new');
    else if (source === 'qidian_yuepiao') items = await fetchQidianRank('/rank/yuepiao', false, 40);
    else if (source === 'qidian_hotsales') items = await fetchQidianRank('/rank/hotsales', false, 40);
    else if (source === 'qidian_newbook') items = await fetchQidianRank('/rank/newbook', true, 40);
    else if (source === 'qidian_newauthor') items = await fetchQidianRank('/rank/newauthor', true, 40);
    else if (source === 'qidian_readindex') items = await fetchQidianRank('/rank/readindex', false, 40);
    else if (source === 'jjwxc_month') items = await fetchJjwxcRank(5, 60);
    else if (source === 'jjwxc_quarter') items = await fetchJjwxcRank(6, 60);
    else if (source === 'jjwxc_total') items = await fetchJjwxcRank(7, 60);
    else if (source === 'jjwxc_finish') items = await fetchJjwxcRank(16, 60);
    else if (source === 'zongheng_hot') items = await fetchZonghengCuratedRank(['剑来', '雪中', '仙', '天下'], 36);
    else if (source === 'zongheng_xianxia') items = await fetchZonghengCuratedRank(['仙侠', '修仙', '剑道'], 36);
    else if (source === 'zongheng_xuanyi') items = await fetchZonghengCuratedRank(['诡异', '志怪', '悬疑'], 36);
    else if (source === '17k_male') items = await fetch17kRank('male', 60);
    else if (source === '17k_female') items = await fetch17kRank('female', 60);
    else if (source === '17k_all') items = await fetch17kRank('all', 60);
    else return send(response, 400, { error: '未知榜单来源。' });
    const payload = { source, updatedAt: Date.now(), count: items.length, items };
    marketRankCache.set(source, payload);
    return send(response, 200, payload);
  } catch (err) {
    if (cached) return send(response, 200, { ...cached, stale: true, warning: err?.message || '已返回上次缓存榜单' });
    return send(response, 502, { error: `拉取公开榜单失败：${err?.message || '请稍后重试或改用粘贴书单导入'}` });
  }
}

async function fetchJjwxcFreeChapters(novelId, maxChapters = 10) {
  const chapters = [];
  let stoppedReason = '';
  for (let ch = 1; ch <= Math.min(10, Math.max(1, maxChapters)); ch++) {
    const res = await fetch(`https://www.jjwxc.net/onebook.php?novelid=${novelId}&chapterid=${ch}`, {
      headers: { 'User-Agent': MARKET_UA },
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) { stoppedReason = `第 ${ch} 章返回 HTTP ${res.status}`; break; }
    const htmlStr = new TextDecoder('gb18030').decode(Buffer.from(await res.arrayBuffer()));
    if (/VIP章节|需要购买|请登录后阅读|晋江币/.test(htmlStr) && !/<div[^>]*class="noveltext[^"]*"/i.test(htmlStr)) {
      stoppedReason = `第 ${ch} 章起为 VIP 付费章节，已仅保留免费试读部分`;
      break;
    }
    const titleM = htmlStr.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const chTitle = stripTagsClean(titleM?.[1] || `第${ch}章`).slice(0, 60) || `第${ch}章`;
    const bodyStart = htmlStr.search(/<div[^>]*class="noveltext[^"]*"[^>]*>/i);
    if (bodyStart < 0) {
      stoppedReason = `第 ${ch} 章无公开免费正文，已停止`;
      break;
    }
    let slice = htmlStr.slice(bodyStart, bodyStart + 45000);
    // Prose begins AFTER </h2> + optional <div style="clear:both;"></div> header widget
    const h2End = slice.search(/<\/h2>/i);
    if (h2End > 0) slice = slice.slice(h2End + 5);
    const clearEnd = slice.search(/<div[^>]*style="[^"]*clear:\s*both[^"]*"[^>]*>\s*<\/div>/i);
    if (clearEnd >= 0 && clearEnd < 1200) slice = slice.slice(clearEnd);
    const endMarker = slice.search(/<div[^>]*class="readsmall"|<div[^>]*align="right"|<div[^>]*id="favoriteshow_3"|<script[^>]*>[\s\S]{0,60}readsmall/i);
    if (endMarker > 0) slice = slice.slice(0, endMarker);
    const cleanBody = stripTagsClean(slice)
      .replace(/插入书签|\[收藏此章节\]|\[投诉\]|作者有话说[\s\S]*$/g, '')
      .replace(/^\s*@\s*无限好文，尽在晋江文学城\s*/gm, '')
      .trim();
    if (cleanBody.length < 80) {
      stoppedReason = `第 ${ch} 章无可读免费正文（可能为 VIP 或锁定章）`;
      break;
    }
    chapters.push({ number: chapters.length + 1, title: chTitle, text: cleanBody.slice(0, 12000) });
  }
  return { chapters, fetchedCount: chapters.length, stoppedReason };
}

async function fetch17kFreeChapters(bookId, maxChapters = 10) {
  const listRes = await fetch(`https://www.17k.com/list/${bookId}.html`, {
    headers: { 'User-Agent': MARKET_UA },
    signal: AbortSignal.timeout(9000)
  });
  if (!listRes.ok) throw new Error(`17K 目录页返回 HTTP ${listRes.status}`);
  const listHtml = await listRes.text();
  const linkMatches = [...listHtml.matchAll(/<a[^>]*href="(\/chapter\/\d+\/\d+\.html)"[^>]*>([\s\S]*?)<\/a>/gi)];
  const allFreeLinks = [];
  for (const m of linkMatches) {
    const href = m[1];
    const inner = m[2];
    if (/class="vip"|vip/i.test(m[0]) || /vip/i.test(inner)) continue;
    const title = stripTagsClean(inner);
    if (!title || /写给读者|更新通知|请假|感言|公告|^通知$/.test(title)) continue;
    if (allFreeLinks.some((x) => x.href === href)) continue;
    allFreeLinks.push({ href, title });
  }
  // Prefer starting at Chapter 1 (第一章 / 第1章) so pinned latest chapters at top of page are skipped!
  const ch1Idx = allFreeLinks.findIndex((x) => /第\s*[一1]\s*章|楔子|序章/.test(x.title));
  const freeLinks = (ch1Idx >= 0 ? allFreeLinks.slice(ch1Idx) : allFreeLinks).slice(0, Math.min(10, Math.max(1, maxChapters)));
  const chapters = [];
  let stoppedReason = '';
  for (const item of freeLinks) {
    const chRes = await fetch(`https://www.17k.com${item.href}`, {
      headers: { 'User-Agent': MARKET_UA },
      signal: AbortSignal.timeout(9000)
    });
    if (!chRes.ok) { stoppedReason = `章节页返回 HTTP ${chRes.status}`; break; }
    const chHtml = await chRes.text();
    const pStart = chHtml.indexOf('<div class="p">');
    if (pStart < 0) { stoppedReason = '遇到付费或无正文页面，已停止'; break; }
    let slice = chHtml.slice(pStart, pStart + 45000);
    const pEnd = slice.indexOf('<div class="author-say"');
    if (pEnd > 0) slice = slice.slice(0, pEnd);
    else {
      const pClose = slice.indexOf('</div>');
      if (pClose > 0) slice = slice.slice(0, pClose);
    }
    const cleanBody = stripTagsClean(slice)
      .replace(/本书首发来自17K小说网[\s\S]*$/g, '')
      .trim();
    if (cleanBody.length < 80) continue;
    chapters.push({ number: chapters.length + 1, title: item.title.slice(0, 60), text: cleanBody.slice(0, 12000) });
  }
  return { chapters, fetchedCount: chapters.length, stoppedReason };
}

const marketCoverCache = new Map();
const MARKET_COVER_TTL = 6 * 3600_000;

function fallbackCoverSvg(title = '山海书市', genre = '') {
  const escXml = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const shortTitle = [...String(title || '无题')].slice(0, 10).join('');
  const shortGenre = [...String(genre || '网文精选')].slice(0, 8).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="240" viewBox="0 0 180 240">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#15322e"/><stop offset="100%" stop-color="#0f1d24"/></linearGradient></defs>
    <rect width="180" height="240" rx="8" fill="url(#g)"/>
    <rect x="12" y="12" width="156" height="216" rx="6" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
    <text x="90" y="48" fill="#89e9cd" font-size="11" font-family="sans-serif" text-anchor="middle">${escXml(shortGenre)}</text>
    <text x="90" y="124" fill="#f1f7f5" font-size="16" font-weight="700" font-family="serif" text-anchor="middle">${escXml(shortTitle)}</text>
    <text x="90" y="206" fill="rgba(255,255,255,0.55)" font-size="10" font-family="serif" text-anchor="middle">山海书市</text>
  </svg>`;
}

async function fetchQidianFreeChapters(bookId, maxChapters = 10) {
  const catRes = await fetch(`https://m.qidian.com/book/${bookId}/catalog`, {
    headers: { 'User-Agent': MARKET_MOBILE_UA },
    signal: AbortSignal.timeout(10_000)
  });
  if (!catRes.ok) throw new Error(`起点目录页返回 HTTP ${catRes.status}`);
  const pd = extractQidianSsrData(await catRes.text());
  const vols = Array.isArray(pd?.vs) ? pd.vs : [];
  const candidates = [];
  for (const vol of vols) {
    const vName = String(vol?.vN || '');
    if (/作品相关|感言|公告|番外|活动/.test(vName)) continue;
    for (const ch of (vol?.cs || [])) {
      if (ch?.sS !== 1) continue;
      const title = stripTagsClean(ch?.cN || '');
      if (!title || /感言|请假|感谢|单章|推书|通知|上架|月票|求票|说明|人物卡/.test(title)) continue;
      if (ch?.id) candidates.push({ id: ch.id, title });
    }
  }
  const ch1Idx = candidates.findIndex((c) => /第\s*[一1]\s*章|楔子|序章|序幕/.test(c.title));
  const targetList = (ch1Idx >= 0 ? candidates.slice(ch1Idx) : candidates).slice(0, Math.min(10, Math.max(1, maxChapters)));
  const chapters = [];
  let stoppedReason = '';
  for (const item of targetList) {
    const res = await fetch(`https://m.qidian.com/chapter/${bookId}/${item.id}/`, {
      headers: { 'User-Agent': MARKET_MOBILE_UA },
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) { stoppedReason = `章节返回 HTTP ${res.status}`; break; }
    const cpd = extractQidianSsrData(await res.text());
    const info = cpd?.chapterInfo;
    if (!info || info.vipStatus === 1) { stoppedReason = '遇到起点 VIP 付费章节，已仅保留免费试读部分'; break; }
    const cleanBody = stripTagsClean(String(info.content || '').replace(/<\/p>/gi, '\n\n').replace(/<p[^>]*>/gi, ''))
      .replace(/^\s*（本章完）\s*$/gm, '')
      .trim();
    if (cleanBody.length < 80) continue;
    chapters.push({ number: chapters.length + 1, title: item.title.slice(0, 60), text: cleanBody.slice(0, 12000) });
  }
  return { chapters, fetchedCount: chapters.length, stoppedReason };
}

async function fetchZonghengFreeChapters(bookId, maxChapters = 10) {
  const catRes = await fetch('https://bookapi.zongheng.com/api/chapter/getChapterList', {
    method: 'POST',
    headers: { 'User-Agent': MARKET_UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `bookId=${encodeURIComponent(bookId)}`,
    signal: AbortSignal.timeout(10_000)
  });
  if (!catRes.ok) throw new Error(`纵横目录返回 HTTP ${catRes.status}`);
  const data = await catRes.json();
  const tomes = Array.isArray(data?.result?.chapterList) ? data.result.chapterList : [];
  const candidates = [];
  for (const tome of tomes) {
    const tName = String(tome?.tome?.tomeName || '');
    if (/作品相关|感言|公告|番外/.test(tName)) continue;
    for (const ch of (tome?.chapterViewList || [])) {
      if (Number(ch?.level) !== 0) continue;
      const title = stripTagsClean(ch?.chapterName || '');
      if (!title || /感言|请假|感谢|通知|公告|单章/.test(title)) continue;
      if (ch?.chapterId) candidates.push({ id: ch.chapterId, title });
    }
  }
  const ch1Idx = candidates.findIndex((c) => /第\s*[一1]\s*章|楔子|序章/.test(c.title));
  const targetList = (ch1Idx >= 0 ? candidates.slice(ch1Idx) : candidates).slice(0, Math.min(10, Math.max(1, maxChapters)));
  const chapters = [];
  let stoppedReason = '';
  for (const item of targetList) {
    const res = await fetch(`https://read.zongheng.com/chapter/${bookId}/${item.id}.html`, {
      headers: { 'User-Agent': MARKET_UA },
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) { stoppedReason = `章节返回 HTTP ${res.status}`; break; }
    const html = await res.text();
    const bodyM = html.match(/<div[^>]*class="content"[^>]*>([\s\S]*?)<\/div>/i);
    if (!bodyM) { stoppedReason = '遇到付费或无正文页面，已停止'; break; }
    const cleanBody = stripTagsClean(bodyM[1].replace(/<\/p>/gi, '\n\n').replace(/<p[^>]*>/gi, '')).trim();
    if (cleanBody.length < 80) continue;
    chapters.push({ number: chapters.length + 1, title: item.title.slice(0, 60), text: cleanBody.slice(0, 12000) });
  }
  return { chapters, fetchedCount: chapters.length, stoppedReason };
}

async function handleMarketCover(request, response, url) {
  const platform = String(url.searchParams.get('platform') || '').trim();
  const id = String(url.searchParams.get('id') || '').replace(/[^\d]/g, '');
  const coverPath = String(url.searchParams.get('path') || '').trim();
  const title = String(url.searchParams.get('title') || '').slice(0, 20);
  const genre = String(url.searchParams.get('genre') || '').slice(0, 16);
  const cacheKey = `${platform}:${id}:${coverPath}`;
  const sendImg = (ct, buf) => {
    response.writeHead(200, { 'content-type': ct, 'cache-control': 'public, max-age=21600', 'x-content-type-options': 'nosniff' });
    response.end(buf);
  };
  const cached = marketCoverCache.get(cacheKey);
  if (cached && (Date.now() - cached.at) < MARKET_COVER_TTL) {
    return sendImg(cached.ct, cached.buf);
  }
  let imgUrl = '';
  let referer = '';
  try {
    if (platform === 'fanqie' && id) {
      const storedUrl = fanqieCoverUrls.get(id);
      if (storedUrl && /^https:\/\/[a-z0-9.-]+\.(?:fqnovelpic\.com|byteimg\.com)\//i.test(storedUrl)) {
        imgUrl = storedUrl;
        referer = 'https://fanqienovel.com/';
      }
    } else if (platform === 'qidian' && id) {
      imgUrl = `https://bookcover.yuewen.com/qdbimg/349573/${id}/180`;
      referer = `https://m.qidian.com/book/${id}/`;
    } else if (platform === 'zongheng' && /^\/cover\/[a-zA-Z0-9/_.-]+\.(?:jpe?g|png|webp)$/i.test(coverPath) && !coverPath.includes('..')) {
      imgUrl = `https://static.zongheng.com/upload${coverPath}`;
      referer = id ? `https://book.zongheng.com/book/${id}.html` : 'https://www.zongheng.com/';
    } else if (platform === '17k' && id) {
      const padded = id.padStart(4, '0');
      imgUrl = `https://cdn.static.17k.com/book/189x272/${padded.slice(-2)}/${padded.slice(-4, -2)}/${id}.jpg`;
      referer = `https://www.17k.com/book/${id}.html`;
    } else if (platform === 'jjwxc' && id) {
      referer = `https://www.jjwxc.net/onebook.php?novelid=${id}`;
      const pageRes = await fetch(referer, { headers: { 'User-Agent': MARKET_UA }, signal: AbortSignal.timeout(7000) });
      if (pageRes.ok) {
        const htmlStr = new TextDecoder('gb18030').decode(Buffer.from(await pageRes.arrayBuffer()));
        const m = htmlStr.match(/class="noveldefaultimage"[^>]*src="([^"]+)"/i)
          || htmlStr.match(/src="([^"]+)"[^>]*class="noveldefaultimage"/i);
        if (m?.[1]) imgUrl = m[1].startsWith('//') ? `https:${m[1]}` : m[1];
      }
    }
    if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
      const r = await fetch(imgUrl, { headers: { 'User-Agent': MARKET_UA, Referer: referer }, signal: AbortSignal.timeout(7000) });
      const ct = r.headers.get('content-type') || '';
      if (r.ok && ct.startsWith('image/')) {
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 500 && buf.length < 4_000_000) {
          if (marketCoverCache.size >= 400) marketCoverCache.delete(marketCoverCache.keys().next().value);
          marketCoverCache.set(cacheKey, { ct, buf, at: Date.now() });
          return sendImg(ct, buf);
        }
      }
    }
  } catch { /* fall through to clean SVG cover */ }
  const svg = Buffer.from(fallbackCoverSvg(title, genre), 'utf8');
  return sendImg('image/svg+xml; charset=utf-8', svg);
}

async function handleMarketFetchChapters(request, response) {
  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 20_000) return send(response, 413, { error: '请求过大。' });
  }
  let input;
  try { input = JSON.parse(body || '{}'); } catch { return send(response, 400, { error: '请求格式无效。' }); }
  const rawUrl = String(input.url || '').trim();
  const maxChapters = Math.min(10, Math.max(1, Number(input.maxChapters) || 10));
  if (!rawUrl) return send(response, 400, { error: '请提供书籍公开主页链接。' });
  try {
    const qdM = rawUrl.match(/qidian\.com\/book\/(\d+)/i);
    if (qdM) {
      const result = await fetchQidianFreeChapters(qdM[1], maxChapters);
      return send(response, 200, result);
    }
    const zhM = rawUrl.match(/zongheng\.com\/book\/(\d+)/i);
    if (zhM) {
      const result = await fetchZonghengFreeChapters(zhM[1], maxChapters);
      return send(response, 200, result);
    }
    const jjM = rawUrl.match(/jjwxc\.net\/onebook\.php\?[^#\s]*novelid=(\d+)/i);
    if (jjM) {
      const result = await fetchJjwxcFreeChapters(jjM[1], maxChapters);
      return send(response, 200, result);
    }
    const k17M = rawUrl.match(/17k\.com\/(?:book|list)\/(\d+)\.html/i);
    if (k17M) {
      const result = await fetch17kFreeChapters(k17M[1], maxChapters);
      return send(response, 200, result);
    }
    return send(response, 400, { error: '当前支持直连读取起点、晋江、纵横与 17K 公开免费试读章；其他来源请使用「粘贴 / 导入 TXT 前 10 章」。' });
  } catch (err) {
    return send(response, 502, { error: `读取公开试读章节失败：${err?.message || '可改用粘贴或导入 TXT 样章'}` });
  }
}

function validateZhuqueEndpoint(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (parsed.username || parsed.password) return '';
    if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function toPercentScore(rawVal) {
  const num = Number(rawVal);
  if (!Number.isFinite(num) || num < 0) return null;
  const pct = num <= 1 ? num * 100 : num;
  if (pct > 100.5) return null;
  return Math.round(Math.max(0, Math.min(100, pct)) * 10) / 10;
}

function normalizeZhuqueResponse(payload) {
  const roots = [payload, payload?.data, payload?.result, payload?.output, payload?.response]
    .filter((obj) => obj && typeof obj === 'object');

  let aiProb = null;          // 明确 AI 特征占比 (label 2)
  let humanProb = null;       // 人工特征占比 (label 0)
  let suspectedProb = null;   // 疑似 AI 灰区占比 (label 1)
  let rawLabel = '';
  let segments = [];

  const readLabel = (obj) => String(obj?.label ?? obj?.prediction ?? obj?.verdict ?? obj?.class ?? obj?.category ?? '').trim();

  for (const obj of roots) {
    if (!rawLabel) rawLabel = readLabel(obj);
    if (!segments.length && Array.isArray(obj.segment_labels)) {
      segments = obj.segment_labels.slice(0, 40).map((seg, i) => ({
        order: Number(seg?.order) || (i + 1),
        label: Number(seg?.label),
        conf: toPercentScore(seg?.conf ?? seg?.confidence ?? seg?.score),
        excerpt: String(seg?.text || '').replace(/\s+/g, ' ').trim().slice(0, 90),
        rawText: String(seg?.text || '').slice(0, 800)
      }));
    }
    // Official Tencent Cloud EdgeOne zhuque-text format:
    // labels_ratio: { "0": 人工特征, "1": 疑似AI, "2": AI特征 } — NEVER sum "1"+"2" into aiProb!
    const lr = obj.labels_ratio || obj.labelsRatio;
    if (lr && typeof lr === 'object') {
      const p0 = toPercentScore(lr['0'] ?? lr[0]);
      const p1 = toPercentScore(lr['1'] ?? lr[1]);
      const p2 = toPercentScore(lr['2'] ?? lr[2]);
      if (p0 !== null || p1 !== null || p2 !== null) {
        humanProb = p0 !== null ? p0 : Math.round(Math.max(0, 100 - (p1 || 0) - (p2 || 0)) * 10) / 10;
        suspectedProb = p1 !== null ? p1 : 0;
        aiProb = p2 !== null ? p2 : Math.round(Math.max(0, 100 - humanProb - suspectedProb) * 10) / 10;
        if (!rawLabel) {
          rawLabel = aiProb >= 50
            ? 'AI特征偏高'
            : aiProb >= 20
              ? '含部分AI特征'
              : suspectedProb >= 50
                ? '疑似AI偏高（灰区）'
                : humanProb >= 60
                  ? '符合人工创作特征'
                  : '人工与疑似混合';
        }
        break;
      }
    }
    const aiKeys = ['ai_probability', 'aiProbability', 'ai_score', 'aiScore', 'aigc_probability', 'aigcProbability', 'aigc_score', 'aigcScore', 'generated_probability', 'fake_probability', 'machine_probability'];
    for (const k of aiKeys) {
      if (aiProb === null && obj[k] !== undefined && obj[k] !== null) {
        aiProb = toPercentScore(obj[k]);
      }
    }
    const humanKeys = ['human_probability', 'humanProbability', 'human_score', 'humanScore', 'real_probability', 'realProbability'];
    for (const k of humanKeys) {
      if (humanProb === null && obj[k] !== undefined && obj[k] !== null) {
        humanProb = toPercentScore(obj[k]);
      }
    }
    // Array classification list: [{ label: 'AI', score: 0.15 }, { label: 'Human', score: 0.85 }]
    const arrCandidates = [obj, obj.results, obj.predictions, obj.classes, obj.labels, obj.scores, obj.data]
      .filter((x) => Array.isArray(x));
    for (const arr of arrCandidates) {
      for (const item of arr) {
        if (!item || typeof item !== 'object') continue;
        const lbl = readLabel(item).toLowerCase();
        const sc = toPercentScore(item.score ?? item.probability ?? item.confidence ?? item.value);
        if (sc === null) continue;
        if (/^(?:ai|aigc|machine|generated|fake|bot|model|2|true|ai生成|ai特征)$/i.test(lbl) || lbl.includes('ai') || lbl.includes('machine') || lbl.includes('generated')) {
          if (aiProb === null) aiProb = sc;
        } else if (/^(?:human|real|natural|0|false|人工|人类|疑似人工|人工特征)$/i.test(lbl) || lbl.includes('human') || lbl.includes('人工')) {
          if (humanProb === null) humanProb = sc;
        }
      }
    }
    // Generic single score + label pair
    if (aiProb === null && humanProb === null) {
      const generic = toPercentScore(obj.softmax_confidence ?? obj.ratio_confidence ?? obj.probability ?? obj.score ?? obj.confidence);
      if (generic !== null) {
        const lbl = readLabel(obj).toLowerCase();
        if (lbl && (lbl.includes('human') || lbl.includes('real') || lbl.includes('人工') || lbl.includes('人类'))) {
          humanProb = generic;
        } else {
          aiProb = generic;
        }
      }
    }
  }

  if (aiProb === null && humanProb !== null) aiProb = Math.round(Math.max(0, 100 - humanProb - (suspectedProb || 0)) * 10) / 10;
  if (humanProb === null && aiProb !== null) humanProb = Math.round(Math.max(0, 100 - aiProb - (suspectedProb || 0)) * 10) / 10;

  let label = rawLabel;
  let verdictTone = 'blue';
  if (aiProb !== null) {
    if (aiProb >= 50) {
      label = label || 'AI特征偏高';
      verdictTone = 'pink';
    } else if (aiProb >= 20 || (suspectedProb !== null && suspectedProb >= 50)) {
      label = label || '疑似AI偏高（灰区）';
      verdictTone = 'amber';
    } else {
      label = label || '疑似人工创作';
      verdictTone = 'mint';
    }
  } else {
    label = label || '已返回原始检测结果';
  }

  return {
    aiProbability: aiProb,
    humanProbability: humanProb,
    suspectedProbability: suspectedProb,
    label,
    verdictTone,
    segments,
    rawSummary: JSON.stringify(payload).slice(0, 1600)
  };
}

async function handleZhuqueDetect(request, response) {
  if (!sameOrigin(request)) return send(response, 403, { error: '请从本地工作台发起复检请求。' });
  if (!request.headers['content-type']?.startsWith('application/json')) return send(response, 415, { error: '请求格式无效。' });
  let input;
  try {
    const parsed = await readBodyJSON(request, 240000);
    if (parsed.tooLarge) return send(response, 413, { error: '待检测正文过长（单次上限约 10 万字）。' });
    input = parsed.data;
  } catch {
    return send(response, 400, { error: '请求体 JSON 格式无效。' });
  }

  const endpoint = validateZhuqueEndpoint(input?.endpoint);
  if (!endpoint) {
    return send(response, 400, { error: '请填写有效的官方检测接口地址（需以 https:// 开头）。' });
  }

  let apiKey = String(input?.apiKey || '').trim();
  if (!apiKey) {
    try {
      const secrets = await readSecretsDisk();
      apiKey = String(secrets['zhuque-detect'] || '').trim();
    } catch { /* ignore */ }
  }

  const textField = /^[a-zA-Z_][a-zA-Z0-9_]{0,30}$/.test(String(input?.textField || '').trim())
    ? String(input.textField).trim()
    : 'text';
  const authHeader = /^[a-zA-Z0-9-]{2,40}$/.test(String(input?.authHeader || '').trim())
    ? String(input.authHeader).trim()
    : 'Authorization';
  const rawPrefix = typeof input?.authPrefix === 'string' ? input.authPrefix.slice(0, 24) : 'Bearer ';
  const authPrefix = rawPrefix && !/\s$/.test(rawPrefix) && /^(?:Bearer|Token|Basic)$/i.test(rawPrefix.trim())
    ? `${rawPrefix.trim()} `
    : rawPrefix;

  const text = String(input?.text || '').trim();
  if (text.length < 20) {
    return send(response, 400, { error: '待检测文本过短，请至少提供 20 字以上的正文内容。' });
  }

  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };
  if (apiKey) {
    headers[authHeader] = `${authPrefix}${apiKey}`;
  }

  const isEdgeOneZhuque = /zhuque-text\/classify/i.test(endpoint);
  const reqBody = isEdgeOneZhuque && textField === 'text'
    ? { text, is_merge: true }
    : { [textField]: text };

  const startedAt = Date.now();
  try {
    const upstreamRes = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqBody),
      signal: AbortSignal.timeout(25000)
    });
    const rawBody = await upstreamRes.text();
    let parsedJson = null;
    try { parsedJson = JSON.parse(rawBody); } catch { /* non-JSON error body */ }

    if (!upstreamRes.ok) {
      const errDetail = parsedJson?.error?.message || parsedJson?.message || parsedJson?.msg || rawBody.slice(0, 180);
      return send(response, 502, {
        error: `朱雀接口返回 HTTP ${upstreamRes.status}：${errDetail || '请检查接口地址与 API Key 权限'}`
      });
    }
    if (!parsedJson || typeof parsedJson !== 'object') {
      return send(response, 502, {
        error: `朱雀接口返回了非 JSON 内容：${rawBody.slice(0, 140)}`
      });
    }

    const normalized = normalizeZhuqueResponse(parsedJson);
    return send(response, 200, {
      ok: true,
      provider: 'zhuque',
      elapsedMs: Date.now() - startedAt,
      checkedChars: text.length,
      checkedAt: Date.now(),
      ...normalized
    });
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || /timeout|aborted/i.test(err?.message || '');
    return send(response, 502, {
      error: isTimeout
        ? '连接朱雀检测接口超时（25 秒），请检查网络或接口地址。'
        : `无法连接朱雀检测接口：${err?.message || '请检查地址与网络连通性'}`
    });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const path = url.pathname.slice(1) || 'index.html';
  if (path === 'api/health' && request.method === 'GET') {
    return send(response, 200, { ok: true, app: 'shanhai-scroll', version: '1.0.0', pid: process.pid, port, dataDir });
  }
  if (path === 'api/shutdown' && request.method === 'POST') {
    const expectedToken = String(process.env.SHANHAI_SHUTDOWN_TOKEN || '');
    const providedToken = String(request.headers['x-shanhai-token'] || '');
    const remote = request.socket?.remoteAddress || '';
    const isLocal = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
    if (!isLocal || !expectedToken || providedToken !== expectedToken) {
      return send(response, 403, { error: '无权执行关闭操作。' });
    }
    send(response, 200, { ok: true, shuttingDown: true });
    setTimeout(() => gracefulShutdown('TRAY_SHUTDOWN'), 40);
    return;
  }
  if (path === 'mcp') return handleMcp(request, response);
  if (path === 'api/deai/zhuque' && request.method === 'POST') return handleZhuqueDetect(request, response);
  if (path === 'api/market/ranks' && request.method === 'GET') return handleMarketRanks(request, response, url);
  if (path === 'api/market/search' && request.method === 'GET') return handleMarketSearch(request, response, url);
  if (path === 'api/market/cover' && request.method === 'GET') return handleMarketCover(request, response, url);
  if (path === 'api/market/fetch-chapters' && request.method === 'POST') return handleMarketFetchChapters(request, response);
  if (path === 'api/tts/status' && request.method === 'GET') return handleTtsStatus(request, response);
  if (path === 'api/tts/stop' && request.method === 'POST') return handleTtsStop(request, response);
  if (path === 'api/tts' && request.method === 'POST') return handleTts(request, response);
  if (path === 'api/ollama/status' && request.method === 'GET') return handleOllama(request, response, 'status');
  if (path === 'api/ollama/ensure' && request.method === 'POST') return handleOllama(request, response, 'ensure');
  if (path === 'api/ollama/stop' && request.method === 'POST') return handleOllama(request, response, 'stop');
  if (path === 'api/mcp/status') return handleMcpStatus(request, response);
  if (path === 'api/mcp/connect') return handleMcpConnect(request, response, false);
  if (path === 'api/mcp/disconnect') return handleMcpConnect(request, response, true);
  if (path === 'api/mcp/install') return handleMcpInstall(request, response);
  if (path === 'api/agents/detect' && request.method === 'GET') return handleAgentsDetect(request, response);
  if (path === 'api/ai/balance' && request.method === 'POST') return handleBalance(request, response);
  if (path === 'api/ai' && request.method === 'POST') return complete(request, response);
  if (path === 'api/image' && request.method === 'POST') return generateImage(request,response);
  if (path === 'api/preferences') return handlePreferences(request,response);
  if (path === 'api/workspace') return handleWorkspace(request,response,url);
  if (path === 'api/credentials') return handleCredentials(request,response,url);
  if (path === 'api/avatars') return handleAvatars(request,response,url);
  if (!files.has(path) || !['GET', 'HEAD'].includes(request.method)) {
    return send(response, 404, { error: '页面不存在。' });
  }
  try {
    const body = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, {
      'content-type': types[path.split('.').at(-1)],
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'self'; img-src 'self' data:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'"
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    send(response, 404, { error: '文件不存在。' });
  }
});

let shuttingDown = false;
function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (ollamaState.owned && ollamaState.pid) {
    console.log(`正在关闭本地 Ollama 服务 (PID ${ollamaState.pid})…`);
  }
  stopManagedOllama();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(sig, () => gracefulShutdown(sig));
}
process.on('exit', stopManagedOllama);

server.listen(port, '127.0.0.1', () => {
  console.log(`山海诡卷 · http://127.0.0.1:${port}`);
  void readPreferences().then((prefs) => {
    if (prefs?.localContextLength) liveLocalContextLength = normalizeLocalContextLength(prefs.localContextLength);
  }).catch(() => {}).finally(() => {
    if (process.env.SHANHAI_AUTO_OLLAMA !== '0') {
      void readStartupModelSelection().then(async ({ mode, profile: activeProfile }) => {
        if (mode === 'mcp') {
          console.log('当前启动首选为 MCP 智能体模式，不启动本地 Ollama 服务。');
          return;
        }
        const wantsLocal = activeProfile && isLocalOllamaTarget(activeProfile.provider, activeProfile.endpoint);
        if (!wantsLocal) {
          console.log('当前启动首选非本地 Ollama，将在切换到本地模型时按需启动。');
          return;
        }
        const st = await ensureOllamaRunning({ waitReady: true, model: activeProfile.model || '', contextLength: liveLocalContextLength });
        if (st.running) {
          const tag = st.owned ? `已自动启动 (PID ${ollamaState.pid} · ${Math.round(liveLocalContextLength / 1024)}K)` : '检测到外部实例已运行';
          console.log(`本地 Ollama ${tag} · 已就绪首选模型: ${activeProfile.model || st.models.join(', ') || '无'}`);
        } else if (st.error) {
          console.log(`本地 Ollama 未自动启动：${st.error}`);
        }
      });
    }
  });
});
