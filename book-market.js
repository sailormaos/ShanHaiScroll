import { sanitizeOutlineText } from './world-guide.js';

export const MAX_FUSION_BOOKS = 3;

export const marketPlatformGroups = [
  { id: 'fanqie', label: '番茄小说', badge: '爆款风向' },
  { id: 'qidian', label: '起点中文网', badge: '男频标杆' },
  { id: 'jjwxc', label: '晋江文学城', badge: '女频言情' },
  { id: 'zongheng', label: '纵横中文网', badge: '仙侠玄幻' },
  { id: '17k', label: '17K小说网', badge: '全站畅销' }
];

export const marketSources = [
  { id: 'fanqie_hot', group: 'fanqie', label: '主编精选', fullLabel: '番茄 · 主编精选与周推', platform: '番茄小说', channel: '番茄官方首页精选', live: true, url: 'https://fanqienovel.com/' },
  { id: 'fanqie_male', group: 'fanqie', label: '男频热推', fullLabel: '番茄 · 男频热推榜', platform: '番茄小说', channel: '男频爽文', live: true, url: 'https://fanqienovel.com/' },
  { id: 'fanqie_female', group: 'fanqie', label: '女频热推', fullLabel: '番茄 · 女频热推榜', platform: '番茄小说', channel: '女频言情', live: true, url: 'https://fanqienovel.com/' },
  { id: 'fanqie_new', group: 'fanqie', label: '最新热更', fullLabel: '番茄 · 最新热更新秀', platform: '番茄小说', channel: '实时更新风向', live: true, url: 'https://fanqienovel.com/' },
  { id: 'qidian_yuepiao', group: 'qidian', label: '月票榜', fullLabel: '起点 · 月票榜', platform: '起点中文网', channel: '男频月票总榜', live: true, url: 'https://m.qidian.com/rank/yuepiao' },
  { id: 'qidian_hotsales', group: 'qidian', label: '24h热销', fullLabel: '起点 · 24小时热销榜', platform: '起点中文网', channel: '付费热销风向', live: true, url: 'https://m.qidian.com/rank/hotsales' },
  { id: 'qidian_newbook', group: 'qidian', label: '新书榜', fullLabel: '起点 · 签约新书榜', platform: '起点中文网', channel: '潜力新书', live: true, url: 'https://m.qidian.com/rank/newbook' },
  { id: 'qidian_newauthor', group: 'qidian', label: '新作者新秀', fullLabel: '起点 · 新作者新秀榜', platform: '起点中文网', channel: '新起之秀黑马', live: true, url: 'https://m.qidian.com/rank/newauthor' },
  { id: 'qidian_readindex', group: 'qidian', label: '阅读指数', fullLabel: '起点 · 阅读指数榜', platform: '起点中文网', channel: '追读活跃榜', live: true, url: 'https://m.qidian.com/rank/readindex' },
  { id: 'jjwxc_month', group: 'jjwxc', label: '月度热榜', fullLabel: '晋江 · 月度热榜', platform: '晋江文学城', channel: '言情 / 纯爱 / 幻想', live: true, url: 'https://www.jjwxc.net/topten.php?orderstr=5&t=0' },
  { id: 'jjwxc_quarter', group: 'jjwxc', label: '季度强榜', fullLabel: '晋江 · 季度强榜', platform: '晋江文学城', channel: '季度黑马', live: true, url: 'https://www.jjwxc.net/topten.php?orderstr=6&t=0' },
  { id: 'jjwxc_total', group: 'jjwxc', label: '半年总分', fullLabel: '晋江 · 半年总分榜', platform: '晋江文学城', channel: '全站精品标杆', live: true, url: 'https://www.jjwxc.net/topten.php?orderstr=7&t=0' },
  { id: 'jjwxc_finish', group: 'jjwxc', label: '完结金榜', fullLabel: '晋江 · 完结金榜', platform: '晋江文学城', channel: '高口碑完结', live: true, url: 'https://www.jjwxc.net/topten.php?orderstr=16&t=0' },
  { id: 'zongheng_hot', group: 'zongheng', label: '人气佳作', fullLabel: '纵横 · 人气佳作榜', platform: '纵横中文网', channel: '纵横精选', live: true, url: 'https://www.zongheng.com/rank/details.html?rt=1&d=1' },
  { id: 'zongheng_xianxia', group: 'zongheng', label: '仙侠武侠', fullLabel: '纵横 · 仙侠武侠精选', platform: '纵横中文网', channel: '仙侠 / 江湖', live: true, url: 'https://www.zongheng.com/' },
  { id: 'zongheng_xuanyi', group: 'zongheng', label: '诡异悬疑', fullLabel: '纵横 · 诡异悬疑精选', platform: '纵横中文网', channel: '志怪 / 悬疑 / 奇幻', live: true, url: 'https://www.zongheng.com/' },
  { id: '17k_male', group: '17k', label: '男频热榜', fullLabel: '17K · 男频畅销热榜', platform: '17K小说网', channel: '玄幻 / 都市 / 历史', live: true, url: 'https://www.17k.com/top/refactor/top100/06_vipclick/06_vipclick_cnl_man_top_100_pc.html' },
  { id: '17k_female', group: '17k', label: '女频热榜', fullLabel: '17K · 女频畅销热榜', platform: '17K小说网', channel: '古言 / 现言 / 幻想', live: true, url: 'https://www.17k.com/top/refactor/top100/06_vipclick/06_vipclick_cnl_mm_top_100_pc.html' },
  { id: '17k_all', group: '17k', label: '全站人气', fullLabel: '17K · 全站人气榜', platform: '17K小说网', channel: '全站点击前百', live: true, url: 'https://www.17k.com/top/refactor/top100/06_vipclick/06_click_freeBook_top_100_pc.html' }
];

export const searchPlatformOptions = [
  { id: 'all', label: '全平台联搜' },
  { id: 'qidian', label: '起点中文网' },
  { id: 'jjwxc', label: '晋江文学城' },
  { id: 'zongheng', label: '纵横中文网' }
];

export const externalChartLinks = [
  { platform: '番茄小说', label: '番茄巅峰/新书榜', url: 'https://fanqienovel.com/rank/1_2_258' },
  { platform: '起点中文网', label: '起点电脑端月票榜', url: 'https://www.qidian.com/rank/yuepiao/' },
  { platform: '纵横中文网', label: '纵横月票榜', url: 'https://www.zongheng.com/rank/details.html?rt=1&d=1' }
];

export const fusionAngleOptions = [
  '人设反差与情感拉扯',
  '世界观与势力博弈',
  '黄金三章开篇钩子',
  '升级爽点与打脸节奏',
  '悬疑伏笔与反转结构',
  '文笔质感与氛围营造'
];

export function ensureMarketState(globalState) {
  if (!globalState || typeof globalState !== 'object') {
    return { savedBooks: [], selectedFusionIds: [], fusionAngles: {}, trendReport: null };
  }
  if (!globalState.market || typeof globalState.market !== 'object') {
    globalState.market = { savedBooks: [], selectedFusionIds: [], fusionAngles: {}, trendReport: null };
  }
  const m = globalState.market;
  if (!Array.isArray(m.savedBooks)) m.savedBooks = [];
  if (!Array.isArray(m.selectedFusionIds)) m.selectedFusionIds = [];
  if (m.selectedFusionIds.length > MAX_FUSION_BOOKS) {
    m.selectedFusionIds = m.selectedFusionIds.slice(0, MAX_FUSION_BOOKS);
  }
  if (!m.fusionAngles || typeof m.fusionAngles !== 'object') m.fusionAngles = {};
  return m;
}

export function normalizeReferenceBook(raw = {}) {
  return {
    id: String(raw.id || crypto.randomUUID()),
    platform: String(raw.platform || '自定义导入').trim().slice(0, 32),
    platformId: String(raw.platformId || '').trim().slice(0, 64),
    title: String(raw.title || '未命名参考书').trim().slice(0, 80),
    author: String(raw.author || '').trim().slice(0, 48),
    genre: String(raw.genre || '').trim().slice(0, 60),
    channel: String(raw.channel || '').trim().slice(0, 40),
    status: String(raw.status || '').trim().slice(0, 24),
    words: Number(raw.words) || 0,
    score: String(raw.score || '').trim().slice(0, 32),
    publishedAt: String(raw.publishedAt || '').trim().slice(0, 32),
    synopsis: String(raw.synopsis || '').trim().slice(0, 1200),
    url: String(raw.url || '').trim().slice(0, 320),
    coverUrl: String(raw.coverUrl || '').trim().slice(0, 360),
    isRisingStar: Boolean(raw.isRisingStar),
    chapters: Array.isArray(raw.chapters)
      ? raw.chapters.slice(0, 10).map((ch, i) => ({
          number: Number(ch?.number) || (i + 1),
          title: String(ch?.title || `第${i + 1}章`).trim().slice(0, 80),
          text: String(ch?.text || '').trim().slice(0, 12000)
        })).filter((ch) => ch.text.length >= 20)
      : [],
    styleDna: raw.styleDna && typeof raw.styleDna === 'object' ? raw.styleDna : null,
    addedAt: Number(raw.addedAt) || Date.now()
  };
}

export function supportsAutoFreeFetch(url = '') {
  return /jjwxc\.net\/onebook\.php|17k\.com\/(?:book|list)\/|qidian\.com\/book\/|zongheng\.com\/book\//i.test(String(url || ''));
}

export function splitReferenceChapters(rawText, maxChapters = 10) {
  const src = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!src) return [];
  const headingRx = /^(?:正文\s*)?(?:第\s*[0-9零〇一二两三四五六七八九十百千]+\s*[章回节卷](?:[\s：:·・—\-].{0,42})?|\d{1,3}[\.、．]\s*\S.{0,40})$/gm;
  const matches = [...src.matchAll(headingRx)];
  if (matches.length >= 2) {
    const chapters = [];
    for (let i = 0; i < matches.length && chapters.length < maxChapters; i++) {
      const start = matches[i].index;
      const end = i + 1 < matches.length ? matches[i + 1].index : src.length;
      const title = matches[i][0].trim().slice(0, 80);
      const body = src.slice(start + matches[i][0].length, end).trim();
      if (body.length < 40) continue;
      chapters.push({ number: chapters.length + 1, title, text: body.slice(0, 12000) });
    }
    if (chapters.length) return chapters;
  }
  const paras = src.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let buf = '';
  for (const p of paras) {
    if (buf.length + p.length > 3400 && buf.length >= 1000 && chunks.length < maxChapters - 1) {
      chunks.push({ number: chunks.length + 1, title: `样章片段 ${chunks.length + 1}`, text: buf.trim() });
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
  }
  if (buf.trim().length >= 40 && chunks.length < maxChapters) {
    chunks.push({ number: chunks.length + 1, title: chunks.length === 0 ? '试读样章' : `样章片段 ${chunks.length + 1}`, text: buf.trim().slice(0, 12000) });
  }
  return chunks;
}

export function parsePastedRankListLocally(rawText, platform = '外部榜单') {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const items = [];
  const seen = new Set();
  for (let i = 0; i < lines.length && items.length < 40; i++) {
    const line = lines[i];
    const quoted = line.match(/[《「]([^》」]{2,36})[》」]/);
    if (quoted) {
      const title = quoted[1].trim();
      if (seen.has(title)) continue;
      seen.add(title);
      const rest = line.replace(quoted[0], '').replace(/^\d+[\.、．\s]*/, '').trim();
      const authorM = rest.match(/(?:作者[：:\s]*|by\s+)([^\s|·・/，,]{1,20})/i);
      const genreM = rest.match(/[\[\【]([^\]\】]{2,16})[\]\】]/);
      const nextLine = lines[i + 1] && !/[《「]/.test(lines[i + 1]) && lines[i + 1].length >= 16 ? lines[i + 1] : '';
      items.push(normalizeReferenceBook({
        platform,
        title,
        author: authorM?.[1] || '',
        genre: genreM?.[1] || '',
        synopsis: (nextLine || rest).slice(0, 400),
        isRisingStar: /新书|新秀|黑马|潜力|刚上架/.test(`${line} ${nextLine}`)
      }));
      continue;
    }
    const parts = line.replace(/^\d+[\.、．\s]+/, '').split(/[\t|｜]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2 && parts[0].length >= 2 && parts[0].length <= 30) {
      const title = parts[0];
      if (seen.has(title)) continue;
      seen.add(title);
      items.push(normalizeReferenceBook({
        platform,
        title,
        author: parts[1] || '',
        genre: parts[2] || '',
        synopsis: parts.slice(3).join(' · ').slice(0, 400),
        isRisingStar: /新书|新秀|黑马/.test(line)
      }));
    }
  }
  return items;
}

export function marketTrendAnalysisPrompt() {
  return [
    '你是中文长篇网文行业资深主编兼数据趋势分析师（服务于「山海诡卷」写作工作台）。',
    '请根据当前真实榜单数据（rankBooks）与其中标出的「新起之秀（isRisingStar=true）」，为作者撰写一份**一针见血、可直接指导开书与调整剧情的纯中文 Markdown 赛道风向简报**（900–1,500 汉字）。',
    '严禁输出 JSON，严禁输出代码块，严禁任何 LaTeX 符号（箭头一律用 →），严禁英文术语！',
    '必须包含以下 4 个清晰板块：',
    '## 一、【当下最热赛道与黄金标签组合】',
    '点名榜单里真实作品，提炼 3–5 个正在起量的题材拼接公式（例如：什么人设 + 什么核心矛盾 + 什么情绪爽点）。',
    '## 二、【新起之秀与黑马共性拆解】',
    '重点分析榜中低字数/近期冲榜的新秀作品，拆解它们在「书名吸睛法」「开篇前十章钩子」「主角反差与金手指」上的共性打法。',
    '## 三、【红海预警 vs 蓝海微创新机会】',
    '指出哪些老套路已经内卷饱和，哪些跨题材微创新组合仍有明显突围空间。',
    '## 四、【给当前作者的 3 条可落地建议】',
    '结合 authorCurrentBook（作者正在写的作品）给出 3 条既顺应大势又绝不撞梗的实操建议（可直接存进灵感墙或用于开新书）。'
  ].join('\n');
}

export function marketTrendAnalysisContext(books = [], { sourceLabel = '', currentBook = null } = {}) {
  const rising = books.filter((b) => b.isRisingStar).slice(0, 12);
  const top = books.slice(0, 28);
  const compact = (b) => ({
    rank: b.rank || 0,
    title: b.title,
    author: b.author || '',
    genre: b.genre || '',
    status: b.status || '',
    words: b.words || 0,
    publishedAt: b.publishedAt || '',
    isRisingStar: Boolean(b.isRisingStar),
    synopsis: String(b.synopsis || '').slice(0, 150)
  });
  return JSON.stringify({
    board: sourceLabel,
    totalAnalyzed: top.length,
    risingStarCount: rising.length,
    authorCurrentBook: currentBook ? {
      title: currentBook.title,
      genre: currentBook.settings?.genre || '',
      style: currentBook.settings?.style || ''
    } : null,
    rankBooks: top.map(compact),
    risingStars: rising.map(compact)
  });
}

export function dissectStyleDnaPrompt() {
  return [
    '你是中文网文顶级拆书大师与结构基因提取专家（服务于「山海诡卷」）。',
    '作者导入了一部参考小说的前若干章（最多前 10 章），希望**同时提炼它的「文笔神韵 DNA」与「前十章深层结构基因（人设张力、世界观钩子、冲突脉络）」**，用于原创仿写与多书深融（绝不抄袭原句或照搬原剧情）。',
    '必须只输出 1 个合法纯 JSON 对象（严禁任何 Markdown 代码块或 JSON 外的解释文字），结构如下：',
    '{',
    '  "styleName": "仿写文风名（如：冷冽古言拉扯流）",',
    '  "summary": "60-110字：精准画像这部书最抓人的文风气质、情绪爽点与阅读体感",',
    '  "sentenceRhythm": "50-100字：句式长短配比、段落呼吸、景物与动作切换节奏",',
    '  "dialogueStyle": "50-100字：对白占比、人物说话锋芒、潜台词与留白技巧",',
    '  "sensoryHabits": "50-100字：高频感官意象、情绪渲染方式与绝对回避的俗套词",',
    '  "characterDynamics": "90-180字：拆解前十章主角与核心对手/搭档的人设反差、利益博弈、情感拉扯与立住人设的标志性事件（抽象成可复用模型，不照抄人名）",',
    '  "worldHooks": "90-180字：拆解前十章抛出的世界观规则、金手指/核心异能机制、势力压迫感与信息差悬念",',
    '  "plotSkeleton": "120-240字：按章节推进顺序概括前十章的起承转合骨架（开局危机→破局反杀→新舞台展开→卷内大悬念），写明爽点与反转的节拍分布",',
    '  "goldenOpeningFormula": "120-240字：总结这部书黄金三章至前十章的开篇切入点、冲突升级节奏与章尾断章钩子规律",',
    '  "writingNote": "260-460字：直接可放进写作助手的【可执行仿写规则】，逐条写明行文时必须模仿的笔法、节奏、对话张力与禁区",',
    '  "sampleExcerpt": "160-260字：用上面提炼出的文风 DNA 原创撰写一段全新的示范场景（绝不可出现参考书的原人名、原地名或原句！）"',
    '}',
    '硬要求：100% 简体中文，绝不抄袭参考书任何原句，全部提炼为可复用的结构方法论与原创示范段。'
  ].join('\n');
}

export function dissectStyleDnaContext(refBook) {
  const chs = Array.isArray(refBook?.chapters) ? refBook.chapters.slice(0, 10) : [];
  // Budget ~12,500 chars across up to 10 chapters — comfortably fits 32K local VRAM with fast response!
  const perChCap = chs.length >= 7 ? 1200 : chs.length >= 4 ? 1900 : 3400;
  return JSON.stringify({
    referenceBook: {
      title: refBook?.title || '',
      author: refBook?.author || '',
      platform: refBook?.platform || '',
      genre: refBook?.genre || '',
      synopsis: String(refBook?.synopsis || '').slice(0, 420)
    },
    chapterCount: chs.length,
    chapterDirectory: chs.map((ch) => ch.title),
    sampleChapters: chs.map((ch) => ({
      number: ch.number,
      title: ch.title,
      excerpt: ch.text.length > perChCap
        ? `${ch.text.slice(0, Math.round(perChCap * 0.65))}\n……\n${ch.text.slice(-Math.round(perChCap * 0.35))}`
        : ch.text
    }))
  });
}

export function fuseBooksArchitecturePrompt() {
  return [
    '你是「山海诡卷」首席总编剧兼全维度世界架构师。作者精选了 2–3 本参考小说，系统已先逐本深度拆解了它们的前 10 章《拆书基因档案》（包含人设张力、世界观规则、前十章剧情骨架、黄金开篇公式与文风 DNA），并附上了各书前 10 章目录与黄金三章采样。',
    '请你按作者为每本书指定的吸取维度（chosenAngles），**彻底脱胎换骨、产生真正的化学反应，融合成一部 100% 原创不撞梗、且全面贯通创作台 16 栏世界设定与双地图的完整新书架构**！',
    '【原创铁律】：严禁照搬任何参考书的原人名、原地名、原势力名或原桥段！必须吸收各书前 10 章里真正的「底层冲突引擎、人物关系拉扯、世界观规则感、黄金三章推进节奏」，重铸出全新故事灵魂！',
    '必须只输出 1 个合法纯 JSON 对象（严禁任何 Markdown 代码块或 JSON 外文字；字符串内换行转义为 \\n；正文引号一律用中文「」或“”），格式如下：',
    '{',
    '  "title": "全新的原创爆款书名（4–10字，自带记忆点）",',
    '  "genre": "精准题材标签（如：古言权谋·奇诡海商）",',
    '  "style": "60–110字：融合后的文风与叙事基调",',
    '  "fusionPitch": "100–200字：具体说明本次从每本参考书的前十章基因里分别提取了什么，又做出了怎样的原创化学反应",',
    '  "worldSettings": {',
    '    "worldview": "140–260字：时代背景、社会秩序、核心地理风貌与底层生存法则",',
    '    "core": "100–200字：全书核心主题、终极矛盾、主角赌注与结局方向",',
    '    "currency": "40–100字：货币体系与资源流通规则（无特殊货币写通用货币即可）",',
    '    "power": "60–150字：力量/能力体系与代价约束（纯写实无超自然时写明实力衡量标准或留空）",',
    '    "techniques": "60–140字：功法/秘术/核心技艺门类与使用限制（无则留空）",',
    '    "special": "80–160字：金手指/核心异能/禁忌法则等独特设定",',
    '    "plot": "100–180字：全书情节脉络与爽点升级结构"',
    '  },',
    '  "realms": ["按成长顺序排列的境界名；纯写实无修炼体系时返回空数组 []"],',
    '  "places": [{"name":"全新地名","kind":"地区|城镇|地标","parent":"上级地区名（可留空）","note":"40–80字地理风貌与剧情作用"}],',
    '  "factions": [{"name":"全新势力名","kind":"宗门|王朝|盟会|学宫|其他","region":"对应 places 中的地名","note":"40–80字立场、掌控资源与诉求"}],',
    '  "characters": [{"name":"全新中文人名","role":"主角/女主/反派/关键配角","gender":"男|女","faction":"对应 factions 中的势力名","level":"当前境界或身份层级","personality":"性格特质与说话方式","taboo":"防备底线与秘密","note":"核心动机与命运弧光"}],',
    '  "relations": [{"from":"角色A姓名","to":"角色B姓名","type":"恋爱|婚约|暧昧拉扯|强取豪夺|亲属|师徒|同盟|挚友|主仆|君臣|仇敌|宿敌|利用与被利用|旧识等","note":"一句话说明亲疏与冲突张力"}],',
    '  "items": [{"name":"关键器物/信物/道具名","kind":"法宝|兵器|奇物|道具|其他","holder":"持有人姓名","chapter":"第1章","note":"来历、用途与代价"}],',
    '  "masterOutline": "1,600–2,600字纯中文结构化《全书总纲》Markdown，必须包含：## 一、【全局逻辑控制台】、## 二、【核心机制、能力与关系温度天花板】、## 三、【分卷区间与状态跃迁锁】、## 四、【核心角色门禁与伏笔泄密红线】、## 五、【防跑偏硬红线】；严禁出现英文术语或 LaTeX 符号！",',
    '  "volumes": [{"title":"四至八字卷名（不带第X卷）","outline":"260–460字本卷核心舞台、核心矛盾、入卷→出卷跃迁与主要阶段规划"}],',
    '  "openingChapters": [{"title":"四字·四字章名","outline":"420–680字黄金开篇细纲（含【类型】、起笔锚点、[起][承][转][合]与章尾钩子）"}],',
    '  "subplots": [{"name":"支线名称","note":"60–110字支线人物、推进节点与对主线的反哺"}],',
    '  "foreshadows": [{"title":"伏笔标题","plant":"第1章","payoff":"第3章或后续卷","note":"埋设方式与回收爆发点"}],',
    '  "events": [{"title":"关键事件标题","date":"故事内时间点","place":"对应 places 中的地名","chapter":"第1章","note":"经过与影响"}],',
    '  "plotLinks": [{"from":"角色/事件/章节名","to":"目标节点名","note":"因果推进关系"}]',
    '}',
    '硬要求：places 3–5 处，factions 2–4 个，characters 4–6 位，relations 4–6 条，items 2–4 件，volumes 4–6 卷，openingChapters 恰好 3 章（黄金三章），subplots 2–3 条，foreshadows 3–5 条，events 3–4 项，plotLinks 3–4 条！100% 纯中文，严禁英文术语或 LaTeX 符号！'
  ].join('\n');
}

export function fuseBooksArchitectureContext(selectedBooks = [], { fusionAngles = {}, userIdea = '' } = {}) {
  const books = selectedBooks.slice(0, MAX_FUSION_BOOKS);
  // Dynamically size chapter excerpts so 2-3 books ALWAYS stay safely inside ~15,500 chars (~12K tokens < 32K VRAM!)
  const perBookOpeningCap = books.length <= 2 ? 3000 : 2100;
  const perChSlice = Math.round(perBookOpeningCap / 3);
  return JSON.stringify({
    authorOriginalIdea: String(userIdea || '').trim() || '请基于这几本参考书已拆解的前十章深层基因，各自取其精华融合成一部题材新颖、张力极强的 100% 原创长篇架构。',
    fusionSources: books.map((b) => {
      const chs = Array.isArray(b.chapters) ? b.chapters.slice(0, 10) : [];
      const dna = b.styleDna || null;
      return {
        title: b.title,
        platform: b.platform,
        genre: b.genre || '',
        synopsis: String(b.synopsis || '').slice(0, 360),
        chosenAngles: Array.isArray(fusionAngles[b.id]) && fusionAngles[b.id].length
          ? fusionAngles[b.id]
          : ['核心爽点与结构节奏'],
        deepDissectionGene: dna ? {
          styleSummary: dna.summary || '',
          characterDynamics: dna.characterDynamics || '',
          worldHooks: dna.worldHooks || '',
          plotSkeleton: dna.plotSkeleton || '',
          goldenOpeningFormula: dna.goldenOpeningFormula || '',
          sentenceRhythm: dna.sentenceRhythm || ''
        } : null,
        chapterDirectory: chs.map((ch) => ch.title),
        goldenOpeningSamples: chs.slice(0, 3).map((ch) => ({
          title: ch.title,
          excerpt: ch.text.length > perChSlice
            ? `${ch.text.slice(0, Math.round(perChSlice * 0.65))}……${ch.text.slice(-Math.round(perChSlice * 0.35))}`
            : ch.text
        }))
      };
    })
  });
}

// ── 全 16 栏世界补全引擎（供「一键补全缺失世界设定」与「三步金标融书」共用） ──

export function worldCompleteStep1Prompt() {
  return [
    '你是「山海诡卷」首席世界架构师与规则道具师，正在为一部长篇中文小说补齐【世界架构 + 规则器物】全部 9 栏设定（对标实体出版与顶级网文设定集深度）。',
    '你会收到本书现有的书名、题材、总纲、卷纲、已有角色与已存在的设定（existingWorld）。',
    '【硬要求】：',
    '1. 严格忠实于本书已有的世界观基调、主角与核心设定，绝不擅自把都市/古言魔改成无关仙侠套路！',
    '2. 凡是 missingSections 列出的缺失栏目，必须全部饱满补齐；已有栏目可做高质量补充但不重复照抄已有条目；',
    '3. 地理 places 要有层级感（地区 → 城镇 → 关键地标），共 5–8 处；势力 factions 3–5 个（region 必须引用 places 里的地名）；器物 items 3–5 件（holder 尽量引用已有角色名）；',
    '4. worldLore 数组要覆盖 worldview（2–3条）、core（2条）、currency（1条）、power（1–2条）、techniques（1–2条）、special（2条），每条 note 100–220 字，写具体规则、代价与矛盾，严禁空话！',
    '5. realms 数组：有超自然/修炼/异能层级时填 4–7 级成长阶梯；纯写实无超自然体系时返回空数组 []。',
    '必须只输出 1 个合法纯 JSON 对象（严禁 Markdown 代码块、英文术语或 LaTeX 符号）：',
    '{',
    '  "worldLore": [{"name":"条目名（4-14字）","section":"worldview|core|currency|power|techniques|special","category":"世界规则|历史|文化|秘境|地名","note":"100-220字具体设定与故事约束"}],',
    '  "realms": ["境界1", "境界2"],',
    '  "places": [{"name":"地名","kind":"地区|城镇|地标","parent":"上级地区名（可留空）","note":"50-110字风貌、氛围与剧情功用"}],',
    '  "factions": [{"name":"势力名","kind":"宗门|王朝|盟会|学宫|其他","region":"对应 places 中的地名","note":"60-120字掌控资源、立场底线与冲突点"}],',
    '  "items": [{"name":"器物/信物/道具名","kind":"法宝|兵器|奇物|道具|金手指|其他","holder":"持有人姓名（可留空）","chapter":"第1章","note":"60-120字外形、能力机制与使用代价"}]',
    '}'
  ].join('\n');
}

export function worldCompleteStep2Prompt() {
  return [
    '你是「山海诡卷」首席人物导演与剧情统筹师，正在为一部长篇中文小说补齐【人物深化 + 人物关系图 + 剧情四栏（支线/伏笔/时间线/情节脉络）】全部 6 栏设定！',
    '你会收到本书现有的总纲、卷纲、章节大纲、已有角色、以及刚刚补齐的地理、势力与器物。',
    '【硬要求】：',
    '1. 严禁篡改已有角色的姓名和核心定位！如果已有角色少于 6 人，请补充 2–4 位关键反派/盟友/暗线人物（放在 newCharacters）；同时对所有核心角色建立 6–10 条有张力、有利益/情感纠葛的 relations（两端姓名必须来自已有角色或 newCharacters！）；',
    '2. subplots（支线故事）：3–4 条，写明关键人物、推进节点与对主线的反哺作用；',
    '3. foreshadows（伏笔管理）：4–6 条，尽量关联到现有章号（如 第1章 / 第2章 / 第3章），写清埋设细节与后期爆发点；',
    '4. events（时间线）：4–6 项关键历史旧案与开篇大事件（place 必须引用 places 中的地名！）；',
    '5. plotLinks（情节脉络连线）：4–6 条因果推进连线（from / to 必须准确引用已有的事件名、伏笔名、角色名、器物名或章节标题）；',
    '6. plotOverview：150–260 字全书情节脉络与爽点升级结构总述。',
    '必须只输出 1 个合法纯 JSON 对象（严禁 Markdown 代码块、英文术语或 LaTeX 符号）：',
    '{',
    '  "newCharacters": [{"name":"姓名","role":"反派|盟友|关键配角","gender":"男|女","faction":"对应 factions 中的势力名","level":"层级或身份","personality":"性格特质与说话锋芒","taboo":"秘密、软肋与防备底线","note":"动机与命运弧光"}],',
    '  "relations": [{"from":"角色A姓名","to":"角色B姓名","type":"恋爱|婚约|暧昧拉扯|亲属|父子|父女|母女|师徒|同盟|挚友|上下级|仇敌|宿敌|利用与被利用|监视掌控|旧识等","note":"40-80字具体交代渊源、试探与冲突张力"}],',
    '  "subplots": [{"name":"支线名","note":"80-150字关键人物、推进节点与反哺主线方式"}],',
    '  "foreshadows": [{"title":"伏笔标题","plant":"第1章","payoff":"后续卷或第3章","note":"70-130字埋设载体、误导表象与回收反转"}],',
    '  "events": [{"title":"事件标题","date":"故事内时间点（如：三年前冬 / 开篇深夜）","place":"对应 places 地名","chapter":"第1章或留空","note":"60-120字经过与连锁后果"}],',
    '  "plotLinks": [{"from":"实体/事件/章节名","to":"目标节点名","note":"因果推动说明"}],',
    '  "plotOverview": "150-260字全书情节脉络与爽点结构总述"',
    '}'
  ].join('\n');
}

export function buildWorldCompleteContext(book, missingSections = []) {
  const masterOutline = (book.lore || []).find((l) => l.guideOutline || l.section === 'outline')?.note || '';
  const existingLore = (book.lore || [])
    .filter((l) => !l.guideOutline && l.section !== 'outline')
    .slice(0, 24)
    .map((l) => ({ name: l.name, section: l.section || '', note: String(l.note || '').slice(0, 140) }));
  return JSON.stringify({
    bookTitle: book.title,
    genre: book.settings?.genre || '',
    style: book.settings?.style || '',
    missingSections,
    masterOutline: masterOutline.slice(0, 2800),
    volumes: (book.volumes || []).slice(0, 10).map((v, i) => ({
      volume: `第${i + 1}卷 · ${v.title}`,
      outline: String(v.outline || '').slice(0, 320)
    })),
    chapters: (book.chapters || []).slice(0, 12).map((c, i) => ({
      chapter: `第${i + 1}章 · ${c.title}`,
      outline: String(c.outline || '').slice(0, 260)
    })),
    existingCharacters: (book.characters || []).slice(0, 14).map((c) => ({
      name: c.name, role: c.role, gender: c.gender, faction: c.faction, level: c.level,
      personality: c.personality, taboo: c.taboo, note: String(c.note || '').slice(0, 160)
    })),
    existingPlaces: (book.places || []).slice(0, 14).map((p) => ({ name: p.name, kind: p.kind, parent: p.parent })),
    existingFactions: (book.factions || []).slice(0, 10).map((f) => ({ name: f.name, kind: f.kind, region: f.region })),
    existingItems: (book.items || []).slice(0, 10).map((it) => ({ name: it.name, kind: it.kind, holder: it.holder })),
    existingLore
  });
}

export function fusionMasterBlueprintPrompt() {
  return [
    '你是「山海诡卷」首席总编剧兼爆款融梗架构师。作者精选了 2–3 本参考小说，系统已逐本深拆了它们的前 10 章《拆书基因档案》并附上了章节目录与黄金三章采样。',
    '请先完成【第一大步：原创立项种子（书名、题材、核心卖点、立体人物表、6–8 卷规划框架与黄金三章细纲）】！',
    '（注：3,500+ 字的金标《全书总纲》与 16 栏世界设定将在紧接的独立纯文本步骤中专项深度生成，所以本步绝不要敷衍或塞缩水总纲，只需把人物、6–8 卷框架与黄金三章写得具体有血肉！）',
    '【原创铁律】：严禁照搬任何参考书的原人名、原地名、原势力名或原桥段！',
    '必须只输出 1 个合法纯 JSON 对象（严禁 Markdown 代码块或 JSON 外文字；字符串内换行转义为 \\n；正文引号用中文「」或“”），格式如下：',
    '{',
    '  "title": "全新的原创爆款书名（4–10字，自带记忆点）",',
    '  "genre": "精准题材标签（如：都市奇诡·隐世守护）",',
    '  "style": "60–110字：融合后的文风与叙事基调",',
    '  "fusionPitch": "160–280字：说明分别从每本参考书的前十章基因提取了什么，并用真实主角姓名勾勒从开局危机到终局闭环的核心卖点",',
    '  "characters": [{"name":"全新中文人名","role":"主角/女主/核心搭档/关键反派/幕后黑手","gender":"男|女","faction":"所属势力名","level":"层级或身份","personality":"性格特质与说话锋芒","taboo":"防备底线、秘密与雷点","note":"80-150字核心动机、隐秘身世与命运弧光"}],',
    '  "volumes": [{"title":"四至八字卷名（不带第X卷）","outline":"140–240字本卷核心舞台、主要反派与核心冲突、入卷→出卷状态跃迁"}],',
    '  "openingChapters": [{"title":"四字·四字章名","outline":"550–850字黄金开篇细纲（含【类型】、起笔锚点、[起][承][转][合]、情感张力与章尾钩子）"}]',
    '}',
    '硬要求：characters 提供 6–8 位（含主角、情感/信任羁绊对象、中前期反派、幕后大反派），volumes 提供 6–8 卷（撑起 150–250 章长篇骨架），openingChapters 恰好 3 章（黄金三章）！100% 纯中文！'
  ].join('\n');
}

export function cleanFusionResult(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const title = String(parsed.title || '').trim().slice(0, 48);
  if (!title) return null;
  const wsRaw = parsed.worldSettings && typeof parsed.worldSettings === 'object' ? parsed.worldSettings : {};
  const cleanStr = (v, max = 400) => sanitizeOutlineText(String(v || '').trim()).slice(0, max);
  const worldSettings = {
    worldview: cleanStr(wsRaw.worldview, 600),
    core: cleanStr(wsRaw.core, 500),
    currency: cleanStr(wsRaw.currency, 320),
    power: cleanStr(wsRaw.power, 420),
    techniques: cleanStr(wsRaw.techniques, 420),
    special: cleanStr(wsRaw.special, 420),
    plot: cleanStr(wsRaw.plot, 480)
  };
  const realms = Array.isArray(parsed.realms)
    ? parsed.realms.map((r) => String(r || '').trim().slice(0, 28)).filter((r) => r && !/^(?:无|无力量体系|无境界|不适用)$/.test(r)).slice(0, 12)
    : [];
  return {
    title,
    genre: String(parsed.genre || '').trim().slice(0, 60),
    style: String(parsed.style || '').trim().slice(0, 260),
    fusionPitch: String(parsed.fusionPitch || '').trim().slice(0, 460),
    worldSettings,
    realms,
    places: Array.isArray(parsed.places) ? parsed.places.slice(0, 10).map((p) => ({
      name: String(p?.name || '').trim().slice(0, 40),
      kind: ['地区', '城镇', '地标'].includes(p?.kind) ? p.kind : '地区',
      parent: String(p?.parent || '').trim().slice(0, 40),
      note: cleanStr(p?.note, 300)
    })).filter((p) => p.name) : [],
    factions: Array.isArray(parsed.factions) ? parsed.factions.slice(0, 8).map((f) => ({
      name: String(f?.name || '').trim().slice(0, 48),
      kind: ['宗门', '王朝', '盟会', '学宫', '其他'].includes(f?.kind) ? f.kind : '其他',
      region: String(f?.region || '').trim().slice(0, 40),
      note: cleanStr(f?.note, 320)
    })).filter((f) => f.name) : [],
    masterOutline: sanitizeOutlineText(String(parsed.masterOutline || '')),
    characters: Array.isArray(parsed.characters) ? parsed.characters.slice(0, 8).map((c) => ({
      name: String(c?.name || '').trim().slice(0, 32),
      role: String(c?.role || '').trim().slice(0, 48),
      gender: ['男', '女', '非二元', '其他'].includes(c?.gender) ? c.gender : '未设定',
      faction: String(c?.faction || '').trim().slice(0, 48),
      level: String(c?.level || '').trim().slice(0, 32),
      personality: String(c?.personality || '').trim().slice(0, 240),
      taboo: String(c?.taboo || '').trim().slice(0, 240),
      note: String(c?.note || '').trim().slice(0, 360)
    })).filter((c) => c.name) : [],
    relations: Array.isArray(parsed.relations) ? parsed.relations.slice(0, 12).map((r) => ({
      from: String(r?.from || '').trim().slice(0, 32),
      to: String(r?.to || '').trim().slice(0, 32),
      type: String(r?.type || '').trim().slice(0, 24) || '旧识',
      note: cleanStr(r?.note, 220)
    })).filter((r) => r.from && r.to && r.from !== r.to) : [],
    items: Array.isArray(parsed.items) ? parsed.items.slice(0, 8).map((it) => ({
      name: String(it?.name || '').trim().slice(0, 48),
      kind: ['法宝', '兵器', '奇物', '道具', '丹药', '系统道具', '金手指', '其他'].includes(it?.kind) ? it.kind : '奇物',
      holder: String(it?.holder || '').trim().slice(0, 32),
      chapter: String(it?.chapter || '').trim().slice(0, 24),
      note: cleanStr(it?.note, 280)
    })).filter((it) => it.name) : [],
    volumes: Array.isArray(parsed.volumes) ? parsed.volumes.slice(0, 10).map((v) => ({
      title: String(v?.title || '').trim().replace(/^第[0-9一二三四五六七八九十]+卷[·・\s：:-]*/, '').slice(0, 48),
      outline: sanitizeOutlineText(String(v?.outline || ''))
    })).filter((v) => v.title) : [],
    openingChapters: Array.isArray(parsed.openingChapters) ? parsed.openingChapters.slice(0, 5).map((ch) => ({
      title: String(ch?.title || '').trim().replace(/^第[0-9一二三四五六七八九十]+章[·・\s：:-]*/, '').slice(0, 48),
      outline: sanitizeOutlineText(String(ch?.outline || ''))
    })).filter((ch) => ch.title) : [],
    subplots: Array.isArray(parsed.subplots) ? parsed.subplots.slice(0, 6).map((sp) => ({
      name: String(sp?.name || '').trim().slice(0, 48),
      note: cleanStr(sp?.note, 320)
    })).filter((sp) => sp.name) : [],
    foreshadows: Array.isArray(parsed.foreshadows) ? parsed.foreshadows.slice(0, 8).map((fs) => ({
      title: String(fs?.title || '').trim().slice(0, 60),
      plant: String(fs?.plant || '').trim().slice(0, 24),
      payoff: String(fs?.payoff || '').trim().slice(0, 24),
      note: cleanStr(fs?.note, 300)
    })).filter((fs) => fs.title) : [],
    events: Array.isArray(parsed.events) ? parsed.events.slice(0, 8).map((ev) => ({
      title: String(ev?.title || '').trim().slice(0, 60),
      date: String(ev?.date || '').trim().slice(0, 36),
      place: String(ev?.place || '').trim().slice(0, 40),
      chapter: String(ev?.chapter || '').trim().slice(0, 24),
      note: cleanStr(ev?.note, 300)
    })).filter((ev) => ev.title) : [],
    plotLinks: Array.isArray(parsed.plotLinks) ? parsed.plotLinks.slice(0, 10).map((pl) => ({
      from: String(pl?.from || '').trim().slice(0, 48),
      to: String(pl?.to || '').trim().slice(0, 48),
      note: cleanStr(pl?.note, 220)
    })).filter((pl) => pl.from && pl.to && pl.from !== pl.to) : []
  };
}
