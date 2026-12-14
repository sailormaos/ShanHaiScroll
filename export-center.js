// 山海诡卷 · 零依赖「网文规范导出中心」（番茄 / 起点 / 晋江规范 TXT · DOCX · EPUB + 敏感词预检）

export const EXPORT_PLATFORMS = {
  fanqie: {
    id: 'fanqie',
    label: '番茄小说',
    badge: '手机端呼吸感',
    indent: '　　',
    blankLineBetweenParas: true,
    minWords: 2000,
    ruleDesc: '章节标题「第N章 标题」· 首行两全角空格 · 段间空一行 · 单章建议 ≥ 2,000 字'
  },
  qidian: {
    id: 'qidian',
    label: '起点中文网',
    badge: '经典男频标杆',
    indent: '　　',
    blankLineBetweenParas: true,
    minWords: 2000,
    ruleDesc: '章节标题「第N章 标题」· 首行两全角空格 · 段间空一行 · 清理多余半角与符号'
  },
  jjwxc: {
    id: 'jjwxc',
    label: '晋江文学城',
    badge: '紧凑后台排版',
    indent: '　　',
    blankLineBetweenParas: false,
    minWords: 3000,
    ruleDesc: '章节标题「第N章 标题」· 首行两全角空格 · 紧凑单换行（适配晋江自带段距）· 建议 ≥ 3,000 字'
  },
  clean: {
    id: 'clean',
    label: '通用出版精排',
    badge: 'DOCX / EPUB 推荐',
    indent: '　　',
    blankLineBetweenParas: true,
    minWords: 1500,
    ruleDesc: '标准出版中文排版 · 保留分卷扉页与可点击目录 · 适合 Word 排版与电子书阅读器'
  }
};

// 网文审核常见高风险提示词库（仅做投稿前风险提醒，绝不自动篡改原文）
const BUILTIN_SENSITIVE_GROUPS = [
  {
    category: '低俗擦边风险',
    tone: 'pink',
    words: [
      '赤身裸体', '一丝不挂', '春宵一刻', '云雨之欢', '交合', '销魂蚀骨', '衣衫尽褪',
      '肆意揉捏', '娇喘连连', '水乳交融', '肉欲', '淫秽', '色情', '强奸', '轮奸', '迷奸', '乱伦'
    ]
  },
  {
    category: '极端血腥暴力',
    tone: 'amber',
    words: [
      '剥皮抽筋', '碎尸万段', '开膛破肚', '脑浆迸裂', '血肉模糊', '肢解', '分尸',
      '剖腹挖心', '凌迟处死', '虐杀', '砍下头颅', '生吞活剥', '酷刑折磨'
    ]
  },
  {
    category: '违规引导 / 违禁词',
    tone: 'pink',
    words: [
      '冰毒', '海洛因', '大麻', '制毒', '贩毒', '吸毒', '自杀指南', '教唆自杀',
      '网络赌博', '地下赌场', '洗钱', '非法集资', '传销', '邪教', '恐怖袭击', '制造炸药', '枪支买卖'
    ]
  }
];

function escapeXml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function stripHtmlToText(markup = '') {
  return String(markup || '')
    .replace(/<\/(?:p|div|li|blockquote|h[1-6])>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function cleanProseParagraphs(plainText = '', { normalizePunctuation = true } = {}) {
  const raw = String(plainText || '').replace(/\r\n/g, '\n');
  const lines = raw.split(/\n+/).map((line) => {
    let s = line.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
    if (!s) return '';
    // Strip stray Markdown bold/heading prefixes if user enabled normalization
    if (normalizePunctuation) {
      s = s
        .replace(/^#{1,4}\s+/, '')
        .replace(/\*\*([^*]{1,80})\*\*/g, '$1')
        .replace(/\t+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .replace(/\.{6}|…{3,}/g, '……');
    }
    return s.trim();
  }).filter(Boolean);
  return lines;
}

export function cleanTitleForExport(title = '', chapterNum = 1) {
  const stripped = String(title || '')
    .trim()
    .replace(/^第\s*[0-9零〇一二两三四五六七八九十百千]+\s*[章回节]\s*[：:·・—\-.\s]*/, '')
    .trim();
  return stripped ? `第${chapterNum}章 ${stripped}` : `第${chapterNum}章`;
}

export function collectExportChapters(book, {
  scope = 'book',
  volumeId = '',
  chapterId = '',
  skipEmpty = true,
  normalizePunctuation = true
} = {}) {
  if (!book) return { chapters: [], skippedEmptyCount: 0, totalWords: 0 };
  const volMap = new Map((book.volumes || []).map((v, i) => [v.id, { ...v, index: i + 1 }]));
  const allChapters = (book.chapters || []).map((ch, idx) => {
    const rawText = stripHtmlToText(ch.html || '');
    const paragraphs = cleanProseParagraphs(rawText, { normalizePunctuation });
    const charCount = paragraphs.reduce((sum, p) => sum + p.replace(/\s/g, '').length, 0);
    const vol = volMap.get(ch.volume) || { id: ch.volume || 'v1', title: '第一卷', index: 1 };
    return {
      id: ch.id,
      number: idx + 1,
      rawTitle: ch.title || `第${idx + 1}章`,
      exportTitle: cleanTitleForExport(ch.title, idx + 1),
      volumeId: vol.id,
      volumeIndex: vol.index,
      volumeTitle: vol.title || `第${vol.index}卷`,
      rawText,
      paragraphs,
      charCount
    };
  });

  let scoped = allChapters;
  if (scope === 'chapter' && chapterId) {
    scoped = allChapters.filter((c) => c.id === chapterId);
  } else if (scope === 'volume' && volumeId) {
    scoped = allChapters.filter((c) => c.volumeId === volumeId);
  }

  let skippedEmptyCount = 0;
  const chapters = [];
  for (const ch of scoped) {
    if (skipEmpty && ch.charCount === 0 && scope !== 'chapter') {
      skippedEmptyCount += 1;
      continue;
    }
    chapters.push(ch);
  }
  const totalWords = chapters.reduce((sum, c) => sum + c.charCount, 0);
  return { chapters, skippedEmptyCount, totalWords };
}

export function parseCustomSensitiveWords(raw = '') {
  return [...new Set(
    String(raw || '')
      .split(/[\n,，、;；|｜]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 24)
  )].slice(0, 120);
}

export function scanExportCompliance(chapters = [], { platformId = 'fanqie', customSensitive = '' } = {}) {
  const plat = EXPORT_PLATFORMS[platformId] || EXPORT_PLATFORMS.fanqie;
  const customWords = parseCustomSensitiveWords(customSensitive);
  const groups = [
    ...(customWords.length ? [{ category: '本书自定义禁词', tone: 'blue', words: customWords }] : []),
    ...BUILTIN_SENSITIVE_GROUPS
  ];

  const sensitiveHits = [];
  const formatWarnings = [];
  const shortChapters = [];
  let emptyChapters = 0;

  for (const ch of chapters) {
    if (ch.charCount === 0) {
      emptyChapters += 1;
      continue;
    }
    if (ch.charCount < plat.minWords) {
      shortChapters.push({
        chapterId: ch.id,
        number: ch.number,
        title: ch.exportTitle,
        charCount: ch.charCount,
        minWords: plat.minWords
      });
    }
    // Check stray markdown/html residues in raw text
    if (/(?:^|\n)#{1,4}\s|\*\*[^*\n]{1,40}\*\*|```/.test(ch.rawText)) {
      formatWarnings.push({
        chapterId: ch.id,
        number: ch.number,
        title: ch.exportTitle,
        detail: '正文中发现疑似 Markdown 符号（# / ** / ```），导出时勾选「自动清理格式」可一并净化'
      });
    }
    // Sensitive word check
    const chMatches = [];
    for (const grp of groups) {
      for (const word of grp.words) {
        let pos = ch.rawText.indexOf(word);
        let hitTimes = 0;
        let sample = '';
        while (pos >= 0) {
          hitTimes += 1;
          if (!sample) {
            const s = Math.max(0, pos - 14);
            const ePos = Math.min(ch.rawText.length, pos + word.length + 14);
            sample = ch.rawText.slice(s, ePos).replace(/\s+/g, ' ');
          }
          pos = ch.rawText.indexOf(word, pos + word.length);
        }
        if (hitTimes > 0) {
          chMatches.push({ word, count: hitTimes, category: grp.category, tone: grp.tone, sample });
        }
      }
    }
    if (chMatches.length) {
      sensitiveHits.push({
        chapterId: ch.id,
        number: ch.number,
        title: ch.exportTitle,
        matches: chMatches
      });
    }
  }

  const totalSensitiveCount = sensitiveHits.reduce((sum, item) => sum + item.matches.reduce((s, m) => s + m.count, 0), 0);
  const totalWords = chapters.reduce((s, c) => s + c.charCount, 0);
  const avgWords = chapters.length ? Math.round(totalWords / chapters.length) : 0;
  const status = totalSensitiveCount > 0 ? 'warn' : (shortChapters.length > 0 || formatWarnings.length > 0) ? 'notice' : 'clean';

  return {
    status,
    chapterCount: chapters.length,
    totalWords,
    avgWords,
    emptyChapters,
    totalSensitiveCount,
    sensitiveHits,
    shortChapters,
    formatWarnings
  };
}

export function buildExportTxt(book, chapters, {
  platformId = 'fanqie',
  includeVolumeHeaders = true,
  includeBookHeader = true,
  withBom = true
} = {}) {
  const plat = EXPORT_PLATFORMS[platformId] || EXPORT_PLATFORMS.fanqie;
  const paraSep = plat.blankLineBetweenParas ? '\n\n' : '\n';
  const blocks = [];

  if (includeBookHeader && chapters.length > 1) {
    const meta = [
      `《${book?.title || '未命名作品'}》`,
      book?.settings?.genre ? `题材：${book.settings.genre}` : '',
      `导出规范：${plat.label} · 共 ${chapters.length} 章 · 总字数 ${chapters.reduce((s, c) => s + c.charCount, 0)} 字`
    ].filter(Boolean).join('\n');
    blocks.push(meta);
  }

  let lastVolId = '';
  for (const ch of chapters) {
    if (includeVolumeHeaders && chapters.length > 1 && ch.volumeId !== lastVolId) {
      lastVolId = ch.volumeId;
      blocks.push(`=== 第${ch.volumeIndex}卷 ${ch.volumeTitle} ===`);
    }
    const body = ch.paragraphs.map((p) => `${plat.indent}${p}`).join(paraSep);
    blocks.push(`${ch.exportTitle}\n\n${body}`);
  }

  const content = blocks.join('\n\n\n') + '\n';
  return withBom ? `\uFEFF${content}` : content;
}

// ── 零依赖标准 ZIP 打包器（CRC32 + Store Method 0，100% 兼容 DOCX & EPUB 3.0） ──
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const utf8Encoder = new TextEncoder();

export function buildZipBytes(entries = []) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8Encoder.encode(String(entry.name || ''));
    const dataBytes = entry.data instanceof Uint8Array ? entry.data : utf8Encoder.encode(String(entry.data || ''));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true);         // version needed
    lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lv.setUint16(8, 0, true);          // method 0 = Store
    lv.setUint16(10, 0, true);         // mod time
    lv.setUint16(12, 0x5421, true);    // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // Central directory header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);
    centralParts.push(cdh);

    offset += lfh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

// ── 标准 Word (.docx) 零依赖生成器 ──────────────────────────────────────────────
export function buildExportDocxBytes(book, chapters, { platformId = 'clean', includeVolumeHeaders = true } = {}) {
  const plat = EXPORT_PLATFORMS[platformId] || EXPORT_PLATFORMS.clean;
  const bookTitle = book?.title || '未命名作品';
  const totalWords = chapters.reduce((s, c) => s + c.charCount, 0);

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const afterSpacing = plat.blankLineBetweenParas ? '200' : '80';
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="Georgia" w:eastAsia="SimSun" w:hAnsi="Georgia"/>
      <w:sz w:val="24"/><w:szCs w:val="24"/>
    </w:rPr></w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="${afterSpacing}" w:line="360" w:lineRule="auto"/><w:ind w:firstLineChars="200" w:firstLine="480"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:jc w:val="center"/><w:spacing w:before="360" w:after="240"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="0"/></w:pPr>
    <w:rPr><w:rFonts w:eastAsia="SimHei"/><w:b/><w:sz w:val="36"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:pPr><w:spacing w:before="300" w:after="180"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="1"/></w:pPr>
    <w:rPr><w:rFonts w:eastAsia="SimHei"/><w:b/><w:sz w:val="30"/></w:rPr>
  </w:style>
</w:styles>`;

  const pXml = (text, styleId = '', pageBreakBefore = false) => {
    const pPrParts = [];
    if (styleId) pPrParts.push(`<w:pStyle w:val="${styleId}"/>`);
    if (pageBreakBefore) pPrParts.push('<w:pageBreakBefore/>');
    const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';
    return `<w:p>${pPr}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  };

  const bodyParts = [];
  if (chapters.length > 1) {
    bodyParts.push(pXml(`《${bookTitle}》`, 'Heading1', false));
    bodyParts.push(`<w:p><w:pPr><w:jc w:val="center"/><w:ind w:firstLine="0"/></w:pPr><w:r><w:t>${escapeXml(`${book?.settings?.genre || '原创长篇'} · ${plat.label}规范 · 共 ${chapters.length} 章 · ${totalWords} 字`)}</w:t></w:r></w:p>`);
  }

  let lastVolId = '';
  chapters.forEach((ch, i) => {
    const volChanged = includeVolumeHeaders && chapters.length > 1 && ch.volumeId !== lastVolId;
    if (volChanged) {
      lastVolId = ch.volumeId;
      bodyParts.push(pXml(`第${ch.volumeIndex}卷 · ${ch.volumeTitle}`, 'Heading1', true));
    }
    bodyParts.push(pXml(ch.exportTitle, 'Heading2', !volChanged && i > 0));
    for (const para of ch.paragraphs) {
      bodyParts.push(pXml(para));
    }
  });

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`;

  return buildZipBytes([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rels },
    { name: 'word/_rels/document.xml.rels', data: docRels },
    { name: 'word/styles.xml', data: stylesXml },
    { name: 'word/document.xml', data: documentXml }
  ]);
}

// ── 标准 EPUB 3.0 (.epub) 零依赖生成器 ──────────────────────────────────────────
export function buildExportEpubBytes(book, chapters, { platformId = 'clean', includeVolumeHeaders = true } = {}) {
  const plat = EXPORT_PLATFORMS[platformId] || EXPORT_PLATFORMS.clean;
  const bookTitle = book?.title || '未命名作品';
  const bookId = `urn:uuid:${book?.id || crypto.randomUUID()}`;
  const genre = book?.settings?.genre || '原创长篇';
  const totalWords = chapters.reduce((s, c) => s + c.charCount, 0);
  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

  const epubCss = `body { font-family: "Songti SC", "SimSun", "Noto Serif CJK SC", serif; line-height: 1.85; color: #1b2420; margin: 1.2em; }
h1, h2 { font-family: "PingFang SC", "Microsoft YaHei", sans-serif; color: #13352f; line-height: 1.35; }
h1.book-title { text-align: center; margin-top: 28%; font-size: 1.9em; letter-spacing: .08em; }
p.book-meta { text-align: center; text-indent: 0; color: #5b6b66; font-size: 0.92em; margin-top: 0.8em; }
p.vol-tag { text-indent: 0; color: #2b7a68; font-size: 0.88em; letter-spacing: .08em; margin-bottom: 0.2em; }
h2.ch-title { font-size: 1.32em; margin: 0.3em 0 1.2em; padding-bottom: 0.45em; border-bottom: 1px solid #d7e3df; }
p { text-indent: 2em; margin: 0 0 ${plat.blankLineBetweenParas ? '0.95em' : '0.45em'}; text-align: justify; }
nav ol { list-style: none; padding-left: 0; line-height: 2; }
nav a { color: #13352f; text-decoration: none; }`;

  const titleXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN">
<head><meta charset="utf-8"/><title>${escapeXml(bookTitle)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <h1 class="book-title">${escapeXml(bookTitle)}</h1>
  <p class="book-meta">${escapeXml(genre)} · 共 ${chapters.length} 章 · ${totalWords} 字</p>
  <p class="book-meta">由「山海诡卷」创作工作台导出</p>
</body>
</html>`;

  const chapterFiles = chapters.map((ch, idx) => {
    const fileName = `ch${String(idx + 1).padStart(4, '0')}.xhtml`;
    const bodyHtml = ch.paragraphs.map((p) => `  <p>${escapeXml(p)}</p>`).join('\n');
    const volLine = includeVolumeHeaders ? `  <p class="vol-tag">第${ch.volumeIndex}卷 · ${escapeXml(ch.volumeTitle)}</p>\n` : '';
    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN">
<head><meta charset="utf-8"/><title>${escapeXml(ch.exportTitle)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
${volLine}  <h2 class="ch-title">${escapeXml(ch.exportTitle)}</h2>
${bodyHtml}
</body>
</html>`;
    return { id: `ch${idx + 1}`, fileName, title: ch.exportTitle, xhtml };
  });

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN">
<head><meta charset="utf-8"/><title>目录</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h2>目录</h2>
    <ol>
      <li><a href="title.xhtml">扉页 · ${escapeXml(bookTitle)}</a></li>
      ${chapterFiles.map((f) => `<li><a href="${f.fileName}">${escapeXml(f.title)}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`;

  const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head><meta name="dtb:uid" content="${escapeXml(bookId)}"/></head>
  <docTitle><text>${escapeXml(bookTitle)}</text></docTitle>
  <navMap>
    <navPoint id="np-title" playOrder="1"><navLabel><text>扉页</text></navLabel><content src="title.xhtml"/></navPoint>
    ${chapterFiles.map((f, i) => `<navPoint id="np-${i + 2}" playOrder="${i + 2}"><navLabel><text>${escapeXml(f.title)}</text></navLabel><content src="${f.fileName}"/></navPoint>`).join('\n    ')}
  </navMap>
</ncx>`;

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(bookId)}</dc:identifier>
    <dc:title>${escapeXml(bookTitle)}</dc:title>
    <dc:language>zh-CN</dc:language>
    <dc:creator>山海诡卷作者</dc:creator>
    <dc:subject>${escapeXml(genre)}</dc:subject>
    <meta property="dcterms:modified">${modifiedIso}</meta>
  </metadata>
  <manifest>
    <item id="css" href="styles.css" media-type="text/css"/>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>
    ${chapterFiles.map((f) => `<item id="${f.id}" href="${f.fileName}" media-type="application/xhtml+xml"/>`).join('\n    ')}
  </manifest>
  <spine toc="ncx">
    <itemref idref="title"/>
    ${chapterFiles.map((f) => `<itemref idref="${f.id}"/>`).join('\n    ')}
  </spine>
</package>`;

  // Per EPUB spec: mimetype MUST be the first entry and MUST be stored uncompressed (method 0)
  return buildZipBytes([
    { name: 'mimetype', data: 'application/epub+zip' },
    { name: 'META-INF/container.xml', data: containerXml },
    { name: 'OEBPS/content.opf', data: contentOpf },
    { name: 'OEBPS/styles.css', data: epubCss },
    { name: 'OEBPS/nav.xhtml', data: navXhtml },
    { name: 'OEBPS/toc.ncx', data: tocNcx },
    { name: 'OEBPS/title.xhtml', data: titleXhtml },
    ...chapterFiles.map((f) => ({ name: `OEBPS/${f.fileName}`, data: f.xhtml }))
  ]);
}
