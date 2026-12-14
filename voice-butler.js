export const butlerDefaults = {
  enabled: true,
  muted: false,
  name: '小卷卷',
  addressUser: '主人',
  persona: 'playful',
  customPersona: '',
  provider: 'edge',
  outputMode: 'host',
  voice: 'zh-CN-XiaoyiNeural',
  rate: 1.06,
  volume: 0.92,
  cooldownSec: 45,
  useAiLines: true,
  customEndpoint: '',
  customModel: '',
  customVoice: '',
  events: {
    minds: true,
    redDot: true,
    dailyGoal: true,
    batchDone: true,
    syncDone: false,
    greeting: true
  }
};

export const butlerPersonas = [
  ['playful', '俏皮毒舌 · 活人催更风（推荐）'],
  ['classical', '古风温婉 · 贴身卷灵风'],
  ['editor', '干练爽快 · 责编提醒风'],
  ['custom', '自定义小卷卷人设']
];

export const edgeVoices = [
  ['zh-CN-XiaoyiNeural', '晓伊 · 俏皮灵动女声（小卷卷推荐）'],
  ['zh-CN-XiaoxiaoNeural', '晓晓 · 温暖自然女声'],
  ['zh-CN-YunxiaNeural', '云夏 · 活泼小书童声线'],
  ['zh-CN-YunxiNeural', '云希 · 阳光青年男声'],
  ['zh-CN-YunjianNeural', '云健 · 沉稳磁性男声'],
  ['zh-CN-liaoning-XiaobeiNeural', '晓北 · 东北幽默吐槽风'],
  ['zh-TW-HsiaoChenNeural', '晓臻 · 软糯温柔女声']
];

export function normalizeButlerSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const events = { ...butlerDefaults.events, ...(src.events && typeof src.events === 'object' ? src.events : {}) };
  return {
    ...butlerDefaults,
    ...src,
    name: String(src.name || butlerDefaults.name).trim().slice(0, 16) || butlerDefaults.name,
    addressUser: String(src.addressUser || butlerDefaults.addressUser).trim().slice(0, 12) || butlerDefaults.addressUser,
    persona: ['playful', 'classical', 'editor', 'custom'].includes(src.persona) ? src.persona : 'playful',
    provider: ['edge', 'custom', 'browser'].includes(src.provider) ? src.provider : 'edge',
    outputMode: ['host', 'browser'].includes(src.outputMode) ? src.outputMode : 'host',
    voice: String(src.voice || butlerDefaults.voice).trim() || butlerDefaults.voice,
    rate: Math.min(1.35, Math.max(0.75, Number(src.rate) || butlerDefaults.rate)),
    volume: Math.min(1, Math.max(0.1, Number(src.volume) ?? butlerDefaults.volume)),
    cooldownSec: Math.min(300, Math.max(10, Number(src.cooldownSec) || butlerDefaults.cooldownSec)),
    events
  };
}

export function pickVoiceForCharacter(character, fallbackVoice = 'zh-CN-XiaoyiNeural') {
  const gender = String(character?.gender || '').trim();
  const role = String(character?.role || '');
  if (gender === '男') {
    if (/霸主|王爷|皇帝|督主|大将|首领|反派|父|长老/.test(role)) return 'zh-CN-YunjianNeural';
    return 'zh-CN-YunxiNeural';
  }
  if (gender === '女') {
    if (/丫鬟|少女|妹妹|娇俏/.test(role)) return 'zh-CN-XiaoyiNeural';
    return 'zh-CN-XiaoxiaoNeural';
  }
  return fallbackVoice;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function butlerFallbackLine(cfg, eventType, data = {}) {
  const u = cfg.addressUser || '主人';
  const names = (data.names || []).slice(0, 2).join('、') || '那几个纸片人';
  const count = Number(data.count || 0);
  const chaptersText = (data.chapters || []).map((n) => `第${n}章`).join('、');
  const wordsCount = Number(data.words || 0);
  const volLabel = data.volumeLabel || '这一卷';

  if (cfg.persona === 'classical') {
    if (eventType === 'minds-queued' || eventType === 'minds-pileup') {
      return pick([
        `${u}，${names}方才又递了新折子，案头已积了${count || 1}条心念，正候您朱批呢。`,
        `${u}，卷中众生按捺不住了，${names}等人已有${count || 1}桩私心呈在案头，抽空瞧瞧吧。`
      ]);
    }
    if (eventType === 'revision-red-dot') {
      return `${u}，新准奏的心念牵动前文，${chaptersText || '有章节'}已点亮红点，正文未动，请移步修改记录过目。`;
    }
    if (eventType === 'daily-goal-hit') {
      return `贺喜${u}，今日已落笔${wordsCount}字，圆满达成日更之约，歇口茶润润嗓子吧。`;
    }
    if (eventType === 'batch-done') {
      return `${u}，${volLabel}已悉数连写落盘，静候执卷人御览润色。`;
    }
    if (eventType === 'prose-sync-done') {
      return `${u}，本章正文已同步回四栏设定，伏笔与时间线俱已对齐。`;
    }
    if (eventType === 'test') {
      return `${u}安好，小卷卷已侍立案旁，卷中一应风吹草动都会随时轻声禀报。`;
    }
    return count > 0
      ? `${u}回来啦，案头正攒着${count}条众生折子，可要趁热批阅一番？`
      : `${u}好，小卷卷在旁候着呢，今日也请安心执笔。`;
  }

  if (cfg.persona === 'editor') {
    if (eventType === 'minds-queued' || eventType === 'minds-pileup') {
      return `${u}，提醒一下：${names}刚刚递了新盘算，目前待批心念一共${count || 1}条，建议抽空批阅一下以免卡剧情。`;
    }
    if (eventType === 'revision-red-dot') {
      return `${u}，刚准奏的设定可能波及${chaptersText || '前面已写章节'}，侧栏已标红点，记得去修改记录里核对。`;
    }
    if (eventType === 'daily-goal-hit') {
      return `太棒了${u}！今日已写满${wordsCount}字，日更目标顺利达标！`;
    }
    if (eventType === 'batch-done') {
      return `${u}，${volLabel}连写任务全部完成并落盘了，可以开始审稿了。`;
    }
    if (eventType === 'prose-sync-done') {
      return `${u}，本章四栏同步已完成，时间线和伏笔都更新好了。`;
    }
    if (eventType === 'test') {
      return `${u}你好，我是${cfg.name}，语音提醒通道已就绪，以后所有关键节点我都会第一时间报给你。`;
    }
    return count > 0
      ? `${u}，欢迎回来！当前还有${count}条角色盘算待批，先过一遍吧。`
      : `${u}你好，今天写作状态怎么样？有事随时喊我。`;
  }

  // Default: playful (俏皮毒舌活人风)
  if (eventType === 'minds-queued' || eventType === 'minds-pileup') {
    if (count >= 5) {
      return pick([
        `${u}！纸片人都许了${count}条愿堵在门口了，${names}带头闹着要见你呢，可搞快点吧！`,
        `${u}别光顾着发呆啦，案头都堆了${count}份折子了，${names}正踮着脚等你朱批呢！`
      ]);
    }
    return pick([
      `${u}，${names}刚才背着你起歪心思啦，现在一共${count || 1}条愿等你批，快去瞧瞧准不准！`,
      `报告${u}！${names}排着队来许愿了，案头攒了${count || 1}条小盘算，不赶紧看看他们可要自己发挥喽！`,
      `${u}快看右上角，${names}偷偷递折子来了，一共${count || 1}条心念等着你一锤定音呢！`
    ]);
  }
  if (eventType === 'revision-red-dot') {
    return pick([
      `叮咚！${u}注意啦，刚准奏的盘算牵动了${chaptersText || '前面写好的章节'}，侧栏已经给你亮小红点了，快去修改记录瞄一眼！`,
      `${u}，我没敢动你写好的正文哦，但${chaptersText || '前面几章'}可能会打架，已经标红点记在修改记录里了！`
    ]);
  }
  if (eventType === 'daily-goal-hit') {
    return pick([
      `哇塞${u}！今天居然狂飙了${wordsCount}字，日更目标直接拿下，快去喝口水奖励自己一下！`,
      `${u}太猛了！今日${wordsCount}字达标成功，今晚可以理直气壮地摸鱼啦！`
    ]);
  }
  if (eventType === 'batch-done') {
    return `${u}，${volLabel}全部连写完事儿啦，一字没丢全存好了，快来验收成果吧！`;
  }
  if (eventType === 'prose-sync-done') {
    return `${u}，这章正文已经稳稳同步进四栏了，伏笔时间线一点没落下！`;
  }
  if (eventType === 'test') {
    return `${u}，我是${cfg.name}！纸片人要是敢背着你许了八条愿，我立刻扯着嗓子催你，这声音还顺耳不？`;
  }
  return count > 0
    ? `${u}回来啦！${names}他们已经排着队攒了${count}条愿等你翻牌子，可搞快点吧！`
    : `${u}来码字啦？${cfg.name}已就位，纸片人一有动静我马上向你打小报告！`;
}

export function butlerAiLinePrompt(cfg) {
  const styleDesc = cfg.persona === 'classical'
    ? '你是古风温婉灵动的贴身卷灵，语气温柔雅致、轻声细语，带一点古意但不拗口。'
    : cfg.persona === 'editor'
      ? '你是干练爽快的金牌网文责编，说话利落热情、条理清晰、有鼓励感。'
      : cfg.persona === 'custom' && cfg.customPersona?.trim()
        ? `你的人设与说话风格：${cfg.customPersona.trim()}`
        : '你是俏皮鲜活、略带毒舌吐槽的贴身小书童，像真人闺蜜/损友一样自然催促，有网感和生活气，绝不说官话和AI套话！';
  return [
    `你是小说创作工作台「山海诡卷」的随身语音秘书智能体「${cfg.name}」，对用户的称呼必须是「${cfg.addressUser}」。`,
    styleDesc,
    '请根据输入的事件信息，直接生成 **1 句**适合口语朗读的中文提醒台词。',
    '硬要求：',
    '1. 字数严格控制在 16–42 个汉字之间，口语自然流畅，念出来像活人在耳边说话。',
    '2. 必须包含事件里的核心事实（比如角色名、待批条数、红点章号或字数）。',
    '3. 只输出这一句纯文本，严禁引号、表情符号、动作括号（如（笑））、星号或任何解释！'
  ].join('\n');
}
