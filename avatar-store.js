const storeName='avatars';
let connection;

function avatarDatabase() {
  connection ||= new Promise((resolve,reject)=>{
    const request=indexedDB.open('shanhai-character-media',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>{ db.close(); connection=undefined; };
      resolve(db);
    };
  }).catch((error)=>{ connection=undefined; throw error; });
  return connection;
}

async function avatarTransaction(mode,run) {
  const db=await avatarDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(storeName,mode);
    const result=run(transaction.objectStore(storeName));
    transaction.oncomplete=()=>resolve(result);
    transaction.onabort=()=>reject(transaction.error);
  });
}

export async function readAvatars(refs) {
  const unique=[...new Set(Array.from(refs || []).filter(Boolean))];
  const avatars=new Map();
  if (!unique.length) return avatars;
  try {
    const response=await fetch('/api/avatars?refs='+encodeURIComponent(unique.join(',')));
    if (response.ok) {
      const stored=(await response.json()).avatars || {};
      for (const [ref,data] of Object.entries(stored)) avatars.set(ref,data);
    }
  } catch { /* 本地服务不可用时回退浏览器缓存 */ }
  const missing=unique.filter((ref)=>!avatars.has(ref));
  if (missing.length) {
    try {
      const local=await avatarTransaction('readonly',(store)=>{
        const result=new Map();
        for (const ref of missing) {
          const request=store.get(ref);
          request.onsuccess=()=>result.set(ref,request.result);
        }
        return result;
      });
      const toMigrate=[];
      for (const [ref,data] of local) {
        if (!data) continue;
        avatars.set(ref,data);
        toMigrate.push([ref,data]);
      }
      if (toMigrate.length) {
        void fetch('/api/avatars',{method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({entries:toMigrate})}).catch(()=>{});
      }
    } catch { /* 忽略浏览器缓存读取失败 */ }
  }
  return avatars;
}

export async function writeAvatars(entries) {
  if (!entries.length) return;
  let savedToDisk=false;
  try {
    const response=await fetch('/api/avatars',{method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({entries})});
    savedToDisk=response.ok;
  } catch { /* 继续尝试本地缓存 */ }
  try {
    await avatarTransaction('readwrite',(store)=>{
      for (const [ref,avatar] of entries) store.put(avatar,ref);
    });
  } catch (error) {
    if (!savedToDisk) throw error;
  }
}

export async function deleteAvatars(refs) {
  const list=[...new Set(Array.from(refs || []).filter(Boolean))];
  if (!list.length) return;
  void fetch('/api/avatars',{method:'DELETE',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({refs:list})}).catch(()=>{});
  return avatarTransaction('readwrite',(store)=>{
    for (const ref of list) store.delete(ref);
  }).catch(()=>{});
}
