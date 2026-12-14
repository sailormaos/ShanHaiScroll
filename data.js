export const stages = ['灵感', '大纲', '细纲', '草稿', '润色', '定稿'];
export const levels = ['凡人', '练气', '筑基', '金丹', '元婴', '化神', '渡劫'];
export const foreshadowStates = ['未收', '已收', '烂尾'];
export const characterStatuses = ['在世', '尚未出场', '失踪或失散', '重伤或昏迷', '被囚或受控', '已故', '隐居或退场'];
export const relationTypes = [
  '恋爱', '夫妻', '婚约', '暗恋', '前任', '青梅竹马', '暧昧拉扯', '强取豪夺',
  '亲属', '父子', '母女', '兄妹', '姐弟', '师徒', '同门',
  '同盟', '挚友', '主仆', '上下级', '君臣', '交易合作', '恩人',
  '仇敌', '宿敌', '情敌', '竞争对手', '利用与被利用', '监视掌控', '旧识', '其他'
];
export const worldSettingSections = [
  {id:'worldview', label:'世界观设定', icon:'book', kind:'lore', create:'新建世界观设定'},
  {id:'core', label:'故事核心', icon:'spark', kind:'lore', create:'新建核心设定'},
  {id:'places', label:'地理地图', icon:'map', kind:'places', create:'新增地点'},
  {id:'factions', label:'势力阵营', icon:'flag', kind:'factions', create:'新增势力'},
  {id:'currency', label:'货币体系', icon:'layers', kind:'lore', create:'新建货币设定'},
  {id:'power', label:'力量体系', icon:'pulse', kind:'realms', create:'编辑境界'},
  {id:'techniques', label:'功法体系', icon:'book', kind:'lore', create:'新建功法'},
  {id:'special', label:'特殊设定', icon:'spark', kind:'lore', create:'新建特殊设定'},
  {id:'characters', label:'角色管理', icon:'users', kind:'characters', create:'新增角色'},
  {id:'relations', label:'人物关系图', icon:'graph', kind:'relations', create:'添加关系'},
  {id:'items', label:'物品列表', icon:'box', kind:'items', create:'新增物品'},
  {id:'outline', label:'大纲设定', icon:'file', kind:'chapters', create:'新建章节'},
  {id:'subplots', label:'支线故事', icon:'branch', kind:'lore', create:'新建支线'},
  {id:'foreshadows', label:'伏笔管理', icon:'flag', kind:'foreshadows', create:'埋下伏笔'},
  {id:'timeline', label:'时间线', icon:'clock', kind:'events', create:'新增事件'},
  {id:'plot', label:'情节脉络', icon:'branch', kind:'plotLinks', create:'添加连线'}
];
export const plotLanes=[
  ['unplaced','待编排'],['setup','铺垫'],['develop','推进'],
  ['turn','转折'],['climax','高潮'],['resolve','收束']
];
export const plotNodeKinds = {
  chapters:{prefix:'',label:'章节',icon:'file',tone:'mint'},
  events:{prefix:'event:',label:'事件',icon:'clock',tone:'blue'},
  foreshadows:{prefix:'payoff:',label:'伏笔',icon:'flag',tone:'amber'},
  characters:{prefix:'person:',label:'人物',icon:'users',tone:'blue'},
  items:{prefix:'item:',label:'物品',icon:'box',tone:'pink'},
  places:{prefix:'place:',label:'地点',icon:'pin',tone:'mint'},
  factions:{prefix:'faction:',label:'势力',icon:'flag',tone:'amber'},
  lore:{prefix:'lore:',label:'设定 / 支线',icon:'book',tone:'mint'},
  ideas:{prefix:'idea:',label:'灵感',icon:'spark',tone:'blue'}
};
export const plotNodeSize={width:176,height:66};
export const plotGroupSize={width:440,height:246,pad:20,header:44};
export const plotGroupMinimum={width:plotNodeSize.width+2*plotGroupSize.pad,height:plotGroupSize.header+plotNodeSize.height+2*plotGroupSize.pad};
export const plotGroupColors=[['mint','青绿'],['blue','靛蓝'],['amber','琥珀'],['pink','朱砂']];
export function plotNodeKey(kind,id) {
  return Object.hasOwn(plotNodeKinds,kind)?plotNodeKinds[kind].prefix+id:null;
}
export function validPlotGroup(group) {
  return group && typeof group.id==='string' && typeof group.title==='string' && group.title.trim() &&
    plotGroupColors.some(([color])=>color===group.color) &&
    [group.x,group.y,group.width,group.height].every(Number.isFinite) &&
    group.width>=plotGroupMinimum.width && group.height>=plotGroupMinimum.height &&
    Array.isArray(group.members) && group.members.every((key)=>typeof key==='string');
}
export function plotGroups(book) {
  return Array.isArray(book.plotGroups)?book.plotGroups.filter(validPlotGroup):[];
}
export function plotCardLabel(card) {
  if (card.kind==='chapters') return '第'+card.number+'章';
  if (card.kind==='foreshadows') return '伏笔 · '+card.state;
  if (card.kind==='events') return card.date || (card.progress==='待发生'?'待发生':'事件');
  if (card.kind==='lore') return worldSettingSections.find(({id})=>id===loreSettingSection(card))?.label || '设定';
  return plotNodeKinds[card.kind].label;
}
export function plotLinkChoices(book) {
  return plotBoardNodes(book).map((card)=>{
    const label=card.kind==='chapters' || card.kind==='lore'?plotCardLabel(card):plotNodeKinds[card.kind].label;
    return [card.key,label+' · '+card.title];
  });
}
export function chapterHasProse(chapter) {
  if (!chapter?.html) return false;
  return String(chapter.html).replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim().length > 0;
}
export function eventProgress(book, event) {
  if (!event) return '待发生';
  if (event.progressManual && (event.progress === '已发生' || event.progress === '待发生')) {
    return event.progress;
  }
  if (event.chapter) {
    const ch = (book?.chapters || []).find((c) => c.id === event.chapter);
    if (ch) return chapterHasProse(ch) ? '已发生' : '待发生';
  }
  if (event.progress === '已发生') return '已发生';
  return '待发生';
}
export function plotBoardNodes(book) {
  return [
    ...book.chapters.map((chapter,index)=>({
      key:chapter.id,id:chapter.id,kind:'chapters',title:chapter.title,note:chapter.outline,
      chapter:chapter.id,number:index+1,lane:'unplaced'
    })),
    ...Object.keys(plotNodeKinds).filter((kind)=>kind!=='chapters').flatMap((kind)=>(book[kind] || []).map((entry)=>({
      ...entry,
      ...(kind==='events' ? { progress: eventProgress(book, entry) } : {}),
      title:entry.title || entry.name,note:entry.note || entry.text,
      key:plotNodeKey(kind,entry.id),kind,chapter:kind==='foreshadows'?entry.plant:entry.chapter,lane:'unplaced'
    })))
  ];
}
export function plotBoardCards(book) {
  const nodes=plotBoardNodes(book);
  const available=new Map(nodes.map((card)=>[card.key,card]));
  const placed=new Map();
  for (const item of (Array.isArray(book.plotBoard) ? book.plotBoard : [])) {
    const card=available.get(item?.key);
    if (!card || placed.has(card.key)) continue;
    const lane=plotLanes.some(([id])=>id===item.lane) ? item.lane : 'unplaced';
    placed.set(card.key,{...card,lane,refs:Array.isArray(item.refs)?item.refs:[]});
  }
  return [...placed.values(),...nodes.filter((card)=>card.kind==='events' && !placed.has(card.key))];
}
export function plotCanvasCards(book) {
  const placed=plotBoardCards(book);
  const known=new Set(placed.map((card)=>card.key));
  const linked=new Set((book.plotLinks || []).filter(Boolean).flatMap(({from,to})=>[from,to]));
  for (const group of plotGroups(book)) for (const key of group.members) linked.add(key);
  return [...placed,...plotBoardNodes(book).filter((node)=>!known.has(node.key) &&
    (linked.has(node.key) || Object.hasOwn(book.plotPositions || {},node.key)))];
}
export function plotCanvasLayout(cards) {
  const grouped=cards.some((card)=>card.lane && card.lane!=='unplaced');
  const columns=new Map();
  return Object.fromEntries(cards.map((card,index)=>{
    const column=grouped?Math.max(0,plotLanes.findIndex(([id])=>id===card.lane)):index%4;
    const row=grouped?(columns.get(column) || 0):Math.floor(index/4);
    columns.set(column,row+1);
    return [card.key,{x:column*256,y:row*118}];
  }));
}
export function plotBoardReferences(book) {
  const people=new Map(book.characters.map((person)=>[person.id,person.name]));
  return [
    ...book.relations.filter((link)=>people.has(link.from) && people.has(link.to)).map((link)=>({
      key:'relation:'+link.id,id:link.id,kind:'relations',
      title:people.get(link.from)+' · '+people.get(link.to),label:link.type
    })),
    ...book.lore.filter((entry)=>loreSettingSection(entry)==='subplots').map((entry)=>({
      key:'subplot:'+entry.id,id:entry.id,kind:'lore',title:entry.name
    }))
  ];
}
export function compareEventDates(a,b) {
  return Number(!a.date)-Number(!b.date) || a.date.localeCompare(b.date);
}

const settingTitlePatterns = [
  ['currency',/货币|市井经济|物价/],
  ['core',/^(?:故事核心|核心设定|核心冲突|主要冲突|创作方向|一句话简介|故事主题)/],
  ['power',/^(?:力量体系|力量进阶|修炼体系|境界体系|境界划分|斗气体系|异能体系)/],
  ['techniques',/^(?:功法|术法|技能体系)/],
  ['special',/^(?:特殊设定|特殊规则|金手指|特殊机制)/],
  ['outline',/^(?:初始章节构想|全书大纲|章节大纲|大纲)/],
  ['subplots',/^(?:支线|副线)/],
  ['plot',/^(?:情节脉络|情节结构|剧情结构|故事主线|叙事结构|五幕式结构|三幕式结构|升级与爽点节奏|节奏|主线)/],
  ['places',/^(?:地理|地图|地名|地点)(?:$|[：:\s·与])/],
  ['factions',/^(?:势力组织|势力阵营|阵营设定|主要势力)/],
  ['items',/^(?:物品|道具)(?:$|[：:\s·])/],
  ['characters',/^(?:主角设定|配角设定|角色(?:$|[：:\s·])|人物设定)/],
  ['relations',/^(?:人物关系|情感线)/],
  ['timeline',/^(?:时间线|已经历事件)/],
  ['foreshadows',/^伏笔/]
];
export function loreSettingSection(entry) {
  if (entry.section==='history') return 'timeline';
  return worldSettingSections.some((section)=>section.id===entry.section) ? entry.section :
    settingTitlePatterns.find(([,pattern])=>pattern.test(entry.name))?.[0] ||
    (entry.category==='地名' ? 'places' : 'worldview');
}
export const planningPending=(book)=>book?.planning?.status==='draft';
export const worldGuideKey=(book,section)=>book.id+':'+section;
export const validCharacterAvatar=(value)=>typeof value==='string' && value.length<200000 &&
  /^data:image\/(?:webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(value);

export const demoPlaces = [
  { id:'p-north', name:'叠翠山脉', kind:'地区', parent:'', x:45, y:23, note:'北境诸峰连绵，青崖剑宗的外院与古道都在山中。' },
  { id:'p-river', name:'临江平原', kind:'地区', parent:'', x:66, y:48, note:'苍江横穿的中州平原，商路在临江渡与山道交会。' },
  { id:'p-valley', name:'曲水谷地', kind:'地区', parent:'', x:43, y:69, note:'水道绕谷而行，临川学宫坐落于谷口。' },
  { id:'p-isles', name:'迷津群岛', kind:'地区', parent:'', x:83, y:78, note:'雾海盟来往诸岛，潮汐会改变航道。' },
  { id:'p-outyard', name:'青崖外院', kind:'地标', parent:'p-north', x:49, y:27, note:'接待外客的山门院落，临川使者在此递交旧盟文书。' },
  { id:'p-stairs', name:'青崖石阶', kind:'地标', parent:'p-north', x:44, y:17, note:'通往山门的石阶。雾中曾出现一位撑白伞的故人。' },
  { id:'p-bamboo', name:'竹舍', kind:'地标', parent:'p-north', x:38, y:25, note:'谢无咎的居所，也是照雪剑暂借沈渡的地方。' },
  { id:'p-pine', name:'松风镇', kind:'城镇', parent:'p-north', x:39, y:36, note:'山脚补给点，驿道从这里通往青崖。' },
  { id:'p-ferry', name:'苍江', kind:'地标', parent:'p-river', x:58, y:48, note:'沈渡在渡口附近从江底取得青铜令。' },
  { id:'p-town', name:'临江城', kind:'城镇', parent:'p-river', x:72, y:55, note:'由大胤王朝管辖的商贸城镇。' },
  { id:'p-linchuan', name:'临川镇', kind:'城镇', parent:'p-valley', x:39, y:66, note:'谷地集镇，渡水即可前往学宫。' },
  { id:'p-harbor', name:'白沙港', kind:'城镇', parent:'p-isles', x:87, y:83, note:'远航归船在此等待海雾散去。' }
];

export function cleanChapterTitle(title) {
  const raw = String(title || '').trim();
  if (!raw) return '';
  const stripped = raw
    .replace(/^第\s*[0-9零〇一二两三四五六七八九十百千]+\s*章(?:\s*[·・:：—–\-]\s*|\s+)/, '')
    .replace(/^Chapter\s+\d+(?:\s*[·・:：—–\-]\s*|\s+)/i, '')
    .trim();
  return stripped || raw;
}
export function characterExitInfo(book, person) {
  if (!person?.exitChapter || !Array.isArray(book?.chapters)) return null;
  const index = book.chapters.findIndex((c) => c.id === person.exitChapter);
  if (index < 0) return null;
  const chapter = book.chapters[index];
  const number = index + 1;
  const title = cleanChapterTitle(chapter.title);
  const written = chapterHasProse(chapter);
  const status = person.status || '在世';
  let verb = written ? '下线于' : '预定下线于';
  let shortLabel = `${written ? '下线于' : '预定'}第${number}章`;
  if (status === '已故') { verb = '死于'; shortLabel = `死于第${number}章`; }
  else if (status === '隐居或退场') { verb = '退场于'; shortLabel = `退场于第${number}章`; }
  else if (status === '失踪或失散') { verb = '失踪于'; shortLabel = `失踪于第${number}章`; }
  else if (status === '被囚或受控') { verb = '受控于'; shortLabel = `受控于第${number}章`; }
  else if (status === '重伤或昏迷') { verb = '重伤于'; shortLabel = `重伤于第${number}章`; }
  return { id: chapter.id, index, number, title, written, verb, shortLabel };
}
export function characterStatusAtChapter(book, person, chapterId) {
  const status = person?.status || '在世';
  const exit = characterExitInfo(book, person);
  const curIndex = chapterId && Array.isArray(book?.chapters)
    ? book.chapters.findIndex((c) => c.id === chapterId)
    : -1;
  if (exit && curIndex >= 0) {
    if (curIndex < exit.index) {
      return {
        effectiveStatus: status === '尚未出场' ? '尚未出场' : '在世',
        exit,
        summary: `${status === '尚未出场' ? '尚未出场' : '在世'}（将于第${exit.number}章「${exit.title}」${status === '隐居或退场' ? '退场' : '身死/下线'}，当前第${curIndex + 1}章仍在世，严禁提前写死或剧透）`
      };
    }
    if (curIndex === exit.index) {
      const leaving = status === '隐居或退场' ? '本章退场' : '本章身死/下线';
      return {
        effectiveStatus: leaving,
        exit,
        summary: `预定于本章（第${exit.number}章「${exit.title}」）${status === '隐居或退场' ? '退场' : '身死/下线'}，请按细纲准确写出退场过程`
      };
    }
    const gone = status === '隐居或退场' ? '隐居或退场' : '已故';
    const actionText = gone === '隐居或退场' ? '退场' : '身死';
    return {
      effectiveStatus: gone,
      exit,
      summary: `${gone}（已于第${exit.number}章「${exit.title}」${actionText}，严禁在本章复活或亲自出场，仅可通过回忆或他人转述提及）`
    };
  }
  if (status === '已故') {
    return { effectiveStatus: '已故', exit, summary: exit ? `已故（死于第${exit.number}章「${exit.title}」，严禁复活出场）` : '已故（开篇前已故，严禁复活出场）' };
  }
  return { effectiveStatus: status, exit, summary: exit ? `${status}（${exit.shortLabel}）` : status };
}
export function ensurePlaces(book) {
  if (!Array.isArray(book.places)) book.places = book.demo ? demoPlaces.map((place) => ({ ...place })) : [];
  if (Array.isArray(book.chapters)) {
    for (const ch of book.chapters) {
      if (ch?.title) ch.title = cleanChapterTitle(ch.title);
    }
  }
  if (Array.isArray(book.characters) && book.characters.length > 1) {
    const cnByRole = new Map();
    for (const c of book.characters) {
      if (c?.name && /[\u4e00-\u9fff]/.test(c.name) && c.role?.trim()) {
        const rk = c.role.trim();
        if (!cnByRole.has(rk)) cnByRole.set(rk, c);
      }
    }
    const redirect = new Map();
    const removeIds = new Set();
    for (const c of book.characters) {
      if (!c?.name || !/^[a-z][a-z0-9_-]*$/.test(c.name.trim())) continue;
      const target = c.role?.trim() ? cnByRole.get(c.role.trim()) : null;
      if (!target || target.id === c.id) continue;
      if (c.note && (!target.note || (c.note.length > target.note.length && !target.note.includes(c.note.slice(0, 12))))) {
        target.note = target.note ? `${target.note}\n${c.note}` : c.note;
      }
      redirect.set(c.id, target.id);
      removeIds.add(c.id);
    }
    if (removeIds.size) {
      book.characters = book.characters.filter((c) => !removeIds.has(c.id));
      if (Array.isArray(book.relations)) {
        const relMap = new Map();
        for (const r of book.relations) {
          const from = redirect.get(r.from) || r.from;
          const to = redirect.get(r.to) || r.to;
          if (from === to) continue;
          const rk = JSON.stringify([[from, to].sort(), r.type]);
          const prev = relMap.get(rk);
          if (!prev) relMap.set(rk, { ...r, from, to });
          else if (r.note && (!prev.note || r.note.length > prev.note.length)) prev.note = r.note;
        }
        book.relations = [...relMap.values()];
      }
      if (Array.isArray(book.items)) {
        for (const it of book.items) if (redirect.has(it.holder)) it.holder = redirect.get(it.holder);
      }
      if (book.characterPositions) {
        for (const id of removeIds) delete book.characterPositions[id];
      }
    }
    // Deduplicate renamed placeholder characters when another character lists their name in aliases
    const aliasNorm = (value) => String(value || '').trim().normalize('NFKC').toLowerCase();
    const splitAliasList = (value) => String(value || '').split(/[、，,；;\/|]+/).map((s) => s.trim()).filter(Boolean);
    const aliasRedirect = new Map();
    const aliasRemoveIds = new Set();
    for (const candidate of book.characters) {
      const cKey = aliasNorm(candidate?.name);
      if (cKey.length < 2 || aliasRemoveIds.has(candidate.id)) continue;
      const keeper = book.characters.find((other) => {
        if (!other || other.id === candidate.id || aliasRemoveIds.has(other.id)) return false;
        const otherAliases = splitAliasList(other.aliases).map(aliasNorm);
        if (!otherAliases.includes(cKey)) return false;
        const candAliases = splitAliasList(candidate.aliases).map(aliasNorm);
        if (candAliases.includes(aliasNorm(other.name))) return false;
        return true;
      });
      if (!keeper) continue;
      const pickRicher = (a, b) => {
        const sa = String(a || '').trim(), sb = String(b || '').trim();
        if (!sa) return sb;
        if (!sb) return sa;
        return sb.length > sa.length ? sb : sa;
      };
      const mergedAliases = [];
      const seenAlias = new Set([aliasNorm(keeper.name)]);
      for (const al of [...splitAliasList(keeper.aliases), candidate.name, ...splitAliasList(candidate.aliases)]) {
        const clean = String(al || '').trim();
        const k = aliasNorm(clean);
        if (!k || seenAlias.has(k)) continue;
        seenAlias.add(k);
        mergedAliases.push(clean);
      }
      keeper.aliases = mergedAliases.join('、').slice(0, 120);
      keeper.role = pickRicher(keeper.role, candidate.role);
      keeper.faction = pickRicher(keeper.faction, candidate.faction);
      keeper.gender = keeper.gender || candidate.gender || '';
      keeper.level = keeper.level || candidate.level || '';
      keeper.personality = pickRicher(keeper.personality, candidate.personality);
      keeper.taboo = pickRicher(keeper.taboo, candidate.taboo);
      keeper.note = pickRicher(keeper.note, candidate.note);
      keeper.exitChapter = keeper.exitChapter || candidate.exitChapter || '';
      if (!keeper.avatar && candidate.avatar) keeper.avatar = candidate.avatar;
      if (!keeper.avatarRef && candidate.avatarRef) keeper.avatarRef = candidate.avatarRef;
      aliasRedirect.set(candidate.id, keeper.id);
      aliasRemoveIds.add(candidate.id);
    }
    if (aliasRemoveIds.size) {
      book.characters = book.characters.filter((c) => !aliasRemoveIds.has(c.id));
      if (Array.isArray(book.relations)) {
        const relMap = new Map();
        for (const r of book.relations) {
          const from = aliasRedirect.get(r.from) || r.from;
          const to = aliasRedirect.get(r.to) || r.to;
          if (from === to) continue;
          const rk = JSON.stringify([[from, to].sort(), r.type]);
          const prev = relMap.get(rk);
          if (!prev) relMap.set(rk, { ...r, from, to });
          else if (r.note && (!prev.note || r.note.length > prev.note.length)) prev.note = r.note;
        }
        book.relations = [...relMap.values()];
      }
      if (Array.isArray(book.items)) {
        for (const it of book.items) if (aliasRedirect.has(it.holder)) it.holder = aliasRedirect.get(it.holder);
      }
      if (book.characterPositions) {
        for (const [oldId, newId] of aliasRedirect.entries()) {
          if (book.characterPositions[oldId] && !book.characterPositions[newId]) {
            book.characterPositions[newId] = book.characterPositions[oldId];
          }
          delete book.characterPositions[oldId];
        }
      }
    }
  }
  if (Array.isArray(book.lore) && Array.isArray(book.characters) && book.characters.length) {
    const sortedChars = [...book.characters]
      .filter((c) => c?.name?.trim())
      .sort((a, b) => b.name.trim().length - a.name.trim().length);
    const mergedLoreIds = new Set();
    for (const entry of book.lore) {
      if (!entry || loreSettingSection(entry) !== 'characters') continue;
      const title = String(entry.name || '').trim();
      const note = String(entry.note || '').trim();
      if (!title) continue;
      const matched = sortedChars.find((c) => {
        const names = [c.name.trim(), ...String(c.aliases || '').split(/[、，,\s]+/).map((s) => s.trim()).filter(Boolean)];
        return names.some((n) => n.length >= 2 && title.includes(n));
      });
      if (!matched) continue;
      if (note) {
        const cur = String(matched.note || '').trim();
        if (!cur || note.includes(cur)) matched.note = note;
        else if (!cur.includes(note) && !cur.includes(note.slice(0, 24))) {
          matched.note = `${cur}\n${note}`;
        }
      }
      mergedLoreIds.add(entry.id);
    }
    if (mergedLoreIds.size) {
      book.lore = book.lore.filter((entry) => !mergedLoreIds.has(entry.id));
    }
  }
  return book;
}

export function eventPlace(book, event) {
  return (book.places || []).find((place) => place.id === event.placeId)
    || (book.places || []).find((place) => place.name === event.place);
}
export const localContextSteps = [8192, 16384, 24576, 32768, 49152, 65536, 98304, 131072];
export function normalizeLocalContextLength(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 8192) return 32768;
  let best = localContextSteps[0];
  let bestDist = Math.abs(n - best);
  for (const step of localContextSteps) {
    const d = Math.abs(n - step);
    if (d < bestDist) { best = step; bestDist = d; }
  }
  return best;
}
export const globalDefaults = {
  author: '执卷人', activeModelId: 'offline', preferredModelId: '', theme: 'dark', font: 'serif',
  fontSize: 16, saveDelay: 1, recognitionInterval:180, shortcuts: true, dailyGoal: 2000,
  mcpEnabled: true, preferredMemberAgent: 'doubao', localContextLength: 32768
};
const preferenceRules={
  author:(value)=>typeof value==='string' && value.trim().length>0 && value.length<=120,
  preferredModelId:(value)=>typeof value==='string' && value.length<=160,
  theme:(value)=>['dark','light'].includes(value),
  font:(value)=>['serif','sans'].includes(value),
  fontSize:(value)=>Number.isInteger(value) && value>=13 && value<=30,
  saveDelay:(value)=>Number.isInteger(value) && value>=0 && value<=30,
  recognitionInterval:(value)=>Number.isInteger(value) && value>=0 && value<=3600,
  dailyGoal:(value)=>Number.isInteger(value) && value>=1 && value<=1000000,
  shortcuts:(value)=>typeof value==='boolean',
  mcpEnabled:(value)=>typeof value==='boolean',
  preferredMemberAgent:(value)=>typeof value==='string' && value.length<=40,
  localContextLength:(value)=>Number.isInteger(value) && value>=8192 && value<=131072
};
export function globalPreferences(values) {
  return Object.fromEntries(Object.entries(preferenceRules).flatMap(([name,validate])=>{
    const value=values?.[name];
    return validate(value)?[[name,value]]:[];
  }));
}
export const projectDefaults = {
  genre: '东方仙侠', platform: '起点', perspective: '第三人称', tense: '过去时',
  style: '沉静克制，重视意象与人物对白。', chapterGoal: 3000, sensitive: '', payoffDelay: 5
};
export const story = [
  '暮色漫过青崖时，山间起了一场没有来由的雾。',
  '沈渡把斗笠往下压了压，循着湿滑的石阶一步步往上走。两旁古松的枝桠交叠，远看像是谁在雾中伸出的手。石阶尽头原该有一座山门，此刻却连半点灯火也望不见。',
  '他停下脚步，从怀里摸出那枚青铜令。令牌触手冰凉，背面刻着的「归墟」二字，竟比下山时浅了几分。',
  '「看来师父说得不错。」他低声道，「活人进不得青崖。」',
  '话音刚落，雾里响起一声铃。只一声，像很远，又像就在耳畔。沈渡抬眼望去，石阶上不知何时多了一个撑伞的人。伞是素白的，伞下那双靴子却早已被一路的泥水浸透。',
  '来人也不说话，只将伞往上抬了半寸。沈渡认得那张脸。三年前的冬至，他亲手为她合上过棺。'
];

const opening = [
  ['山雨欲来', '沈渡自渡口归来，发现村中人皆避谈山雨。', '沈渡踏上埠头的时候，有人在雾里叫他的名字。', 5, 4],
  ['故人来信', '一封无落款的书信指向青崖旧事。', '信纸上没有年月。谢无咎看完信，默不作声地把灯芯拨亮。', 6, 7],
  ['夜渡苍江', '裴照引沈渡渡江，江底第一次显现归墟铜令。', '裴照道，江上不能喊名字。沈渡把青铜令攥紧了些。', 8, 8],
  ['不归之人', '苏见月目睹船只入雾而不返。', '苏见月从船棚出来，手里的骨铃摇了两下。沈渡没有回头。', 6, 6],
  ['旧剑无鞘', '谢无咎将旧剑暂借沈渡，嘱咐不得拔剑。', '谢无咎把照雪剑横搁在案上。沈渡不敢去接。', 3, 4],
  ['照骨', '沈渡第一次听见铃声，只能以目辨路。', '井底的回声很轻，像裴照，又像一个素未谋面的人。', 3, 3],
  ['寻路人', '白榆留下不通向任何地方的路标。', '白榆蹲下来，把两块长石头在泥里摆成一个交叉。沈渡记下那个记号。', 3, 4],
  ['临川客', '临川学宫派来使者，探查旧盟的断裂。', '陆怀山到得很早，清晨的风把他的外袍吹得贴在背上。', 5, 5],
  ['金丹之约', '沈渡赴约，见到闭关数年的谢无咎。', '谢无咎在竹舍里等他，案头的茶还热。沈渡第一次这样认真地看师父的手。', 8, 9],
  ['山门有雪', '山门关闭，余下的路需要独行。', '裴照在山门口站了很久。最后，青崖来的那封信落在雪里。', 6, 6],
  ['烛影问心', '苏见月送来口信，铜令上的字开始消失。', '苏见月来时没有撑伞，把灯一放就走。沈渡在灯下仔细照那枚令。', 7, 8],
  ['雾隐青崖', '沈渡夜登青崖，在雾中遇见本该三年前就死去的故人。', story.join('\n\n'), 9, 8],
  ['白伞故人', '白伞之下的认人局，揭开一半身世。', '', 9, 9],
  ['归墟之路', '沈渡持铜令打开古道，进入第二卷。', '', 7, 7]
];

export const defaultDraft = '白伞往他跟前挪了半步。\n\n「三年了，」她开口，声音跟旧时一样，「你怎么还是只带一把剑？」\n\n沈渡没有答话。怀中青铜令渐渐变热，一笔浅得快要看不见的痕迹，从「墟」字的最后一划漫了出去。';

export function dayKey(offset = 0) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(Date.now() + offset * 86_400_000);
  const field = (type) => parts.find((part) => part.type === type).value;
  return `${field('year')}-${field('month')}-${field('day')}`;
}

function plainHTML(value) {
  const text = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text ? text.split(/\n{2,}/).map((part) => `<p>${part.replace(/\n/g, '<br>')}</p>`).join('') : '';
}

export function newBook(name) {
  return {
    id: crypto.randomUUID(), title: name, demo: false, settings: { ...projectDefaults },
    volumes: [{ id: 'v1', title: '第一卷' }],
    chapters: [{ id: 'c1', volume: 'v1', title: '未命名章节', html: '', outline: '', stage: '灵感', conflict: 0, emotion: 0 }],
    characters: [], relations: [], items: [], lore: [], realms: [...levels], factions: [], places: [], events: [], foreshadows: [],
    ideas: [], journal: {}, reports: [], scanned: false, activeChapter: 'c1'
  };
}

function seedBook() {
  return {
    ...newBook('山海长生录'), id: 'shanhai-demo', demo: true, activeChapter: 'c12',
    volumes: [{ id: 'v1', title: '青崖问道' }, { id: 'v2', title: '归墟旧梦' }],
    chapters: opening.map(([title, outline, prose, conflict, emotion], index) => ({
      id: `c${index + 1}`, volume: index >= 13 ? 'v2' : 'v1', title, outline, html: plainHTML(prose),
      stage: index < 8 ? '定稿' : ['润色', '润色', '草稿', '草稿', '细纲', '大纲'][index - 8],
      conflict, emotion
    })),
    characters: [
      { id: 'c-shen', name: '沈渡', role: '主角', faction: '青崖剑宗', level: '筑基', color: 'mint', note: '青崖外门弟子，随身携带刻有「归墟」二字的青铜令。', aliases: '阿渡', banned: '' },
      { id: 'c-su', name: '苏见月', role: '故友', faction: '雾海盟', level: '筑基', color: 'pink', note: '三年前在冬至失踪。雾中的白伞客与她面容相同。', aliases: '白伞苏', banned: '' },
      { id: 'c-xie', name: '谢无咎', role: '师父', faction: '青崖剑宗', level: '金丹', color: 'blue', note: '沈渡的师父。与归墟故事有一段尚未交代的过往。', aliases: '谢长老', banned: '谢掌门' },
      { id: 'c-pei', name: '裴照', role: '宿敌', faction: '大胤王朝', level: '金丹', color: 'amber', note: '持大胤兵符入山，也曾与沈渡合作渡江。', aliases: '', banned: '' },
      { id: 'c-bai', name: '白榆', role: '向导', faction: '雾海盟', level: '练气', color: 'mint', note: '用叠石作记号，在雾里能辨别所有岔路。', aliases: '', banned: '' },
      { id: 'c-lu', name: '陆怀山', role: '使者', faction: '临川学宫', level: '元婴', color: 'blue', note: '学宫遣来的旧盟使者，熟悉各地地脉。', aliases: '', banned: '' }
    ],
    relations: [
      { id: 'r1', from: 'c-shen', to: 'c-xie', type: '师徒' },
      { id: 'r2', from: 'c-shen', to: 'c-su', type: '恋爱' },
      { id: 'r3', from: 'c-shen', to: 'c-pei', type: '仇敌' },
      { id: 'r4', from: 'c-su', to: 'c-bai', type: '同盟' },
      { id: 'r5', from: 'c-xie', to: 'c-lu', type: '同盟' },
      { id: 'r6', from: 'c-pei', to: 'c-lu', type: '旧识' }
    ],
    ideas: [
      { id: 'i1', title: '铃声反着听', text: '铃响一声是在唤活人。铃响两声，是给归墟里的人指路。', tag: '世界观', chapter: 'c12' },
      { id: 'i2', title: '青铜令会忘事', text: '每换一次主人，青铜令上的文字便磨去一笔。最后一笔消失时，主人也会忘记最要紧的人。', tag: '道具', chapter: '' },
      { id: 'i3', title: '同一场雪', text: '重逢与诀别都安排在冬至，首尾写出相同的三句对话。', tag: '场景', chapter: '' }
    ],
    items: [
      { id: 'o1', name: '归墟铜令', kind: '金手指', holder: 'c-shen', chapter: 'c3', note: '铜令是打开归墟古道的钥匙，背面阴刻会褪去。' },
      { id: 'o2', name: '照雪剑', kind: '法宝', holder: 'c-xie', chapter: 'c5', note: '剑鞘已经失落，拔剑时需镇住剑煞。' },
      { id: 'o3', name: '回声骨铃', kind: '法宝', holder: 'c-su', chapter: 'c4', note: '在雾中响起时，铃声只会被它要找的人听见。' },
      { id: 'o4', name: '归气丸', kind: '丹药', holder: 'c-bai', chapter: 'c7', note: '供练气修士调息，在潮湿处失效。' }
    ],
    lore: [
      { id: 'l1', name: '归墟', category: '秘境', note: '地脉水流去处。每三年冬至，青崖古道会与归墟短暂交汇。' },
      { id: 'l2', name: '雾铃', category: '世界规则', note: '活人身上带的东西可以穿过雾，只有名字会被雾记下来。' }
    ],
    factions: [
      { id: 'f1', name: '青崖剑宗', region: '北境 · 叠翠山脉', kind: '宗门', color: 'mint', x: 42, y: 26, note: '守着青崖和古道入口。与大胤王朝争夺南麓渡口。', rival: 'f2' },
      { id: 'f2', name: '大胤王朝', region: '中州 · 临江平原', kind: '王朝', color: 'amber', x: 64, y: 52, note: '沿苍江建立城镇。正试图控制临江渡口的通行。', rival: 'f1' },
      { id: 'f3', name: '雾海盟', region: '东海 · 迷津群岛', kind: '盟会', color: 'blue', x: 82, y: 76, note: '白伞客常年行走于群岛与海雾之间。', rival: '' },
      { id: 'f4', name: '临川学宫', region: '西南 · 曲水谷地', kind: '学宫', color: 'pink', x: 43, y: 68, note: '记载旧盟、地脉和修为境界的变迁。', rival: '' }
    ],
    places: demoPlaces.map((place) => ({ ...place })),
    events: [
      { id: 'e1', title: '苍江渡口取令', date: '1032-10-02', chapter: 'c3', place: '苍江', note: '沈渡在江底找到青铜令。' },
      { id: 'e2', title: '谢无咎借剑', date: '1032-10-08', chapter: 'c5', place: '竹舍', note: '照雪剑由沈渡带出竹舍。' },
      { id: 'e3', title: '临川使者到访', date: '1032-10-06', chapter: 'c8', place: '青崖外院', note: '陆怀山带来旧盟文书。' },
      { id: 'e4', title: '雾中再见白伞', date: '1032-11-01', chapter: 'c12', place: '青崖石阶', note: '沈渡发现素白伞下的人与苏见月容貌相同。' }
    ],
    foreshadows: [
      { id: 's1', title: '青铜令上的归墟二字', plant: 'c3', payoff: 'c14', state: '未收', note: '令牌每次开启古道都会磨去一笔。' },
      { id: 's2', title: '无落款的冬至信', plant: 'c2', payoff: 'c11', state: '已收', note: '第十一章由苏见月认出笔迹。' },
      { id: 's3', title: '旧剑不能出鞘', plant: 'c5', payoff: 'c13', state: '未收', note: '在白伞重逢时引出剑煞的真相。' },
      { id: 's4', title: '沉船上遗留的灯笼', plant: 'c4', payoff: '', state: '烂尾', note: '沉船支线已取消。' }
    ],
    journal: Object.fromEntries([690, 1154, 850, 1642, 1080, 1750, 1248].map((count, i) => [dayKey(i - 6), count]))
  };
}

export function initialState() {
  return { version: 1, active: 'shanhai-demo', global: { ...globalDefaults }, books: [seedBook()] };
}

export const writingRuleCategories = ['本书限制', '去AI味', '情绪与心理', '叙事与画面', '节奏与张力', '红线与自定义'];
export function defaultWritingRules() {
  return [
    {
      id: 'rule-no-ai-cliche',
      category: '去AI味',
      title: '小说专用去AI味四律与七专项红线',
      detail: '严禁套用“全网平均文风”、情绪直说（愤怒/恐惧/五味杂陈）与“咬唇+攥拳+喉头滚动”三连套路；严禁「——那不是……也不是……」「不像是……倒像是……」「他不知道的是」全知旁白与「他想起了…原来…」即时复盘；形容词一次只用一个，四字格每段≤1个；对话藏潜台词并允许打断/说半截；感官落实具体非视觉细节，环境描写超3句压成1句；长短句自然交错但不为断而断，章尾落动作或画面、严禁段尾金句升华。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-natural-rhythm',
      category: '去AI味',
      title: '短长句交错与自然口语感',
      detail: '避免工整排比和书面报告腔，段落长短有呼吸感；按人物身份、年龄与性格区分说话腔调，对话干脆利落，少用「不仅……而且……」「然而事实上」这类论文连接词。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-no-preachy-ending',
      category: '去AI味',
      title: '拒绝段尾强行升华与鸡汤总结',
      detail: '禁止在每段或章末强行写大道理、抒情鸡汤或「她知道，一场更大的风暴即将来临」之类的预告式总结；让情节自然停在动作、对话或悬念瞬间。',
      enabled: false,
      builtin: true
    },
    {
      id: 'rule-emotion-depth',
      category: '情绪与心理',
      title: '情绪层层递进到位',
      detail: '不靠「她很愤怒」「他很心痛」直接贴情绪标签；必须先写压抑、试探、反常小动作，再逐步推高到爆发与余韵，让读者切身感受到拉扯、委屈、执念或爽感。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-inner-monologue',
      category: '情绪与心理',
      title: '穿插细腻心理活动与内心独白',
      detail: '结合视角人物性格，自然嵌入瞬时念头、暗中盘算、自我拉扯、逞强或未说出口的潜台词，让人物「活在脑子里」而不是只做机械动作的提线木偶。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-micro-expressions',
      category: '情绪与心理',
      title: '微动作与生理反应外化张力',
      detail: '善用指节发白、喉结滚动、呼吸一滞、视线躲闪、衣袖攥出褶皱、耳尖发烫、脚步顿住等细微生理反应，精准传递人物克制不住的情绪。',
      enabled: false,
      builtin: true
    },
    {
      id: 'rule-show-dont-tell',
      category: '叙事与画面',
      title: '展示而非告知（画面与感官细节）',
      detail: '用光影、海风气味、材质触感、环境声响与人物具体互动呈现处境和性格，不写说明书式旁白或直接把人物设定念出来。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-pov-discipline',
      category: '叙事与画面',
      title: '严守叙事视角与信息差',
      detail: '严格遵守当前场景的视角限制，不泄露视角人物看不见、听不到或不可能知道的他人内心与暗中图谋，保留信息差与悬念张力。',
      enabled: false,
      builtin: true
    },
    {
      id: 'rule-subtext-dialogue',
      category: '叙事与画面',
      title: '对话带目的、试探与潜台词',
      detail: '每轮对话都要有交锋、试探、施压或套话目的，不说无意义的水词；对话之间穿插神态停顿与小动作，避免纯台词堆砌。',
      enabled: false,
      builtin: true
    },
    {
      id: 'rule-opening-hook',
      category: '节奏与张力',
      title: '开篇快速入戏，章尾留钩子',
      detail: '章节开头迅速切入具体场景、冲突或异常细节，避免大段慢热铺垫；章末落在反转、危机逼近或情绪临界点，吸引读者继续往下看。',
      enabled: false,
      builtin: true
    },
    {
      id: 'rule-follow-outline',
      category: '节奏与张力',
      title: '承上启下，紧扣细纲不跑偏',
      detail: '开篇自然承接上一章正文结尾的时间、场景与情绪余波，不重复已写桥段；中段严格围绕本章细纲、本卷卷纲及本章伏笔推进，不偏题注水、不 OOC；结尾对照下一章细纲自然埋下动机或悬念钩子，且绝不把下一章的核心情节提前抢写完。',
      enabled: true,
      builtin: true
    },
    {
      id: 'rule-character-redline',
      category: '红线与自定义',
      title: '严守人设底线与禁用敏感词',
      detail: '严格尊重每个角色既定的智商、立场、性格底线与人物关系，绝不 OOC；彻底避开敏感词库中的所有词句。',
      enabled: false,
      builtin: true
    }
  ];
}
export function bookWritingRules(book, globalSettings = null) {
  if (Array.isArray(book?.writingRules) && book.writingRules.length) return book.writingRules;
  if (Array.isArray(globalSettings?.writingRules) && globalSettings.writingRules.length) {
    return globalSettings.writingRules.map((rule) => ({ ...rule }));
  }
  return defaultWritingRules();
}
export function activeWritingRules(book, globalSettings = null) {
  return bookWritingRules(book, globalSettings).filter((rule) => rule.enabled && rule.detail?.trim());
}
export function summarizeConstraintTitle(detail) {
  const clean = String(detail || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '本书限制';
  const firstClause = clean.split(/[。！？；\n]/)[0].trim() || clean;
  return firstClause.length > 24 ? firstClause.slice(0, 23) + '…' : firstClause;
}
export function detectConstraintCandidate(text) {
  const clean = String(text || '').trim();
  if (clean.length < 6 || clean.length > 360) return '';
  const hasCue = /(不会|不要|不能|不可|严禁|绝不|切忌|不准|别写|别让|别说|别把|始终|必须|保持|一直|人设|口吻|腔调|性格|习惯|底线|以后|后面都|记住|禁用|禁止)/.test(clean);
  if (!hasCue) return '';
  return clean;
}
export function formatWritingRulesBlock(rules = []) {
  const constraints = rules.filter((r) => r.category === '本书限制');
  const general = rules.filter((r) => r.category !== '本书限制');
  const blocks = [];
  if (constraints.length) {
    blocks.push(
      '【本书硬性限制与人设红线（作者亲定，绝对不可违背，优先级最高）】\n' +
      constraints.map((r, i) => `${i + 1}. ${r.detail}`).join('\n')
    );
  }
  if (general.length) {
    blocks.push(
      '【作者必守写作规则（逐条严格执行）】\n' +
      general.map((r, i) => `${i + 1}. 【${r.category} · ${r.title}】${r.detail}`).join('\n')
    );
  }
  return blocks.join('\n\n');
}

export const writingStyleCategories = ['网文通用', '女频言情', '男频大神', '悬疑推理', '文学名家'];
export const writingStylePresets = [
  // 一、网文通用（现代网络风格排前面）
  {
    id: 'style-laozei', category: '网文通用', icon: 'flame', name: '老贼风格',
    summary: '老练网文写手，口语化表达，偶尔糙话金句，战斗戏写得比感情戏好。',
    prompt: '采用老练网文写手笔法：叙述自然口语化、接地气、不端架子，适度夹带干脆带劲的糙话或冷幽默金句；动作与战斗段落招式拆解扎实、有发力感和痛感，节奏紧凑利落；感情戏点到为止、藏在行动里不矫情。',
    sample: '巷口那盏破灯笼晃了晃，对面三人把刀抽出来，雪亮得有点扎眼。陈安呸掉嘴里的草根，往手心吐了口唾沫，心说这帮孙子挑时候真毒，偏赶上老子刚吃饱。\n领头那个刚迈出半步，陈安先动了——脚尖碾碎青砖，整个人像贴地窜出去的野狗，没去挡那记劈面刀，肩头一沉直接撞进对方怀里，手肘照着肋骨缝狠狠砸下去。咔嚓一声脆响，比讲什么江湖道义都管用。'
  },
  {
    id: 'style-rexue', category: '网文通用', icon: 'flame', name: '热血燃文',
    summary: '充满激情和爽感，战斗描写澎湃，升级打脸爽快利落，气势如虹。',
    prompt: '采用热血燃文笔法：节奏明快紧凑，短句与递增排比蓄势有力，善用旁观者震惊与战力反差拉满爽点；高潮对决气势澎湃、反馈直接痛快，反杀与突破节点干脆利落，章尾留强悬念钩子。',
    sample: '高台之下寂静无声，所有人都以为这一剑必将把那少年斩落台下。\n可下一瞬，少年抬起了头。那双原本平静的眸子里，骤然燃起一簇炽烈如日轮的金芒！他不退反进，手中铁剑发出一声震彻云霄的长鸣，剑气所过之处，青石地面寸寸崩裂！\n“你刚才说，我连站在这里的资格都没有？”少年踏碎烟尘，一剑直指对方眉心，声音响彻全场，“现在，换你接我这一剑！”'
  },
  {
    id: 'style-tucao', category: '网文通用', icon: 'bulb', name: '幽默吐槽',
    summary: '毒舌搞笑，吐槽感满满，角色互动轻松有趣，让人忍俊不禁。',
    prompt: '采用幽默吐槽笔法：对白鲜活带梗、毒舌机敏而不油腻，善用人物一本正经地胡说八道、内心 OS 与现实处境的强烈反差制造笑点；节奏轻快跳跃，互动鲜活自然。',
    sample: '掌门一脸悲壮地拍着林默的肩膀：“宗门危在旦夕，这枚镇派玉佩就交给你了。”\n林默低头看了一眼手里缺了半个角的玉佩，真诚发问：“掌门，这玩意儿上个月是不是还在当铺里挂着？我记得标价二两银子，您赎回来的时候讲价了吗？”\n大殿里瞬间安静得能听见房梁掉灰。掌门干咳两声，面不改色地把袖子一甩：“胡说，那是本座故意设下的疑兵之计。”'
  },
  {
    id: 'style-yinghe', category: '网文通用', icon: 'shield', name: '硬核写实',
    summary: '注重逻辑严谨和细节真实感，设定考究，打斗有章法，剧情发展合理可信。',
    prompt: '采用硬核写实笔法：因果链条严密，人物决策严格符合利益、立场与信息差；器物形制、地理气候、伤势代价与战术步骤交代扎实有据，打斗讲究距离、重心与体力消耗，杜绝降智巧合与浮夸修辞。',
    sample: '海风从东南吹来，风力约五级，浪头每隔七八息便会拍上左舷。沈川没有急着下令扬帆，而是蹲下身检查了主桅底部的铁箍——盐雾侵蚀了三颗铆钉，若在横风里满帆转向，主桅撑不过半刻钟就会折断。\n他抽出腰间短斧，在绳缆结扣处试了试松紧，沉声道：“降半帆，舵手偏左十五度，顺流切进礁群背风面。记住，进了暗礁区，谁也不许点灯。”'
  },
  {
    id: 'style-anhei', category: '网文通用', icon: 'warning', name: '暗黑沉重',
    summary: '阴郁压抑的基调，残酷的世界观，角色处境艰难，绝望中寻找希望。',
    prompt: '采用暗黑沉重笔法：色调冷峻克制，通过湿冷、铁锈、饥饿与伤口等生理细节营造逼仄压抑感；不廉价煽情、不强行降智圣母，让角色在残酷代价与两难泥潭里咬牙前行，于灰暗底色中透出锋利韧性。',
    sample: '冬雨下了七天，城墙根下的泥水早已分不清混着多少炭灰与血沫。巡夜的提灯从巷口扫过，光晕昏黄，照见缩在草席里的半张脸，又冷漠地移开。\n陆沉把最后半块硬饼掰成两截，把大的那块塞进妹妹发青的手心，自己只舔了舔指缝里的碎屑。墙头钟声敲了三下，宵禁开始了。他摸了摸怀里那把生锈的短刀，刀刃不快，但足够在明天黎明前，替他们换一条活路。'
  },
  {
    id: 'style-wenyi', category: '网文通用', icon: 'spark', name: '文艺清新',
    summary: '文笔细腻温柔，善用比喻和意象，情感内敛含蓄，文字有诗意。',
    prompt: '采用文艺清新笔法：文字洁净温润，善借天光、草木、雨声、衣角等微末意象映射人物心境；句式舒缓有留白，情感克制内敛、点到即止，避免喧闹口水词与直白说教，让余韵自然散开。',
    sample: '雨停的时候，檐角还坠着一串未落尽的水珠，在暮色里一粒一粒折射着微弱的橘光。庭院里的栀子被雨水打落了半树，潮湿的香气混着泥土味漫进窗棂。\n她坐在窗边，指尖慢慢抚过信纸上微微晕开的墨迹。那人写字向来收锋极紧，唯独落款最后一个字拖长了些许，像是写到此处时，窗外也正下着这样一场迟迟不肯停的雨。'
  },
  {
    id: 'style-cinema', category: '网文通用', icon: 'board', name: '电影分镜风',
    summary: '强镜头语言与蒙太奇调度，光影声画同步，重动作特写少旁白说教。',
    prompt: '采用电影分镜笔法：以远景定场、中景走位、特写定格的镜头语言组织段落；声画同步推进，用眼神偏移、指节收紧、器物落地声与光影明暗传达潜台词，最大限度压缩抽象心理旁白。',
    sample: '镜头从湿漉漉的青石长街缓缓推近。雨幕里，一把黑伞停在茶楼门前。\n特写：伞沿抬起半寸，露出一双冷淡的眼，檐下灯笼的红光斜斜切过他鼻梁。茶楼二楼，一扇雕花木窗无声合拢，窗纸后的人影顿了一瞬，随即熄灭了烛火。\n街道恢复死寂，只剩雨水顺着黑伞骨滴落，哒、哒、哒，敲在积水里，荡开一圈又一圈破碎的灯影。'
  },

  // 二、女频言情 & 强张力
  {
    id: 'style-feiwosicun', category: '女频言情', icon: 'spark', name: '匪我思存风',
    summary: '虐恋情深、强制爱与宿命感拉满，细节婉转却刀刀见血，情绪拉扯极强。',
    prompt: '采用匪我思存式悲剧美学与强张力虐恋笔法：文笔凌厉唯美、极具情绪穿透力，善用短句、排比与宿命感金句迅速拉高情感阈值；把强取豪夺、身不由己与爱恨纠缠藏进细微动作、温度落差和冷冽环境意象中，温柔与残忍并置，后劲极深。',
    sample: '屋里烧着上好的银丝炭，暖得叫人发闷，可她指尖却凉得像刚从雪地里捞出来。他捏着她的下巴，迫使她抬头看自己，指腹摩挲过她眼尾那点未干的湿意，声音轻得近乎温柔：“你逃得掉吗？”\n她没有哭，也没有躲，只是定定地望着他。那目光静极了，静得像一潭早已结冰的死水。\n那一刻他忽然明白，他困住了她的人，锁住了她的路，却连她眼里最后一点活气，也一并亲手碾碎了。'
  },
  {
    id: 'style-penglaike', category: '女频言情', icon: 'flag', name: '蓬莱客风',
    summary: '古典厚重正剧风，强强古言权谋与暧昧并行，男主强势克制、女主清醒有韧劲。',
    prompt: '采用蓬莱客式古典厚重强张力笔法：半文半白、古意考究而不堆砌辞藻；长句沉稳铺陈礼法局势与器物细节，关键交锋与心绪转折切入利落短句；情感克制深沉如陈酿，男主具枭雄压迫感却不油腻，女主清醒柔韧有算计，私下试探与暗涌张力拉满。',
    sample: '夜潮拍打礁石，声如闷雷，隔着厚重石壁传来，衬得室内灯火愈发孤寂。他立在案前，玄色箭袖尚带着外头未散的咸湿寒气，目光落在她垂于身侧的手上——那截腕骨极细，偏偏指尖攥紧了袖口，半分软态不肯露。\n“你既知这岛上有进无出，何必白费心机？”他语调平缓，听不出怒意，却自带久居上位者的沉压。\n她缓缓抬眸，灯影映在乌黑瞳仁里，不卑不亢：“大人能留得住我一时，却未必留得住潮起潮落。”'
  },
  {
    id: 'style-tonghua', category: '女频言情', icon: 'book', name: '桐华风',
    summary: '浪漫瑰丽、大格局古言，家国与爱恨交织，感情隐忍深沉，克制中见惊涛骇浪。',
    prompt: '采用桐华式细腻宏大言情笔法：画面感与共情力极强，善用层次分明的复句如剥茧抽丝般剖析女性微妙心理，于恰当处点缀洗练含宿命感的感悟短句；前半明快生动、转折处深情隐忍而理智，家国立场与儿女私情丝丝入扣。',
    sample: '塞外的风总是来得毫无预兆，卷起漫天黄沙，眨眼间便能把人走过的脚印抹得一干二净。她勒住缰绳回头望去，城楼上的旌旗在残阳里猎猎作响，那道白衣身影早已缩成极小的一个点，几乎融进苍茫暮色。\n她知道，从这一步跨出去开始，他们之间隔着的便不再是几重山河，而是彼此再也无法回头的立场与宿命。世间最难的从来不是相爱，而是明明心如刀绞，却连一声挽留都说不出口。'
  },
  {
    id: 'style-guanxinzeluan', category: '女频言情', icon: 'users', name: '关心则乱风',
    summary: '世情宅斗功底深厚，人物群像鲜活，古言日常有烟火气且节奏从容诙谐。',
    prompt: '采用关心则乱式市井世情古言笔法：通俗流畅、接地气、极富烟火气，绝不端腔拿调；善用口语化连珠对白、俏皮反讽与家长里短的柴米细节立起鲜活群像，内核透着清醒通透的生存智慧，读来从容解压。',
    sample: '二房太太手里捻着佛珠，嘴上却半点不饶人：“姑娘家读书识字原是好事，只是若读得心气儿比天高，日后嫁去婆家，可别叫人笑话咱们府上没教养。”\n盛姑娘垂着眼帘，规规矩矩行了个礼，声音软糯乖巧：“二伯母教训得极是。侄女原也想着少看两页书，多学学怎么管家算账，省得将来连自家账房亏了多少银子都蒙在鼓里。”\n满屋子丫鬟婆子齐刷刷低下头去，谁也不敢吭声——二太太的脸顿时青得像刚摘下来的苦瓜。'
  },
  {
    id: 'style-mobaofeibao', category: '女频言情', icon: 'spark', name: '墨宝非宝风',
    summary: '极致克制深情、古典意蕴与宿命感兼具，细碎日常娓娓道来，深情不油腻。',
    prompt: '采用墨宝非宝式克制深情笔法：于无声处听惊雷，绝不撕心裂肺或工业撒糖；多用短句断句与工整对称结构营造徐缓呼吸感与留白，借一杯茶、一段声线、一个凝视传递宿命羁绊，保持“深情而不油腻，温和而有风骨”。',
    sample: '廊下起了微风，吹得青瓷盏里的茶烟散了一半。他替她续上热水，动作不疾不徐，修长指节衬着素白瓷壁，竟比檐外初雪还要干净几分。\n“等了很久？”她轻声问。\n“没有。”他抬眼看她，眼底没有惊涛骇浪，只有经年沉淀下来的沉静与笃定，“不过几盏茶的工夫。你既来了，便不算晚。”\n窗外暮色四合，有些话不必说出口，只这一眼，便已抵过漫漫流年。'
  },
  {
    id: 'style-dingmo', category: '女频言情', icon: 'search', name: '丁墨风',
    summary: '理性硬核与荷尔蒙张力交织，悬疑推理节奏紧凑，强强博弈、捕猎与臣服感拉满。',
    prompt: '采用丁墨式理性悬爱笔法：行文干净利落少废话，具影视分镜感与逻辑硬度；善用冷酷危机环境与炽热情感的强烈反差，对话带锋芒试探，男女主势均力敌、并肩破局，兼具“捕猎与反捕猎”的克制张力。',
    sample: '警笛声由远及近，划破暴雨夜的死寂。林微蹲在警戒线内，目光快速扫过地面那枚被雨水冲淡的鞋印：“凶手左脚受过伤，步幅不均，身高在一米七八左右。”\n头顶忽然落下一片阴影，一把黑伞严丝合缝地遮住她肩头的雨。男人垂眸看着她泛冷的侧脸，嗓音低沉冷静，带着不容置疑的笃定：“结论不错。但下次勘查现场，记得先把外套穿上。”\n两人的目光在雨幕中短暂交锋，冷静之下，暗潮无声翻涌。'
  },

  // 三、男频大神
  {
    id: 'style-fenghuo', category: '男频大神', icon: 'flag', name: '烽火戏诸侯风',
    summary: '散文化雕琢、江湖庙堂气韵厚重，人物群像立体，金句频出带悲壮宿命感。',
    prompt: '采用烽火戏诸侯式江湖庙堂笔法：带散文诗般的跳跃感与文人风骨，长短句顿挫错落，善以闲笔写市井与风雪意境、以小人物折射大江湖；注重配角风采与悲壮宿命感，关键节点落一两句铿锵金句，收束留有余味。',
    sample: '北凉的雪，从来不知轻重，一下便是连天接地，恨不得把人间所有不平事都一并埋了。\n老剑客坐在破庙门槛上，手里提着半壶最劣等的烧刀子，眯眼瞧着官道尽头那骑孤马。马背上的年轻人披着件洗得发白的青衫，背着一柄连剑鞘都裂了缝的旧铁剑，偏偏腰杆挺得比边关老松还要直。\n老剑客仰头灌了口酒，哈哈大笑：“江湖老了，好在还有不信命的年轻人。小二，再温一壶酒，待会儿敬这位小哥一碗！”'
  },
  {
    id: 'style-maoni', category: '男频大神', icon: 'book', name: '猫腻风',
    summary: '细腻舒缓、文青质感浓郁，夹带冷峻哲理思辨与“猫式幽默”，高潮极具仪式感。',
    prompt: '采用猫腻式典雅舒缓笔法：行文润物细无声，善以细腻环境与克制心理剖析推进情节，偶有冷峻自嘲的“猫式幽默”与对世道人心的独立思辨；日常平静绵密，高潮爆发极具仪式感与理想主义浪漫。',
    sample: '秋雨落在书院后山的青石板上，发出极细碎的沙沙声。宁缺坐在廊下磨墨，动作很慢，像是在做一件极其庄重的事，其实心里只是在盘算今晚厨娘会不会多炖一锅羊肉。\n夫子背着手站在檐边看雨，忽然叹了口气：“世人总爱问天道何在，其实天道哪有那么高远，不过是冷了要添衣，饿了要吃饭，有人欺负到门前时，手里恰好有一把够硬的刀。”\n宁缺停下墨锭，抬眼一笑：“先生说得对，所以我把刀擦得很亮。”'
  },
  {
    id: 'style-wuzei', category: '男频大神', icon: 'layers', name: '爱潜水的乌贼风',
    summary: '克制严谨、信息密度极高，世界细节如精密仪器，善写智商在线的群像推演。',
    prompt: '采用爱潜水的乌贼式严谨推演笔法：文笔干净克制、废话极少、信息密度高；以工业级细节营造时代与神秘氛围，注重情报差、心理博弈与严密因果推演，人物内心独白理性清醒，伏笔草蛇灰线。',
    sample: '煤气路灯在浓雾里晕开一团昏黄的光，空气中混杂着煤烟、潮湿砖墙与淡淡铁锈味。克莱恩停在街角，借着橱窗玻璃的反光，确认身后那名戴礼帽的跟踪者与自己保持着三十步的距离——刚好处于左轮手枪有效射程之外，却又不会跟丢。\n他没有加快脚步，反而从容地拐进左侧狭窄的巷道，指尖悄悄摩挲过风衣内袋里的银质符咒。对方敢在雾夜里单独尾随，要么有所依仗，要么……根本不知道自己早已暴露。'
  },
  {
    id: 'style-maibao', category: '男频大神', icon: 'bulb', name: '卖报小郎君风',
    summary: '通俗流畅、网感极强，朝堂探案悬念与轻松吐槽无缝切换，爽点与人情味兼顾。',
    prompt: '采用卖报小郎君式强网感笔法：句子短小精悍、段落分明、阅读流畅无门槛；善将严谨悬疑推理与机敏吐槽、鲜活人情味自然融合，平时松弛风趣、主角情商高会来事，遇正事与高潮瞬间收束气场、爆发爽感。',
    sample: '公堂之上，县令惊堂木一拍，喝道：“大胆狂徒，人证物证俱在，你还敢狡辩！”\n许辞慢条斯理地拍了拍官差服上的灰，冲堂下围观百姓拱了拱手，笑眯眯道：“大人息怒，卑职不是狡辩，只是替您省点写结案陈词的墨水——这封所谓密信用的可是今年春天才进贡的松烟墨，而案发那晚，咱们这位苦主还在三百里外喝花酒呢。”\n话音一落，满堂哗然，那苦主脸色刷地白得像刚刷过浆糊的墙纸。'
  },
  {
    id: 'style-ergen', category: '男频大神', icon: 'pulse', name: '耳根风',
    summary: '苍凉深情、执念感极强，善写绝境挣扎与岁月沧桑，情感爆发力催泪震撼。',
    prompt: '采用耳根式执念仙侠笔法：文字带强烈苍凉感与情绪煽动力，善用风雪、背影、岁月流逝与宿命回响等东方意象反复叩击；主角往往带着孤勇与偏执，绝境压抑到极致后的逆天爆发与离别抉择极具感染力。',
    sample: '雪落了三百年，将山巅那座孤坟埋了一层又一层，却始终埋不住坟前那道青衫背影。\n他伸出手，接住一片飘落的雪花，雪在掌心融化，凉意顺着血脉一路渗进骨髓。世人皆说长生无情，唯有斩断尘缘方能踏破虚空，可他修这一身逆天道法，从来不是为了俯瞰众生。\n他缓缓起身，眸中沧桑尽数化作凌厉寒芒，一步踏碎云海：“天若不容，我便逆了这天；命若不许，我便改了这命！”'
  },
  {
    id: 'style-zhouzi', category: '男频大神', icon: 'spark', name: '会说话的肘子风',
    summary: '现代都市感鲜明，吐槽密集接地气，表面玩世不恭实则热血赤诚，群像鲜活。',
    prompt: '采用会说话的肘子式明快反套路笔法：对话密集自然、带锋利冷幽默与接地气吐槽，擅长塑造血肉丰满的配角群像；平日里玩世不恭、抠门吐槽，遇生死大义时画风瞬间切入滚烫热血与守护担当，反差感极强。',
    sample: '“你管这叫绝世神兵？”少年拎着那截黑漆漆的铁棍晃了两下，“五金店十五块钱一根，买两根还送副手套。”\n对面黑衣人额头青筋直跳，冷笑道：“无知小儿，待会儿便让你见识见识什么叫绝望！”\n话音未落，警报拉响，整条街的路灯骤然熄灭。少年脸上那点嬉皮笑脸瞬间收得干干净净，把铁棍往肩上一扛，挡在身后几个缩成一团的孩子身前，声音平静得像换了个人：“行吧，既然今天非要打一场，那就别走过我这条线。”'
  },
  {
    id: 'style-chendong', category: '男频大神', icon: 'map', name: '辰东风',
    summary: '悲壮苍凉、大气磅礴，善造宏大悬念与史诗大战，世界观瑰丽神秘。',
    prompt: '采用辰东式宏大史诗笔法：意象雄奇苍凉、极具历史厚重感与宿命神秘感，善用短促有力的惊叹与悬念铺设浩瀚世界观；大战描写大开大合、声势震天，兼顾悲情英雄气概与步步揭秘的阅读牵引力。',
    sample: '夜空裂开一道漆黑的口子，冰冷的星辉倾泻而下，荒原深处传来一声仿佛跨越了万古岁月的低沉龙吟。\n九具庞大如山岳的古铜巨棺悬在云海之上，铁索垂落，每晃动一寸便震得大地龟裂。无人知晓它们从何处启程，又将驶向哪片枯寂星域。\n风沙扑面，叶青抬头凝望苍穹，掌心那枚沉寂多年的残缺铜印骤然发烫——尘封了千百纪元的黑暗动乱，终究还是拉开了一角。'
  },
  {
    id: 'style-fanqie', category: '男频大神', icon: 'target', name: '我吃西红柿风',
    summary: '流畅直白、干净利落，成长路线与境界层次极其清晰，节奏快、爽点密集。',
    prompt: '采用我吃西红柿式干练爽文笔法：叙述极其流畅直白、毫无晦涩辞藻，画面感如商业大片；目标感、修炼境界与实力差距交代得一目了然，不拖泥带水，危机爆发干脆、突破碾压爽快利落。',
    sample: '静室内灯火通明，罗毅盘膝而坐，呼吸渐渐与周遭灵气合为一体。\n前三个月困死他的那道瓶颈，此刻在海量灵液冲刷下终于发出一声细微脆响！轰——体内原本滞涩的气流瞬间奔涌如江河，筋骨齐鸣，浑身力量暴涨了足足三倍有余！\n他缓缓睁眼，一道锐利精芒一闪而逝：“终于踏入先天后期了。明天宗门大比，也该让那些人看看真正的结果了。”'
  },
  {
    id: 'style-sanshao', category: '男频大神', icon: 'pulse', name: '唐家三少风',
    summary: '朴实直白、节奏明快，团队羁绊与成长阶梯清晰直观，热血与纯爱并重。',
    prompt: '采用唐家三少式明快王道笔法：语言朴实流畅、老少咸宜，情绪饱满直接不绕弯子；善写学院竞技、团队分工配合与清晰的能力阶梯，感情描写纯粹真挚、守护感强，高燃场面直白有感染力。',
    sample: '广场上魂力激荡，对面五人阵型一字排开，气息步步紧逼。\n“别慌，按平时练的来！”陆辰一步跨出，挡在最前方，沉稳的声音瞬间稳住了所有人，“阿岚封锁左翼，小羽盯紧他们辅助，剩下的交给我来破阵！”\n身旁女孩抬眸望他，眼底满是毫无保留的信任，掌心微光亮起，与他并肩踏前一步。只要伙伴还在身侧，再强的对手，他们也敢迎头一战！'
  },
  {
    id: 'style-tudou', category: '男频大神', icon: 'flame', name: '天蚕土豆风',
    summary: '通俗直白、情绪调动极强，压抑蓄力后绝地打脸翻盘，战斗爆发力十足。',
    prompt: '采用天蚕土豆式经典逆袭爽文笔法：极善铺垫前期受辱压抑与反转后的全场震动，善借围观者的惊呼、错愕与冷汗放大主角实力反差；招式描写具视觉冲击力与色彩光效，打脸节点情绪爽感集中引爆。',
    sample: '演武场四周窃窃私语不断，高台上几名长老更是微微摇头，显然无人看好那个沉寂了三年的少年。\n对面青年嘴角噙着一抹轻蔑冷笑，掌心青光暴涌，狠狠拍了过来：“三年不见，你还是这副废物模样！”\n然而，当那记足以震裂巨石的掌风逼近胸前时，少年只是平静地抬起右手，一缕灼热森白的异火骤然从指尖腾起，竟硬生生将那道掌劲焚成漫天火星！满场喧哗戛然而止，无数道震撼目光齐刷刷凝固在擂台中央。'
  },

  // 四、悬疑推理
  {
    id: 'style-maboyong', category: '悬疑推理', icon: 'clock', name: '马伯庸风',
    summary: '历史微距考据、小人物职场局，倒计时紧迫感极强，信息密集带现代机锋。',
    prompt: '采用马伯庸式历史悬疑笔法：以扎实的制度、账目、器物、舆图等微距考据建立逼真质感，将宏大阴谋落到基层小人物的“限时职场局”里；引入明确倒计时节奏，句式现代利落、信息密度高，偶带辛辣职场反讽。',
    sample: '此时距午时闭市只剩两刻钟。主簿徐宁蹲在漕运仓房的账堆里，鼻尖沾了一层陈年墨灰，手里那支算盘珠子拨得噼啪作响。\n“不对。”他猛地抬头，指着崇祯三年的两页水脚银清册，“七月江南发大水，官船绕道淮安多耗了三日粮草，账面上的损耗反倒比风平浪静时少了四百石——这哪是老天爷赏饭，这是有人借着发水，把整船官粮洗白了。”\n窗外更鼓沉沉响了一声，留给他们截住那艘黑船的时间，不多了。'
  },
  {
    id: 'style-dongye', category: '悬疑推理', icon: 'search', name: '东野圭吾风',
    summary: '白话干净、节奏紧凑，对话暗藏线索，剥洋葱式反转直击人性幽微。',
    prompt: '采用东野圭吾式冷静社会派推理笔法：文字极其干净平实、几乎不堆砌修饰语，段落短小精悍；大量使用场景化日常对话推进线索与信息差，如剥洋葱般层层揭开真相，结尾落回人性复杂面与无声叹息。',
    sample: '“您确定昨晚九点以后，他一直没有离开过书房吗？”刑警合上笔记本，语气平淡得像在聊天气。\n女人端起凉透的红茶抿了一口，神色没有丝毫波澜：“是的。九点半我还进去送过一次宵夜，他正在看一份报表。”\n刑警点点头，起身告辞时，目光却在玄关处停顿了两秒。伞架上插着三把伞，唯有男主人惯用的那把黑伞，伞尖下方落着一小滩尚未完全干透的水渍——而昨晚的雨，是十点整才开始下的。'
  },

  // 五、文学名家
  {
    id: 'style-jinyong', category: '文学名家', icon: 'flag', name: '金庸风',
    summary: '武侠宗师风范，雅俗共赏、熔铸经史，情节环环相扣，人物立体带江湖浩气。',
    prompt: '采用金庸式经典白话武侠笔法：雅俗共赏、文白相间，善在历史纵深与传统意象中展开江湖恩怨；叙事长短结合，动作描写重空间方位、力道变化与声效（如“嗤的一声”“身形拔起”），通过言行举止鲜明立起人物侠骨柔肠。',
    sample: '暮色苍茫，残阳如血，将太湖水面染得一片通红。一叶扁舟自芦苇荡中缓缓驶出，船头立着个青衫书生，腰悬长剑，风吹衣袂飘飘，眉宇间自有一股洒脱气度。\n岸上三名黑衣汉子见状，齐声冷喝，为首一人双掌一错，呼的一声凌空扑下，掌风未至，湖面已激起三尺水花。那书生也不慌忙，足尖在船头轻轻一点，身形拔起丈余，半空中长剑出鞘，嗤的一声轻响，剑尖如灵蛇吐信，早已点向对方手腕脉门。'
  },
  {
    id: 'style-gulong', category: '文学名家', icon: 'spark', name: '古龙风',
    summary: '奇崛诡谲、意境至上，极简短句单句成行，对白惜字如金、悬念与宿命感精妙。',
    prompt: '采用古龙式现代派武侠笔法：重意境、重气氛、重心理对峙而不写繁琐招式；大量使用极简短句、单句成行、排比与反问制造冷冽压迫感；对白惜字如金、暗藏机锋与宿命哲理，善用月光、劣酒、寒风、快刀烘托孤独感。',
    sample: '风很冷。夜更冷。\n荒村破庙里，火堆早已熄了，只剩半截发黑的木炭，偶尔爆出一两点微弱的火星。\n一个人坐在黑暗里喝酒。喝的是最劣的烧酒，手里握的却是最快的刀。\n庙门忽然开了，走进来一个人。没有脚步声，甚至没有带进一丝风。\n喝酒的人没有抬头，只是淡淡地问：“你来了？”\n“我来了。”\n“你本不该来的。”\n“可我已经来了。”'
  },
  {
    id: 'style-zhangailing', category: '文学名家', icon: 'edit', name: '张爱玲风',
    summary: '海派传奇、苍凉美学，衣食光影细节精准华丽，冷眼洞察人性幽微，善用奇崛比喻。',
    prompt: '采用张爱玲式冷峻精致笔法：以华丽精细的衣料、灯光、气味、钱财等物质细节包裹苍凉残酷的人性内核；善用具象喻抽象的惊艳比喻，以及在情绪高潮处戛然而止转向琐碎现实的“反高潮”手法，语调慵懒、犀利而微带悲悯。',
    sample: '客厅里拉着厚重的墨绿丝绒窗帘，只漏进一线橘红的夕阳，斜斜切在红木茶几上，像一把钝了的金刀。她穿着件月白暗花绸旗袍，领口扣得严严实实，指尖搭在青花瓷杯沿上，微微泛白。\n他坐在对面，低头掸了掸西装袖口不存在的灰，声音客气得像是替别人转达一桩买卖。\n她听着，忽然觉得这满屋子精致体面的陈设，连同他们这几年耗尽心力的拉扯，原都不过是一出散了场的戏——戏台上的金粉还在往下落，台底下的人却早已经急着寻大衣回家吃晚饭了。'
  },
  {
    id: 'style-qiongyao', category: '文学名家', icon: 'spark', name: '琼瑶风',
    summary: '极致浪漫唯美，化用古典诗词，善用排比反问与饱满抒情，情绪浓度推至极致。',
    prompt: '采用琼瑶式极致抒情笔法：情感浓度饱满、戏剧冲突炽烈，景语情语紧密交融；适当化用古典诗词意象，善用递增排比、反问与细腻感官描写放大人物的爱慕、委屈与绝望，对白富有诗化感染力。',
    sample: '窗外的雨越下越大，打在芭蕉叶上，发出零落而凄清的声响，仿佛连老天爷也在替这场注定无果的相遇哭泣。\n她站在廊下，眼眶通红，声音颤抖得几乎不成调：“你告诉我，既然从一开始你心里就装着那么多算计、那么多身不由己，那你为什么还要对我那么好？为什么还要让我以为，这世上真的有一盏灯，是专为我留的？”\n话音未落，一滴滚烫的泪终于顺着苍白脸颊滑落，砸在冰冷的青石板上，碎成一片再也拾不起的星光。'
  },
  {
    id: 'style-luxun', category: '文学名家', icon: 'edit', name: '鲁迅风',
    summary: '冷峻犀利、白描传神，文白交融带冷幽默与深刻反讽，冷峭外表下藏深沉悲悯。',
    prompt: '采用鲁迅式冷峻白描笔法：白话与文言精炼融合，善于抓取人物一个标志性动作或神态反复白描；语调表面冷静平淡，善用“大约”“实在”等虚词形成犀利反讽与冷幽默，段尾常以沉重有力短句落锤，冷峭中藏悲悯。',
    sample: '镇口茶馆的掌柜大约是最晓得时务的。凡是穿长衫的进来，他便立刻赔出一张皱纹里都带着热气的笑脸，忙着沏新茶；若是短衣帮的靠着柜台站着，他便只管低头拨算盘，仿佛那柜台外头站着的原不过是一段风干的木头。\n这日傍晚，阿福缩着脖子进来，从怀里摸出三枚发黑的铜钱，一字排开按在油腻的木柜上。掌柜瞥了一眼，照例不说话，只慢腾腾舀了半碗温吞茶推过去——这茶大约是早晨泡剩下的，颜色淡得几乎照得见人影，却偏偏苦得叫人咽不下喉咙。'
  },
  {
    id: 'style-moyan', category: '文学名家', icon: 'book', name: '莫言风',
    summary: '魔幻现实、汪洋恣肆，色彩气味声响浓烈粗粝，长句奔放带厚重乡土生命力。',
    prompt: '采用莫言式浓烈野性笔法：全方位调动视觉、嗅觉、听觉与通感夸张，抛弃纤巧精致，多用泥土、烈日、铁腥、庄稼等粗粝意象；善用一气呵成的汪洋长排比句铺陈感官洪流，最后以冷峻或奇崛短句骤然收束。',
    sample: '八月的日头白得发毒，把官道两旁的高粱叶子晒得卷了边，风一吹，便发出铁片摩擦般的哗啦声，空气里蒸腾着滚烫的黄土味、骡马脊背上发酸的汗臭味，还有远处铁匠铺里飘来的焦炭与生铁的腥气。\n那匹瘦得肋骨根根分明的老红马拖着半车麻袋，四只蹄子在发烫的土路上踩出一团团呛人的烟尘，眼里浑浊得像两口干涸的老井，却在拐过村口老槐树的那一刹那，忽然昂起脖颈，冲着漫天红得像泼了血一样的晚霞，发出一声震得树梢麻雀惊飞的长嘶。'
  },
  {
    id: 'style-wangzengqi', category: '文学名家', icon: 'book', name: '汪曾祺风',
    summary: '冲淡平和、白描至味，短句清亮如拉家常，极少夸张修饰，草木烟火皆见温润。',
    prompt: '采用汪曾祺式冲淡白描笔法：文字极其朴素干净、不疾不徐，多清亮短句，几乎不用夸张形容词和煽情叹号；聚焦吃食、草木、手艺与市井小景，通过平和客观的日常叙述自然流露温润人情与淡淡幽默。',
    sample: '立秋后的早晨有了点凉意。巷口卖豆腐脑的老周已经支好了担子，铜勺在木桶里轻轻一舀，白嫩嫩的豆腐脑滑进粗瓷碗，淋一勺虾皮榨菜卤，再滴两滴小磨香油，热气往脸上一扑，很舒坦。\n街坊们端着碗坐在矮凳上慢慢吃，不大说话，只听见瓷勺轻轻碰着碗沿的声音。槐树叶子偶尔落下来一两片，打着旋儿掉在青砖地上。这城里什么都在变，只有老周的豆腐脑，二十年了，还是这个味儿。'
  }
];

export function allWritingStylePresets(globalSettings = null) {
  const custom = Array.isArray(globalSettings?.customStyles)
    ? globalSettings.customStyles.filter((item) => item?.id && item?.name).map((item) => ({ ...item, category: '自定义', custom: true }))
    : [];
  return [...custom, ...writingStylePresets];
}

export const legacyDefaultStyle = '沉静克制，重视意象与人物对白。';
export function activeWritingStyle(book, globalSettings = null) {
  const settings = book?.settings || {};
  const presetId = String(settings.stylePresetId || '').trim();
  const preset = presetId ? allWritingStylePresets(globalSettings).find((item) => item.id === presetId) || null : null;
  const rawNote = String(settings.style || '').trim();
  const customNote = preset && rawNote === legacyDefaultStyle ? '' : rawNote;
  const userSample = String(settings.styleSample || '').trim();
  const sample = userSample || String(preset?.sample || '').trim();
  const active = Boolean(preset || customNote || sample);
  return {
    id: preset?.id || '',
    name: preset?.name || '',
    category: preset?.category || '',
    summary: preset?.summary || '',
    prompt: preset?.prompt || '',
    presetSample: String(preset?.sample || '').trim(),
    customNote,
    sample,
    active
  };
}

export function formatWritingStyleBlock(book, globalSettings = null) {
  const info = activeWritingStyle(book, globalSettings);
  if (!info.active) return '';
  const lines = [];
  if (info.name) lines.push(`目标文笔流派：${info.name}（${info.summary}）`);
  if (info.prompt) lines.push(`笔法执行要求：${info.prompt}`);
  if (info.customNote) lines.push(`作者补充文笔要求：${info.customNote}`);
  const blocks = [];
  if (lines.length) {
    blocks.push('【写作文笔参考（正文写作与局部改写必须严格贯彻此文笔质感）】\n' + lines.join('\n'));
  }
  if (info.sample) {
    blocks.push('【文笔参考样段（仅用于学习句式长短、用词密度、对白韵味与叙事呼吸，严禁照抄原句或剧情内容）】\n' + info.sample.slice(0, 2400));
  }
  return blocks.join('\n\n');
}

export function formatWordBudgetBlock(chapterGoal, currentWords) {
  const goal = Math.max(200, Math.round(Number(chapterGoal) || 3000));
  const cur = Math.max(0, Math.round(Number(currentWords) || 0));
  const remaining = Math.max(0, goal - cur);
  if (cur === 0) {
    const minW = Math.round(goal * 0.92);
    const maxW = Math.round(goal * 1.08);
    const hardMax = Math.round(goal * 1.14);
    const q1 = Math.round(goal * 0.23);
    const q2 = Math.round(goal * 0.27);
    const q3 = Math.round(goal * 0.28);
    const q4 = Math.max(200, goal - q1 - q2 - q3);
    return `【字数硬性达标预算（既不缩水也不超标）】本章设定目标字数为 ${goal} 字（当前 0 字）。本次正文总字数**绝对不得低于 ${minW} 字**，请严格落在 **${minW}–${maxW} 字**之间（上限不超过 ${hardMax} 字），严禁写到 ${Math.round(goal * 0.68)} 字左右就草草收尾！\n` +
      `- **四幕篇幅精确分配**：[起] 约 ${q1} 字（铺开五感现场、环境氛围与危机切入）→ [承] 约 ${q2} 字（写透对手施压、对话潜台词、微表情与拉扯交锋）→ [转] 约 ${q3} 字（细写动作调度、关键破局与具象特写镜头）→ [合] 约 ${q4} 字（落地代价、情绪余波与精确停笔画面）。\n` +
      `- **达标铁律**：每一幕都必须用细腻的场景描写、动作拆解、神态停顿和有锋芒的对话写透写满，绝不几句话概括跳过一幕；同时也绝不靠重复废话注水，更不可写超本章强制停笔线。`;
  }
  if (remaining >= 300) {
    const minW = Math.max(250, Math.round(remaining * 0.88));
    const maxW = Math.round(remaining * 1.1);
    return `【字数硬性达标预算】本章设定目标总字数为 ${goal} 字，当前已有正文 ${cur} 字，还差约 ${remaining} 字。本次续写**不得低于 ${minW} 字**，请写足 **${minW}–${maxW} 字**使全章总字数稳稳贴近 ${goal} 字并自然落在本章停笔画面，切勿草草几百字匆忙收尾，也不要大幅超标。`;
  }
  return `【字数硬性控制】本章设定目标总字数为 ${goal} 字，当前已写 ${cur} 字（已接近或超出目标字数）。除非作者本次指令明确要求大段扩写，否则本次只用 250–500 字精炼收尾或补齐关键镜头，切勿继续拉长篇幅。`;
}
