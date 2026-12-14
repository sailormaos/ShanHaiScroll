import { chapterHasProse, characterStatusAtChapter, cleanChapterTitle } from './data.js';
import { cn, plain } from './ui.js';

export const mindWeightOptions = [
  ['核心', '核心人物（每 1–2 章动念）'],
  ['重要', '重要配角（每 3–5 章动念）'],
  ['边缘', '边缘角色（仅出场章动念）']
];

export const mindKinds = ['盘算', '起疑', '妄想'];

export function inferMindWeight(character) {
  const explicit = String(character?.mindWeight || '').trim();
  if (['核心', '重要', '边缘'].includes(explicit)) return explicit;
  const role = String(character?.role || '');
  if (/双主角|核心男主|核心女主|大男主|大女主|第一男主|第一女主|核心反派|最终反派|宿敌/.test(role)) return '核心';
  if (/(?:^|[·・、/／\s-])(?:主角|男主|女主|男一号|女一号)(?:$|[·・、/／\s-])/.test(role)) return '核心';
  if (/重要|主要|阵营|反派|配角|亲信|副将|谋士|世子|王爷|皇子|公主|督主|小姐|管事|首领|帮主|宗主|长老|权贵|跟班|侍卫|丫鬟|闺蜜/.test(role)) return '重要';
  return '边缘';
}

export function mindCadence(weight) {
  if (weight === '核心') return 1;
  if (weight === '重要') return 3;
  return 0; // 边缘：仅出场章触发
}

export function currentStoryChapterIndex(book) {
  const chapters = book?.chapters || [];
  let lastWritten = -1;
  for (let i = 0; i < chapters.length; i++) {
    if (chapterHasProse(chapters[i])) lastWritten = i;
  }
  if (lastWritten >= 0) return lastWritten;
  const activeIdx = chapters.findIndex((c) => c.id === book?.activeChapter);
  return activeIdx >= 0 ? activeIdx : 0;
}

export function characterSchemes(character) {
  return Array.isArray(character?.schemes) ? character.schemes : [];
}

export function pendingSchemesList(book) {
  const list = [];
  for (const character of (book?.characters || [])) {
    for (const scheme of characterSchemes(character)) {
      if (scheme.status === '待批') list.push({ character, scheme });
    }
  }
  return list.sort((a, b) => (b.scheme.createdAt || 0) - (a.scheme.createdAt || 0));
}

export function pendingSchemesCount(book) {
  let count = 0;
  for (const character of (book?.characters || [])) {
    for (const scheme of characterSchemes(character)) {
      if (scheme.status === '待批') count++;
    }
  }
  return count;
}

export function queuedPendingCharacters(book, limit = 4) {
  const seen = new Set();
  const queued = [];
  for (const { character } of pendingSchemesList(book)) {
    if (!character?.id || seen.has(character.id)) continue;
    seen.add(character.id);
    queued.push(character);
    if (queued.length >= limit) break;
  }
  return queued;
}

export function activeSchemesList(book) {
  const list = [];
  for (const character of (book?.characters || [])) {
    for (const scheme of characterSchemes(character)) {
      if (scheme.status === '准奏' || scheme.status === '暗藏') list.push({ character, scheme });
    }
  }
  return list.sort((a, b) => (b.scheme.updatedAt || b.scheme.createdAt || 0) - (a.scheme.updatedAt || a.scheme.createdAt || 0));
}

export function chapterPendingAlerts(chapter) {
  return (Array.isArray(chapter?.revisionAlerts) ? chapter.revisionAlerts : []).filter((a) => !a.resolved);
}

export function chapterAllAlerts(chapter) {
  return Array.isArray(chapter?.revisionAlerts) ? chapter.revisionAlerts : [];
}

export function bookPendingRevisionChapters(book) {
  return (book?.chapters || [])
    .map((chapter, index) => ({ chapter, number: index + 1, alerts: chapterPendingAlerts(chapter) }))
    .filter((item) => item.alerts.length > 0);
}

export function chapterAlertTooltip(chapter) {
  const alerts = chapterPendingAlerts(chapter);
  if (!alerts.length) return '';
  const head = `待核查修改（${alerts.length} 条）：`;
  const lines = alerts.slice(0, 4).map((a, i) => {
    const src = a.characterName ? `[${a.characterName}] ` : '';
    const detail = String(a.summary || a.reason || '请核查本章正文与新采纳设定的衔接').replace(/\s+/g, ' ').trim();
    return `${i + 1}. ${src}${detail.slice(0, 68)}${detail.length > 68 ? '…' : ''}`;
  });
  if (alerts.length > 4) lines.push(`……另有 ${alerts.length - 4} 条，请打开本章「修改记录」查看`);
  return [head, ...lines].join('\n');
}

function characterAliasesList(character) {
  return [character?.name, ...String(character?.aliases || '').split(/[、，,；;\/|]+/)]
    .map((s) => String(s || '').trim())
    .filter((s) => s.length >= 2);
}

function chapterMentionsCharacter(chapter, character) {
  if (!chapter || !character) return false;
  // Strip "门禁校验" / "严禁出场" lines from outlines so forbidden-character warnings never count as appearances!
  const cleanOutline = String(chapter.outline || '')
    .split(/\r?\n/)
    .filter((line) => !/门禁校验|严禁出场|禁止提前出场|未到登场|尚未出场|暂不出场/.test(line))
    .join('\n');
  const corpus = `${cleanOutline}\n${plain(chapter.html || '').slice(0, 6000)}`;
  return characterAliasesList(character).some((n) => corpus.includes(n));
}

export function resolveVolumeContextInfo(book, cutoffIdx) {
  const chapters = book?.chapters || [];
  const volumes = book?.volumes || [];
  const ch = chapters[cutoffIdx] || chapters[0] || null;
  const volIdx = ch ? volumes.findIndex((v) => v.id === ch.volume) : 0;
  const safeVolIdx = volIdx >= 0 ? volIdx : 0;
  const volume = volumes[safeVolIdx] || null;
  const volNum = safeVolIdx + 1;
  const title = volume?.title?.trim() || '';
  const volLabel = title && !/^第[0-9一二三四五六七八九十百]+卷/.test(title)
    ? `第${cn(volNum)}卷 · ${title}`
    : (title || `第${cn(volNum)}卷`);
  return { volume, volumeId: volume?.id || '', volumeNumber: volNum, volumeLabel: volLabel };
}

function stripFutureVolumeSpoilers(note, currentVolNum = 1) {
  const src = String(note || '').trim();
  if (!src) return '';
  const cnNums = { 一:1, 二:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9, 十:10, 十一:11, 十二:12, 十三:13, 十四:14 };
  const parseVol = (token) => (/^\d+$/.test(token) ? Number(token) : (cnNums[token] || 0));
  const sentences = src.split(/(?<=[。！？；\n])/).filter(Boolean);
  const kept = [];
  for (const s of sentences) {
    if (/中期|后期|大结局|终局|结局时|最终归隐|封海归隐|多年后|全书最后/.test(s)) continue;
    const volRefs = [...s.matchAll(/(?:第\s*)?([0-9一二三四五六七八九十]+)\s*卷|卷\s*([0-9一二三四五六七八九十]+)/g)];
    const hasFutureVol = volRefs.some((m) => {
      const n = parseVol(m[1] || m[2]);
      return n > currentVolNum;
    });
    if (hasFutureVol) continue;
    kept.push(s.trim());
  }
  return kept.join('').slice(0, 180);
}

export function partitionCharactersByAppearance(book, cutoffIdx) {
  const chapters = book?.chapters || [];
  const upTo = chapters.slice(0, Math.max(0, cutoffIdx) + 1);
  const appearedIds = new Set();
  const unmetIds = new Set();
  const unmetNames = [];

  // Build corpus of actual prose (preferred) + cleaned outlines (without gate prohibition lines) up to cutoffIdx
  const corpusParts = upTo.map((ch) => {
    const cleanOutline = String(ch.outline || '')
      .split(/\r?\n/)
      .filter((line) => !/门禁校验|严禁出场|禁止提前出场|未到登场|尚未出场|暂不出场/.test(line))
      .join('\n');
    return `${plain(ch.html || '')}\n${cleanOutline}`;
  });
  const fullCorpus = corpusParts.join('\n');

  for (const c of (book?.characters || [])) {
    const aliases = characterAliasesList(c);
    const st = upTo.length ? characterStatusAtChapter(book, c, upTo.at(-1).id).status : (c.status || '在世');
    const appeared = st !== '尚未出场' && aliases.some((name) => fullCorpus.includes(name));
    if (appeared) {
      appearedIds.add(c.id);
    } else {
      unmetIds.add(c.id);
      if (c.name) unmetNames.push(c.name);
    }
  }
  return { appearedIds, unmetIds, unmetNames };
}

export function dueCharactersForMindPulse(book, currentChapterId = '', maxCount = 3) {
  const chapters = book?.chapters || [];
  const chIdx = currentChapterId ? chapters.findIndex((c) => c.id === currentChapterId) : currentStoryChapterIndex(book);
  const progressNum = (chIdx >= 0 ? chIdx : 0) + 1;
  const currentCh = chapters[chIdx >= 0 ? chIdx : 0] || null;
  const weightRank = { 核心: 3, 重要: 2, 边缘: 1 };
  const candidates = [];

  for (const character of (book?.characters || [])) {
    const st = currentCh ? characterStatusAtChapter(book, character, currentCh.id) : { status: character.status || '在世' };
    if (['已故', '尚未出场', '隐居或退场'].includes(st.status)) continue;
    const pendingCount = characterSchemes(character).filter((s) => s.status === '待批').length;
    if (pendingCount >= 2) continue; // Don't spam an already-pending character
    const weight = inferMindWeight(character);
    const cadence = mindCadence(weight);
    const lastNum = Number(character.mindLastChapter) || 0;
    const gap = progressNum - lastNum;
    const inCurrent = chapterMentionsCharacter(currentCh, character);
    let due = false;
    if (weight === '边缘') {
      due = inCurrent && gap >= 1;
    } else {
      due = lastNum === 0 ? (inCurrent || weight === '核心') : gap >= cadence;
    }
    if (!due) continue;
    candidates.push({
      character,
      weight,
      score: (weightRank[weight] || 1) * 100 + (inCurrent ? 40 : 0) + Math.min(30, gap) - pendingCount * 25
    });
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .map((item) => item.character);
}

export function characterMindPrompt() {
  return [
    '你是中文长篇小说「山海诡卷」中的角色心念模拟智能体。你现在必须**完全钻进目标角色（targetCharacter）的脑子里**，站在TA当前所处的剧情节点、立场、性格、私心与**严格限知的信息盲区**内，向「执卷人（作者）」递交 1–2 条此刻真实冒出来的内心盘算、起疑或执念妄想。',
    '核心目的：防止配角与对手工具人化、全员降智——每个活生生的人物在主角看不见的地方都在按自己的逻辑与私心算计。',
    '必须只输出合法纯 JSON 对象（严禁 Markdown 代码块或任何解释文字），格式如下：',
    '{"petitions":[{"kind":"盘算|起疑|妄想","content":"用第一人称或贴近角色心声的口吻写清TA想做什么/怀疑什么/暗自企盼什么（40–110字，有血肉、有具体动作或人名，像在对执卷人悄悄递折子）","motive":"基于TA当前有限情报与私心的底层逻辑（20–55字）","impactHint":"若执卷人准奏，可能牵动的后续冲突或需留意的前情衔接（15–45字）"}]}',
    '硬性铁律：',
    '1. 【严格限知，严禁上帝视角】：只能基于 context.knownChapters 与 context.knownEvents 里TA亲身经历或按身份可能听闻的事实来思考！绝不能提前知道未发生的剧情、主角深藏未露的底牌或其他人的私下密谋。',
    '2. 【贴合人设与底线】：严格遵守 targetCharacter 的性格说话方式（personality）与防备底线（taboo）；绝不降智、绝不莫名圣母或无故背叛核心动机。',
    '3. 【允许不切实际的妄想】：可以生成 1 条「盘算」或「起疑」（务实阴谋/警觉试探），也可以搭配 1 条「妄想」（符合人设但偏执、痴心或眼下根本办不到的私欲祈愿），供执卷人决定「准奏 / 暗藏心底 / 叉掉」。',
    '4. 【避开重复与已驳回】：严禁重复 existingSchemes 或 rejectedSchemes 中已经提过或被执卷人驳回过的相同想法！'
  ].join('\n');
}

export function characterMindContext(book, character, upToChapterId = '') {
  const chapters = book?.chapters || [];
  const chIdx = upToChapterId ? chapters.findIndex((c) => c.id === upToChapterId) : currentStoryChapterIndex(book);
  const cutoff = chIdx >= 0 ? chIdx : Math.max(0, chapters.length - 1);
  const currentCh = chapters[cutoff] || null;
  const peopleById = new Map((book?.characters || []).map((c) => [c.id, c.name]));
  const statusAt = currentCh ? characterStatusAtChapter(book, character, currentCh.id) : { summary: character.status || '在世' };

  const recentWindow = chapters.slice(Math.max(0, cutoff - 7), cutoff + 1);
  const knownChapters = recentWindow
    .filter((ch, i) => i >= recentWindow.length - 2 || chapterMentionsCharacter(ch, character))
    .map((ch) => {
      const num = chapters.indexOf(ch) + 1;
      const snippet = chapterHasProse(ch)
        ? plain(ch.html).slice(-900)
        : String(ch.outline || '').slice(0, 420);
      return {
        number: num,
        title: cleanChapterTitle(ch.title),
        status: chapterHasProse(ch) ? '已发生（正文）' : '当前推进节点',
        summary: snippet
      };
    });

  const knownEvents = (book?.events || [])
    .filter((ev) => {
      const evIdx = chapters.findIndex((c) => c.id === ev.chapter);
      return evIdx >= 0 && evIdx <= cutoff;
    })
    .slice(-10)
    .map((ev) => ({
      chapter: `第${chapters.findIndex((c) => c.id === ev.chapter) + 1}章`,
      title: ev.title,
      place: ev.place || '',
      note: String(ev.note || '').slice(0, 90)
    }));

  const relations = (book?.relations || [])
    .filter((r) => r.from === character.id || r.to === character.id)
    .slice(0, 14)
    .map((r) => ({
      other: peopleById.get(r.from === character.id ? r.to : r.from) || '',
      type: r.type,
      note: String(r.note || '').slice(0, 90)
    }));

  const schemes = characterSchemes(character);
  return JSON.stringify({
    bookTitle: book.title,
    genre: book.settings?.genre || '',
    currentProgress: currentCh ? `第${cutoff + 1}章 · ${cleanChapterTitle(currentCh.title)}` : '开篇阶段',
    targetCharacter: {
      name: character.name,
      role: character.role || '',
      gender: character.gender || '',
      weight: inferMindWeight(character),
      status: statusAt.summary,
      faction: character.faction || '',
      personality: character.personality || '',
      taboo: character.taboo || '',
      note: String(character.note || '').slice(0, 320)
    },
    relations,
    knownChapters,
    knownEvents,
    existingSchemes: schemes
      .filter((s) => ['待批', '准奏', '暗藏', '已落子'].includes(s.status))
      .slice(0, 8)
      .map((s) => ({ kind: s.kind, status: s.status, content: s.content })),
    rejectedSchemes: schemes
      .filter((s) => s.status === '驳回')
      .slice(-8)
      .map((s) => ({ content: s.content, authorNote: s.note || '' }))
  });
}

export function normalizeGeneratedSchemes(parsed, chapterNum = 1, chapterId = '') {
  const rawList = Array.isArray(parsed?.petitions)
    ? parsed.petitions
    : Array.isArray(parsed?.schemes)
      ? parsed.schemes
      : Array.isArray(parsed)
        ? parsed
        : [];
  const now = Date.now();
  return rawList.slice(0, 2).flatMap((row, idx) => {
    const content = String(row?.content || row?.wish || row?.idea || '').trim().slice(0, 260);
    if (!content) return [];
    const rawKind = String(row?.kind || '').trim();
    const kind = mindKinds.includes(rawKind) ? rawKind : (/疑|猜|查|试探/.test(rawKind) ? '起疑' : /妄|愿|梦|奢/.test(rawKind) ? '妄想' : '盘算');
    return [{
      id: crypto.randomUUID(),
      kind,
      content,
      motive: String(row?.motive || row?.reason || '').trim().slice(0, 140),
      impactHint: String(row?.impactHint || row?.impact || '').trim().slice(0, 140),
      status: '待批',
      chapterNum,
      chapterId,
      note: '',
      manual: false,
      createdAt: now + idx,
      updatedAt: now + idx
    }];
  });
}

export function schemeImpactPrompt() {
  return [
    '你是中文长篇小说的「连续性影响评估官」。执卷人刚刚「准奏」了某位角色的一条新盘算/心念。',
    '重要原则：**已经写好的正文绝对不要轻易大改，也绝不自动改写正文**！你的任务是冷静、严格地核查：这条新准奏的角色盘算，是否真的与「已写正文（writtenChapters）」存在**直接事实矛盾**，或确实需要在某章已写正文里**补/改某一句具体细节**。',
    '必须只输出合法纯 JSON 对象（严禁解释或 Markdown 代码块）：',
    '{"writtenImpacts":[{"chapterNumber":1,"quote":"必须逐字摘录该章 proseExcerpt 中最需要修改或紧接其后补充的 10–36 字原文片段（一字不差，用于一键高亮定位！）","summary":"一句简明修改提示（18–45字，将直接显示在红点悬停提示中）","reason":"说明为何矛盾或需要微调（30–100字）","suggestion":"具体改法建议：说明在 quote 附近怎么改或补哪半句话（25–100字）"}],"outlineSuggestions":[{"chapterNumber":26,"suggestion":"后续未写章纲可顺势落子的建议（25–80字）"}]}',
    '最高红线铁律（宁缺毋滥）：',
    '1. 【严禁误报红点】：如果某已写章节只是“验证了前提/铺垫已够用”，或者真正需要操心的是“后续未写章节”，**绝对不要**把该已写章节放进 writtenImpacts（放进 outlineSuggestions 即可）！只有**真的需要动手改动已写正文某句话**时，才列入 writtenImpacts；若已写正文无需改动，writtenImpacts 必须返回空数组 []！',
    '2. quote 必须真实出自该章正文文本，严禁凭空编造原文句子。',
    '3. chapterNumber 必须是 writtenChapters 中真实存在的已写章号，最多标出最关键的 1–3 章。',
    '4. 所有文案使用简洁自然的简体中文。'
  ].join('\n');
}

export function schemeImpactContext(book, character, scheme) {
  const chapters = book?.chapters || [];
  const writtenChapters = [];
  const upcomingChapters = [];
  const lastWrittenIdx = currentStoryChapterIndex(book);
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const num = i + 1;
    if (chapterHasProse(ch)) {
      const prose = plain(ch.html);
      const mentions = chapterMentionsCharacter(ch, character);
      const isRecent = i >= Math.max(0, lastWrittenIdx - 2);
      const excerpt = isRecent
        ? (prose.length > 2200 ? `${prose.slice(0, 900)}\n……\n${prose.slice(-1200)}` : prose)
        : mentions
          ? (prose.length > 900 ? `${prose.slice(0, 450)}\n……\n${prose.slice(-420)}` : prose)
          : prose.slice(0, 220);
      writtenChapters.push({
        chapterNumber: num,
        title: cleanChapterTitle(ch.title),
        mentionsCharacter: mentions,
        outline: String(ch.outline || '').slice(0, mentions || isRecent ? 260 : 120),
        proseExcerpt: excerpt
      });
    } else if (upcomingChapters.length < 6) {
      upcomingChapters.push({
        chapterNumber: num,
        title: cleanChapterTitle(ch.title),
        outline: String(ch.outline || '').slice(0, 220)
      });
    }
  }
  return JSON.stringify({
    bookTitle: book.title,
    character: {
      name: character.name,
      role: character.role || '',
      faction: character.faction || '',
      taboo: character.taboo || ''
    },
    approvedScheme: {
      kind: scheme.kind,
      content: scheme.content,
      motive: scheme.motive || '',
      authorNote: scheme.note || '',
      createdAtChapter: scheme.chapterNum || 1
    },
    writtenChapters: writtenChapters.slice(-25),
    upcomingChapters
  });
}

export function revisionLocatePrompt() {
  return [
    '你是中文长篇小说的「正文精准定位助手」。作者收到了一条本章的修改提示（alert），但不知道该改本章正文的哪一段。',
    '请通读本章完整正文（prose），精准找出**最需要修改或最适合插入铺垫的那一段原文**，并给出清晰改法建议。',
    '必须只输出合法纯 JSON 对象（严禁 Markdown 代码块或任何解释）：',
    '{"needsEdit":true,"quote":"必须一字不差地摘录本章 prose 中最关键的 12–36 字连续原文片段（供程序一键滚动高亮定位）","suggestion":"给作者的具体修改建议（30–110字，说清在哪句前后增删或改写什么；若核查后发现本章正文其实完全不用改、只是后续章需要注意，设 needsEdit=false 并说明原因）"}'
  ].join('\n');
}

export function revisionLocateContext(book, chapter, alert) {
  const prose = plain(chapter?.html || '');
  return JSON.stringify({
    bookTitle: book?.title || '',
    chapterNumber: (book?.chapters || []).findIndex((c) => c.id === chapter?.id) + 1,
    chapterTitle: cleanChapterTitle(chapter?.title || ''),
    alert: {
      characterName: alert?.characterName || '',
      summary: alert?.summary || '',
      reason: alert?.reason || '',
      schemeContent: alert?.schemeContent || ''
    },
    prose: prose.length > 7500 ? `${prose.slice(0, 3800)}\n……\n${prose.slice(-3600)}` : prose
  });
}

export function extractLocalAnchorCandidates(alert) {
  const candidates = [];
  const push = (str) => {
    const s = String(str || '').trim();
    if (s.length >= 2 && !candidates.includes(s)) candidates.push(s);
  };
  if (alert?.quote) push(alert.quote);
  const text = `${alert?.summary || ''}\n${alert?.reason || ''}`;
  // Extract quoted phrases like “准备船队” / 「防御空虚」 / "xxx"
  for (const m of text.matchAll(/[“"「『《]([^”"」』》]{2,36})[”"」』》]/g)) {
    push(m[1]);
  }
  return candidates;
}

export function applySchemeImpactAlerts(book, character, scheme, parsed) {
  const chapters = book?.chapters || [];
  const rawImpacts = Array.isArray(parsed?.writtenImpacts) ? parsed.writtenImpacts : [];
  const outlineSuggestions = Array.isArray(parsed?.outlineSuggestions)
    ? parsed.outlineSuggestions
        .map((row) => ({
          chapterNumber: Number(row?.chapterNumber) || 0,
          suggestion: String(row?.suggestion || '').trim().slice(0, 180)
        }))
        .filter((row) => row.suggestion)
        .slice(0, 5)
    : [];
  const affectedChapters = [];
  const now = Date.now();

  for (const row of rawImpacts.slice(0, 5)) {
    const num = Number(row?.chapterNumber);
    if (!Number.isSafeInteger(num) || num < 1 || num > chapters.length) continue;
    const ch = chapters[num - 1];
    if (!ch || !chapterHasProse(ch)) continue;
    const quote = String(row?.quote || row?.anchor || '').trim().slice(0, 80);
    const summary = String(row?.summary || '').trim().slice(0, 100);
    const reason = String(row?.reason || summary).trim().slice(0, 320);
    const suggestion = String(row?.suggestion || '').trim().slice(0, 240);
    if (!summary && !reason) continue;
    ch.revisionAlerts ||= [];
    const dup = ch.revisionAlerts.find((a) => !a.resolved && a.schemeId === scheme.id);
    if (dup) {
      dup.quote = quote || dup.quote || '';
      dup.summary = summary || dup.summary;
      dup.reason = reason || dup.reason;
      dup.suggestion = suggestion || dup.suggestion || '';
      dup.updatedAt = now;
    } else {
      ch.revisionAlerts.unshift({
        id: crypto.randomUUID(),
        source: '纸片人心念',
        characterId: character.id,
        characterName: character.name,
        schemeId: scheme.id,
        schemeKind: scheme.kind,
        schemeContent: scheme.content,
        quote,
        summary: summary || reason.slice(0, 48),
        reason,
        suggestion,
        resolved: false,
        createdAt: now
      });
    }
    affectedChapters.push({ chapter: ch, number: num, summary: summary || reason.slice(0, 48) });
  }

  scheme.impactChecked = true;
  scheme.affectedChapterNums = affectedChapters.map((a) => a.number);
  scheme.outlineSuggestions = outlineSuggestions;
  return { affectedChapters, outlineSuggestions };
}

export function formatCharacterMindsForPrompt(book, activeCharIds = null) {
  const approved = [];
  const hidden = [];
  for (const character of (book?.characters || [])) {
    if (activeCharIds && activeCharIds.size && !activeCharIds.has(character.id) && inferMindWeight(character) !== '核心') {
      continue;
    }
    for (const scheme of characterSchemes(character)) {
      if (scheme.status === '准奏') {
        approved.push(`- ${character.name}（${scheme.kind}·生效中）：${scheme.content}${scheme.note ? `〔执卷人批语：${scheme.note}〕` : ''}`);
      } else if (scheme.status === '暗藏') {
        hidden.push(`- ${character.name}（${scheme.kind}·仅作暗藏心念）：${scheme.content}`);
      }
    }
  }
  const sections = [];
  if (approved.length) {
    sections.push('【人物暗中盘算（执卷人已准奏，防全员工具人）】\n以下角色在幕后正怀揣真实盘算，凡在本章出场或被提及，其眼神、试探、动作与微决策必须自然体现这些暗流（严格保持限知，严禁主角凭空读心）：\n' + approved.slice(0, 10).join('\n'));
  }
  if (hidden.length) {
    sections.push('【人物暗藏心底的执念/妄想（只作潜台词，严禁让其真的得逞）】\n以下私欲/妄想执卷人仅准许其暗藏心底，写作时只可化作克制的微表情、言不由衷或试探，绝不可让这些念头破坏本章大纲与停笔线：\n' + hidden.slice(0, 8).join('\n'));
  }
  return sections.join('\n\n');
}

export function directorSpontaneousMindsPrompt() {
  return [
    '你是《山海诡卷》中的「人物导演智能体」。你的职责是让当前分卷中已经登场的角色彻底活过来，防止全员工具人与降智。',
    '现在由你自主巡检「当前分卷（currentVolume）」的剧情节点与**本卷已登场角色名单（candidates）**：请根据角色的重要性权重（核心 > 重要 > 边缘）、沉默章数以及本卷当下局势暗流，**自主挑出 1–3 位此刻最有可能按捺不住、自发冒出小盘算/起疑/妄想的角色**，并分别钻进每个人的限知视角里，替他们向「执卷人（作者）」递上折子！',
    '必须只输出一个合法纯 JSON 对象（严禁任何 Markdown 代码块或多余文字）：',
    '{"directorNote":"1句人物导演调度简评（18–45字，紧扣当前分卷局势说明为何此刻唤醒这几位角色）","awakened":[{"characterName":"必须严格匹配 candidates 中的角色原名","kind":"盘算|起疑|妄想","content":"用第一人称或贴近角色心声的口吻写清TA在当前分卷此刻冒出来的想法/算计/愿望（40–105字，鲜活有血肉、只提本卷已相识的人与事）","motive":"基于TA截至当前章有限情报与私心的底层逻辑（20–50字）","impactHint":"若执卷人准奏，可能牵动的本卷后续冲突或需留意的前情（15–45字）"}]}',
    '最高红线铁律（违反作废）：',
    '1. 【严格锁卷 · 严禁串卷与提前认识未出场人物】：所有心念必须 100% 发生在 currentVolume（当前分卷）的地理舞台、时间线与局势内！**严禁提及、借用或联想到 strictlyForbiddenUnmetNames 中的任何未出场人物**（这些人在后续分卷才登场，当前分卷的角色根本不认识他们！），也严禁剧透后续分卷剧情！',
    '2. 【严格限知，严禁上帝视角】：每位被唤醒的角色只能基于截至当前章（currentProgress）TA亲身经历或在本卷听闻的情报思考！绝不提前知道主角未暴露的底牌或未来卷的势力关系。',
    '3. 【允许不切实际的妄想与偏执】：既要有带脑子的「盘算」与「起疑」，也欢迎掺入符合人设、略带痴心/偏执甚至眼下办不到的「妄想」，让执卷人享受朱批或叉掉的乐趣。',
    '4. 【绝不重复】：严禁重复任何角色 existingSchemes 或 rejectedSchemes 里已有或被执卷人叉掉过的相似想法！'
  ].join('\n');
}

function normalizeMindTextForCompare(text) {
  return String(text || '')
    .replace(/[\s，。！？、；：“”‘’"'《》【】（）()\-—…·,.!?;:]/g, '')
    .trim();
}

export function schemeContentTooSimilar(a, b) {
  const na = normalizeMindTextForCompare(a);
  const nb = normalizeMindTextForCompare(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const minLen = Math.min(na.length, nb.length);
  if (minLen >= 10 && (na.includes(nb.slice(0, 12)) || nb.includes(na.slice(0, 12)))) return true;
  if (minLen < 6) return false;
  const bigrams = (s) => {
    const set = new Set();
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
    return set;
  };
  const sa = bigrams(na);
  const sb = bigrams(nb);
  let overlap = 0;
  for (const bg of sa) {
    if (sb.has(bg)) overlap++;
  }
  const denom = Math.min(sa.size, sb.size);
  return denom > 0 && (overlap / denom) >= 0.32;
}

export function directorSpontaneousMindsContext(book, currentChapterId = '') {
  const chapters = book?.chapters || [];
  const chIdx = currentChapterId ? chapters.findIndex((c) => c.id === currentChapterId) : currentStoryChapterIndex(book);
  const cutoff = chIdx >= 0 ? chIdx : Math.max(0, chapters.length - 1);
  const currentCh = chapters[cutoff] || null;
  const progressNum = cutoff + 1;
  const volInfo = resolveVolumeContextInfo(book, cutoff);
  const { appearedIds, unmetNames } = partitionCharactersByAppearance(book, cutoff);
  const peopleById = new Map((book?.characters || []).map((c) => [c.id, c.name]));
  const now = Date.now();
  const DISMISS_COOLDOWN_MS = 30 * 60_000;

  const weightRank = { 核心: 3, 重要: 2, 边缘: 1 };
  const candidates = [];
  for (const c of (book?.characters || [])) {
    // STRICT VOLUME GATE: never wake up characters who haven't appeared yet up to current chapter!
    if (!appearedIds.has(c.id)) continue;
    const st = currentCh ? characterStatusAtChapter(book, c, currentCh.id) : { status: c.status || '在世', summary: c.status || '在世' };
    if (['已故', '尚未出场', '隐居或退场'].includes(st.status)) continue;
    const schemes = characterSchemes(c);
    const pendingCnt = schemes.filter((s) => s.status === '待批').length;
    if (pendingCnt >= 1) continue; // Don't stack multiple pending petitions for the same character

    // STRICT SAME-CHAPTER GATE: a character may speak AT MOST ONCE per chapter (even if dismissed/approved/hidden)!
    const maxSchemeCh = schemes.reduce((mx, s) => Math.max(mx, Number(s.chapterNum) || 0), 0);
    const lastNum = Math.max(Number(c.mindLastChapter) || 0, maxSchemeCh);
    if (lastNum >= progressNum) continue;

    // DISMISS COOLDOWN GATE: if the author recently dismissed (叉掉) this character, respect the cooldown!
    const lastRejected = schemes.find((s) => s.status === '驳回');
    const lastDismissedAt = Math.max(Number(c.mindDismissedAt) || 0, Number(lastRejected?.updatedAt) || 0);
    const lastRejectedCh = Number(lastRejected?.chapterNum) || 0;
    if (lastRejectedCh && progressNum - lastRejectedCh < 2) continue;
    if (lastDismissedAt && now - lastDismissedAt < DISMISS_COOLDOWN_MS && progressNum <= lastNum + 1) continue;

    // CADENCE GATE: honor 核心 (1-2章) / 重要 (3-5章) / 边缘 (仅出场章)
    const weight = inferMindWeight(c);
    const cadence = mindCadence(weight);
    const silentChapters = lastNum ? Math.max(0, progressNum - lastNum) : progressNum;
    const inCurrent = chapterMentionsCharacter(currentCh, c);
    if (weight === '边缘') {
      if (!inCurrent) continue;
    } else if (lastNum > 0) {
      if (silentChapters < cadence) continue;
    } else {
      if (!inCurrent && weight !== '核心') continue;
    }

    const score = (weightRank[weight] || 1) * 100 + (inCurrent ? 35 : 0) + Math.min(25, silentChapters * 4) - pendingCnt * 45;
    // STRICT RELATION FILTER: only include relations with OTHER characters who have ALSO appeared up to cutoff!
    const knownRelations = (book?.relations || [])
      .filter((r) => {
        if (r.from !== c.id && r.to !== c.id) return false;
        const otherId = r.from === c.id ? r.to : r.from;
        return appearedIds.has(otherId);
      })
      .slice(0, 6)
      .map((r) => `${peopleById.get(r.from === c.id ? r.to : r.from) || ''}(${r.type})`);
    candidates.push({
      score,
      payload: {
        name: c.name,
        role: c.role || '',
        weight,
        status: st.summary,
        faction: c.faction || '',
        silentChapters,
        inCurrentChapter: inCurrent,
        personality: String(c.personality || '').slice(0, 120),
        taboo: String(c.taboo || '').slice(0, 120),
        currentVolumeBio: stripFutureVolumeSpoilers(c.note, volInfo.volumeNumber),
        knownRelations,
        existingSchemes: schemes
          .filter((s) => ['待批', '准奏', '暗藏', '已落子'].includes(s.status) && !unmetNames.some((u) => u.length >= 2 && s.content?.includes(u)))
          .slice(0, 4)
          .map((s) => `[${s.status}/${s.kind}]${s.content.slice(0, 60)}`),
        rejectedSchemes: schemes
          .filter((s) => s.status === '驳回')
          .slice(-6)
          .map((s) => ({ content: s.content.slice(0, 65), authorNote: String(s.note || '').slice(0, 45) }))
      }
    });
  }

  // Only feed recent chapters belonging to the CURRENT volume (or trailing 2 chapters if at very start of a new volume)
  const volChaptersUpTo = chapters
    .slice(0, cutoff + 1)
    .filter((ch) => ch.volume === volInfo.volumeId);
  const recentSource = volChaptersUpTo.length >= 2
    ? volChaptersUpTo.slice(-4)
    : chapters.slice(Math.max(0, cutoff - 3), cutoff + 1);
  const recentChapters = recentSource.map((ch) => {
    const num = chapters.indexOf(ch) + 1;
    const summary = chapterHasProse(ch)
      ? plain(ch.html).slice(-650)
      : String(ch.outline || '').slice(0, 320);
    return { number: num, title: cleanChapterTitle(ch.title), summary };
  });

  const selectedCandidates = candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((item) => item.payload);

  const volOutlineSnippet = String(volInfo.volume?.outline || '').slice(0, 1100);

  return {
    candidateCount: selectedCandidates.length,
    volumeInfo: volInfo,
    unmetNames,
    json: JSON.stringify({
      bookTitle: book.title,
      genre: book.settings?.genre || '',
      currentVolume: volInfo.volumeLabel,
      currentVolumeOutline: volOutlineSnippet,
      currentProgress: currentCh ? `${volInfo.volumeLabel} · 第${progressNum}章 · ${cleanChapterTitle(currentCh.title)}` : volInfo.volumeLabel,
      strictlyForbiddenUnmetNames: unmetNames,
      recentChapters,
      candidates: selectedCandidates
    })
  };
}

export function applyDirectorSpontaneousMinds(book, parsed, chapterNum = 1, chapterId = '', { volumeId = '', volumeLabel = '', forbiddenNames = [] } = {}) {
  const rawList = Array.isArray(parsed?.awakened)
    ? parsed.awakened
    : Array.isArray(parsed?.petitions)
      ? parsed.petitions
      : [];
  const directorNote = String(parsed?.directorNote || '').trim().slice(0, 120);
  const now = Date.now();
  const awakened = [];
  const blockedSpoilers = [];
  const usedCharIds = new Set();
  const banned = (forbiddenNames || []).map((n) => String(n || '').trim()).filter((n) => n.length >= 2);

  for (const [idx, row] of rawList.slice(0, 3).entries()) {
    const rawName = String(row?.characterName || row?.name || '').trim();
    const content = String(row?.content || row?.wish || row?.idea || '').trim().slice(0, 260);
    const motive = String(row?.motive || row?.reason || '').trim().slice(0, 140);
    const impactHint = String(row?.impactHint || row?.impact || '').trim().slice(0, 140);
    if (!rawName || !content) continue;

    // HARD SPOILER GUARD: drop any petition that mentions an unmet future-volume character!
    const leakText = `${rawName} ${content} ${motive} ${impactHint}`;
    const leakedName = banned.find((name) => leakText.includes(name));
    if (leakedName) {
      blockedSpoilers.push({ characterName: rawName, leakedName });
      continue;
    }

    const character = (book?.characters || []).find((c) => c.name === rawName)
      || (book?.characters || []).find((c) => rawName.includes(c.name) || c.name.includes(rawName));
    if (!character || usedCharIds.has(character.id)) continue;
    character.schemes ||= [];
    // Double-check same-chapter lock & semantic similarity against ALL existing + rejected schemes
    const maxSchemeCh = character.schemes.reduce((mx, s) => Math.max(mx, Number(s.chapterNum) || 0), 0);
    if (Math.max(Number(character.mindLastChapter) || 0, maxSchemeCh) >= chapterNum) continue;
    if (character.schemes.some((s) => schemeContentTooSimilar(s.content, content))) continue;
    usedCharIds.add(character.id);
    const rawKind = String(row?.kind || '').trim();
    const kind = mindKinds.includes(rawKind) ? rawKind : (/疑|猜|查|试探/.test(rawKind) ? '起疑' : /妄|愿|梦|奢/.test(rawKind) ? '妄想' : '盘算');
    const created = {
      id: crypto.randomUUID(),
      kind,
      content,
      motive,
      impactHint,
      status: '待批',
      chapterNum,
      chapterId,
      volumeId,
      volumeLabel,
      note: '',
      manual: false,
      directorNote,
      createdAt: now + idx,
      updatedAt: now + idx
    };
    character.schemes.unshift(created);
    character.mindLastChapter = chapterNum;
    awakened.push({ character, scheme: created });
  }
  return { directorNote, awakened, blockedSpoilers };
}

