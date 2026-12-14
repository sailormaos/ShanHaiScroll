import { cleanChapterTitle, characterStatusAtChapter, formatWritingRulesBlock, formatWritingStyleBlock, formatWordBudgetBlock } from './data.js';

export const mcpClientPresets = [
  {
    id: 'antigravity',
    name: 'Antigravity',
    cli: 'agy',
    tag: '推荐 · 自动读写',
    summary: '通过标准 Streamable HTTP MCP 直连山海诡卷，直接读取大纲、写作规则并自动写回章节正文。',
    format: 'json',
    guide: '在 Antigravity 的 MCP 配置文件（mcp_config.json）的 mcpServers 中粘贴以下配置，重启或刷新 MCP 即可直接使用。'
  },
  {
    id: 'codex',
    name: 'Codex',
    cli: 'codex',
    tag: 'CLI / 桌面端',
    summary: 'OpenAI Codex 支持标准 HTTP MCP Server，配置后可直接用会员额度读写作品与章节。',
    format: 'toml',
    guide: '将以下配置粘贴到 ~/.codex/config.toml 中，或运行命令 codex mcp add shanhai-scroll --url <地址>。'
  },
  {
    id: 'claude',
    name: 'Claude Code / Desktop',
    cli: 'claude',
    tag: '命令行 / 桌面端',
    summary: '支持一行命令或 JSON 配置接入山海诡卷 MCP 工具集，零 API Token 消耗。',
    format: 'claude',
    guide: '在终端执行下方命令，或在 Claude Desktop 的 claude_desktop_config.json 中粘贴 JSON 配置。'
  },
  {
    id: 'cursor',
    name: 'Cursor',
    cli: 'cursor',
    tag: 'AI 编辑器',
    summary: '在 Cursor 的 MCP 设置中粘贴配置，即可在对话中自动读取卷纲、细纲并写回正文。',
    format: 'json',
    guide: '打开 Cursor Settings → MCP → Add new global MCP server，粘贴以下配置到 mcp.json。'
  },
  {
    id: 'workbuddy',
    name: 'WorkBuddy',
    cli: 'workbuddy',
    tag: '桌面智能体',
    summary: '点击一键连接即可自动写入 WorkBuddy MCP 配置，直接联动读写作品。',
    format: 'json',
    guide: '自动写入 ~/.workbuddy/mcp.json；也可在 WorkBuddy 设置 → MCP 服务中手动填入地址。'
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    cli: 'windsurf',
    tag: 'AI 编辑器',
    summary: '点击一键连接自动写入 Windsurf 的 mcp_config.json，零手动复制配置。',
    format: 'json',
    guide: '自动写入 ~/.codeium/windsurf/mcp_config.json，刷新 Windsurf MCP 面板即可生效。'
  },
  {
    id: 'generic',
    name: 'Cherry Studio / 其他标准 MCP',
    cli: '',
    tag: '全平台通用',
    summary: '适用于 Cherry Studio 及所有支持标准 MCP Streamable HTTP 协议的客户端。',
    format: 'json',
    guide: '在客户端 MCP 设置中选择 Streamable HTTP 类型，填入山海诡卷 MCP 地址或粘贴通用 JSON 配置。'
  }
];

export const memberAgentPresets = [
  { id: 'doubao', name: '豆包', url: 'https://www.doubao.com/', desc: '适合长篇网文润色、情绪描写与日常对话' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/', desc: '长线逻辑、权谋推演与细纲写作极强' },
  { id: 'kimi', name: 'Kimi', url: 'https://kimi.moonshot.cn/', desc: '超长上下文记忆，适合贴多章前情' },
  { id: 'qwen', name: '通义千问', url: 'https://tongyi.aliyun.com/', desc: '中文表达自然，古风与都市题材均衡' },
  { id: 'yuanbao', name: '腾讯元宝', url: 'https://yuanbao.tencent.com/', desc: '支持混元/DeepSeek 双模型会员对话' },
  { id: 'chatgpt', name: 'ChatGPT / Gemini', url: 'https://chatgpt.com/', desc: '国际主流会员助手，同样支持一键打包回填' }
];

export function buildMcpConfigSnippet(presetId, mcpUrl) {
  const url = mcpUrl || 'http://127.0.0.1:4173/mcp';
  if (presetId === 'codex') {
    return `[mcp_servers.shanhai_scroll]\nurl = "${url}"`;
  }
  if (presetId === 'claude') {
    return `# 方式一（Claude Code 一行命令）：\nclaude mcp add --transport http shanhai-scroll ${url}\n\n# 方式二（JSON 配置）：\n${JSON.stringify({
      mcpServers: {
        'shanhai-scroll': { type: 'http', url }
      }
    }, null, 2)}`;
  }
  if (presetId === 'antigravity' || presetId === 'windsurf') {
    return JSON.stringify({
      mcpServers: {
        'shanhai-scroll': {
          serverUrl: url
        }
      }
    }, null, 2);
  }
  return JSON.stringify({
    mcpServers: {
      'shanhai-scroll': {
        type: 'http',
        url
      }
    }
  }, null, 2);
}

export function buildChapterWritingPackText({
  book,
  chapter,
  chapterNumber,
  volumeTitle = '',
  volumeOutline = '',
  bookOutline = '',
  previousChapter = null,
  recentChapters = [],
  upcomingChapters = [],
  relations = [],
  chapterEvents = [],
  foreshadows = [],
  activeRules = [],
  globalSettings = null,
  currentProse = '',
  userPrompt = ''
}) {
  const title = cleanChapterTitle(chapter?.title || '');
  const parts = [];
  parts.push(`请帮我撰写小说《${book?.title || '未命名作品'}》第${chapterNumber}章「${title}」的正文。`);
  parts.push('【纯正文输出要求】第一句话就必须直接进入故事场景、动作或人物对白，严禁在开头写「上一章结尾写的是…」「我顺着这个细节往里走」等前情复盘、创作思路或编剧自白，不要写章节标题、`##` 符号、分隔线或字数统计；严格承上启下，不要偏离本章细纲，不要提前把下一章的核心情节写完。');
  const currentWords = [...String(currentProse || '').replace(/\s/g, '')].length;
  parts.push(formatWordBudgetBlock(book?.settings?.chapterGoal || 3000, currentWords));
  if (activeRules.length) {
    const ruleText = formatWritingRulesBlock(activeRules);
    if (ruleText) parts.push(ruleText);
  }
  const styleText = formatWritingStyleBlock(book, globalSettings);
  if (styleText) parts.push(styleText);
  if (book?.settings?.perspective || book?.settings?.tense || book?.settings?.chapterGoal) {
    parts.push(`【基础参数】视角：${book.settings.perspective || '第三人称'} ｜ 时态：${book.settings.tense || '过去时'} ｜ 目标字数：约 ${book.settings.chapterGoal || 3000} 字`);
  }
  if (book?.settings?.sensitive?.trim()) parts.push(`【敏感词红线】严禁出现：${book.settings.sensitive.trim()}`);
  if (userPrompt?.trim()) parts.push(`【本次特别要求】${userPrompt.trim()}`);
  if (bookOutline?.trim()) parts.push(`【全书总纲】\n${bookOutline.trim().slice(0, 1600)}`);
  if (volumeTitle || volumeOutline) {
    parts.push(`【当前分卷】${volumeTitle}${volumeOutline ? `\n本卷卷纲：${volumeOutline.trim()}` : ''}`);
  }
  if (recentChapters.length) {
    parts.push('【近期前情（已发生）】\n' + recentChapters.map((c) => `- 第${c.number}章 ${c.title}：${c.outline || '无细纲'}`).join('\n'));
  }
  if (previousChapter?.ending?.trim()) {
    parts.push(`【上一章正文实际结尾（必须无缝承接）】\n${previousChapter.ending.trim()}`);
  }
  parts.push(`【本章细纲（核心骨架，必须严格推进）】\n第${chapterNumber}章 ${title}：${chapter?.outline?.trim() || '按前情自然推进'}`);
  if (currentProse?.trim()) {
    parts.push(`【本章已写正文（请紧接此处往后续写）】\n${currentProse.trim().slice(-4000)}`);
  }
  if (upcomingChapters.length) {
    parts.push('【后续章节细纲（仅作铺垫留钩子参考，严禁提前抢写）】\n' + upcomingChapters.map((c) => `- 第${c.number}章 ${c.title}：${c.outline || '无细纲'}`).join('\n'));
  }
  if (chapterEvents.length) {
    parts.push('【本章绑定时间线事件】\n' + chapterEvents.map((ev) => `- ${ev.title}${ev.place ? `（${ev.place}）` : ''}：${ev.note || ''}`).join('\n'));
  }
  if (foreshadows.length) {
    parts.push('【本章相关伏笔】\n' + foreshadows.map((f) => `- ${f.title}（${f.state || '未收'}）：${f.note || ''}`).join('\n'));
  }
  parts.push('【人物智商、立场防线与生死红线】\n1. 严禁把在世人物提前写死或剧透后期分卷结局！人物简介中可能写到了后续分卷才发生的命运，凡当前状态不是「已故」且对应变故在时间线上仍为「待发生」的人物，本章必须按在世/未发生处理。\n2. 严禁客服式「有问必答」和降智泄密！涉及防备对方（防逃跑、防刺探）、布防船期、底牌秘密的试探提问，人物必须按自身立场与性格通过沉默、冷笑反问、转移话题、给假话或施压挡回，绝不可对方一问就老实交代。');
  if (book?.characters?.length) {
    const castLines = book.characters.slice(0, 24).map((c) => {
      const statusInfo = characterStatusAtChapter(book, c, chapter?.id);
      const extras = [
        `当前状态：${statusInfo.summary}`,
        c.personality ? `性格与说话方式：${c.personality}` : '',
        c.taboo ? `防备底线与秘密：${c.taboo}` : '',
        c.note ? `简介：${c.note.slice(0, 140)}` : ''
      ].filter(Boolean).join(' ｜ ');
      return `- ${c.name}（${c.role || '角色'}）：${extras}`;
    });
    parts.push('【主要角色设定】\n' + castLines.join('\n'));
  }
  if (relations.length) {
    parts.push('【关键人物关系】\n' + relations.slice(0, 24).map((r) => `- ${r.from} ↔ ${r.to}（${r.type}）${r.note ? '：' + r.note : ''}`).join('\n'));
  }
  return parts.join('\n\n');
}

export const MCP_CHANNELS = [
  {
    id: 'prose',
    name: '正文对话',
    shortName: '正文',
    icon: 'file',
    chatSuffix: '正文创作',
    desc: '专写续写、改写与连写正文，不混大纲闲聊，写完自动回写本章正文'
  },
  {
    id: 'outline',
    name: '大纲对话',
    shortName: '大纲',
    icon: 'list',
    chatSuffix: '大纲编排',
    desc: '专管全书总纲、分卷卷纲、章节拆章与情节构思，自动回写大纲'
  },
  {
    id: 'world',
    name: '设定对话',
    shortName: '设定',
    icon: 'map',
    chatSuffix: '世界设定',
    desc: '专管人物、势力、地理、器物、伏笔、时间线与本书限制规则'
  },
  {
    id: 'deai',
    name: '去AI味对话',
    shortName: '去AI味',
    icon: 'shield',
    chatSuffix: '去AI味精修',
    desc: '专做抗朱雀深度洗稿与逐段活人化润色，写完直接替换本章正文'
  }
];

export function mcpChannelMeta(channelId = 'prose') {
  return MCP_CHANNELS.find((c) => c.id === channelId) || MCP_CHANNELS[0];
}

export function mcpRecommendedChatTitle(book, channelId = 'prose') {
  const meta = mcpChannelMeta(channelId);
  return `《${book?.title || '当前作品'}》· ${meta.chatSuffix}`;
}

export function buildMcpChannelStarterPrompt(channelId = 'prose', book = null) {
  const meta = mcpChannelMeta(channelId);
  const title = book?.title || '当前作品';
  const bookId = book?.id || '';
  const chatTitle = mcpRecommendedChatTitle(book, channelId);
  const roleMap = {
    prose: [
      `本对话是《${title}》的【专用正文创作频道】（建议命名为：${chatTitle}），只负责撰写与修改小说正文，不在这里发散讨论大纲。`,
      '【固定 MCP 作业流程】：',
      `1. 每次我发来章节任务时，先调用 shanhai-scroll MCP 的 \`get_chapter_writing_pack\`（bookId: "${bookId}"）获取本章细纲、前文结尾、人物状态与全部写作规则；`,
      '2. 严格遵守写作规则与抗 AI 味要求（禁套话、禁华丽比喻堆砌、禁议论文心理推演、长短句错落有致），直接产出高质量纯正文；',
      '3. 写完后**必须**立即调用 `save_chapter_prose` 将纯正文回写保存到山海诡卷（不要让我手动复制粘贴！），回写成功后简要回复“已写入第 X 章（约 XXXX 字）”。'
    ],
    outline: [
      `本对话是《${title}》的【专用大纲编排频道】（建议命名为：${chatTitle}），专门负责总纲、分卷卷纲、拆章细纲与情节推演。`,
      '【固定 MCP 作业流程】：',
      `1. 开始前先调用 shanhai-scroll MCP 的 \`get_story_context\` 与 \`list_chapters\`（bookId: "${bookId}"）摸清当前全书脉络与已有分卷章节；`,
      '2. 每次完成卷纲、章纲修改或新拆章节后，**必须**调用 `save_chapter_outline` 直接回写保存到山海诡卷；',
      '3. 如我提出长期剧情/人设铁律，调用 `add_story_constraint` 永久记入规则库。'
    ],
    world: [
      `本对话是《${title}》的【专用世界设定频道】（建议命名为：${chatTitle}），专门维护世界观、角色小传、人物关系、势力、地点、器物、伏笔与时间线。`,
      '【固定 MCP 作业流程】：',
      `1. 先调用 shanhai-scroll MCP 的 \`get_story_context\`（bookId: "${bookId}"）读取现有设定，严禁吃书；`,
      '2. 每次新增或修改设定后，**必须**调用 `upsert_world_entity`（或 `add_story_constraint`）直接同步写入山海诡卷。'
    ],
    deai: [
      `本对话是《${title}》的【专用去AI味精修频道】（建议命名为：${chatTitle}），专门负责深度去 AI 味、打碎大模型句法指纹、提升活人网文质感与朱雀过检率。`,
      '【固定 MCP 作业流程】：',
      `1. 接到章节精修任务后，先调用 shanhai-scroll MCP 的 \`get_chapter_writing_pack\` 与 \`get_writing_rules\`（bookId: "${bookId}"）读取本章现有正文与风格约束；`,
      '2. 拆骨重写 AI 味较重的段落（拔除散文比喻堆砌、破折号否定对比、议论文式心理推演与均匀句长，100% 锁死人名、物件与剧情事实）；',
      '3. 改完后**必须**调用 `save_chapter_prose`（mode: "replace"）直接覆盖回写山海诡卷，完成后汇报改动要点。'
    ]
  };
  return [
    `请作为我的《${title}》专属创作搭档，已接入本地 MCP 服务 \`shanhai-scroll\`（bookId: \`${bookId}\`）。`,
    ...(roleMap[meta.id] || roleMap.prose),
    '收到请回复“频道已就绪，请派发任务”，无需提前生成正文。'
  ].join('\n');
}

export function buildMcpTaskDispatchPrompt({ channelId = 'prose', action = '续写', book = null, chapter = null, chapterNumber = 1, userPrompt = '', volumeChapters = null } = {}) {
  const meta = mcpChannelMeta(channelId);
  const title = book?.title || '当前作品';
  const bookId = book?.id || '';
  const chId = chapter?.id || '';
  const chTitle = cleanChapterTitle(chapter?.title || '');
  const extra = String(userPrompt || '').trim();

  if (Array.isArray(volumeChapters) && volumeChapters.length) {
    const listStr = volumeChapters.map((c) => `第${c.number}章《${cleanChapterTitle(c.title)}》(chapterId: "${c.id}")`).join('、');
    return [
      `【山海诡卷 MCP 派单 · 连写本卷（${meta.name}）】`,
      `作品：《${title}》（bookId: "${bookId}"）`,
      `待连写章节（共 ${volumeChapters.length} 章）：${listStr}`,
      extra ? `作者补充要求：${extra}` : '',
      '执行步骤：请按顺序逐章处理——每章先调用 `shanhai-scroll` 的 `get_chapter_writing_pack` 读取写作规则、前章结尾与本章细纲，写完纯正文后立即调用 `save_chapter_prose`（mode: "replace"）回写保存，再继续下一章。'
    ].filter(Boolean).join('\n');
  }

  if (meta.id === 'outline') {
    return [
      `【山海诡卷 MCP 派单 · ${action || '大纲编排'}】`,
      `作品：《${title}》（bookId: "${bookId}"） ｜ 当前定位：第${chapterNumber}章《${chTitle}》（chapterId: "${chId}"）`,
      extra ? `作者指令：${extra}` : `请结合前文脉络，为第${chapterNumber}章《${chTitle}》构思或深化高张力情节与细纲。`,
      '执行步骤：先调用 `shanhai-scroll` 的 `get_story_context` 与 `list_chapters` 读取上下文；定稿后调用 `save_chapter_outline` 自动回写到山海诡卷。'
    ].join('\n');
  }

  if (meta.id === 'world') {
    return [
      `【山海诡卷 MCP 派单 · 世界设定更新】`,
      `作品：《${title}》（bookId: "${bookId}"） ｜ 当前章节参考：第${chapterNumber}章《${chTitle}》`,
      extra ? `作者指令：${extra}` : '请检查并补全当前章节涉及的角色、势力、地点、器物或伏笔设定。',
      '执行步骤：先调用 `shanhai-scroll` 的 `get_story_context` 读取现有设定；完成后调用 `upsert_world_entity`（或 `add_story_constraint`）直接回写山海诡卷。'
    ].join('\n');
  }

  if (meta.id === 'deai') {
    return [
      `【山海诡卷 MCP 派单 · 深度去AI味润色】`,
      `作品：《${title}》（bookId: "${bookId}"） ｜ 目标章节：第${chapterNumber}章《${chTitle}》（chapterId: "${chId}"）`,
      extra ? `作者特别要求：${extra}` : '请对本章正文进行抗朱雀级深度去 AI 味精修：拔除高频套话、散文比喻堆砌、破折号否定对比与议论文心理推演，拉大长短句突发度，100% 保留原有剧情、人名与字数规模。',
      '执行步骤：先调用 `shanhai-scroll` 的 `get_chapter_writing_pack` 读取本章现有正文与写作规则；精修完直接调用 `save_chapter_prose`（mode: "replace"）覆盖回写山海诡卷。'
    ].join('\n');
  }

  // Default: prose
  const hasProse = Boolean(String(chapter?.html || '').replace(/<[^>]+>/g, '').trim());
  const saveMode = hasProse && action === '续写' ? 'append' : 'replace';
  return [
    `【山海诡卷 MCP 派单 · ${action || '正文撰写'}】`,
    `作品：《${title}》（bookId: "${bookId}"） ｜ 目标章节：第${chapterNumber}章《${chTitle}》（chapterId: "${chId}"）`,
    extra ? `作者指令：${extra}` : (hasProse ? '请紧接本章已写正文自然续写至完成本章细纲与卡点钩子。' : '请直接从具体场景、动作或对白落笔撰写本章完整纯正文，严格按本章细纲推进。'),
    `执行步骤：1) 先调用 \`shanhai-scroll\` 的 \`get_chapter_writing_pack\`（bookId: "${bookId}", chapterId: "${chId}"）读取写作规则、上章结尾与本章细纲；2) 严格遵守规则写出高人味纯正文；3) 写完直接调用 \`save_chapter_prose\`（mode: "${saveMode}"）自动回写到山海诡卷！`
  ].join('\n');
}
