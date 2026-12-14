// 山海诡卷 · 独立「去 AI 味体检仪」引擎（纯中文网文规则扫描 + 精准去 AI 味精修提示词）

export const DEAI_CATEGORIES = {
  cliche: { id: 'cliche', label: '高频AI套话', tone: 'pink', desc: '网文 AI 最容易批量重复的塑料动作、神态与修饰词' },
  preachy: { id: 'preachy', label: '说教/套路尾句', tone: 'amber', desc: '章末或段尾机械升华、预告风暴、命运齿轮式总结腔' },
  connector: { id: 'connector', label: '论文过渡词', tone: 'blue', desc: '非虚构议论文连接词混入小说叙事，破坏沉浸代入感' },
  parallel: { id: 'parallel', label: '工整排比模板', tone: 'amber', desc: '对称排比、三段式句型或连续同主语起句造成的机械节奏' },
  telling: { id: 'telling', label: '情绪直说缺画面', tone: 'pink', desc: '直接向读者解释情绪结论，而非通过动作、感官与潜台词展现' },
  rhythm: { id: 'rhythm', label: '节奏呆板均质', tone: 'blue', desc: '句长过于均匀缺乏长短错落，或整段无对白/无呼吸留白' }
};

const CLICHE_RULES = [
  // 高权重典型 AI 塑料神态/氛围套话
  { rx: /嘴角(?:微微)?勾起一抹/g, w: 4 },
  { rx: /唇角(?:微扬|勾起一抹|上扬)/g, w: 3.5 },
  { rx: /眼(?:中|底|眸)(?:闪过|划过|掠过)一丝/g, w: 4 },
  { rx: /眸(?:色一沉|底划过|光一闪|中闪过)/g, w: 3.5 },
  { rx: /空气仿佛(?:在这一刻)?凝固/g, w: 4.5 },
  { rx: /仿佛时间在这一刻静止/g, w: 4.5 },
  { rx: /仿佛在诉说着/g, w: 4.5 },
  { rx: /空气中弥漫着/g, w: 3.5 },
  { rx: /心中五味杂陈/g, w: 4 },
  { rx: /心中掀起了?惊涛骇浪/g, w: 4 },
  { rx: /内心(?:翻涌|波涛汹涌|久久不能平静)/g, w: 3.5 },
  { rx: /声音低沉而富有磁性/g, w: 4.5 },
  { rx: /如同一道闪电/g, w: 3.5 },
  { rx: /深吸了一?口气/g, w: 2.5 },
  { rx: /微微一笑/g, w: 2.2 },
  { rx: /轻笑一声/g, w: 2.2 },
  { rx: /似笑非笑/g, w: 2.2 },
  { rx: /缓缓(?:开口|抬起|转过|吐出|闭上|收回|起身|说道)/g, w: 2.6 },
  { rx: /微微(?:一顿|一滞|一颤|蹙眉|皱眉|收紧|一愣)/g, w: 2.3 },
  { rx: /眉(?:心|头)(?:微蹙|微皱|紧锁|一皱)/g, w: 2.5 },
  { rx: /神色(?:微变|一凛|凝重|淡然)/g, w: 2.4 },
  { rx: /透着一股/g, w: 2.6 },
  { rx: /带着几分/g, w: 2.3 },
  { rx: /泛起一丝|掠过一丝|浮现出一?丝/g, w: 3.2 },
  { rx: /说不清道不明/g, w: 3.2 },
  { rx: /淡淡地(?:说|道|笑|看|扫)/g, w: 2.6 },
  { rx: /意味深长/g, w: 3 },
  { rx: /不动声色/g, w: 2.2 },
  { rx: /瞳孔(?:骤缩|猛地一缩|微缩)/g, w: 3 },
  { rx: /浑身一震/g, w: 2.8 },
  { rx: /心头一紧/g, w: 2.6 },
  { rx: /眼神(?:深邃|复杂|骤冷|一凛)/g, w: 2.8 },
  { rx: /目光(?:深邃|如炬|骤冷|一沉)/g, w: 2.8 },
  { rx: /暗自思忖/g, w: 3 },
  { rx: /若有所思/g, w: 2.5 },
  { rx: /微微颔首/g, w: 2.5 },
  { rx: /轻叹一?声/g, w: 2.2 },
  { rx: /难以言喻/g, w: 3 },
  { rx: /不可思议/g, w: 2.4 },
  { rx: /无声地/g, w: 2 },
  { rx: /不由得/g, w: 2 },
  { rx: /不禁/g, w: 1.8 },
  { rx: /一时间[，,]/g, w: 2.4 },
  { rx: /宛如|宛若/g, w: 2.2 },
  { rx: /悄然/g, w: 2.2 },
  { rx: /莫名的/g, w: 2 },
  { rx: /隐隐约约/g, w: 2 },
  // 抗朱雀新增：大模型古言/网文高频华丽修辞与双形容词叠加
  { rx: /[\u4e00-\u9fa5]{2}而[\u4e00-\u9fa5]{2}的/g, w: 3.4 },
  { rx: /带着(?:掩饰不住|难以掩饰|说不出|不容置疑|近乎)的/g, w: 3.6 },
  { rx: /近乎(?:残酷|疯狂|冷酷|偏执|病态|绝望|本能)/g, w: 3.5 },
  { rx: /细若蚊蚋/g, w: 3.2 },
  { rx: /暗香浮动/g, w: 2.6 },
  { rx: /一步步踩在[^，。！？]{1,10}(?:心尖|心口|心头|神经)/g, w: 4.2 },
  { rx: /一寸寸(?:切进|渗进|爬上|漫过|吞噬|碾碎|逼近)/g, w: 3.8 },
  { rx: /被精心打磨过的/g, w: 4.5 },
  { rx: /像是?(?:一把|一根|一柄|一只)?(?:无形的|冰冷的|锋利的|被精心打磨过的)?(?:钝刀|利刃|钢针|重锤|毒蛇|巨网|枷锁)/g, w: 4.2 },
  { rx: /深吸(?:了)?一口气/g, w: 2.8 },
  { rx: /喉头(?:微紧|发紧|滚了滚)/g, w: 2.6 },
  { rx: /冷得像冰|冷得连自己都/g, w: 3.8 },
  { rx: /在心里对自己说/g, w: 3.6 },
  { rx: /声音(?:冷|哑|低|轻)得连自己都觉得陌生/g, w: 4.4 },
  { rx: /指尖传来的(?:触感|温度|冰凉)/g, w: 3.2 },
  { rx: /如狼似虎/g, w: 2.4 },
  { rx: /撕碎(?:她|他)伪装/g, w: 3.8 }
];

const PREACHY_RULES = [
  { rx: /命运的齿轮(?:开始|悄然|缓缓)?转动/g, w: 5.5 },
  { rx: /这一切[，,]?(?:才刚刚开始|才只是开始)/g, w: 5 },
  { rx: /(?:一场)?更大的风暴(?:即将|正在|已经)/g, w: 5 },
  { rx: /(?:他|她)知道[，,]从这一刻起/g, w: 4.5 },
  { rx: /在这一刻[，,](?:他|她)终于明白/g, w: 4.5 },
  { rx: /或许[，,]这就是/g, w: 4 },
  { rx: /也许[，,]这就是/g, w: 4 },
  { rx: /无论未来(?:如何|怎样|还有多少)/g, w: 4 },
  { rx: /时间会给出答案/g, w: 4.5 },
  { rx: /没有人知道[，,](?:接下来|未来|明天)/g, w: 4 },
  { rx: /未来的路还很长/g, w: 4 },
  { rx: /属于(?:他|她|他们)的(?:传奇|故事|时代)/g, w: 4.5 },
  { rx: /新的篇章(?:就此|已经|正在)/g, w: 4.5 },
  { rx: /这不仅是一场/g, w: 4.5 },
  { rx: /真正重要的是[，,]?/g, w: 4 },
  // 抗朱雀新增：AI 招牌对仗短金句尾句
  { rx: /[“「][^”」]{2,10}是[^”」]{1,8}[，,](?:你|我|她|他)也是[。！]?[”」]/g, w: 4.2 },
  { rx: /在(?:这|那)个[^，。！？]{2,10}的(?:瞬间|时刻|夜里)[，,](?:她|他)突然意识到/g, w: 4 }
];

const CONNECTOR_RULES = [
  { rx: /(?:^|[。！？\n])然而[，,]/g, w: 3 },
  { rx: /(?:^|[。！？\n])此外[，,]/g, w: 4 },
  { rx: /(?:^|[。！？\n])与此同时[，,]/g, w: 3.5 },
  { rx: /值得注意的是/g, w: 5 },
  { rx: /总而言之/g, w: 5 },
  { rx: /综上所述/g, w: 5.5 },
  { rx: /换句话说/g, w: 4.5 },
  { rx: /显而易见/g, w: 4 },
  { rx: /毋庸置疑/g, w: 4 },
  { rx: /(?:^|[。！？\n])事实上[，,]/g, w: 3.5 },
  { rx: /某种程度上/g, w: 4 },
  { rx: /不仅如此[，,]/g, w: 4 },
  { rx: /归根结底/g, w: 4.5 },
  { rx: /不可否认[，,]?/g, w: 4 },
  { rx: /(?:^|[。！？\n])尽管如此[，,]/g, w: 3.5 },
  { rx: /由此可见/g, w: 4.5 },
  { rx: /而对于[^，。！？]{2,18}[，,]/g, w: 4.2 },
  { rx: /从而(?:让|使|导致|引发)/g, w: 3.8 }
];

const PARALLEL_RULES = [
  { rx: /不仅[^。！？\n]{2,26}而且/g, w: 3.5 },
  { rx: /既[^。！？\n]{2,18}又[^。！？\n]{2,18}(?:更|还)/g, w: 4 },
  { rx: /一方面[^。！？\n]{2,28}另一方面/g, w: 4.5 },
  { rx: /不是[^。！？\n]{2,26}而是/g, w: 3.6 },
  { rx: /有的[^。！？\n]{2,16}有的[^。！？\n]{2,16}有的/g, w: 3.5 },
  { rx: /先是[^。！？\n]{2,22}(?:接着|随后|然后)[^。！？\n]{2,22}(?:最后|终于)/g, w: 3.8 },
  // 抗朱雀核心句法指纹：破折号否定对比、不是/也不是、不像是/倒像是、每一…每一…
  { rx: /——[^。！？\n]{0,10}(?:那)?不是[^。！？\n]{1,22}[，,]?也不是/g, w: 5.2 },
  { rx: /不是[^。！？\n]{2,22}[，,]也不是/g, w: 4.2 },
  { rx: /不像是[^。！？\n]{2,22}[，,]倒像是/g, w: 4.2 },
  { rx: /并非[^。！？\n]{2,22}[，,]而是/g, w: 4.0 },
  { rx: /与其说[^。！？\n]{2,22}[，,]不如说/g, w: 4.2 },
  { rx: /每一[声句步次个片缕丝寸][^。！？\n]{2,20}[，,]每一[声句步次个片缕丝寸]/g, w: 4.6 }
];

const TELLING_RULES = [
  { rx: /感到(?:一阵|一种|非常|十分|无比|前所未有的)/g, w: 3.5 },
  { rx: /心里(?:十分|非常|感到|涌起一阵|充满了)/g, w: 3.5 },
  { rx: /心中充满了?/g, w: 3.2 },
  { rx: /一种(?:强烈|莫名|难以|说不出|深沉)的[^，。！？]{1,8}(?:涌上|袭来|蔓延|笼罩)/g, w: 4 },
  { rx: /令人(?:不寒而栗|窒息|毛骨悚然|心悸|震撼|动容|敬畏)/g, w: 3.5 },
  { rx: /内心深处/g, w: 3 },
  { rx: /情绪(?:复杂|失控|翻涌|激荡)/g, w: 3.2 },
  // 抗朱雀核心：议论文式心理因果推演 & 动机直白剖析 & 全知旁白/即时复盘
  { rx: /只会让[^。！？\n]{2,24}(?:察觉|发现|怀疑|看穿|失控|陷入)/g, w: 4.2 },
  { rx: /任何一?(?:丁点|点|丝|毫)的[^。！？\n]{1,12}[，,]?都会成为/g, w: 4.6 },
  { rx: /(?:她|他)必须[^。！？\n]{2,12}[。！]/g, w: 3.2 },
  { rx: /之所以[^。！？\n]{2,20}[，,]是因为/g, w: 4.5 },
  { rx: /逼得(?:她|他|人)[^，。！？]{2,12}/g, w: 2.8 },
  { rx: /(?:他|她)(?:并)?不知道的是[，,]?/g, w: 4.5 },
  { rx: /殊不知[，,]?/g, w: 3.6 },
  { rx: /(?:他|她)突然想起了?[^。！？\n]{2,24}原来/g, w: 4.0 },
  { rx: /(?:难闻的气味|刺鼻的味道|温暖的感觉|冰冷的气息|说不出的感觉)/g, w: 3.2 },
  // 通用检测卡点 3：情绪打包成名词再解释（透着股/笼着一层/那股X/情绪顺着身体烧窜）
  { rx: /透着(?:一?股|几分)[^，。！？\n]{0,8}(?:无奈|倦|凉|狠|嘲|讥|冷|涩|悲|哀|怒|苦|酸|荒唐|疲惫|厌倦|苍凉|绝望|无力|森然)/g, w: 3.8 },
  { rx: /笼着一?层[^，。！？\n]{0,8}(?:倦|凉|冷|寒|霜|灰|阴|愁|苦|涩|雾|翳|怨|怒|哀|绝望|疲惫)/g, w: 3.8 },
  { rx: /那股(?:说不清|莫名|突如其来|压不住|难以言喻|透骨)?的?(?:森然|凉意|寒意|躁意|酸楚|苦涩|荒唐|委屈|屈辱|恼意|怒意|厌恶|疲惫|无力|热劲|憋闷|恐慌|绝望)/g, w: 3.6 },
  { rx: /(?:说不清|莫名|难以言喻)的(?:荒唐|无奈|酸楚|委屈|屈辱|焦躁|悲凉|寒意|倦意|苦涩)/g, w: 3.6 },
  { rx: /(?:羞愤|屈辱|怒意|寒意|酸楚|委屈|厌恶|恐慌|绝望|焦躁|愧疚|尴尬)(?:从|顺着|沿着)[^，。！？\n]{1,10}(?:烧|窜|爬|涌|漫|冲|钻|炸)/g, w: 4.0 }
];

// 通用检测卡点 2：单一否定句式刷屏（“没X”型）
const NEG_MEI_RX = /(?:没|没有)(?:答|看|出声|回头|应声|动|动弹|说话|松手|撒手|抬眼|抬头|接话|吭声|躲|理|管|走|退|停|笑|哭|问|提|再看|再说|回应|吱声|吭气|睁眼|闭眼|作声)/g;

// 通用检测卡点 3：情绪打包命名统计正则
const EMOTION_PACK_RX = /(?:透着(?:一?股|几分)[^，。！？\n]{0,8}(?:无奈|倦|凉|狠|嘲|讥|冷|涩|悲|哀|怒|苦|酸|荒唐|疲惫|厌倦|苍凉|绝望|无力|森然)|笼着一?层[^，。！？\n]{0,8}(?:倦|凉|冷|寒|霜|灰|阴|愁|苦|涩|雾|翳|怨|怒|哀|绝望|疲惫)|那股(?:说不清|莫名|突如其来|压不住|难以言喻|透骨)?的?(?:森然|凉意|寒意|躁意|酸楚|苦涩|荒唐|委屈|屈辱|恼意|怒意|厌恶|疲惫|无力|热劲|憋闷|恐慌|绝望)|(?:说不清|莫名|难以言喻)的(?:荒唐|无奈|酸楚|委屈|屈辱|焦躁|悲凉|寒意|倦意|苦涩)|(?:羞愤|屈辱|怒意|寒意|酸楚|委屈|厌恶|恐慌|绝望|焦躁|愧疚|尴尬)(?:从|顺着|沿着)[^，。！？\n]{1,10}(?:烧|窜|爬|涌|漫|冲|钻|炸))/g;

// 通用检测卡点 4：单一语义场扎堆（6 组高频感官语义场）
const SEMANTIC_FIELDS = [
  { id: 'temp', label: '冷热温度场', rx: /(?:冷|凉|冰|寒|冻|热|烫|暖|温|灼|炙|霜|雪|滚烫|冰凉)/g },
  { id: 'light', label: '明暗光影场', rx: /(?:暗|黑|亮|光|影|幽|昏|惨白|漆黑|微光|阴影|昏暗|苍白)/g },
  { id: 'touch', label: '触觉质地场', rx: /(?:硬|软|糙|滑|湿|黏|腻|干|涩|紧|松|沉|重|刺|刮|勒|箍)/g },
  { id: 'smell', label: '气味味道场', rx: /(?:香|臭|腥|苦|甜|酸|咸|霉|焦|膻|气味|味道|铁锈味|血腥)/g },
  { id: 'sound', label: '声响听觉场', rx: /(?:响|声|哑|沉|低|脆|闷|嘎|哗|沙沙|嗡|寂|静|喘|咳|叹)/g },
  { id: 'body', label: '痛痒生理场', rx: /(?:痛|疼|麻|痒|酸|胀|呛|窒|颤|抖|僵|晕|呕)/g }
];

// 通用检测卡点 5：对话情绪/语调标签
const DIALOGUE_TAG_RX = /(?:说道|低声|沉声|冷声|轻声|冷笑|低喝|淡淡|嗓子.{0,4}哑|语调|语气|声音.{0,4}(?:哑|沉|冷|平|低|轻|颤)|开口|挑眉|眯眼|嗤笑|冷冷道|缓缓道|幽幽道|咬牙道|讥讽道|平静地|青筋|抿唇|扯了扯嘴角|勾了勾唇)/;

function runRulesOnParagraph(text, category, rules, outHits) {
  let weightSum = 0;
  for (const rule of rules) {
    rule.rx.lastIndex = 0;
    let m;
    while ((m = rule.rx.exec(text)) !== null) {
      let term = m[0];
      let start = m.index;
      // Strip leading punctuation captured by boundary lookahead-free patterns
      if (/^[。！？\n]/.test(term)) {
        term = term.slice(1);
        start += 1;
      }
      if (!term) continue;
      weightSum += rule.w;
      outHits.push({
        category,
        label: DEAI_CATEGORIES[category].label,
        term,
        start,
        end: start + term.length,
        weight: rule.w
      });
    }
  }
  return weightSum;
}

function splitChineseSentences(text) {
  return String(text || '')
    .split(/[。！？!?…]+/)
    .map((s) => s.replace(/[\s「」『』“”"'（）()]/g, '').trim())
    .filter((s) => s.length >= 2);
}

function stdDev(nums) {
  if (!nums.length) return 0;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((acc, n) => acc + ((n - mean) ** 2), 0) / nums.length;
  return Math.sqrt(variance);
}

export function splitProseParagraphs(plainText = '') {
  return String(plainText || '')
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function analyzeChapterDeAi(plainText = '', { chapter = null } = {}) {
  const paragraphs = splitProseParagraphs(plainText);
  const totalChars = paragraphs.reduce((sum, p) => sum + p.replace(/\s/g, '').length, 0);
  if (!paragraphs.length || totalChars < 30) {
    return {
      empty: true,
      humanScore: 100,
      grade: '待正文入卷',
      tone: 'muted',
      totalChars,
      paragraphCount: paragraphs.length,
      dimensions: [],
      flaggedParagraphs: [],
      topTerms: [],
      overuseWarnings: [],
      checkpoints: [],
      rhythmAlignment: null,
      duplicatePairs: [],
      stats: { avgSentenceLen: 0, burstiness: 0, dialogueRatio: 0, flaggedCount: 0 }
    };
  }

  const allSentences = [];
  let dialogueChars = 0;
  const categoryWeights = { cliche: 0, preachy: 0, connector: 0, parallel: 0, telling: 0, rhythm: 0 };
  const categoryCounts = { cliche: 0, preachy: 0, connector: 0, parallel: 0, telling: 0, rhythm: 0 };
  const termFreq = new Map();
  const paraStates = [];

  // 通用六大检测卡点统计器
  const singleParaIndices = [];
  const negMeiByPara = []; // { index, matches: [{ term, start, end }] }
  let negMeiTotal = 0;
  let emotionPackTotal = 0;
  const semFieldStats = SEMANTIC_FIELDS.map((f) => ({ ...f, paraCount: 0, hitCount: 0, words: new Map() }));
  const dialogueParaIndices = [];
  const taggedDialogueParaIndices = [];
  const paraSentCounts = [];
  const paraCleanLens = [];

  paragraphs.forEach((text, index) => {
    const cleanLen = text.replace(/\s/g, '').length;
    const sents = splitChineseSentences(text);
    for (const s of sents) allSentences.push(s.length);
    const dialMatches = text.match(/[“「『][^”」』]{2,}[”」』]/g) || [];
    dialogueChars += dialMatches.reduce((acc, seg) => acc + seg.length, 0);

    paraSentCounts.push(sents.length);
    paraCleanLens.push(cleanLen);

  // 卡点 1 统计：极短空洞独句（≤10字，仅连续4+段才提示；5–35字正常网文一行短段完全鼓励）
    if (sents.length <= 1 && cleanLen > 0 && cleanLen <= 10 && !dialMatches.length) {
      singleParaIndices.push(index);
    }

    // 卡点 2 统计：“没X”否定句式
    NEG_MEI_RX.lastIndex = 0;
    const negMatches = [];
    let nm;
    while ((nm = NEG_MEI_RX.exec(text)) !== null) {
      negMatches.push({ term: nm[0], start: nm.index, end: nm.index + nm[0].length });
    }
    if (negMatches.length) {
      negMeiTotal += negMatches.length;
      negMeiByPara.push({ index, matches: negMatches });
    }

    // 卡点 3 统计：情绪打包命名
    EMOTION_PACK_RX.lastIndex = 0;
    emotionPackTotal += (text.match(EMOTION_PACK_RX) || []).length;

    // 卡点 4 统计：单一语义场覆盖
    for (const sf of semFieldStats) {
      sf.rx.lastIndex = 0;
      const ms = text.match(sf.rx);
      if (ms && ms.length) {
        sf.paraCount += 1;
        sf.hitCount += ms.length;
        for (const w of ms) sf.words.set(w, (sf.words.get(w) || 0) + 1);
      }
    }

    // 卡点 5 统计：对话段情绪/语调标签密度
    if (dialMatches.length) {
      dialogueParaIndices.push(index);
      const outsideDialogue = text.replace(/[“「『][^”」』]*[”」』]/g, '');
      if (DIALOGUE_TAG_RX.test(outsideDialogue)) {
        taggedDialogueParaIndices.push(index);
      }
    }

    const hits = [];
    let wCliche = runRulesOnParagraph(text, 'cliche', CLICHE_RULES, hits);
    const wPreachy = runRulesOnParagraph(text, 'preachy', PREACHY_RULES, hits);
    const wConn = runRulesOnParagraph(text, 'connector', CONNECTOR_RULES, hits);
    const wPara = runRulesOnParagraph(text, 'parallel', PARALLEL_RULES, hits);
    const wTell = runRulesOnParagraph(text, 'telling', TELLING_RULES, hits);
    let wRhythm = 0;

    // Detect 3+ consecutive sentences starting with identical subject/prefix (e.g. "他...他...他...")
    if (sents.length >= 3) {
      let streak = 1;
      for (let i = 1; i < sents.length; i++) {
        if (sents[i][0] === sents[i - 1][0] && /[\u4e00-\u9fa5]/.test(sents[i][0])) {
          streak += 1;
          if (streak === 3) {
            wRhythm += 3.2;
            hits.push({
              category: 'parallel',
              label: DEAI_CATEGORIES.parallel.label,
              term: `连续${streak}句以「${sents[i][0]}」起句`,
              start: -1,
              end: -1,
              weight: 3.2
            });
          }
        } else {
          streak = 1;
        }
      }
    }

    // Ported from GitHub qoqu/anti-zhuque analyzer.py:
    // 1. uniform_triplets: 3 consecutive sentences with length variance < 20%
    // 2. same_pattern_groups: 3 consecutive sentences sharing identical length-bucket + ending punctuation
    if (sents.length >= 3) {
      let uniformTrios = 0;
      let samePatternTrios = 0;
      const rawSents = text.split(/(?<=[。！？!?…])/).map((s) => s.trim()).filter((s) => s.replace(/[\s。！？!?…]/g, '').length >= 2);
      for (let i = 0; i <= sents.length - 3; i++) {
        const trio = [sents[i].length, sents[i + 1].length, sents[i + 2].length];
        const mean = (trio[0] + trio[1] + trio[2]) / 3;
        if (mean >= 10) {
          const maxDiff = Math.max(...trio.map((x) => Math.abs(x - mean) / mean));
          if (maxDiff < 0.20) uniformTrios += 1;
        }
      }
      for (let i = 0; i <= rawSents.length - 3; i++) {
        const pats = [0, 1, 2].map((k) => {
          const s = rawSents[i + k];
          const bucket = s.length < 10 ? 'S' : s.length < 25 ? 'M' : 'L';
          return `${bucket}_${s.slice(-1)}`;
        });
        if (pats[0] === pats[1] && pats[1] === pats[2]) samePatternTrios += 1;
      }
      if (uniformTrios >= 1) {
        const wU = Math.min(4.5, 2.6 + (uniformTrios - 1) * 1.1);
        wRhythm += wU;
        hits.push({
          category: 'rhythm',
          label: DEAI_CATEGORIES.rhythm.label,
          term: `连续3句长度均质（差异<20%，共${uniformTrios}组 · anti-zhuque特征）`,
          start: -1,
          end: -1,
          weight: wU
        });
      }
      if (samePatternTrios >= 1) {
        const wP = Math.min(4.0, 2.4 + (samePatternTrios - 1) * 1.0);
        wRhythm += wP;
        hits.push({
          category: 'parallel',
          label: DEAI_CATEGORIES.parallel.label,
          term: `连续3句结构/句尾同构（共${samePatternTrios}组 · anti-zhuque特征）`,
          start: -1,
          end: -1,
          weight: wP
        });
      }
    }

    // Detect overly uniform wall-of-text paragraph (>155 chars, no dialogue, low sentence length variance)
    if (cleanLen >= 155 && !dialMatches.length && sents.length >= 4) {
      const sd = stdDev(sents.map((s) => s.length));
      if (sd < 6.5) {
        wRhythm += 3.5;
        hits.push({
          category: 'rhythm',
          label: DEAI_CATEGORIES.rhythm.label,
          term: `长段节奏均质（${cleanLen}字，句长波动小）`,
          start: -1,
          end: -1,
          weight: 3.5
        });
      }
    }

    // Anti-Zhuque structural check: excessive ellipsis / em-dash clusters in a single paragraph
    const ellipsisCount = (text.match(/……|\.{3,}/g) || []).length;
    const emDashCount = (text.match(/——/g) || []).length;
    if (ellipsisCount >= 3 || emDashCount >= 2) {
      const punW = 2.8;
      wRhythm += punW;
      hits.push({
        category: 'rhythm',
        label: DEAI_CATEGORIES.rhythm.label,
        term: ellipsisCount >= 3 ? `省略号密集（${ellipsisCount}处，易触发朱雀AI特征）` : `破折号过多（${emDashCount}处，易触发解释腔特征）`,
        start: -1,
        end: -1,
        weight: punW
      });
    }

    // Anti-Zhuque structural check: metaphor stacking within a single paragraph
    const metaphorHits = (text.match(/像是|仿佛|如同|犹如|宛如|好似|冷得像|热得像|硬得像/g) || []).length;
    if (metaphorHits >= 2) {
      const metW = 3.2;
      wCliche += metW;
      hits.push({
        category: 'cliche',
        label: DEAI_CATEGORIES.cliche.label,
        term: `单段比喻堆砌（${metaphorHits}处，朱雀高危修辞指纹）`,
        start: -1,
        end: -1,
        weight: metW
      });
    }

    // Novel Rule B: emotion reaction combo ("咬唇 + 攥拳 + 喉头滚动" cliché combo)
    const emotionComboParts = [
      /咬(?:紧|住|破)?(?:下)?唇|咬牙/.test(text),
      /攥紧|紧握(?:双)?拳|指甲(?:掐|嵌|陷)进/.test(text),
      /喉(?:头|结)(?:微紧|发紧|滚动|滚了滚)|深吸一?口气/.test(text)
    ].filter(Boolean).length;
    if (emotionComboParts >= 2) {
      const comboW = 3.4;
      wCliche += comboW;
      hits.push({
        category: 'cliche',
        label: DEAI_CATEGORIES.cliche.label,
        term: `情绪套路连招（同时命中${emotionComboParts}项咬唇/攥拳/喉头反应）`,
        start: -1,
        end: -1,
        weight: comboW
      });
    }

    // Novel Rule G: excessive four-character literary clichés stacked in one paragraph (>1 recommended)
    const idiomHits = (text.match(/(?:暗香浮动|细若蚊蚋|不动声色|面无表情|心如刀绞|如履薄冰|五味杂陈|惊涛骇浪|波涛汹涌|如狼似虎|意味深长|若有所思|难以言喻|不可思议|隐隐约约|不由自主|情不自禁|心乱如麻|不寒而栗|毛骨悚然|屏息凝神|目不转睛|斩钉截铁|毫不犹豫|若无其事|风平浪静|恰如其分|淋漓尽致)/g) || []).length;
    if (idiomHits >= 2) {
      const idW = 2.6 + (idiomHits - 2) * 1.2;
      wCliche += idW;
      hits.push({
        category: 'cliche',
        label: DEAI_CATEGORIES.cliche.label,
        term: `四字格堆砌（本段${idiomHits}个，建议每段≤1个）`,
        start: -1,
        end: -1,
        weight: idW
      });
    }

    // Extra penalty if the final paragraph ends with a preachy/formulaic line
    const isFinalPara = index === paragraphs.length - 1;
    if (isFinalPara && wPreachy > 0) {
      categoryWeights.preachy += 2.5;
    }

    paraStates.push({
      index,
      text,
      cleanLen,
      hits,
      weights: { cliche: wCliche, preachy: wPreachy, connector: wConn, parallel: wPara, telling: wTell, rhythm: wRhythm }
    });
  });

  // ===== 通用六大 AIGC 检测卡点全章扫描 =====
  const overuseWarnings = [];
  const addParaExtraHit = (paraIndex, category, term, weight, start = -1, end = -1) => {
    const ps = paraStates[paraIndex];
    if (!ps) return;
    ps.weights[category] = (ps.weights[category] || 0) + weight;
    ps.hits.push({
      category,
      label: DEAI_CATEGORIES[category].label,
      term,
      start,
      end,
      weight
    });
  };

  // 卡点 1｜超短感叹独句连续刷屏（完全鼓励网文 5–35 字一行短段；仅抓连续 4+ 段 ≤10 字的机械同构短叹）
  let maxSingleStreak = 0;
  let curStreak = [];
  const singleStreakSet = new Set();
  for (let i = 0; i < singleParaIndices.length; i++) {
    const pIdx = singleParaIndices[i];
    if (i > 0 && pIdx === singleParaIndices[i - 1] + 1) {
      curStreak.push(pIdx);
    } else {
      curStreak = [pIdx];
    }
    if (curStreak.length > maxSingleStreak) maxSingleStreak = curStreak.length;
    if (curStreak.length >= 4) {
      curStreak.forEach((idxItem) => singleStreakSet.add(idxItem));
    }
  }
  for (const pIdx of singleStreakSet) {
    addParaExtraHit(pIdx, 'rhythm', '卡点1：连续4+极短感叹扎堆（建议穿插35–65字两行主力段拉开节奏）', 2.4);
  }
  const cp1Status = maxSingleStreak >= 4 ? 'bad' : maxSingleStreak === 3 ? 'warn' : 'ok';

  // 卡点 2｜单一否定句式刷屏（“没X”型：全章 ≤ 2，≥ 5 触发高危模式化）
  for (const item of negMeiByPara) {
    if (item.matches.length >= 2 || negMeiTotal >= 5) {
      const perW = item.matches.length >= 2 ? 2.4 : 2.3;
      for (const m of item.matches) {
        addParaExtraHit(item.index, 'parallel', m.term, perW, m.start, m.end);
      }
      addParaExtraHit(item.index, 'parallel', `卡点2：“没X”否定句式全章已出现 ${negMeiTotal} 处（建议压至 ≤2，换具体动作或沉默时长）`, 0.4);
    }
  }
  if (negMeiTotal >= 5) {
    categoryWeights.parallel += Math.min(10, (negMeiTotal - 4) * 1.3);
    overuseWarnings.push({ term: '“没X”否定句式(卡点2)', count: negMeiTotal });
  }
  const cp2Status = negMeiTotal >= 5 ? 'bad' : negMeiTotal >= 3 ? 'warn' : 'ok';

  // 卡点 3｜情绪打包成名词再解释（透着股/笼着一层/那股X，硬指标 ≤ 1 处）
  const cp3Status = emotionPackTotal >= 2 ? 'bad' : emotionPackTotal === 1 ? 'warn' : 'ok';

  // 卡点 4｜单一语义场扎堆（统计高频语义场覆盖段落占比）
  const topSemField = semFieldStats
    .map((sf) => ({
      id: sf.id,
      label: sf.label,
      paraCount: sf.paraCount,
      hitCount: sf.hitCount,
      coveragePct: paragraphs.length ? Math.round((sf.paraCount / paragraphs.length) * 100) : 0,
      topWords: [...sf.words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => w)
    }))
    .sort((a, b) => b.coveragePct - a.coveragePct || b.hitCount - a.hitCount)[0];
  const cp4Applicable = paragraphs.length >= 8 && totalChars >= 500 && topSemField;
  const cp4Status = !cp4Applicable
    ? 'ok'
    : (topSemField.coveragePct >= 62 && topSemField.hitCount >= 12)
      ? 'bad'
      : (topSemField.coveragePct >= 48 && topSemField.hitCount >= 10)
        ? 'warn'
        : 'ok';
  if (cp4Status === 'bad') {
    categoryWeights.cliche += Math.min(8, (topSemField.coveragePct - 55) * 0.25);
    overuseWarnings.push({ term: `${topSemField.label}扎堆(${topSemField.coveragePct}%段落)`, count: topSemField.hitCount });
  }

  // 卡点 5｜对话全带情绪标签、没有废话（硬指标：删掉一半对话标签，至少留 1 处打断或答非所问）
  const dialParaCount = dialogueParaIndices.length;
  const taggedDialCount = taggedDialogueParaIndices.length;
  const dialTagRatio = dialParaCount ? Math.round((taggedDialCount / dialParaCount) * 100) : 0;
  const cp5Status = dialParaCount < 4
    ? 'ok'
    : dialTagRatio >= 75
      ? 'bad'
      : dialTagRatio >= 58
        ? 'warn'
        : 'ok';
  if (cp5Status === 'bad') {
    categoryWeights.parallel += Math.min(8, (dialTagRatio - 65) * 0.22);
    overuseWarnings.push({ term: `对话情绪标签过密(${dialTagRatio}%)`, count: taggedDialCount });
    for (const pIdx of taggedDialogueParaIndices.slice(0, 6)) {
      addParaExtraHit(pIdx, 'parallel', `卡点5：本章 ${taggedDialCount}/${dialParaCount} 处对话带情绪/语调标签（建议删掉一半让对话裸奔，并留打断或答非所问）`, 2.3);
    }
  }

  // 卡点 6｜爆款网文短段呼吸（对齐参考排版：半行–1行 5–35字占主流，2行 36–65字，极少数 3–4行 66–95字；禁超100字砖块段与连续长段）
  const LONG_PARA_CHARS = 70; // 约 2.5–3 行以上偏长段阈值
  const BRICK_PARA_CHARS = 100; // 超过 3–4 行的砖块段阈值
  const oneLineCount = paraCleanLens.filter((len) => len > 0 && len <= 36).length;
  const longParaIndices = [];
  const brickParaIndices = [];
  const consecLongIndices = new Set();
  for (let i = 0; i < paraCleanLens.length; i++) {
    const len = paraCleanLens[i];
    if (len >= LONG_PARA_CHARS) longParaIndices.push(i);
    if (len >= BRICK_PARA_CHARS) brickParaIndices.push(i);
    if (i > 0 && len >= LONG_PARA_CHARS && paraCleanLens[i - 1] >= LONG_PARA_CHARS) {
      consecLongIndices.add(i);
    }
  }
  for (const pIdx of brickParaIndices.slice(0, 8)) {
    addParaExtraHit(pIdx, 'rhythm', `卡点6：段落字数过多（${paraCleanLens[pIdx]}字，超过95字上限），请拆分成 10–35 字一行短段与 40–65 字两行主力段`, 3.2);
  }
  for (const pIdx of [...consecLongIndices].slice(0, 6)) {
    if (!brickParaIndices.includes(pIdx)) {
      addParaExtraHit(pIdx, 'rhythm', `卡点6：与上段形成连续长段（${paraCleanLens[pIdx]}字），请拆成轻快短段（10–60字）避免连堆长段`, 2.6);
    }
  }
  const maxParaChars = paraCleanLens.length ? Math.max(...paraCleanLens) : 0;
  const longRatio = paragraphs.length ? Math.round((longParaIndices.length / paragraphs.length) * 100) : 0;
  const cp6Applicable = paragraphs.length >= 6 && totalChars >= 400;
  const cp6Status = !cp6Applicable
    ? 'ok'
    : (brickParaIndices.length >= 2 || consecLongIndices.size >= 2 || longRatio >= 35)
      ? 'bad'
      : (brickParaIndices.length >= 1 || consecLongIndices.size >= 1 || oneLineCount < Math.floor(paragraphs.length * 0.2))
        ? 'warn'
        : 'ok';
  if (cp6Status === 'bad') {
    categoryWeights.rhythm += Math.min(10, 3.5 + brickParaIndices.length * 1.3 + consecLongIndices.size * 1.2);
    overuseWarnings.push({
      term: brickParaIndices.length ? `段落偏长>100字(${brickParaIndices.length}段)` : `连续长段(${consecLongIndices.size}处)`,
      count: Math.max(brickParaIndices.length, consecLongIndices.size)
    });
  }

  const checkpoints = [
    {
      id: 'single_para',
      num: 1,
      label: '超短感叹连刷',
      basis: '突发性',
      status: cp1Status,
      metric: maxSingleStreak >= 3 ? `连续 ${maxSingleStreak} 段极短叹` : `正常（1行段 ${oneLineCount} 个）`,
      target: '鼓励1行短段 · 禁4连短叹',
      advice: cp1Status === 'ok'
        ? '一行短段利落轻快，未出现机械连续短叹。'
        : `出现连续 ${maxSingleStreak} 段极短感叹，可穿插 35–65 字两行段拉开节奏。`
    },
    {
      id: 'neg_mei',
      num: 2,
      label: '“没X”否定句式',
      basis: '模式化',
      status: cp2Status,
      metric: `${negMeiTotal} 处`,
      target: '≤ 2 处（≥5 刷屏）',
      advice: cp2Status === 'ok'
        ? '否定句式克制，未出现自我复刻。'
        : `“没答/没看/没动/没松手”等句式已出现 ${negMeiTotal} 处，最多留 2 处，其余换成具体动作、沉默时长或直接删。`
    },
    {
      id: 'emotion_pack',
      num: 3,
      label: '情绪打包命名',
      basis: '困惑度',
      status: cp3Status,
      metric: `${emotionPackTotal} 处`,
      target: '≤ 1 处',
      advice: cp3Status === 'ok'
        ? '情绪表达偏克制具象，未替读者抒情。'
        : `命中 ${emotionPackTotal} 处“透着股/笼着一层/那股X”式情绪名词打包，删掉情绪名词，只留能拍出来的物理动作与触感。`
    },
    {
      id: 'semantic_field',
      num: 4,
      label: '单一语义场扎堆',
      basis: '困惑度',
      status: cp4Status,
      metric: topSemField && topSemField.hitCount ? `${topSemField.label} ${topSemField.coveragePct}%` : '分布均衡',
      target: '同组覆盖 < 62%',
      advice: cp4Status === 'ok'
        ? '感官与用词通道分布较均衡，未从同一高频队列扎堆取词。'
        : `${topSemField.label}（高频词：${topSemField.topWords.join('/')}）覆盖 ${topSemField.coveragePct}% 段落共 ${topSemField.hitCount} 次，请把一半换成其他感官通道（听觉/嗅觉/味觉）或具体物件。`
    },
    {
      id: 'dialogue_tags',
      num: 5,
      label: '对话情绪标签',
      basis: '模式化',
      status: cp5Status,
      metric: dialParaCount ? `${taggedDialCount}/${dialParaCount} (${dialTagRatio}%)` : '无对白',
      target: '< 58%（留裸奔与打断）',
      advice: cp5Status === 'ok'
        ? '对话标签松紧有度，不显句句有戏。'
        : `${taggedDialCount}/${dialParaCount} 处对话带情绪或语调标签（${dialTagRatio}%），请删掉一半标签让对话裸奔，并保留至少 1 处打断、停顿或答非所问。`
    },
    {
      id: 'para_burstiness',
      num: 6,
      label: '网文短段呼吸',
      basis: '突发性',
      status: cp6Status,
      metric: `超百字 ${brickParaIndices.length} 段 · 连续长段 ${consecLongIndices.size} · 1行段 ${oneLineCount}`,
      target: '主力 15–65 字 · 极少 ≤95 字',
      advice: cp6Status === 'ok'
        ? `网文短段呼吸极佳（1行短段 ${oneLineCount} 个，无超百字砖块段与连续长段，最长 ${maxParaChars} 字）。`
        : `检出超百字偏长段 ${brickParaIndices.length} 段、连续长段 ${consecLongIndices.size} 处（最长 ${maxParaChars} 字）；请拆成 5–35 字一行短段与 36–65 字两行主力段，极少数长段封顶 95 字且绝不连续。`
    }
  ];

  // ===== 单章情节热力曲线贴合度扫描（把“偏平 / 偏急”失调拍的核心段自动抓进待精修） =====
  const rhythmAlignment = chapter ? analyzeChapterRhythmAlignment(chapter, paragraphs.join('\n')) : null;
  if (rhythmAlignment?.selectedParagraphs?.length) {
    for (const sel of rhythmAlignment.selectedParagraphs) {
      const wCurve = Math.min(4.8, 2.8 + Math.max(0, Math.abs(sel.diff) - 20) * 0.06);
      addParaExtraHit(sel.paraIndex, 'rhythm', sel.reason, wCurve);
    }
    if (rhythmAlignment.misalignedBeats.length) {
      overuseWarnings.push({
        term: `曲线失调拍(${rhythmAlignment.misalignedBeats.map((b) => b.name).join('/')})`,
        count: rhythmAlignment.misalignedBeats.length
      });
    }
  }

  // 汇总每段权重与检出段落列表
  const flaggedParagraphs = [];
  for (const ps of paraStates) {
    const { index, text, cleanLen, hits, weights } = ps;
    categoryWeights.cliche += weights.cliche;
    categoryWeights.preachy += weights.preachy;
    categoryWeights.connector += weights.connector;
    categoryWeights.parallel += weights.parallel;
    categoryWeights.telling += weights.telling;
    categoryWeights.rhythm += weights.rhythm;

    for (const h of hits) {
      categoryCounts[h.category] = (categoryCounts[h.category] || 0) + 1;
      if (h.start >= 0) {
        termFreq.set(h.term, (termFreq.get(h.term) || 0) + 1);
      }
    }

    const totalParaWeight = weights.cliche + weights.preachy + weights.connector + weights.parallel + weights.telling + weights.rhythm;
    if (totalParaWeight >= 2.2) {
      const spanHits = hits.filter((h) => h.start >= 0).sort((a, b) => a.start - b.start || b.end - a.end);
      const mergedSpans = [];
      for (const h of spanHits) {
        const last = mergedSpans[mergedSpans.length - 1];
        if (!last || h.start >= last.end) mergedSpans.push(h);
      }
      const notes = hits.filter((h) => h.start < 0);
      const tags = [...new Set(hits.map((h) => h.label))];
      const severity = totalParaWeight >= 7.5 || weights.preachy >= 4 ? '高' : totalParaWeight >= 4.2 ? '中' : '轻';
      flaggedParagraphs.push({
        index,
        text,
        charCount: cleanLen,
        riskScore: Math.round(totalParaWeight * 10) / 10,
        severity,
        tags,
        hits: [...mergedSpans, ...notes],
        terms: [...new Set(hits.map((h) => h.term))].slice(0, 6)
      });
    }
  }

  // Chapter-wide AI filler-word overuse detection (e.g. 仿佛/一丝/一抹/瞬间 appearing excessively)
  const fullText = paragraphs.join('\n');
  const overuseGroups = [
    { label: '仿佛/如同', rx: /仿佛|如同|犹如/g, threshold: 4, perExtra: 1.6 },
    { label: '一丝/一抹', rx: /一丝|一抹/g, threshold: 4, perExtra: 1.8 },
    { label: '瞬间/顿时', rx: /瞬间|顿时/g, threshold: 5, perExtra: 1.4 },
    { label: '微微/缓缓', rx: /微微|缓缓/g, threshold: 5, perExtra: 1.4 }
  ];
  for (const grp of overuseGroups) {
    const cnt = (fullText.match(grp.rx) || []).length;
    if (cnt >= grp.threshold) {
      categoryWeights.cliche += (cnt - grp.threshold + 1) * grp.perExtra;
      overuseWarnings.push({ term: grp.label, count: cnt });
    }
  }

  // Chapter-level sentence burstiness & dialogue stats
  const avgSentenceLen = allSentences.length
    ? Math.round((allSentences.reduce((a, b) => a + b, 0) / allSentences.length) * 10) / 10
    : 0;
  const burstiness = Math.round(stdDev(allSentences) * 10) / 10;
  const dialogueRatio = totalChars ? Math.round((dialogueChars / totalChars) * 100) : 0;

  // Rhythm chapter-level penalty if overall sentence burstiness is flat (< 8.5 on a long chapter)
  const kScale = Math.max(0.8, totalChars / 1000);
  if (totalChars >= 600 && burstiness > 0 && burstiness < 8.5) {
    categoryWeights.rhythm += (8.5 - burstiness) * 1.8;
  }

  const dimScore = (cat, mult) => Math.max(15, Math.min(100, Math.round(100 - (categoryWeights[cat] / kScale) * mult)));
  const dimensions = [
    { ...DEAI_CATEGORIES.cliche, score: dimScore('cliche', 4.8), count: categoryCounts.cliche },
    { ...DEAI_CATEGORIES.preachy, score: dimScore('preachy', 7.5), count: categoryCounts.preachy },
    { ...DEAI_CATEGORIES.connector, score: dimScore('connector', 6.5), count: categoryCounts.connector },
    { ...DEAI_CATEGORIES.parallel, score: dimScore('parallel', 6.0), count: categoryCounts.parallel },
    { ...DEAI_CATEGORIES.telling, score: dimScore('telling', 6.0), count: categoryCounts.telling },
    { ...DEAI_CATEGORIES.rhythm, score: dimScore('rhythm', 5.0), count: categoryCounts.rhythm }
  ];

  // Weighted overall Human Score (0 - 100)
  const totalDensityPenalty =
    (categoryWeights.cliche * 1.55 +
      categoryWeights.preachy * 2.3 +
      categoryWeights.connector * 1.8 +
      categoryWeights.parallel * 1.65 +
      categoryWeights.telling * 1.7 +
      categoryWeights.rhythm * 1.25) / kScale;

  const humanScore = Math.max(18, Math.min(100, Math.round(100 - totalDensityPenalty * 1.8)));
  const grade = humanScore >= 86 ? '人味十足' : humanScore >= 72 ? '偶有痕迹' : humanScore >= 56 ? 'AI味偏重' : '重度模板腔';
  const tone = humanScore >= 86 ? 'mint' : humanScore >= 72 ? 'blue' : humanScore >= 56 ? 'amber' : 'pink';

  const topTerms = [...termFreq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([term, count]) => ({ term, count }));

  const duplicatePairs = findDuplicateParagraphPairs(paragraphs);

  return {
    empty: false,
    humanScore,
    grade,
    tone,
    totalChars,
    paragraphCount: paragraphs.length,
    dimensions,
    flaggedParagraphs,
    topTerms,
    overuseWarnings,
    checkpoints,
    rhythmAlignment,
    duplicatePairs,
    stats: {
      avgSentenceLen,
      burstiness,
      dialogueRatio,
      flaggedCount: flaggedParagraphs.length,
      highRiskCount: flaggedParagraphs.filter((p) => p.severity === '高').length,
      failedCheckpoints: checkpoints.filter((c) => c.status === 'bad').length,
      curveMismatchBeats: rhythmAlignment?.misalignedBeats?.length || 0,
      duplicatePairCount: duplicatePairs.length
    }
  };
}

export function summarizeFailedCheckpoints(report = null) {
  if (!report || !Array.isArray(report.checkpoints)) return [];
  return report.checkpoints
    .filter((cp) => cp.status === 'bad' || cp.status === 'warn')
    .map((cp) => `卡点${cp.num}·${cp.label}（${cp.metric}）：${cp.advice}`);
}

export function highlightDeAiParagraphHTML(text = '', hits = [], escapeFn) {
  const esc = escapeFn || ((s) => String(s));
  const spans = (hits || []).filter((h) => h.start >= 0 && h.end > h.start).sort((a, b) => a.start - b.start);
  if (!spans.length) return esc(text);
  let cursor = 0;
  let out = '';
  for (const h of spans) {
    if (h.start < cursor) continue;
    out += esc(text.slice(cursor, h.start));
    out += `<mark class="deai-hit is-${esc(h.category)}" title="${esc(h.label)}">${esc(text.slice(h.start, h.end))}</mark>`;
    cursor = h.end;
  }
  out += esc(text.slice(cursor));
  return out;
}

export function extractBookHumanSamples(book, excludeChapterId = '', maxChars = 650) {
  const candidates = [];
  for (const ch of (book?.chapters || [])) {
    if (!ch || ch.id === excludeChapterId) continue;
    const st = getChapterDeAiStatus(ch);
    if (!st.written || st.empty || st.humanScore < 90) continue;
    const paras = splitProseParagraphs(stripHtmlFast(ch.html || ''));
    for (const p of paras) {
      const len = p.replace(/\s/g, '').length;
      if (len >= 55 && len <= 190 && !analyzeChapterDeAi(p).flaggedParagraphs.length) {
        candidates.push(p);
        if (candidates.length >= 6) break;
      }
    }
    if (candidates.length >= 6) break;
  }
  let out = '';
  for (const p of candidates) {
    if (out.length + p.length + 2 > maxChars) break;
    out += (out ? '\n\n' : '') + p;
  }
  return out;
}

export const DEAI_INTENSITIES = [
  {
    id: 'light',
    label: '轻度（保骨去刺）',
    short: '轻',
    desc: '只清除最刺眼的 AI 套话、情绪直述、过度工整与笔误；保留原句式和段落，改动最小。'
  },
  {
    id: 'medium',
    label: '中度（四律+小说七专项 · 推荐）',
    short: '中',
    desc: '套用意外感/呼吸感/信息差/个人痕迹四律与对话/情绪/感官/信息/节奏/开尾/语言七大规则，自然嵌入指纹卡个人癖好。'
  },
  {
    id: 'deep',
    label: '深度（重塑节奏与留白）',
    short: '深',
    desc: '在中度基础上彻底打碎原句骨架、统一单视角、删净过度解释与全知旁白、重排信息顺序，情节与人设绝不改动。'
  }
];

export function normalizeDeAiIntensity(value = 'medium') {
  return ['light', 'medium', 'deep'].includes(value) ? value : 'medium';
}

export function styleFingerprintPrompt() {
  return [
    '你是资深中文小说文本分析编辑。请从作者提供的真人样段（或风格访谈回答）中，提取一份【小说风格指纹卡】，用于锁定后续所有章节去 AI 味改写的唯一风格标准。',
    '请严格按以下 8 个维度提炼，每项都必须【摘录样段中的原句或原词作为证据】，绝不套用“全网平均文风”或空泛形容：',
    '1. 句长节奏：平均句长偏短/中/长？长短句如何交错？有没有独句成段？（摘 2 句原句）',
    '2. 高频词 / 专属词：反复出现的口头词、动词偏好、别人少用的说法（列 5～8 个）',
    '3. 连接词习惯：常用什么承接？（如“于是 / 说白了 / 后来 / 反正 / 偏偏”，列 3～5 个）',
    '4. 标点癖好：爱用破折号、省略号、还是句号断得干脆？（摘 1 句）',
    '5. 情绪表达：直说感受，还是用具体动作/物件/沉默带出？（摘 1 句）',
    '6. 信息投喂：交代得满，还是留半张地图让读者自己补？（摘 1 处）',
    '7. 个人癖好：反复出现、看似无剧情功能但极其真实的小细节（列 2～3 个，如“写雨必提雨砸伞面的声”“写紧张必写指腹磨袖口”）',
    '8. 绝对避免项：样本里从没出现或作者讨厌的表达（列 3～5 个）',
    '',
    '【输出格式】：直接输出清晰精炼的中文 Markdown 风格指纹卡（总字数 450～850 字），不要客套话。'
  ].join('\n');
}

export function deAiParagraphPrompt({ writingStyle = null, genre = '', bookStyle = '', humanSample = '', fingerprint = '', intensity = 'medium' } = {}) {
  const mode = normalizeDeAiIntensity(intensity);
  const styleBlock = writingStyle?.name
    ? `【目标文风参考：${writingStyle.name}】\n${writingStyle.summary || ''}\n${(writingStyle.note || '').slice(0, 500)}`
    : (bookStyle ? `【本书既定文风】${bookStyle}` : '【目标文风】让文字带上“某个具体的人在写”的质感，连贯自然，不是修辞展示。');
  const fpText = String(fingerprint || '').trim().slice(0, 1400);
  const sampleText = String(humanSample || writingStyle?.sample || '').trim().slice(0, 650);
  const dnaBlock = fpText
    ? `【本书已锁定的风格指纹卡（唯一最高风格标准！先模仿指纹卡再动笔，指纹卡没禁止的不要擅自加规矩）】：\n${fpText}`
    : (sampleText
      ? `【作者真人样段 DNA（极重要！请贴近以下真人笔法、句长节奏与口语习惯，不要套用全网平均文风，绝不可照抄剧情）】：\n${sampleText}`
      : '');

  const intensityBlock = mode === 'light'
    ? '【当前改写强度：轻度（保骨去刺）】优先清理最刺眼的 AI 腔与统计卡点（“没X”刷屏、连续独句、情绪打包、过度工整排比、明显错字），尽量保留原句式和段落结构，宁可少改，不要改坏。'
    : mode === 'deep'
      ? '【当前改写强度：深度（重塑节奏与留白）】彻底打碎原句主谓骨架与因果语序，按六大 AIGC 检测卡点逐项破除统计特征，重做句长与段长落差、固定单一视角、砍除全知旁白与过度复盘，自然嵌入个人癖好与活人毛边，同时情节/人设铁律绝不破。'
      : '【当前改写强度：中度（检测六卡点 + 小说七专项 · 默认）】按底层三判据（困惑度/突发性/模式化）与六大通用检测卡点精准下刀，叠加小说七大专项规则，命中才改，自然嵌入风格指纹卡/真人样段的个人癖好与活人毛边。';

  return [
    '你是一名资深中文网文编辑，精通 AIGC 检测器（朱雀等）的底层判分逻辑。任务是把待改段落改出“某个具体的人在写”的真实质感，同时绝不破坏原作。',
    '【铁律】：',
    '1. 只改表达层：情节、人物关系、伏笔、世界观、时间线、人名、称谓、对话含义、物件与关键信息 100% 一律不动！不新增设定、不新增人物、不删减事件；视角与时态保持不变。',
    '2. 人味不是删出来的：改完必须留住活人该有的“毛边”与口语呼吸，不要为了迎合检测把句子磨得光秃秃、四不像；有风格指纹卡/作者真人样段时优先贴近作者本人用词习惯，绝不套用“全网平均文风”。',
    intensityBlock,
    styleBlock,
    dnaBlock,
    genre ? `【作品题材】${genre}` : '',
    '',
    '【底层三判据 × 六大 AIGC 通用检测卡点（命中即改，重点参考上下文中的 chapterCheckpoints 实测超标项）】：',
    '- 底层三判据：困惑度（避开模型高概率“标准答案”词）、突发性（句长与段长忽长忽短不匀速）、模式化（打碎同一句模的高频自我复刻）。',
    '1. 卡点1·超短感叹连刷（突发性）：完全鼓励爆款网文的半行/1行轻快短段（5–35字，单句动作/心声/对白独立成段）；仅避免连续 4 段以上全是四五字空洞感叹。',
    '2. 卡点2·“没X”否定句式刷屏（模式化）：“没答/没看/没出声/没回头/没应声/没动/没松手”等句模全章最多留 2 处，其余换成具体物理动作、沉默时长或直接删（如“她没答”→“她把脸偏开”；“没松手”→“那只手还箍在她后腰”）。',
    '3. 卡点3·情绪打包成名词再解释（困惑度）：“透着股X的无奈/笼着一层X的倦/那股森然/说不清的荒唐/羞愤从嗓子眼烧到指尖”全章 ≤1 处；直接删掉情绪名词，只留能拍出来的物理表现（动作/触感/表情），不替读者抒情。',
    '4. 卡点4·单一语义场扎堆（困惑度）：不要通篇围着同一组感觉词（冷热/软硬/明暗/湿干/香臭）高频打转；若本章已出现语义场扎堆，把本段一半同组词换成听觉/嗅觉/味觉等其他感官通道或具体物件。',
    '5. 卡点5·对话全带情绪标签（模式化+困惑度）：严禁句句对话都配“他说，嗓子有点哑/低喝/语调很平/额角青筋跳”式戏精标签；删掉一半标签让对话裸奔，允许说半截、被打断、答非所问与自然语气词（嗯/行吧/啧）。',
    '6. 卡点6·爆款网文短段呼吸（最高优先级排版硬规！）：',
    '   - 严格压低单段字数，严禁写百字以上大段，更严禁连续两段都是偏长段！',
    '   - 参考主流网文阅读节奏：约一半段落只需半行到 1 行字（5–35 字，一个动作、一句心里话、一句对白或一眼画面直接换行成段）；主力段控制在 1.5–2 行（36–65 字，1–2 句话）；极少数需要交代前情/连贯动作的长段最多 3–4 行（66–95 字封顶，绝不超过 95 字且绝不连续出现）！',
    '   - 只要待改原段超过 90 字，或上一段已超过 70 字，改写时必须顺手用换行拆分成 2–4 个轻快短段（10–35 字短段与 40–65 字主力段交替错落），情节细节 100% 保留不缩水！',
    '',
    '【单章情节热力曲线换档硬指令（治“节奏呆板”的核心！）】：',
    '- 若上下文提供 rhythmTarget（尤其标注了“本拍写平了”或“本拍写急了”的落差纠偏指令），必须把它当成最高优先级的节奏改造指令：',
    '  * 本拍写平了（目标 L4/L5 而实写偏低）：果断砍掉拖沓环境修饰与冗余心理过渡，把长平句切碎为短促动作句与高频交锋，拉出紧绷推进感与反转冲击；',
    '  * 本拍写急了（目标 L1/L2 而实写偏高）：刻意放缓语速，合并细碎短句为舒展呼吸句，补回具体感官白描（气味/声响/光线/触感）与沉默留白，为后续爆点蓄力。',
    '',
    '【小说专项细则（逐项扫描，命中才改）】：',
    '- 情绪与反应：严禁“咬唇+攥拳+喉头滚动”三连套路；保留重大转折里的矛盾感、荒唐杂念或克制压抑。',
    '- 信息与视角：不提前解释伏笔；删掉“他想起了……原来……”式即时复盘与“只会让……任何一丁点都会成为……”式议论文推演；视角牢牢钉死单人，严禁“他不知道的是”类全知旁白。',
    '- 开头与结尾：章首段（isChapterStart）前几句必须抓人、删空泛背景天气开场；章尾段（isChapterEnd）落脚在具体动作或画面，绝不落感慨升华、命运齿轮或装酷对仗尾句（如“他是假面，你也是”）。',
    '- 语言层：形容词一次只用一个（禁“XX而YY的”）；四字格一段 ≤1 个；拔除破折号否定对比（“——那不是……也不是……”）、“不像是……倒像是……”、翻译腔与“仿佛在诉说着”。',
    '',
    '【必须保留的四大“人味锚点”（改写时绝不可误删）】：',
    '① 感官细节具体化（具体的气味、触感、味道如“铁锈味”“吞气刮得慌”务必保留并强化）；',
    '② 对话区分度（遮住名字能分辨是谁在说，保留口音、方言与刻意用法）；',
    '③ 克制表达（人物不哭不闹、把情绪压回去的留白处理务必保留）；',
    '④ 个人化选择（作者指纹卡/真人样段里的专属小癖好与鲜活毛边自然嵌入，绝不硬贴）。',
    '',
    '【执行顺序与出声自检】：先砍纯统计卡点（连续独句、“没X”刷屏）→ 再拆情绪打包、分散扎堆语义场、删半数对话标签 → 再依本章热力节奏拉开长短句/段长落差 → 确认四大“人味锚点”与情节伏笔零丢失，内心出声朗读无卡壳、无播音腔，字数控制在原段 75%–125%。',
    '【铁打输出红线（严禁重复！）】：',
    '1. 只改写 <<<待改写原文>>> 里的那一段，改完直接输出替换后的纯中文小说正文！',
    '2. 严禁在输出里夹带、复述或改写「前文衔接参考」「后文衔接参考」！',
    '3. 严禁把“改前原文 + 改后新版”一起输出，也严禁输出两遍相同意思的段落！',
    '4. 严禁输出“改写后：”“改动说明：”引号包裹或任何 Markdown 标记！'
  ].filter(Boolean).join('\n');
}

function edgeSnippet(text = '', fromEnd = false, maxLen = 46) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return fromEnd ? `…${clean.slice(-maxLen)}` : `${clean.slice(0, maxLen)}…`;
}

export function deAiParagraphContext({ paragraph, prevParagraph = '', nextParagraph = '', issues = [], chapterCheckpoints = [], bookTitle = '', chapterTitle = '', isChapterStart = false, isChapterEnd = false, rhythmCue = '' } = {}) {
  const posText = isChapterStart
    ? '章首段落（开头须抓人，忌空泛背景）'
    : isChapterEnd
      ? '章尾段落（须落在动作或画面，忌感慨升华）'
      : '章中段落';
  const prevPeek = edgeSnippet(prevParagraph, true, 46);
  const nextPeek = edgeSnippet(nextParagraph, false, 46);
  const paraCleanLen = String(paragraph || '').replace(/\s/g, '').length;
  const prevCleanLen = String(prevParagraph || '').replace(/\s/g, '').length;
  const layoutNotes = [];
  if (paraCleanLen >= 90) {
    layoutNotes.push(`待改原段字数偏多（${paraCleanLen}字），请按爆款网文节奏用换行拆分成 2–4 个轻快短段（多用 10–35 字一行短段与 40–65 字两行主力段，单段严禁超过 95 字，情节细节完整保留）`);
  }
  if (prevCleanLen >= 70) {
    layoutNotes.push(`上一段已偏长（${prevCleanLen}字），本段严禁再写长段，请用 10–55 字短段自然换行落地`);
  }
  return [
    `【作品与位置】《${bookTitle || '未命名'}》 · ${chapterTitle || ''} · ${posText}`,
    rhythmCue ? `【本段热力曲线目标（最高优先级）】${rhythmCue}` : '',
    layoutNotes.length ? `【本段排版硬要求】${layoutNotes.join('；')}` : '',
    chapterCheckpoints?.length ? `【本章实测超标卡点】\n${chapterCheckpoints.map((c) => `- ${c}`).join('\n')}` : '',
    issues?.length ? `【本段检出问题】${issues.join('；')}` : '',
    prevPeek ? `【前文衔接参考（仅看语气衔接，绝对禁止在输出中复述或改写！）】${prevPeek}` : '',
    nextPeek ? `【后文衔接参考（仅看语气衔接，绝对禁止在输出中复述或改写！）】${nextPeek}` : '',
    '<<<待改写原文（只改写并只输出这一段的改后版本）>>>',
    String(paragraph || '').trim(),
    '<<<待改写原文结束>>>'
  ].filter(Boolean).join('\n\n');
}

export function textBigramSimilarity(a = '', b = '') {
  const norm = (s) => String(s || '').replace(/[\s，。！？、；：“”‘’「」『』（）()—…·,.!?;:'"\-]/g, '');
  const sa = norm(a);
  const sb = norm(b);
  if (!sa || !sb) return 0;
  if (sa === sb) return 1;
  if (sa.length < 4 || sb.length < 4) return 0;
  const setA = new Set();
  for (let i = 0; i < sa.length - 1; i++) setA.add(sa.slice(i, i + 2));
  const setB = new Set();
  for (let i = 0; i < sb.length - 1; i++) setB.add(sb.slice(i, i + 2));
  let inter = 0;
  for (const bg of setA) if (setB.has(bg)) inter += 1;
  return inter / Math.max(1, Math.min(setA.size, setB.size));
}

export function cleanDeAiReply(raw = '') {
  let s = String(raw || '')
    .replace(/^```[\w-]*\s*\n?/gm, '')
    .replace(/\n?```$/gm, '')
    .replace(/<<<[^>]*>>>/g, '')
    .trim();
  // 若模型误输出了「原文：…\n改写后：…」，直接截断丢弃前段原文，只保留改写后正文
  const rewriteMarker = s.match(/(?:^|\n)\s*(?:改写后|修改后|精修后|精修版|润色后|改后|去\s*AI\s*味版)[：:\s]+/);
  if (rewriteMarker && typeof rewriteMarker.index === 'number') {
    const after = s.slice(rewriteMarker.index + rewriteMarker[0].length).trim();
    if (after.length >= 8) s = after;
  }
  // 若模型末尾附带了「改动说明 / 修改说明」，裁掉说明块
  const noteMarker = s.match(/\n\s*(?:#{1,3}\s*)?(?:改动说明|修改说明|改写说明|优化说明|自检清单)[：:\s]*\n?/);
  if (noteMarker && typeof noteMarker.index === 'number' && noteMarker.index > 10) {
    s = s.slice(0, noteMarker.index).trim();
  }
  return s
    .replace(/^(?:改写后|修改后|精修版|润色后|去\s*AI\s*味版)[：:\s]*/i, '')
    .trim();
}

export function sanitizeDeAiReplacement({ raw = '', original = '', prevParagraph = '', nextParagraph = '' } = {}) {
  const cleaned = cleanDeAiReply(raw);
  let paras = splitProseParagraphs(cleaned);
  if (!paras.length) return [];

  const origClean = String(original || '').trim();
  const prevClean = String(prevParagraph || '').trim();
  const nextClean = String(nextParagraph || '').trim();

  // 1. 剥离模型误复读/误改写的前文衔接段
  while (paras.length > 1 && prevClean) {
    const simPrev = textBigramSimilarity(paras[0], prevClean);
    const simOrig = origClean ? textBigramSimilarity(paras[0], origClean) : 0;
    if (simPrev >= 0.44 && simPrev > simOrig + 0.06) {
      paras.shift();
    } else {
      break;
    }
  }

  // 2. 剥离模型误复读/误改写的后文衔接段
  while (paras.length > 1 && nextClean) {
    const last = paras[paras.length - 1];
    const simNext = textBigramSimilarity(last, nextClean);
    const simOrig = origClean ? textBigramSimilarity(last, origClean) : 0;
    if (simNext >= 0.44 && simNext > simOrig + 0.06) {
      paras.pop();
    } else {
      break;
    }
  }

  // 3. 剥离模型“把原段和改写段同时输出”的双份残留
  if (paras.length >= 2 && origClean) {
    const first = paras[0];
    const restText = paras.slice(1).join('');
    const simFirstOrig = textBigramSimilarity(first, origClean);
    const simRestOrig = textBigramSimilarity(restText, origClean);
    if ((simFirstOrig >= 0.78 && restText.length >= 12) || (simFirstOrig >= 0.62 && simRestOrig >= 0.25)) {
      paras.shift();
    } else {
      const last = paras[paras.length - 1];
      const headText = paras.slice(0, -1).join('');
      const simLastOrig = textBigramSimilarity(last, origClean);
      const simHeadOrig = textBigramSimilarity(headText, origClean);
      if ((simLastOrig >= 0.78 && headText.length >= 12) || (simLastOrig >= 0.62 && simHeadOrig >= 0.25)) {
        paras.pop();
      }
    }
  }

  // 4. 若模型一次性输出了两段高度相似的改写版本（自我复读），只保留后面那版精修稿
  const deduped = [];
  for (const p of paras) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.min(prev.length, p.length) >= 18 && textBigramSimilarity(prev, p) >= 0.50) {
      deduped[deduped.length - 1] = p;
    } else {
      deduped.push(p);
    }
  }
  paras = deduped;

  // 5. 最终兜底：若整条输出其实只是复读了前一段或后一段（与待改原段无关），宁可拒收保留原段，绝不制造重复！
  if (paras.length === 1) {
    const only = paras[0];
    const simOrig = origClean ? textBigramSimilarity(only, origClean) : 0;
    if (prevClean && textBigramSimilarity(only, prevClean) >= 0.55 && simOrig < 0.35) return [];
    if (nextClean && textBigramSimilarity(only, nextClean) >= 0.55 && simOrig < 0.35) return [];
  }

  return paras;
}

export function findDuplicateParagraphPairs(input = '') {
  const paras = Array.isArray(input) ? input : splitProseParagraphs(input);
  if (paras.length < 2) return [];
  const pairs = [];
  const usedAsDup = new Set();
  for (let i = 0; i < paras.length; i++) {
    if (usedAsDup.has(i)) continue;
    for (let j = i + 1; j < Math.min(paras.length, i + 5); j++) {
      if (usedAsDup.has(j)) continue;
      const a = paras[i];
      const b = paras[j];
      const minLen = Math.min(a.length, b.length);
      if (minLen < 12) continue;
      const sim = textBigramSimilarity(a, b);
      const isExact = sim >= 0.98 && minLen >= 12;
      const isNearDup = sim >= 0.48 && minLen >= 22;
      if (!isExact && !isNearDup) continue;
      // 判断哪一段更像待删的旧版/重复段：完全一致删后段；改写残留保留人味分更高（或较新后段）
      let recommendDelete = isExact ? j : i;
      if (!isExact) {
        const sA = quickParagraphAiRisk(a);
        const sB = quickParagraphAiRisk(b);
        recommendDelete = sA >= sB ? i : j;
      }
      pairs.push({
        firstIndex: i,
        secondIndex: j,
        similarity: Math.round(sim * 100),
        exact: isExact,
        recommendDelete,
        firstExcerpt: a.slice(0, 72),
        secondExcerpt: b.slice(0, 72)
      });
      usedAsDup.add(recommendDelete);
      break;
    }
  }
  return pairs;
}

function quickParagraphAiRisk(text = '') {
  let w = 0;
  const dummy = [];
  w += runRulesOnParagraph(text, 'cliche', CLICHE_RULES, dummy);
  w += runRulesOnParagraph(text, 'preachy', PREACHY_RULES, dummy);
  w += runRulesOnParagraph(text, 'connector', CONNECTOR_RULES, dummy);
  w += runRulesOnParagraph(text, 'parallel', PARALLEL_RULES, dummy);
  w += runRulesOnParagraph(text, 'telling', TELLING_RULES, dummy);
  return w;
}

const chapterDeAiSummaryCache = new Map();

function stripHtmlFast(markup = '') {
  return String(markup || '')
    .replace(/<\/(?:p|div|li|blockquote|h[1-6])>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
}

export const ZHUQUE_WEB_URL = 'https://matrix.tencent.com/ai-detect/';

export function defaultZhuqueConfig(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    endpoint: String(src.endpoint || '').trim(),
    textField: String(src.textField || 'text').trim() || 'text',
    authHeader: String(src.authHeader || 'Authorization').trim() || 'Authorization',
    authPrefix: typeof src.authPrefix === 'string' ? src.authPrefix : 'Bearer '
  };
}

function hashStringFast(str = '') {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function chapterTextFingerprint(htmlStr = '') {
  const s = String(htmlStr || '');
  return `${s.length}:${hashStringFast(s)}`;
}

export function invalidateChapterDeAiCache(chapterId = '') {
  if (chapterId) chapterDeAiSummaryCache.delete(chapterId);
  else chapterDeAiSummaryCache.clear();
}

export function normalizeSavedZhuqueCheck(z) {
  if (!z || typeof z !== 'object') return null;
  let humanPct = typeof z.humanProbability === 'number' ? z.humanProbability : null;
  let suspectedPct = typeof z.suspectedProbability === 'number' ? z.suspectedProbability : null;
  let aiPct = typeof z.aiProbability === 'number' ? z.aiProbability : null;
  // Auto-heal older saved records where aiProbability erroneously summed suspected(label 1) + ai(label 2)
  if (humanPct !== null && suspectedPct !== null && aiPct !== null && (humanPct + suspectedPct + aiPct) > 105) {
    aiPct = Math.round(Math.max(0, 100 - humanPct - suspectedPct) * 10) / 10;
  }
  return { ...z, humanProbability: humanPct, suspectedProbability: suspectedPct, aiProbability: aiPct };
}

export function zhuqueCompositeHumanScore(z) {
  const nz = normalizeSavedZhuqueCheck(z);
  if (!nz) return null;
  const h = typeof nz.humanProbability === 'number' ? nz.humanProbability : 0;
  const s = typeof nz.suspectedProbability === 'number' ? nz.suspectedProbability : 0;
  // Full credit for label-0 (人工特征), 55% partial credit for label-1 (疑似AI灰区), 0% for label-2 (明确AI特征)
  return Math.max(0, Math.min(100, Math.round(h + s * 0.55)));
}

export function getFreshZhuqueCheck(chapter) {
  const z = normalizeSavedZhuqueCheck(chapter?.zhuqueCheck);
  if (!z || typeof z.humanProbability !== 'number') return null;
  if (z.fingerprint !== chapterTextFingerprint(chapter?.html || '')) return null;
  return z;
}

export function getEffectiveChapterHumanScore(chapter, localReport = null) {
  const localScore = localReport ? localReport.humanScore : getChapterDeAiStatus(chapter, { ignoreZhuque: true }).humanScore;
  const freshZ = getFreshZhuqueCheck(chapter);
  if (!freshZ) {
    const grade = localScore >= 86 ? '人味十足' : localScore >= 72 ? '偶有痕迹' : localScore >= 56 ? 'AI味偏重' : '重度模板腔';
    const tone = localScore >= 86 ? 'mint' : localScore >= 72 ? 'blue' : localScore >= 56 ? 'amber' : 'pink';
    return { score: localScore, localScore, zhuqueHuman: null, zhuqueSuspected: null, zhuqueAi: null, fromZhuque: false, grade, tone };
  }
  const zScore = zhuqueCompositeHumanScore(freshZ);
  const score = Math.min(localScore, zScore);
  const aiOnly = typeof freshZ.aiProbability === 'number' ? freshZ.aiProbability : 0;
  const grade = aiOnly >= 50
    ? '朱雀AI特征偏高'
    : aiOnly >= 20
      ? '朱雀含部分AI特征'
      : score >= 86
        ? '朱雀通过 · 人味十足'
        : '朱雀疑似AI偏高（灰区）';
  const tone = aiOnly >= 50 ? 'pink' : score >= 86 ? 'mint' : score >= 56 ? 'blue' : 'amber';
  return {
    score,
    localScore,
    zhuqueHuman: freshZ.humanProbability,
    zhuqueSuspected: freshZ.suspectedProbability,
    zhuqueAi: aiOnly,
    fromZhuque: true,
    grade,
    tone
  };
}

export function getChapterDeAiStatus(chapter, { ignoreZhuque = false } = {}) {
  const htmlStr = String(chapter?.html || '');
  const id = chapter?.id || '';
  const freshZ = ignoreZhuque ? null : getFreshZhuqueCheck(chapter);
  const zComp = freshZ ? zhuqueCompositeHumanScore(freshZ) : null;
  const zSig = freshZ ? `:z${zComp}_${Math.round(freshZ.aiProbability || 0)}` : '';
  const curveSig = chapter ? `:r${getChapterRhythmCurve(chapter).map((p) => p.value).join(',')}` : '';
  const sig = `${id}:${htmlStr.length}:${hashStringFast(htmlStr)}${zSig}${curveSig}`;
  const cached = id ? chapterDeAiSummaryCache.get(id) : null;
  if (cached && cached.sig === sig) return cached.status;

  const text = stripHtmlFast(htmlStr);
  const chars = text.replace(/\s/g, '').length;
  let status;
  if (chars < 30) {
    status = {
      written: chars > 0,
      empty: true,
      humanScore: 100,
      localScore: 100,
      grade: chars > 0 ? '字数过短' : '待写正文',
      tone: 'muted',
      dotClass: chars > 0 ? 'mint written' : 'muted',
      dotLabel: chars > 0 ? '已写正文' : '待写正文',
      flaggedCount: 0,
      fromZhuque: false
    };
  } else {
    const r = analyzeChapterDeAi(text, { chapter });
    const effective = freshZ ? Math.min(r.humanScore, zComp) : r.humanScore;
    const aiOnly = freshZ ? (freshZ.aiProbability || 0) : 0;
    const dotClass = (freshZ && aiOnly >= 50)
      ? 'deai-severe'
      : effective >= 86
        ? 'mint written'
        : effective >= 72
          ? 'deai-mild'
          : effective >= 56
            ? 'deai-warn'
            : 'deai-severe';
    const grade = freshZ
      ? (aiOnly >= 50 ? '朱雀AI特征偏高' : aiOnly >= 20 ? '朱雀含AI特征' : effective >= 86 ? '朱雀通过' : '朱雀疑似AI灰区')
      : r.grade;
    const tone = (freshZ && aiOnly >= 50) ? 'pink' : effective >= 86 ? 'mint' : effective >= 72 ? 'blue' : effective >= 56 ? 'amber' : 'pink';
    const dotLabel = freshZ
      ? `朱雀实测：人工 ${freshZ.humanProbability}% · 疑似AI ${freshZ.suspectedProbability ?? 0}% · AI特征 ${aiOnly}%（本地 ${r.humanScore} 分）`
      : `人味指数 ${r.humanScore} 分（${r.grade}${r.stats.flaggedCount ? ` · 检出 ${r.stats.flaggedCount} 段` : ''}）`;
    status = {
      written: true,
      empty: false,
      humanScore: effective,
      localScore: r.humanScore,
      grade,
      tone,
      dotClass,
      dotLabel,
      flaggedCount: r.stats.flaggedCount,
      fromZhuque: Boolean(freshZ)
    };
  }
  if (id && !ignoreZhuque) {
    if (chapterDeAiSummaryCache.size > 1500) chapterDeAiSummaryCache.delete(chapterDeAiSummaryCache.keys().next().value);
    chapterDeAiSummaryCache.set(id, { sig, status });
  }
  return status;
}

// ── 单章情节高低热力曲线引擎（5 级热力色阶 × 5 节拍可拖拽节奏控制） ──────────────────
export const RHYTHM_LEVELS = [
  {
    id: 'L1',
    name: '静水留白',
    min: 0,
    max: 20,
    color: '#38a3b8',
    proseCue: '句长偏舒缓（20–35字为主），多具体非视觉感官白描（气味/声响/触感），低对白密度，给读者留出喘息与空间感'
  },
  {
    id: 'L2',
    name: '暗流铺垫',
    min: 21,
    max: 40,
    color: '#2fa980',
    proseCue: '中长句自然交替，藏一半信息不点破，穿插试探性短对白与潜台词微动作'
  },
  {
    id: 'L3',
    name: '升温交锋',
    min: 41,
    max: 60,
    color: '#d49b1a',
    proseCue: '长短句反差拉大，对话节奏加快，允许打断、说半截与机锋对撞，动作推进紧凑'
  },
  {
    id: 'L4',
    name: '紧绷反转',
    min: 61,
    max: 80,
    color: '#e87522',
    proseCue: '短句急促（6–15字为主）并穿插独句成段，高动作/对话密度，砍掉冗余环境描写与心理废话'
  },
  {
    id: 'L5',
    name: '爆点断崖',
    min: 81,
    max: 100,
    color: '#dc4658',
    proseCue: '极短碎句（3–10字）密集爆发 + 独句顿挫，情绪或反转一刀劈落，结尾定格在画面/动作上，严禁说教升华'
  }
];

export const RHYTHM_BEATS = [
  { id: 'start', name: '起势', range: '0%–15%', span: [0, 0.15], hint: '开篇前三句钩' },
  { id: 'undercurrent', name: '暗涌', range: '15%–40%', span: [0.15, 0.40], hint: '铺垫与试探' },
  { id: 'clash', name: '交锋', range: '40%–65%', span: [0.40, 0.65], hint: '冲突升级' },
  { id: 'climax', name: '爆点', range: '65%–88%', span: [0.65, 0.88], hint: '高潮/反转' },
  { id: 'hook', name: '落钩', range: '88%–100%', span: [0.88, 1.0], hint: '画面收束/断崖钩' }
];

export const RHYTHM_PRESETS = [
  { id: 'classic', name: '蓄力爆点', values: [34, 46, 66, 90, 74], desc: '稳起蓄力 → 中段升温 → 强反转冲顶 → 留钩收尾' },
  { id: 'hook3', name: '黄金三句高开', values: [78, 34, 58, 92, 82], desc: '开篇直抛危机抓人 → 回落铺暗流 → 二次爆破' },
  { id: 'double', name: '双浪拉扯压迫', values: [44, 74, 28, 94, 76], desc: '先小爆 → 骤冷喘息留白 → 终极大反转' },
  { id: 'suspense', name: '暗流冷钩悬疑', values: [24, 36, 48, 64, 88], desc: '全程低气压蓄闷 → 章尾一刀冷钩陡拉' }
];

export function rhythmLevelForValue(value = 50) {
  const v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return RHYTHM_LEVELS.find((lvl) => v >= lvl.min && v <= lvl.max) || RHYTHM_LEVELS[2];
}

function scoreOutlineSegmentHeat(text = '', base = 50) {
  const s = String(text || '');
  if (!s.trim()) return base;
  const highHits = (s.match(/杀|血|死|逃|撞破|逼宫|反转|撕破|怒|砸|夺|险|惊|崩|炸|冷笑|掐|拔刀|揭穿|失控|危机|绝境|暗算|对峙|钩子|断崖|质问|翻脸|摊牌/g) || []).length;
  const midHits = (s.match(/试探|暗中|查|疑|隐|瞒|算计|布局|博弈|争|拦|压|逼|防|密谋|盘问|周旋|冷眼/g) || []).length;
  const calmHits = (s.match(/清晨|午后|茶|休整|日常|养伤|安静|静坐|闲聊|回房|入睡|散步|景|回忆/g) || []).length;
  const delta = highHits * 11 + midHits * 4.5 - calmHits * 8;
  return Math.max(12, Math.min(96, Math.round(base + delta)));
}

function extractBeatSnippet(seg = '') {
  const clean = String(seg || '')
    .replace(/^[\s\-*#【\[「『]+/, '')
    .replace(/^(?:起|承|转|合|钩|黄金钩子|开篇|高潮|结尾)[：:\]】\s]*/i, '')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  const firstClause = clean.split(/[。！？；\n]/)[0] || clean;
  return firstClause.length > 14 ? firstClause.slice(0, 14) + '…' : firstClause;
}

export function inferChapterRhythmCurve(chapter) {
  const outline = String(chapter?.outline || '').trim();
  const conflictBase = Math.max(0, Math.min(10, Number(chapter?.conflict) || 0));
  const emotionBase = Math.max(0, Math.min(10, Number(chapter?.emotion) || 0));
  const intensityShift = (conflictBase || emotionBase) ? Math.round(((conflictBase + emotionBase) / 2 - 5) * 3.5) : 0;

  const baseVals = [34, 46, 64, 86, 74].map((v) => Math.max(12, Math.min(96, v + intensityShift)));
  const notes = ['', '', '', '', ''];

  if (outline) {
    const qMatch = outline.match(/[\[【]起[\]】]([^\[【\n]{4,180})/);
    const cMatch = outline.match(/[\[【]承[\]】]([^\[【\n]{4,220})/);
    const zMatch = outline.match(/[\[【]转[\]】]([^\[【\n]{4,220})/);
    const hMatch = outline.match(/[\[【](?:合|钩)[\]】]([^\[【\n]{4,180})/);
    const hookMatch = outline.match(/(?:精确停笔画面|黄金钩子|停笔线)[*：:\s]+([^\n]{4,140})/);

    if (qMatch || cMatch || zMatch || hMatch) {
      const seg0 = qMatch?.[1] || '';
      const cFull = cMatch?.[1] || '';
      const midCut = Math.floor(cFull.length / 2);
      const seg1 = cFull.slice(0, midCut);
      const seg2 = cFull.slice(midCut) || zMatch?.[1]?.slice(0, 60) || '';
      const seg3 = zMatch?.[1] || '';
      const seg4 = hookMatch?.[1] || hMatch?.[1] || '';
      const segs = [seg0, seg1, seg2, seg3, seg4];
      segs.forEach((seg, i) => {
        if (seg.trim()) {
          baseVals[i] = scoreOutlineSegmentHeat(seg, baseVals[i]);
          notes[i] = extractBeatSnippet(seg);
        }
      });
    } else {
      const chunks = outline.split(/\n+/).map((s) => s.trim()).filter(Boolean);
      const total = chunks.length;
      for (let i = 0; i < 5; i++) {
        const pick = chunks[Math.min(total - 1, Math.floor((i / 5) * total))] || '';
        if (pick) {
          baseVals[i] = scoreOutlineSegmentHeat(pick, baseVals[i]);
          if (total >= 3 || i === 0 || i === 3 || i === 4) notes[i] = extractBeatSnippet(pick);
        }
      }
    }
  }

  return RHYTHM_BEATS.map((beat, i) => ({
    id: beat.id,
    value: baseVals[i],
    note: notes[i]
  }));
}

export function getChapterRhythmCurve(chapter) {
  if (Array.isArray(chapter?.rhythmCurve) && chapter.rhythmCurve.length === 5) {
    return RHYTHM_BEATS.map((beat, i) => {
      const raw = chapter.rhythmCurve[i];
      const val = typeof raw === 'number' ? raw : Number(raw?.value);
      return {
        id: beat.id,
        value: Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : [34, 46, 66, 90, 74][i],
        note: typeof raw?.note === 'string' ? raw.note.trim().slice(0, 40) : ''
      };
    });
  }
  return inferChapterRhythmCurve(chapter);
}

export function measureProseRhythmCurve(plainText = '') {
  const paras = splitProseParagraphs(plainText);
  const totalChars = paras.reduce((sum, p) => sum + p.replace(/\s/g, '').length, 0);
  if (paras.length < 5 || totalChars < 180) return null;

  // Assign each paragraph to one of the 5 proportional beat bins
  let acc = 0;
  const bins = [[], [], [], [], []];
  for (const p of paras) {
    const len = p.replace(/\s/g, '').length;
    const center = (acc + len * 0.5) / totalChars;
    acc += len;
    const idxBin = RHYTHM_BEATS.findIndex((b) => center >= b.span[0] && center < b.span[1]);
    bins[idxBin >= 0 ? idxBin : 4].push(p);
  }

  return bins.map((group) => {
    const joined = group.join('\n');
    const cleanLen = joined.replace(/\s/g, '').length;
    if (!cleanLen) return 35;
    const sents = splitChineseSentences(joined);
    const avgLen = sents.length ? sents.reduce((a, b) => a + b.length, 0) / sents.length : 22;
    const shortRatio = sents.length ? sents.filter((s) => s.length <= 10).length / sents.length : 0;
    const punchPunct = (joined.match(/[！？!?]/g) || []).length;
    const dialCount = (joined.match(/[“「『][^”」』]{2,}[”」』]/g) || []).length;
    const actionHits = (joined.match(/猛地|一把|骤然|喝道|冷笑|砸|掐|拔|退|冲|抖|喘|死死|甩开|逼近|撞|劈|攥|咬|撕|惊|怒|喝|滚|闭嘴/g) || []).length;

    const brevityScore = Math.max(0, Math.min(42, (28 - avgLen) * 2.1));
    const shortBurst = shortRatio * 26;
    const punctScore = Math.min(18, (punchPunct / Math.max(1, cleanLen / 120)) * 7);
    const dialScore = Math.min(14, (dialCount / Math.max(1, group.length)) * 12);
    const actionScore = Math.min(20, (actionHits / Math.max(1, cleanLen / 180)) * 7);

    return Math.max(10, Math.min(98, Math.round(18 + brevityScore + shortBurst + punctScore + dialScore + actionScore)));
  });
}

export function rhythmSummaryText(chapter) {
  const pts = getChapterRhythmCurve(chapter);
  const peak = Math.max(...pts.map((p) => p.value));
  const min = Math.min(...pts.map((p) => p.value));
  return `${min}–${peak}`;
}

export function formatChapterRhythmBlock(chapter) {
  if (!chapter) return '';
  const pts = getChapterRhythmCurve(chapter);
  const lines = pts.map((pt, i) => {
    const beat = RHYTHM_BEATS[i];
    const lvl = rhythmLevelForValue(pt.value);
    const notePart = pt.note ? `（本段事件：${pt.note}）` : '';
    return `- ${i + 1}. ${beat.name} [${beat.range}]：热力 ${pt.value}/100（${lvl.id}·${lvl.name}）${notePart} → ${lvl.proseCue}`;
  });
  return [
    '【本章情节高低热力曲线与节奏换档指令（必须严格按以下 5 段进度起伏落笔，禁止整章匀速平铺！）】',
    ...lines
  ].join('\n');
}

export function analyzeChapterRhythmAlignment(chapter, plainText = '') {
  if (!chapter) return null;
  const paras = splitProseParagraphs(plainText);
  const totalChars = paras.reduce((sum, p) => sum + p.replace(/\s/g, '').length, 0);
  if (paras.length < 5 || totalChars < 180) return null;

  const targetPts = getChapterRhythmCurve(chapter);
  const actualVals = measureProseRhythmCurve(plainText);
  if (!actualVals || actualVals.length !== 5) return null;

  // Map each paragraph index to one of the 5 proportional beat bins
  let acc = 0;
  const binParaIndices = [[], [], [], [], []];
  const paraToBin = new Array(paras.length).fill(4);
  paras.forEach((p, idx) => {
    const len = p.replace(/\s/g, '').length;
    const center = (acc + len * 0.5) / totalChars;
    acc += len;
    const idxBin = RHYTHM_BEATS.findIndex((b) => center >= b.span[0] && center < b.span[1]);
    const bSafe = idxBin >= 0 ? idxBin : 4;
    binParaIndices[bSafe].push(idx);
    paraToBin[idx] = bSafe;
  });

  const beats = RHYTHM_BEATS.map((beat, i) => {
    const target = targetPts[i].value;
    const actual = actualVals[i];
    const diff = target - actual; // >0 means prose is too flat; <0 means prose is too rushed
    const direction = diff >= 20 ? 'too_flat' : diff <= -20 ? 'too_rushed' : 'aligned';
    return {
      index: i,
      id: beat.id,
      name: beat.name,
      range: beat.range,
      target,
      actual,
      diff,
      direction,
      targetLevel: rhythmLevelForValue(target),
      actualLevel: rhythmLevelForValue(actual),
      note: targetPts[i].note || '',
      paraIndices: binParaIndices[i]
    };
  });

  const misalignedBeats = beats.filter((b) => b.direction !== 'aligned');
  const selectedParagraphs = [];

  // Sort misaligned beats by largest absolute gap first, pick 1-2 representative paragraphs per beat (max 6 total)
  const sortedBad = [...misalignedBeats].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  for (const b of sortedBad) {
    if (selectedParagraphs.length >= 6) break;
    const candidates = b.paraIndices
      .map((pIdx) => {
        const text = paras[pIdx];
        const cleanLen = text.replace(/\s/g, '').length;
        const sents = splitChineseSentences(text);
        const avgSent = sents.length ? sents.reduce((s, x) => s + x.length, 0) / sents.length : cleanLen;
        const punch = (text.match(/[！？!?]/g) || []).length;
        // Too flat -> pick longer/slower narrative paragraphs; too rushed -> pick choppy/punchy paragraphs
        const score = b.direction === 'too_flat'
          ? (avgSent * 1.4 + Math.min(180, cleanLen) * 0.25 - punch * 4)
          : ((30 - Math.min(30, avgSent)) * 1.6 + punch * 6 + Math.min(120, cleanLen) * 0.15);
        return { pIdx, cleanLen, score };
      })
      .filter((c) => c.cleanLen >= 42)
      .sort((a, b2) => b2.score - a.score)
      .slice(0, 2);

    for (const c of candidates) {
      if (selectedParagraphs.length >= 6) break;
      const gapDesc = b.direction === 'too_flat'
        ? `偏平 -${b.diff}（需砍冗余、切短句把冲突拉紧至 ${b.targetLevel.id}·${b.targetLevel.name}）`
        : `偏急 +${-b.diff}（需放缓句长、补感官留白降至 ${b.targetLevel.id}·${b.targetLevel.name}）`;
      selectedParagraphs.push({
        paraIndex: c.pIdx,
        beatIndex: b.index,
        beatName: b.name,
        target: b.target,
        actual: b.actual,
        diff: b.diff,
        direction: b.direction,
        reason: `曲线落差：第${b.index + 1}拍「${b.name}」实写 ${b.actual} vs 目标 ${b.target}，${gapDesc}`
      });
    }
  }

  return {
    beats,
    misalignedBeats,
    selectedParagraphs,
    paraToBin
  };
}

export function rhythmCueForParagraph(chapter, paraIndex = 0, totalParas = 1, plainText = '') {
  if (!chapter || totalParas <= 0) return '';
  const align = plainText ? analyzeChapterRhythmAlignment(chapter, plainText) : null;
  let idxSafe;
  if (align && paraIndex >= 0 && paraIndex < align.paraToBin.length) {
    idxSafe = align.paraToBin[paraIndex];
  } else {
    const ratio = Math.max(0, Math.min(0.999, (paraIndex + 0.5) / totalParas));
    const bIdx = RHYTHM_BEATS.findIndex((b) => ratio >= b.span[0] && ratio < b.span[1]);
    idxSafe = bIdx >= 0 ? bIdx : 4;
  }
  const pts = getChapterRhythmCurve(chapter);
  const pt = pts[idxSafe];
  const beat = RHYTHM_BEATS[idxSafe];
  const lvl = rhythmLevelForValue(pt.value);
  const notePart = pt.note ? ` · 事件：${pt.note}` : '';
  const bInfo = align?.beats?.[idxSafe];
  if (bInfo && bInfo.direction === 'too_flat') {
    return `【热力曲线纠偏：本拍写平了！】当前段处于第${idxSafe + 1}拍「${beat.name}（${beat.range}）」，正文实写热力仅 ${bInfo.actual}，比作者设定目标 ${pt.value}（${lvl.id}·${lvl.name}${notePart}）低了 ${bInfo.diff} 分！必须砍掉拖沓环境与过渡废话、明显压短句长并拉紧动作/对白交锋：${lvl.proseCue}`;
  }
  if (bInfo && bInfo.direction === 'too_rushed') {
    return `【热力曲线纠偏：本拍写急了！】当前段处于第${idxSafe + 1}拍「${beat.name}（${beat.range}）」，正文实写热力高达 ${bInfo.actual}，比作者设定目标 ${pt.value}（${lvl.id}·${lvl.name}${notePart}）高了 ${-bInfo.diff} 分！请放缓推进速度、拉长句式呼吸并补回具体感官白描与沉默留白：${lvl.proseCue}`;
  }
  const actualPart = bInfo ? `（正文实写 ${bInfo.actual} / 目标 ${pt.value} · ${lvl.id}·${lvl.name}${notePart}）` : `（设定热力 ${pt.value}/100 · ${lvl.id}·${lvl.name}${notePart}）`;
  return `当前段处于第${idxSafe + 1}拍「${beat.name}（${beat.range}）」${actualPart}，保持该档位节奏：${lvl.proseCue}`;
}
