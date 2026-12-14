import { characterStatuses, cleanChapterTitle, eventProgress, levels, loreSettingSection, plotLinkChoices, relationTypes, worldSettingSections } from './data.js';
import { characterGenders } from './chapter-elements.js';
import { cn, plain } from './ui.js';
import { recallBookMemory } from './memory-recall.js';

export const guideInstructions = {
  worldview:'梳理时代背景、社会结构和世界的基本规则。',
  core:'明确主角的目标、主要冲突和选择的代价。',
  places:'梳理关键地点及它们所属的地区。',
  factions:'说明势力的目标、所在区域和相互制约。',
  currency:'确定交易媒介、物价或关键资源的流通方式。',
  items:'整理剧情中的关键物品、用途和持有人。',
  power:'定义能力规则、边界和代价。无特殊能力时可以跳过。',
  techniques:'说明功法或技能的作用、代价与限制。',
  special:'补充世界独有的机制或限制。',
  characters:'明确人物身份、动机、性格和成长方向。',
  relations:'用已有角色建立关系，厘清彼此的目的和矛盾。',
  foreshadows:'规划要埋下的线索，以及什么时候回收。',
  plot:'串起开端、转折和收束，说明事件之间的承接。',
  subplots:'安排支线的起点及它如何影响主线。',
  timeline:'整理事件的发生顺序和地点。',
  outline:'根据整部作品的设定生成全书大纲和章节大纲。'
};
const schemas = {
  places:'name（必须是简体中文地名，严禁英文或拼音 slug）, kind（地区/城镇/地标）, parent（简体中文所属地区名）, note',
  factions:'name, kind（宗门/王朝/盟会/学宫/其他）, region（地点名）, note',
  items:'name, kind（法宝/丹药/系统道具/金手指/其他）, holder（人名）, chapter（章名）, note',
  power:'每项直接是境界名字符串，按由低到高排列',
  characters:'id（修改或给已有角色改名时必须沿用原角色 id，新增才留空）, oldName（若给已有角色改名则填原名，否则留空）, name, gender（男/女/非二元/其他）, role, status（在世/尚未出场/失踪或失散/重伤或昏迷/被囚或受控/已故/隐居或退场；填当前进度的实时状态，未到结局身死的仍填在世）, exitChapter（若角色在具体某章身死或退场，填该章名或全书连续章号如「第85章」，开篇前已故或未定则留空）, faction, level（已有境界名）, aliases（改名时把旧称呼保留在 aliases 中）, personality（性格特质与说话方式）, taboo（防备底线、隐瞒的秘密与绝不有问必答的原则）, note',
  relations:`from 和 to 用已有角色名，type 优先选用 ${relationTypes.slice(0,22).join('/')} 等或简短自定义中文关系名（2-10字），note 用简短一句话写明关系亲疏程度与张力（如：生死相托的挚爱/表面同盟暗中试探/血海深仇）`,
  foreshadows:'title, plant（埋设章名）, payoff（回收章名）, note',
  plot:'from 和 to 用已有剧情节点名称，note 说明承接',
  timeline:'title, date（YYYY-MM-DD 或事件时间描述）, place（已有地点名）, chapter（已有章名）, subplot（关联支线名，可留空）, note'
};
const text=(value,limit=1600)=>typeof value==='string'?value.trim().slice(0,limit):'';
const rows=(value)=>Array.isArray(value)?value.filter(Boolean):[];
const key=(value)=>text(value,120).replace(/^[《「『“"‘'【\[]+|[》」』”"’'】\]]+$/g,'').trim().normalize('NFKC').toLowerCase();
const choose=(value,options,fallback='')=>options.includes(value)?value:fallback;

export const worldAgents = {
  world: {
    id:'world', name:'世界架构师', tone:'mint',
    role:'统筹世界观、故事核心、地理地图、势力阵营与货币体系，保证疆域、阵营与资源格局自洽。',
    sections:['worldview','core','places','factions','currency'],
    linked:{
      worldview:['core','places','factions','currency'],
      core:['worldview','places','factions','currency'],
      places:['factions','worldview','core','currency'],
      factions:['places','currency','worldview','core'],
      currency:['factions','places','worldview','core']
    }
  },
  system: {
    id:'system', name:'规则与道具师', tone:'blue',
    role:'统筹力量体系、功法体系、特殊设定与关键物品，保证能力门槛、代价与道具平衡。',
    sections:['power','techniques','special','items'],
    linked:{
      power:['techniques','special','items'],
      techniques:['power','special','items'],
      special:['power','techniques','items'],
      items:['techniques','special','power']
    }
  },
  cast: {
    id:'cast', name:'人物导演', tone:'pink',
    role:'统筹角色塑造与人物关系网络，自动串联角色的阵营归属、修为境界与关键持物。',
    sections:['characters','relations'],
    linked:{
      characters:['relations','items','factions'],
      relations:['characters','items','factions']
    }
  },
  narrative: {
    id:'narrative', name:'总编剧', tone:'amber',
    role:'统筹全书大纲、章节细纲、支线、伏笔、时间线与情节脉络，确保因果与时序严丝合缝。',
    sections:['outline','subplots','foreshadows','timeline','plot'],
    linked:{
      outline:['foreshadows','timeline','plot','subplots'],
      subplots:['foreshadows','timeline','plot'],
      foreshadows:['plot','timeline'],
      timeline:['plot','foreshadows','places'],
      plot:['timeline','foreshadows']
    }
  },
  critic: {
    id:'critic', name:'连续性审校官', tone:'amber',
    role:'全局扫描 16 栏设定中的断链、孤立节点与设定冲突，生成可一键应用的跨栏修复补丁。',
    sections:worldSettingSections.map(({id})=>id),
    linked:{}
  }
};
export function agentForSection(section) {
  return Object.values(worldAgents).find((agent)=>agent.id!=='critic' && agent.sections.includes(section)) || worldAgents.world;
}
const sectionLabel=(id)=>worldSettingSections.find((section)=>section.id===id)?.label || id;

export function startWorldGuide(book) {
  const ready=book.chapters.some((chapter)=>chapter.outline?.trim() || chapter.html?.trim());
  book.planning={status:ready?'ready':'draft',step:'worldview',completed:[]};
}

export function auditDiagnostics(book) {
  const diagnostics=[];
  const placeNames=new Set((book.places || []).map((place)=>key(place.name)));
  const relatedPeople=new Set((book.relations || []).flatMap(({from,to})=>[from,to]));
  const unmappedFactions=(book.factions || []).filter((faction)=>faction.region && !placeNames.has(key(faction.region))).map(({name})=>name);
  if (unmappedFactions.length) diagnostics.push('以下势力所在区域尚未建入地理地图：'+unmappedFactions.slice(0,8).join('、'));
  const isolatedPeople=(book.characters || []).filter((person)=>!relatedPeople.has(person.id)).map(({name})=>name);
  if (book.characters.length>=2 && isolatedPeople.length) diagnostics.push('以下角色尚未建立任何人物关系：'+isolatedPeople.slice(0,10).join('、'));
  const unlinkedForeshadows=(book.foreshadows || []).filter((item)=>!item.plant || !item.payoff).map(({title})=>title);
  if (book.chapters.length && unlinkedForeshadows.length) diagnostics.push('以下伏笔缺少埋设或回收章节绑定：'+unlinkedForeshadows.slice(0,8).join('、'));
  const unlinkedEvents=(book.events || []).filter((event)=>!event.placeId || !event.chapter).map(({title})=>title);
  if (unlinkedEvents.length) diagnostics.push('以下时间线事件缺少地图地点或关联章节：'+unlinkedEvents.slice(0,8).join('、'));
  if (book.chapters.length>=3 && !(book.events || []).length) diagnostics.push('已有 '+book.chapters.length+' 章大纲，但时间线事件为空。');
  if (book.chapters.length>=3 && !(book.foreshadows || []).length) diagnostics.push('已有 '+book.chapters.length+' 章大纲，但伏笔列表为空。');
  const pendingCount=(book.pendingRelations?.length || 0)+(book.pendingPlotLinks?.length || 0)+
    ['places','items','foreshadows','events'].reduce((sum,kind)=>sum+(book[kind] || []).filter((entry)=>entry.pendingRefs).length,0);
  if (pendingCount) diagnostics.push('当前共有 '+pendingCount+' 处待关联目标尚未匹配到实体。');
  return diagnostics;
}

function sectionHasEntries(book,sectionId) {
  const sec=worldSettingSections.find((item)=>item.id===sectionId);
  if (!sec) return true;
  if (sec.kind==='realms') return Boolean(book.realms?.length);
  if (sec.id==='outline') return Boolean(book.chapters?.some((chapter)=>chapter.outline?.trim()));
  if (sec.kind==='lore') {
    return Boolean((book.lore || []).some((entry)=>loreSettingSection(entry)===sectionId && entry.note?.trim() &&
      !['命名规则','基本信息','未分段原文'].includes(entry.name)));
  }
  return Boolean(book[sec.kind]?.length);
}
export function extractMissingPlacesFromBook(book) {
  const existing=new Set((book.places || []).map((p)=>key(p.name)));
  const found=new Map();
  const addPlace=(rawName,sourceNote)=>{
    const clean=text(rawName,80);
    if (!clean) return;
    const k=key(clean);
    if (!k || existing.has(k) || found.has(k)) return;
    const kind=/城|镇|县|集|港|村|坊|关|都|府/.test(clean)?'城镇':/岛|州|域|海|山|脉|原|境|郡|国/.test(clean)?'地区':'地标';
    found.set(k,{name:clean,kind,parent:'',note:sourceNote});
  };
  for (const faction of (book.factions || [])) {
    if (faction.region) addPlace(faction.region,`势力「${faction.name}」所在区域`);
  }
  for (const event of (book.events || [])) {
    if (event.place) addPlace(event.place,`时间线事件「${event.title}」发生地点`);
  }
  return [...found.values()];
}

function compactStructuredOutline(raw, kind = 'chapter', maxChars = 420) {
  const src = String(raw || '').replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, '').trim();
  if (!src) return '';
  if (src.length <= maxChars) return src;
  const lines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const picked = [];
  let len = 0;
  const addLine = (line, cap = 140) => {
    const clean = line.replace(/\*\*/g, '').replace(/`/g, '').trim();
    if (!clean) return;
    const item = clean.length > cap ? clean.slice(0, cap) + '…' : clean;
    if (picked.includes(item)) return;
    if (len + item.length + 1 > maxChars && picked.length > 0) return;
    picked.push(item);
    len += item.length + 1;
  };
  if (kind === 'chapter') {
    const priority = [
      /【类型】/,
      /(?:核心场景|时间跨度)/,
      /(?:本章收益|伏笔任务|伏笔)/,
      /(?:关系推进|关系增量)/,
      /(?:全部出场角色|出场角色)/,
      /\[(?:起|承|转|合)\]/,
      /(?:钩子类型|精确停笔画面)/
    ];
    for (const rx of priority) {
      for (const line of lines) {
        if (rx.test(line)) {
          const trimmedLine = line.replace(/[（(]?[\*]*门禁校验[\*]*[：:][\s\S]*$/, '').trim();
          addLine(trimmedLine, rx.source.includes('起|承') ? 70 : 100);
        }
      }
    }
  } else if (kind === 'volume') {
    const priority = [
      /(?:严格章号区间|章号区间|核心地理舞台|本卷唯一核心矛盾|核心矛盾|状态跃迁)/,
      /(?:关系与情感温度上限|关系上限|实力.*上限)/,
      /(?:第[一二三四五六七八九十\d]+阶段|Phase\s*\d)/i,
      /(?:角色门禁|伏笔|禁剧透|卷末大钩子|大钩子)/
    ];
    for (const rx of priority) {
      for (const line of lines) {
        if (rx.test(line)) addLine(line, 150);
      }
    }
  }
  return picked.length ? picked.join('\n').slice(0, maxChars) : text(src, maxChars);
}

export function guideContext(book,section,targetScope=null) {
  const isAudit=section==='audit';
  const agent=section && !isAudit?agentForSection(section):null;
  const relevant=new Set(isAudit?worldSettingSections.map(({id})=>id):[section,...(agent?.linked[section] || [])]);
  const emptySiblings=agent
    ? (agent.linked[section] || []).filter((id)=>!sectionHasEntries(book,id)).map((id)=>`${id}（${sectionLabel(id)}）`)
    : [];
  const peopleById=new Map((book.characters || []).map((c)=>[c.id,c.name]));
  const placesById=new Map((book.places || []).map((p)=>[p.id,p.name]));
  const chapterById=new Map((book.chapters || []).map((c,i)=>[c.id,`第${i+1}章·${c.title}`]));
  const targetOrd=targetScope?.ordinal || 0;

  // Volumes: keep full target volume outline (up to 4800 chars) so Stage slices, character gates & foreshadow red lines are NEVER truncated!
  const scopedOutline = section==='outline' && Boolean(targetOrd);
  const narrativeSec=['outline','foreshadows','timeline','plot','subplots','audit'].includes(section);
  const volumes=book.volumes.map((volume,i)=>{
    const ord=i+1;
    const isTarget=ord===targetOrd;
    const nearTarget=!targetOrd || Math.abs(ord-targetOrd)<=1;
    if (section==='outline') {
      const outlineText=targetOrd
        ? (isTarget ? text(volume.outline,3200) : nearTarget ? compactStructuredOutline(volume.outline,'volume',420) : compactStructuredOutline(volume.outline,'volume',140))
        : compactStructuredOutline(volume.outline,'volume',260);
      return {id:volume.id,number:ord,title:volume.title,outline:outlineText};
    }
    const outlineText=narrativeSec
      ? compactStructuredOutline(volume.outline,'volume',isAudit?240:420)
      : compactStructuredOutline(volume.outline,'volume',140);
    return {id:volume.id,number:ord,title:volume.title,outline:outlineText};
  });

  // Chapters: keep concise structured fields so total prompt stays well under 14K tokens on 32K local Ollama!
  const targetVolId=targetOrd?book.volumes[targetOrd-1]?.id:'';
  const prevVolId=targetOrd>1?book.volumes[targetOrd-2]?.id:'';
  const prevVolTailIds=new Set(prevVolId ? book.chapters.filter((c)=>c.volume===prevVolId).slice(-3).map((c)=>c.id) : []);
  const chapters=narrativeSec
    ? book.chapters.slice(0,120).map(({id,title,volume,outline},i)=>{
        if (scopedOutline) {
          const outlineText = volume===targetVolId
            ? compactStructuredOutline(outline,'chapter',220)
            : prevVolTailIds.has(id) ? compactStructuredOutline(outline,'chapter',180) : '';
          return {number:i+1,title,volume,...(outlineText?{outline:outlineText}:{})};
        }
        const limit=section==='outline'?110:isAudit?140:220;
        return {...(isAudit || section==='plot' || section==='timeline' || section==='foreshadows'?{id}:{}),number:i+1,title,volume,outline:compactStructuredOutline(outline,'chapter',limit)};
      })
    : book.chapters.slice(0,60).map(({title},i)=>`第${i+1}章·${title}`);

  // Characters: ALWAYS include every character so names, aliases, roles & life/death never break.
  const castFull=section==='characters' || section==='relations';
  const castMed=section==='outline' || section==='subplots' || isAudit;
  const characters=(book.characters || []).slice(0,60).map((c)=>{
    const exit=chapterById.get(c.exitChapter) || c.exitChapter || '';
    const activeSchemes=(Array.isArray(c.schemes)?c.schemes:[])
      .filter((s)=>s.status==='准奏')
      .slice(0,4)
      .map((s)=>`[${s.kind}]${text(s.content,90)}`);
    if (castFull) {
      return {
        id:text(c.id,120),name:text(c.name,80),role:text(c.role,60),gender:text(c.gender,20),
        status:text(c.status,30) || '在世',...(exit?{exitChapter:exit}:{}),
        faction:text(c.faction,60),level:text(c.level,30),aliases:text(c.aliases,80),
        personality:text(c.personality,200),taboo:text(c.taboo,200),note:text(c.note,320),
        ...(activeSchemes.length?{activeSchemes}:{})
      };
    }
    if (castMed) {
      return {
        ...(isAudit?{id:text(c.id,120)}:{}),name:text(c.name,80),role:text(c.role,40),
        status:text(c.status,24) || '在世',...(exit?{exitChapter:exit}:{}),
        faction:text(c.faction,40),...(c.aliases?{aliases:text(c.aliases,50)}:{}),
        note:text(c.note,isAudit?80:85),
        ...(activeSchemes.length?{activeSchemes}:{})
      };
    }
    return {name:text(c.name,80),role:text(c.role,40),status:text(c.status,20) || '在世',faction:text(c.faction,40)};
  });

  const needRelations=castFull || section==='outline' || section==='subplots' || isAudit;
  const relations=needRelations
    ? (book.relations || []).slice(0,isAudit || scopedOutline?36:60).map((r)=>({
        from:peopleById.get(r.from) || r.from,to:peopleById.get(r.to) || r.to,type:text(r.type,30),note:text(r.note,scopedOutline || isAudit?50:90)
      }))
    : [];

  const places=section==='places'
    ? (book.places || []).slice(0,60).map((p)=>({id:text(p.id,120),name:text(p.name,80),kind:text(p.kind,20),parent:text(p.parent,120),note:text(p.note,220)}))
    : (book.places || []).slice(0,50).map((p)=>p.kind?`${p.name}(${p.kind})`:p.name);

  const factions=section==='factions'
    ? (book.factions || []).slice(0,50).map((f)=>({id:text(f.id,120),name:text(f.name,80),kind:text(f.kind,20),region:text(f.region,60),note:text(f.note,220)}))
    : (book.factions || []).slice(0,40).map((f)=>f.region?`${f.name}(${f.region})`:f.name);

  const items=section==='items'
    ? (book.items || []).slice(0,60).map((it)=>({
        id:text(it.id,120),name:text(it.name,80),kind:text(it.kind,30),
        holder:peopleById.get(it.holder) || it.holder || '',chapter:chapterById.get(it.chapter) || it.chapter || '',
        note:text(it.note,220)
      }))
    : (book.items || []).slice(0,30).map((it)=>it.name);

  const foreshadows=relevant.has('foreshadows') || section==='outline' || isAudit
    ? (book.foreshadows || []).slice(0,50).map((fs)=>({
        title:text(fs.title,60),plant:chapterById.get(fs.plant) || fs.plant || '',
        payoff:chapterById.get(fs.payoff) || fs.payoff || '',state:text(fs.state,20),note:text(fs.note,isAudit || scopedOutline?90:180)
      }))
    : [];

  const events=relevant.has('timeline') || isAudit
    ? (book.events || []).slice(0,section==='outline'?18:60).map((ev)=>({
        ...(section==='timeline' || section==='plot' || isAudit?{id:text(ev.id,120)}:{}),title:text(ev.title,55),...(ev.date?{date:text(ev.date,24)}:{}),
        progress:eventProgress(book,ev),place:placesById.get(ev.placeId) || ev.place || '',
        ...(ev.chapter?{chapter:chapterById.get(ev.chapter) || ev.chapter}:{}),
        ...(section==='outline'?{}:{note:text(ev.note,section==='timeline'?180:65)})
      }))
    : [];

  const plotLinks=(relevant.has('plot') && section!=='outline') || isAudit
    ? (book.plotLinks || []).slice(0,50).map((pl)=>({from:text(pl.from,60),to:text(pl.to,60),note:text(pl.note,90)}))
    : [];

  // Lore: keep core worldview/core rules + full book outline (guideOutline) within safe 32K local budget!
  const lorePool=(book.lore || [])
    .filter((row)=>row.note?.trim() && !['命名规则','基本信息','未分段原文'].includes(row.name));
  const lore=(scopedOutline || isAudit
    ? lorePool.filter((row)=>['worldview','core','subplots','outline'].includes(loreSettingSection(row)) && !row.guideScope).slice(0,12)
    : lorePool.filter((row)=>{
        const sec=loreSettingSection(row);
        return sec===section || sec==='worldview' || sec==='core' || relevant.has(sec) || (narrativeSec && row.guideOutline && !row.guideScope);
      }).slice(0,18)
  ).map((row)=>{
    const sec=loreSettingSection(row);
    const isBookMaster=Boolean(row.guideOutline && !row.guideScope);
    const limit=isBookMaster
      ? (section==='outline' ? 2400 : narrativeSec ? 2000 : 600)
      : (sec===section && !isAudit && !scopedOutline ? 360 : (sec==='worldview' || sec==='core' ? 160 : 110));
    return {...(!scopedOutline && !isAudit?{id:text(row.id,120)}:{}),name:text(row.name,60),section:sec,note:text(row.note,limit)};
  });

  const full={
    title:book.title,genre:book.settings.genre,style:book.settings.style,realms:book.realms,
    ...(emptySiblings.length?{emptySiblings}:{}),
    volumes,chapters,characters,
    ...(relations.length?{relations}:{}),
    ...(places.length?{places}:{}),
    ...(factions.length?{factions}:{}),
    ...(items.length?{items}:{}),
    ...(foreshadows.length?{foreshadows}:{}),
    ...(events.length?{events}:{}),
    ...(plotLinks.length?{plotLinks}:{}),
    lore
  };
  if (section==='plot') full.nodes=plotLinkChoices(book).slice(0,65);
  if (isAudit) full.diagnostics=auditDiagnostics(book);
  return full;
}

const numeral='[0-9零〇一二两三四五六七八九十百千]+';
function outlineNumber(value) {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const digits='零一二三四五六七八九';
  const units={十:10,百:100,千:1000};
  let total=0,digit=null;
  for (const char of value) {
    if (units[char]) { total+=(digit ?? 1)*units[char]; digit=null; }
    else {
      const next=digits.indexOf(char==='两'?'二':char==='〇'?'零':char);
      if (next<0) return undefined;
      digit=(digit ?? 0)*10+next;
    }
  }
  return total+(digit ?? 0);
}
const chapterRange=(start,count)=>'第'+start+(count>1?'–'+(start+count-1):'')+'章';
function escapeRawControlCharsInJSON(src) {
  let out = '', inStr = false, esc = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\' && inStr) { out += ch; esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (inStr && ch === '\n') { out += '\\n'; continue; }
    if (inStr && ch === '\r') { continue; }
    if (inStr && ch === '\t') { out += '\\t'; continue; }
    out += ch;
  }
  return out;
}

export function repairLooseJSON(raw) {
  let s = escapeRawControlCharsInJSON(String(raw || '')).replace(/,\s*([}\]])/g, '$1');
  try { return JSON.parse(s); } catch { /* try unescaped inner quote repair */ }
  // Escape stray ASCII double quotes inside JSON string values (when not followed by structural token : , } ])
  let out = '', inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\' && inStr) { out += ch; esc = true; continue; }
    if (ch === '"') {
      if (!inStr) {
        inStr = true;
        out += ch;
      } else {
        let j = i + 1;
        while (j < s.length && /\s/.test(s[j])) j++;
        const next = s[j] || '';
        if (next === '' || next === ':' || next === ',' || next === '}' || next === ']') {
          inStr = false;
          out += ch;
        } else {
          out += '\\"';
        }
      }
      continue;
    }
    out += ch;
  }
  return JSON.parse(out.replace(/,\s*([}\]])/g, '$1'));
}

export function extractCompletedJsonArrayItems(raw, arrayKey) {
  if (!raw || typeof raw !== 'string') return [];
  const keyToken = `"${arrayKey}"`;
  let searchFrom = 0;
  let arrStart = -1;
  while (true) {
    const idx = raw.indexOf(keyToken, searchFrom);
    if (idx < 0) return [];
    let p = idx + keyToken.length;
    while (p < raw.length && /\s/.test(raw[p])) p++;
    if (raw[p] !== ':') { searchFrom = idx + keyToken.length; continue; }
    p++;
    while (p < raw.length && /\s/.test(raw[p])) p++;
    if (raw[p] === '[') { arrStart = p + 1; break; }
    searchFrom = idx + keyToken.length;
  }
  const items = [];
  let inStr = false, esc = false, depth = 0, objStart = -1;
  for (let i = arrStart; i < raw.length; i++) {
    const ch = raw[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') {
        let j = i + 1;
        while (j < raw.length && /\s/.test(raw[j])) j++;
        const next = raw[j] || '';
        if (next === '' || next === ':' || next === ',' || next === '}' || next === ']') inStr = false;
      }
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === ']' && depth === 0) break;
    if (ch === '{') {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && objStart >= 0) {
        const slice = raw.slice(objStart, i + 1);
        try {
          const parsed = repairLooseJSON(slice);
          if (parsed && typeof parsed === 'object') items.push(parsed);
        } catch { /* ignore malformed fragment */ }
        objStart = -1;
      }
    }
  }
  return items;
}

export function volumeLabel(volume,ordinal) {
  const prefix='第'+cn(ordinal)+'卷';
  const title=(volume?.title || '').trim();
  if (!title || title===prefix) return prefix;
  if (/^(?:第\s*[0-9零〇一二两三四五六七八九十百千]+\s*卷|卷\s*[0-9零〇一二两三四五六七八九十百千]+)/.test(title)) return title;
  return prefix+' · '+title;
}
export function volumeOutlineScope(book,volumeId,count=undefined) {
  const ordinal=book.volumes.findIndex((volume)=>volume.id===volumeId)+1;
  if (ordinal<1) return null;
  const safeCount=Number.isSafeInteger(count) && count>=1 && count<=60?count:undefined;
  try { return resolveOutlineScope(book,{ordinal,count:safeCount}); }
  catch { return null; }
}
export function volumeInsertIndex(volumes,chapters,ordinal) {
  const target=volumes[ordinal-1]?.id;
  const earlier=new Set(volumes.slice(0,ordinal-1).map(({id})=>id));
  return chapters.findLastIndex((chapter)=>chapter.volume===target || earlier.has(chapter.volume))+1;
}
function resolveOutlineScope(book,{ordinal,start,count,first=false,append=false}) {
  const chapters=book.chapters, volumes=book.volumes;
  const explicitVolume=ordinal!==undefined;
  ordinal ??= volumes.findIndex((volume)=>volume.id===chapters[start-1]?.volume)+1 || volumes.length;
  if (!Number.isSafeInteger(ordinal) || ordinal<1 || ordinal>volumes.length+1) {
    throw new Error('请指定已有分卷或紧接着的下一卷。');
  }
  if (start!==undefined && (!Number.isSafeInteger(start) || start<1) ||
    count!==undefined && (!Number.isSafeInteger(count) || count<1 || count>120)) {
    throw new Error('请填写有效章号。单次最多安排 120 章。');
  }
  const volume=volumes[ordinal-1];
  const members=chapters.filter((chapter)=>chapter.volume===volume?.id);
  const insertAt=volumeInsertIndex(volumes,chapters,ordinal);
  const firstNumber=members.length?chapters.indexOf(members[0])+1:insertAt+1;
  start ??=append && members.length?insertAt+1:firstNumber;
  const wrong=start<firstNumber && count && firstNumber===start+count && ordinal>1?
    chapters.slice(start-1,firstNumber-1):[];
  const moves=wrong.length && wrong.every((chapter)=>chapter.volume===volumes[ordinal-2]?.id &&
    chapter.guideGenerated && !chapter.html.trim())?wrong:[];
  const ordered=[...moves,...members];
  const beginning=firstNumber-moves.length;
  const label=volumeLabel(volume,ordinal);
  const offset=start-beginning;
  if (offset<0 || offset>ordered.length || first && offset!==0 ||
    ordered.some((chapter,index)=>chapters[beginning+index-1]!==chapter)) {
    throw new Error(label+'目前从第'+firstNumber+'章开始。请核对分卷和章号后再生成。');
  }
  if (!explicitVolume && count && offset+count>ordered.length && insertAt<chapters.length) {
    throw new Error('这些章号跨越了分卷。请分卷指定要生成的章节。');
  }
  return {ordinal,volume,label,start,count,offset,insertAt,members:ordered,moves};
}
export function requestedOutlineScope(book,prompt) {
  const input=(prompt || '').normalize('NFKC');
  if (!input.trim() || input.trim().length>220) return null;
  const volumePattern='(?:第\\s*('+numeral+')\\s*卷|卷\\s*('+numeral+'))';
  const mentions=new Set([...input.matchAll(new RegExp(volumePattern,'g'))]
    .map((match)=>outlineNumber(match[1] || match[2])).filter(Boolean));
  const volumeMatch=input.match(new RegExp('(?:生成|补写|改写|重写|更新|安排)\\s*'+volumePattern));
  if (mentions.size>1 && !volumeMatch) return null;
  const named=book.volumes.findIndex(({title})=>title.length>1 && input.includes('「'+title+'」'))+1;
  const ordinal=outlineNumber(volumeMatch?.[1] || volumeMatch?.[2]) ?? mentions.values().next().value ?? (named || undefined);
  const targetChapter=(pattern)=>[...input.matchAll(new RegExp(pattern,'g'))].find(({index})=>
    !/(?:参考|回顾|承接|根据|依据|沿用|接上)\s*$/.test(input.slice(Math.max(0,index-12),index)));
  const range=targetChapter('(?:第\\s*)?('+numeral+')\\s*(?:章\\s*)?[至到~～—–-]\\s*(?:第\\s*)?('+numeral+')\\s*章');
  const single=targetChapter('第\\s*('+numeral+')\\s*章');
  const prefix=input.match(new RegExp('(?:前|开头\\s*的?)\\s*('+numeral+')\\s*章'));
  const start=outlineNumber(range?.[1] || single?.[1]) ?? (!ordinal && prefix?1:undefined);
  const prefixCount=outlineNumber(prefix?.[1]);
  const count=range?outlineNumber(range[2])-start+1:prefixCount ?? (single?1:undefined);
  if (!ordinal && !range && !single && !prefix) return null;
  if (prefixCount!==undefined && range && prefixCount!==count) return null;
  // If the author only asked to rewrite/edit a volume outline (卷纲/总纲) without asking for chapters, do NOT trigger chapter-generation scope!
  if (!range && !single && !prefix && /(?:卷纲|总纲)/.test(input) && !/(?:拆章|拆成|分章|细纲|章节)/.test(input)) {
    return null;
  }
  try {
    return resolveOutlineScope(book,{ordinal,start,count,first:Boolean(prefix && ordinal),
      append:!prefix && /(?:追加|继续写|接着写|再补)/.test(input)});
  } catch {
    return null;
  }
}
function pickGoldChapterExemplar(book, excludeChapterId = '') {
  const chs = book?.chapters || [];
  let best = null;
  let bestScore = 0;
  for (let i = 0; i < chs.length; i++) {
    const c = chs[i];
    if (!c || c.id === excludeChapterId) continue;
    const out = sanitizeOutlineText(c.outline || '');
    const chars = [...out.replace(/\s+/g, '')].length;
    if (chars < 850 || chars > 2000) continue;
    if (/\b(?:Phase|V0\d|Hook|Delta|Logline|BOSS)\b/i.test(out)) continue;
    let score = Math.min(chars, 1450);
    if (out.includes('**【类型】**')) score += 300;
    if (out.includes('## 【逻辑控制台】')) score += 300;
    if (out.includes('## 【所属阶段与进度自检】')) score += 300;
    if (out.includes('## 【角色信息边界与本章禁令】')) score += 300;
    if (out.includes('## 【剧情推演')) score += 300;
    if (out.includes('## 【黄金钩子与强制停笔线】')) score += 300;
    if (score > bestScore) {
      bestScore = score;
      best = {
        notice: `以下为本书第 ${i + 1} 章《${cleanChapterTitle(c.title)}》金标章纲样本（${chars} 字），仅供 100% 对标六大板块结构、颗粒度与字数，严禁照抄其中剧情！`,
        content: out.slice(0, 1500)
      };
    }
  }
  return best;
}

export function outlineScopeContext(book,scope) {
  if (!scope) return undefined;
  const {volume,ordinal,label,start,count,members,offset,insertAt}=scope;
  const from=start-1, existing=members.slice(offset,count?offset+count:offset+120);
  const after=existing.length?book.chapters.indexOf(existing.at(-1))+1:insertAt;
  const summarize=(chapter,index,limit=1600)=>({number:index+1,id:chapter.id,title:chapter.title,volume:chapter.volume,
    outline:text(chapter.outline,limit)});
  const leadIn=Math.max(0,from-2);
  const previous=book.chapters.slice(leadIn,from).map((chapter,index)=>summarize(chapter,leadIn+index,index===from-leadIn-1?1600:500));
  const before=book.chapters[from-1];
  const previousHookType=(before?.outline || '').match(/(?:危机钩|悬念钩|期待钩|反转钩)/)?.[0] || '';
  const previousEnding=before?.html?plain(before.html).slice(-2400):'';
  const prevVol=book.volumes[ordinal-2];
  const nextVol=book.volumes[ordinal];
  const goldChapterExemplar=pickGoldChapterExemplar(book);
  return {volume:volume?.id || '',volumeNumber:ordinal,volumeLabel:label,
    volumeOutline:text(volume?.outline,5500),
    previousVolumeOutline:prevVol?.outline?`${volumeLabel(prevVol,ordinal-1)}：${compactStructuredOutline(prevVol.outline,'volume',1200)}`:'',
    nextVolumeOutline:nextVol?.outline?`${volumeLabel(nextVol,ordinal+1)}：${compactStructuredOutline(nextVol.outline,'volume',1200)}`:'',
    ...(goldChapterExemplar?{goldChapterExemplar}:{}),
    start,count,globalStartNumber:start,globalEndNumber:count?start+count-1:undefined,
    previousHookType,
    numberingRule:`全书章节号跨卷连续递增叠加，本卷必须从第${start}章起顺延${count?`至第${start+count-1}章`:''}，严禁在每卷重新从第1章编号！` + (previousHookType?`上一章已使用「${previousHookType}」，本章严禁连续重复该钩子类型！`:''),
    existing:existing.map((chapter,index)=>summarize(chapter,from+index,900)),
    previous,previousEnding,following:book.chapters.slice(after,after+2).map((chapter,index)=>summarize(chapter,after+index,600))};
}
function allLinkedTargets(section) {
  return worldSettingSections.map(({id})=>id).filter((id)=>id!=='outline' && id!==section);
}
function linkedSchemaHint(targets, storyMode = false) {
  if (!targets?.length) return '';
  const details=targets.map((id)=>id+'（'+sectionLabel(id)+(schemas[id]?'：records 字段为 '+schemas[id]:'：用 notes:[{name,note}]')+'）').join('；');
  if (storyMode) {
    return ' 【全栏目忠实提取】作者文案中凡是明确提到属于其他栏目的信息，必须全部忠实提取到 linked 对象对应键中（键来自 '+targets.join('/')+'），每项格式为 {notes:[{name,note}],records:[]}：'+details+'。文案中完全未提及的栏目留空，绝不凭空编造。';
  }
  return ' 【跨栏联动原则（按需极简）】仅当作者明确要求同步其他栏目，或本次改动确实新增了关键实体时，才在 linked 中少量补充对应条目（键限定为 '+targets.join('/')+'，格式 {notes:[{name,note}],records:[]}）：'+details+'。若作者只是局部修改/重写卷纲或微调单栏内容，linked 直接返回空对象 {}，严禁额外生成无关栏目拖长输出！';
}
export const outlineControlTemplates = {
  book: `## 一、【全局逻辑控制台】
- **书名 / 题材**：
- **篇幅硬预算**：目标总字数｜单章字数（3000–4000字）｜总章数｜分卷数
- **一句话卖点**：
- **叙事视角硬锁**：（如第三人称限知，严禁上帝视角提前泄密）
- **全书情绪主轴**：（压迫/拉扯 → 破局 → 反转 → 递进）
- **文风与禁用红线**：必须强化的意象与节奏 / 绝对禁用的套路与鸡汤
- **终局硬锁定**：最终收束章区间与结局状态

## 二、【核心机制、能力与关系温度天花板】
- **核心机制规则**：触发条件 / 每次调用的硬性代价结算 / 绝对禁区
- **不可违背的世界铁律**：
- **分阶段能力与关系温度天花板**：按卷锁死主角实力/资源上限，以及**核心人物关系/情感温度上限**（如：前期防备对抗→中期利益同盟→后期双向交付，严禁提前滑坡交心）

## 三、【统一标签规范】
- **章节类型**：【危机】【布局】【反杀】【揭秘】【拉扯】【过渡】
- **钩子类型与轮换锁**：危机钩 / 悬念钩 / 期待钩 / 反转钩，严禁连续 2 章相同

## 四、【分卷区间与状态跃迁锁】
- 卷名｜严格章号区间｜地理舞台｜核心主矛盾｜入卷→出卷状态跃迁｜严禁提前结束红线

## 五、【核心角色门禁与伏笔泄密红线】（与软件「角色管理/伏笔管理」同步对齐）
- **关键角色登场/退场红线**：几章前严禁实体出场 / 几章前严禁击败退场
- **核心伏笔泄密禁区**：几章前严禁出现哪些关键词或提前点破真相

## 六、【防跑偏硬红线与自检】
- 章数闭合 / 进度算式 / 代价结算 / 关系温度锁 / 信息差 / 强制停笔线`,
  volume: `# 第 X 卷《卷名》卷纲（单卷强约束逻辑控制台）

> 上游真相源：《书名》全书总纲，无缝承接上一卷终点。

---

## 一、【本卷逻辑控制台】

- **所属总纲与卷号**：《书名》｜\`第 X 卷\`
- **严格章号区间**：\`第 A – B 章\`（共 N 章｜单章 3,500–4,000 字｜本卷总字数约 X 万字）
- **核心地理舞台（空间锁）**：本卷限定地点流转路线
  - **空间红线**：\`严禁提前跨入下一卷地理舞台\`
- **本卷时间跨度（时间锁）**：精确起止时间与隐藏倒计时
- **本卷唯一核心矛盾**：反派/压迫方目标 **vs** 主角破局目标
- **本卷情绪主轴**：\`开局压迫 → 拉扯升级 → 爆发反转 → 卷末大钩子\`
- **入卷 → 出卷状态跃迁**：
  - **女主处境**：\`入卷状态\` → \`出卷状态\`
  - **男主心态**：\`入卷状态\` → \`出卷状态\`
  - **格局变更**：\`入卷格局\` → \`出卷格局\`
  - **核心信物/筹码变更**：\`入卷归属\` → \`出卷归属\`

---

## 二、【本卷能力与关系温度天花板锁】

1. **关系与情感温度上限（严禁滑坡）**：明确本卷最高情感刻度、双方底线，严禁提前交心或降智原谅。
2. **能力与设定边界锁**：主角/配角本卷可用手段上限与禁区。
3. **本卷反派天花板**：本卷最高对抗层级，明确哪些高阶势力/人物本卷绝对禁止登场。

---

## 三、【本卷阶段切片与进度锁】

### \`第一阶段\`：《阶段名》（\`第 A – X 章\`，共 M 章）
- **核心任务**：
- **关键节点锚点**：
  - \`第 A–B 章\`：具体事件与博弈
- **【第一阶段 进度锁】**：\`(X - 当前章) = 剩余章\`。严禁提前终结的剧情红线。
- **阶段收束钩子**：\`危机钩 / 悬念钩 / 期待钩 / 反转钩\`——具体钩子画面。

### \`第二阶段\`：《阶段名》（\`第 X+1 – Y 章\`，共 M 章）
- **核心任务**：
- **关键节点锚点**：
- **【第二阶段 进度锁】**：\`(Y - 当前章) = 剩余章\`。
- **阶段收束钩子**：

---

## 四、【本卷角色门禁与伏笔泄密红线】（对齐软件卡片）

### 4.1 本卷闭集角色门禁
- **出场角色**：精确标明各角色在本卷第几章登场。
- **绝对禁出角色**：后续分卷才登场的人物（全卷严禁实体登场或被未相识角色提及）。

### 4.2 本卷伏笔账本与泄密红线
| 伏笔 | 本卷操作 | 精确章号 | 表层呈现 | **泄密拦截红线** |
| :--- | :--- | :--- | :--- | :--- |
| 伏笔名 | 埋设 / 阶段回收 | \`第 X 章\` | 读者可见表象 | **本卷严禁提前点破的底层真相** |

---

## 五、【本卷防跑偏硬红线与显式自检】

1. **禁降智 / 禁圣母红线**：
2. **章数闭合自检**：\`第一阶段(M章) + 第二阶段(M章) + ... = N 章\`，100% 闭合无偏差。
3. **上下游接口自检**：本卷终点如何无缝咬合下一卷开篇。`,
  chapter: `**【类型】**：【危机 / 布局 / 反杀 / 揭秘 / 拉扯 / 过渡】

## 【逻辑控制台】
- **精确起笔锚点**：无缝紧咬上一章停笔画面/动作（严禁复述上章或莫名跳时间）
- **全部出场角色**：（注明未到登场章的禁出角色，严守角色卡性格与防备底线）
- **核心场景与时间跨度**：空间锁 + 本章精确时长（严禁无故快进）
- **核心爽点与底层博弈**：
- **关系推进**：本章结束后，关键人物间的信任/张力/敌意具体推进或恶化了哪一寸（严禁情感突变）
- **本章收益、代价与伏笔任务**：收获 + 当章必须结算的代价 + 埋设/回收伏笔

## 【所属阶段与进度自检】
- **所属阶段与算式**：本卷第 X 阶段（第 A–B 章）｜\`(B - 当前章) = 剩余章\`，严禁提前终结阶段矛盾

## 【角色信息边界与本章禁令】
- **主角已知 / 绝对未知**：
- **本章强制禁令**：
  1. 严禁……
  2. 严禁提前剧透未到回收章的伏笔或写超停笔线……

## 【剧情推演（支撑 3000–4000 字正文）】
- **[起] 切入与危机**：紧接起笔锚点切入，立刻抛出本章阻碍/试探
- **[承] 冲突升级 / 拉扯**：对手施压、信息差博弈、情绪与气氛层层加压
- **[转] 关键破局（高光 / 具象视觉镜头锚点）**：核心动作、克制对白与局势扭转
- **[合] 余波、代价与伏笔落点**：当章结算代价，自然落下关系推进与伏笔线索

## 【黄金钩子与强制停笔线】
- **钩子类型**：危机钩 / 悬念钩 / 期待钩 / 反转钩
- **精确停笔画面**：（具体到人物动作、声音或物件特写）
- **强制停笔线**：正文触及此画面必须立刻结束，严禁继续写超进度！`
};

const OUTLINE_SPEC_GUIDE =
  '【三层强约束逻辑控制台金标规范（100% 纯中文输出，严禁出现 Phase/V01/Hook/Delta/Logline/Do-NOTs/BOSS 等英文术语，严禁输出 YAML 元数据头，严禁使用 $\\rightarrow$ 或 $...$ 等任何 LaTeX 数学符号，箭头一律用纯文本 →）】' +
  '1. 全书总纲（outline，黄金体量 2200–4200 字）：严格按 6 个纯中文二级标题输出结构化 Markdown：## 一、【全局逻辑控制台】｜## 二、【核心机制、能力与关系温度天花板】｜## 三、【统一标签规范】｜## 四、【分卷区间与状态跃迁锁】（必须用 Markdown 表格列出每卷区间、舞台、主矛盾、跃迁与禁提前结束红线）｜## 五、【核心角色门禁与伏笔泄密红线】｜## 六、【防跑偏硬红线与自检】。' +
  '2. 分卷卷纲（volumes[].outline，黄金体量 2200–3800 字，严禁缩水成几百字提纲！）：必须严格对齐第一卷金标格式——开头 `# 第X卷《卷名》卷纲（单卷强约束逻辑控制台）` + `> 上游真相源`；`## 一、【本卷逻辑控制台】`（严格章号区间 / 地理舞台与空间红线 / 时间锁 / 唯一核心矛盾 / 情绪主轴 / 入卷→出卷四维状态跃迁）；`## 二、【本卷能力与关系温度天花板锁】`（情感温度上限与禁滑坡底线 / 能力边界锁 / 本卷反派天花板与禁出势力）；`## 三、【本卷阶段切片与进度锁】`（拆成 3–4 个 `### 第一阶段：《...》（第 A–B 章，共 N 章）` 子块，每块含核心任务、关键节点锚点、`【进度锁】` 算式与 `阶段收束钩子`，所有阶段章数之和必须 100% 闭合）；`## 四、【本卷角色门禁与伏笔泄密红线】`（含 `### 4.1 本卷闭集角色门禁` 标明出场章与绝对禁出角色，以及 `### 4.2 本卷伏笔账本与泄密红线` 5 列 Markdown 表格）；`## 五、【本卷防跑偏硬红线与显式自检】`（禁降智红线 + 章数闭合自检 + 上下游接口自检）。**硬铁律：绝对服从全书总纲的分卷边界，严禁把后一卷的剧情或未出场人物提前塞进本卷！**' +
  '3. 章节细纲（chapters[].outline，单章黄金体量 700–1000 字，精准支撑 3000–4000 字正文不跑偏）：必须严格使用以下 6 段纯中文结构——首行 **【类型】**：【危机/布局/反杀/揭秘/拉扯/过渡】；## 【逻辑控制台】（精确起笔锚点 / 全部出场角色与门禁校验 / 核心场景与时间跨度 / 核心爽点与底层博弈 / 关系推进 / 本章收益、代价与伏笔任务）；## 【所属阶段与进度自检】；## 【角色信息边界与本章禁令】；## 【剧情推演（支撑 3000–4000 字正文）】（用 [起] / [承] / [转] / [合] 四段写清动作与博弈）；## 【黄金钩子与强制停笔线】（钩子类型仅从 危机钩/悬念钩/期待钩/反转钩 中选 1 项 + 精确停笔画面 + 强制停笔线）。严禁连续 2 章使用相同钩子类型！';

export function goldChapterOutlinePrompt() {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧。你的任务是直接为当前这一章撰写一份**执行级、强约束、高信息密度的单章细纲（1,150–1,480 汉字）**，使其在排版层级、起笔咬合、进度算式、信息边界、剧情颗粒度与停笔线约束上 **100% 达到或超越 `goldChapterExemplar`（本书金标章纲样本）的水准**，精准支撑 3,500–4,000 字正文绝不跑偏！',
    '【输出格式最高铁律】：',
    '1. **直接输出纯中文 Markdown 文本**！严禁输出 JSON、严禁包裹 ```markdown 代码块、严禁输出任何寒暄或解释！',
    '2. **100% 纯中文纯净排版**：严禁出现任何英文术语（如 BOSS / 大BOSS / Phase / V01 / Hook / Delta / Logline / Do-NOTs），严禁使用任何 LaTeX 数学符号（如 $\\rightarrow$、$...$、\\times），箭头一律用纯文本 `→`！',
    '3. **首行必须标明章名**（四字·四字或精炼中文章名，不带「第X章」前缀）：',
    '   `【章名】：xxxx·xxxx`',
    '4. **紧接着必须严格按以下 6 个纯中文区块与 Markdown 列表格式输出（严禁把 `- **字段名**：` 退化成无列表纯文本 `【字段名】：`！）**：',
    '',
    '**【类型】**：【危机 / 布局 / 反杀 / 揭秘 / 拉扯 / 过渡】（只选 1 个主类型）',
    '',
    '## 【逻辑控制台】',
    '- **精确起笔锚点**：必须无缝紧咬 `previousChapter`（上一章）的精确停笔画面、台词或物件特写切入（严禁跳过上一卷/上一章已发生的结局，严禁重演前卷已演完的桥段，严禁无故跳时间）！',
    '- **全部出场角色**：列出本章所有出场人物，并紧跟 `*门禁校验*：...` 写清哪些未到登场章或属于后卷的角色**本章严禁出场**。',
    '- **核心场景与时间跨度**：写清地点流转（用 `→` 连接）与精确时间跨度（如「入夜至次日黎明，约三个时辰」）。',
    '- **核心爽点与底层博弈**：写透双方各自的筹码、压迫手段与反制智慧（45–90 字）。',
    '- **关系推进**：写清本章结束后，关键人物间的信任/戒备/张力/敌意从什么状态精确推进或恶化到什么状态（用 `→` 连接，严禁越过本卷关系温度天花板）。',
    '- **本章收益、代价与伏笔任务**：分清「收益」「当章必须结算的代价」「埋设或回收的伏笔番号与内容」（60–110 字）。',
    '',
    '## 【所属阶段与进度自检】',
    '- **所属阶段与算式**：必须严格对齐 `volumeOutline` 中的对应阶段，写成 `` `第X卷·第Y阶段（第 A–B 章）`｜`(B - 当前章号) = 剩余章` ``，并明确写出「本阶段结束前严禁提前写出的事件」。',
    '',
    '## 【角色信息边界与本章禁令】',
    '- **已知 / 绝对未知**：明确写出主角（及关键对手）截至本章**已知什么**、**绝对未知什么**（严禁上帝视角）。',
    '- **本章强制禁令**：必须用编号 `1. ... 2. ... 3. ...` 列出 **3 条具体可执行红线**（含不准降智/不准提前剧透伏笔/不准写超停笔线）。',
    '',
    '## 【剧情推演（支撑 3,500–4,000 字正文）】',
    '- **[起] 四字小标题**：（95–150 字）紧接起笔锚点，写清环境、动作、物件细节与立即抛出的障碍/试探。',
    '- **[承] 四字小标题**：（100–160 字）写透对手施压、信息差博弈、关键对白锋芒与气氛层层加压。',
    '- **[转] 四字小标题**：（110–170 字）写透核心反制/危机爆发/关键发现，必须包含至少 1 个具象视觉镜头或物件特写。',
    '- **[合] 四字小标题**：（95–150 字）写清余波收束、当章代价落地、关系推进落点，自然过渡到章尾钩子。',
    '',
    '## 【黄金钩子与强制停笔线】',
    '- **钩子类型**：必须从 `危机钩 / 悬念钩 / 期待钩 / 反转钩` 中严格选择 1 项，且**绝对禁止与 `forbiddenHookType`（上一章刚用过的钩子类型）重复**！',
    '- **精确停笔画面**：（45–90 字）具体到人物动作、眼神、声响或物件特写的电影级定格画面。',
    '- **强制停笔线**：明确写「正文写到……即止，严禁提前写出下一章……剧情！」。',
    '',
    '【最高忠实铁律】：`goldChapterExemplar` 仅用于 100% 对标格式、颗粒度、排版与字数（**1,150–1,480 字**），绝不可照抄样本旧剧情！本章剧情必须 100% 紧扣 `volumeOutline`（本卷卷纲）分配给本章的阶段任务，并与 `previousChapter`（上一章停笔画面）严丝合缝衔接！'
  ].join('\n');
}

export function goldChapterOutlineContext(book, volumeId, chapterNumber, { totalInVolume = 0, volStartNumber = 1, userPrompt = '', existingChapter = null } = {}) {
  const vols = book?.volumes || [];
  const volIdx = vols.findIndex((v) => v.id === volumeId);
  const vol = vols[volIdx] || null;
  const volOrd = volIdx >= 0 ? volIdx + 1 : 1;
  const prevVol = volIdx > 0 ? vols[volIdx - 1] : null;
  const nextVol = volIdx >= 0 && volIdx + 1 < vols.length ? vols[volIdx + 1] : null;
  const chs = book?.chapters || [];
  const prevCh = chapterNumber >= 2 ? chs[chapterNumber - 2] : null;
  const prev2Ch = chapterNumber >= 3 ? chs[chapterNumber - 3] : null;
  const nextCh = chs[chapterNumber] || null;
  const prevHookMatch = sanitizeOutlineText(prevCh?.outline || '').match(/(?:钩子类型|类型)\*{0,2}[：:]\s*\*{0,2}\s*(危机钩|悬念钩|期待钩|反转钩)/)
    || sanitizeOutlineText(prevCh?.outline || '').match(/(危机钩|悬念钩|期待钩|反转钩)/);
  const forbiddenHookType = prevHookMatch ? prevHookMatch[1] : '';

  // Earlier chapters already written in this same volume (concise rolling progress map so never repeats!)
  const earlierInVol = chs
    .slice(Math.max(0, volStartNumber - 1), Math.max(0, chapterNumber - 1))
    .filter((c) => c.volume === volumeId)
    .slice(-8)
    .map((c) => {
      const n = chs.indexOf(c) + 1;
      return `第${n}章《${cleanChapterTitle(c.title)}》：${compactStructuredOutline(c.outline, 'chapter', 130)}`;
    });

  const goldChapterExemplar = pickGoldChapterExemplar(book, existingChapter?.id || '');
  const peopleById = new Map((book.characters || []).map((c) => [c.id, c.name]));
  const chapterById = new Map(chs.map((c, i) => [c.id, `第${i + 1}章·${cleanChapterTitle(c.title)}`]));

  return JSON.stringify({
    bookTitle: book.title,
    genre: book.settings?.genre || '',
    perspective: book.settings?.perspective || '',
    targetChapter: {
      number: chapterNumber,
      volumeLabel: volumeLabel(vol, volOrd),
      volumeRangeHint: totalInVolume ? `本卷共 ${totalInVolume} 章（第 ${volStartNumber}–${volStartNumber + totalInVolume - 1} 章），当前正在写第 ${chapterNumber} 章（本卷第 ${chapterNumber - volStartNumber + 1} / ${totalInVolume} 章）` : `当前正在写第 ${chapterNumber} 章`,
      existingTitle: existingChapter ? cleanChapterTitle(existingChapter.title) : '',
      existingOutline: existingChapter ? sanitizeOutlineText(existingChapter.outline || '').slice(0, 600) : ''
    },
    forbiddenHookType: forbiddenHookType || '（首章无禁选，从 危机钩/悬念钩/期待钩/反转钩 中选 1 项）',
    authorPrompt: String(userPrompt || '').trim() || `请严格按本卷卷纲与上一章停笔画面，撰写第 ${chapterNumber} 章 1,150–1,480 字执行级强约束纯中文章纲。`,
    volumeOutline: sanitizeOutlineText(vol?.outline || '').slice(0, 5200),
    previousVolumeSummary: prevVol ? `${volumeLabel(prevVol, volOrd - 1)}：${compactStructuredOutline(prevVol.outline || '', 'volume', 700)}` : '',
    nextVolumeBoundary: nextVol ? `${volumeLabel(nextVol, volOrd + 1)}（下卷内容，本卷严禁提前写出）：${compactStructuredOutline(nextVol.outline || '', 'volume', 400)}` : '',
    previousChapter: prevCh ? {
      number: chapterNumber - 1,
      title: cleanChapterTitle(prevCh.title),
      outline: sanitizeOutlineText(prevCh.outline || '').slice(0, 1600),
      proseEnding: prevCh.html ? plain(prevCh.html).slice(-900) : ''
    } : null,
    twoChaptersAgo: prev2Ch ? {
      number: chapterNumber - 2,
      title: cleanChapterTitle(prev2Ch.title),
      summary: compactStructuredOutline(prev2Ch.outline || '', 'chapter', 240)
    } : null,
    earlierChaptersInThisVolume: earlierInVol,
    followingChapterHint: nextCh && nextCh.volume === volumeId && nextCh.outline?.trim()
      ? { number: chapterNumber + 1, title: cleanChapterTitle(nextCh.title), summary: compactStructuredOutline(nextCh.outline, 'chapter', 240) }
      : null,
    goldChapterExemplar,
    characters: (book.characters || []).slice(0, 28).map((c) => {
      const activeSchemes = (Array.isArray(c.schemes) ? c.schemes : []).filter((s) => s.status === '准奏').slice(0, 2).map((s) => s.content.slice(0, 65));
      return {
        name: c.name, role: c.role || '', status: c.status || '在世', faction: c.faction || '',
        ...(c.exitChapter ? { exitChapter: chapterById.get(c.exitChapter) || c.exitChapter } : {}),
        note: text(c.note, 55),
        ...(activeSchemes.length ? { activeSchemes } : {})
      };
    }),
    relations: (book.relations || []).slice(0, 18).map((r) => ({
      from: peopleById.get(r.from) || r.from, to: peopleById.get(r.to) || r.to, type: r.type, note: text(r.note, 45)
    })),
    foreshadows: (book.foreshadows || []).slice(0, 14).map((f) => ({
      title: f.title, state: f.state, note: text(f.note, 70)
    })),
    recalledPastDetails: (() => {
      const anchor = book.chapters[chapterNumber - 1] || { id: '', title: `第${chapterNumber}章`, outline: userPrompt || '' };
      const r = recallBookMemory(book, anchor, { userPrompt: `${userPrompt || ''}\n${text(vol?.outline, 320)}`, topK: 4, maxTotalChars: 1200, excludeRecentCount: 2 });
      return r.promptEntries.length ? r.promptEntries : undefined;
    })(),
    places: (book.places || []).slice(0, 30).map((p) => p.name)
  });
}

export function parseGoldChapterMarkdown(rawMd, fallbackTitle = '') {
  const clean = sanitizeOutlineText(rawMd || '');
  let title = '';
  let body = clean;
  const titleLine = clean.match(/^(?:#{1,3}\s*)?(?:\*{0,2})(?:【章名】|章名|标题)(?:\*{0,2})\s*[：:]\s*([^\n]+)\n?/);
  if (titleLine) {
    title = cleanChapterTitle(titleLine[1].replace(/[`*《》「」]/g, '').trim());
    body = clean.slice(titleLine[0].length).trim();
  } else {
    const h1 = clean.match(/^#\s*(?:第\s*\d+\s*章[·・\s：:-]*)?([^\n]+)\n?/);
    if (h1 && !/【逻辑控制台】|【类型】/.test(h1[1])) {
      title = cleanChapterTitle(h1[1].replace(/[`*《》「」]/g, '').trim());
      body = clean.slice(h1[0].length).trim();
    }
  }
  return {
    title: title || cleanChapterTitle(fallbackTitle) || '未命名章节',
    outline: body
  };
}

export function auditChapterOutlineQuality(rawMd, { forbiddenHookType = '', minChars = 980 } = {}) {
  const { outline } = parseGoldChapterMarkdown(rawMd);
  const chars = [...outline.replace(/\s+/g, '')].length;
  const issues = [];
  if (chars < minChars) issues.push(`当前有效字数仅 ${chars} 字，低于金标体量（要求 1,150–1,480 汉字）`);
  const reqBlocks = [
    ['**【类型】**', /\*\*【类型】\*\*/],
    ['## 【逻辑控制台】', /##\s*【逻辑控制台】/],
    ['## 【所属阶段与进度自检】', /##\s*【所属阶段与进度自检】/],
    ['## 【角色信息边界与本章禁令】', /##\s*【角色信息边界与本章禁令】/],
    ['## 【剧情推演】', /##\s*【剧情推演/],
    ['## 【黄金钩子与强制停笔线】', /##\s*【黄金钩子与强制停笔线】/]
  ];
  for (const [label, rx] of reqBlocks) {
    if (!rx.test(outline)) issues.push(`缺少标准区块「${label}」`);
  }
  if (!/-\s*\*\*精确起笔锚点\*\*/.test(outline)) {
    issues.push('逻辑控制台未使用标准 Markdown 列表格式（必须用「- **精确起笔锚点**：」「- **全部出场角色**：」等带项目符号加粗格式，严禁退化成纯文本【起笔锚点】：）');
  }
  if (!/\(\s*\d+\s*-\s*\d+\s*\)\s*=/.test(outline)) {
    issues.push('所属阶段与进度自检缺少真实算式「(B - 当前章号) = 剩余章」');
  }
  if (!/已知/.test(outline) || !/(?:绝对未知|未知)/.test(outline)) {
    issues.push('角色信息边界缺少「已知 / 绝对未知」明确切分');
  }
  const acts = outline.match(/-\s*\*\*\[(?:起|承|转|合)\][^*]*\*\*/g) || [];
  if (acts.length < 4) {
    issues.push('剧情推演缺少带四字小标题的 4 段标准格式「- **[起] 小标题**：」「- **[承] 小标题**：」「- **[转] 小标题**：」「- **[合] 小标题**：」');
  }
  const hookMatch = outline.match(/-\s*\*\*(?:钩子类型|类型)\*\*[：:]\s*\*{0,2}\s*(危机钩|悬念钩|期待钩|反转钩)/);
  const hookType = hookMatch ? hookMatch[1] : '';
  if (!hookType) {
    issues.push('黄金钩子未使用标准格式「- **钩子类型**：危机钩 / 悬念钩 / 期待钩 / 反转钩」');
  } else if (forbiddenHookType && hookType === forbiddenHookType) {
    issues.push(`本章钩子「${hookType}」与上一章重复！必须改换为其余 3 种钩子类型之一`);
  }
  if (/\b(?:Phase|V0\d|Hook|Delta|Logline|BOSS)\b/i.test(outline)) {
    issues.push('混入了英文术语（如 BOSS / Phase / Hook），必须 100% 纯中文输出');
  }
  return { ok: issues.length === 0, chars, hookType, issues };
}

export function polishChapterOutlinePrompt(issues = []) {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧兼质量总监。上一版单章细纲初稿（draftOutline）未达到本书第一、二卷金标章纲（goldChapterExemplar）的执行级标准，存在以下必须立刻修正的硬伤：',
    ...issues.map((item, i) => `${i + 1}. ${item}`),
    '现在请你**完全忠实于 volumeOutline（本卷卷纲）与 previousChapter（上一章停笔画面）**，将本章细纲重写深化至 **1,200–1,480 汉字**！',
    '硬性要求：',
    '1. **直接输出最终版纯中文 Markdown**（首行 `【章名】：xxxx·xxxx`，严禁输出 JSON、严禁包裹代码块、严禁写修改说明或寒暄）。',
    '2. **100% 严格对齐 6 大区块与 `- **字段名**：` 列表排版**，四段剧情推演用 `- **[起] 四字小标题**：` / `[承]` / `[转]` / `[合]` 每段写透 100–150 字具象动作、对白锋芒与视觉镜头！',
    '3. 严禁混入英文术语（如 BOSS / Phase / Hook）或 LaTeX 符号（箭头统一用 →），钩子类型必须避开 `forbiddenHookType`。'
  ].join('\n');
}

export function chapterOutlineDeepenPrompt() {
  return goldChapterOutlinePrompt();
}

export function chapterOutlineDeepenContext(book, chapter) {
  const chIdx = (book.chapters || []).findIndex((c) => c.id === chapter.id);
  const volId = chapter.volume || book.volumes?.[0]?.id || '';
  const volChapters = (book.chapters || []).filter((c) => c.volume === volId);
  const volStart = volChapters.length ? (book.chapters || []).indexOf(volChapters[0]) + 1 : (chIdx + 1);
  return goldChapterOutlineContext(book, volId, chIdx + 1, {
    totalInVolume: volChapters.length,
    volStartNumber: volStart,
    existingChapter: chapter,
    userPrompt: `请保留本章原定核心剧情意图，严格对照本卷卷纲与上一章停笔画面，将第 ${chIdx + 1} 章深化升级为 1,200–1,480 字执行级强约束金标章纲。`
  });
}

export function sanitizeOutlineText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/^```(?:markdown|md)?\s*\r?\n/i, '')
    .replace(/\r?\n```\s*$/i, '')
    .replace(/\$\s*\\rightarrow\s*\$/g, '→')
    .replace(/\$\s*\\leftarrow\s*\$/g, '←')
    .replace(/\$\s*\\leftrightarrow\s*\$/g, '↔')
    .replace(/\$\s*\\Rightarrow\s*\$/g, '⇒')
    .replace(/\$\s*\\times\s*\$/g, '×')
    .replace(/\$\s*\\le\s*\$/g, '≤')
    .replace(/\$\s*\\ge\s*\$/g, '≥')
    .replace(/\\rightarrow/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\leftrightarrow/g, '↔')
    .replace(/\\Rightarrow/g, '⇒')
    .replace(/\\times/g, '×')
    .replace(/\$([^$\n]{1,24})\$/g, '$1')
    .replace(/\\r\\n|\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/^(\s*\d+\.\s*)\d+\.\s+/gm, '$1')
    .trim();
}

export function detectChapterOutlineBatchRequest(book, prompt, volumeTarget = '', countTarget = undefined) {
  if (!book?.volumes?.length) return null;
  const makeListResult = (chapterNumbers, forcedVolId = '') => {
    const cleanNums = [...new Set(chapterNumbers.filter((n) => Number.isSafeInteger(n) && n >= 1))].sort((a, b) => a - b);
    if (!cleanNums.length || cleanNums.length > 60) return null;
    const firstNum = cleanNums[0];
    const chAtFirst = book.chapters[firstNum - 1];
    const targetVolId = forcedVolId || chAtFirst?.volume || book.volumes.at(-1)?.id;
    const resolvedOrd = book.volumes.findIndex((v) => v.id === targetVolId) + 1;
    if (!targetVolId || resolvedOrd < 1) return null;
    const volChs = book.chapters.filter((c) => c.volume === targetVolId);
    const firstInVol = volChs.length ? book.chapters.indexOf(volChs[0]) + 1 : firstNum;
    return {
      volumeId: targetVolId,
      ordinal: resolvedOrd,
      start: firstNum,
      count: cleanNums.length,
      chapterNumbers: cleanNums,
      offset: Math.max(0, firstNum - firstInVol)
    };
  };

  // Case 1: Explicit volume + count from the "按卷纲拆章" control
  if (volumeTarget && Number(countTarget) >= 1) {
    const scope = volumeOutlineScope(book, volumeTarget, Number(countTarget));
    if (scope && scope.volume) {
      const nums = Array.from({ length: Number(countTarget) }, (_, i) => scope.start + i);
      return {
        volumeId: scope.volume.id,
        ordinal: scope.ordinal,
        start: scope.start,
        count: Number(countTarget),
        chapterNumbers: nums,
        offset: scope.offset || 0
      };
    }
  }
  const input = String(prompt || '').normalize('NFKC').trim();
  if (!input || input.length > 420) return null;
  // Don't hijack insert-between or delete requests — let the JSON editor handle structural splice/delete
  if (/插入|删除|删掉|移除/.test(input)) return null;
  // Must mention chapters (章纲 / 细纲 / 章节 / 拆章 / 第X章 / X章 / X、Y章 / 重写47到48)
  const mentionsChapters = /(?:章纲|细纲|章节|拆章|拆成|拆解|分章|(?:第\s*)?[0-9零〇一二两三四五六七八九十百]+\s*(?:[、，,\s和与跟及至到~～—–-]\s*(?:第\s*)?[0-9零〇一二两三四五六七八九十百]+\s*)*章|(?:重写|重新写|重新生成|改写|生成)\s*(?:第\s*)?\d+\s*(?:[、，,\s和与跟及至到~～—–-]\s*(?:第\s*)?\d+)+)/.test(input);
  if (!mentionsChapters) return null;

  // Ignore references like "参考第一卷" / "按第一卷标准" / "照第1卷"
  const volRx = new RegExp('(?:第\\s*(' + numeral + ')\\s*卷|卷\\s*(' + numeral + '))', 'g');
  const explicitVol = input.match(new RegExp('(?:生成|写|重写|重新写|改写|重构|完善|深化|扩写|更新|优化|拆|把)\\s*(?:第\\s*(' + numeral + ')\\s*卷|卷\\s*(' + numeral + '))'));
  let ord = outlineNumber(explicitVol?.[1] || explicitVol?.[2]);
  if (!ord) {
    const nonRef = [...input.matchAll(volRx)]
      .filter(({ index }) => !/(?:参考|按|照|对标|像|比照|承接|接上|对齐|模仿)\s*$/.test(input.slice(Math.max(0, index - 10), index)))
      .map((m) => outlineNumber(m[1] || m[2]))
      .filter(Boolean);
    ord = nonRef[0] || 0;
  }
  const forcedVolId = ord && ord >= 1 && ord <= book.volumes.length ? book.volumes[ord - 1].id : '';

  const isReferenceAt = (index) => /(?:参考|按|照|对标|像|比照|承接|接上|对齐|根据|依据|沿用)\s*$/.test(input.slice(Math.max(0, index - 12), index));

  // Case 2: Explicit range (e.g. "第44到48章", "47-48章", "47~50章", "第47至第50章")
  const rangeRx = new RegExp('(?:第\\s*)?(' + numeral + ')\\s*(?:章\\s*)?[至到~～—–-]\\s*(?:第\\s*)?(' + numeral + ')\\s*章?', 'g');
  for (const m of input.matchAll(rangeRx)) {
    if (isReferenceAt(m.index)) continue;
    // Avoid matching volume ranges like "第1-2卷"
    if (/^\s*卷/.test(input.slice(m.index + m[0].length))) continue;
    const start = outlineNumber(m[1]);
    const end = outlineNumber(m[2]);
    if (start >= 1 && end >= start && end - start + 1 <= 60) {
      const nums = Array.from({ length: end - start + 1 }, (_, i) => start + i);
      return makeListResult(nums, forcedVolId);
    }
  }

  // Case 3: Comma / 顿号 / 和 / 与 / space separated list of chapters (e.g. "重新写47，48章章纲", "重写第44、47、48章", "重写47和48章", "重写47 48章")
  const listRx = new RegExp('(?:第\\s*)?(' + numeral + ')\\s*章?(?:(?:\\s*[、，,和与跟及]\\s*|\\s+)(?:第\\s*)?(' + numeral + ')\\s*章?)+', 'g');
  for (const m of input.matchAll(listRx)) {
    if (isReferenceAt(m.index)) continue;
    if (/^\s*卷/.test(input.slice(m.index + m[0].length))) continue;
    const nums = [...m[0].matchAll(new RegExp(numeral, 'g'))].map((x) => outlineNumber(x[0])).filter((n) => n >= 1);
    if (nums.length >= 2) {
      return makeListResult(nums, forcedVolId);
    }
  }

  // Case 4: Count phrase on a specific volume (e.g. "把第三卷拆20章" / "第三卷生成10章")
  const countM = input.match(new RegExp('(?:拆|拆成|拆出|拆解|生成|写|共|重写|重新写)\\s*(' + numeral + ')\\s*章'));
  if (forcedVolId && countM) {
    const explicitCount = outlineNumber(countM[1]);
    if (explicitCount >= 1 && explicitCount <= 60) {
      const start = inferVolumeChapterStart(book, ord);
      const nums = Array.from({ length: explicitCount }, (_, i) => start + i);
      return makeListResult(nums, forcedVolId);
    }
  }

  // Case 5: Single chapter (with or without "第", e.g. "重新写第45章章纲" or "重新写45章章纲")
  const singleRx = new RegExp('(?:第\\s*)?(' + numeral + ')\\s*章', 'g');
  for (const m of input.matchAll(singleRx)) {
    if (isReferenceAt(m.index)) continue;
    // Skip pure count phrases like "拆5章" / "写5章" when a volume is explicitly given
    if (forcedVolId && /(?:拆|拆成|拆出|拆解|共)\s*$/.test(input.slice(Math.max(0, m.index - 4), m.index))) continue;
    const num = outlineNumber(m[1]);
    if (num >= 1) {
      return makeListResult([num], forcedVolId);
    }
  }

  // Case 6: Volume-level chapter rewrite without explicit chapter numbers (e.g. "重写第三卷章纲")
  if (forcedVolId) {
    const existingVolChs = book.chapters.filter((c) => c.volume === forcedVolId);
    const count = existingVolChs.length || 8;
    const start = inferVolumeChapterStart(book, ord);
    const nums = Array.from({ length: count }, (_, i) => start + i);
    return makeListResult(nums, forcedVolId);
  }

  return null;
}

export function detectSingleVolumeOutlineRequest(book, prompt, volumeTarget = '', countTarget = undefined) {
  if (countTarget) return null;
  const input = String(prompt || '').normalize('NFKC').trim();
  if (volumeTarget && (!input || !/(?:拆章|拆成|分章|细纲|章节|第\s*[0-9一二三四五六七八九十]+\s*章)/.test(input))) {
    const ord = (book?.volumes || []).findIndex((v) => v.id === volumeTarget) + 1;
    if (ord >= 1) return { ordinal: ord, volume: book.volumes[ord - 1] };
  }
  if (!input || input.length > 360) return null;
  // Must ask about volume outline (卷纲) and NOT ask to split chapters (拆章/拆N章/章纲/第X章)
  if (!/卷纲/.test(input)) return null;
  if (/(?:拆章|拆成|拆解|拆\s*[0-9零〇一二两三四五六七八九十百]+\s*章|分章|章纲|细纲|生成章节|重写章节|第\s*[0-9零〇一二两三四五六七八九十百]+\s*章)/.test(input)) return null;
  const volRx = new RegExp('(?:第\\s*(' + numeral + ')\\s*卷|卷\\s*(' + numeral + '))', 'g');
  const matches = [...input.matchAll(volRx)].map((m) => outlineNumber(m[1] || m[2])).filter(Boolean);
  const explicitMatch = input.match(new RegExp('(?:生成|写|重写|改写|重构|完善|深化|扩写|更新|优化|升级)\\s*(?:第\\s*(' + numeral + ')\\s*卷|卷\\s*(' + numeral + '))'));
  let ord = outlineNumber(explicitMatch?.[1] || explicitMatch?.[2]);
  if (!ord) {
    // Filter out references like "参考第一卷" / "按卷一标准"
    const nonRef = [...input.matchAll(volRx)]
      .filter(({ index }) => !/(?:参考|按|照|对标|像|比照|承接|接上)\s*$/.test(input.slice(Math.max(0, index - 8), index)))
      .map((m) => outlineNumber(m[1] || m[2]))
      .filter(Boolean);
    ord = nonRef[0] || (matches.length === 1 ? matches[0] : 0);
  }
  if (!ord) {
    const namedIdx = (book?.volumes || []).findIndex((v) => v.title?.length > 1 && input.includes(v.title));
    if (namedIdx >= 0) ord = namedIdx + 1;
  }
  if (!ord || ord < 1 || ord > (book?.volumes?.length || 0)) return null;
  return { ordinal: ord, volume: book.volumes[ord - 1] };
}

function pickGoldVolumeExemplar(book, excludeOrdinal = 0) {
  const vols = book?.volumes || [];
  let best = null;
  let bestScore = 0;
  for (let i = 0; i < vols.length; i++) {
    if (i + 1 === excludeOrdinal) continue;
    const out = sanitizeOutlineText(vols[i]?.outline || '');
    const chars = [...out.replace(/\s+/g, '')].length;
    if (chars < 2400) continue;
    let score = Math.min(chars, 4600);
    if (out.includes('【本卷逻辑控制台】')) score += 600;
    if (out.includes('【本卷阶段切片与进度锁】')) score += 600;
    if (out.includes('【本卷角色门禁与伏笔泄密红线】')) score += 600;
    if (/\(\s*\d+\s*-\s*当前章\s*\)/.test(out)) score += 500;
    if (/\|[^\n]+\|[^\n]+\|[^\n]+\|/.test(out)) score += 400;
    if (score > bestScore) {
      bestScore = score;
      best = { ordinal: i + 1, label: volumeLabel(vols[i], i + 1), outline: out.slice(0, 3200) };
    }
  }
  return best;
}

function inferVolumeChapterStart(book, ordinal) {
  const vols = book?.volumes || [];
  const chs = book?.chapters || [];
  const targetVol = vols[ordinal - 1];
  const ownChs = targetVol ? chs.filter((c) => c.volume === targetVol.id) : [];
  if (ownChs.length) return chs.indexOf(ownChs[0]) + 1;
  const earlierIds = new Set(vols.slice(0, ordinal - 1).map((v) => v.id));
  const lastEarlier = chs.findLastIndex((c) => earlierIds.has(c.volume));
  if (lastEarlier >= 0) return lastEarlier + 2;
  // Fallback: inspect previous volume outline's ending chapter number
  const prevOut = vols[ordinal - 2]?.outline || '';
  const m = prevOut.match(/第\s*\d+\s*[–—\-~～]\s*(\d+)\s*章/);
  return m ? Number(m[1]) + 1 : 1;
}

export function goldVolumeOutlinePrompt() {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧。你的任务是直接撰写一份**执行级、强约束、高信息密度的单卷卷纲（3,600–5,200 汉字）**，使其质量、结构颗粒度、逻辑密度和字数 100% 达到或超越 `goldStandardExemplar`（本书金标样本卷纲）的水平！',
    '【输出格式最高铁律】：',
    '1. **直接输出纯中文 Markdown 文本**！严禁输出 JSON、严禁包裹 ```markdown 代码块、严禁在正文前后写任何寒暄或解释！',
    '2. **100% 纯中文纯净排版**：严禁出现任何英文术语（Phase / V01 / Hook / Delta / Logline / Do-NOTs / BOSS），严禁出现任何 LaTeX 数学符号（如 $\\rightarrow$、$...$、\\times），所有箭头一律用纯文本 `→`，乘号用 `×`！',
    '3. **硬字数与密度底线（绝不缩水敷衍）**：全篇必须写足 **3,600–5,200 汉字**！每一小节都必须写到「拿去就能直接拆成 18–26 章执行级细纲且绝不跑偏」的颗粒度，绝不允许用空洞口号敷衍！',
    '【必须严格对齐以下 5 大核心结构（与金标样本完全一致）】：',
    '- **标题与上游真相源**：`# 第X卷《卷名》卷纲（单卷强约束逻辑控制台）` + `> 上游真相源：《书名》全书总纲，紧接上一卷终点（必须点明上一卷最终章的核心结局与遗留钩子，严禁跳过上一卷直接回溯更早的分卷！）`。',
    '- **`## 一、【本卷逻辑控制台】`**：必须逐项写透「所属总纲与卷号」「严格章号区间（严格遵守 `plannedChapterGuidance` 给出的起始章号与总纲拟定章数，严禁私自缩水成 10–12 章！）」「核心地理舞台（空间锁）+ 空间红线」「本卷时间跨度（时间锁，含隐藏倒计时）」「本卷唯一核心矛盾（压迫方具体手段 **vs** 主角具体破局策略）」「本卷情绪主轴（至少 5 段递进节点，用 → 连接）」「入卷 → 出卷状态跃迁（分列 女主处境 / 男主心态 / 阵营格局 / 核心信物与筹码 四条子项，每条必须写成 `入卷状态 → 出卷状态`）」。',
    '- **`## 二、【本卷能力与关系温度天花板锁】`**：必须分项写透「关系与情感温度上限（严禁滑坡，写清最高情感刻度、双方各自底线、哪几章允许短暂破防但绝不越线）」「能力与设定边界锁（写清主角与关键配角本卷可用手段上限与绝对禁区）」「本卷反派天花板与禁出层级（明确最高对抗对手是谁、后续哪几卷的更高层势力/人物本卷绝对禁出）」。',
    '- **`## 三、【本卷阶段切片与进度锁】`（全篇最核心血肉，占全文 45% 以上！）**：',
    '  - 根据总纲章数切分为 **4 个完整阶段**（如 `4 + 5 + 5 + 4` 或 `5 + 5 + 5 + 5`，各阶段章数之和必须 100% 等于本卷总章数！）。',
    '  - 每个阶段标题格式：`### 第一阶段：《四至八字阶段名》（第 A–B 章，共 M 章）`。',
    '  - 每个阶段内部必须包含：',
    '    1. **核心任务**（60–110 字，说清本阶段剧情主推进、人物博弈与情感/局势转折）；',
    '    2. **关键节点锚点**（**必须按具体章号分组列出 3–4 条子项**，如 `- 第 44–45 章：... → ...`、`- 第 46–47 章：... → ...`，写清具体场景、动作、计谋、反杀与伏笔番号，严禁只写 1 行笼统概括！）；',
    '    3. **【第X阶段 进度锁】**：必须写清精确倒计时算式 `(B - 当前章) = 剩余章`，并列出 2–3 条「第 B 章前严禁发生什么」的硬性红线！**绝对禁止写「冲突强度 100%」「身份危机 100%」「社会地位 100%」这类毫无执行力的假进度锁！**',
    '    4. **阶段收束钩子**：必须写明钩子类型（`危机钩 / 悬念钩 / 期待钩 / 反转钩` 四选一）+ 40–80 字具象停笔画面。',
    '- **`## 四、【本卷角色门禁与伏笔泄密红线】（对齐软件卡片）`**：',
    '  - `### 4.1 本卷闭集角色门禁`：分为「核心主线人物（注明本卷定位与登场章）」「本卷关键新登场/回归配角（精确标明第几章登场、不可提前出场）」「绝对禁出角色（点名后续卷才登场的人物，全卷严禁出场或提前相识）」。',
    '  - `### 4.2 本卷伏笔账本与泄密红线`：必须输出 **5 列 Markdown 表格**（`| 伏笔 | 本卷操作 | 精确章号 | 表层呈现 | 泄密拦截红线 |`），列出 5–8 条本卷承接、埋设或阶段回收的核心伏笔。',
    '- **`## 五、【本卷防跑偏硬红线与显式自检】`**：必须分 4–5 条写透「禁降智/禁圣母/禁提前滑坡红线」「角色生死红线（严禁写死总纲保护角色）」「章数闭合算式自检（`第一阶段(M章) + 第二阶段(M章) + ... = N 章`）」「上下游接口自检（明确如何咬住上一卷末章，以及本卷终点如何无缝交棒给下一卷开篇）」。',
    '【最高忠实红线】：`goldStandardExemplar` 仅用于对标**结构、密度、锚点颗粒度与字数**，绝对禁止照抄样本中的旧卷剧情！所有剧情、人物、地名与伏笔必须 100% 忠实于 `masterOutline`（全书总纲）、`previousVolume`（上一卷真实终局）与 `authorPrompt`（作者要求）！'
  ].join('\n');
}

export function goldVolumeOutlineContext(book, ordinal, userPrompt = '') {
  const vols = book?.volumes || [];
  const targetVol = vols[ordinal - 1];
  const prevVol = ordinal > 1 ? vols[ordinal - 2] : null;
  const nextVol = vols[ordinal] || null;
  const startChapter = inferVolumeChapterStart(book, ordinal);

  const masterLore = (book.lore || []).find((l) => /全书总纲/.test(l.name || '') && (l.note || '').length > 400)
    || (book.lore || []).find((l) => l.guideOutline && !l.guideScope);
  const masterText = sanitizeOutlineText(masterLore?.note || '');
  // Extract this volume's exact row from the master outline if present
  const cnOrd = cn(ordinal);
  const masterRow = masterText.split('\n').find((line) =>
    line.includes(`第${cnOrd}卷`) || line.includes(`第 ${cnOrd} 卷`) || (targetVol?.title && line.includes(targetVol.title.slice(0, 4)))
  ) || '';
  const planCountMatch = masterRow.match(/拟\s*(\d+)\s*[–—\-~～]\s*(\d+)\s*章|已拆\s*(\d+)\s*章|共\s*(\d+)\s*章/);
  let recommendedCount = 20;
  if (planCountMatch) {
    if (planCountMatch[1] && planCountMatch[2]) recommendedCount = Math.round((Number(planCountMatch[1]) + Number(planCountMatch[2])) / 2);
    else recommendedCount = Number(planCountMatch[3] || planCountMatch[4]) || 20;
  }
  const plannedChapterGuidance = `全书连续章号必须从「第 ${startChapter} 章」起顺延；总纲本卷规划行：${masterRow || '未标明，默认 18–22 章'}。建议本卷严格规划为「第 ${startChapter}–${startChapter + recommendedCount - 1} 章（共 ${recommendedCount} 章）」，拆为 4 个阶段，严禁缩水为 10–14 章！`;

  const prevTailChapters = prevVol
    ? (book.chapters || [])
        .map((c, i) => ({ number: i + 1, title: cleanChapterTitle(c.title), volume: c.volume, outline: c.outline }))
        .filter((c) => c.volume === prevVol.id)
        .slice(-3)
        .map((c) => ({ number: c.number, title: c.title, outline: compactStructuredOutline(c.outline, 'chapter', 360) }))
    : [];

  const exemplar = pickGoldVolumeExemplar(book, ordinal);
  const peopleById = new Map((book.characters || []).map((c) => [c.id, c.name]));
  const chapterById = new Map((book.chapters || []).map((c, i) => [c.id, `第${i + 1}章·${cleanChapterTitle(c.title)}`]));

  return JSON.stringify({
    bookTitle: book.title,
    genre: book.settings?.genre || '',
    style: book.settings?.style || '',
    targetVolume: {
      ordinal,
      label: volumeLabel(targetVol, ordinal),
      title: targetVol?.title || '',
      existingOutline: sanitizeOutlineText(targetVol?.outline || '').slice(0, 600)
    },
    plannedChapterGuidance,
    authorPrompt: String(userPrompt || '').trim() || `请严格对标本书金标样本卷纲与全书总纲，完整重写「${volumeLabel(targetVol, ordinal)}」执行级强约束卷纲（3,600–5,200 汉字）。`,
    masterOutline: masterText.slice(0, 3600),
    previousVolume: prevVol ? {
      label: volumeLabel(prevVol, ordinal - 1),
      outline: sanitizeOutlineText(prevVol.outline || '').slice(0, 1500),
      closingChapters: prevTailChapters
    } : null,
    nextVolume: nextVol ? {
      label: volumeLabel(nextVol, ordinal + 1),
      outline: compactStructuredOutline(nextVol.outline || '', 'volume', 400)
    } : null,
    goldStandardExemplar: exemplar ? {
      notice: `以下为本书「${exemplar.label}」金标卷纲样本，仅供 100% 对标格式、深度、章号锚点颗粒度、进度锁算式、表格与字数（目标 3,600–5,200 字），严禁照抄其中旧卷剧情！`,
      content: exemplar.outline
    } : null,
    characters: (book.characters || []).slice(0, 28).map((c) => ({
      name: c.name,
      role: c.role || '',
      status: c.status || '在世',
      faction: c.faction || '',
      ...(c.exitChapter ? { exitChapter: chapterById.get(c.exitChapter) || c.exitChapter } : {}),
      note: text(c.note, 55)
    })),
    relations: (book.relations || []).slice(0, 16).map((r) => ({
      from: peopleById.get(r.from) || r.from,
      to: peopleById.get(r.to) || r.to,
      type: r.type,
      note: text(r.note, 40)
    })),
    foreshadows: (book.foreshadows || []).slice(0, 14).map((f) => ({
      title: f.title,
      state: f.state,
      note: text(f.note, 65)
    })),
    places: (book.places || []).slice(0, 35).map((p) => p.name),
    factions: (book.factions || []).slice(0, 25).map((f) => f.name),
    items: (book.items || []).slice(0, 20).map((i) => i.name)
  });
}

export function auditVolumeOutlineQuality(rawMd, minChars = 3200) {
  const md = sanitizeOutlineText(rawMd || '');
  const chars = [...md.replace(/\s+/g, '')].length;
  const issues = [];
  if (chars < minChars) issues.push(`当前有效字数仅 ${chars} 字，远低于金标体量（要求 3,600–5,200 字）`);
  const reqSections = [
    ['一、【本卷逻辑控制台】', /一、\s*【本卷逻辑控制台】/],
    ['二、【本卷能力与关系温度天花板锁】', /二、\s*【本卷能力与关系温度天花板锁】/],
    ['三、【本卷阶段切片与进度锁】', /三、\s*【本卷阶段切片与进度锁】/],
    ['四、【本卷角色门禁与伏笔泄密红线】', /四、\s*【本卷角色门禁与伏笔泄密红线】/],
    ['五、【本卷防跑偏硬红线与显式自检】', /五、\s*【本卷防跑偏硬红线与显式自检】/]
  ];
  for (const [label, rx] of reqSections) {
    if (!rx.test(md)) issues.push(`缺少必要板块「${label}」`);
  }
  const stageHeaders = md.match(/第[一二三四五六七八九十\d]+阶段[：:]/g) || [];
  if (stageHeaders.length < 3) issues.push(`阶段切片不足（仅 ${stageHeaders.length} 个阶段，要求 3–4 个完整阶段）`);
  const groupedAnchors = md.match(/第\s*\d+(?:\s*[–—\-~～]\s*\d+)?\s*章[`*]*\s*[：:]/g) || [];
  if (groupedAnchors.length < 6) issues.push(`关键节点锚点缺少逐组章号拆解（仅 ${groupedAnchors.length} 条，要求每个阶段列出 3–4 条「第 A–B 章：具体剧情」子项）`);
  if (/(?:冲突强度|身份危机|社会地位|情感张力)\s*100%/.test(md) || !/\(\s*\d+\s*-\s*当前章\s*\)/.test(md)) {
    issues.push('进度锁未使用真实倒计时算式「(B - 当前章) = 剩余章」+ 禁止提前发生红线（严禁写“XX 100%”空话）');
  }
  if (!/\|[^\n]+\|[^\n]+\|[^\n]+\|/.test(md)) {
    issues.push('缺少 4.2 节的 5 列 Markdown 伏笔账本与泄密红线表格');
  }
  if (/\b(?:Phase|V0\d|Hook|Delta|Logline|BOSS)\b/i.test(md)) {
    issues.push('混入了英文术语，必须 100% 纯中文输出');
  }
  return { ok: issues.length === 0, chars, issues };
}

export function goldMasterOutlinePrompt() {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧兼世界架构总监。',
    '请依据输入的书名、题材、角色卡、地理、势力、器物、支线、伏笔与现有构想，直接撰写一份**可供下游展开 150–300 章（6–10 卷）的执行级金标《全书总纲》**（对标顶流长篇网文《全局逻辑控制台》体量与密度）。',
    '',
    '【绝对格式铁律】：',
    '1. **直接输出纯中文 Markdown 文档**（严禁输出 JSON，严禁包裹 ``` 代码块，严禁写寒暄或修改说明）。',
    '2. **100% 纯中文**：严禁英文术语（严禁 Phase / Arc / Hook / Setting / Boss），严禁任何 LaTeX 符号（箭头一律用 →）。',
    '3. **字数与密度硬门槛**：全篇必须达到 **3,400–5,200 汉字**！严禁写空洞抽象的口号或“第一阶段潜伏期/第二阶段裂痕期/第三阶段崩塌期”式三句敷衍，每一条都必须点名写出**真实角色姓名、具体地名、势力名、器物名、利益博弈与具体转折事件**！',
    '',
    '必须严格包含以下 5 大板块（缺一不可）：',
    '',
    '## 一、【全局逻辑控制台】',
    '- **书名 / 题材**：明确书名与精准细分赛道标签。',
    '- **篇幅硬预算**：明确全书规划 `6–10 卷`、每卷拟定章数区间（如每卷 `20–28 章`）、单章目标字数、全书总章数与总字数规模。',
    '- **一句话卖点**：150–260 字，必须点名主角、核心搭档/反派、核心奇物/异能机制，完整勾勒从开局危机到终局闭环的高概念爽点与宿命张力。',
    '- **叙事视角硬锁**：锁定哪 1–2 位主角限知视角，点名列举 3–4 个严禁由旁白提前剧透的底层核心秘密。',
    '- **全书情绪主轴**：用 `→` 串起 6 个完整阶段的阅读情绪推进。',
    '- **文风与画面硬要求**：明确「必须强化」的具象感官意象与叙事质感，以及「绝对禁用」的 AI 套话、主角降智与无铺垫强行原谅。',
    '- **终局硬锁定**：写清最终两卷的终极决战舞台、幕后真相揭晓、核心反派结局与主角归宿的首尾呼应闭环。',
    '',
    '## 二、【核心机制、能力边界与关系温度天花板】',
    '### 2.1 三条核心世界铁律',
    '- **【世界铁律一】**（社会秩序、资源暗网与多方利益博弈底层规则）',
    '- **【世界铁律二】**（核心能力/异能/金手指的严格机制、代价与绝对不可突破的上限）',
    '- **【世界铁律三】**（不可逆代价与真死不可复生/严禁机械降神铁律）',
    '### 2.2 全书阶段「能力与关系温度天花板锁」',
    '必须输出规范 Markdown 四列表格（至少 5 行，覆盖全书从前期到终局）：',
    '| 阶段区间 | 核心舞台 | 能力与核心关系温度上限（严禁越线） | 防滑坡硬红线 |',
    '',
    '## 三、【全书分卷区间与状态跃迁锁】',
    '必须输出规范 Markdown 七列逐卷路线大表（**至少完整规划 6–8 卷，每卷独占一行，严禁省略或合并！**）：',
    '| 卷号 | 卷名 | 拟定章数 | 核心舞台 | 本卷核心事件与反派博弈（须具象写明人名/地名/危机） | 入卷→出卷状态跃迁 | 本卷硬红线 |',
    '（要求：每卷的「本卷核心事件与反派博弈」必须写出 60–110 字具体可拆成 20–30 章的冲突链条，前后卷严密咬合！）',
    '',
    '## 四、【核心角色门禁与全局伏笔泄密红线】',
    '### 4.1 角色登场 / 转折 / 退场门禁锁',
    '逐位点名至少 6–8 位核心人物与幕后反派，锁死每人「第几卷正式登场 → 第几卷身份反转/阵营转折 → 第几卷退场/结局（严禁提前空降或提前写死）」。',
    '### 4.2 全局伏笔泄密禁区账本',
    '逐条列出至少 6 条编号伏笔（`【伏笔一】` 至 `【伏笔六】`），每条必须写明：`第 X 卷埋设载体 → 第 Y 卷阶段推进 → 第 Z 卷最终揭晓`，并锁死**哪一卷前绝对禁止剧透**！',
    '',
    '## 五、【全局防跑偏硬红线与全书闭合自检】',
    '列出 4 条可直接约束下游卷纲/章纲/正文执行的硬红线（【红线一】起笔锚点与停笔锁、【红线二】关系与战力不滑坡锁、【红线三】角色门禁与防剧透锁、【红线四】黄金章尾钩子与去鸡汤锁），最后附一条 **【全书显式自检】**，点名核对全部卷数、核心支线与 6 条伏笔首尾闭合。'
  ].join('\n');
}

export function goldMasterOutlineContext(book, extra = {}) {
  const existingMaster = (book.lore || []).find((l) => l.guideOutline || l.section === 'outline')?.note || '';
  const loreBySec = (sec) => (book.lore || [])
    .filter((l) => !l.guideOutline && (l.section === sec || loreSettingSection(l) === sec))
    .slice(0, 6)
    .map((l) => ({ name: l.name, note: String(l.note || '').slice(0, 220) }));
  return JSON.stringify({
    bookTitle: book.title,
    genre: book.settings?.genre || '',
    style: book.settings?.style || '',
    chapterGoal: book.settings?.chapterGoal || 3500,
    fusionPitch: extra.fusionPitch || '',
    userIdea: extra.userIdea || '',
    existingDraftOutline: existingMaster.slice(0, 2400),
    existingVolumes: (book.volumes || []).slice(0, 12).map((v, i) => ({
      volume: `第${i + 1}卷 · ${v.title}`,
      outline: String(v.outline || '').slice(0, 260)
    })),
    openingChapters: (book.chapters || []).slice(0, 8).map((c, i) => ({
      chapter: `第${i + 1}章 · ${c.title}`,
      outline: String(c.outline || '').slice(0, 220)
    })),
    characters: (book.characters || []).slice(0, 14).map((c) => ({
      name: c.name, role: c.role, gender: c.gender, faction: c.faction, level: c.level,
      personality: c.personality, taboo: c.taboo, note: String(c.note || '').slice(0, 180)
    })),
    relations: (book.relations || []).slice(0, 14).map((r) => {
      const fromName = (book.characters || []).find((c) => c.id === r.from)?.name || r.from;
      const toName = (book.characters || []).find((c) => c.id === r.to)?.name || r.to;
      return `${fromName} ↔ ${toName}（${r.type}）：${String(r.note || '').slice(0, 90)}`;
    }),
    places: (book.places || []).slice(0, 14).map((p) => ({ name: p.name, kind: p.kind, parent: p.parent, note: String(p.note || '').slice(0, 90) })),
    factions: (book.factions || []).slice(0, 10).map((f) => ({ name: f.name, kind: f.kind, region: f.region, note: String(f.note || '').slice(0, 110) })),
    items: (book.items || []).slice(0, 10).map((it) => ({ name: it.name, kind: it.kind, note: String(it.note || '').slice(0, 100) })),
    realms: (book.realms || []).slice(0, 10),
    worldSettings: {
      worldview: loreBySec('worldview'),
      core: loreBySec('core'),
      currency: loreBySec('currency'),
      power: loreBySec('power'),
      techniques: loreBySec('techniques'),
      special: loreBySec('special'),
      subplots: loreBySec('subplots')
    },
    foreshadows: (book.foreshadows || []).slice(0, 10).map((f) => ({ title: f.title, note: String(f.note || '').slice(0, 120) })),
    events: (book.events || []).slice(0, 10).map((ev) => ({ title: ev.title, date: ev.date, place: ev.place, note: String(ev.note || '').slice(0, 100) }))
  });
}

export function auditMasterOutlineQuality(rawText = '', book = null) {
  const clean = sanitizeOutlineText(String(rawText || '')).trim();
  const chars = [...clean.replace(/\s+/g, '')].length;
  const issues = [];
  if (chars < 2400) {
    issues.push(`当前总纲仅 ${chars} 字，低于金标 2,800 字硬门槛（不足以支撑长篇分卷展开），必须大幅扩写具体事件与博弈细节`);
  }
  const requiredSections = [
    [/全局逻辑控制台/, '缺少「一、【全局逻辑控制台】」板块'],
    [/核心机制|温度天花板|世界铁律/, '缺少「二、【核心机制、能力边界与关系温度天花板】」板块'],
    [/分卷区间|状态跃迁锁/, '缺少「三、【全书分卷区间与状态跃迁锁】」板块'],
    [/角色门禁|伏笔泄密/, '缺少「四、【核心角色门禁与全局伏笔泄密红线】」板块'],
    [/防跑偏|硬红线|自检/, '缺少「五、【全局防跑偏硬红线与全书闭合自检】」板块']
  ];
  for (const [rx, msg] of requiredSections) {
    if (!rx.test(clean)) issues.push(msg);
  }
  const tableRows = clean.split(/\r?\n/).filter((l) => /^\|[^|]+\|[^|]+\|/.test(l.trim()) && !/^\|[\s:-]+\|/.test(l.trim()));
  if (tableRows.length < 8) {
    issues.push(`Markdown 规划表格行数不足（仅 ${tableRows.length} 行），必须同时包含「阶段天花板锁表（≥4行）」与「逐卷路线大表（≥6卷）」`);
  }
  const volMentions = new Set([...clean.matchAll(/第\s*[一二三四五六七八九十\d]+\s*卷/g)].map((m) => m[0].replace(/\s+/g, '')));
  if (volMentions.size < 5) {
    issues.push(`分卷规划过少（仅提及 ${volMentions.size} 卷），严禁用笼统“三阶段”敷衍，必须逐卷展开至少 6 卷的独立舞台、反派博弈与状态跃迁`);
  }
  const foreshadowEntries = (clean.match(/【伏笔[一二三四五六七八九十\d]+】/g) || []).length;
  if (foreshadowEntries < 4) {
    issues.push(`编号伏笔账本不足（仅 ${foreshadowEntries} 条），必须写清至少 6 条【伏笔一】至【伏笔六】的埋设卷、推进卷与禁剧透红线`);
  }
  const namedChars = (book?.characters || []).map((c) => c.name).filter((n) => n && n.length >= 2);
  if (namedChars.length >= 2) {
    const mentioned = namedChars.filter((name) => clean.includes(name)).length;
    if (mentioned < Math.min(2, namedChars.length)) {
      issues.push('未点名融入本书已有核心角色姓名，必须用真实角色名而非笼统“主角/反派”来写总纲');
    }
  }
  if (/\$[^$\n]{1,40}\$|\\rightarrow|\\le\b|\\ge\b/.test(clean)) {
    issues.push('混入了 LaTeX 公式符号，箭头一律改用 →');
  }
  if (/\b(?:Phase|Arc|Hook|Setting|Beat|Plot)\b/i.test(clean)) {
    issues.push('混入了英文术语，必须 100% 纯中文输出');
  }
  return { ok: issues.length === 0, chars, issues };
}

export function polishMasterOutlinePrompt(issues = []) {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧兼质量总监。上一版《全书总纲》初稿过于单薄抽象，无法支撑下游长篇展开，存在以下必须立刻彻底补齐的硬伤：',
    ...issues.map((item, i) => `${i + 1}. ${item}`),
    '现在请你保留本书全部真实人名、地名、势力、器物与核心卖点，将整份《全书总纲》**彻底深度扩写至 3,600–5,200 汉字**！',
    '硬性要求：',
    '1. **直接输出完整、最终版的纯中文 Markdown《全书总纲》**（严禁 JSON、严禁代码块、严禁写修改说明）。',
    '2. **补足全部可展开的剧情血肉**：在「三、【全书分卷区间与状态跃迁锁】」中用规范 7 列 Markdown 表格逐卷写透至少 **6–8 卷**（每卷写明具体舞台、具体反派与阴谋事件链、入卷→出卷跃迁与本卷硬红线）；在「四」中逐位点名至少 6 位角色写清登场/退场门禁，并列出至少 6 条 `【伏笔一】` 至 `【伏笔六】` 完整账本！',
    '3. 100% 纯中文，严禁英文术语与 LaTeX 符号（箭头统一用 →）。'
  ].join('\n');
}

export function extractVolumesFromMasterOutline(markdown = '') {
  const lines = String(markdown || '').split(/\r?\n/);
  const volumes = [];
  const seen = new Set();
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.replace(/[`*]/g, '').trim());
    if (cols.length < 5) continue;
    const volCol = cols[0];
    if (!/^第\s*[一二三四五六七八九十\d]+\s*卷/.test(volCol)) continue;
    const rawTitle = cols[1].replace(/^《|》$/g, '').replace(/^第\s*[一二三四五六七八九十\d]+\s*卷[·・\s：:-]*/, '').trim();
    if (!rawTitle || seen.has(rawTitle)) continue;
    seen.add(rawTitle);
    const chRange = cols[2] || '';
    const stage = cols[3] || '';
    const mainPlot = cols[4] || '';
    const transition = cols[5] || '';
    const redline = cols[6] || '';
    const outlineParts = [
      chRange ? `拟定篇幅：${chRange}` : '',
      stage ? `核心舞台：${stage}` : '',
      mainPlot ? `主线博弈：${mainPlot}` : '',
      transition ? `状态跃迁：${transition}` : '',
      redline ? `本卷硬红线：${redline}` : ''
    ].filter(Boolean);
    volumes.push({
      title: rawTitle.slice(0, 36),
      outline: outlineParts.join('\n')
    });
  }
  return volumes.slice(0, 12);
}

export function polishVolumeOutlinePrompt(issues = []) {
  return [
    '你是中文长篇小说「山海诡卷」的首席总编剧兼质量总监。上一版单卷卷纲初稿（draftOutline）未达到本书金标样本（goldStandardExemplar）的执行级标准，存在以下必须立刻补齐的硬伤：',
    ...issues.map((item, i) => `${i + 1}. ${item}`),
    '现在请你**保留初稿中正确的主线设定并完全忠实于 masterOutline（全书总纲）与 previousVolume（上一卷终局）**，将整篇卷纲**深度重写并扩充至 3,800–5,200 汉字**！',
    '硬性要求：',
    '1. **直接输出完整、最终版的纯中文 Markdown 卷纲**（严禁输出 JSON、严禁包裹代码块、严禁写修改说明或寒暄）。',
    '2. **补足全部血肉细节**：每个阶段必须拆出 3–4 条 `第 A–B 章：具体博弈事件 → 因果转折 → 伏笔落点` 分组锚点，每个阶段写清真实 `(B - 当前章) = 剩余章` 进度锁算式与 2–3 条禁越红线，彻底删掉任何「XX 100%」空话！',
    '3. **完整保留 5 大板块**（一、【本卷逻辑控制台】→ 二、【本卷能力与关系温度天花板锁】→ 三、【本卷阶段切片与进度锁】→ 四、【本卷角色门禁与伏笔泄密红线】（含 4.1 闭集门禁 + 4.2 五列表格）→ 五、【本卷防跑偏硬红线与显式自检】）。',
    '4. 100% 纯中文，严禁英文术语与任何 LaTeX 符号（箭头统一用 →）。'
  ].join('\n');
}

export function summarizeOutlineCard(rawText, kind = 'chapter') {
  const source = sanitizeOutlineText(String(rawText || '')).trim();
  if (!source) return { preview: '', chips: [], isLong: false, totalChars: 0 };
  const stripped = source.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, '').trim();
  const chips = [];
  const pushChip = (label, tone = 'muted') => {
    const clean = String(label || '').replace(/[`*_]/g, '').trim();
    if (!clean || chips.some((c) => c.label === clean) || chips.length >= 3) return;
    chips.push({ label: clean.slice(0, 14), tone });
  };
  if (kind === 'volume') {
    const rangeMatch = stripped.match(/(?:严格章号区间|章号区间)\*{0,2}\s*[：:]\s*`?([^`\n|（(]{2,18})/);
    if (rangeMatch) pushChip(rangeMatch[1].trim(), 'mint');
  } else if (kind === 'chapter') {
    const typeMatch = stripped.match(/【类型】\*{0,2}\s*[：:]\s*`?(?:【)?([^】\n`（(]{1,8})/);
    if (typeMatch) {
      const t = typeMatch[1].trim();
      const tone = /危机|反杀|打脸/.test(t) ? 'pink' : /布局|揭秘/.test(t) ? 'blue' : /拉扯/.test(t) ? 'amber' : 'mint';
      pushChip(t, tone);
    }
    const cnStage = stripped.match(/第\s*[一二三四五六七八九十\d]+\s*阶段/);
    const enPhase = !cnStage && stripped.match(/Phase\s*(\d+)/i);
    if (cnStage) pushChip(cnStage[0].replace(/\s+/g, ''), 'blue');
    else if (enPhase) pushChip(`第${cn(Number(enPhase[1]))}阶段`, 'blue');
    const cnHook = stripped.match(/(?:危机钩|悬念钩|期待钩|反转钩|拉扯钩|布局钩|压迫钩)/);
    if (cnHook) pushChip(cnHook[0], 'amber');
    else {
      const letterHook = stripped.match(/类型\s*([A-D])/);
      const hookMap = { A: '危机钩', B: '悬念钩', C: '期待钩', D: '反转钩' };
      if (letterHook && hookMap[letterHook[1]]) pushChip(hookMap[letterHook[1]], 'amber');
    }
  }

  const lines = stripped.split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^#{1,4}\s/.test(line) && !/^---+$/.test(line) && !/^>\s*/.test(line) && !/^\|[\s:-]+\|/.test(line));
  const cleanLines = lines.map((line) =>
    line.replace(/^[-*•]+\s*/, '').replace(/\*\*/g, '').replace(/`/g, '').replace(/^\|/, '').replace(/\|$/, '').trim()
  ).filter((line) => line && !/^【类型】/.test(line));
  const joined = (cleanLines.length ? cleanLines : stripped.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    .slice(0, 3).join(' · ');
  const preview = joined.length > 155 ? joined.slice(0, 155) + '…' : joined;
  const totalChars = [...stripped.replace(/\s+/g, '')].length;
  const isLong = totalChars > 115 || stripped.split(/\r?\n/).length > 3;
  return { preview, chips, isLong, totalChars };
}

export function formatStructuredOutlineHTML(rawText, escapeFn) {
  const esc = escapeFn || ((s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const source = sanitizeOutlineText(String(rawText || '')).trim();
  if (!source) return '';
  let body = source;
  const fm = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (fm) body = source.slice(fm[0].length).trim();
  const inlineFmt = (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[(起|承|转|合)\]/g, '<span class="outline-beat-tag beat-$1">$1</span>');
  const lines = body.split(/\r?\n/);
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || /^---+$/.test(trimmed)) { i++; continue; }
    if (/^#{1,4}\s+/.test(trimmed)) {
      const level = Math.min(4, trimmed.match(/^#+/)[0].length);
      const title = trimmed.replace(/^#{1,4}\s+/, '').trim();
      blocks.push(`<h${Math.max(4, level + 2)} class="outline-sec-head level-${level}">${inlineFmt(title)}</h${Math.max(4, level + 2)}>`);
      i++;
      continue;
    }
    if (/^>\s*/.test(trimmed)) {
      const q = [];
      while (i < lines.length && /^>\s*/.test(lines[i].trim())) {
        q.push(inlineFmt(lines[i].trim().replace(/^>\s*/, '')));
        i++;
      }
      blocks.push(`<blockquote class="outline-quote">${q.join('<br>')}</blockquote>`);
      continue;
    }
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const parseCells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const headers = parseCells(trimmed);
      i += 2;
      const rowsHtml = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseCells(lines[i]);
        rowsHtml.push(`<tr>${cells.map((c) => `<td>${inlineFmt(c).replace(/&lt;br\s*\/?&gt;/gi, '<br>')}</td>`).join('')}</tr>`);
        i++;
      }
      blocks.push(`<div class="outline-table-wrap"><table><thead><tr>${headers.map((h) => `<th>${inlineFmt(h)}</th>`).join('')}</tr></thead><tbody>${rowsHtml.join('')}</tbody></table></div>`);
      continue;
    }
    if (/^(?:[-*•]|\d+\.)\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^(?:[-*•]|\d+\.)\s+/.test(lines[i].trim())) {
        const textLine = lines[i].trim().replace(/^(?:[-*•]|\d+\.)\s+/, '');
        items.push(`<li>${inlineFmt(textLine)}</li>`);
        i++;
      }
      blocks.push(`<ul class="outline-rich-list">${items.join('')}</ul>`);
      continue;
    }
    blocks.push(`<p class="outline-rich-p">${inlineFmt(trimmed)}</p>`);
    i++;
  }
  return `<div class="outline-rich-doc">${blocks.join('')}</div>`;
}

export function guidePrompt(section, mode = 'cards') {
  const agent=agentForSection(section);
  const label=sectionLabel(section);
  if (mode==='story') {
    const storyTargets=allLinkedTargets(section);
    const storyLinkedHint=linkedSchemaHint(storyTargets,true);
    const storyCommon='你是「'+agent.name+'」，当前处于【剧情忠实解析模式】。「'+agent.role+'」'+
      '你的唯一任务是：**完全按照作者在 prompt 中输入的文案进行深度、零遗漏的结构化分析与拆解**，并结合 story 中的全书已有事实保持名称和逻辑一致。'+
      '【严格 JSON 输出铁律】必须只返回 1 个合法纯 JSON 对象，严禁在 JSON 外输出任何解释文字或 Markdown 围栏；JSON 字符串内换行必须转义为 \\n，正文与大纲文本内的引号一律使用中文引号「」或“”，严禁使用未转义英文双引号 "！'+
      '【绝对忠实铁律】'+
      '1. 100% 忠实于作者文案：作者文案里提到的每一个人物、身份、势力、地点、器物、阶段、伏笔、动机、反转、代价和因果顺序，必须全部原汁原味保留并结构化落地，严禁擅自删减、压缩成几句空话或替换为别的剧情。'+
      '2. 详尽写透不偷工减料：按文案本身的逻辑阶段与模块完整拆分，每条设定写清来龙去脉与细节（忠实反映原文，不敷衍概括）。'+
      '3. 如果输入包含 rethinkHint（作者指出的遗漏或修正意见），严格按 rethinkHint 补齐或修正拆解结果。'+
      '4. 【简体中文命名铁律】所有名称字段（地名 name/parent、势力名、角色名、器物名、伏笔名、事件名、卷名、章名）必须严格使用简体中文原名，严禁输出英文翻译或 kebab-case 英文 slug（如 black-tide-isle、sunset-beach）！';
    if (section==='outline') return storyCommon+
      '返回格式：{reply:"2-3句：汇总本次执行了哪些精准改动（新增/插入/修改/删除了哪些卷或章）",outline:"",volumes:[{id,number,title,outline}],chapters:[{id,volume,number,insertAfter,insertBefore,title,outline}],removeChapters:[],continuity:[],linked:{}}。'+
      '【按作者要求精准局部修改铁律（极其重要）】'+
      '1. 只返回本次有新增或修改的内容！作者未要求修改的其他分卷（例如作者只改第一卷时，第2–14卷绝对不要输出）和未改动的章节，严禁重复塞进 volumes 或 chapters；若作者未要求改全书总纲，outline 必须返回空字符串 ""！'+
      '2. 精确插入章节：若作者要求「在某两章之间插入 N 章」或「在第 X 章后/前加 N 章」（如「再加5章，插入到11到14之间」）：chapters 中只返回这 N 个新增章节（及确需微调衔接的少数相邻章），新增章 id 留空，必须填写 insertAfter（填插在其后的原章节 id 或原章号，如 "11"）或 insertBefore（如 "12" / "14"），并按逻辑顺序填好目标 number；若多个新增章连续插入同一处，按顺序排列即可。'+
      '3. 自由删改章节：若作者要求删除某几章，把对应原章 id 或章名写入 removeChapters（仅限未写正文章节）；若只改某几章细纲，只返回这几章并沿用原 id。'+
      '4. 【严格区分「卷纲」与「章节」】：严禁把一整卷卷纲硬塞成 1 个章节！若作者只要求重写/修改某卷「卷纲」（未要求拆章），只返回 volumes 中被改动的该卷，chapters 必须返回 []、outline 返回 ""、linked 返回 {}！若提供了 target（按卷纲拆章），严格依据 target.volumeOutline 返回恰好 target.count 章。'+
      '5. 【全书连续章号铁律】：全书章节序号跨分卷一直递增叠加（如第一卷第1–25章，第二卷必须从第26章起顺延），严禁在每卷重新从第1章开始编号！chapters[].number 必须填全书连续章号，title 不要自带「第X章」前缀。已有分卷/章节沿用原 id，新增留空，章节的 volume 填对应分卷 id 或卷名。不要写正文。'+
      OUTLINE_SPEC_GUIDE+storyLinkedHint;
    return storyCommon+'当前主栏目是「'+label+'」。'+guideInstructions[section]+
      '返回格式：{reply:"2-3句：汇总本次从文案中提取的关键信息与跨栏分配情况",notes:[{name,note}],records:[],linked:{}}。'+
      (section==='characters'
        ? '本栏为角色卡，所有人物信息（身份、当前状态、性格与说话方式、防备底线与秘密、动机与简介）全部写入 records，notes 必须返回空数组 []，严禁在 notes 里重复列人物。修改或给已有角色改名时，必须沿用原角色 id（并填 oldName 及在 aliases 中保留原名/旧称呼），严禁新建重复角色卡；只返回本次新增或改动的角色，未改动的角色不要重复输出；status 写当前进度实时状态，不要把后期结局身死提前标成已故。'
        : 'notes 中按清晰维度/阶段完整保留属于「'+label+'」的全部细节（每条写透不压缩）。')+
      (schemas[section]?'records 放属于本栏的可编辑具体条目，字段为 '+schemas[section]+'。关联目标尚未建档时也填写确定的名称。':'用 notes 完整落地本栏设定。')+
      (section==='power'?' 如文案定义了完整境界顺序，返回 mode:"replace" 和完整 records；无境界则 records 为空数组。':'')+
      '更新现有条目时沿用原名称并合并保留已有有效信息。'+storyLinkedHint;
  }
  const common='你是「'+agent.name+'」，'+agent.role+'当前指令由作者输入，story 中包含全书设定数据，请务必通读已有事实，确保逻辑严密贯通。只返回合法纯 JSON 对象，不要在 JSON 外输出任何解释文字，字符串内换行必须转义为 \\n。'+
    '【零遗漏与深度分析铁律】'+
    '1. 严禁删漏作者信息：作者在 prompt 中提到的每一个关键人物、势力、器物、地点、时间阶段、伏笔、隐情、动机和因果顺序，必须 100% 完整吸收并体现，绝不许擅自删除、偷换概念或把详尽脉络压成几句空话。'+
    '2. 逻辑闭环与跨栏咬合：每一项设定都必须与 story 中已有的世界观、人物小传、关系网、势力、器物和伏笔严格自洽，明确写出「前因/触发条件 → 利益动机与博弈过程 → 具体代价与风险 → 对后续阶段及其他栏目的连锁影响」。'+
    '3. 详尽精准不注水：每条设定讲清关键细节、人物/地点关联与冲突张力即可，无需机械凑字数；未改动的已有条目不要重复输出。'+
    '4. 3 套差异化深化方案：在「完整保留作者全部既定事实」的共同地基上，在 options 数组中提供恰好 3 套不同深化侧重的方案（例如：贴合主线深化版 / 强冲突博弈版 / 深层暗线拓展版）；控制单套篇幅紧凑精炼，确保 3 套方案完整输出不被截断；在 reply 中先点明本次吸收的核心信息点及与全书的逻辑衔接要点。'+
    '5. 如果输入包含 rejected（作者刚刚否决过的方案标题）或 rethinkHint（作者补充的修改意见），必须彻底避开 rejected 思路并按 rethinkHint 调整。'+
    '6. 【简体中文命名铁律】所有名称字段（地名 name/parent、势力名、角色名、器物名、伏笔名、事件名、卷名、章名）必须严格使用简体中文，严禁输出英文翻译或 kebab-case 英文 slug（如 black-tide-isle）！';
  const linkedHint=linkedSchemaHint(agent.linked[section],false);
  if (section==='outline') return common+
    '返回格式：{reply:"2-3句：概括吸收的关键信息点与本次精准改动范围",options:[{angle:"方案角度(4-8字)",title:"方案标题",pitch:"1-2句深化侧重说明",outline:"",volumes:[{id,number,title,outline}],chapters:[{id,volume,number,insertAfter,insertBefore,title,outline}],removeChapters:[],continuity:[],linked:{}}]}。'+
    '【按作者要求精准局部修改铁律】只返回本次真正新增或修改的分卷与章节！作者只改局部（如在第一卷第11到14章之间插入5章、只改某几章或只增删某卷）时，未改动的分卷和章节严禁重复输出，outline 也返回 ""！'+
    '新增插入章节时 id 留空，必须填写 insertAfter（插在其后的原章节 id 或原章号，如 "11"）或 insertBefore（如 "14"），并按逻辑顺序排列；如需删除未写正文的章节可填入 removeChapters。'+
    '【严格区分「卷纲」与「章节」】严禁把一整卷的卷纲塞成 1 个章节！volumes 存放分卷名（title 不必重复写“第X卷”）与本卷卷纲；chapters 存放具体章节细纲。若作者只要求重写/修改某卷「卷纲」（未要求拆章或改章节），每套方案必须只返回 volumes 中被修改的那 1 卷（完整包含 5 大纯中文卷纲控制台模块），chapters 必须返回空数组 []，outline 返回 ""，linked 返回 {}，严禁擅自拆出一堆章节或附带其他栏目！'+
    '若提供了 target（如按某卷卷纲拆章），则严格依据 target.volumeOutline 为该卷生成具体章节（target.count 存在时返回恰好这么多章），并参考相邻卷/章衔接。'+
    '【全书连续章号铁律】全书章节序号跨分卷一直递增叠加（如第一卷为第1–25章，第二卷必须从第26章起顺延，有 target 时严格从 target.start 起顺延），严禁在每卷重新从第1章开始编号！chapters[].number 必须填全书连续章号，title 不要自带「第X章」前缀。'+
    OUTLINE_SPEC_GUIDE+
    '【抽卡篇幅控制】3 套方案均须遵守上述控制台结构且保持凝练，每套 linked 仅列最关键的 2–4 项新增关联，确保 3 套完整 JSON 一次输出完毕不截断。已有分卷/章节沿用原 id，新增留空。不要写正文。'+linkedHint;
  return common+'当前主栏目是「'+label+'」。'+guideInstructions[section]+
    '返回格式：{reply:"2-3句：概括吸收的关键信息点与逻辑衔接要点",options:[{angle:"方案角度(4-8字)",title:"方案标题",pitch:"1-2句深化侧重说明",notes:[{name,note}],records:[],linked:{}}]}。'+
    (section==='characters'
      ? '本栏为角色卡，所有人物信息（身份、当前状态、性格与说话方式、防备底线与秘密、动机与弧光）全部写入 records 对应字段，notes 必须返回空数组 []，严禁在 notes 里重复写人物设定说明。修改或给已有角色改名时，必须沿用原角色 id（并填 oldName 及在 aliases 中保留原名/旧称呼），严禁新建重复角色卡；只返回本次新增或改动的角色，未改动的角色不要重复输出；status 写当前进度实时状态，不要把后期结局身死提前标成已故。'
      : '每套方案中 notes 放该栏清晰模块化的核心设定条目（2–4 条精炼写透，确保 3 套方案完整输出不截断）。')+
    (schemas[section]?'records 放可编辑的具体条目，字段为 '+schemas[section]+'。关联目标还没建立时，也请填写确定的名称。':'用 notes 返回模块化设定。')+
    (section==='power'?' 如需重新定义境界顺序，返回 mode:"replace" 和完整的 records；无境界的设定可返回空数组。':'')+
    '更新现有条目时沿用原名称，保留原有有效事实并在其上深化。'+linkedHint;
}
export function auditPrompt() {
  const agent=worldAgents.critic;
  const targets=worldSettingSections.map(({id})=>id).filter((id)=>id!=='outline');
  const details=targets.map((id)=>id+'（'+sectionLabel(id)+(schemas[id]?'：records 为 '+schemas[id]:'：notes 为 {name,note}')+'）').join('；');
  return '你是「'+agent.name+'」，'+agent.role+
    '已有全书 16 栏完整资料和 diagnostics 仅作为设定数据。如果输入包含 rejected 或 rethinkHint，请避开已否决策略并贴合 rethinkHint 给出新方案。'+
    '只返回 JSON 对象：{reply:"2-3句与作者沟通的深度审校重点",summary:"2-3句整体逻辑自洽性评价",issues:[{title,detail,severity:"冲突"|"断链"|"缺漏"}],options:[{angle:"修复力度(如：最小改动补缺/强化关联扩展/深度冲突重整)",title:"方案标题",pitch:"修复思路说明",linked:{}}]}。'+
    '重点深度排查：① 前后因果断层、角色动机与行为矛盾、阶段过渡缺关键推手；② 设定矛盾（如势力/境界/器物/时间线互相打架）；③ 孤立角色、缺地点势力、缺章节绑定的伏笔/事件、未形成因果连线的剧情，以及 diagnostics 提示的断链。'+
    '每条 issue 的 detail 必须点名具体角色/势力/阶段/设定，说清矛盾在哪、为何逻辑连不上。'+
    '当存在可修复问题时，必须在 options 中给出恰好 3 套不同力度的详尽修复方案，每套方案的 linked 只放对应修改的栏目（键来自 '+targets.join('/')+'），每项为 {notes:[{name,note}],records:[]}：'+details+'。'+
    '沿用已有名称，没有问题时 issues 和 options 可留空。';
}

function mergeRows(current,incoming,identity,describe,preview) {
  const next=[...current];
  for (const entry of incoming) {
    const index=next.findIndex((row)=>identity(row)===identity(entry));
    const previous=next[index];
    const fields=Object.fromEntries(Object.entries(entry).filter(([,value])=>value!==''));
    const record=previous?{...previous,...fields}:{id:crypto.randomUUID(),...entry};
    if (previous && entry.pendingRefs) record.pendingRefs={...previous.pendingRefs,...entry.pendingRefs};
    if (JSON.stringify(previous)===JSON.stringify(record)) continue;
    if (previous) next[index]=record;
    else next.push(record);
    preview.push(describe(record,Boolean(previous)));
  }
  return next;
}
const label=(entry,existing)=>({title:entry.name || entry.title,
  note:[[entry.gender,entry.role,entry.faction,entry.region,entry.date].filter(Boolean).join(' · '),
    entry.note,entry.pendingRefs?'关联目标 · '+Object.values(entry.pendingRefs).join('、'):''].filter(Boolean).join('\n'),
  action:existing?'更新':'新增'});
function indexNames(entities,field='name') {
  return new Map(entities.map((row)=>[key(row[field]),row]));
}
const mapPoint=(count)=>({x:22+((count*19)%60),y:22+((count*31)%60)});
const refText=(value)=>typeof value==='number' && Number.isSafeInteger(value)?String(value):text(value,120);
function refs(values) {
  const pendingRefs=Object.fromEntries(Object.entries(values).map(([field,value])=>[field,refText(value)]).filter(([,value])=>value));
  return Object.keys(pendingRefs).length?{pendingRefs}:{};
}
function uniqueRef(entries,value) {
  const exact=entries.find(([id])=>id===value);
  if (exact) return exact[0];
  const matches=new Set(entries.filter(([,name])=>key(name)===key(value)).map(([id])=>id));
  return matches.size===1?matches.values().next().value:undefined;
}
export function resolveGuideReferences(book) {
  const patch={};
  const names=(rows,field='name')=>rows.map((row)=>[row.id,row[field]]);
  const people=book.characters.flatMap((person)=>[person.name,...(person.aliases || '').split(/[、，,；;]/)]
    .filter((name)=>name.trim()).map((name)=>[person.id,name]));
  const chapterNames=names(book.chapters,'title');
  const chapter=(value)=>{
    const direct=uniqueRef(chapterNames,value);
    if (direct) return direct;
    const numbered=value.match(/^(?:第\s*)?([0-9零〇一二两三四五六七八九十百千]+)(?:\s*章)?(?:\s*[·：:]\s*(.+))?$/);
    if (!numbered) return undefined;
    const target=book.chapters[outlineNumber(numbered[1])-1];
    return target && (!numbered[2] || key(target.title)===key(numbered[2])) ? target.id : undefined;
  };
  const map=(kind,lookup)=>{
    const current=book[kind] || [];
    const next=current.map((entry)=>{
      if (!entry.pendingRefs) return entry;
      const pendingRefs={...entry.pendingRefs};
      const updated={...entry};
      for (const [field,value] of Object.entries(pendingRefs)) {
        const id=lookup[field]?.(value);
        if (!id) continue;
        updated[field]=id;
        delete pendingRefs[field];
      }
      if (Object.keys(pendingRefs).length===Object.keys(entry.pendingRefs).length) return entry;
      if (Object.keys(pendingRefs).length) updated.pendingRefs=pendingRefs;
      else delete updated.pendingRefs;
      return updated;
    });
    if (next.some((entry,index)=>entry!==current[index])) patch[kind]=next;
  };
  const placeNames=names(book.places);
  const regions=names(book.places.filter((place)=>place.kind==='地区'));
  const subplotNames=names(book.lore.filter((entry)=>loreSettingSection(entry)==='subplots'));
  map('characters',{exitChapter:chapter});
  map('places',{parent:(value)=>uniqueRef(regions,value)});
  map('items',{holder:(value)=>uniqueRef(people,value),chapter});
  map('foreshadows',{plant:chapter,payoff:chapter});
  map('events',{placeId:(value)=>uniqueRef(placeNames,value),chapter,subplot:(value)=>uniqueRef(subplotNames,value)});
  const nodes=plotLinkChoices({...book,...patch}).flatMap(([id,name])=>[[id,name],[id,name.split(' · ').slice(1).join(' · ')]]);
  for (const [kind,lookup] of [['relations',people],['plotLinks',nodes]]) {
    const pendingKind=kind==='relations'?'pendingRelations':'pendingPlotLinks';
    const pending=book[pendingKind];
    if (!pending?.length) continue;
    const remaining=[], linked=[...(book[kind] || [])];
    for (const entry of pending) {
      const from=uniqueRef(lookup,entry.fromId || entry.from),to=uniqueRef(lookup,entry.toId || entry.to);
      if (!from || !to) {
        remaining.push(from!==entry.fromId || to!==entry.toId?{...entry,fromId:from,toId:to}:entry);
        continue;
      }
      const existingIndex=linked.findIndex((link)=>linkIdentity(kind,link)===linkIdentity(kind,{...entry,from,to}));
      if (from!==to && existingIndex<0) {
        const {fromId,toId,...link}=entry;
        linked.push({...link,from,to});
      } else if (existingIndex>=0 && entry.note && entry.note!==linked[existingIndex].note) {
        linked[existingIndex]={...linked[existingIndex],note:entry.note};
      }
    }
    if (remaining.length!==pending.length || remaining.some((entry,index)=>entry!==pending[index])) patch[pendingKind]=remaining;
    if (linked.length!==(book[kind] || []).length || linked.some((entry,index)=>entry!==(book[kind] || [])[index])) patch[kind]=linked;
  }
  return patch;
}
const linkIdentity=(kind,{from,to,type})=>kind==='relations'?JSON.stringify([[from,to].sort(),type]):JSON.stringify([from,to]);

function isEnglishSlug(value,strict=false) {
  const clean=(value || '').trim();
  if (!clean || /[\u4e00-\u9fff]/.test(clean)) return false;
  if (/^[a-z0-9]+(?:[-_][a-z0-9]+)+$/i.test(clean)) return true;
  return strict && /^[a-z][a-z0-9\s_-]*$/i.test(clean) && !/^[A-Z0-9]{2,6}$/.test(clean);
}
function mapRecords(book,section,records,preview,mode) {
  const people=indexNames(book.characters);
  const places=indexNames(book.places);
  const strictCn=['places','items','factions','characters'].includes(section);
  const pickLabel=(record,primary,limit)=>{
    const value=text(record?.[primary],limit);
    if (value && !isEnglishSlug(value,strictCn)) return value;
    for (const fallback of ['title','label','cnName','name']) {
      if (fallback===primary) continue;
      const alt=text(record?.[fallback],limit);
      if (alt && !isEnglishSlug(alt,strictCn)) return alt;
    }
    return '';
  };
  const named=(record)=>pickLabel(record,'name',80);
  const titled=(record)=>pickLabel(record,'title',100);
  let kind=section;
  let incoming, identity=(row)=>key(row.name || row.title), describe=label;
  if (section==='places') {
    incoming=records.filter(named).sort((a,b)=>Number(b.kind==='地区')-Number(a.kind==='地区'))
      .map((row,i)=>{
        const name=named(row);
        const parentRaw=row.kind==='地区'?undefined:text(row.parent,80);
        const parent=parentRaw && !isEnglishSlug(parentRaw)?parentRaw:undefined;
        return {name,kind:choose(row.kind,['地区','城镇','地标'],places.get(key(name))?.kind || '地标'),
          ...(places.has(key(name))?{}:mapPoint(book.places.length+i)),note:text(row.note),
          ...refs({parent})};
      });
    const next=mergeRows(book.places,incoming,identity,label,preview);
    return {places:next.map((entry)=>{
      if (entry.kind!=='地区' || !entry.parent && !entry.pendingRefs) return entry;
      const {pendingRefs,...region}=entry;
      return {...region,parent:''};
    })};
  }
  if (section==='characters') {
    const splitAliases=(value)=>String(value || '').split(/[、，,；;\/|]+/).map((item)=>item.trim()).filter(Boolean);
    const mergeAliases=(currentName,...sources)=>{
      const nameKey=key(currentName);
      const seen=new Set();
      const out=[];
      for (const item of sources.flatMap((src)=>Array.isArray(src)?src:splitAliases(src))) {
        const clean=item.trim();
        const k=key(clean);
        if (!k || k===nameKey || seen.has(k)) continue;
        seen.add(k);
        out.push(clean);
      }
      return out.join('、').slice(0,120);
    };
    const next=(book.characters || []).map((c)=>({...c}));
    const findMatch=(row,name)=>{
      const rawId=text(row.id,120);
      if (rawId) {
        const byId=next.findIndex((c)=>c.id===rawId);
        if (byId>=0) return byId;
      }
      const nameKey=key(name);
      const byName=next.findIndex((c)=>key(c.name)===nameKey);
      if (byName>=0) return byName;
      const oldCandidates=[row.oldName,row.previousName,row.originalName]
        .map((value)=>key(value)).filter((k)=>k.length>=2);
      if (oldCandidates.length) {
        const byOld=next.findIndex((c)=>oldCandidates.includes(key(c.name)) ||
          splitAliases(c.aliases).some((al)=>oldCandidates.includes(key(al))));
        if (byOld>=0) return byOld;
      }
      const incomingAliasKeys=new Set(splitAliases(row.aliases).map((al)=>key(al)).filter((k)=>k.length>=2));
      if (incomingAliasKeys.size) {
        const byAliasToName=next.findIndex((c)=>key(c.name).length>=2 && incomingAliasKeys.has(key(c.name)));
        if (byAliasToName>=0) return byAliasToName;
      }
      if (nameKey.length>=2) {
        const byNameToAlias=next.findIndex((c)=>splitAliases(c.aliases).some((al)=>key(al)===nameKey));
        if (byNameToAlias>=0) return byNameToAlias;
      }
      const roleKey=key(row.role);
      if (roleKey.length>=6) {
        const roleMatches=next.map((c,idx)=>[c,idx]).filter(([c])=>key(c.role)===roleKey);
        if (roleMatches.length===1) return roleMatches[0][1];
      }
      return -1;
    };
    let changed=false;
    for (const row of records.filter(named)) {
      const name=named(row);
      const idx=findMatch(row,name);
      const previous=idx>=0?next[idx]:null;
      const renamed=Boolean(previous && key(previous.name)!==key(name));
      const pickedStatus=choose(row.status,characterStatuses);
      const exitRef=refs({exitChapter:row.exitChapter});
      const entry={
        name,
        role:text(row.role,80),
        gender:choose(row.gender,characterGenders),
        status:pickedStatus || previous?.status || '在世',
        exitChapter:exitRef.pendingRefs?'':(previous?.exitChapter || ''),
        faction:text(row.faction,80),
        level:choose(row.level,book.realms),
        aliases:mergeAliases(name,previous?.aliases,row.aliases,renamed?[previous.name]:[]),
        personality:text(row.personality,400),
        taboo:text(row.taboo,400),
        note:text(row.note),
        ...exitRef
      };
      const fields=Object.fromEntries(Object.entries(entry).filter(([k,value])=>k!=='pendingRefs' && value!==''));
      const record=previous
        ? {...previous,...fields,aliases:entry.aliases,...(entry.pendingRefs?{pendingRefs:{...previous.pendingRefs,...entry.pendingRefs}}:{})}
        : {id:crypto.randomUUID(),...entry,color:'mint',banned:''};
      if (JSON.stringify(previous)===JSON.stringify(record)) continue;
      if (previous) next[idx]=record;
      else next.push(record);
      changed=true;
      const item=label(record,Boolean(previous));
      if (renamed) {
        item.title=`${previous.name} → ${record.name}`;
        item.action='改名并更新';
      }
      preview.push(item);
    }
    return changed?{characters:next}:{};
  } else if (section==='factions') {
    const known=indexNames(book.factions);
    incoming=records.filter(named).map((row,i)=>({name:named(row),region:text(row.region,80),note:text(row.note),
      kind:choose(row.kind,['宗门','王朝','盟会','学宫','其他'],known.get(key(row.name))?.kind || '其他'),
      ...(known.has(key(row.name))?{}:{color:'mint',rival:'',...mapPoint(book.factions.length+i)})}));
  } else if (section==='items') {
    const known=indexNames(book.items);
    incoming=records.filter(named).map((row)=>({name:named(row),note:text(row.note),holder:'',chapter:'',
      ...refs({holder:row.holder,chapter:row.chapter}),kind:choose(row.kind,['法宝','丹药','系统道具','金手指','其他'],known.get(key(row.name))?.kind || '其他')}));
  } else if (section==='relations' || section==='plot') {
    kind=section==='plot'?'plotLinks':'relations';
    const pendingKind=section==='plot'?'pendingPlotLinks':'pendingRelations';
    const peopleLookup=section==='relations'
      ? (book.characters || []).flatMap((person)=>[person.name,...(person.aliases || '').split(/[、，,；;\/|]+/)]
          .filter((n)=>n.trim()).map((n)=>[person.id,n]))
      : [];
    const existingLinks=book[kind] || [];
    const existingMatches=new Map();
    incoming=records.flatMap((row)=>{
      const from=refText(row.from),to=refText(row.to);
      if (!from || !to || from===to) return [];
      const item=section==='relations'
        ? {from,to,type:text(row.type,20) || '其他',note:text(row.note,240)}
        : {from,to,note:text(row.note)};
      if (section==='relations') {
        const fromId=uniqueRef(peopleLookup,from), toId=uniqueRef(peopleLookup,to);
        if (fromId && toId) {
          if (fromId===toId) return [];
          const hit=existingLinks.find((link)=>linkIdentity(kind,link)===linkIdentity(kind,{...item,from:fromId,to:toId}));
          if (hit) {
            if (!item.note || item.note===hit.note) return [];
            existingMatches.set(linkIdentity(kind,item),true);
          }
        }
      }
      return [item];
    });
    const pending=mergeRows(book[pendingKind] || [],incoming,(row)=>linkIdentity(kind,row),
      (row,exists)=>label({title:row.from+' → '+row.to,note:section==='relations'?[row.type,row.note].filter(Boolean).join(' · '):(row.note || row.type)},exists || existingMatches.has(linkIdentity(kind,row))),preview);
    return incoming.length?{[pendingKind]:pending}:{};
  } else if (section==='foreshadows') {
    incoming=records.filter(titled).map((row)=>({title:titled(row),plant:'',payoff:'',note:text(row.note),...refs({plant:row.plant,payoff:row.payoff}),
      state:book.foreshadows.find((entry)=>key(entry.title)===key(row.title))?.state || '未收'}));
  } else if (section==='timeline') {
    kind='events';
    const known=indexNames(book.events,'title');
    incoming=records.filter(titled).map((row)=>{
      const date=text(row.date,80);
      const dated=/^\d{4}-\d{2}-\d{2}$/.test(date);
      const prev=known.get(key(row.title));
      return {title:titled(row),date:dated?date:'',place:text(row.place,80),placeId:'',
        chapter:'',subplot:'',...refs({placeId:row.place,chapter:row.chapter,subplot:row.subplot}),
        progress:prev?.progressManual ? prev.progress : 'auto',
        ...(prev?.progressManual ? {progressManual:true} : {progressManual:false}),
        note:[date && !dated?'时间：'+date:'',text(row.note)].filter(Boolean).join('\n')};
    });
  } else if (section==='power') {
    const names=[...new Set(records.map((value)=>text(value,32)).filter(Boolean))];
    const defaultRealms=book.realms.length===levels.length && book.realms.every((realm,index)=>realm===levels[index]);
    if (mode==='replace' || mode!=='append' && names.length && defaultRealms && !book.characters.some(({level})=>level)) {
      const removed=book.characters.filter(({level})=>level && !names.includes(level));
      if (removed.length) throw new Error('请先调整这些角色的修为：'+removed.map(({name})=>name).join('、'));
      if (JSON.stringify(names)===JSON.stringify(book.realms)) return {};
      preview.push({title:'境界顺序',note:names.join(' → ') || '清空境界列表',action:'替换'});
      return {realms:names};
    }
    const added=names.filter((name)=>!book.realms.includes(name));
    preview.push(...added.map((title)=>({title,action:'新增境界'})));
    return added.length?{realms:[...book.realms,...added]}:{};
  } else return {};
  return incoming.length?{[kind]:mergeRows(book[kind] || [],incoming,identity,describe,preview)}:{};
}

function singleSectionProposal(book,section,result) {
  if (!result || typeof result!=='object' || Array.isArray(result)) return null;
  const preview=[];
  const secMeta=worldSettingSections.find((item)=>item.id===section);
  const rawRecords=Array.isArray(result.records) && result.records.length ? result.records
    : Array.isArray(result[section]) ? result[section]
    : secMeta?.kind && secMeta.kind!=='lore' && Array.isArray(result[secMeta.kind]) ? result[secMeta.kind]
    : [];
  const mode=result.mode==='replace' && !(Array.isArray(rawRecords) &&
    rawRecords.every((name)=>typeof name==='string' && name.trim()))?undefined:result.mode;
  let patch={};
  try { patch=mapRecords(book,section,rows(rawRecords).slice(0,32),preview,mode); }
  catch (error) { if (section==='power') throw error; }
  const rawNotes=Array.isArray(result.notes) && result.notes.length ? result.notes
    : secMeta?.kind==='lore' && Array.isArray(result.lore) ? result.lore
    : secMeta?.kind==='lore' && Array.isArray(result[section]) ? result[section]
    : secMeta?.kind==='lore' && Array.isArray(result.entries) ? result.entries
    : [];
  const notes=rows(rawNotes).slice(0,16).map((entry)=>({
    name:text(entry.name || entry.title,100),
    note:text(entry.note || entry.content || entry.detail || entry.summary,4800),
    section,category:'世界规则'
  })).filter((entry)=>entry.name && entry.note);
  if (section==='characters') {
    if (notes.length) {
      const chars=(patch.characters || book.characters || []).map((c)=>({...c}));
      let folded=false;
      for (const noteEntry of notes) {
        const matched=chars.find((c)=>c.name && noteEntry.name.includes(c.name));
        if (!matched) continue;
        const cur=String(matched.note || '').trim();
        if (!cur || noteEntry.note.includes(cur)) matched.note=noteEntry.note;
        else if (!cur.includes(noteEntry.note) && !cur.includes(noteEntry.note.slice(0,24))) {
          matched.note=`${cur}\n${noteEntry.note}`;
        }
        folded=true;
      }
      if (folded) patch.characters=chars;
    }
  } else if (notes.length) {
    patch.lore=mergeRows(book.lore,notes,(entry)=>loreSettingSection(entry)+':'+key(entry.name),label,preview);
  }
  return preview.length?{preview,patch}:null;
}

function advanceBook(book,patch) {
  const merged={...book,...patch};
  return {...merged,...resolveGuideReferences(merged)};
}

function normalizeLinkedRaw(sectionId,raw) {
  if (!raw) return null;
  const sec=worldSettingSections.find((item)=>item.id===sectionId);
  const isLore=sec?.kind==='lore';
  if (Array.isArray(raw)) {
    if (!raw.length) return null;
    return isLore?{notes:raw}:{records:raw};
  }
  if (typeof raw==='string' && raw.trim()) {
    return isLore?{notes:[{name:sectionLabel(sectionId),note:raw.trim()}]}:null;
  }
  if (typeof raw==='object') {
    if (Array.isArray(raw.records) || Array.isArray(raw.notes)) return raw;
    if (typeof raw.name==='string' && typeof raw.note==='string') {
      return isLore?{notes:[raw]}:{records:[raw]};
    }
  }
  return null;
}
function lookupLinkedValue(source,sectionId) {
  if (!source || typeof source!=='object' || Array.isArray(source)) return undefined;
  const labelName=sectionLabel(sectionId);
  const aliases={places:['地理','地点','地图'],factions:['势力','阵营'],currency:['货币'],worldview:['世界观'],core:['核心设定'],
    power:['境界','realms'],techniques:['功法'],special:['特殊'],items:['物品','器物'],characters:['角色'],relations:['关系'],
    foreshadows:['伏笔'],timeline:['events','时间线事件'],plot:['plotLinks','剧情关联'],subplots:['支线']};
  for (const candidate of [sectionId,labelName,...(aliases[sectionId] || [])]) {
    if (Object.hasOwn(source,candidate) && source[candidate]!==undefined) return source[candidate];
  }
  return undefined;
}
function buildLinkedGroups(book,primaryPatch,linkedRaw,allowedSections,topLevelResult=null) {
  const order=worldSettingSections.map(({id})=>id).filter((id)=>allowedSections.includes(id));
  let working=advanceBook(book,primaryPatch || {});
  const groups=[];
  for (const target of order) {
    const rawCandidate=lookupLinkedValue(linkedRaw,target) ?? lookupLinkedValue(topLevelResult,target);
    const raw=normalizeLinkedRaw(target,rawCandidate);
    if (!raw) continue;
    let sub=null;
    try { sub=singleSectionProposal(working,target,raw); } catch { continue; }
    if (!sub) continue;
    const owner=agentForSection(target);
    groups.push({section:target,label:sectionLabel(target),agentName:owner.name,tone:owner.tone,preview:sub.preview,raw});
    working=advanceBook(working,sub.patch);
  }
  if (allowedSections.includes('places') && !groups.some((g)=>g.section==='places')) {
    const missingPlaces=extractMissingPlacesFromBook(working);
    if (missingPlaces.length) {
      const raw={records:missingPlaces};
      let sub=null;
      try { sub=singleSectionProposal(working,'places',raw); } catch { /* ignore */ }
      if (sub) {
        const owner=agentForSection('places');
        groups.push({section:'places',label:sectionLabel('places'),agentName:owner.name,tone:owner.tone,preview:sub.preview,raw});
      }
    }
  }
  return groups;
}

export function guideProposal(book,section,result,requested,mode='cards',options={}) {
  if (!result || typeof result!=='object' || Array.isArray(result)) return null;
  const agent=agentForSection(section);
  const allowedLinked=mode==='story'?allLinkedTargets(section):(agent.linked[section] || []);
  if (section==='outline') {
    const base=buildOutlineProposal(book,result,requested,options);
    if (!base) return null;
    const linked=buildLinkedGroups(book,base.patch,result.linked,allowedLinked,result);
    return {...base,linked};
  }
  const base=singleSectionProposal(book,section,result);
  const linked=buildLinkedGroups(book,base?.patch,result.linked,allowedLinked,result);
  if (!base && !linked.length) return null;
  return {preview:base?.preview || [],patch:base?.patch || {},linked};
}

export function guideOptionsProposal(book,section,result,requested,mode='cards') {
  if (!result || typeof result!=='object') return null;
  const unwrapped=Array.isArray(result)
    ? {options:result}
    : (result.data && typeof result.data==='object' && !Array.isArray(result.data) && !result.options && !result.chapters && !result.volumes && !result.records && !result.notes
        ? result.data : result);
  const reply=text(unwrapped.reply,800);
  const defaults=['方案一 · 稳健贴合','方案二 · 强冲突反差','方案三 · 深层拓展'];
  const optionArr=Array.isArray(unwrapped.options) ? unwrapped.options
    : Array.isArray(unwrapped.plans) ? unwrapped.plans
    : Array.isArray(unwrapped.schemes) ? unwrapped.schemes
    : Array.isArray(unwrapped.proposals) ? unwrapped.proposals : null;
  const rawList=mode==='story'
    ? (optionArr?.length ? [optionArr[0]] : [unwrapped])
    : (optionArr?.length ? optionArr.slice(0,3) : [unwrapped]);
  const topLinked=unwrapped.linked && typeof unwrapped.linked==='object' && !Array.isArray(unwrapped.linked)?unwrapped.linked:null;
  const options=[];
  for (const [index,item] of rawList.entries()) {
    if (!item || typeof item!=='object' || Array.isArray(item)) continue;
    const raw=topLinked && !item.linked?{...item,linked:topLinked}:item;
    let proposal=null;
    try { proposal=guideProposal(book,section,raw,requested,mode); } catch { continue; }
    if (!proposal) continue;
    options.push({
      angle:mode==='story'?'忠实解析':(text(raw.angle,40) || defaults[index] || '方案 '+(index+1)),
      title:text(raw.title,80) || proposal.preview?.[0]?.title || proposal.scopeLabel || (mode==='story'?'按文案拆解结果':'方案 '+(index+1)),
      pitch:text(raw.pitch,360),
      raw,
      proposal
    });
  }
  if (!options.length) return null;
  return {mode,reply,options};
}

export function auditOptionsProposal(book,result) {
  if (!result || typeof result!=='object' || Array.isArray(result)) return null;
  const reply=text(result.reply,500);
  const summary=text(result.summary,800);
  const issues=rows(result.issues).slice(0,16).flatMap((item)=>{
    const title=text(item?.title,100), detail=text(item?.detail,500);
    return title && detail?[{title,detail,severity:choose(item.severity,['冲突','断链','缺漏'],'缺漏')}]:[];
  });
  const allowed=worldSettingSections.map(({id})=>id).filter((id)=>id!=='outline');
  const defaults=['方案一 · 最小改动补缺','方案二 · 强化关联扩展','方案三 · 深度冲突重整'];
  const rawList=Array.isArray(result.options) && result.options.length
    ? result.options.slice(0,3)
    : (result.linked && typeof result.linked==='object' ? [{angle:defaults[0],title:'一键串联修复',pitch:'按审校结果补齐断链与缺漏。',linked:result.linked}] : []);
  const options=[];
  for (const [index,raw] of rawList.entries()) {
    if (!raw || typeof raw!=='object' || Array.isArray(raw)) continue;
    const linked=buildLinkedGroups(book,{},raw.linked,allowed);
    if (!linked.length) continue;
    options.push({
      angle:text(raw.angle,40) || defaults[index] || '方案 '+(index+1),
      title:text(raw.title,80) || '修复方案 '+(index+1),
      pitch:text(raw.pitch,360),
      proposal:{audit:true,summary,issues,linked,patch:{}}
    });
  }
  if (!reply && !summary && !issues.length && !options.length) return null;
  return {audit:true,reply,summary,issues,options};
}

export function auditProposal(book,result) {
  if (!result || typeof result!=='object' || Array.isArray(result)) return null;
  const summary=text(result.summary,800);
  const issues=rows(result.issues).slice(0,16).flatMap((item)=>{
    const title=text(item?.title,100), detail=text(item?.detail,500);
    return title && detail?[{title,detail,severity:choose(item.severity,['冲突','断链','缺漏'],'缺漏')}]:[];
  });
  const allowed=worldSettingSections.map(({id})=>id).filter((id)=>id!=='outline');
  const linked=buildLinkedGroups(book,{},result.linked,allowed);
  if (!summary && !issues.length && !linked.length) return null;
  return {audit:true,summary,issues,linked,patch:{}};
}

export const outlineSyncSections = ['subplots','foreshadows','timeline','plot'];
export function outlineSyncContext(book) {
  const peopleById=new Map((book.characters || []).map((c)=>[c.id,c.name]));
  const placesById=new Map((book.places || []).map((p)=>[p.id,p.name]));
  const chapterById=new Map((book.chapters || []).map((c,i)=>[c.id,`第${i+1}章·${cleanChapterTitle(c.title)}`]));
  const bookMaster=(book.lore || []).find((row)=>row.guideOutline && !row.guideScope)?.note || '';
  const volumes=(book.volumes || []).map((v,i)=>({
    id:v.id,number:i+1,title:v.title,
    outline:compactStructuredOutline(v.outline,'volume',460)
  }));
  const chapters=(book.chapters || []).slice(0,120).map((c,i)=>({
    id:c.id,number:i+1,title:cleanChapterTitle(c.title),volume:c.volume,
    outline:compactStructuredOutline(c.outline,'chapter',240)
  }));
  const characters=(book.characters || []).slice(0,50).map((c)=>({
    name:c.name,role:c.role || '',status:c.status || '在世',faction:c.faction || ''
  }));
  const places=(book.places || []).slice(0,50).map((p)=>p.name);
  const existingSubplots=(book.lore || []).filter((r)=>loreSettingSection(r)==='subplots').slice(0,16).map((r)=>({name:r.name,note:text(r.note,120)}));
  const existingForeshadows=(book.foreshadows || []).slice(0,40).map((f)=>({
    title:f.title,plant:chapterById.get(f.plant) || f.plant || '',payoff:chapterById.get(f.payoff) || f.payoff || '',state:f.state || '未收',note:text(f.note,90)
  }));
  const existingEvents=(book.events || []).slice(0,45).map((ev)=>({
    title:ev.title,place:placesById.get(ev.placeId) || ev.place || '',chapter:chapterById.get(ev.chapter) || ev.chapter || '',note:text(ev.note,80)
  }));
  return {
    title:book.title,
    genre:book.settings?.genre || '',
    bookOutline:text(bookMaster,2800),
    volumes,
    chapters,
    characters,
    places,
    factions:(book.factions || []).slice(0,30).map((f)=>f.name),
    items:(book.items || []).slice(0,30).map((it)=>it.name),
    relations:(book.relations || []).slice(0,30).map((r)=>({from:peopleById.get(r.from) || r.from,to:peopleById.get(r.to) || r.to,type:r.type})),
    existingSubplots,
    existingForeshadows,
    existingEvents
  };
}
export function outlineSyncPrompt() {
  const details=outlineSyncSections.map((id)=>id+'（'+sectionLabel(id)+(schemas[id]?'：records 字段为 '+schemas[id]:'：notes 为 [{name,note}]')+'）').join('；');
  return '你是「'+worldAgents.narrative.name+'」，当前执行【按最新强约束三层大纲一键同步剧情四栏】任务。'+
    '请以 story 中最新的「全书总纲（bookOutline）、各卷卷纲（volumes[].outline 中的阶段切片/伏笔红线）与各章强约束细纲（chapters[].outline 中的场景时间/出场角色/伏笔任务/关系推进/剧情推演）」为唯一权威基准，全中文输出（严禁任何英文编号或术语），一次性精准同步对齐四个栏目：'+
    '1. subplots（支线故事）：提炼 4–6 条独立于男女主感情主线但与主线交汇的核心副线（每条 note 写清：支线起点、关键人物、推进分卷/章节区间、与主线的交汇点及结局收束）。'+
    '2. foreshadows（伏笔管理）：重点提取全书总纲「伏笔泄密红线」、各卷卷纲「伏笔任务」以及每章细纲「本章收益、代价与伏笔任务」中的全部核心伏笔并合并去重；plant（埋设）和 payoff（回收）优先精确填为 story.chapters 中已存在的具体章号（如「第1章」），尚未拆章的远期回收写明确卷名，note 写清埋设手法、保密边界与回收后果。'+
    '3. timeline（时间线）：重点依据每章细纲中的「核心场景与时间跨度」「剧情推演」和各卷「阶段切片」，按严格先后顺序重排关键时间线事件，清除过时/重复项；chapter 精确填具体章号（如「第1章」），place 严格选用 story.places 中已有简体中文地名，subplot 填对应支线名称（须与本轮 subplots 条目名完全一致）。'+
    '4. plot（情节脉络）：只使用已存在的具体章节标题、本轮产出的时间线事件标题、伏笔标题或支线名称建立 12–26 条清晰因果承接连线（from → to，note 说明因果推动与冲突升级），严禁编造不存在的节点名。'+
    '只返回 JSON 对象：{reply:"2-3句：概括本次从最新三层大纲同步了哪些支线、伏笔、时间线与情节连线",summary:"1-2句同步摘要",linked:{subplots:{notes:[{name,note}]},foreshadows:{records:[]},timeline:{records:[]},plot:{records:[]}}}。'+
    '字段规范：'+details+'。';
}
export function outlineSyncProposal(book,result) {
  if (!result || typeof result!=='object' || Array.isArray(result)) return null;
  const reply=text(result.reply,600);
  const summary=text(result.summary,600);
  const cleanBook={
    ...book,
    lore:book.lore.filter((entry)=>loreSettingSection(entry)!=='subplots'),
    foreshadows:[],
    events:[],
    plotLinks:[],
    pendingPlotLinks:[]
  };
  const linked=buildLinkedGroups(cleanBook,{},result.linked || result,outlineSyncSections,result);
  if (!linked.length) return null;
  return {sync:true,reply,summary,linked,patch:{}};
}
function clearSectionEntries(book,section) {
  if (section==='subplots') {
    return {lore:book.lore.filter((entry)=>loreSettingSection(entry)!=='subplots')};
  }
  if (section==='foreshadows') return {foreshadows:[]};
  if (section==='timeline') return {events:[]};
  if (section==='plot') return {plotLinks:[],pendingPlotLinks:[]};
  return {};
}
export function applyOutlineSync(book,proposal,selectedSections=new Set(),replaceExisting=true) {
  const trackedKeys=new Set();
  let working={...book};
  const applyStep=(patch)=>{
    if (!patch) return;
    for (const field of Object.keys(patch)) trackedKeys.add(field);
    working={...working,...patch};
    const resolved=resolveGuideReferences(working);
    for (const field of Object.keys(resolved)) trackedKeys.add(field);
    working={...working,...resolved};
  };
  const groups=(proposal.linked || []).filter((group)=>selectedSections.has(group.section));
  if (replaceExisting) {
    for (const group of groups) applyStep(clearSectionEntries(working,group.section));
  }
  for (const group of groups) {
    let sub=null;
    try { sub=singleSectionProposal(working,group.section,group.raw); } catch { continue; }
    if (sub) applyStep(sub.patch);
  }
  return Object.fromEntries([...trackedKeys].map((field)=>[field,working[field]]));
}
export function applyGuideSelection(book,proposal,selectedLinked=new Set(),{replaceSection='',rawPrimary=null}={}) {
  const trackedKeys=new Set();
  let working={...book};
  const applyStep=(patch)=>{
    if (!patch) return;
    for (const field of Object.keys(patch)) trackedKeys.add(field);
    working={...working,...patch};
    const resolved=resolveGuideReferences(working);
    for (const field of Object.keys(resolved)) trackedKeys.add(field);
    working={...working,...resolved};
  };
  if (replaceSection && outlineSyncSections.includes(replaceSection) && rawPrimary) {
    applyStep(clearSectionEntries(working,replaceSection));
    let replaced=null;
    try { replaced=singleSectionProposal(working,replaceSection,rawPrimary); } catch { replaced=null; }
    if (replaced?.patch) applyStep(replaced.patch);
    else applyStep(proposal.patch);
  } else {
    applyStep(proposal.patch);
  }
  for (const group of (proposal.linked || [])) {
    if (!selectedLinked.has(group.section)) continue;
    let sub=null;
    try { sub=singleSectionProposal(working,group.section,group.raw); } catch { continue; }
    if (sub) applyStep(sub.patch);
  }
  return Object.fromEntries([...trackedKeys].map((field)=>[field,working[field]]));
}

function outlineChapter(row,existing,volume) {
  const cleanTitle=cleanChapterTitle(row.title) || row.title;
  const cleanOutline=sanitizeOutlineText(row.outline || '');
  if (!existing) return {id:crypto.randomUUID(),volume,title:cleanTitle,html:'',outline:cleanOutline,
    stage:'大纲',conflict:0,emotion:0,guideGenerated:true};
  return {...existing,volume,title:existing.guideGenerated && !existing.html.trim()?cleanTitle:cleanChapterTitle(existing.title),
    outline:cleanOutline,stage:existing.stage==='灵感'?'大纲':existing.stage,refinement:undefined};
}
function cleanVolumeTitle(rawTitle) {
  const value=text(rawTitle,120);
  if (!value) return '';
  const match=value.normalize('NFKC').match(new RegExp('^(?:第\\s*('+numeral+')\\s*卷|卷\\s*('+numeral+'))(?:\\s*[·・:：—–\\-]\\s*|\\s+)?(.*)$'));
  if (!match) return text(value,80);
  const subtitle=text(match[3],80);
  return subtitle || ('第'+cn(outlineNumber(match[1] || match[2]) || 1)+'卷');
}
function applyScopedRows(book,scope,generatedVolumes,generatedChapters) {
  if (!generatedChapters.length) {
    throw new Error('模型未返回有效章节，请重新生成。');
  }
  const capped=scope.count && generatedChapters.length>scope.count
    ? generatedChapters.slice(0,scope.count)
    : generatedChapters;
  const expected=new Set(Array.from({length:capped.length},(_,index)=>scope.start+index));
  const ordered=new Set(capped.map((row)=>row.number));
  const numbered=ordered.size===capped.length && [...ordered].every((number)=>expected.has(number));
  const suggestions=numbered?[...capped].sort((a,b)=>a.number-b.number):capped;
  const volUpdate=generatedVolumes.find((row)=>row.id===scope.volume?.id || row.number===scope.ordinal ||
    scope.volume && key(cleanVolumeTitle(row.title))===key(scope.volume.title)) || (generatedVolumes.length===1?generatedVolumes[0]:null);
  const baseVolume=scope.volume || {id:crypto.randomUUID(),title:'第'+cn(scope.ordinal)+'卷',outline:''};
  const nextTitle=volUpdate?.title && baseVolume.title==='第'+cn(scope.ordinal)+'卷'?cleanVolumeTitle(volUpdate.title):baseVolume.title;
  const volume=volUpdate?.outline?{...baseVolume,title:nextTitle,outline:volUpdate.outline}:{...baseVolume,title:nextTitle};
  const volumes=scope.volume?book.volumes.map((entry)=>entry.id===scope.volume.id?volume:entry):[...book.volumes,volume];
  const editedVolumes=volUpdate?.outline?[{volume,ordinal:scope.ordinal,volumeLabel:volumeLabel(volume,scope.ordinal),
    outline:volume.outline,action:scope.volume?'更新卷纲':'新增分卷'}]:[];
  const changes=new Map(),additions=[];
  const edited=suggestions.map((row,index)=>{
    const existing=scope.members[scope.offset+index];
    const chapter=outlineChapter(row,existing,volume.id);
    if (existing) changes.set(existing.id,chapter);
    else additions.push(chapter);
    return {chapter,action:!existing?'新增':existing.volume!==volume.id?'移入并更新':'更新'};
  });
  const chapters=book.chapters.map((chapter)=>changes.get(chapter.id) || chapter);
  chapters.splice(scope.insertAt,0,...additions);
  return {chapters,volumes,edited,editedVolumes,volume,shifted:additions.length>0 && scope.insertAt<book.chapters.length};
}
function resolveOrCreateVolume(volumes,rawVolume,explicitNumber=0) {
  const value=text(rawVolume,120);
  if (!value && !explicitNumber) return null;
  if (value) {
    const direct=volumes.find((entry)=>entry.id===value || key(entry.title)===key(value));
    if (direct) return direct;
  }
  const normalized=value.normalize('NFKC');
  const match=normalized.match(new RegExp('^(?:第\\s*('+numeral+')\\s*卷|卷\\s*('+numeral+'))(?:\\s*[·・:：—–\\-]\\s*|\\s+)?(.*)$'));
  const ordinal=outlineNumber(match?.[1] || match?.[2]) || (Number.isSafeInteger(explicitNumber) && explicitNumber>0?explicitNumber:0);
  const subtitle=match?text(match[3],80):text(value,80);
  if (subtitle) {
    const bySubtitle=volumes.find((entry)=>key(entry.title)===key(subtitle));
    if (bySubtitle) return bySubtitle;
  }
  if (ordinal && ordinal>=1 && ordinal<=volumes.length) {
    const existing=volumes[ordinal-1];
    if (subtitle && existing.title==='第'+cn(ordinal)+'卷') {
      volumes[ordinal-1]={...existing,title:subtitle};
    }
    return volumes[ordinal-1];
  }
  const title=subtitle || (ordinal?'第'+cn(ordinal)+'卷':text(value,80));
  const created={id:crypto.randomUUID(),title,outline:''};
  volumes.push(created);
  return created;
}
function resolveChapterAnchorId(originalChapters, rawRef, volumeId='') {
  if (rawRef===undefined || rawRef===null || rawRef==='') return '';
  if (typeof rawRef==='number' && Number.isSafeInteger(rawRef) && rawRef>=1) {
    return originalChapters[rawRef-1]?.id || '';
  }
  const value=text(String(rawRef),120);
  if (!value) return '';
  const direct=originalChapters.find((c)=>c.id===value || key(c.title)===key(value));
  if (direct) return direct.id;
  const numMatch=value.normalize('NFKC').match(new RegExp('^(?:第\\s*)?('+numeral+')(?:\\s*章)?(?:\\s*[·・:：—–\\-\\s]+(.*))?$'));
  if (numMatch) {
    const n=outlineNumber(numMatch[1]);
    if (n && n>=1 && n<=originalChapters.length) return originalChapters[n-1].id;
    const sub=text(numMatch[2],80);
    if (sub) {
      const byTitle=originalChapters.find((c)=>key(c.title)===key(sub));
      if (byTitle) return byTitle.id;
    }
  }
  const scoped=volumeId?originalChapters.filter((c)=>c.volume===volumeId):originalChapters;
  const fuzzy=scoped.find((c)=>key(c.title).includes(key(value)) || key(value).includes(key(c.title)));
  return fuzzy?.id || '';
}
function applyWholeRows(book,generatedVolumes,generatedChapters,removeChapterRefs=[]) {
  const originalChapters=book.chapters || [];
  let chapters=[...originalChapters];
  const volumes=book.volumes.length?book.volumes.map((v)=>({...v})):[{id:crypto.randomUUID(),title:'第一卷',outline:''}];
  const existingVolIds=new Set(book.volumes.map((v)=>v.id));
  const normCmp=(s)=>text(s,8000).replace(/\s+/g,'');
  const editedVolumes=[];
  for (const [index,row] of generatedVolumes.entries()) {
    const num=Number.isSafeInteger(row.number) && row.number>0?row.number:index+1;
    const rawRef=row.id || row.title || ('第'+cn(num)+'卷');
    const target=resolveOrCreateVolume(volumes,rawRef,num);
    if (!target) continue;
    const idx=volumes.findIndex((v)=>v.id===target.id);
    const cleanedTitle=row.title?cleanVolumeTitle(row.title):target.title;
    const isNew=!existingVolIds.has(target.id);
    const nextTitle=cleanedTitle || target.title;
    const nextOutline=row.outline || target.outline || '';
    const changed=isNew || normCmp(nextTitle)!==normCmp(target.title) || (row.outline && normCmp(nextOutline)!==normCmp(target.outline));
    if (!changed) continue;
    const updated={...target,title:nextTitle,outline:nextOutline};
    volumes[idx]=updated;
    editedVolumes.push({volume:updated,ordinal:idx+1,volumeLabel:volumeLabel(updated,idx+1),
      outline:updated.outline,action:isNew?'新增分卷':'更新卷纲'});
  }
  const removedIds=new Set();
  const removedPreview=[];
  for (const ref of removeChapterRefs) {
    const id=resolveChapterAnchorId(originalChapters,ref);
    if (!id || removedIds.has(id)) continue;
    const target=chapters.find((c)=>c.id===id);
    if (!target || target.html?.trim()) continue;
    removedIds.add(id);
    const volIdx=volumes.findIndex((v)=>v.id===target.volume);
    removedPreview.push({title:target.title,outline:'（将删除此未写正文空章）',number:originalChapters.indexOf(target)+1,
      volumeLabel:volumeLabel(volumes[Math.max(0,volIdx)],Math.max(1,volIdx+1)),action:'删除'});
  }
  if (removedIds.size) chapters=chapters.filter((c)=>!removedIds.has(c.id));

  const matched=new Set();
  const edited=[];
  let shifted=false;
  const lastInsertedAfter=new Map();
  for (const row of generatedChapters) {
    const volume=resolveOrCreateVolume(volumes,row.volume);
    const available=(chapter)=>chapter && !matched.has(chapter.id) && (!volume || volume.id===chapter.volume);
    const exact=(row.id?chapters.find((chapter)=>row.id===chapter.id && !matched.has(chapter.id)):null) ||
      chapters.find((chapter)=>key(row.title)===key(chapter.title) && available(chapter));
    const existing=exact || null;
    const afterAnchorId=!existing?resolveChapterAnchorId(originalChapters,row.insertAfter,volume?.id || ''):'';
    const beforeAnchorId=!existing && !afterAnchorId?resolveChapterAnchorId(originalChapters,row.insertBefore,volume?.id || ''):'';
    const anchorChapter=(afterAnchorId || beforeAnchorId)?originalChapters.find((c)=>c.id===(afterAnchorId || beforeAnchorId)):null;
    const target=volume?.id || existing?.volume || anchorChapter?.volume || volumes[0].id;
    const chapter=outlineChapter(row,existing,target);
    matched.add(chapter.id);
    if (existing) {
      chapters[chapters.indexOf(existing)]=chapter;
      const unchanged=normCmp(existing.title)===normCmp(chapter.title) && normCmp(existing.outline)===normCmp(chapter.outline) && existing.volume===chapter.volume;
      if (!unchanged) edited.push({chapter,action:'更新'});
    } else {
      const volOrd=volumes.findIndex(({id})=>id===target)+1;
      const volEnd=volumeInsertIndex(volumes,chapters,volOrd);
      const volStart=volOrd>1?volumeInsertIndex(volumes,chapters,volOrd-1):0;
      let insertPos=volEnd;
      let action='新增';
      if (afterAnchorId) {
        const chainId=lastInsertedAfter.get(afterAnchorId) || afterAnchorId;
        const pos=chapters.findIndex((c)=>c.id===chainId);
        if (pos>=0) {
          insertPos=pos+1;
          lastInsertedAfter.set(afterAnchorId,chapter.id);
          action='插入';
        }
      } else if (beforeAnchorId) {
        const pos=chapters.findIndex((c)=>c.id===beforeAnchorId);
        if (pos>=0) {
          insertPos=pos;
          action='插入';
        }
      } else if (Number.isSafeInteger(row.number) && row.number-1>=volStart && row.number-1<volEnd) {
        insertPos=row.number-1;
        action='插入';
      }
      if (insertPos<chapters.length) shifted=true;
      chapters.splice(insertPos,0,chapter);
      edited.push({chapter,action});
    }
  }
  const refCleanup={};
  if (removedIds.size) {
    for (const kind of ['events','ideas','items','foreshadows','characters']) {
      const list=book[kind] || [];
      let changed=false;
      const next=list.map((item)=>{
        let updated=item;
        for (const field of ['chapter','plant','payoff','exitChapter']) {
          if (removedIds.has(item[field])) {
            if (updated===item) updated={...item};
            updated[field]='';
            changed=true;
          }
        }
        return updated;
      });
      if (changed) refCleanup[kind]=next;
    }
  }
  const activeChapter=removedIds.has(book.activeChapter)?(chapters[0]?.id || ''):(book.activeChapter || chapters[0]?.id || '');
  return {chapters,volumes,edited,editedVolumes,removedPreview,shifted,refCleanup,activeChapter};
}
function applyReplaceVolumeRows(book,targetVolumeId,generatedVolumes,generatedChapters) {
  const volumes=book.volumes.length?book.volumes.map((v)=>({...v})):[{id:crypto.randomUUID(),title:'第一卷',outline:''}];
  const ordinal=volumes.findIndex((v)=>v.id===targetVolumeId)+1 || volumes.length;
  const baseVolume=volumes[ordinal-1];
  const volUpdate=generatedVolumes.find((row)=>row.id===baseVolume.id || row.number===ordinal ||
    key(cleanVolumeTitle(row.title))===key(baseVolume.title)) || (generatedVolumes.length===1?generatedVolumes[0]:null);
  const nextTitle=volUpdate?.title && baseVolume.title==='第'+cn(ordinal)+'卷'?cleanVolumeTitle(volUpdate.title):baseVolume.title;
  const volume=volUpdate?.outline?{...baseVolume,title:nextTitle,outline:volUpdate.outline}:{...baseVolume,title:nextTitle};
  volumes[ordinal-1]=volume;
  const editedVolumes=volUpdate?.outline?[{volume,ordinal,volumeLabel:volumeLabel(volume,ordinal),
    outline:volume.outline,action:'更新卷纲'}]:[];
  const removedIds=new Set(book.chapters.filter((c)=>c.volume===volume.id).map((c)=>c.id));
  const kept=book.chapters.filter((c)=>c.volume!==volume.id);
  const insertAt=volumeInsertIndex(volumes,kept,ordinal);
  const numbered=generatedChapters.every((row)=>Number.isSafeInteger(row.number) && row.number>0) &&
    new Set(generatedChapters.map((row)=>row.number)).size===generatedChapters.length;
  const ordered=numbered?[...generatedChapters].sort((a,b)=>a.number-b.number):generatedChapters;
  const additions=ordered.map((row)=>outlineChapter(row,null,volume.id));
  const chapters=[...kept];
  chapters.splice(insertAt,0,...additions);
  const edited=additions.map((chapter)=>({chapter,action:'替换'}));
  const refCleanup={};
  if (removedIds.size) {
    for (const kind of ['events','ideas','items','foreshadows','characters']) {
      const list=book[kind] || [];
      let changed=false;
      const next=list.map((item)=>{
        let updated=item;
        for (const field of ['chapter','plant','payoff','exitChapter']) {
          if (removedIds.has(item[field])) {
            if (updated===item) updated={...item};
            updated[field]='';
            changed=true;
          }
        }
        return updated;
      });
      if (changed) refCleanup[kind]=next;
    }
  }
  const activeChapter=removedIds.has(book.activeChapter)?(additions[0]?.id || chapters[0]?.id || ''):(book.activeChapter || additions[0]?.id || chapters[0]?.id || '');
  return {chapters,volumes,edited,editedVolumes,volume,shifted:insertAt<kept.length,refCleanup,activeChapter};
}
function buildOutlineProposal(book,result,requested,{replaceVolume=false}={}) {
  const generatedVolumes=rows(result.volumes).flatMap((row)=>{
    const title=text(row?.title || row?.name,120), outline=sanitizeOutlineText(text(row?.outline || row?.note || row?.summary,12000));
    return title || outline?[{id:text(row.id,120),number:Number(row.number),title,outline}]:[];
  }).slice(0,60);
  const generatedChapters=rows(result.chapters).flatMap((row)=>{
    const title=text(row?.title || row?.name,100),outline=sanitizeOutlineText(text(row?.outline || row?.summary || row?.content || row?.detail,8000));
    return title && outline?[{
      id:text(row.id,120),volume:text(row.volume,120),title,outline,number:Number(row.number),
      insertAfter:row.insertAfter ?? row.after ?? '',
      insertBefore:row.insertBefore ?? row.before ?? ''
    }]:[];
  }).slice(0,120);
  const removeChapterRefs=rows(result.removeChapters).map((item)=>typeof item==='object'?(item.id || item.title || item.number):item).filter(Boolean).slice(0,40);
  const rawOutline=sanitizeOutlineText(text(result.outline,24000));
  if (!rawOutline && !generatedVolumes.length && !generatedChapters.length && !removeChapterRefs.length) return null;
  let scope=requested;
  if (!scope && result.target?.volume && generatedChapters.length) {
    const ordinal=book.volumes.findIndex((volume)=>volume.id===result.target.volume || volume.title===result.target.volume)+1;
    if (ordinal>0) {
      try { scope=resolveOutlineScope(book,{ordinal,start:result.target.start,count:result.target.count}); }
      catch { scope=null; }
    }
  }
  const useScoped=Boolean(scope && generatedChapters.length);
  const basePlan=useScoped
    ? applyScopedRows(book,scope,generatedVolumes,generatedChapters)
    : applyWholeRows(book,generatedVolumes,generatedChapters,removeChapterRefs);
  const uniqueVolIds=new Set(basePlan.edited.map(({chapter})=>chapter.volume));
  const singleTargetVolumeId=useScoped?basePlan.volume.id:(uniqueVolIds.size===1?[...uniqueVolIds][0]:'');
  const plan=replaceVolume && singleTargetVolumeId && generatedChapters.length
    ? applyReplaceVolumeRows(book,singleTargetVolumeId,generatedVolumes,generatedChapters)
    : basePlan;
  const targetVolIndex=singleTargetVolumeId?plan.volumes.findIndex((entry)=>entry.id===singleTargetVolumeId):-1;
  const targetVolumeLabel=targetVolIndex>=0?volumeLabel(plan.volumes[targetVolIndex],targetVolIndex+1):'';
  const existingVolChaptersCount=singleTargetVolumeId?book.chapters.filter((c)=>c.volume===singleTargetVolumeId).length:0;
  const canReplaceVolume=Boolean(singleTargetVolumeId && generatedChapters.length && (useScoped || !existingVolChaptersCount || generatedChapters.length>=existingVolChaptersCount));
  const scopeLabel=useScoped?scope.label+' · '+chapterRange(scope.start,generatedChapters.length):'';
  let lore=book.lore;
  const existingGuide=book.lore.find((entry)=>entry.guideOutline && !entry.guideScope);
  const outlineChanged=Boolean(!useScoped && rawOutline && (!existingGuide || rawOutline.replace(/\s+/g,'')!==String(existingGuide.note || '').replace(/\s+/g,'')));
  if (outlineChanged) {
    const note={id:existingGuide?.id || crypto.randomUUID(),name:'AI 生成的全书大纲',
      category:'世界规则',section:'outline',note:rawOutline,guideOutline:true};
    lore=existingGuide?book.lore.map((entry)=>entry===existingGuide?note:entry):[...book.lore,note];
  }
  const chapters=[
    ...plan.edited.map(({chapter,action})=>{
      const ordinal=plan.volumes.findIndex((entry)=>entry.id===chapter.volume)+1;
      return {title:chapter.title,outline:chapter.outline,number:plan.chapters.indexOf(chapter)+1,
        volumeLabel:volumeLabel(plan.volumes[ordinal-1],ordinal),action};
    }),
    ...(plan.removedPreview || [])
  ].sort((a,b)=>a.number-b.number);
  const volumes=plan.editedVolumes || [];
  if (!outlineChanged && !volumes.length && !chapters.length) return null;
  return {outline:outlineChanged?rawOutline:'',volumes,chapters,scopeLabel,targetVolumeId:canReplaceVolume?singleTargetVolumeId:'',targetVolumeLabel,
    continuity:rows(result.continuity).map((note)=>text(note,220)).filter(Boolean).slice(0,4),
    shifted:plan.shifted,newVolume:Boolean((useScoped && !scope.volume) || plan.volumes.length>book.volumes.length),patch:{
    ...(plan.refCleanup || {}),
    chapters:plan.chapters,volumes:plan.volumes,lore,
    activeChapter:plan.activeChapter ?? (book.activeChapter || plan.chapters[0]?.id || '')
  }};
}

export function chapterProseSyncPrompt() {
  return [
    '你是中文长篇小说的连续性总编剧与设定同步官。',
    '请对比本章已写出的真实正文（prose）与现有设定索引，提取本章真实发生的剧情变化，反哺同步「章节细纲、时间线事件、伏笔管理、支线故事、情节脉络」，防止后续章节吃书。',
    '必须只输出一个合法 JSON 对象，严禁输出任何解释或 Markdown 围栏，字段结构如下：',
    '{"outlineChanged":false,"outline":"","events":[{"title":"","place":"","date":"","subplot":"","note":""}],"foreshadows":[{"title":"","action":"plant|payoff","note":""}],"subplots":[{"name":"","note":""}],"plotLinks":[{"from":"","to":"","note":""}]}',
    '硬性要求：',
    '1. 只提取 prose 中真实写出的内容，严禁脑补未写剧情，也严禁改动其他章节的记录。',
    '2. outline：仅当原章纲为空时，才设 outlineChanged=true 并补充本章细纲；若原章纲已是结构化强约束细纲（含【逻辑控制台】/【剧情推演】且超过 260 字），**严禁把原章纲缩水改写成 80–160 字简述**——正文符合原章纲时设 outlineChanged=false 且 outline 留空，仅当正文出现实质剧情偏离时在 outline 中写 1–2 句简短的「正文实写偏差校注」（系统会自动追加保留原强约束细纲）。',
    '3. events：提取 1–2 条本章最核心的已发生事件，place 尽量严格选用 places 列表中已有的简体中文地名；若 existingChapterEvents 已有对应事件则沿用其标题做精炼更新。',
    '4. foreshadows：若本章新埋下伏笔设 action="plant"；若本章明确回收/揭晓了 openForeshadows 中的已有伏笔，请严格沿用其原 title 并设 action="payoff"。没有则输出 []。',
    '5. subplots：仅记录本章确实推进或新开启的支线，尽量沿用 subplots 列表中已有名称，note 用一句话写清本章最新进展。没有则输出 []。',
    '6. plotLinks：优先将 previousEvents 中与本章有直接因果承接的前置事件（from）连到本章新事件（to），note 用 8–24 字写明因果承接。'
  ].join('\n');
}

export function chapterProseSyncContext(book, chapter) {
  const chIndex=(book.chapters || []).findIndex((c)=>c.id===chapter.id);
  const vol=(book.volumes || []).find((v)=>v.id===chapter.volume);
  const fullProse=plain(chapter.html || '');
  const prose=fullProse.length>6500
    ? `${fullProse.slice(0,3500)}\n……（中段略）……\n${fullProse.slice(-2800)}`
    : fullProse;
  const chapterOrder=new Map((book.chapters || []).map((c,i)=>[c.id,i]));
  const existingChapterEvents=(book.events || [])
    .filter((ev)=>ev.chapter===chapter.id)
    .map((ev)=>({title:ev.title,place:ev.place || '',note:(ev.note || '').slice(0,120)}));
  const previousEvents=(book.events || [])
    .filter((ev)=>ev.chapter && ev.chapter!==chapter.id && (chapterOrder.get(ev.chapter) ?? 99999) < (chIndex >= 0 ? chIndex : 99999))
    .sort((a,b)=>(chapterOrder.get(a.chapter) ?? 0)-(chapterOrder.get(b.chapter) ?? 0))
    .slice(-5)
    .map((ev)=>{
      const evChIdx=chapterOrder.get(ev.chapter);
      return {title:ev.title,place:ev.place || '',chapter:evChIdx>=0?`第${evChIdx+1}章`:'',note:(ev.note || '').slice(0,80)};
    });
  const openForeshadows=(book.foreshadows || [])
    .filter((f)=>f.state!=='已收')
    .slice(0,25)
    .map((f)=>({title:f.title,note:(f.note || '').slice(0,80)}));
  const subplots=(book.lore || [])
    .filter((entry)=>loreSettingSection(entry)==='subplots')
    .slice(0,20)
    .map((entry)=>({name:entry.name,note:(entry.note || '').slice(0,100)}));
  const places=(book.places || []).slice(0,45).map((p)=>p.name);
  return JSON.stringify({
    bookTitle:book.title,
    volume:vol?.title || '',
    chapterNumber:chIndex+1,
    chapterTitle:cleanChapterTitle(chapter.title),
    existingOutline:(chapter.outline || '').slice(0,500),
    prose,
    existingChapterEvents,
    previousEvents,
    openForeshadows,
    subplots,
    places
  });
}

export function applyChapterProseSync(book, chapter, raw) {
  const emptyResult={
    changed:false,summaryParts:[],
    updatedOutline:false,addedEvents:0,updatedEvents:0,
    addedForeshadows:0,paidForeshadows:0,updatedSubplots:0,addedLinks:0
  };
  if (!book || !chapter || !raw || typeof raw!=='object' || Array.isArray(raw)) return emptyResult;
  const chIndex=(book.chapters || []).findIndex((c)=>c.id===chapter.id);
  const chNum=chIndex>=0?chIndex+1:1;
  let updatedOutline=false, addedEvents=0, updatedEvents=0, addedForeshadows=0, paidForeshadows=0, updatedSubplots=0, addedLinks=0;

  // 1. Chapter outline calibration (NEVER overwrite/shrink an existing structured strong-constraint outline!)
  const incomingOutline=text(raw.outline,2000);
  const curOutline=(chapter.outline || '').trim();
  const isStructuredOutline=curOutline.length>=260 || /【逻辑控制台】|【剧情推演/.test(curOutline);
  const shouldUpdateOutline=incomingOutline.length>=12 && (raw.outlineChanged===true || !curOutline) &&
    incomingOutline.replace(/\s+/g,'')!==curOutline.replace(/\s+/g,'');
  if (shouldUpdateOutline) {
    if (!curOutline || !isStructuredOutline) {
      chapter.outline=incomingOutline;
      updatedOutline=true;
    } else if (!curOutline.includes(incomingOutline.slice(0,Math.min(18,incomingOutline.length)))) {
      const noteBlock=`\n\n## 【正文实写偏差校注】\n- ${incomingOutline.replace(/^##\s*【正文实写偏差校注】\s*/,'').trim()}`;
      chapter.outline=curOutline.replace(/\n*##\s*【正文实写偏差校注】[\s\S]*$/,'').trim()+noteBlock;
      updatedOutline=true;
    }
  }

  // 2. Subplots non-destructive upsert (never deletes existing subplot history)
  book.lore ||= [];
  const findSubplot=(name)=>{
    const k=key(name);
    if (!k) return null;
    const list=book.lore.filter((entry)=>loreSettingSection(entry)==='subplots');
    return list.find((entry)=>key(entry.name)===k) ||
      (k.length>=3 ? list.find((entry)=>key(entry.name).includes(k) || k.includes(key(entry.name))) : null);
  };
  for (const row of rows(raw.subplots).slice(0,5)) {
    const name=text(row?.name || row?.title,80);
    const note=text(row?.note || row?.progress || row?.summary,500);
    if (!name || !note) continue;
    const hit=findSubplot(name);
    const stamp=`第${chNum}章：${note}`;
    if (hit) {
      const existingNote=(hit.note || '').trim();
      const probe=note.slice(0,Math.min(18,note.length));
      if (!probe || !existingNote.includes(probe)) {
        hit.note=(existingNote ? `${existingNote}\n${stamp}` : stamp).slice(0,1600);
        updatedSubplots++;
      }
    } else {
      book.lore.push({id:crypto.randomUUID(),name,category:'世界规则',section:'subplots',note:stamp});
      updatedSubplots++;
    }
  }

  // 3. Timeline events non-destructive upsert for THIS chapter only
  book.events ||= [];
  const places=book.places || [];
  const matchPlace=(rawName)=>{
    const k=key(rawName);
    if (!k) return null;
    const exact=places.find((p)=>key(p.name)===k);
    if (exact) return exact;
    if (k.length>=2) {
      const partial=places.filter((p)=>key(p.name).includes(k) || k.includes(key(p.name)));
      if (partial.length===1) return partial[0];
    }
    return null;
  };
  const chapterOrder=new Map((book.chapters || []).map((c,i)=>[c.id,i]));
  const priorEvents=(book.events || [])
    .filter((ev)=>ev.chapter && ev.chapter!==chapter.id && (chapterOrder.get(ev.chapter) ?? 99999) < chIndex)
    .sort((a,b)=>(chapterOrder.get(a.chapter) ?? 0)-(chapterOrder.get(b.chapter) ?? 0));
  const lastPrevEvent=priorEvents.at(-1) || null;
  const touchedEventIds=[];
  for (const row of rows(raw.events).slice(0,3)) {
    const title=text(row?.title || row?.name,80);
    if (!title) continue;
    const titleKey=key(title);
    const rawPlace=text(row?.place,80);
    const placeObj=matchPlace(rawPlace);
    const rawDate=text(row?.date,80);
    const dated=/^\d{4}-\d{2}-\d{2}$/.test(rawDate);
    const subHit=findSubplot(text(row?.subplot,80));
    const note=[rawDate && !dated?'时间：'+rawDate:'',text(row?.note,600)].filter(Boolean).join('\n');
    const existing=book.events.find((ev)=>ev.chapter===chapter.id && key(ev.title)===titleKey)
      || book.events.find((ev)=>(!ev.chapter || ev.chapter===chapter.id) && key(ev.title)===titleKey);
    if (existing) {
      let evChanged=false;
      if (existing.chapter!==chapter.id) { existing.chapter=chapter.id; evChanged=true; }
      if (placeObj && existing.placeId!==placeObj.id) { existing.placeId=placeObj.id; existing.place=placeObj.name; evChanged=true; }
      else if (!existing.place && rawPlace) { existing.place=rawPlace; evChanged=true; }
      if (dated && existing.date!==rawDate) { existing.date=rawDate; evChanged=true; }
      if (subHit && existing.subplot!==subHit.id) { existing.subplot=subHit.id; evChanged=true; }
      if (note && note!==existing.note && note.length>=(existing.note || '').length*0.6) { existing.note=note; evChanged=true; }
      if (existing.progress!=='已发生') { existing.progress='已发生'; existing.progressManual=false; evChanged=true; }
      if (evChanged) updatedEvents++;
      touchedEventIds.push(existing.id);
    } else {
      const created={
        id:crypto.randomUUID(), title, date:dated?rawDate:'',
        place:placeObj?.name || rawPlace, placeId:placeObj?.id || '',
        chapter:chapter.id, subplot:subHit?.id || '',
        progress:'已发生', progressManual:false, note
      };
      book.events.push(created);
      addedEvents++;
      touchedEventIds.push(created.id);
    }
  }

  // 4. Foreshadows non-destructive plant / payoff sync
  book.foreshadows ||= [];
  for (const row of rows(raw.foreshadows).slice(0,6)) {
    const title=text(row?.title || row?.name,100);
    if (!title) continue;
    const titleKey=key(title);
    const actionRaw=String(row?.action || row?.state || '').trim();
    const isPayoff=/payoff|收|回收|揭晓|已收|兑现/i.test(actionRaw);
    const note=text(row?.note,500);
    let existing=book.foreshadows.find((f)=>key(f.title)===titleKey);
    if (!existing && titleKey.length>=3) {
      const candidates=book.foreshadows.filter((f)=>(!isPayoff || f.state!=='已收') && (key(f.title).includes(titleKey) || titleKey.includes(key(f.title))));
      if (candidates.length===1) existing=candidates[0];
    }
    if (isPayoff) {
      if (existing) {
        let fChanged=false;
        if (existing.state!=='已收') { existing.state='已收'; fChanged=true; }
        if (!existing.payoff) { existing.payoff=chapter.id; fChanged=true; }
        if (note && !(existing.note || '').includes(note.slice(0,Math.min(16,note.length)))) {
          existing.note=((existing.note || '').trim() ? `${existing.note.trim()}\n第${chNum}章回收：${note}` : `第${chNum}章回收：${note}`).slice(0,1200);
          fChanged=true;
        }
        if (fChanged) paidForeshadows++;
      } else {
        book.foreshadows.push({
          id:crypto.randomUUID(), title, plant:'', payoff:chapter.id,
          state:'已收', note:note || `第${chNum}章回收`
        });
        paidForeshadows++;
      }
    } else if (existing) {
      let fChanged=false;
      if (!existing.plant) { existing.plant=chapter.id; fChanged=true; }
      if (note && !existing.note) { existing.note=note; fChanged=true; }
      if (fChanged) addedForeshadows++;
    } else {
      book.foreshadows.push({
        id:crypto.randomUUID(), title, plant:chapter.id, payoff:'',
        state:'未收', note
      });
      addedForeshadows++;
    }
  }

  // 5. Plot links (connect prior event -> current chapter event so World Map & Plot Canvas stay linked)
  book.plotLinks ||= [];
  const nodeEntries=plotLinkChoices(book).flatMap(([id,label])=>[
    [id,label],
    [id,label.split(' · ').slice(1).join(' · ')]
  ]);
  const hasPlotLink=(from,to)=>book.plotLinks.some((l)=>l.from===from && l.to===to);
  for (const row of rows(raw.plotLinks).slice(0,4)) {
    const fromText=refText(row?.from), toText=refText(row?.to);
    if (!fromText || !toText || fromText===toText) continue;
    const fromKey=uniqueRef(nodeEntries,fromText);
    const toKey=uniqueRef(nodeEntries,toText);
    if (!fromKey || !toKey || fromKey===toKey || hasPlotLink(fromKey,toKey)) continue;
    book.plotLinks.push({id:crypto.randomUUID(),from:fromKey,to:toKey,note:text(row?.note,200)});
    addedLinks++;
  }
  if (!addedLinks && touchedEventIds.length && lastPrevEvent) {
    const fromKey=`event:${lastPrevEvent.id}`;
    const toKey=`event:${touchedEventIds[0]}`;
    const alreadyConnected=book.plotLinks.some((l)=>l.to===toKey);
    if (fromKey!==toKey && !alreadyConnected && !hasPlotLink(fromKey,toKey)) {
      book.plotLinks.push({id:crypto.randomUUID(),from:fromKey,to:toKey,note:'章节顺承推进'});
      addedLinks++;
    }
  }

  const summaryParts=[];
  if (updatedOutline) summaryParts.push('细纲已校准');
  if (addedEvents || updatedEvents) summaryParts.push(`时间线 ${addedEvents?`+${addedEvents}`:''}${addedEvents && updatedEvents?'/':''}${updatedEvents?`更新${updatedEvents}`:''}`);
  if (addedForeshadows || paidForeshadows) {
    const fp=[];
    if (addedForeshadows) fp.push(`埋${addedForeshadows}`);
    if (paidForeshadows) fp.push(`收${paidForeshadows}`);
    summaryParts.push(`伏笔 ${fp.join('/')}`);
  }
  if (updatedSubplots) summaryParts.push(`支线 ${updatedSubplots}`);
  if (addedLinks) summaryParts.push(`情节连线 +${addedLinks}`);
  const changed=summaryParts.length>0;
  return {changed,summaryParts,updatedOutline,addedEvents,updatedEvents,addedForeshadows,paidForeshadows,updatedSubplots,addedLinks};
}
