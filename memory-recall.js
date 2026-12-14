// 山海诡卷 · 全书正文记忆召回引擎（零依赖本地中文 BM25 分块检索 + 实体精准加权，支持 200–500 章防遗忘）

const STOP_CHARS = new Set([...'的了是在有和与着过这那你我他她它们啊呢吧吗呀哦哇哈嗯唉就也都还又再很最更只却并把被让向给对从到以于之为而其所即若虽但因所将要能会可应须不没无非未何谁哪怎几多大小上下前后左右里外中内间来去出入回进起落说地道问看听想觉得知晓道着点些个只位条张件颗块段番次声丝抹阵股番']);

const STOP_BIGRAMS = new Set([
  '自己', '什么', '没有', '已经', '一个', '这个', '那个', '他们', '她们', '我们', '你们',
  '知道', '觉得', '看着', '说道', '开口', '声音', '目光', '眼神', '脸色', '神色', '微微',
  '缓缓', '淡淡', '轻声', '沉声', '冷声', '片刻', '瞬间', '顿时', '此时', '此刻', '这时',
  '于是', '然而', '但是', '不过', '虽然', '因为', '所以', '如果', '只是', '就是', '还是',
  '不是', '可以', '不能', '不会', '一样', '一般', '仿佛', '如同', '似乎', '突然', '忽然',
  '心中', '心里', '眼中', '脸上', '身上', '手中', '手里', '面前', '眼前', '身后', '耳边',
  '时候', '地方', '事情', '东西', '男人', '女人', '少女', '少年', '众人', '有人', '无人'
]);

export function stripHtmlPlain(markup = '') {
  return String(markup || '')
    .replace(/<\/(?:p|div|li|blockquote|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export function extractBookEntities(book) {
  if (!book) return [];
  const raw = new Set();
  const add = (val) => {
    const s = String(val || '').trim();
    if (s.length >= 2 && s.length <= 16 && /[\u4e00-\u9fa5]/.test(s)) raw.add(s);
  };
  for (const c of (book.characters || [])) {
    add(c.name);
    for (const alias of String(c.aliases || '').split(/[、，,；;\/|]+/)) add(alias);
  }
  for (const p of (book.places || [])) add(p.name);
  for (const f of (book.factions || [])) add(f.name);
  for (const it of (book.items || [])) add(it.name);
  for (const fs of (book.foreshadows || [])) {
    for (const seg of String(fs.title || '').split(/[·・：:—\-\s（()）]+/)) add(seg);
  }
  return [...raw].slice(0, 260);
}

export function tokenizeChineseNovel(text = '', entities = []) {
  const clean = String(text || '');
  const terms = new Map();
  const bump = (tok, weight = 1) => {
    terms.set(tok, (terms.get(tok) || 0) + weight);
  };

  // 1. Exact entity matches carry strong domain weight (names, artifacts, locations, factions)
  for (const ent of entities) {
    let pos = clean.indexOf(ent);
    let hits = 0;
    while (pos >= 0 && hits < 6) {
      hits += 1;
      pos = clean.indexOf(ent, pos + ent.length);
    }
    if (hits > 0) bump(`E:${ent}`, hits * 2.6);
  }

  // 2. Chinese character runs -> filtered bigrams (and select trigrams for rare phrases)
  const runs = clean.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  for (const run of runs) {
    const len = run.length;
    for (let i = 0; i < len - 1; i++) {
      const bi = run.slice(i, i + 2);
      if (STOP_BIGRAMS.has(bi)) continue;
      if (STOP_CHARS.has(bi[0]) && STOP_CHARS.has(bi[1])) continue;
      bump(bi, 1);
    }
    if (len >= 3 && len <= 12) {
      for (let i = 0; i < len - 2; i++) {
        const tri = run.slice(i, i + 3);
        if (STOP_CHARS.has(tri[0]) || STOP_CHARS.has(tri[2])) continue;
        bump(tri, 0.7);
      }
    }
  }
  return terms;
}

function chunkChapterProse(plainText = '', targetSize = 360) {
  const paras = String(plainText || '').split(/\n+/).map((p) => p.trim()).filter((p) => p.length >= 6);
  if (!paras.length) return [];
  const chunks = [];
  let buf = [];
  let len = 0;
  let startPara = 0;
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (len > 0 && len + p.length > targetSize + 120) {
      chunks.push({ startPara, endPara: i - 1, text: buf.join('\n') });
      // Overlap last short paragraph for narrative continuity
      const carry = buf.length > 1 && buf[buf.length - 1].length <= 120 ? [buf[buf.length - 1]] : [];
      startPara = carry.length ? i - 1 : i;
      buf = [...carry, p];
      len = buf.reduce((s, x) => s + x.length, 0);
    } else {
      buf.push(p);
      len += p.length;
    }
  }
  if (buf.length) {
    chunks.push({ startPara, endPara: paras.length - 1, text: buf.join('\n') });
  }
  return chunks;
}

// Per-chapter chunk + token cache keyed by (chapterId + html length + tail hash) so repeated recalls stay < 3ms!
const chapterIndexCache = new Map();

function getIndexedChapterChunks(chapter, chapterNumber, entities, entitySig) {
  const rawHtml = String(chapter?.html || '');
  const sig = `${chapter.id}:${rawHtml.length}:${rawHtml.slice(-48)}:${entitySig}`;
  const cached = chapterIndexCache.get(chapter.id);
  if (cached && cached.sig === sig) return cached.chunks;

  const plainText = stripHtmlPlain(rawHtml);
  if (plainText.length < 40) {
    const emptyRes = [];
    chapterIndexCache.set(chapter.id, { sig, chunks: emptyRes });
    return emptyRes;
  }
  const cleanTitle = String(chapter.title || `第${chapterNumber}章`)
    .replace(/^第\s*[0-9零〇一二两三四五六七八九十百千]+\s*章[·・\s：:-]*/, '')
    .trim() || `第${chapterNumber}章`;
  const rawChunks = chunkChapterProse(plainText, 360);
  const indexed = rawChunks.map((ck, idx) => {
    const terms = tokenizeChineseNovel(ck.text, entities);
    let docLen = 0;
    for (const w of terms.values()) docLen += w;
    return {
      chapterId: chapter.id,
      chapterNumber,
      chapterTitle: cleanTitle,
      chunkIndex: idx,
      startPara: ck.startPara,
      text: ck.text,
      terms,
      docLen
    };
  });
  if (chapterIndexCache.size > 1200) {
    const firstKey = chapterIndexCache.keys().next().value;
    chapterIndexCache.delete(firstKey);
  }
  chapterIndexCache.set(chapter.id, { sig, chunks: indexed });
  return indexed;
}

export function buildAutoRecallQuery(book, chapter, userPrompt = '') {
  if (!book || !chapter) return String(userPrompt || '').trim();
  const parts = [];
  if (userPrompt?.trim()) parts.push(userPrompt.trim());
  if (chapter.title) parts.push(chapter.title);
  if (chapter.outline) parts.push(String(chapter.outline).slice(0, 900));
  const curProse = stripHtmlPlain(chapter.html || '');
  if (curProse) parts.push(curProse.slice(-360));
  for (const fs of (book.foreshadows || [])) {
    if (fs.plant === chapter.id || fs.payoff === chapter.id) {
      parts.push(`${fs.title} ${fs.note || ''}`.slice(0, 140));
    }
  }
  for (const ev of (book.events || [])) {
    if (ev.chapter === chapter.id) {
      parts.push(`${ev.title} ${ev.place || ''} ${ev.note || ''}`.slice(0, 140));
    }
  }
  return parts.join('\n').trim();
}

export function recallBookMemory(book, chapter, {
  userPrompt = '',
  manualQuery = '',
  topK = 5,
  maxTotalChars = 1650,
  excludeRecentCount = 2
} = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!book || !Array.isArray(book.chapters) || !book.chapters.length) {
    return { query: '', hits: [], promptEntries: [], stats: { searchedChapters: 0, totalChunks: 0, hitCount: 0, elapsedMs: 0 } };
  }
  const isManual = Boolean(String(manualQuery || '').trim());
  const queryText = isManual ? String(manualQuery).trim() : buildAutoRecallQuery(book, chapter, userPrompt);
  if (!queryText) {
    return { query: '', hits: [], promptEntries: [], stats: { searchedChapters: 0, totalChunks: 0, hitCount: 0, elapsedMs: 0 } };
  }

  const chIndex = chapter ? book.chapters.findIndex((c) => c.id === chapter.id) : book.chapters.length;
  const effectiveIdx = chIndex >= 0 ? chIndex : book.chapters.length;
  // In automatic mode, search all earlier chapters EXCEPT immediate recent N chapters (which are already in recentChapters/previousChapter)
  // In manual search mode, search ALL written chapters in the entire book!
  const cutoffIdx = isManual ? book.chapters.length : Math.max(0, effectiveIdx - excludeRecentCount);
  const entities = extractBookEntities(book);
  const entitySig = `${entities.length}:${entities.slice(0, 6).join(',')}`;

  const allChunks = [];
  let searchedChapters = 0;
  for (let i = 0; i < cutoffIdx; i++) {
    const c = book.chapters[i];
    if (!c?.html || c.html.length < 40) continue;
    const chunks = getIndexedChapterChunks(c, i + 1, entities, entitySig);
    if (chunks.length) {
      searchedChapters += 1;
      for (const ck of chunks) allChunks.push(ck);
    }
  }
  if (!allChunks.length) {
    return { query: queryText, hits: [], promptEntries: [], stats: { searchedChapters: 0, totalChunks: 0, hitCount: 0, elapsedMs: 0 } };
  }

  const queryTerms = tokenizeChineseNovel(queryText, entities);
  if (!queryTerms.size) {
    return { query: queryText, hits: [], promptEntries: [], stats: { searchedChapters, totalChunks: allChunks.length, hitCount: 0, elapsedMs: 0 } };
  }

  // Compute document frequency (DF) ONLY for query terms -> ultra-fast O(N * |Q|) even on 500 chapters!
  const N = allChunks.length;
  const queryKeys = [...queryTerms.keys()];
  const df = new Map();
  let totalDocLen = 0;
  for (const ck of allChunks) {
    totalDocLen += ck.docLen;
    for (const tok of queryKeys) {
      if (ck.terms.has(tok)) df.set(tok, (df.get(tok) || 0) + 1);
    }
  }
  const avgDocLen = Math.max(1, totalDocLen / N);
  const k1 = 1.5;
  const b = 0.75;

  const scored = [];
  for (const ck of allChunks) {
    let score = 0;
    const matched = [];
    for (const [tok, qWeight] of queryTerms.entries()) {
      const tf = ck.terms.get(tok);
      if (!tf) continue;
      const docFreq = df.get(tok) || 1;
      // Skip ultra-ubiquitous terms; gently dampen omnipresent protagonist names (>55% of chunks) so rare clues/items/side-chars lead!
      if (!isManual && !tok.startsWith('E:') && N >= 12 && docFreq > N * 0.65) continue;
      let idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      if (!isManual && tok.startsWith('E:') && N >= 8 && docFreq > N * 0.55) idf *= 0.22;
      const normTf = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (ck.docLen / avgDocLen)));
      const contrib = idf * normTf * Math.min(3, Math.sqrt(qWeight));
      score += contrib;
      matched.push({ tok: tok.startsWith('E:') ? tok.slice(2) : tok, isEntity: tok.startsWith('E:'), contrib });
    }
    if (score > 0.6) {
      // Bonus for exact manual substring match
      if (isManual && ck.text.includes(queryText)) score += 12;
      matched.sort((a, b) => (b.isEntity - a.isEntity) || (b.contrib - a.contrib));
      const matchedTerms = [...new Set(matched.map((m) => m.tok))].slice(0, 5);
      scored.push({ ck, score, matchedTerms });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  // Enforce chapter diversity (max 2 chunks per chapter) and total character budget
  const perChapterCount = new Map();
  const hits = [];
  let charUsed = 0;
  for (const item of scored) {
    if (hits.length >= topK) break;
    const cCount = perChapterCount.get(item.ck.chapterId) || 0;
    if (cCount >= (isManual ? 3 : 2)) continue;
    const remainingBudget = maxTotalChars - charUsed;
    if (remainingBudget < 120) break;
    const excerpt = item.ck.text.length > Math.min(380, remainingBudget)
      ? item.ck.text.slice(0, Math.min(380, remainingBudget)) + '…'
      : item.ck.text;
    charUsed += excerpt.length;
    perChapterCount.set(item.ck.chapterId, cCount + 1);
    hits.push({
      chapterId: item.ck.chapterId,
      chapterNumber: item.ck.chapterNumber,
      chapterTitle: item.ck.chapterTitle,
      startPara: item.ck.startPara,
      score: Math.round(item.score * 10) / 10,
      matchedTerms: item.matchedTerms,
      excerpt
    });
  }

  // Sort hits chronologically for cleaner reading by the LLM
  const chronological = [...hits].sort((a, b) => a.chapterNumber - b.chapterNumber || a.startPara - b.startPara);
  const promptEntries = chronological.map((h) => ({
    chapter: `第${h.chapterNumber}章 · ${h.chapterTitle}`,
    matchedKeywords: h.matchedTerms.join('、'),
    excerpt: h.excerpt
  }));

  const elapsedMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) / 10;
  return {
    query: queryText,
    hits: isManual ? hits : chronological,
    promptEntries,
    stats: {
      searchedChapters,
      totalChunks: allChunks.length,
      hitCount: hits.length,
      elapsedMs
    }
  };
}
