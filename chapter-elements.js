import { plain } from './ui.js';

export const elementKinds=[
  ['characters','角色','users'],['factions','势力','flag'],['scenes','场景','pin'],['clues','伏笔','branch'],['items','物品','box']
];
export const characterGenders=['男','女','非二元','其他'];
const itemActions=['发现','获得','使用','消耗','携带','失去','提及'];
const aliases=(value)=>typeof value==='string'?value.split(/[、，,]+/).map((item)=>item.trim()).filter(Boolean):[];
const stripWrappers=(value)=>typeof value==='string'?value.trim().replace(/^[《「『“"‘'【\[]+|[》」』”"’'】\]]+$/g,'').trim():'';
export const elementKey=(value)=>stripWrappers(value).normalize('NFKC').toLowerCase();
const stringField=(value,limit)=>typeof value==='string'?value.trim().slice(0,limit):'';

export function chapterElements(book,chapter,text=plain(chapter.html)) {
  const known={characters:book.characters,factions:book.factions,scenes:book.places,clues:book.foreshadows,items:book.items};
  const source=text.normalize('NFKC').toLowerCase();
  const local=localAcceptedElements(text);
  return Object.fromEntries(elementKinds.map(([kind])=>{
    const records=new Map();
    for (const row of known[kind] || []) {
      const name=row.name || row.title;
      if (!name) continue;
      const terms=[name,...aliases(row.aliases)];
      if (terms.some((term)=>{ const k=elementKey(term); return k && source.includes(k); })) records.set(elementKey(name),{...row,name,terms});
    }
    for (const row of [...local[kind],...(chapter.elements?.[kind] || []),...(chapter.writingElements?.[kind] || [])]) {
      const cleanName=stripWrappers(row.name);
      const rawKey=elementKey(cleanName);
      if (!rawKey || !source.includes(rawKey)) continue;
      let key=rawKey, saved=records.get(key);
      if (!saved) {
        const match=[...records.entries()].find(([,record])=>record.terms.some((term)=>elementKey(term)===key));
        if (match) [key,saved]=match;
      }
      records.set(key,saved ? {...row,...saved,name:saved.name,gender:saved.gender || row.gender, note:saved.note || row.note,status:row.status || saved.status,
        activity:row.activity || saved.activity,quantity:row.quantity || saved.quantity,terms:[...new Set([...(saved.terms || []),cleanName,row.name])]} : {...row,name:cleanName,terms:[...new Set([cleanName,row.name])]});
    }
    if (kind==='scenes') {
      for (const scene of records.values()) {
        const event=book.events?.findLast((entry)=>entry.chapter===chapter.id &&
          (entry.placeId ? entry.placeId===scene.id : entry.place===scene.name));
        scene.status ||= event?.title;
      }
    }
    return [kind,[...records.values()]];
  }));
}

export function visibleAcceptedElements(raw,text) {
  return Object.fromEntries(elementKinds.map(([kind])=>[kind,(Array.isArray(raw?.[kind])?raw[kind]:[]).slice(0,24).flatMap((item)=>{
    const rawName=stringField(item?.name,60);
    const name=stripWrappers(rawName);
    if (!name || (!text.includes(rawName) && !text.includes(name))) return [];
    const note=stringField(item.note,220);
    const row={name,note};
    if (kind!=='characters') {
      row.status=stringField(item.status,40).split(/[。！？；\r\n]/,1)[0].trim();
    }
    if (kind==='characters') {
      if (characterGenders.includes(item.gender)) row.gender=item.gender;
      row.role=stringField(item.role,60);
    }
    if (kind==='items') {
      if (itemActions.includes(item.activity)) row.activity=item.activity;
      if (Number.isInteger(item.quantity) && item.quantity>0 && item.quantity<=999999) row.quantity=item.quantity;
    }
    return [row];
  })]));
}

export function localAcceptedElements(text) {
  const raw=Object.fromEntries(elementKinds.map(([kind])=>[kind,[]]));
  const tags={角色:'characters',势力:'factions',场景:'scenes',伏笔:'clues',物品:'items',道具:'items'};
  for (const [,label,name] of text.matchAll(/[【\[](角色|势力|场景|伏笔|物品|道具)\s*[:：]\s*([^\]】\r\n]{1,40})[\]】]/g)) {
    raw[tags[label]].push({name:name.trim()});
  }
  const actionMap={发现:'发现',找到:'发现',获得:'获得',拾取:'获得',捡到:'获得',收下:'获得',使用:'使用',消耗:'消耗',携带:'携带',失去:'失去',丢失:'失去'};
  for (const [,action,quoted,quotedCount,labeled,count] of text.matchAll(/(发现|找到|获得|拾取|捡到|收下|使用|消耗|携带|失去|丢失)(?:了)?\s*(?:(?:道具|物品)\s*)?(?:[「“《]([^」”》\n]{1,24})[」”》](?:\s*[×x]\s*(\d{1,6}))?|([^。！？；，、：\s]{1,20})\s*[×x]\s*(\d{1,6}))/g)) {
    raw.items.push({name:quoted || labeled,activity:actionMap[action],quantity:Number(quotedCount || count)});
  }
  return visibleAcceptedElements(raw,text);
}

export function mergeAcceptedElements(chapter,elements,acceptedAt) {
  let changed=false;
  for (const [kind] of elementKinds) {
    const additions=elements[kind];
    if (!additions.length) continue;
    const entries=new Map((chapter.elements?.[kind] || []).map((entry)=>[elementKey(entry.name),entry]));
    for (const row of additions) {
      const id=elementKey(row.name), before=entries.get(id);
      if (before?.acceptedAt>acceptedAt) continue;
      const values=Object.fromEntries(Object.entries(row).filter(([,value])=>value!==''));
      if (before?.acceptedAt===acceptedAt && before.activity && values.activity==='提及') delete values.activity;
      entries.set(id,{...before,...values,acceptedAt});
      changed=true;
    }
    (chapter.elements ||= {})[kind]=[...entries.values()];
  }
  return changed;
}

export function paintChapterHighlights(prose,elements) {
  if (!globalThis.CSS?.highlights || !globalThis.Highlight) return;
  const ranges=new Map(elementKinds.map(([kind])=>[kind,[]]));
  const terms=new Map();
  if (prose) for (const [kind] of elementKinds) for (const row of elements[kind]) {
    for (const term of row.terms) {
      if (term && !terms.has(term.toLowerCase())) terms.set(term.toLowerCase(),kind);
    }
  }
  if (terms.size) {
    const escaped=[...terms.keys()].sort((a,b)=>b.length-a.length).map((term)=>term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    const pattern=new RegExp(escaped.join('|'),'giu');
    const walker=document.createTreeWalker(prose,NodeFilter.SHOW_TEXT);
    for (let node=walker.nextNode();node;node=walker.nextNode()) {
      for (const match of node.data.matchAll(pattern)) {
        const range=document.createRange();
        range.setStart(node,match.index);
        range.setEnd(node,match.index+match[0].length);
        ranges.get(terms.get(match[0].toLowerCase()))?.push(range);
      }
    }
  }
  for (const [kind,items] of ranges) {
    const label='chapter-'+kind;
    if (!items.length) { CSS.highlights.delete(label); continue; }
    const highlight=new Highlight();
    for (const range of items) highlight.add(range);
    CSS.highlights.set(label,highlight);
  }
}
