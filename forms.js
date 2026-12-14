import { stages, foreshadowStates, characterStatuses, relationTypes, localContextSteps, normalizeLocalContextLength, eventPlace, eventProgress, loreSettingSection, plotLinkChoices, worldSettingSections, bookWritingRules, writingRuleCategories, activeWritingStyle, allWritingStylePresets, writingStyleCategories, cleanChapterTitle, validCharacterAvatar } from './data.js';
import { modelProfileLabel } from './model-settings.js';
import { characterGenders } from './chapter-elements.js';
import { volumeLabel } from './world-guide.js';
import { buildMcpConfigSnippet, mcpClientPresets, memberAgentPresets } from './mcp-presets.js';
import { e, btn, ib, icon, idattr, badge, chapterLabel, idx, fmt, characterAvatar } from './ui.js';
import { activeSchemesList, bookPendingRevisionChapters, characterSchemes, currentStoryChapterIndex, inferMindWeight, mindKinds, mindWeightOptions, partitionCharactersByAppearance, pendingSchemesList, resolveVolumeContextInfo } from './character-minds.js';
import { butlerPersonas, edgeVoices, normalizeButlerSettings } from './voice-butler.js';
import { EXPORT_PLATFORMS, collectExportChapters, scanExportCompliance } from './export-center.js';
import { DEAI_INTENSITIES, getChapterDeAiStatus, normalizeDeAiIntensity } from './deai-engine.js';

export const names = { chapters:'章节', ideas:'灵感', lore:'设定', characters:'角色', relations:'关系', items:'物品',
  factions:'势力', places:'地点', events:'事件', foreshadows:'伏笔', plotLinks:'剧情连线', volumes:'分卷' };
const colors = [['mint','青绿'],['blue','靛蓝'],['amber','琥珀'],['pink','朱砂']];
const option = (item) => Array.isArray(item) ? item : [item,item];
export function field(key, label, value, options = {}) {
  const { type = 'text', choices, required = false, min, max, hint, placeholder = '', hidden = false } = options;
  const common = `name="${e(key)}" ${required?'required':''}${min!==undefined?' min="'+min+'"':''}${max!==undefined?' max="'+max+'"':''}`;
  let control;
  if (choices) {
    control = `<select ${common}>${choices.map(option).map(([optionValue,optionLabel]) =>
      `<option value="${e(optionValue)}" ${String(optionValue)===String(value)?'selected':''}>${e(optionLabel)}</option>`).join('')}</select>`;
  } else if (type === 'textarea') {
    control = `<textarea ${common} rows="3" placeholder="${e(placeholder)}">${e(value)}</textarea>`;
  } else if (type === 'checkbox') {
    return `<label class="checkbox-line"${hidden?' hidden':''}><input type="checkbox" name="${e(key)}" ${value?'checked':''}><span>${e(label)}</span></label>`;
  } else {
    control = `<input type="${e(type)}" ${common} value="${e(value)}" placeholder="${e(placeholder)}" ${type==='password'?'autocomplete="off" spellcheck="false"':''}>`;
  }
  return `<label class="field ${type==='textarea'?'span-2':''}"${hidden?' hidden':''}><span>${e(label)}</span>${control}${hint ? `<small>${e(hint)}</small>` : ''}</label>`;
}
export const modalHeader = (label, sub = '') => `<header class="dialog-head"><div><h2 id="dialog-title">${e(label)}</h2>${sub ? `<p>${e(sub)}</p>` : ''}</div>${ib('close','关闭','close')}</header>`;
const modalFooter = (label = '保存', start = '') => `<footer class="dialog-foot">${start}<div>${btn('close','取消','','subtle')}<button type="submit" class="button primary">${e(label)}</button></div></footer>`;
const required = { required:true };
const memo = { type:'textarea' };
const number = (min,max) => ({ type:'number', min, max, required:true });
const select = (choices) => ({ choices });
const choices = (array, label) => array.map((item) => [item.id,label(item)]);

export function entryForm(kind, id, book, defaults = {}, mindUi = {}) {
  const entry = book[kind]?.find((item) => item.id === id) || {};
  const chapterChoices = [['','待指定'],...choices(book.chapters,(c) => chapterLabel(book,c.id))];
  const characterChoices = [['','待指定'],...choices(book.characters,(c) => c.name)];
  const plotChoices = plotLinkChoices(book);
  const plotEndpoint=select([['','请选择'],...plotChoices]);
  const chaptersAhead = book.chapters[idx(book,book.activeChapter)-1+book.settings.payoffDelay]?.id || '';
  const customBookRelations=[...new Set((book.relations || []).map((r)=>String(r.type || '').trim()).filter((t)=>t && !relationTypes.includes(t)))];
  const initialRelType=String(entry.type ?? defaults.type ?? '').trim();
  const relationOptions=[
    ...relationTypes,
    ...customBookRelations,
    ...(initialRelType && !relationTypes.includes(initialRelType) && !customBookRelations.includes(initialRelType) ? [initialRelType] : []),
    ['__custom__','＋ 自定义关系…']
  ];
  const specs = {
    chapters: [
      ['title','章节标题','',required],['volume','所属卷',book.chapters.find((c)=>c.id===book.activeChapter)?.volume,select(choices(book.volumes,(v)=>v.title))],
      ['conflict','冲突强度 0–10',0,number(0,10)],['emotion','情绪值 0–10',0,number(0,10)],['outline','章节大纲','',memo]
    ],
    ideas: [['title','灵感标题','',required],['tag','标签','场景',select(['场景','世界观','道具','人物','对白','其他'])],['chapter','关联章节','',select(chapterChoices)],['text','灵感内容','',memo]],
    lore: [['name','设定名称','',required],['section','设定栏目',loreSettingSection(entry),select(choices(worldSettingSections,(section)=>section.label))],
      ['category','类别','世界规则',select(['世界规则','秘境','历史','地名','文化','其他'])],['note','内容','',memo]],
    characters: [
      ['name','姓名','',required],
      ['aliases','别名','',{ placeholder:'多个别名用顿号或逗号分隔', hint:'供热力图与正文自动识别。' }],
      ['gender','性别','',select([['','未设定'],...characterGenders])],
      ['role','身份','',{}],
      ['faction','阵营','',select([['','未加入'],...new Set([...book.factions.map((f)=>f.name), ...(entry.faction?[entry.faction]:[])])])],
      ['level','修为','',select([['','未设定'],...book.realms])]
    ],
    relations: [
      ['from','角色一',book.characters[0]?.id,select(characterChoices.slice(1))],
      ['to','角色二',book.characters[1]?.id,select(characterChoices.slice(1))],
      ['type','关系类型',initialRelType || '师徒',select(relationOptions)],
      ['customType','自定义关系名称','',{placeholder:'输入自定义关系（最多20字），如：结拜兄弟、囚禁与反抗、救命恩人…',hint:'保存后会自动出现在下拉列表里，方便后续角色复用。',hidden:true}],
      ['note','关系程度与说明','',{type:'textarea',placeholder:'用简短一句话描述亲疏程度或核心张力，如：深爱互信、生死相托 / 表面同盟暗中提防'}]
    ],
    items: [['name','物品名称','',required],['kind','类别','法宝',select(['法宝','丹药','系统道具','金手指','其他'])],['holder','持有人','',select(characterChoices)],['chapter','首次出现','',select(chapterChoices)],['note','特性与限制','',memo]],
    factions: [['name','势力名称','',required],['kind','类别','宗门',select(['宗门','王朝','盟会','学宫','其他'])],
      ['region','所在区域','',required],['color','领地标记','mint',select(colors)],
      ['x','地图横坐标 %',50,number(0,100)],['y','地图纵坐标 %',50,number(0,100)],
      ['rival','争夺势力','',select([['','无'],...choices(book.factions.filter((f)=>f.id!==id),(f)=>f.name)])],['note','势力与争夺说明','',memo]],
    places: [['name','地点名称','',required],['kind','地点类型','地区',select(['地区','城镇','地标'])],
      ['parent','所属地区','',select([['','无'],...choices((book.places || []).filter((p)=>p.kind==='地区' && p.id!==id),(p)=>p.name)])],
      ['x','地图横坐标 %',50,number(0,100)],['y','地图纵坐标 %',50,number(0,100)],['note','地点介绍','',memo]],
    events: [['title','事件名称','',required],['date','故事内日期','',{type:'date'}],
      ['chapter','关联章节',book.activeChapter,select(chapterChoices)],
      ['progressMode','发生状态',
        (entry.progressManual && (entry.progress==='已发生' || entry.progress==='待发生'))
          ? entry.progress
          : (!entry.chapter && entry.progress==='已发生' ? '已发生' : 'auto'),
        { ...select([['auto','自动（跟随关联章节正文）'],['已发生','已发生（手动锁定）'],['待发生','待发生（手动锁定）']]),
          hint: id ? `当前判定：${eventProgress(book,entry)}（关联章节已有正文自动为已发生，未写为待发生）` : '关联章节写完正文会自动变「已发生」；开篇前史可手动选「已发生」。' }],
      ['subplot','关联支线','',select([['','未关联'],...choices(book.lore.filter((lore)=>lore.id===entry.subplot || loreSettingSection(lore)==='subplots'),(lore)=>lore.name)])],
      ['placeId','地图地点',eventPlace(book,entry)?.id || '',select([['','待标注'],...choices(book.places || [],(p)=>p.name)])],
      ['place','地点备注','',{hint:'地图地点未建立时，可先填写名称。'}],['note','事件详情','',memo]],
    foreshadows: [['title','伏笔名称','',required],['plant','埋下章节',book.activeChapter,select(chapterChoices)],['state','状态','未收',select(foreshadowStates)],['payoff','计划回收',chaptersAhead,select(chapterChoices)],['note','埋收说明','',memo]],
    plotLinks: [['from','起点',book.activeChapter,plotEndpoint],['to','终点','',plotEndpoint],
      ['note','关联说明','',{...memo,placeholder:'例如「取得此物」「在此章登场」或「引出下一事件」'}]],
    volumes: [
      ['title','分卷名称','',required],
      ['outline','本卷卷纲','',{...memo,placeholder:'填写本卷的核心目标、冲突脉络、转折与收束；有了卷纲后，可按卷纲拆解多个章节'}]
    ]
  };
  const refinement=kind==='chapters' ? entry.refinement : null;
  const refineActions=kind==='chapters' && id ? `<div class="chapter-refinement span-2">
    <div class="actions">${btn('refine-chapter','提炼正文','spark','subtle')}
    ${refinement?btn('apply-chapter-refinement','应用已有提炼','','subtle'):''}
    ${btn('restore-chapter-fields','恢复原值','','subtle','hidden')}</div>
    <small class="chapter-refinement-status" role="status">${refinement?'正文已有提炼建议。':''}</small>
  </div>` : '';
  const removable = id && (kind !== 'volumes' || !book.chapters.some((c)=>c.volume===id && c.html?.trim()));
  const plotAttrs=defaults.plotCreate?` data-plot-create data-group="${e(defaults.plotGroup)}"`+
    (defaults.plotPosition?` data-plot-x="${e(defaults.plotPosition.x)}" data-plot-y="${e(defaults.plotPosition.y)}"`:''):'';
  const extraFields = kind === 'characters' ? characterExtraFields(book, entry, defaults) : '';
  const formMarkup = `<form id="entry-form" data-kind="${kind}" ${idattr(id)}${plotAttrs}>
    <div class="form-grid">${specs[kind].map(([key,label,value,options]) => field(key,label,entry[key] ?? defaults[key] ?? value,options)).join('')}${extraFields}${refineActions}<p class="form-error" role="alert"></p></div>
    ${modalFooter('保存',removable?btn('delete-entry','删除','','danger','data-kind="'+kind+'" '+idattr(id)):'')}</form>`;
  if (kind === 'characters' && id && entry?.id) {
    return `<div class="character-dialog-split">
      <div class="character-dialog-left">
        ${modalHeader('编辑角色', book.title)}
        ${formMarkup}
      </div>
      ${characterMindSidePanel(book, entry, mindUi)}
    </div>`;
  }
  return modalHeader((id?'编辑':'新增') + names[kind], book.title) + formMarkup;
}

const characterStatusLabels = {
  '在世': '在世（开篇存活）',
  '尚未出场': '尚未出场',
  '重伤或昏迷': '重伤或昏迷',
  '被囚或受控': '被囚或受控',
  '失踪或失散': '失踪或失散',
  '隐居或退场': '隐居或退场',
  '已故': '已故（开篇前已去世）'
};

export function describeCharacterLifeState(book, status, exitChapterId) {
  const st = status || '在世';
  const chNum = exitChapterId ? idx(book, exitChapterId) : 0;
  if (chNum > 0) {
    const leaveWord = st === '隐居或退场' ? '退场' : st === '失踪或失散' ? '失踪' : st === '被囚或受控' ? '受控' : st === '重伤或昏迷' ? '重伤' : '身死/下线';
    if (chNum === 1) return { label: `第 1 章起${leaveWord}`, tone: 'amber' };
    return { label: `第 1–${chNum - 1} 章${st === '尚未出场' ? '尚未出场' : '在世'} → 第 ${chNum} 章起${leaveWord}`, tone: 'amber' };
  }
  if (st === '已故') return { label: '开篇前已故', tone: 'muted' };
  if (st === '在世') return { label: '全程在世', tone: 'mint' };
  return { label: st, tone: 'blue' };
}

function characterExtraFields(book, entry, defaults) {
  const curColor = entry.color ?? defaults.color ?? 'mint';
  const curStatus = entry.status ?? defaults.status ?? '在世';
  const curExit = entry.exitChapter ?? defaults.exitChapter ?? '';
  const lifeBadge = describeCharacterLifeState(book, curStatus, curExit);
  const statusOptions = characterStatuses.map((s) => [s, characterStatusLabels[s] || s]);
  const exitOptions = [['', '无（全程存活 / 开篇前已故）'], ...choices(book.chapters, (c) => chapterLabel(book, c.id))];
  const narrativeFields = [
    ['personality', '性格与说话方式', '', { ...memo, placeholder: '例如：冷硬寡言、多疑克制、说话简短带压迫感，从不主动解释，绝不说闺中闲话' }],
    ['taboo', '防备底线与秘密（绝不降智/绝不妥协）', '', { ...memo, placeholder: '例如：防备女主逃跑，绝不会轻易透露船期、海图、守卫换班和采买路线；被套话时只会冷笑反问、沉默或反试探，绝不有问必答' }],
    ['note', '人物简介与故事线', '', memo]
  ];
  return `<div class="char-color-row span-2" role="radiogroup" aria-label="标记颜色">
      <span class="char-color-label">标记颜色</span>
      <div class="char-color-pills">${colors.map(([val, label]) => `<label class="char-color-pill tone-${e(val)}"><input type="radio" name="color" value="${e(val)}"${curColor === val ? ' checked' : ''}><i class="dot ${e(val)}" aria-hidden="true"></i><span>${e(label)}</span></label>`).join('')}</div>
    </div>
    <div class="char-life-card span-2">
      <div class="char-life-head">
        <strong>生命状态与下线节点</strong>
        <span id="char-life-summary" class="badge ${e(lifeBadge.tone)}">${e(lifeBadge.label)}</span>
      </div>
      <div class="char-life-controls">
        <label class="field"><span>开篇 / 当前状态</span>
          <select name="status">${statusOptions.map(([v, l]) => `<option value="${e(v)}"${String(v) === String(curStatus) ? ' selected' : ''}>${e(l)}</option>`).join('')}</select>
        </label>
        <label class="field"><span>剧情中身死 / 退场章节</span>
          <select name="exitChapter">${exitOptions.map(([v, l]) => `<option value="${e(v)}"${String(v) === String(curExit) ? ' selected' : ''}>${e(l)}</option>`).join('')}</select>
        </label>
      </div>
      <small class="char-life-hint">中途才去世或退场的角色：左侧保持「在世（开篇存活）」，右侧选定对应章节；写到该章前系统自动判为在世，该章起自动判为身死/退场。</small>
    </div>
    ${narrativeFields.map(([key, label, value, options]) => field(key, label, entry[key] ?? defaults[key] ?? value, options)).join('')}`;
}

function mindKindTone(kind) {
  return kind === '盘算' ? 'pink' : kind === '起疑' ? 'blue' : 'amber';
}

function renderSchemeCard(book, character, scheme, { showCharacter = false, busyImpactId = '' } = {}) {
  const evaluating = busyImpactId === scheme.id;
  const affectedNums = Array.isArray(scheme.affectedChapterNums) ? scheme.affectedChapterNums : [];
  const suggestions = Array.isArray(scheme.outlineSuggestions) ? scheme.outlineSuggestions : [];
  const statusTag = scheme.status === '待批' ? badge('待执卷人批阅', 'pink')
    : scheme.status === '准奏' ? badge('已准奏 · 生效中', 'mint')
    : scheme.status === '暗藏' ? badge('暗藏心底 · 潜台词', 'amber')
    : scheme.status === '已落子' ? badge('已落子', 'blue')
    : badge('已驳回', 'muted');
  return `<article class="mind-card is-${scheme.status}" data-scheme-id="${e(scheme.id)}">
    <div class="mind-card-head">
      <div class="mind-card-tags">
        ${showCharacter ? `<button type="button" class="mind-char-pill" data-action="edit-entry" data-kind="characters" ${idattr(character.id)} title="打开角色档案">${characterAvatar(character)}<strong>${e(character.name)}</strong></button>` : ''}
        ${badge(scheme.kind || '盘算', mindKindTone(scheme.kind))}
        ${statusTag}
        ${scheme.manual ? badge('执卷人亲批', 'muted') : ''}
      </div>
      <small class="muted">${e(scheme.volumeLabel ? `${scheme.volumeLabel.split(' · ')[0]} · ` : '')}${scheme.chapterNum ? `第${scheme.chapterNum}章` : '当前节点'}</small>
    </div>
    <p class="mind-card-content">“${e(scheme.content)}”</p>
    ${scheme.motive ? `<p class="mind-card-meta"><strong>底层私心：</strong>${e(scheme.motive)}</p>` : ''}
    ${scheme.impactHint && scheme.status === '待批' ? `<p class="mind-card-meta is-hint"><strong>可能波及：</strong>${e(scheme.impactHint)}</p>` : ''}
    ${scheme.note ? `<p class="mind-card-meta is-note"><strong>执卷人批语：</strong>${e(scheme.note)}</p>` : ''}
    ${evaluating ? `<p class="mind-impact-status">${icon('spark', 13)} 正在核查是否影响已写正文与后续章纲…</p>` : ''}
    ${affectedNums.length ? `<div class="mind-affected-bar"><span>已标红提示正文核查：</span>${affectedNums.map((num) => {
      const ch = book.chapters[num - 1];
      return ch ? `<button type="button" class="mind-ch-jump" data-action="jump-chapter-revisions" ${idattr(ch.id)}>第${num}章</button>` : '';
    }).join('')}</div>` : (scheme.status === '准奏' && scheme.impactChecked ? `<p class="mind-impact-ok">已核查已写正文：暂无冲突，已自动注入后续写稿记忆。</p>` : '')}
    ${suggestions.length ? `<div class="mind-outline-tips"><strong>后续未写章纲建议：</strong>${suggestions.map((s) => `<span>${s.chapterNumber ? `第${s.chapterNumber}章：` : ''}${e(s.suggestion)}</span>`).join('')}</div>` : ''}
    ${scheme.status === '待批' ? `
      <div class="mind-note-row">
        <input type="text" class="mind-note-input" data-scheme-note="${e(scheme.id)}" value="${e(scheme.note || '')}" placeholder="可选：写一句执卷人批语（准奏方向或驳回理由）…">
      </div>
      <div class="mind-card-actions">
        <button type="button" class="button primary small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="准奏" title="采纳此盘算并自动检测是否影响已写正文">${icon('check', 13)}准奏</button>
        <button type="button" class="button subtle small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="暗藏" title="不让TA真的做成，但保留为写正文时的内心执念与潜台词">暗藏心底</button>
        <button type="button" class="button danger small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="驳回" title="叉掉此想法，并记住不再重复提">${icon('close', 13)}叉掉</button>
        <button type="button" class="button subtle small" data-action="butler-read-scheme" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" title="按角色性别声线朗读这条折子">🔊 听TA说</button>
      </div>` : `
      <div class="mind-card-actions">
        ${scheme.status === '准奏' ? `<button type="button" class="button subtle small" data-action="mind-recheck-impact" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}"${evaluating ? ' disabled' : ''}>${icon('search', 13)}复查正文影响</button>` : ''}
        ${scheme.status === '准奏' || scheme.status === '暗藏' ? `<button type="button" class="button subtle small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="已落子">标为已落子</button>` : ''}
        ${scheme.status !== '驳回' ? `<button type="button" class="button subtle small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="驳回">叉掉</button>` : `<button type="button" class="button subtle small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="准奏">重新准奏</button>`}
        <button type="button" class="button subtle small" data-action="mind-decide" data-char="${e(character.id)}" data-scheme="${e(scheme.id)}" data-decision="删除">移除</button>
      </div>`}
  </article>`;
}

export function characterMindSidePanel(book, character, mindUi = {}) {
  const weight = inferMindWeight(character);
  const schemes = characterSchemes(character);
  const pending = schemes.filter((s) => s.status === '待批');
  const active = schemes.filter((s) => s.status === '准奏' || s.status === '暗藏');
  const archived = schemes.filter((s) => s.status === '已落子' || s.status === '驳回');
  const pulsing = Boolean(mindUi.pulsePending);
  const autoEnabled = mindUi.autoEnabled !== false;
  const busyImpactId = mindUi.evaluatingSchemeId || '';
  const directorBadge = pulsing
    ? `<span class="badge amber mind-director-badge"><span class="mind-live-dot" aria-hidden="true"></span>人物导演感知中…</span>`
    : autoEnabled
      ? `<span class="badge mint mind-director-badge"><span class="mind-live-dot is-idle" aria-hidden="true"></span>人物导演自发调度</span>`
      : `<span class="badge muted mind-director-badge">自动调度已暂停</span>`;
  return `<aside class="character-mind-pane" aria-label="角色心念与盘算">
    <header class="mind-pane-head">
      <div>
        <h3>${icon('spark', 15)} 心念与盘算</h3>
        <p>人物导演按剧情波动自主唤醒 · 执卷人朱批定夺</p>
      </div>
      ${directorBadge}
    </header>
    <div class="mind-weight-bar">
      <label><span>动念频率</span>
        <select data-mind-weight="${e(character.id)}" aria-label="动念频率权重">
          ${mindWeightOptions.map(([val, label]) => `<option value="${e(val)}"${weight === val ? ' selected' : ''}>${e(label)}</option>`).join('')}
        </select>
      </label>
      <small class="muted">${character.mindLastChapter ? `上次动念：第${character.mindLastChapter}章` : '静候人物导演唤醒'}</small>
    </div>
    <div class="mind-manual-box">
      <div class="mind-manual-row">
        <input type="text" id="mind-manual-text" placeholder="执卷人也可亲自手写一条盘算/妄想植入TA脑中…" maxlength="220">
        <select id="mind-manual-kind" aria-label="心念类型">${mindKinds.map((k) => `<option value="${e(k)}">${e(k)}</option>`).join('')}</select>
      </div>
      <div class="mind-manual-actions">
        <button type="button" class="button subtle small" data-action="mind-manual-add" data-char="${e(character.id)}" data-status="准奏">塞入并准奏</button>
        <button type="button" class="button subtle small" data-action="mind-manual-add" data-char="${e(character.id)}" data-status="暗藏">塞入暗藏心底</button>
      </div>
    </div>
    <div class="mind-pane-scroll">
      ${pulsing ? `<p class="mind-impact-status">${icon('spark', 13)} 人物导演正在巡检当前剧情与角色私心，随时可能有角色递来折子…</p>` : ''}
      ${pending.length ? `<section class="mind-group"><h4>待执卷人批阅（${pending.length}）</h4>${pending.map((s) => renderSchemeCard(book, character, s, { busyImpactId })).join('')}</section>` : ''}
      ${active.length ? `<section class="mind-group"><h4>生效中与暗藏心底（${active.length}）</h4>${active.map((s) => renderSchemeCard(book, character, s, { busyImpactId })).join('')}</section>` : ''}
      ${!pending.length && !active.length && !pulsing ? `<div class="mind-empty"><strong>${e(character.name)} 此刻按兵不动</strong><p>无需手动催促——人物导演智能体会根据剧情推进与「${e(weight)}」权重，在局势暗流涌动时自发让TA产生盘算、起疑或妄想，并排队呈上案头。</p></div>` : ''}
      ${archived.length ? `<details class="mind-archive"><summary>历史记录：已落子 / 已驳回（${archived.length}）</summary>${archived.map((s) => renderSchemeCard(book, character, s, { busyImpactId })).join('')}</details>` : ''}
    </div>
  </aside>`;
}

export function mindInboxDialog(book, ui = {}) {
  const tab = ui.mindInboxTab || 'pending';
  const pending = pendingSchemesList(book);
  const active = activeSchemesList(book);
  const archived = [];
  for (const character of (book?.characters || [])) {
    for (const scheme of characterSchemes(character)) {
      if (scheme.status === '已落子' || scheme.status === '驳回') archived.push({ character, scheme });
    }
  }
  archived.sort((a, b) => (b.scheme.updatedAt || b.scheme.createdAt || 0) - (a.scheme.updatedAt || a.scheme.createdAt || 0));
  const redChapters = bookPendingRevisionChapters(book);
  const pulseBusy = Boolean(ui.mindPulsePending);
  const autoEnabled = ui.autoCharacterMinds !== false;
  const busyImpactId = ui.mindEvaluatingSchemeId || '';
  const directorNote = ui.mindLastDirectorNote || '';
  const activeChIdx = book.activeChapter
    ? Math.max(0, (book.chapters || []).findIndex((c) => c.id === book.activeChapter))
    : currentStoryChapterIndex(book);
  const volInfo = resolveVolumeContextInfo(book, activeChIdx);
  const { appearedIds, unmetNames } = partitionCharactersByAppearance(book, activeChIdx);
  const volGuardNote = `当前锁卷：${volInfo.volumeLabel}（第${activeChIdx + 1}章） · 仅限已登场 ${appearedIds.size} 人动念` +
    (unmetNames.length ? `，已屏蔽 ${unmetNames.slice(0, 4).join('、')}${unmetNames.length > 4 ? ` 等 ${unmetNames.length} 位` : ''}后续卷未出场人物` : '');
  const body = tab === 'pending'
    ? (pending.length
        ? `<div class="mind-inbox-list">${pending.map(({ character, scheme }) => renderSchemeCard(book, character, scheme, { showCharacter: true, busyImpactId })).join('')}</div>`
        : `<div class="mind-empty"><strong>案头清净，众生暂按兵不动</strong><p>${autoEnabled ? '人物导演智能体正在后台巡检：随着你推进写作、切章或局势变动，各角色会按自身权重自发产生盘算与愿望，头像会自动排到右上角来找你。' : '人物导演自动调度已暂停，点击右上角即可恢复众生自发活动。'}</p></div>`)
    : tab === 'active'
      ? (active.length
          ? `<div class="mind-inbox-list">${active.map(({ character, scheme }) => renderSchemeCard(book, character, scheme, { showCharacter: true, busyImpactId })).join('')}</div>`
          : `<div class="mind-empty"><strong>暂无生效中或暗藏心底的心念</strong><p>当你「准奏」或「暗藏心底」某条角色盘算后，它会自动生效并注入后续写正文与总编剧的记忆中。</p></div>`)
      : tab === 'revisions'
        ? (redChapters.length
            ? `<div class="mind-revision-list">${redChapters.map(({ chapter, number, alerts }) => `<article class="mind-rev-row">
                <div class="mind-rev-head">
                  <div><span class="dot danger revision-alert" aria-hidden="true"></span><strong>第${number}章 · ${e(cleanChapterTitle(chapter.title))}</strong>${badge(`待核查 ${alerts.length} 条`, 'pink')}</div>
                  <button type="button" class="button primary small" data-action="jump-chapter-revisions" ${idattr(chapter.id)}>打开修改记录</button>
                </div>
                <ul class="mind-rev-bullets">${alerts.map((a) => `<li><strong>${e(a.characterName ? `[${a.characterName}] ` : '')}${e(a.summary)}</strong>${a.reason && a.reason !== a.summary ? `<span>${e(a.reason)}</span>` : ''}</li>`).join('')}</ul>
              </article>`).join('')}</div>`
            : `<div class="mind-empty"><strong>当前没有需要核查修改的红点章节</strong><p>凡是准奏的新心念若可能与已写正文冲突，对应章节会自动亮红点并汇总在这里，绝不擅自改动你的正文。</p></div>`)
        : (archived.length
            ? `<div class="mind-inbox-list">${archived.map(({ character, scheme }) => renderSchemeCard(book, character, scheme, { showCharacter: true, busyImpactId })).join('')}</div>`
            : `<div class="mind-empty"><strong>暂无历史归档记录</strong></div>`);

  return `<div class="mind-inbox-dialog">
    ${modalHeader('众生心念录 · 执卷人案头', `${book.title} · 人物导演智能体自主安排角色在幕后思谋、起疑与许愿`)}
    <div class="mind-inbox-toolbar">
      <nav class="mind-inbox-tabs" role="tablist">
        ${[
          ['pending', '待批折子', pending.length, pending.length ? 'pink' : 'muted'],
          ['active', '生效与暗藏', active.length, 'mint'],
          ['revisions', '待改红点章', redChapters.length, redChapters.length ? 'pink' : 'muted'],
          ['archived', '历史归档', archived.length, 'muted']
        ].map(([idKey, label, count, tone]) => `<button type="button" role="tab" class="mind-tab${tab === idKey ? ' active' : ''}" data-action="mind-inbox-tab" ${idattr(idKey)} aria-selected="${tab === idKey}"><span>${e(label)}</span><span class="badge ${tone}">${count}</span></button>`).join('')}
      </nav>
      <div class="mind-inbox-actions">
        <button type="button" class="button ${autoEnabled ? 'subtle' : 'primary'} small mind-director-toggle" data-action="mind-toggle-auto" title="由人物导演智能体自动决定何时唤醒角色自发产生盘算与愿望">
          <span class="mind-live-dot${autoEnabled ? (pulseBusy ? '' : ' is-idle') : ' is-paused'}" aria-hidden="true"></span>
          <span>${pulseBusy ? '人物导演感知中…' : (autoEnabled ? '人物导演自动调度：开' : '人物导演自动调度：暂停')}</span>
        </button>
      </div>
    </div>
    <div class="mind-director-banner"><strong>分卷门禁：</strong><span>${e(volGuardNote)}</span>${directorNote ? `<br><strong>人物导演纪要：</strong><span>${e(directorNote)}</span>` : ''}</div>
    <div class="mind-inbox-body">${body}</div>
    <footer class="dialog-foot">
      <span class="muted">人物导演会在写作推进、切章或闲暇脉动时自发唤醒角色；准奏后仅亮红点提示，绝不擅改已写正文。</span>
      ${btn('close', '收起案头', 'check', 'subtle')}
    </footer>
  </div>`;
}

export function globalForm(state, tab, profile, mcpState = {}) {
  const settings = state.global;
  const nav = [['display','外观与账号'],['ai','AI 模型'],['image','生图模型'],['mcp','MCP 智能体'],['writing','写作与快捷键'],['backup','备份']];
  const configs = {
    display:[
      ['author','本地作者名称',settings.author,required],
      ['theme','配色',settings.theme,select([['dark','夜色'],['light','纸白']])],
      ['font','正文字体',settings.font,select([['serif','宋体'],['sans','无衬线']])],
      ['fontSize','正文大小（px）',settings.fontSize,number(13,30)]
    ],
    writing: [
      ['saveDelay','自动保存间隔（秒）',settings.saveDelay,number(0,30)],
      ['recognitionInterval','正文 AI 识别间隔（秒）',settings.recognitionInterval,{...number(0,3600),hint:'只分析有修改的章节。设为 0 可关闭。'}],
      ['dailyGoal','每日新增字数目标',settings.dailyGoal,number(1,1000000)],
      ['shortcuts','启用快捷键（Ctrl / ⌘ + S 保存，Ctrl / ⌘ + K 搜索）',settings.shortcuts,{type:'checkbox'}]
    ]
  };
  return `<div class="global-settings-dialog">${modalHeader('全局设置','适用于本地工作区的所有作品')}
    <nav class="dialog-tabs" aria-label="设置分类">${nav.map(([id,label]) => btn('global',label,'','subtle '+(tab===id?'active':''),'data-tab="'+id+'"')).join('')}</nav>
    <div class="global-settings-body">${
      tab === 'backup' ? `<div class="global-tab-panel"><div class="global-tab-scroll"><div class="backup-grid">
        <article class="mcp-card"><div class="mcp-card-head"><strong>导出完整备份</strong><span class="badge blue">JSON</span></div>
          <p>导出全部作品、大纲、角色、世界设定、剧情连线与全局偏好设置，便于跨设备迁移或定期留档。</p>
          <div class="mcp-card-actions">${btn('backup','导出 JSON 备份','download','primary small')}</div></article>
        <article class="mcp-card"><div class="mcp-card-head"><strong>导入备份文件</strong><span class="badge muted">新增作品</span></div>
          <p>从历史 JSON 备份恢复内容；导入时会自动作为独立作品加入书库，不会覆盖现有草稿。</p>
          <div class="mcp-card-actions">${btn('restore','导入 JSON 文件','plus','subtle small')}</div></article>
      </div></div><footer class="dialog-foot"><span class="muted">所有数据默认实时保存在本机工作区目录</span>${btn('close','完成','check','primary')}</footer></div>`
      : tab === 'ai' ? modelForm(settings,profile,mcpState)
      : tab === 'image' ? imageModelForm(settings.imageModel)
      : tab === 'mcp' ? mcpAgentsPanel(settings,mcpState)
      : `<form id="global-form" class="global-tab-panel"><div class="global-tab-scroll"><div class="form-grid">${configs[tab].map((args) => field(...args)).join('')}
        <p class="form-error" role="alert"></p></div></div><footer class="dialog-foot">
          <p class="preference-status muted" role="status">更改自动保存</p><div><button type="submit" class="button primary">完成</button></div>
        </footer></form>`
    }</div></div>`;
}
function mcpAgentsPanel(settings, mcpState = {}) {
  const mcpUrl = mcpState.mcpUrl || (typeof location !== 'undefined' ? `${location.origin}/mcp` : 'http://127.0.0.1:4173/mcp');
  const enabled = mcpState.mcpEnabled ?? (settings.mcpEnabled !== false);
  const clis = mcpState.clis || {};
  const agentsMap = mcpState.agents || {};
  const busyAgent = mcpState.busyAgent || {};
  const stats = mcpState.mcpStats || {};
  const expandedId = mcpState.expandedId || '';
  const preferredMember = settings.preferredMemberAgent || 'doubao';
  const preferredIsMcp = (settings.preferredModelId || settings.activeModelId) === 'mcp';

  const lastActivity = stats.lastCallAt
    ? `最近连接：${stats.lastClient || 'MCP 客户端'}${stats.lastTool ? ` · 调用 ${stats.lastTool}` : ''}（累计 ${stats.callsCount || 0} 次）`
    : '等待外部 MCP 智能体连接…';

  const detectedCount = Object.values(agentsMap).filter((a) => a?.installed).length;
  const connectedCount = Object.values(agentsMap).filter((a) => a?.connected).length;
  const sortedPresets = [...mcpClientPresets].sort((a, b) => {
    const score = (p) => {
      const info = agentsMap[p.id];
      if (info?.connected) return 0;
      if (info?.installed) return 1;
      if (p.id === 'generic') return 3;
      return 2;
    };
    return score(a) - score(b);
  });

  return `<div class="global-tab-panel mcp-center">
    <div class="global-tab-scroll">
    <section class="mcp-status-card${enabled ? ' active' : ''}">
      <div class="mcp-status-top">
        <div>
          <h3>${icon('link',15)}山海诡卷内置 MCP 服务 <span class="badge ${enabled?'mint':'muted'}">${enabled?'运行中':'已暂停'}</span>${preferredIsMcp?'<span class="badge mint">当前启动首选</span>':''}${connectedCount?`<span class="badge blue">已连接 ${connectedCount} 个智能体</span>`:''}</h3>
          <p class="mcp-status-sub">选择 MCP 模式后，系统会自动关闭且不再自动启动本地 Ollama 服务，以节省显存；随时可在「AI 模型」选项卡或右上角切回本地模型。</p>
        </div>
        <div class="actions">
          ${btn('set-preferred-model', preferredIsMcp ? '已设为首选' : '设为首选', 'check', preferredIsMcp ? 'subtle small' : 'primary small', idattr('mcp') + (preferredIsMcp ? ' disabled' : ' title="记住使用 MCP 智能体模式，启动软件时不自动开启本地 Ollama"'))}
          ${btn('mcp-toggle', enabled ? '暂停服务' : '开启服务', enabled ? 'close' : 'check', 'subtle small')}
          ${btn('mcp-self-test', mcpState.testing ? '检测中…' : '自检连通', 'spark', 'subtle small', mcpState.testing ? 'disabled' : '')}
          ${btn('mcp-detect', mcpState.detecting ? '识别中…' : '重新扫描', 'search', 'subtle small', mcpState.detecting ? 'disabled' : '')}
        </div>
      </div>
      <div class="mcp-url-row">
        <code>${e(mcpUrl)}</code>
        ${btn('mcp-copy-url','复制地址','copy','subtle small')}
        <span class="mcp-live-meta">${e(mcpState.testMessage || (detectedCount ? `已识别本机 ${detectedCount} 个智能体 · ${lastActivity}` : lastActivity))}</span>
      </div>
    </section>

    <section class="mcp-section">
      <div class="mcp-section-head">
        <h4>一、本机智能体自动识别与一键连接（免复制配置 · 0 API Token）</h4>
        <small>已识别的智能体自动置顶；账号与额度支持命令行自动读取或直达官方用量页</small>
      </div>
      <div class="mcp-preset-grid">
        ${sortedPresets.map((preset) => {
          const info = agentsMap[preset.id] || null;
          const isGeneric = preset.id === 'generic';
          const installed = Boolean(info?.installed || (preset.cli && clis[preset.cli]));
          const connected = Boolean(info?.connected);
          const urlMismatch = Boolean(info?.urlMismatch);
          const busy = busyAgent[preset.id] || '';
          const isOpen = expandedId === preset.id;
          const snippet = buildMcpConfigSnippet(preset.id, mcpUrl);
          const statusBadge = isGeneric
            ? `<span class="badge muted">${e(preset.tag)}</span>`
            : connected ? '<span class="badge mint">已连接</span>'
            : urlMismatch ? '<span class="badge amber">端口待更新</span>'
            : installed ? '<span class="badge blue">本机已安装</span>'
            : '<span class="badge muted">未安装</span>';
          const acct = info?.account || {};
          const acctLine = !isGeneric && info
            ? [acct.label, acct.plan ? `(${acct.plan})` : ''].filter(Boolean).join(' ')
            : '';
          let primaryActions = '';
          if (isGeneric) {
            primaryActions = `${btn('mcp-copy-preset','复制通用配置','copy','subtle small',idattr(preset.id))}`;
          } else if (busy) {
            primaryActions = `<button type="button" class="button primary small" disabled>${e(busy)}</button>`;
          } else if (connected) {
            primaryActions = `${btn('mcp-connect','已连接','check','subtle small active',idattr(preset.id)+' disabled')}
              ${btn('mcp-disconnect','断开连接','close','subtle small',idattr(preset.id))}`;
          } else if (installed) {
            primaryActions = `${btn('mcp-connect', urlMismatch ? '一键更新连接' : '一键连接', 'link', 'primary small', idattr(preset.id))}
              ${info?.canInstallCli ? btn('mcp-install', '安装 CLI', 'download', 'subtle small', idattr(preset.id) + ' title="自动安装官方 CLI 以读取登录账号"') : ''}`;
          } else if (info?.canAutoInstall) {
            primaryActions = `${btn('mcp-install', info.installLabel || '一键下载并连接', 'download', 'primary small', idattr(preset.id))}`;
          } else if (info?.downloadUrl) {
            primaryActions = `<a class="button subtle small" href="${e(info.downloadUrl)}" target="_blank" rel="noopener noreferrer">${icon('download',13)}前往官网下载</a>
              ${btn('mcp-connect','提前写入配置','link','subtle small',idattr(preset.id))}`;
          } else {
            primaryActions = `${btn('mcp-connect','一键连接','link','primary small',idattr(preset.id))}`;
          }
          return `<article class="mcp-card${connected ? ' connected' : installed ? ' detected' : ''}">
            <div class="mcp-card-head">
              <strong>${e(preset.name)}</strong>
              ${statusBadge}
            </div>
            <p>${e(preset.summary)}</p>
            ${!isGeneric && info ? `<div class="mcp-agent-meta">
              <div class="mcp-meta-row"><span>${icon('users',12)} ${e(acctLine || '检测中…')}</span>${acct.quotaUrl ? `<a class="mcp-quota-link" href="${e(acct.quotaUrl)}" target="_blank" rel="noopener noreferrer">查看额度 ↗</a>` : ''}</div>
              ${acct.quotaNote ? `<div class="mcp-meta-sub">${e(acct.quotaNote)}</div>` : ''}
              ${info.configPath ? `<div class="mcp-meta-path" title="${e(info.configPath)}">${icon('file',11)} ${e(info.configPath)}</div>` : ''}
            </div>` : ''}
            <div class="mcp-card-actions">
              ${primaryActions}
              ${btn('mcp-toggle-snippet', isOpen ? '收起' : '配置', isOpen ? 'up' : 'down', 'subtle small', idattr(preset.id))}
            </div>
            ${isOpen ? `<div class="mcp-snippet-box"><small>${e(preset.guide)}</small><pre>${e(snippet)}</pre>
              ${!isGeneric ? btn('mcp-copy-preset','复制备用配置','copy','subtle small',idattr(preset.id)) : ''}</div>` : ''}
          </article>`;
        }).join('')}
      </div>
    </section>

    <section class="mcp-section">
      <div class="mcp-section-head">
        <h4>二、会员对话外接预设（豆包 / DeepSeek 等无 MCP 网页与客户端 · 0 API Token）</h4>
        <small>选定你的首选会员助手后，正文页底部可一键「复制写作包」并「回填正文」</small>
      </div>
      <div class="mcp-member-grid">
        ${memberAgentPresets.map((agent) => {
          const selected = preferredMember === agent.id;
          return `<article class="mcp-member-card${selected ? ' selected' : ''}">
            <div class="mcp-card-head">
              <strong>${e(agent.name)}</strong>
              ${selected ? '<span class="badge mint">当前首选</span>' : ''}
            </div>
            <p>${e(agent.desc)}</p>
            <div class="mcp-card-actions">
              ${btn('mcp-pick-member', selected ? '已设为首选' : '设为首选', 'check', selected ? 'subtle small' : 'primary small', idattr(agent.id) + (selected ? ' disabled' : ''))}
              <a class="button subtle small" href="${e(agent.url)}" target="_blank" rel="noopener noreferrer">打开网页</a>
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>

    </div>
    <footer class="dialog-foot">
      <span class="muted">自动写入配置前会保留 .shanhai.bak 备份，随时可一键断开，不影响你原有的其他 MCP 服务</span>
      ${btn('close','完成','check','primary')}
    </footer>
  </div>`;
}
function imageModelForm(profile={}) {
  const provider=profile.provider || 'volcano';
  return `<form id="image-model-form" class="global-tab-panel"><div class="global-tab-scroll"><div class="form-grid">
    ${field('provider','服务商',provider,select([['volcano','火山方舟'],['custom','自定义生图接口']]))}
    ${field('model','生图模型名称',profile.model,{required:true,placeholder:'填写生图模型 ID 或接入点 ID'})}
    <div class="span-2 image-endpoint" ${provider==='custom'?'':'hidden'}>
      ${field('endpoint','生图接口地址',profile.endpoint,{placeholder:'https://api.example.com/v1/images/generations'})}
      ${field('requestBase64','请求 Base64 图片',profile.requestBase64 ?? true,{type:'checkbox'})}
    </div>
    <div class="span-2">${field('key','生图 API Key','',{type:'password',hint:profile.credentialRef?'密钥已加密保存。留空可沿用。':'密钥会加密保存在当前浏览器。'})}</div>
    <p class="form-error" role="alert"></p>
    </div></div>${modalFooter('保存生图模型')}</form>`;
}
function modelWritingStrength(p) {
  const m = String(p?.model || '').toLowerCase();
  if (m.includes('gemma4:26b')) return '写作优势：Gemini 同源 MoE，画面感与长短句节奏自然，出字快，256K 上下文适合做主力写正文。';
  if (m.includes('gemma4:31b')) return '写作优势：Gemini 同源 31B 旗舰，文笔细腻、情绪留白与人物张力上限最高，适合重点章精修。';
  if (m.includes('gemma4:12b') || m.includes('gemma3')) return '写作优势：Google Gemma 家族，少说教、画面感强，全显存响应轻快。';
  if (m.includes('qwen3:30b') || m.includes('2507')) return '写作优势：30B MoE 非思考直出版，去 AI 味强推、256K 长记忆不易吃书，擅长大纲推演与稳健续写。';
  if (m.includes('glm4') || m.includes('glm-4')) return '写作优势：智谱原生中文语感，古风遣词与人物对白接地气、人情味浓，全显存极速出稿。';
  if (m.includes('deepseek')) return '写作优势：云端旗舰级推理与文笔，擅长古言情感拉扯、权谋伏笔与复杂多线逻辑闭环。';
  if (m.includes('claude')) return '写作优势：长篇文学质感与细腻心理描写口碑极佳，几乎无 AI 八股味。';
  if (m.includes('gemini')) return '写作优势：超长上下文吞吐与氛围叙事出色，适合整卷连贯创作。';
  if (m.includes('doubao')) return '写作优势：网文爽点节奏明快、对话生动流畅，适合快速推进章节剧情。';
  return p?.provider === 'local' ? '写作优势：本机免费零 Token 消耗，支持离线长篇写作与设定维护。' : '写作优势：云端 API 推理模型，适合长篇创作与设定推演。';
}
export function describeLocalContext(tokens) {
  const val = normalizeLocalContextLength(tokens);
  const k = Math.round(val / 1024);
  const approxHan = (val * 1.28 / 10000).toFixed(1);
  if (val <= 16384) return { val, k, approxHan, badge: '省显存 · 极速', tone: 'blue', tip: '显存占用最低、出字最快，适合短中篇单章或 9B 小模型；整卷大纲拆解可能会偏紧。' };
  if (val <= 32768) return { val, k, approxHan, badge: '黄金均衡（推荐）', tone: 'mint', tip: '日常写长篇、连写本卷、拆章纲与连续性审校最均衡的甜点位，兼顾显存、速度与防吃书。' };
  if (val <= 65536) return { val, k, approxHan, badge: '长文大显存', tone: 'amber', tip: '可容纳更长前文与设定，KV 显存占用明显增大；若显存不足回落内存会导致生成变慢。' };
  return { val, k, approxHan, badge: '超大显存慎用', tone: 'pink', tip: '仅建议 32GB–48GB+ 大显存显卡使用；本地 9B–31B 模型在超长上下文下速度会显著下降。' };
}
function modelForm(settings, profile, mcpState = {}) {
  const profiles = settings.modelProfiles || [];
  const preferredId = settings.preferredModelId || settings.activeModelId || '';
  const activeId = settings.activeModelId || '';
  const usageMap = settings.aiUsage || {};
  const balanceMap = mcpState.balances || {};
  const savedCtx = normalizeLocalContextLength(settings.localContextLength);
  const draftCtx = normalizeLocalContextLength(mcpState.localCtxDraft || savedCtx);
  const ctxIdx = Math.max(0, localContextSteps.indexOf(draftCtx));
  const ctxMeta = describeLocalContext(draftCtx);
  const ctxBusy = Boolean(mcpState.localCtxBusy);
  const ctxDirty = draftCtx !== savedCtx;
  const alternatives = profiles.filter(({ id }) => id !== profile.id);
  const fields = [
    ['provider','服务商',profile.provider,select([['deepseek','DeepSeek'],['openai','OpenAI'],['volcano','火山方舟'],['local','本地 Ollama'],['custom','自定义模型']])],
    ['model','模型名称',profile.model,{placeholder:'填写模型 ID 或火山方舟接入点 ID'}],
    ['endpoint','接口地址',profile.endpoint,{placeholder:'https://api.example.com/v1',hint:'使用 OpenAI 兼容的 Base URL 或完整 Chat Completions 地址。'}],
    ['key','API Key','',{type:'password',hint:'加密保存在当前浏览器。'}]
  ];
  const preferredCards = profiles.map((p) => {
    const isPreferred = preferredId === p.id;
    const isActive = activeId === p.id;
    const isLocal = p.provider === 'local';
    const u = usageMap[p.id] || {};
    const bal = balanceMap[p.id];
    const strength = modelWritingStrength(p);
    const balText = bal?.pending ? '正在读取实时余额…'
      : bal?.error ? bal.error
      : bal?.supported && bal.balances?.length
        ? `实时余额：${bal.balances.map((b) => `${b.currency} ${b.total}`).join(' · ')}`
      : `模型 ID：${p.model}`;
    return `<article class="mcp-card model-preferred-card${isPreferred ? ' connected' : isActive ? ' detected' : ''}">
      <div class="mcp-card-head">
        <strong>${e(modelProfileLabel(p))}</strong>
        <div class="model-card-badges">
          <span class="badge ${isLocal ? 'blue' : 'muted'}">${isLocal ? '本地部署' : '云端 API'}</span>
          ${isPreferred ? '<span class="badge mint">启动首选</span>' : isActive ? '<span class="badge amber">当前使用</span>' : ''}
        </div>
      </div>
      <p class="model-strength-note">${e(strength)}</p>
      <div class="mcp-agent-meta">
        <div class="mcp-meta-row"><span>本地统计：今日 ${u.todayCalls || 0} 次 · 累计 ${u.totalCalls || 0} 次 · 估算 ${Math.round((u.estTokens || 0) / 1000)}k tokens</span></div>
        <div class="mcp-meta-sub">${e(balText)}</div>
      </div>
      <div class="mcp-card-actions">
        ${btn('set-preferred-model', isPreferred ? '已设为首选' : '设为首选', 'check', isPreferred ? 'subtle small' : 'primary small', idattr(p.id) + (isPreferred ? ' disabled' : ' title="记住此模型为启动首选，下次启动系统自动开启此服务"'))}
        ${p.provider === 'deepseek' ? btn('mcp-check-balance', bal?.pending ? '查询中…' : '查余额', 'spark', 'subtle small', idattr(p.id) + (bal?.pending ? ' disabled' : '')) : ''}
        ${btn('edit-model-profile', '编辑', 'edit', 'subtle small', idattr(p.id))}
      </div>
    </article>`;
  }).join('');

  return `<form id="model-form" class="global-tab-panel model-center" ${idattr(profile.id)}>
    <div class="global-tab-scroll">
      <section class="mcp-section">
        <div class="mcp-section-head">
          <h4>一、已部署模型与启动首选</h4>
          <small>设为首选后系统会永久记住，下次启动自动开启该服务（若改选 MCP 智能体则不启本地模型）</small>
        </div>
        <div class="mcp-preset-grid">
          ${preferredCards || '<p class="muted">暂无已配置模型，请在下方新增配置。</p>'}
        </div>
      </section>
      <section class="mcp-section model-editor-divider">
        <div class="mcp-section-head">
          <h4>二、本地模型上下文窗口（Ollama）</h4>
          <small>控制本地模型单次可记住的设定与前文总量（云端 API 模型按各自原生窗口，不受此限制）</small>
        </div>
        <div class="local-ctx-card" id="local-ctx-card">
          <div class="local-ctx-head">
            <div class="local-ctx-readout">
              <strong id="local-ctx-k">${ctxMeta.k}K</strong>
              <span id="local-ctx-detail">${fmt(ctxMeta.val)} tokens · 约 ${ctxMeta.approxHan} 万汉字</span>
              <span id="local-ctx-badge" class="badge ${ctxMeta.tone}">${ctxMeta.badge}</span>
            </div>
            ${btn('apply-local-context', ctxBusy ? '热载生效中…' : (ctxDirty ? `应用 ${ctxMeta.k}K` : '已应用'), 'check', ctxDirty ? 'primary small' : 'subtle small', 'id="local-ctx-apply-btn"' + (ctxBusy ? ' disabled' : ''))}
          </div>
          <input type="range" id="local-ctx-slider" class="local-ctx-slider" min="0" max="${localContextSteps.length - 1}" step="1" value="${ctxIdx}" aria-label="本地模型上下文长度"${ctxBusy ? ' disabled' : ''}>
          <div class="local-ctx-ticks" role="group" aria-label="常用上下文档位">
            ${localContextSteps.map((step, i) => {
              const k = Math.round(step / 1024);
              const isRec = step === 32768;
              return `<button type="button" class="local-ctx-tick${i === ctxIdx ? ' active' : ''}${isRec ? ' is-rec' : ''}" data-action="pick-local-context" ${idattr(step)} title="设为 ${k}K（${fmt(step)} tokens）">${k}K${isRec ? '<em>推荐</em>' : ''}</button>`;
            }).join('')}
          </div>
          <p class="local-ctx-tip" id="local-ctx-tip">${e(ctxMeta.tip)}</p>
        </div>
      </section>
      <section class="mcp-section model-editor-divider">
        <div class="mcp-section-head">
          <h4>三、${profile.id ? '编辑模型配置' : '新增模型配置'}</h4>
          <small>可修改名称、模型 ID、接口地址或新增云端 / 本地配置</small>
        </div>
        <div class="form-grid model-fields-grid">
          <div class="model-profile-selector span-2">
            <div class="model-name-field">
              ${field('name','配置名称',profile.name,{placeholder:profile.model || '例如 方舟写作'})}
              ${alternatives.length?`<div class="model-profile-arrow">${icon('down',16)}
                <select name="profile" aria-label="切换配置" title="切换配置"><option value="">切换配置</option>${alternatives.map((entry)=>
                  `<option value="${e(entry.id)}">${e(modelProfileLabel(entry))}</option>`).join('')}</select></div>`:''}
            </div>
            ${btn('new-model','新增配置','plus','subtle')}
          </div>
          ${fields.map((args)=>field(...args)).join('')}
          <div class="model-test span-2">${btn('test-model','测试连接','link','subtle')}
            <p class="model-test-status" role="status" aria-live="polite"></p></div>
          <p class="form-error" role="alert"></p>
          ${profile.id?`<div class="model-delete-confirm span-2" id="model-delete-confirm" role="group" aria-label="删除配置确认" hidden>
            <p>删除「${e(modelProfileLabel(profile))}」及其保存的密钥？</p><div class="actions">
            ${btn('model-delete-prompt','保留配置','','subtle')}${btn('confirm-delete-model','确认删除','','danger',idattr(profile.id))}</div></div>`:''}
        </div>
      </section>
    </div>
    ${modalFooter('保存并启用',profile.id?btn('model-delete-prompt','删除配置','','danger','aria-expanded="false" aria-controls="model-delete-confirm"'):'')}
  </form>`;
}
function writingRulesPanelBody(book, globalSettings = null, { category = '全部', editingId = '', creating = false } = {}) {
  const rules = bookWritingRules(book, globalSettings);
  const categories = ['全部', ...writingRuleCategories];
  const visible = category === '全部' ? rules : rules.filter((r) => r.category === category);
  const hasGlobalTemplate = Array.isArray(globalSettings?.writingRules) && globalSettings.writingRules.length > 0;
  const catTone = { '本书限制':'pink', '去AI味':'mint', '情绪与心理':'pink', '叙事与画面':'blue', '节奏与张力':'amber', '红线与自定义':'muted' };

  const ruleEditor = (rule = null) => {
    const isNew = !rule;
    const defaultCat = rule?.category || (category !== '全部' ? category : '本书限制');
    return `<form id="writing-rule-form" class="rule-editor-card" ${rule ? idattr(rule.id) : ''}>
      <div class="rule-editor-head">
        <input type="text" name="title" value="${e(rule?.title || '')}" required maxlength="60" placeholder="规则名称（如：古风克制对白、严禁说教）" aria-label="规则名称">
        <select name="category" aria-label="规则分类">${writingRuleCategories.map((cat) =>
          `<option value="${e(cat)}"${cat === defaultCat ? ' selected' : ''}>${e(cat)}</option>`).join('')}</select>
      </div>
      <textarea name="detail" rows="4" required maxlength="1200" placeholder="写明 AI 写正文时必须遵守的具体要求或避坑点（越具体，去AI味与情绪效果越好）…" aria-label="规则具体要求">${e(rule?.detail || '')}</textarea>
      <p class="form-error" role="alert"></p>
      <div class="rule-editor-foot">
        <label class="checkbox-line"><input type="checkbox" name="enabled" ${isNew || rule?.enabled ? 'checked' : ''}><span>保存后立即启用</span></label>
        <div class="actions">
          ${btn('rule-cancel-edit','取消','','subtle small')}
          <button class="button primary small" type="submit">${icon('check',14)}${isNew ? '添加规则' : '保存修改'}</button>
        </div>
      </div>
    </form>`;
  };

  return `<div class="rules-center-toolbar">
      <div class="rules-category-tabs" role="tablist" aria-label="规则分类">
        ${categories.map((cat) => {
          const list = cat === '全部' ? rules : rules.filter((r) => r.category === cat);
          const on = list.filter((r) => r.enabled).length;
          return `<button type="button" role="tab" class="button subtle small${cat === category ? ' active' : ''}" data-action="rule-filter" ${idattr(cat)} aria-selected="${cat === category}">${e(cat)} <small>${on}/${list.length}</small></button>`;
        }).join('')}
      </div>
      <div class="rules-center-actions">
        ${btn('rule-new','新建自定义规则','plus','primary small',creating ? 'disabled' : '')}
        ${btn('rule-enable-all','全选当前','','subtle small')}
        ${btn('rule-disable-all','清空当前','','subtle small')}
        ${btn('rule-reset-defaults','恢复内置默认','undo','subtle small')}
        ${btn('rule-save-global','设为全局模板','cloud','subtle small','title="将当前通用规则保存为所有新作品的默认模板"')}
        ${hasGlobalTemplate ? btn('rule-import-global','从全局导入','download','subtle small') : ''}
      </div>
    </div>
    <div class="rules-list">
      ${creating ? ruleEditor(null) : ''}
      ${visible.map((rule) => {
        if (editingId && editingId === rule.id) return ruleEditor(rule);
        return `<article class="rule-card${rule.enabled ? ' enabled' : ''}">
          <label class="rule-toggle" title="${rule.enabled ? '点击关闭此规则' : '点击启用此规则'}">
            <input type="checkbox" data-action="rule-toggle" ${idattr(rule.id)} ${rule.enabled ? 'checked' : ''}>
          </label>
          <div class="rule-body">
            <div class="rule-head">
              <strong>${e(rule.title)}</strong>
              <span class="badge ${catTone[rule.category] || 'muted'}">${e(rule.category)}</span>
              ${rule.source ? `<span class="rule-origin">${e(rule.source)}</span>` : ''}
              ${rule.builtin ? '<span class="rule-origin">内置</span>' : '<span class="rule-origin custom">自定义</span>'}
            </div>
            <p>${e(rule.detail)}</p>
          </div>
          <div class="rule-actions">
            ${ib('rule-edit','编辑规则','edit',idattr(rule.id))}
            ${ib('rule-delete','删除规则','close',idattr(rule.id))}
          </div>
        </article>`;
      }).join('') || '<p class="muted rules-empty">当前分类下暂无规则，点击「新建自定义规则」添加你的专属写文要求。</p>'}
    </div>`;
}

function writingStylePanelBody(book, globalSettings = null, { styleCategory = '全部', creatingStyle = false } = {}) {
  const presets = allWritingStylePresets(globalSettings);
  const hasCustom = presets.some((p) => p.custom);
  const categories = ['全部', ...(hasCustom ? ['自定义'] : []), ...writingStyleCategories];
  const activeCat = categories.includes(styleCategory) ? styleCategory : '全部';
  const visible = activeCat === '全部' ? presets : presets.filter((p) => p.category === activeCat);
  const info = activeWritingStyle(book, globalSettings);

  return `<div class="style-center-body">
    <div class="rules-center-toolbar style-toolbar">
      <div class="rules-category-tabs" role="tablist" aria-label="文笔分类">
        ${categories.map((cat) => {
          const count = cat === '全部' ? presets.length : presets.filter((p) => p.category === cat).length;
          return `<button type="button" role="tab" class="button subtle small${cat === activeCat ? ' active' : ''}" data-action="style-filter" ${idattr(cat)} aria-selected="${cat === activeCat}">${e(cat)} <small>${count}</small></button>`;
        }).join('')}
      </div>
      <div class="rules-center-actions">
        ${btn('style-new-custom','新建自定义文笔','plus','primary small',creatingStyle ? 'disabled' : '')}
        ${info.active ? btn('style-clear','清空文笔','close','subtle small') : ''}
      </div>
    </div>
    ${creatingStyle ? `<form id="custom-style-form" class="rule-editor-card style-create-card">
      <div class="rule-editor-head">
        <input type="text" name="name" required maxlength="32" placeholder="自定义文笔名称（如：冷艳古言拉扯风、我的旧稿笔法）" aria-label="文笔名称">
        <input type="text" name="summary" required maxlength="90" placeholder="一句话特点简介（显示在卡片上）" aria-label="文笔简介">
      </div>
      <textarea name="prompt" rows="3" required maxlength="1200" placeholder="写明 AI 写正文时要遵循的句式节奏、用词质感、对白韵味与描写侧重…" aria-label="文笔执行要求"></textarea>
      <p class="form-error" role="alert"></p>
      <div class="rule-editor-foot">
        <span class="muted" style="font-size:12px;">保存后将加入自定义文笔卡片，所有作品通用</span>
        <div class="actions">
          ${btn('style-cancel-custom','取消','','subtle small')}
          <button class="button primary small" type="submit">${icon('check',14)}保存并选用</button>
        </div>
      </div>
    </form>` : ''}
    <div class="style-preset-grid">
      ${visible.map((preset) => {
        const selected = info.id === preset.id;
        return `<article class="style-card${selected ? ' selected' : ''}">
          <button type="button" class="style-card-btn" data-action="style-pick" ${idattr(preset.id)} aria-pressed="${selected}">
            <div class="style-card-head">
              <span class="style-card-icon">${icon(preset.icon || 'edit', 15)}</span>
              <strong>${e(preset.name)}</strong>
              <span class="badge ${selected ? 'mint' : 'muted'}">${selected ? '已选用' : e(preset.category)}</span>
            </div>
            <p>${e(preset.summary)}</p>
          </button>
          ${preset.custom ? `<button type="button" class="icon-button style-card-del" data-action="style-delete-custom" ${idattr(preset.id)} title="删除自定义文笔" aria-label="删除自定义文笔">${icon('close',14)}</button>` : ''}
        </article>`;
      }).join('')}
    </div>
    <form id="project-style-form" class="style-custom-panel" ${idattr(book.id)}>
      ${info.name ? `<div class="style-selected-hint">${icon('spark',14)}<span><strong>当前文笔：${e(info.name)}</strong> — ${e(info.prompt)}</span></div>` : ''}
      <div class="style-custom-grid">
        <label class="field">
          <span>补充文笔微调（选填）</span>
          <textarea name="style" rows="3" maxlength="1200" placeholder="在所选文笔基础上补充细节要求，或不选预设直接手写你的专属文笔要求…">${e(info.customNote || '')}</textarea>
        </label>
        <label class="field">
          <span class="plot-field-head"><span>文笔参考样段（选填，仿写节奏与语感）</span>${info.presetSample && (book.settings?.styleSample || '').trim() && (book.settings?.styleSample || '').trim()!==info.presetSample ? btn('style-reset-sample','恢复流派样段','undo','subtle small') : ''}</span>
          <textarea name="styleSample" rows="4" maxlength="2400" placeholder="选中上方流派会自动填入示范样段；你也可以直接修改或粘贴 1–3 段自己喜欢的范文，AI 会模仿其句式长短、用词质感与对白呼吸（严禁照抄原句）…">${e(book.settings?.styleSample || info.presetSample || '')}</textarea>
        </label>
      </div>
      <footer class="dialog-foot style-foot">
        <span class="muted" style="font-size:12px;">写正文、局部改写和外部智能体写作包都会自动应用当前文笔参考</span>
        <div class="actions">
          ${btn('close','关闭','','subtle')}
          <button type="submit" class="button primary">${icon('check',14)}保存文笔设置</button>
        </div>
      </footer>
    </form>
  </div>`;
}

export function projectForm(book, globalSettings = null, projectUi = {}, rulesUi = {}) {
  const settings = book.settings;
  const rules = bookWritingRules(book, globalSettings);
  const activeCount = rules.filter((r) => r.enabled).length;
  const styleInfo = activeWritingStyle(book, globalSettings);
  const tab = ['basic','style','fingerprint','rules'].includes(projectUi.tab) ? projectUi.tab : 'basic';
  const hasFp = Boolean(String(book.deaiFingerprint || '').trim());
  const tabs = [
    ['basic', '基础信息'],
    ['style', styleInfo.name ? `写作文笔参考 · ${styleInfo.name}` : '写作文笔参考'],
    ['fingerprint', hasFp ? '风格指纹卡 ✓' : '风格指纹卡'],
    ['rules', `写作规则中心 (${activeCount}/${rules.length})`]
  ];
  const configs = [
    ['title','作品名称',book.title,required],['genre','体裁',settings.genre,required],
    ['platform','目标平台',settings.platform,select(['番茄','起点','晋江','长佩','其他'])],
    ['perspective','视角人称',settings.perspective,select(['第一人称','第二人称','第三人称','多视角'])],
    ['tense','时态',settings.tense,select(['过去时','现在时','混合时态'])],
    ['chapterGoal','章节字数目标',settings.chapterGoal,number(1,1000000)],
    ['payoffDelay','默认伏笔回收间隔（章）',settings.payoffDelay,number(0,10000)],
    ['sensitive','敏感词库',settings.sensitive,{...memo,hint:'用逗号或换行分隔，写正文与扫描时严禁出现。'}]
  ];
  const body = tab === 'style'
    ? writingStylePanelBody(book, globalSettings, projectUi)
    : tab === 'fingerprint'
      ? styleFingerprintPanelBody(book)
      : tab === 'rules'
        ? `${writingRulesPanelBody(book, globalSettings, rulesUi)}<footer class="dialog-foot"><span class="muted" style="font-size:12px;">已启用 ${activeCount} / ${rules.length} 条规则，正文续写、改写时自动严格遵守</span>${btn('close','完成','check','primary')}</footer>`
        : `<form id="project-form" class="project-basic-form" ${idattr(book.id)}>
            <div class="form-grid">${configs.map((args) => field(...args)).join('')}
              <div class="project-overview-bar span-2">
                <div>
                  <strong>${icon('edit',14)} 写作文笔参考</strong>
                  <span>${e(styleInfo.name || (styleInfo.active ? '已设自定义文笔 / 样段' : '未指定（默认）'))}</span>
                  ${btn('project-tab','切换文笔','','subtle small',idattr('style'))}
                </div>
                <div>
                  <strong>${icon('bulb',14)} 本书 8 维风格指纹卡</strong>
                  <span>${hasFp ? '已锁定 · 去AI味与正文仿写自动遵循' : '未提取（可一键从本书样段提炼）'}</span>
                  ${btn('project-tab',hasFp ? '查看/修改' : '提取指纹卡','','subtle small',idattr('fingerprint'))}
                </div>
                <div>
                  <strong>${icon('shield',14)} 写作规则中心</strong>
                  <span>已启用 ${activeCount} / ${rules.length} 条</span>
                  ${btn('project-tab','管理规则','','subtle small',idattr('rules'))}
                </div>
              </div>
              <p class="form-error" role="alert"></p>
            </div>
            ${modalFooter('保存基础信息')}
          </form>`;
  return `<div class="project-settings-dialog project-tab-${tab}">
    ${modalHeader('项目设置', book.title)}
    <nav class="dialog-tabs" aria-label="项目设置分类">${tabs.map(([id,label]) =>
      btn('project-tab',label,'','subtle '+(tab===id?'active':''),idattr(id))).join('')}</nav>
    ${body}
  </div>`;
}
export function booksForm(state) {
  return modalHeader('我的作品') + `<div class="dialog-list">${state.books.map((book) =>
    btn('switch-book',book.title,'book','side-link',idattr(book.id)+(book.id===state.active?' aria-current="true"':''))).join('')}</div>
    <form id="book-form"><div class="form-grid">${field('title','新作品名称','',required)}</div>${modalFooter('创建作品')}</form>`;
}
export function outlineTemplateForm(title) {
  return modalHeader('保存大纲模板','原文和已识别的区块将一起存入「我的模板」。') +
    `<form id="outline-template-form"><div class="form-grid"><div class="span-2">${field('title','模板名称',title,required)}</div>
      <p class="form-error" role="alert"></p></div>${modalFooter()}</form>`;
}
export function searchForm(book) {
  return modalHeader('搜索章节') + `<div class="search-panel">${field('query','标题或大纲','',{type:'search',placeholder:'输入关键词…'})}
    <div class="dialog-list search-results">${searchResults(book,'')}</div></div>`;
}
export function searchResults(book,value) {
  const query = value.trim().toLocaleLowerCase();
  return book.chapters.filter((c) => (c.title+' '+c.outline).toLocaleLowerCase().includes(query))
    .map((c) => btn('chapter',chapterLabel(book,c.id),'file','side-link',idattr(c.id))).join('') || '<p class="muted">没有找到章节。</p>';
}
export function realmsForm(book) {
  return modalHeader('编辑境界','每行填入一个境界，按从低到高的顺序排列。没有境界时可留空。') + `<form id="realm-form">
   <div class="form-grid">${field('realms','境界列表',book.realms.join('\n'),memo)}<p class="form-error" role="alert"></p></div>${modalFooter()}</form>`;
}
export function volumesForm(book) {
  return modalHeader('管理分卷') + `<div class="dialog-list">${book.volumes.map((volume, index)=>
    btn('edit-entry',volumeLabel(volume, index + 1),'folder','side-link','data-kind="volumes" '+idattr(volume.id))).join('')}</div>
    <footer class="dialog-foot">${btn('project','返回项目设置','','subtle')}${btn('edit-entry','新建分卷','plus','primary','data-kind="volumes"')}</footer>`;
}

export function volumeBatchWriteForm(book, volume, volumeOrdinal, unwrittenChapters, writtenCount, modelLabel, ruleCount, styleLabel) {
  const volName = volumeLabel(volume, volumeOrdinal);
  const count = unwrittenChapters.length;
  return modalHeader(`连写本卷 · ${volName}`, `共 ${count} 章待写 · 已自动跳过 ${writtenCount} 章已有正文（绝不覆盖手写稿）`) +
    `<form id="volume-batch-form" data-volume-id="${e(volume.id)}">
      <div class="batch-write-body">
        <div class="batch-meta-bar">
          <span class="badge blue">${icon('bot',12)} ${e(modelLabel)}</span>
          <span class="badge mint">${icon('shield',12)} 写作规则 ${ruleCount} 条</span>
          ${styleLabel ? `<span class="badge amber">${icon('edit',12)} 文笔：${e(styleLabel)}</span>` : ''}
          <span class="badge muted">逐章独立流式 · 写完即落盘 · 断点续写</span>
        </div>
        <div class="batch-quick-bar">
          <span>选择要连写的未写章节（按顺序接力）：</span>
          <div class="actions">
            ${count > 3 ? btn('batch-pick-preset', '先连写 3 章试看', 'spark', 'subtle small', idattr('3')) : ''}
            ${btn('batch-pick-preset', `写完本卷全部 (${count} 章)`, 'check', 'subtle small', idattr('all'))}
            ${btn('batch-pick-preset', '清空勾选', 'close', 'subtle small', idattr('none'))}
          </div>
        </div>
        <div class="batch-chapter-list">
          ${unwrittenChapters.map((ch) => {
            const num = idx(book, ch.id);
            const title = cleanChapterTitle(ch.title);
            const outline = (ch.outline || '').trim();
            return `<label class="batch-chapter-item">
              <input type="checkbox" name="chapters" value="${e(ch.id)}" checked>
              <div class="batch-chapter-copy">
                <strong>第 ${num} 章 · ${e(title)}</strong>
                <small>${e(outline ? outline.slice(0, 110) + (outline.length > 110 ? '…' : '') : '暂无章节细纲（将按卷纲与上章结尾自然衔接）')}</small>
              </div>
            </label>`;
          }).join('')}
        </div>
        <label class="field">
          <span>本轮连写补充要求（选填，将应用于本次选中的每一章）</span>
          <textarea name="extraPrompt" rows="2" maxlength="1000" placeholder="例如：节奏保持紧凑、加强人物动作与情感拉扯、不要提前剧透下一卷剧情…"></textarea>
        </label>
        <label class="checkbox-line batch-sync-check">
          <input type="checkbox" name="autoSyncFourPillars" checked>
          <span>每写完一章自动反哺同步四栏（更新本章时间线、伏笔埋收、支线与情节连线，防止后续吃书）</span>
        </label>
        <p class="form-error" role="alert"></p>
      </div>
      <footer class="dialog-foot">
        <span class="muted">连写途中可随时点「写完本章后暂停」或「立即停止」，已写完章节全部安全保存</span>
        <div>
          ${btn('close','取消','','subtle')}
          <button type="submit" class="button primary" id="batch-start-btn">${icon('spark',14)} 开始连写（${count} 章）</button>
        </div>
      </footer>
    </form>`;
}

export function writingRulesForm(book, globalSettings = null, opts = {}) {
  return projectForm(book, globalSettings, { tab: 'rules' }, opts);
}

export function batchAvatarForm(book, imageModelLabel) {
  const people = book.characters || [];
  const missingCount = people.filter((p) => !validCharacterAvatar(p.avatar)).length;
  const defaultMissingOnly = missingCount > 0;
  const initialCount = defaultMissingOnly ? missingCount : people.length;
  const genre = (book.settings?.genre || '').trim();
  const styleHint = /古|仙|侠|宫|玄幻|修真/.test(genre)
    ? '统一古风国潮精绘插画质感，电影光影，人物面部清晰精致'
    : /科幻|赛博|末世/.test(genre)
      ? '统一电影级概念艺术插画质感，精细光影，人物面部清晰'
      : '统一精致厚涂人物插画质感，柔和电影光影，人物面部清晰';
  return modalHeader('批量生成角色头像', `共 ${people.length} 位角色 · 其中 ${missingCount} 位待生成头像 · 每画完 1 个立刻保存`) +
    `<form id="batch-avatar-form">
      <div class="batch-write-body">
        <div class="batch-meta-bar">
          <span class="badge blue">${icon('spark',12)} ${e(imageModelLabel)}</span>
          <span class="badge mint">逐个串行生图 · 完成即落盘 · 随时可停</span>
        </div>
        <label class="field">
          <span>统一画风描述（选填，将附加到每位角色的生图提示词中，让全书头像画风一致）</span>
          <input type="text" name="stylePrompt" maxlength="400" value="${e(styleHint)}" placeholder="例如：古风水墨写意半身像，柔和暖光，统一画风…">
        </label>
        <div class="batch-quick-bar">
          <span>勾选要生成头像的角色：</span>
          <div class="actions">
            ${missingCount > 0 && missingCount < people.length ? btn('batch-avatar-preset', `仅未生成 (${missingCount} 人)`, 'spark', 'subtle small', idattr('missing')) : ''}
            ${btn('batch-avatar-preset', `全部角色 (${people.length} 人)`, 'check', 'subtle small', idattr('all'))}
            ${btn('batch-avatar-preset', '清空勾选', 'close', 'subtle small', idattr('none'))}
          </div>
        </div>
        <div class="batch-chapter-list batch-avatar-list">
          ${people.map((person) => {
            const hasAvatar = validCharacterAvatar(person.avatar);
            const checked = defaultMissingOnly ? !hasAvatar : true;
            const meta = [person.gender, person.role, person.faction].filter(Boolean).join(' · ');
            return `<label class="batch-chapter-item batch-avatar-item">
              <input type="checkbox" name="characters" value="${e(person.id)}" data-has-avatar="${hasAvatar ? '1' : '0'}" ${checked ? 'checked' : ''}>
              ${characterAvatar(person)}
              <div class="batch-chapter-copy">
                <strong>${e(person.name)} <span class="badge ${hasAvatar ? 'mint' : 'amber'}">${hasAvatar ? '已有头像' : '待生成'}</span></strong>
                <small>${e(meta || person.note?.slice(0, 60) || '将按角色姓名与世界设定生成半身像')}</small>
              </div>
            </label>`;
          }).join('')}
        </div>
        <p class="form-error" role="alert"></p>
      </div>
      <footer class="dialog-foot">
        <div class="actions">${btn('global','生图模型设置','gear','subtle','data-tab="image"')}</div>
        <div class="actions">
          ${btn('close','取消','','subtle')}
          <button type="submit" class="button primary" id="batch-avatar-start-btn" ${initialCount ? '' : 'disabled'}>${icon('spark',14)} 开始生成（${initialCount} 个）</button>
        </div>
      </footer>
    </form>`;
}

export function butlerDialog(state, ui = {}) {
  const cfg = normalizeButlerSettings(state?.global?.butler);
  const edgeReady = ui?.ttsStatus?.edgeReady;
  const speaking = Boolean(ui?.butlerSpeaking);
  const log = Array.isArray(ui?.butlerLog) ? ui.butlerLog : [];
  const isCustomVoice = cfg.provider === 'custom';
  const isCustomPersona = cfg.persona === 'custom';
  return `<div class="butler-dialog">
    ${modalHeader(`${cfg.name} · 执卷人随身语音秘书`, '零显存 Edge-TTS 拟人神经语音 · 随时开口催批折子、报红点与陪你码字')}
    <form id="butler-form" class="butler-form">
      <div class="butler-scroll">
        <section class="butler-hero-card">
          <div class="butler-hero-left">
            <span class="butler-orb large${speaking ? ' is-speaking' : ''}" aria-hidden="true">${speaking ? '<i class="bw b1"></i><i class="bw b2"></i><i class="bw b3"></i>' : '卷'}</span>
            <div>
              <strong>${e(cfg.name)} ${badge(edgeReady === false ? 'Edge-TTS 未检测到' : 'Edge-TTS 零显存就绪', edgeReady === false ? 'amber' : 'mint')}</strong>
              <p>不占 4080 显存，不与本地写作大模型冲突；支持给男女纸片人自动匹配不同声线朗读折子。</p>
            </div>
          </div>
          <div class="butler-hero-actions">
            <button type="button" class="button primary small" data-action="butler-test-speak"${speaking ? ' disabled' : ''}>🔊 试听声音</button>
            <button type="button" class="button subtle small" data-action="butler-report-now"${speaking ? ' disabled' : ''}>${icon('spark', 13)}汇报当前局势</button>
          </div>
        </section>

        <div class="form-grid butler-grid">
          <label class="checkbox-line span-2"><input type="checkbox" name="enabled"${cfg.enabled ? ' checked' : ''}><span>启用「${e(cfg.name)}」语音提醒智能体</span></label>
          <label class="field"><span>语音秘书名字</span><input type="text" name="name" value="${e(cfg.name)}" maxlength="16" required></label>
          <label class="field"><span>对你的称呼</span><input type="text" name="addressUser" value="${e(cfg.addressUser)}" maxlength="12" placeholder="如：主人 / 执卷人 / 大大" required></label>
          <label class="field"><span>性格与说话风格</span>
            <select name="persona">${butlerPersonas.map(([v, l]) => `<option value="${e(v)}"${cfg.persona === v ? ' selected' : ''}>${e(l)}</option>`).join('')}</select>
          </label>
          <label class="field"><span>语音合成引擎</span>
            <select name="provider">
              <option value="edge"${cfg.provider === 'edge' ? ' selected' : ''}>Edge-TTS 免费神经语音（零显存推荐）</option>
              <option value="custom"${cfg.provider === 'custom' ? ' selected' : ''}>自定义语音接口（本机 CosyVoice2 / OpenAI TTS）</option>
              <option value="browser"${cfg.provider === 'browser' ? ' selected' : ''}>浏览器内置离线语音</option>
            </select>
          </label>
          <label class="field span-2 butler-custom-persona"${isCustomPersona ? '' : ' hidden'}>
            <span>自定义人设与口癖</span>
            <textarea name="customPersona" rows="2" placeholder="例如：毒舌爱吐槽但很护短的傲娇小管家，喜欢用感叹号催更…">${e(cfg.customPersona || '')}</textarea>
          </label>
          <label class="field span-2 butler-edge-voice"${cfg.provider === 'edge' ? '' : ' hidden'}>
            <span>小卷卷声线选择</span>
            <select name="voice">${edgeVoices.map(([v, l]) => `<option value="${e(v)}"${cfg.voice === v ? ' selected' : ''}>${e(l)}</option>`).join('')}</select>
          </label>
          <label class="field span-2">
            <span>出声通道</span>
            <select name="outputMode">
              <option value="host"${cfg.outputMode !== 'browser' ? ' selected' : ''}>本机 Windows 扬声器直出（推荐，内置浏览器也能稳稳出声）</option>
              <option value="browser"${cfg.outputMode === 'browser' ? ' selected' : ''}>浏览器网页播放</option>
            </select>
          </label>
          <label class="field butler-custom-field"${isCustomVoice ? '' : ' hidden'}>
            <span>自定义 TTS 接口地址</span>
            <input type="text" name="customEndpoint" value="${e(cfg.customEndpoint || '')}" placeholder="如 http://127.0.0.1:9880/v1/audio/speech">
          </label>
          <label class="field butler-custom-field"${isCustomVoice ? '' : ' hidden'}>
            <span>模型名 / 音色名</span>
            <input type="text" name="customVoice" value="${e(cfg.customVoice || '')}" placeholder="如 alloy 或 CosyVoice 音色名">
          </label>
          <label class="field"><span>语速（<em id="butler-rate-val">${cfg.rate.toFixed(2)}x</em>）</span>
            <input type="range" name="rate" min="0.8" max="1.35" step="0.05" value="${cfg.rate}">
          </label>
          <label class="field"><span>提醒冷却（秒，防啰嗦）</span>
            <input type="number" name="cooldownSec" min="10" max="300" step="5" value="${cfg.cooldownSec}">
          </label>
        </div>

        <section class="butler-events-card">
          <h4>什么时候开口提醒我</h4>
          <div class="butler-checks">
            <label class="checkbox-line"><input type="checkbox" name="ev_minds"${cfg.events.minds ? ' checked' : ''}><span>纸片人自发许愿 / 攒折子催批</span></label>
            <label class="checkbox-line"><input type="checkbox" name="ev_redDot"${cfg.events.redDot ? ' checked' : ''}><span>准奏导致已写正文亮红点提醒</span></label>
            <label class="checkbox-line"><input type="checkbox" name="ev_dailyGoal"${cfg.events.dailyGoal ? ' checked' : ''}><span>每日码字目标达成欢呼祝贺</span></label>
            <label class="checkbox-line"><input type="checkbox" name="ev_batchDone"${cfg.events.batchDone ? ' checked' : ''}><span>整卷连写完成报喜</span></label>
            <label class="checkbox-line"><input type="checkbox" name="ev_syncDone"${cfg.events.syncDone ? ' checked' : ''}><span>单章正文同步四栏后轻声汇报</span></label>
            <label class="checkbox-line"><input type="checkbox" name="ev_greeting"${cfg.events.greeting ? ' checked' : ''}><span>打开工作台时主动打招呼</span></label>
            <label class="checkbox-line span-2"><input type="checkbox" name="useAiLines"${cfg.useAiLines ? ' checked' : ''}><span>优先用当前大模型现场即兴编台词（忙碌时自动秒切内置活人台词，绝不卡顿）</span></label>
          </div>
        </section>

        ${log.length ? `<section class="butler-log-card">
          <h4>最近播报记录</h4>
          <div class="butler-log-list">${log.slice(0, 8).map((item, i) => `<div class="butler-log-row">
            <div><strong>${e(item.speaker || cfg.name)}</strong><span>${e(item.text)}</span></div>
            <button type="button" class="button subtle small" data-action="butler-replay-idx" ${idattr(String(i))}>🔊</button>
          </div>`).join('')}</div>
        </section>` : ''}
      </div>
      <footer class="dialog-foot">
        <span class="muted">改动保存后立即生效，顶栏小喇叭随时可一键静音。</span>
        <div class="actions">
          ${btn('close', '关闭', '', 'subtle')}
          <button type="submit" class="button primary">${icon('check', 14)}保存设置</button>
        </div>
      </footer>
    </form>
  </div>`;
}

export function marketPasteRankDialog() {
  return `<div class="dialog-card">
    ${modalHeader('粘贴外部榜单 / 书单入库')}
    <form id="market-paste-rank-form" class="dialog-form">
      <div class="dialog-body">
        <p class="muted">可从起点中文网、番茄小说、纵横或七猫复制榜单文字直接粘贴到下方，系统将自动提取书名、作者、分类与简介并收入「参考书库」。</p>
        <label class="field"><span>来源平台</span>
          <select name="platform">
            <option value="起点中文网">起点中文网</option>
            <option value="番茄小说">番茄小说</option>
            <option value="晋江文学城">晋江文学城</option>
            <option value="纵横中文网">纵横中文网</option>
            <option value="七猫小说">七猫小说</option>
            <option value="其他平台">其他平台</option>
          </select>
        </label>
        <label class="field"><span>粘贴榜单或书单文本（支持《书名》作者 / 表格行格式）</span>
          <textarea name="rawText" rows="10" required placeholder="示例：&#10;1. 《诡秘之主》 作者：爱潜水的乌贼 [西方奇幻] 蒸汽与机械的浪潮中，谁能触及非凡？&#10;2. 《宿命之环》 作者：爱潜水的乌贼 [奇幻] ..."></textarea>
        </label>
      </div>
      <footer class="dialog-foot">
        <span></span>
        <div class="actions">
          ${btn('close', '取消', '', 'subtle')}
          <button type="submit" class="button primary">${icon('plus', 14)}解析并收入参考库</button>
        </div>
      </footer>
    </form>
  </div>`;
}

export function marketPasteChaptersDialog(refBook = null) {
  return `<div class="dialog-card">
    ${modalHeader(refBook ? `导入《${refBook.title}》前 10 章试读` : '新建参考书并导入前 10 章')}
    <form id="market-paste-chapters-form" class="dialog-form">
      <input type="hidden" name="refId" value="${e(refBook?.id || '')}">
      <div class="dialog-body">
        ${refBook ? '' : `<div class="dialog-grid-2">
          <label class="field"><span>参考书名</span><input name="title" required maxlength="60" placeholder="输入参考小说书名"></label>
          <label class="field"><span>作者</span><input name="author" maxlength="40" placeholder="可选"></label>
          <label class="field"><span>来源平台</span>
            <select name="platform">
              <option value="番茄小说">番茄小说</option>
              <option value="起点中文网">起点中文网</option>
              <option value="晋江文学城">晋江文学城</option>
              <option value="17K小说网">17K小说网</option>
              <option value="本地导入">本地导入</option>
            </select>
          </label>
          <label class="field"><span>题材分类</span><input name="genre" maxlength="40" placeholder="如：古言权谋 / 悬疑民俗"></label>
        </div>
        <label class="field"><span>一句话简介（可选）</span><input name="synopsis" maxlength="300" placeholder="简介或核心卖点"></label>`}
        <label class="field"><span>粘贴前 1–10 章免费试读正文（自动按「第X章」切分，最多保留前 10 章用于文风 DNA 拆解与仿写参考）</span>
          <textarea name="sampleText" rows="12" required placeholder="直接粘贴 1–10 章试读文本，支持自动识别「第一章 / 第1章」标题切分…"></textarea>
        </label>
      </div>
      <footer class="dialog-foot">
        <span class="muted">仅用于本地提炼文风 DNA 与开篇节奏，绝不原句照搬。</span>
        <div class="actions">
          ${btn('close', '取消', '', 'subtle')}
          <button type="submit" class="button primary">${icon('check', 14)}切分并保存样章</button>
        </div>
      </footer>
    </form>
  </div>`;
}

export function bookCoverDialog(book, globalSettings = {}, uiCover = {}) {
  const savedCfg = globalSettings?.coverImageConfig || {};
  const fallbackImgCfg = globalSettings?.imageModel || {};
  const provider = uiCover.provider || savedCfg.provider || fallbackImgCfg.provider || 'volcano';
  const model = uiCover.model ?? savedCfg.model ?? (provider === 'volcano' ? (fallbackImgCfg.model || 'doubao-seedream-3-0-t2i-250415') : provider === 'openai' ? 'gpt-image-1' : provider === 'siliconflow' ? 'Kwai-Kolors/Kolors' : (fallbackImgCfg.model || ''));
  const endpoint = uiCover.endpoint ?? savedCfg.endpoint ?? fallbackImgCfg.endpoint ?? '';
  const hasSavedKey = Boolean(uiCover.hasSavedKey);
  const genre = book?.settings?.genre || '东方奇幻古风';
  const styleHint = (book?.settings?.style || '').slice(0, 80);
  const defaultPrompt = uiCover.prompt || `中文长篇小说《${book?.title || ''}》竖版精装书籍封面插画，题材：${genre}${styleHint ? `，氛围：${styleHint}` : ''}。东方美学电影感构图，光影层次极佳，主体意象鲜明，留出上方书名排版空间，绝不要在画面中生成任何文字、字母或水印，高清细腻插画，3:4竖构图。`;
  const previewSrc = uiCover.previewImage || book?.coverImage || '';
  const busy = Boolean(uiCover.pending);
  return `<div class="dialog-card cover-studio-dialog">
    ${modalHeader(`书籍封面工坊 · 《${book?.title || ''}》`)}
    <form id="book-cover-form" class="dialog-form" data-book-id="${e(book?.id || '')}">
      <div class="dialog-body cover-studio-grid">
        <div class="cover-preview-col">
          <div class="cover-preview-frame${busy ? ' is-busy' : ''}">
            ${previewSrc
              ? `<img src="${e(previewSrc)}" alt="${e(book?.title || '')}">`
              : `<div class="cover-placeholder-art"><span>${e(genre.slice(0, 8))}</span><strong>${e(book?.title || '未命名')}</strong><small>3:4 竖版书籍封面</small></div>`}
            ${busy ? `<div class="cover-busy-overlay"><span class="live-dot"></span><span>AI 正在绘制封面…</span></div>` : ''}
          </div>
          <div class="cover-preview-actions">
            ${btn('cover-upload-local', '上传本地封面图', 'download', 'subtle small', idattr(book?.id || ''))}
            ${previewSrc ? btn('cover-clear-image', '恢复默认封面', 'close', 'subtle small', idattr(book?.id || '')) : ''}
          </div>
        </div>
        <div class="cover-config-col">
          <div class="dialog-grid-2">
            <label class="field"><span>生图服务商（支持自由 API Key）</span>
              <select name="provider">
                <option value="volcano"${provider === 'volcano' ? ' selected' : ''}>火山方舟（豆包 Seedream）</option>
                <option value="openai"${provider === 'openai' ? ' selected' : ''}>OpenAI（gpt-image-1 / dall-e-3）</option>
                <option value="siliconflow"${provider === 'siliconflow' ? ' selected' : ''}>硅基流动（Kolors / FLUX）</option>
                <option value="custom"${provider === 'custom' ? ' selected' : ''}>自定义 OpenAI 兼容生图接口</option>
              </select>
            </label>
            <label class="field"><span>生图模型名</span>
              <input name="model" value="${e(model)}" required placeholder="如 doubao-seedream-3-0-t2i-250415">
            </label>
          </div>
          <div class="dialog-grid-2">
            <label class="field"><span>API Key（${hasSavedKey ? '已本地安全保存，留空沿用' : '仅存本机，不上传第三方'}）</span>
              <input type="password" name="apiKey" autocomplete="off" placeholder="${hasSavedKey ? '••••••••（已保存，如需更换直接粘贴新 Key）' : '粘贴你的生图服务 API Key'}">
            </label>
            <label class="field"><span>自定义接口地址（仅自定义服务商需填）</span>
              <input name="endpoint" value="${e(endpoint)}" placeholder="https://api.example.com/v1">
            </label>
          </div>
          <label class="field"><span>封面画面提示词（可自由修改氛围、主景与配色）</span>
            <textarea name="prompt" rows="5" required maxlength="1500">${e(defaultPrompt)}</textarea>
          </label>
          ${uiCover.error ? `<p class="form-error">${e(uiCover.error)}</p>` : ''}
          <div class="cover-gen-row">
            <button type="submit" class="button primary" ${busy ? 'disabled' : ''}>${icon('spark', 15)}${busy ? '正在生成封面…' : '用 API Key 生成 3:4 封面'}</button>
            <small class="muted">生成后自动压缩保存至本机作品库，下次打开秒载入。</small>
          </div>
        </div>
      </div>
      <footer class="dialog-foot">
        <span class="muted">提示：也可在「全局设置 → 模型配置」里复用火山生图配置，或直接在此填写任意生图 API Key。</span>
        <div class="actions">
          ${btn('close', '完成关闭', '', 'subtle')}
        </div>
      </footer>
    </form>
  </div>`;
}

export function exportCenterDialog(book, chapter, uiExport = {}) {
  const scope = ['chapter', 'volume', 'book'].includes(uiExport.scope) ? uiExport.scope : 'book';
  const platformId = EXPORT_PLATFORMS[uiExport.platformId] ? uiExport.platformId : (
    book?.settings?.platform === '晋江' ? 'jjwxc' : book?.settings?.platform === '起点' ? 'qidian' : 'fanqie'
  );
  const volumeId = uiExport.volumeId || chapter?.volume || book?.volumes?.[0]?.id || '';
  const skipEmpty = uiExport.skipEmpty !== false;
  const includeVolumeHeaders = uiExport.includeVolumeHeaders !== false;
  const normalizePunctuation = uiExport.normalizePunctuation !== false;
  const customSensitive = uiExport.customSensitive ?? (book?.settings?.sensitive || '');

  const collected = collectExportChapters(book, {
    scope,
    volumeId,
    chapterId: chapter?.id || '',
    skipEmpty,
    normalizePunctuation
  });
  const scan = scanExportCompliance(collected.chapters, { platformId, customSensitive });
  const plat = EXPORT_PLATFORMS[platformId];
  const noChapters = collected.chapters.length === 0;
  const statusBadge = scan.status === 'clean'
    ? badge('预检通过 · 可直接投稿', 'mint')
    : scan.status === 'notice'
      ? badge('排版/字数有轻微提示', 'blue')
      : badge(`发现 ${scan.totalSensitiveCount} 处敏感词提醒`, 'pink');

  return `<div class="dialog-card export-center-dialog">
    ${modalHeader(`网文规范导出中心 · 《${book?.title || '未命名'}》`)}
    <div class="dialog-body export-center-grid">
      <div class="export-left-col">
        <section class="export-block">
          <h4>1. 选择导出范围</h4>
          <div class="export-scope-pills" role="group" aria-label="导出范围">
            ${chapter ? `<button type="button" class="export-pill${scope === 'chapter' ? ' active' : ''}" data-action="export-set-scope" ${idattr('chapter')}>当前章节</button>` : ''}
            <button type="button" class="export-pill${scope === 'volume' ? ' active' : ''}" data-action="export-set-scope" ${idattr('volume')}>按分卷导出</button>
            <button type="button" class="export-pill${scope === 'book' ? ' active' : ''}" data-action="export-set-scope" ${idattr('book')}>全书正文</button>
          </div>
          ${scope === 'volume' ? `<label class="field export-vol-field"><span>选择目标分卷</span>
            <select id="export-volume-select">
              ${(book?.volumes || []).map((v, i) => `<option value="${e(v.id)}"${v.id === volumeId ? ' selected' : ''}>第${i + 1}卷 · ${e(v.title)}</option>`).join('')}
            </select>
          </label>` : ''}
          <div class="export-checks">
            <label class="checkbox-line"><input type="checkbox" id="export-skip-empty" ${skipEmpty ? 'checked' : ''}><span>自动跳过未写正文的空章节${collected.skippedEmptyCount ? `（已跳过 ${collected.skippedEmptyCount} 章）` : ''}</span></label>
            <label class="checkbox-line"><input type="checkbox" id="export-vol-headers" ${includeVolumeHeaders ? 'checked' : ''}><span>包含分卷卷名扉页 / 分隔标题</span></label>
            <label class="checkbox-line"><input type="checkbox" id="export-clean-fmt" ${normalizePunctuation ? 'checked' : ''}><span>自动清理多余空格、Tab 与残留 Markdown 符号</span></label>
          </div>
        </section>

        <section class="export-block">
          <h4>2. 目标网文平台规范</h4>
          <div class="export-plat-grid">
            ${Object.values(EXPORT_PLATFORMS).map((p) => `<button type="button" class="export-plat-card${p.id === platformId ? ' active' : ''}" data-action="export-set-platform" ${idattr(p.id)}>
              <strong>${e(p.label)}</strong>
              <small>${e(p.badge)}</small>
            </button>`).join('')}
          </div>
          <p class="export-rule-tip">${icon('check', 13)} ${e(plat.ruleDesc)}</p>
        </section>

        <section class="export-block">
          <h4>3. 一键导出成品</h4>
          <div class="export-format-btns">
            <button type="button" class="button primary" data-action="export-run" data-format="txt"${noChapters ? ' disabled' : ''}>${icon('file', 15)} 导出规范 TXT（投稿直传）</button>
            <button type="button" class="button primary" data-action="export-run" data-format="docx"${noChapters ? ' disabled' : ''}>${icon('book', 15)} 导出 Word (.docx)</button>
            <button type="button" class="button subtle" data-action="export-run" data-format="epub"${noChapters ? ' disabled' : ''}>${icon('layers', 15)} 导出电子书 (.epub)</button>
            <button type="button" class="button subtle" data-action="export-copy-txt"${noChapters ? ' disabled' : ''}>${icon('edit', 15)} 复制纯文本（直接粘后台）</button>
          </div>
        </section>
      </div>

      <div class="export-right-col">
        <div class="export-scan-head">
          <h4>导出统计与敏感词预检</h4>
          ${statusBadge}
        </div>
        <div class="export-stats-cards">
          <div><strong>${scan.chapterCount}</strong><span>导出章数</span></div>
          <div><strong>${fmt(scan.totalWords)}</strong><span>总字数</span></div>
          <div><strong>${fmt(scan.avgWords)}</strong><span>均章字数</span></div>
          <div class="${scan.totalSensitiveCount ? 'is-warn' : ''}"><strong>${scan.totalSensitiveCount}</strong><span>敏感词命中</span></div>
        </div>

        <label class="field">
          <span>自定义敏感词 / 避雷禁词（逗号、顿号或换行分隔，实时重扫）</span>
          <textarea id="export-custom-sensitive" rows="2" placeholder="自动读取本书设定中的敏感词，也可临时追加想排查的词…">${e(customSensitive)}</textarea>
        </label>

        <div class="export-report-scroll">
          ${noChapters ? `<p class="muted export-ok-box">当前范围内没有可导出的正文内容。请先写正文或取消勾选「跳过空章节」。</p>` : ''}
          ${scan.sensitiveHits.length ? `<div class="export-issue-group">
            <h5>敏感词风险提醒（仅提示供斟酌，绝不擅自改动原文）</h5>
            ${scan.sensitiveHits.map((item) => `<div class="export-issue-item is-warn">
              <div class="export-issue-top">
                <strong>${e(item.title)}</strong>
                <button type="button" class="button subtle small" data-action="export-jump-chapter" ${idattr(item.chapterId)}>跳去核对</button>
              </div>
              <div class="export-hit-list">${item.matches.map((m) => `<div class="export-hit-row">
                ${badge(m.category, m.tone)} <strong>「${e(m.word)}」×${m.count}</strong>
                <small class="muted">…${e(m.sample)}…</small>
              </div>`).join('')}</div>
            </div>`).join('')}
          </div>` : (!noChapters ? `<p class="export-ok-box">${icon('check', 14)} 未命中内置高风险违禁词与自定义禁词，可放心投稿。</p>` : '')}

          ${scan.formatWarnings.length ? `<div class="export-issue-group">
            <h5>格式残渣提示（${scan.formatWarnings.length} 章）</h5>
            ${scan.formatWarnings.slice(0, 6).map((w) => `<div class="export-issue-item"><strong>${e(w.title)}</strong><small class="muted">${e(w.detail)}</small></div>`).join('')}
          </div>` : ''}

          ${scan.shortChapters.length ? `<div class="export-issue-group">
            <h5>字数偏短提示（低于 ${e(plat.label)} 建议的 ${fmt(plat.minWords)} 字 · 共 ${scan.shortChapters.length} 章）</h5>
            <div class="export-short-pills">
              ${scan.shortChapters.slice(0, 12).map((s) => `<button type="button" class="export-short-chip" data-action="export-jump-chapter" ${idattr(s.chapterId)}>${e(s.title)} (${fmt(s.charCount)}字)</button>`).join('')}
              ${scan.shortChapters.length > 12 ? `<small class="muted">等共 ${scan.shortChapters.length} 章</small>` : ''}
            </div>
          </div>` : ''}
        </div>
      </div>
    </div>
    <footer class="dialog-foot">
      <div class="actions">
        ${btn('backup', '导出完整工作区备份 (.json)', 'download', 'subtle small')}
      </div>
      <div class="actions">
        ${btn('close', '关闭', '', 'subtle')}
      </div>
    </footer>
  </div>`;
}

export function deAiBatchDialog(book, modelChoices = [], currentModelId = '') {
  const volumes = (book?.volumes || []).map((vol, vIdx) => {
    const chs = (book?.chapters || [])
      .map((ch, cIdx) => ({ ch, number: cIdx + 1, st: getChapterDeAiStatus(ch) }))
      .filter((item) => item.ch.volume === vol.id && item.st.written && !item.st.empty);
    return { vol, vIdx, chs };
  }).filter((g) => g.chs.length > 0);

  const allWritten = volumes.flatMap((g) => g.chs);
  const needPolishCount = allWritten.filter((x) => x.st.humanScore < 86).length;
  const heavyCount = allWritten.filter((x) => x.st.humanScore < 72).length;
  const defaultChecked = (item) => item.st.humanScore < 86;
  const initSelected = allWritten.filter(defaultChecked).length;

  return `<div class="dialog-card deai-batch-dialog">
    ${modalHeader('一键批量去 AI 味精修', book?.title || '')}
    <form id="deai-batch-form" class="dialog-form">
      <div class="dialog-body">
        <p class="muted" style="margin:0;font-size:12.5px;line-height:1.55">
          自动提取本书真人高分样段 DNA，按卷、按章在正文原地流式「拆骨重写」；<strong>若使用与初稿不同的模型跨模型洗稿，更能显著降低朱雀 AI 识别率</strong>。每修完一段实时落盘，随时可暂停。
        </p>
        ${!allWritten.length ? `<div class="panel market-empty-box"><p class="muted">当前作品还没有已写正文的章节。</p></div>` : `
          <div class="deai-batch-toolbar">
            <div class="actions">
              <button type="button" class="button subtle small" data-action="deai-batch-preset" ${idattr('heavy')}>仅选AI味偏重 (${heavyCount})</button>
              <button type="button" class="button subtle small" data-action="deai-batch-preset" ${idattr('need')}>全部需精修 (${needPolishCount})</button>
              <button type="button" class="button subtle small" data-action="deai-batch-preset" ${idattr('all')}>全选已写章 (${allWritten.length})</button>
              <button type="button" class="button subtle small" data-action="deai-batch-preset" ${idattr('none')}>清空</button>
            </div>
            <div class="actions" style="gap:10px;flex-wrap:wrap">
              <label class="deai-batch-limit">
                <span>改写强度</span>
                <select name="intensity" title="轻：只清最刺眼AI腔；中：四律+小说七专项；深：重塑节奏与留白">
                  ${DEAI_INTENSITIES.map((it) => `<option value="${e(it.id)}"${it.id === normalizeDeAiIntensity(book?.deaiIntensity) ? ' selected' : ''}>${e(it.label)}</option>`).join('')}
                </select>
              </label>
              ${modelChoices.length > 1 ? `<label class="deai-batch-limit">
                <span>洗稿模型</span>
                <select name="polishModelId" title="推荐使用与写初稿不同的模型，打破单模型概率指纹">
                  ${modelChoices.map((m) => `<option value="${e(m.id)}"${m.id === currentModelId ? ' selected' : ''}>${e(m.label)}</option>`).join('')}
                </select>
              </label>` : ''}
              <label class="deai-batch-limit">
                <span>每章精修上限</span>
                <select name="maxParas">
                  <option value="6">最多 6 段（极速）</option>
                  <option value="12" selected>最多 12 段（推荐）</option>
                  <option value="20">最多 20 段（深度）</option>
                  <option value="99">全章抗朱雀洗稿（全部检出段）</option>
                </select>
              </label>
            </div>
          </div>
          <div class="deai-batch-vol-list">
            ${volumes.map(({ vol, vIdx, chs }) => `<section class="deai-batch-vol">
              <div class="deai-batch-vol-head">
                <strong>第${vIdx + 1}卷 · ${e(vol.title)}</strong>
                <div class="actions">
                  <small class="muted">${chs.length} 章已写</small>
                  <button type="button" class="button subtle small" data-action="deai-batch-toggle-vol" ${idattr(vol.id)}>全选/取消本卷</button>
                </div>
              </div>
              <div class="deai-batch-ch-grid">
                ${chs.map((item) => {
                  const checked = defaultChecked(item);
                  const cleanT = cleanChapterTitle(item.ch.title);
                  return `<label class="deai-batch-ch-item" data-vol="${e(vol.id)}" data-score="${item.st.humanScore}" data-flagged="${item.st.flaggedCount}">
                    <input type="checkbox" name="chapters" value="${e(item.ch.id)}" ${checked ? 'checked' : ''}>
                    <i class="dot ${e(item.st.dotClass)}" aria-hidden="true"></i>
                    <span class="deai-batch-ch-title">第${item.number}章 ${e(cleanT)}</span>
                    <small class="deai-batch-ch-score ${item.st.tone}">${item.st.humanScore}分${item.st.flaggedCount ? ` · ${item.st.flaggedCount}段` : ''}</small>
                  </label>`;
                }).join('')}
              </div>
            </section>`).join('')}
          </div>
        `}
        <p class="form-error" role="alert"></p>
      </div>
      <footer class="dialog-foot">
        <span class="muted">颜色图例：🟢≥86 正常 · 🔵72–85 轻痕 · 🟠56–71 偏重 · 🟣&lt;56 重度 · 🔴众生心念待改</span>
        <div class="actions">
          ${btn('close', '取消', '', 'subtle')}
          <button type="submit" id="deai-batch-start-btn" class="button primary"${initSelected ? '' : ' disabled'}>${icon('spark', 14)} 开始流式去AI味（${initSelected} 章）</button>
        </div>
      </footer>
    </form>
  </div>`;
}

export function zhuqueConfigDialog(config = {}, hasSavedKey = false) {
  const cfg = {
    endpoint: String(config?.endpoint || ''),
    textField: String(config?.textField || 'text'),
    authHeader: String(config?.authHeader || 'Authorization'),
    authPrefix: typeof config?.authPrefix === 'string' ? config.authPrefix : 'Bearer '
  };
  return `<div class="dialog-card zhuque-config-dialog">
    ${modalHeader('腾讯朱雀官方 AIGC 复检接口配置', '官方 REST API 通道')}
    <form id="zhuque-config-form" class="dialog-form">
      <div class="dialog-body" style="display:grid;gap:12px">
        <p class="muted" style="margin:0;font-size:12.5px;line-height:1.6">
          支持接入腾讯云 EdgeOne AI 网关的官方朱雀文本检测模型（<code>zhuque-text</code>）或任意兼容 JSON 返回的官方 AIGC 检测接口。密钥仅保存在本机 <code>.shanhai/secrets.json</code>，绝不随作品或便携包外泄。
        </p>
        <label class="field">
          <span>官方检测接口地址 (Endpoint)</span>
          <input type="url" name="endpoint" value="${e(cfg.endpoint)}" placeholder="https://ai-gateway.edgeone.link/v1/providers/zhuque-text/classify" required>
        </label>
        <label class="field">
          <span>API Key / Bearer Token ${hasSavedKey ? '<strong style="color:var(--accent);font-weight:600">（本机已保存安全密钥，留空保持不变）</strong>' : ''}</span>
          <div style="display:flex;gap:8px;align-items:center">
            <input type="password" name="apiKey" value="" placeholder="${hasSavedKey ? '••••••••（如需更换请重新输入）' : '填写官方 API Key 或 Token'}" autocomplete="off" style="flex:1">
            ${hasSavedKey ? btn('deai-zhuque-clear-key', '清除已存密钥', 'close', 'subtle small') : ''}
          </div>
        </label>
        <details class="zhuque-adv-details">
          <summary>高级请求字段适配（默认已适配 EdgeOne 朱雀标准格式）</summary>
          <div class="zhuque-adv-grid">
            <label class="field">
              <span>正文 JSON 字段名</span>
              <input type="text" name="textField" value="${e(cfg.textField)}" placeholder="text">
            </label>
            <label class="field">
              <span>认证请求头</span>
              <input type="text" name="authHeader" value="${e(cfg.authHeader)}" placeholder="Authorization">
            </label>
            <label class="field">
              <span>令牌前缀</span>
              <input type="text" name="authPrefix" value="${e(cfg.authPrefix)}" placeholder="Bearer ">
            </label>
          </div>
        </details>
        <p id="zhuque-config-status" class="muted" style="margin:0;font-size:12px;min-height:18px"></p>
      </div>
      <footer class="dialog-foot">
        <a class="button subtle small" href="https://matrix.tencent.com/ai-detect/" target="_blank" rel="noopener noreferrer">${icon('shield', 13)} 打开朱雀官网</a>
        <div class="actions">
          ${btn('deai-zhuque-test', '测试连接', 'pulse', 'subtle')}
          ${btn('close', '取消', '', 'subtle')}
          <button type="submit" class="button primary">${icon('check', 14)} 保存配置</button>
        </div>
      </footer>
    </form>
  </div>`;
}

function styleFingerprintPanelBody(book) {
  const fp = String(book?.deaiFingerprint || '');
  return `<form id="deai-fingerprint-form" class="dialog-form" style="display:grid;grid-template-rows:minmax(0,1fr) auto;min-height:0;overflow:hidden">
    <div class="dialog-body" style="display:grid;gap:12px;overflow-y:auto;padding:14px 18px">
      <p class="muted" style="margin:0;font-size:12.5px;line-height:1.6">
        先模仿指纹卡再动笔，拒绝“全网平均文风”。锁定后，本书所有<strong>正文续写、单段精修、全章流式去 AI 味、批量精修</strong>都将自动遵循这份 8 维风格指纹卡（句长节奏、专属词、连接词、标点癖好、情绪表达、信息留白、个人癖好、绝对避免项）。
      </p>
      <label class="field">
        <span>参考样段或 5 问风格访谈（选填 · 留空点下方按钮将自动从本书高分章节抽取）</span>
        <textarea name="sampleInput" rows="3" placeholder="可粘贴 2～5 段你最满意的亲笔正文，或回答：1.写戏必写的小习惯 2.最明显的文风特点 3.最讨厌的3种写法 4.对话是否爱打断/留半截 5.情绪直说还是用动作带出…"></textarea>
      </label>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span id="deai-fp-status" class="muted" style="font-size:12px">点击右侧按钮可由 AI 自动提炼 8 维指纹卡并填入下方，确认后点保存锁定。</span>
        ${btn('deai-fingerprint-ai-extract', 'AI 提炼 8 维风格指纹卡', 'spark', 'primary small')}
      </div>
      <label class="field">
        <span>本书风格指纹卡正文（可直接手动微调；清空保存则解除锁定）</span>
        <textarea name="fingerprint" rows="9" placeholder="1. 句长节奏：...\n2. 高频词 / 专属词：...\n3. 连接词习惯：...\n4. 标点癖好：...\n5. 情绪表达：...\n6. 信息投喂：...\n7. 个人癖好（2～3个）：...\n8. 绝对避免项：...">${e(fp)}</textarea>
      </label>
    </div>
    <footer class="dialog-foot">
      <span class="muted">原则：只改“怎么说”，情节、人设、伏笔与时间线一律不动。</span>
      <div class="actions">
        ${btn('close', '关闭', '', 'subtle')}
        <button type="submit" class="button primary">${icon('check', 14)} 保存并锁定指纹卡</button>
      </div>
    </footer>
  </form>`;
}

export function deAiFingerprintDialog(book) {
  return `<div class="dialog-card zhuque-config-dialog">
    ${modalHeader('本书 8 维风格指纹卡', book?.title || '')}
    ${styleFingerprintPanelBody(book)}
  </div>`;
}
