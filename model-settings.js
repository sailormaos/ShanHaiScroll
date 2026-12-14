export const providerLabels = {
  offline:'离线演示', mcp:'MCP 智能体', deepseek:'DeepSeek', openai:'OpenAI', volcano:'火山方舟', local:'Ollama', custom:'自定义'
};
export const offlineProfile = { id:'offline', name:'', provider:'offline', model:'', endpoint:'' };
export const mcpProfile = { id:'mcp', name:'MCP 智能体模式（不启本地模型）', provider:'mcp', model:'', endpoint:'' };
export const cloudProvider = (provider) => ['openai','deepseek','volcano'].includes(provider);
export const acceptsKey = (provider) => cloudProvider(provider) || provider==='custom';
export const providerEndpoint = (value = '') => value.trim().replace(/\/+$/,'');
export const credentialScope = ({provider,endpoint}) => provider==='custom' ? provider+':'+providerEndpoint(endpoint) : provider;
export const modelProfileLabel = ({name,provider,model}) => name || model || providerLabels[provider];
const legacyId = ({provider,model,endpoint}) => 'legacy:'+JSON.stringify([provider,model,endpoint]);

export function upgradeModelProfiles(settings = {}) {
  const { provider,model,endpoint,...preferences }=settings;
  const profiles=new Map();
  const entries=Array.isArray(settings.modelProfiles) ? settings.modelProfiles : [];
  for (const entry of [...entries,{provider,model,endpoint}]) {
    if (!entry || typeof entry.provider!=='string' || entry.provider==='offline' || !Object.hasOwn(providerLabels,entry.provider) || typeof entry.model!=='string' || !entry.model.trim()) continue;
    const profile={name:typeof entry.name==='string'?entry.name.trim():'',provider:entry.provider,model:entry.model.trim(),
      endpoint:entry.provider==='custom' && typeof entry.endpoint==='string'?providerEndpoint(entry.endpoint):''};
    profile.id=typeof entry.id==='string' && entry.id ? entry.id : legacyId(profile);
    if (entry.credentialRef && typeof entry.credentialRef==='string') profile.credentialRef=entry.credentialRef;
    if (!profiles.has(profile.id)) profiles.set(profile.id,profile);
  }
  const legacyActive=legacyId({provider,model,endpoint:provider==='custom' && typeof endpoint==='string'?providerEndpoint(endpoint):''});
  const activeId=settings.activeModelId;
  const preferredId=typeof settings.preferredModelId==='string'?settings.preferredModelId:'';
  const validId=(id)=>id==='offline' || id==='mcp' || profiles.has(id);
  const resolvedPreferred=validId(preferredId)?preferredId:'';
  const resolvedActive=validId(activeId)?activeId:resolvedPreferred || (profiles.has(legacyActive)?legacyActive:'offline');
  return {...preferences,modelProfiles:[...profiles.values()],preferredModelId:resolvedPreferred,activeModelId:resolvedActive};
}

export function activeModelProfile(settings) {
  if (settings.activeModelId==='mcp') return mcpProfile;
  return settings.modelProfiles.find((profile)=>profile.id===settings.activeModelId) || offlineProfile;
}

export function validateModel({id,name,provider,model,endpoint},key) {
  if (provider==='offline' || !Object.hasOwn(providerLabels,provider)) throw new Error('请选择模型服务。');
  if (!model) throw new Error('请填写模型名称。');
  if (cloudProvider(provider) && !key) throw new Error('请填写 API Key。');
  if (acceptsKey(provider) && key && /[^\x21-\x7e]/.test(key)) throw new Error('API Key 含有空格或无效字符，请重新复制。');
  if (provider==='custom') {
    try {
      const url=new URL(endpoint);
      const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
      if ((url.protocol!=='https:' && !(local && url.protocol==='http:')) ||
          url.username || url.password || url.search || url.hash) throw new Error();
      endpoint=providerEndpoint(url.href);
    } catch { throw new Error('请输入 HTTPS 接口地址，或使用本机 HTTP 地址。'); }
  } else endpoint='';
  return {id,name,provider,model,endpoint,key:acceptsKey(provider)?key:''};
}

const vaultName='shanhai-model-credentials';
const vaultStore='credentials';
const masterKeyId='master-key';
const textEncoder=new TextEncoder();
const textDecoder=new TextDecoder();
let databasePromise, masterKeyPromise;

function database() {
  if (!databasePromise) {
    databasePromise=new Promise((resolve,reject)=>{
      const request=indexedDB.open(vaultName,1);
      request.onupgradeneeded=()=>request.result.createObjectStore(vaultStore);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('无法打开密钥存储。'));
    }).catch((error)=>{ databasePromise=null; throw error; });
  }
  return databasePromise;
}

async function vaultTransaction(mode, operation) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(vaultStore,mode);
    let result;
    transaction.oncomplete=()=>resolve(result);
    transaction.onabort=()=>reject(transaction.error);
    operation(transaction.objectStore(vaultStore),(value)=>{ result=value; });
  });
}

function readRecord(id) {
  return vaultTransaction('readonly',(store,done)=>{
    const request=store.get(id);
    request.onsuccess=()=>done(request.result);
  });
}

async function createMasterKey() {
  const existing=await readRecord(masterKeyId);
  if (existing) return existing;
  const candidate=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  return vaultTransaction('readwrite',(store,done)=>{
    const request=store.get(masterKeyId);
    request.onsuccess=()=>{
      if (!request.result) store.add(candidate,masterKeyId);
      done(request.result || candidate);
    };
  });
}

function masterKey() {
  masterKeyPromise ||= createMasterKey().catch((error)=>{ masterKeyPromise=null; throw error; });
  return masterKeyPromise;
}

function cipherSettings(profile, iv) {
  return {name:'AES-GCM',iv,additionalData:textEncoder.encode(JSON.stringify([profile.id,credentialScope(profile),profile.credentialRef]))};
}

const credentialHeaders={'x-shanhai-client':'1'};

async function readServerCredential(ref) {
  try {
    const response=await fetch('/api/credentials?ref='+encodeURIComponent(ref),{headers:credentialHeaders});
    if (!response.ok) return '';
    return (await response.json()).key || '';
  } catch { return ''; }
}

async function writeServerCredential(ref,key) {
  const response=await fetch('/api/credentials',{
    method:'PUT',
    headers:{'Content-Type':'application/json',...credentialHeaders},
    body:JSON.stringify({ref,key})
  });
  return response.ok;
}

async function removeServerCredential(ref) {
  try {
    await fetch('/api/credentials?ref='+encodeURIComponent(ref),{method:'DELETE',headers:credentialHeaders});
  } catch { /* 忽略本地清理失败 */ }
}

export async function readModelCredential(profile) {
  if (!profile.credentialRef || !acceptsKey(profile.provider)) return '';
  const shared=await readServerCredential(profile.credentialRef);
  if (shared) return shared;
  const entry=await readRecord(profile.credentialRef).catch(()=>null);
  if (!entry) return '';
  const raw=await crypto.subtle.decrypt(cipherSettings(profile,entry.iv),await masterKey(),entry.ciphertext);
  const decoded=textDecoder.decode(raw);
  if (decoded) void writeServerCredential(profile.credentialRef,decoded).catch(()=>{});
  return decoded;
}

export async function writeModelCredential(profile,key) {
  const savedToDisk=await writeServerCredential(profile.credentialRef,key).catch(()=>false);
  try {
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ciphertext=await crypto.subtle.encrypt(cipherSettings(profile,iv),await masterKey(),textEncoder.encode(key));
    await vaultTransaction('readwrite',(store)=>store.put({iv,ciphertext},profile.credentialRef));
  } catch (error) {
    if (!savedToDisk) throw error;
  }
}

export async function removeModelCredential(ref) {
  if (!ref) return;
  await removeServerCredential(ref);
  await vaultTransaction('readwrite',(store)=>store.delete(ref)).catch(()=>{});
}
