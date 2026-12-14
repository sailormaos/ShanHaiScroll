import { dayKey, compareEventDates, foreshadowStates, eventPlace, eventProgress, loreSettingSection, worldSettingSections, plotLinkChoices,
  planningPending, worldGuideKey, activeWritingRules, activeWritingStyle, cleanChapterTitle, chapterHasProse, characterExitInfo, characterStatusAtChapter } from './data.js';
import { agentForSection, extractMissingPlacesFromBook, formatStructuredOutlineHTML, guideInstructions, summarizeOutlineCard, volumeLabel, volumeOutlineScope, worldAgents } from './world-guide.js';
import { mcpProfile, modelProfileLabel, offlineProfile } from './model-settings.js';
import { chapterElements,elementKey,elementKinds } from './chapter-elements.js';
import { e, html, plain, fmt, words, cn, idx, chapterName, chapterLabel, icon, btn, ib, badge, dot, idattr, empty, stageTone, tones, cleanHTML, characterAvatar } from './ui.js';
import { plotMap, relationsMap, worldMap } from './maps.js';
import { builderView, storyLibrary } from './stories.js';
import { bookPendingRevisionChapters, chapterAlertTooltip, chapterAllAlerts, chapterPendingAlerts, characterSchemes, inferMindWeight, pendingSchemesCount, queuedPendingCharacters } from './character-minds.js';
import { normalizeButlerSettings } from './voice-butler.js';
import { MAX_FUSION_BOOKS, ensureMarketState, externalChartLinks, fusionAngleOptions, marketPlatformGroups, marketSources, searchPlatformOptions, supportsAutoFreeFetch } from './book-market.js';
import { DEAI_INTENSITIES, RHYTHM_BEATS, RHYTHM_LEVELS, RHYTHM_PRESETS, analyzeChapterDeAi, chapterTextFingerprint, defaultZhuqueConfig, getChapterDeAiStatus, getChapterRhythmCurve, getEffectiveChapterHumanScore, highlightDeAiParagraphHTML, measureProseRhythmCurve, normalizeDeAiIntensity, normalizeSavedZhuqueCheck, rhythmLevelForValue, rhythmSummaryText, splitProseParagraphs } from './deai-engine.js';
import { recallBookMemory } from './memory-recall.js';

export const boards = {
  write: ['创作台', 'edit'],
  people: ['人物地图', 'users'],
  world: ['世界地图', 'map']
};
export function shell(book, state, ui, chapter, modelConnected) {
  const isWriting = ui.board === 'write';
  const doc = isWriting && ui.view === 'editor';
  const bible = isWriting && ui.view === 'bible';
  const building = ui.board === 'builder';
  const library = ui.board === 'library';
  const market = ui.board === 'market';
  const inHomeHub = library || market || building;
  const isMap = ['people','world'].includes(ui.board);
  const elements = doc || isWriting && ui.sideView==='characters' && chapter && !planningPending(book) ? chapterElements(book,chapter) : null;
  const mState = ensureMarketState(state.global);
  const fusionCount = (mState.selectedFusionIds || []).length;
  const marketTab = ui.market?.tab || 'ranks';
  const homeNavMarkup = `
    ${btn('home-market-tab', '山海书市', 'flame', market && marketTab !== 'fusion' ? 'nav-tab active' : 'nav-tab', idattr('ranks') + (market && marketTab !== 'fusion' ? ' aria-current="page"' : ''))}
    ${btn('library', '我的书阁', 'book', library || building ? 'nav-tab active' : 'nav-tab', (library || building ? 'aria-current="page"' : ''))}
    ${btn('home-market-tab', `多书融梗${fusionCount ? ` (${fusionCount})` : ''}`, 'layers', market && marketTab === 'fusion' ? 'nav-tab active' : 'nav-tab', idattr('fusion') + (market && marketTab === 'fusion' ? ' aria-current="page"' : ''))}
  `;
  const studioNavMarkup = Object.entries(boards).map(([key, [label, glyph]]) =>
    btn('board', label, glyph, ui.board === key ? 'nav-tab active' : 'nav-tab', idattr(key) + (ui.board === key ? ' aria-current="page"' : ''))).join('');
  return `<header class="topbar">
    <div class="identity">${isWriting ? ib('sidebar','打开项目栏','menu') : ''}
      <button type="button" class="brand-mark" data-action="library" title="返回山海诡卷大厅首页" aria-label="返回山海诡卷大厅首页">
        <img src="/assets/mark.svg" width="36" height="36" alt=""></button>
      <div data-action="library" style="cursor:pointer" title="点击返回山海诡卷大厅首页"><strong>山海诡卷</strong><small>${inHomeHub ? '创作大厅 · 书阁与书市' : (book ? `《${e(book.title)}》` : '小说创作工作台')}</small></div></div>
    <nav class="board-tabs" aria-label="${inHomeHub ? '大厅导航' : '单书工作区'}">${inHomeHub ? homeNavMarkup : studioNavMarkup}</nav>
    <div class="top-actions"><span class="saved" id="save-indicator">${icon('cloud',16)}<span>已保存</span></span>
    ${butlerTopPill(state.global, ui)}
    ${quickModel(state.global,modelConnected,Boolean(ui.modelConnecting))}
    ${ib('global','全局设置','gear','data-global-control')}
    ${!inHomeHub && isWriting && !planningPending(book) ? ib('focus', ui.focus ? '退出专注模式' : '专注模式', 'expand', 'data-focus-control') : ''}
    ${!inHomeHub && book && !planningPending(book)?btn('export','导出','download','subtle','data-export-control aria-label="导出"'):''}</div></header>
    <div class="layout ${isWriting ? '' : 'map-layout'} ${ui.focus && doc ? 'focus-mode' : ''}">
      ${isWriting ? sidebar(book, ui, chapter, state, elements) : ''}
      <main id="main" tabindex="-1" ${isMap?'class="map-main"':bible?'class="world-settings-main"':''}>
        ${isMap ? mapWorkspace(book,ui) :
          bible ? `<div class="workspace world-settings-scroll">${heading(book,ui)}${worldSettings(book,ui)}</div>
            <div class="world-guide-dock">${worldGuideAssistant(book,ui)}</div>` :
          `<div class="workspace ${doc ? 'writing-workspace' : isWriting ? '' : 'overview-workspace'}">
          ${building ? builderView(ui.build,state) : library ? homeHubView(state,ui) : market ? bookMarketView(book,state,ui) : heading(book,ui) +
          (doc ? editor(book,state,ui,chapter,elements) : writePanel(book,state,ui))}
        </div>`}
      </main>
    </div>
    <input type="file" accept=".json,application/json" id="backup-file" hidden>
    <input type="file" accept="image/png,image/jpeg,image/webp" id="map-file" hidden>
    <input type="file" accept="image/png,image/jpeg,image/webp" id="book-cover-file" hidden>
    <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" id="novel-file" hidden>
    <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" id="outline-file" hidden>
    <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" id="market-sample-file" hidden>
    ${butlerBubbleMarkup(state.global, ui)}`;
}
function butlerTopPill(globalSettings, ui) {
  const cfg = normalizeButlerSettings(globalSettings?.butler);
  const speaking = Boolean(ui?.butlerSpeaking);
  const off = !cfg.enabled || cfg.muted;
  const title = !cfg.enabled
    ? `${cfg.name}已关闭 · 点击打开语音秘书设置`
    : cfg.muted
      ? `${cfg.name}已静音（点击右侧小喇叭恢复发声）`
      : speaking
        ? `${cfg.name}正在说话…`
        : `${cfg.name} · 执卷人随身语音秘书在线（点击设置人设与音色）`;
  return `<div class="butler-pill${speaking ? ' is-speaking' : ''}${off ? ' is-muted' : ''}">
    <button type="button" class="butler-pill-main" data-action="open-butler" title="${e(title)}">
      <span class="butler-orb" aria-hidden="true">${speaking ? '<i class="bw b1"></i><i class="bw b2"></i><i class="bw b3"></i>' : '卷'}</span>
      <span class="butler-pill-name">${e(cfg.name)}</span>
    </button>
    <button type="button" class="butler-mute-btn" data-action="butler-toggle-mute" title="${e(off ? '开启声音提醒' : '一键静音')}" aria-label="${e(off ? '开启声音提醒' : '一键静音')}">${off ? '🔇' : '🔊'}</button>
  </div>`;
}
function butlerBubbleMarkup(globalSettings, ui) {
  const bubble = ui?.butlerBubble;
  if (!bubble?.text) return '';
  const cfg = normalizeButlerSettings(globalSettings?.butler);
  const speaking = Boolean(ui?.butlerSpeaking);
  const actionBtn = bubble.ctaAction
    ? `<button type="button" class="button primary small" data-action="${e(bubble.ctaAction)}"${bubble.ctaId ? ' ' + idattr(bubble.ctaId) : ''}>${e(bubble.ctaLabel || '去看看')}</button>`
    : '';
  return `<aside id="butler-bubble" class="butler-bubble${speaking ? ' is-speaking' : ''}" role="status" aria-live="polite">
    <div class="butler-bubble-head">
      <div class="butler-bubble-who">
        <span class="butler-orb" aria-hidden="true">${speaking ? '<i class="bw b1"></i><i class="bw b2"></i><i class="bw b3"></i>' : '卷'}</span>
        <strong>${e(bubble.speaker || cfg.name)}</strong>
        ${speaking ? '<small class="butler-speaking-tag">发声中…</small>' : (bubble.audioHint ? `<small class="butler-speaking-tag">${e(bubble.audioHint)}</small>` : '')}
      </div>
      <div class="butler-bubble-tools">
        <button type="button" class="icon-button" data-action="butler-replay" title="再听一遍" aria-label="再听一遍">🔊</button>
        ${ib('butler-dismiss-bubble', '关闭气泡', 'close')}
      </div>
    </div>
    <p class="butler-bubble-text">${e(bubble.text)}</p>
    <div class="butler-bubble-foot">
      ${actionBtn}
      <button type="button" class="button subtle small" data-action="open-butler">调教${e(cfg.name)}</button>
    </div>
  </aside>`;
}
function quickModel(settings, connected, connecting = false) {
  const isMcp = settings.activeModelId === 'mcp';
  const botClass = connected ? 'is-connected' : connecting ? 'is-connecting' : '';
  const botTitle = connected
    ? (isMcp ? 'MCP 智能体模式已就绪（本地 Ollama 已关闭）' : '模型已连接就绪')
    : connecting ? '正在启动/连接模型…' : '模型未连接';
  const activeProfile = [offlineProfile, mcpProfile, ...settings.modelProfiles].find((p) => p.id === settings.activeModelId);
  const activeLabel = activeProfile ? modelProfileLabel(activeProfile) : '';
  return `<div class="quick-model ${botClass}"><span class="quick-model-bot ${botClass}" role="img" aria-label="${botTitle}" title="${botTitle}">${icon('bot',15)}</span>
    <select id="quick-model" aria-label="快速切换模型" title="${e(activeLabel)}">${[offlineProfile,mcpProfile,...settings.modelProfiles].map((profile)=>
      `<option value="${e(profile.id)}" ${profile.id===settings.activeModelId?'selected':''}>${e(modelProfileLabel(profile))}</option>`
    ).join('')}<option value="settings">添加或配置模型…</option></select></div>`;
}
function sidebar(book, ui, chapter, state, elements) {
  const pending=planningPending(book);
  return `<aside class="sidebar ${ui.sidebar ? 'visible' : ''}" aria-label="项目栏">
    <div class="book-head"><button class="book-picker" type="button" data-action="books" title="切换作品">
      <span class="cover"><img src="/assets/cover.webp" width="35" height="44" alt=""><i></i></span>
      <span class="book-meta"><strong>${e(book.title)}</strong><small>${e(book.settings.genre)}${book.demo ? ' · 示例作品' : ''}</small></span>${icon('down',13)}
    </button>${ib('project','项目设置','gear')}</div>
    <nav class="sidebar-switch" aria-label="创作台左栏">
      ${[['project','项目','folder'],['characters','角色','users'],['world','世界','map']].map(([id,label,glyph]) =>
        btn('side-view',label,glyph,'subtle '+(id===ui.sideView?'active':''),idattr(id)+' aria-pressed="'+(id===ui.sideView)+'"')).join('')}
    </nav>
    <div class="side-scroll">
      ${pending && ui.sideView!=='world' ? `<p class="side-empty">${ui.sideView==='project'?'确认大纲后，这里会显示章节。':'确认大纲后，这里会显示角色。'}</p>
        ${btn('world-setting','前往大纲设定','file','side-link',idattr('outline'))}` : ui.sideView==='project' ? `
      <div class="sidebar-heading"><span>章节大纲</span><div>${ib('search','搜索章节','search')}${ib('edit-entry','新建章节','plus','data-kind="chapters"')}</div></div>
      <div class="tree">
        ${book.volumes.map((volume, index) => {
          const chapters = book.chapters.filter((entry) => entry.volume === volume.id);
          const unwrittenCount = chapters.filter((entry) => !chapterHasProse(entry)).length;
          const collapsed = ui.collapsed.has(volume.id);
          const batchActive = Boolean(ui.volumeBatch?.active);
          const batchTip = !chapters.length
            ? '本卷尚未拆章，点击去大纲拆章后再连写'
            : unwrittenCount
              ? `连写本卷未写的 ${unwrittenCount} 章（逐章自动保存）`
              : '本卷章节已全部写完正文';
          return `<div class="volume" data-volume-drop="${e(volume.id)}">
            <div class="volume-head">
              <button type="button" class="volume-toggle" data-action="volume" ${idattr(volume.id)} aria-expanded="${!collapsed}">${icon(collapsed ? 'chevron' : 'down',13)}${icon('folder',15)}<span>${e(volumeLabel(volume, index + 1))}</span><small>${chapters.length}</small></button>
              <button type="button" class="volume-batch-icon${unwrittenCount?' has-work':''}" data-action="volume-batch-open" ${idattr(volume.id)}${batchActive?' disabled':''} title="${e(batchTip)}" aria-label="${e(batchTip)}">${icon('spark',13)}</button>
            </div>
            ${collapsed ? '' : `<div class="chapter-list">${chapters.map((entry) => {
              const selected = entry.id === chapter.id && ui.board === 'write' && ui.view === 'editor';
              const displayTitle = cleanChapterTitle(entry.title);
              const deaiSt = getChapterDeAiStatus(entry);
              const written = deaiSt.written;
              const pendingAlerts = chapterPendingAlerts(entry);
              const alertTip = chapterAlertTooltip(entry);
              const isDeAiRunning = Boolean(ui.deaiBatch?.active && ui.deaiBatch.bookId === book.id && ui.deaiBatch.currentChapterId === entry.id && !ui.deaiBatch.paused);
              const baseTitle = `${chapterLabel(book, entry.id)} · ${deaiSt.dotLabel}（可拖动调序）`;
              const fullTitle = alertTip ? `${baseTitle}\n${alertTip}` : baseTitle;
              const dotMarkup = pendingAlerts.length
                ? `<i class="dot danger revision-alert" title="${e(alertTip)}" aria-label="${e(alertTip)}"></i>`
                : isDeAiRunning
                  ? `<i class="dot deai-active" title="正在流式去AI味精修…" aria-label="正在流式去AI味精修"></i>`
                  : `<i class="dot ${e(deaiSt.dotClass)}" title="${e(deaiSt.dotLabel)}" aria-hidden="true"></i>`;
              return `<button type="button" class="chapter-link ${selected ? 'selected' : ''}${pendingAlerts.length ? ' has-revision-alert' : ''}" draggable="true" data-chapter-drag="${e(entry.id)}" data-volume-id="${e(entry.volume)}" data-action="chapter" ${idattr(entry.id)} ${selected ? 'aria-current="true"' : ''} title="${e(fullTitle)}">
                <span class="chapter-num">${String(idx(book, entry.id)).padStart(2,'0')}</span><span class="chapter-title">${e(displayTitle)}</span>
                ${dotMarkup}
              </button>`;
            }).join('') || '<p class="side-empty">暂无章节</p>'}</div>`}
          </div>`;
        }).join('')}
      </div>
      ` : ui.sideView==='characters' ? `<div id="chapter-cast">${chapterCast(book,elements.characters,chapter)}</div>` : sideWorld(book,ui)}
    </div>
    <div class="sidebar-footer">
      <div class="profile"><span class="avatar">${e([...state.global.author][0] || '山')}</span><div><strong>${e(state.global.author)}</strong><small>本地工作区</small></div></div>
    </div>
  </aside>`;
}
export function chapterCast(book,people,chapter) {
  const planned=book.planning && !planningPending(book);
  if (planned && !people.length && chapter?.outline) people=chapterElements(book,chapter,chapter.outline).characters;
  const all=planned && !people.length;
  if (all) people=book.characters;
  return `<div class="sidebar-heading"><span>${all?'故事角色':'本章角色'} · ${people.length}</span>
    ${ib('edit-entry','新增角色','plus','data-kind="characters"')}</div>
    <div class="side-characters">${people.map((person)=>{
      const exitInfo=characterExitInfo(book,person);
      const atCh=chapter?characterStatusAtChapter(book,person,chapter.id):null;
      const statusHint=exitInfo ? exitInfo.shortLabel : (atCh?.effectiveStatus && atCh.effectiveStatus!=='在世' ? atCh.effectiveStatus : (person.status && person.status!=='在世'?person.status:''));
      return `<details data-character="${e(person.name)}"><summary>${characterAvatar(person)}
      <span><strong>${e(person.name)}</strong><small>${e([statusHint,person.gender || '性别未设定',person.role,person.level].filter(Boolean).join(' · '))}</small></span>${icon('down',13)}</summary>
      <div class="side-character-detail">${exitInfo?`<p><strong>下线记录：</strong>${e(exitInfo.verb)}第${exitInfo.number}章 · ${e(exitInfo.title)}</p>`:''}${person.personality?`<p><strong>性格：</strong>${e(person.personality)}</p>`:''}${person.taboo?`<p><strong>防备/底线：</strong>${e(person.taboo)}</p>`:''}${person.note?`<p>${e(person.note)}</p>`:''}
        ${person.faction?badge(person.faction,'blue'):''}
        ${person.id ? book.items.filter((item)=>item.holder===person.id).map((item)=>btn('edit-entry',item.name,'box','side-link','data-kind="items" '+idattr(item.id))).join('') : ''}
        ${person.id?btn('edit-entry','编辑角色','edit','subtle','data-kind="characters" '+idattr(person.id)):
          btn('chapter-character-card','新建角色卡','plus','subtle',idattr(person.name))}</div>
    </details>`;
    }).join('') || '<p class="side-empty">本章暂未识别到角色。</p>'}</div>
    ${btn('navigate','打开人物地图','graph','side-link','data-board="people" '+idattr('characters'))}`;
}
function selectedWorldSetting(ui) {
  return worldSettingSections.find((section)=>section.id===ui.settingsSection) || worldSettingSections[0];
}
const worldDomainGroups=[
  {id:'world',label:'世界架构'},
  {id:'system',label:'规则与器物'},
  {id:'cast',label:'人物与关系'},
  {id:'narrative',label:'剧情与大纲'}
];
function sectionItemCount(book,section) {
  if (section.kind==='realms') return book.realms.length;
  if (section.id==='outline') return book.chapters.filter((chapter)=>chapter.outline?.trim()).length;
  if (section.kind==='lore') {
    return book.lore.filter((entry)=>loreSettingSection(entry)===section.id && entry.note?.trim() &&
      !['命名规则','基本信息','未分段原文'].includes(entry.name)).length;
  }
  return book[section.kind]?.length || 0;
}
function sideWorld(book,ui) {
  const current=selectedWorldSetting(ui);
  const {kind,id,create}=current;
  const disabled=kind==='relations' && book.characters.length<2 || kind==='plotLinks' && plotLinkChoices(book).length<2;
  const attrs=`data-kind="${kind}" data-section="${id}"${disabled?' disabled':''}`;
  const configured=configuredWorldSteps(book);
  const closed=ui.worldGroupsClosed || new Set();
  return `<div class="sidebar-heading"><span>世界设定</span>${kind==='realms' ? ib('realm',create,'edit') : ib('edit-entry',create,'plus',attrs)}</div>
    <nav class="side-world-groups" aria-label="世界设定栏目">${worldDomainGroups.map(({id:groupId,label:groupLabel})=>{
      const agent=worldAgents[groupId];
      const sections=agent.sections.map((secId)=>worldSettingSections.find((item)=>item.id===secId)).filter(Boolean);
      const readyCount=sections.filter((sec)=>configured.has(sec.id)).length;
      const containsCurrent=sections.some((sec)=>sec.id===current.id);
      const open=containsCurrent || !closed.has(groupId);
      return `<details class="side-world-group" data-world-group="${groupId}"${open?' open':''}>
        <summary>${dot(agent.tone)}<strong>${e(groupLabel)}</strong><small>${readyCount}/${sections.length}</small>${icon('down',12)}</summary>
        <div class="side-world-grid">${sections.map((sec)=>{
          const count=sectionItemCount(book,sec);
          const isCurrent=current.id===sec.id;
          return `<button type="button" class="button subtle ${isCurrent?'active':''}" data-action="world-setting" ${idattr(sec.id)}
            aria-controls="world-setting-content"${isCurrent?' aria-current="true"':''} title="${e(agent.name+' · '+sec.label)}">
            <span class="side-world-top">${icon(sec.icon,15)}${count?`<em class="side-world-count">${count}</em>`:''}</span>
            <span>${e(sec.label)}</span>
          </button>`;
        }).join('')}</div>
      </details>`;
    }).join('')}</nav>`;
}
function mindNotifyButton(book, ui) {
  if (!book) return '';
  const pendingMinds = pendingSchemesCount(book);
  const queuedChars = pendingMinds ? queuedPendingCharacters(book, 4) : [];
  const redChaptersCount = bookPendingRevisionChapters(book).length;
  const pulsing = Boolean(ui?.mindPulsePending);
  const namesText = queuedChars.map((c) => c.name).join('、');
  const mindBtnTitle = pendingMinds
    ? `${namesText}${queuedChars.length < pendingMinds ? ' 等' : ''} 正在排队向执卷人递折子（共 ${pendingMinds} 条待批）`
    : pulsing
      ? '人物导演正在感知剧情波动，安排角色自发产生心念…'
      : redChaptersCount
        ? `全书有 ${redChaptersCount} 章标红待核查正文修改 · 点击打开众生心念录`
        : '众生心念录：人物导演自动调度中，角色会随剧情自发向执卷人递折子';
  const avatarQueueHtml = queuedChars.length
    ? `<span class="mind-avatar-queue" aria-hidden="true">${queuedChars.map((c, i) => `<span class="mind-queue-item" style="--q-idx:${i}" title="${e(c.name)} 有话想对执卷人说">${characterAvatar(c)}</span>`).join('')}</span>`
    : (pulsing ? '<span class="mind-live-dot" aria-hidden="true"></span>' : icon('spark', 15));
  const labelText = !pendingMinds && pulsing ? '众生蠢动…' : '众生心念';
  return `<button type="button" class="button subtle mind-notify-btn${pendingMinds ? ' has-unread' : ''}${pulsing ? ' is-pulsing' : ''}" data-action="open-mind-inbox" title="${e(mindBtnTitle)}">${avatarQueueHtml}<span class="mind-btn-label">${labelText}</span>${pendingMinds ? `<span class="mind-unread-pill">${pendingMinds}</span>` : (redChaptersCount ? `<span class="mind-rev-pill">待改 ${redChaptersCount}</span>` : '')}</button>`;
}

function heading(book, ui) {
  const names = { editor:'创作台', ideas:'灵感卡片墙', bible:'世界设定', stats:'写作统计' };
  const details = {
    editor:book.chapters.length+' 章 · 已写正文 '+book.chapters.filter((chapter)=>chapterHasProse(chapter)).length+' 章',
    ideas:'记录片段与点子，拖到右侧章节即可关联。',
    stats:'按日记录新增正文，查看连续码字与目标进度。'
  };
  const mindNotifyBtn = mindNotifyButton(book, ui);
  const deaiBatch = ui.deaiBatch?.active && ui.deaiBatch.bookId === book.id ? ui.deaiBatch : null;
  const needDeAiCount = ui.view === 'editor'
    ? (book.chapters || []).filter((c) => { const st = getChapterDeAiStatus(c); return st.written && !st.empty && st.humanScore < 86 && st.flaggedCount > 0; }).length
    : 0;
  const batchDeAiBtn = deaiBatch
    ? `<button type="button" class="button subtle deai-top-btn is-running" data-action="deai-batch-toggle-pause" title="${deaiBatch.paused ? '点击继续流式去AI味' : '点击暂停流式去AI味'}">${deaiBatch.paused ? icon('play', 14) : '<span class="live-dot" aria-hidden="true"></span>'}<span>${deaiBatch.paused ? '已暂停' : '去AI味'} ${deaiBatch.completedIds.length}/${deaiBatch.queue.length}</span></button>`
    : `<button type="button" class="button subtle deai-top-btn" data-action="deai-batch-open" title="按卷、按章流式批量去 AI 味精修，支持随时暂停与继续">${icon('shield', 15)}<span>一键去AI味</span>${needDeAiCount ? `<span class="editor-tab-badge amber">${needDeAiCount}</span>` : ''}</button>`;
  return `<div class="workspace-top">
    <div><h1>${e(names[ui.view])}</h1>${details[ui.view]? `<p>${e(details[ui.view])}</p>`:''}</div>
    <div class="actions">${
      ui.view === 'editor' ? mindNotifyBtn + batchDeAiBtn + btn('view','灵感墙','bulb','subtle',idattr('ideas')) +
        ib('view','世界设定','book',idattr('bible')) + ib('view','写作统计','bars',idattr('stats')) :
      (ui.view==='bible' ? btn('sidebar','选择栏目','menu','subtle settings-nav-toggle') : '') +
        (planningPending(book) || ui.view==='bible' ? '' : btn('view','回到正文','edit','subtle',idattr('editor')))
    }</div>
  </div>`;
}
function buildSmoothCurvePath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(18, Math.min(186, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(18, Math.min(186, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function chapterRhythmCurveCard(book, chapter, { inDialog = false } = {}) {
  const curve = getChapterRhythmCurve(chapter);
  const measured = chapterHasProse(chapter) ? measureProseRhythmCurve(plain(chapter.html)) : null;
  const gradId = inDialog ? 'rhythm-heat-grad-dlg' : 'rhythm-heat-grad';
  const lineGradId = inDialog ? 'rhythm-line-grad-dlg' : 'rhythm-line-grad';
  const padL = 88, padT = 18, plotW = 526, plotH = 168;
  const xAt = (i) => padL + (plotW * i) / 4;
  const yAt = (v) => padT + plotH * (1 - Math.max(0, Math.min(100, v)) / 100);
  const coords = curve.map((pt, i) => ({ x: xAt(i), y: yAt(pt.value), val: pt.value, lvl: rhythmLevelForValue(pt.value) }));
  const linePath = buildSmoothCurvePath(coords);
  const areaPath = `${linePath} L ${coords[4].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  let measuredPath = '';
  let measuredCoords = [];
  let gapHint = '';
  if (measured) {
    measuredCoords = measured.map((v, i) => ({ x: xAt(i), y: yAt(v), val: v }));
    measuredPath = buildSmoothCurvePath(measuredCoords);
    let maxGap = 0, gapIdx = -1;
    for (let i = 0; i < 5; i++) {
      const diff = curve[i].value - measured[i];
      if (Math.abs(diff) > Math.abs(maxGap)) { maxGap = diff; gapIdx = i; }
    }
    if (gapIdx >= 0 && Math.abs(maxGap) >= 24) {
      gapHint = maxGap > 0
        ? `提示：第${gapIdx + 1}拍「${RHYTHM_BEATS[gapIdx].name}」设计 ${curve[gapIdx].value}，实写偏平（${measured[gapIdx]}），可缩短句长拉紧冲突`
        : `提示：第${gapIdx + 1}拍「${RHYTHM_BEATS[gapIdx].name}」实写较紧（${measured[gapIdx]}），高于设计 ${curve[gapIdx].value}，可适当留白缓口气`;
    }
  }

  return `<section class="ccb-card rhythm-curve-card" data-rhythm-chapter="${e(chapter.id)}" aria-label="单章情节高低热力曲线">
    <div class="rhythm-card-head">
      <div class="rhythm-card-title">
        <strong>${icon('pulse', 15)} 单章情节热力与节奏曲线</strong>
        <span class="badge ${chapter.rhythmCustom ? 'mint' : 'blue'}">${chapter.rhythmCustom ? '已手动调校' : '按细纲自动推演'}</span>
        <small class="muted">上下拖动圆点即可调高低，写正文与去 AI 味时自动按曲线换档控节奏</small>
      </div>
      <div class="actions rhythm-preset-bar">
        ${RHYTHM_PRESETS.map((p) => `<button type="button" class="button subtle small" data-action="rhythm-preset" ${idattr(p.id)} title="${e(p.desc)}">${e(p.name)}</button>`).join('')}
        ${btn('rhythm-auto', '按细纲重算', 'spark', 'subtle small', 'title="根据本章细纲与冲突情绪重新自动推演 5 点曲线"')}
      </div>
    </div>
    <div class="rhythm-svg-wrap">
      <svg class="rhythm-svg" viewBox="0 0 640 220" role="img" aria-label="单章 5 节拍可拖拽热力曲线" data-rhythm-svg="1" data-chapter-id="${e(chapter.id)}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#dc4658" stop-opacity="0.34"/>
            <stop offset="30%" stop-color="#e87522" stop-opacity="0.22"/>
            <stop offset="55%" stop-color="#d49b1a" stop-opacity="0.14"/>
            <stop offset="80%" stop-color="#2fa980" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#38a3b8" stop-opacity="0.04"/>
          </linearGradient>
          <linearGradient id="${lineGradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#dc4658"/>
            <stop offset="30%" stop-color="#e87522"/>
            <stop offset="55%" stop-color="#d49b1a"/>
            <stop offset="80%" stop-color="#2fa980"/>
            <stop offset="100%" stop-color="#38a3b8"/>
          </linearGradient>
        </defs>
        ${RHYTHM_LEVELS.slice().reverse().map((lvl, rowIdx) => {
          const bandH = plotH / 5;
          const by = padT + rowIdx * bandH;
          return `<rect x="${padL}" y="${by.toFixed(1)}" width="${plotW}" height="${bandH.toFixed(1)}" fill="${lvl.color}" fill-opacity="${rowIdx % 2 === 0 ? '0.07' : '0.04'}"/>
            <line x1="${padL}" y1="${(by + bandH).toFixed(1)}" x2="${padL + plotW}" y2="${(by + bandH).toFixed(1)}" stroke="currentColor" stroke-opacity="0.11" stroke-dasharray="3 4"/>
            <text x="${padL - 8}" y="${(by + bandH / 2 + 4).toFixed(1)}" text-anchor="end" class="rhythm-axis-lvl" fill="${lvl.color}">${lvl.id} ${lvl.name}</text>`;
        }).join('')}
        ${RHYTHM_BEATS.map((beat, i) => {
          const gx = xAt(i);
          return `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.08"/>
            <text x="${gx.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" class="rhythm-axis-beat">${i + 1}. ${beat.name}</text>
            <text x="${gx.toFixed(1)}" y="${padT + plotH + 30}" text-anchor="middle" class="rhythm-axis-range">${beat.range}</text>`;
        }).join('')}
        <path class="rhythm-area-path" d="${areaPath}" fill="url(#${gradId})"/>
        ${measuredPath ? `<path class="rhythm-measured-path" d="${measuredPath}" fill="none" stroke="#5b8def" stroke-width="2" stroke-dasharray="5 4" opacity="0.82"/>` : ''}
        ${measuredCoords.map((mc) => `<circle cx="${mc.x.toFixed(1)}" cy="${mc.y.toFixed(1)}" r="3.2" fill="#5b8def" opacity="0.85"/>`).join('')}
        <path class="rhythm-line-path" d="${linePath}" fill="none" stroke="url(#${lineGradId})" stroke-width="3" stroke-linecap="round"/>
        ${coords.map((pt, i) => `<g class="rhythm-node-group" data-rhythm-node="${i}" data-chapter-id="${e(chapter.id)}">
          <circle class="rhythm-hit" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="19" fill="transparent"/>
          <circle class="rhythm-halo" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="11" fill="${pt.lvl.color}" fill-opacity="0.22"/>
          <circle class="rhythm-dot" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="6.5" fill="${pt.lvl.color}" stroke="#fff" stroke-width="2"/>
          <text class="rhythm-val-label" x="${pt.x.toFixed(1)}" y="${Math.max(13, pt.y - 12).toFixed(1)}" text-anchor="middle" fill="${pt.lvl.color}">${pt.val}</text>
        </g>`).join('')}
      </svg>
    </div>
    <div class="rhythm-legend-bar">
      <span><i class="rhythm-swatch solid"></i>设计热力曲线（可上下拖拽节点）</span>
      ${measured ? `<span><i class="rhythm-swatch dashed"></i>已写正文实测节奏虚线</span>` : '<span class="muted">写完正文后将自动叠加「实写节奏虚线」用于对比</span>'}
      ${gapHint ? `<span class="rhythm-gap-hint">${icon('bulb', 12)} ${e(gapHint)}</span>` : ''}
    </div>
    <div class="rhythm-beat-grid">
      ${curve.map((pt, i) => {
        const beat = RHYTHM_BEATS[i];
        const lvl = rhythmLevelForValue(pt.value);
        return `<div class="rhythm-beat-cell" data-rhythm-cell="${i}">
          <div class="rhythm-beat-top">
            <strong>${i + 1}.${beat.name}</strong>
            <span class="rhythm-lvl-pill" style="background:${lvl.color}1e;color:${lvl.color};border-color:${lvl.color}55">${lvl.id}·${lvl.name} ${pt.value}</span>
          </div>
          <input type="text" class="rhythm-note-input" data-rhythm-note="${i}" data-chapter-id="${e(chapter.id)}" value="${e(pt.note || '')}" maxlength="36" placeholder="${e(beat.hint)}（选填）" aria-label="${e(beat.name)}事件节点">
          <small class="rhythm-beat-cue" title="${e(lvl.proseCue)}">${e(lvl.proseCue)}</small>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

function chapterOutlineCommandBoard(book, ui, chapter, volumeIndex, ideas, hasProse, proseSyncBusy) {
  const chIdx = book.chapters.findIndex((c) => c.id === chapter.id);
  const chNum = chIdx + 1;
  const vol = book.volumes[volumeIndex];
  const prevCh = chIdx > 0 ? book.chapters[chIdx - 1] : null;
  const nextCh = chIdx >= 0 && chIdx + 1 < book.chapters.length ? book.chapters[chIdx + 1] : null;
  const volSummary = summarizeOutlineCard(vol?.outline || '', 'volume');
  const volExpanded = Boolean(ui.outlineExpanded?.has('editor-vol:' + (vol?.id || '')));
  const hasOutlineText = Boolean((chapter.outline || '').trim());
  const isEditMode = Boolean(ui.chapterOutlineEdit || !hasOutlineText);
  const outlineMeta = summarizeOutlineCard(chapter.outline || '', 'chapter');

  // 1. Foreshadows
  const chPlant = (book.foreshadows || []).filter((f) => f.plant === chapter.id);
  const chPayoff = (book.foreshadows || []).filter((f) => f.payoff === chapter.id);
  const openForeshadows = (book.foreshadows || []).filter((f) => f.state !== '已收' && f.plant !== chapter.id && f.payoff !== chapter.id);

  // 2. Timeline events
  const chapterOrder = new Map((book.chapters || []).map((c, i) => [c.id, i]));
  const chEvents = (book.events || []).filter((ev) => ev.chapter === chapter.id);
  const priorEvents = (book.events || [])
    .filter((ev) => ev.chapter && ev.chapter !== chapter.id && (chapterOrder.get(ev.chapter) ?? 99999) < chIdx)
    .sort((a, b) => (chapterOrder.get(a.chapter) ?? 0) - (chapterOrder.get(b.chapter) ?? 0))
    .slice(-2);
  const nextEvents = (book.events || [])
    .filter((ev) => ev.chapter && ev.chapter !== chapter.id && (chapterOrder.get(ev.chapter) ?? -1) > chIdx)
    .sort((a, b) => (chapterOrder.get(a.chapter) ?? 0) - (chapterOrder.get(b.chapter) ?? 0))
    .slice(0, 1);

  // 3. Plot links (incoming & outgoing for this chapter and its events/foreshadows)
  const plotNames = new Map(plotLinkChoices(book));
  const ownKeys = new Set([
    chapter.id,
    ...chEvents.map((ev) => `event:${ev.id}`),
    ...chPlant.map((f) => `payoff:${f.id}`),
    ...chPayoff.map((f) => `payoff:${f.id}`)
  ]);
  const incomingLinks = (book.plotLinks || []).filter((l) => l && ownKeys.has(l.to) && !ownKeys.has(l.from) && plotNames.has(l.from));
  const outgoingLinks = (book.plotLinks || []).filter((l) => l && ownKeys.has(l.from) && !ownKeys.has(l.to) && plotNames.has(l.to));
  const subplots = (book.lore || []).filter((entry) => loreSettingSection(entry) === 'subplots');
  const chSubplotIds = new Set(chEvents.map((ev) => ev.subplot).filter(Boolean));
  const activeSubplots = subplots.filter((s) => chSubplotIds.has(s.id) || (chapter.outline || '').includes(s.name));
  const displaySubplots = activeSubplots.length ? activeSubplots : subplots.slice(0, 4);

  const prevSummary = prevCh ? summarizeOutlineCard(prevCh.outline || '') : null;
  const nextSummary = nextCh ? summarizeOutlineCard(nextCh.outline || '') : null;

  const topMarkup = `<div class="editor-paper outline-paper chapter-command-board">
    <div class="ccb-header">
      <div>
        <div class="ccb-eyebrow"><span>第 ${chNum} 章</span>${vol ? `<i></i><span>${e(volumeLabel(vol, volumeIndex + 1))}</span>` : ''}</div>
        <h2>第${chNum}章 · ${e(cleanChapterTitle(chapter.title))}</h2>
        ${outlineMeta.chips.length ? `<div class="outline-chip-row">${outlineMeta.chips.map((c) => badge(c.label, c.tone)).join('')}</div>` : ''}
      </div>
      <div class="actions">
        ${btn('chapter-outline-template', '插入模板', 'file', 'subtle small', idattr(chapter.id) + ' title="按逻辑控制台 + 起承转合 + 黄金钩子与停笔线模板填充"')}
        ${hasOutlineText ? btn('chapter-outline-mode', isEditMode ? '阅读视图' : '编辑章纲', isEditMode ? 'check' : 'edit', 'subtle small') : ''}
        ${hasProse ? btn('sync-chapter-prose', proseSyncBusy ? '同步四栏中…' : '正文反哺四栏', 'branch', 'subtle small', idattr(chapter.id) + (proseSyncBusy ? ' disabled' : '')) : ''}
      </div>
    </div>

    ${chapterRhythmCurveCard(book, chapter)}

    <section class="ccb-card ccb-outline-main">
      <div class="ccb-card-head">
        <h3>${icon('file', 15)} 本章完整章纲</h3>
        <span class="muted">${hasOutlineText ? `共 ${fmt(outlineMeta.totalChars)} 字 · 完整展示不截断` : '待编写章纲'}</span>
      </div>
      ${isEditMode
        ? `<textarea id="chapter-outline" rows="16" placeholder="按「逻辑控制台 → 进度自检 → 信息边界与红线 → [起][承][转][合]剧情推演 → 黄金钩子与强制停笔线」编写本章完整细纲…">${e(chapter.outline || '')}</textarea>`
        : `<div class="ccb-outline-body">${formatStructuredOutlineHTML(chapter.outline, e)}</div>`}
    </section>

    <section class="ccb-card ccb-flow-card">
      <div class="ccb-card-head">
        <h3>${icon('branch', 15)} 当前剧情走势（承上启下）</h3>
        ${vol?.outline?.trim() ? btn('outline-toggle-expand', volExpanded ? '收起本卷卷纲' : '展开本卷卷纲', volExpanded ? 'up' : 'down', 'subtle small', idattr('editor-vol:' + vol.id)) : ''}
      </div>
      ${vol?.outline?.trim() ? `<div class="ccb-vol-anchor">
        <strong>本卷目标（${e(volumeLabel(vol, volumeIndex + 1))}）：</strong>
        ${volExpanded ? formatStructuredOutlineHTML(vol.outline, e) : `<span>${e(volSummary.preview)}</span>`}
      </div>` : ''}
      <div class="ccb-flow-strip">
        <div class="ccb-flow-step is-prev">
          <small>上一章收束</small>
          ${prevCh
            ? `${btn('chapter', `第${chNum - 1}章 · ${cleanChapterTitle(prevCh.title)}`, '', 'link-button', idattr(prevCh.id))}<p>${e(prevSummary?.preview || '暂无章纲')}</p>`
            : '<p class="muted">本章为全书开篇第一章</p>'}
        </div>
        <div class="ccb-flow-arrow" aria-hidden="true">→</div>
        <div class="ccb-flow-step is-now">
          <small>当前章定位</small>
          <strong>第${chNum}章 · ${e(cleanChapterTitle(chapter.title))}</strong>
          <div class="ccb-now-metrics"><span class="badge ${hasProse ? 'mint' : 'muted'}">${hasProse ? `已写 ${fmt(words(chapter.html))} 字` : '待写正文'}</span><span class="badge muted">冲突 ${chapter.conflict || 0} / 情绪 ${chapter.emotion || 0}</span></div>
          <p>${e(outlineMeta.preview || '请先完善本章完整章纲')}</p>
        </div>
        <div class="ccb-flow-arrow" aria-hidden="true">→</div>
        <div class="ccb-flow-step is-next">
          <small>下一章预告（严禁抢戏写超）</small>
          ${nextCh
            ? `${btn('chapter', `第${chNum + 1}章 · ${cleanChapterTitle(nextCh.title)}`, '', 'link-button', idattr(nextCh.id))}<p>${e(nextSummary?.preview || '暂无章纲')}</p>`
            : '<p class="muted">当前为最后一章（可前往大纲继续拆章）</p>'}
        </div>
      </div>
    </section>`;

  const intelTab = ['foreshadows', 'timeline', 'plot', 'ideas'].includes(ui.chapterIntelTab) ? ui.chapterIntelTab : 'foreshadows';
  const totalLinks = incomingLinks.length + outgoingLinks.length;
  const chForeshadowTotal = chPlant.length + chPayoff.length;

  let intelBody = '';
  if (intelTab === 'foreshadows') {
    const chTaskRows = [
      ...chPlant.map((f) => ({ f, tag: '本章要埋', tone: 'amber' })),
      ...chPayoff.map((f) => ({ f, tag: '本章要收', tone: f.state === '已收' ? 'mint' : 'pink' }))
    ];
    intelBody = `<div class="ccb-intel-pane">
      <div class="ccb-pane-head">
        <div class="ccb-pane-summary">
          <span class="badge amber">本章要埋 ${chPlant.length}</span>
          <span class="badge pink">本章要收 ${chPayoff.length}</span>
          <span class="badge muted">全书待收 ${openForeshadows.length}</span>
        </div>
        ${btn('edit-entry', '埋下伏笔', 'plus', 'subtle small', 'data-kind="foreshadows"')}
      </div>
      ${chTaskRows.length ? `<div class="ccb-task-strip">${chTaskRows.map(({ f, tag, tone }) => `<article class="ccb-task-row tone-${tone}">
        <div class="ccb-task-main">
          <div class="ccb-task-title">${badge(tag, tone)}<strong>${e(f.title)}</strong>${badge(f.state, f.state === '已收' ? 'mint' : 'muted')}</div>
          ${f.note ? `<p>${e(f.note)}</p>` : ''}
        </div>
        ${ib('edit-entry', '编辑伏笔', 'edit', 'data-kind="foreshadows" ' + idattr(f.id))}
      </article>`).join('')}</div>` : '<p class="ccb-empty-strip">本章暂无直接绑定埋设或回收的伏笔。</p>'}
      <div class="ccb-section-subhead"><h4>全书未收伏笔提醒（${openForeshadows.length} 条）</h4></div>
      ${openForeshadows.length ? `<div class="ccb-table-wrap"><table class="ccb-table">
        <thead><tr><th>伏笔</th><th>埋设 → 拟收</th><th>线索说明</th><th></th></tr></thead>
        <tbody>${openForeshadows.slice(0, 12).map((f) => `<tr>
          <td class="ccb-col-title"><strong>${e(f.title)}</strong></td>
          <td class="ccb-col-meta">${idx(book, f.plant) ? btn('chapter', `第${idx(book, f.plant)}章`, '', 'link-button', idattr(f.plant)) : '<span class="muted">待定</span>'} → ${idx(book, f.payoff) ? btn('chapter', `第${idx(book, f.payoff)}章`, '', 'link-button', idattr(f.payoff)) : '<span class="muted">待定</span>'}</td>
          <td class="ccb-col-note">${e(f.note || '—')}</td>
          <td class="ccb-col-act">${ib('edit-entry', '编辑伏笔', 'edit', 'data-kind="foreshadows" ' + idattr(f.id))}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<p class="ccb-empty">当前没有未收伏笔。</p>'}
    </div>`;
  } else if (intelTab === 'timeline') {
    const timelineNodes = [
      ...priorEvents.map((ev) => ({ ev, kind: 'prior' })),
      ...chEvents.map((ev) => ({ ev, kind: 'current' })),
      ...nextEvents.map((ev) => ({ ev, kind: 'next' }))
    ];
    intelBody = `<div class="ccb-intel-pane">
      <div class="ccb-pane-head">
        <div class="ccb-pane-summary">
          <span class="badge mint">本章事件 ${chEvents.length}</span>
          <span class="badge muted">前置锚点 ${priorEvents.length}</span>
        </div>
        ${btn('edit-entry', '新增事件', 'plus', 'subtle small', 'data-kind="events"')}
      </div>
      ${timelineNodes.length ? `<ol class="ccb-timeline">${timelineNodes.map(({ ev, kind }) => {
        const st = eventProgress(book, ev);
        const place = eventPlace(book, ev);
        const evChNum = idx(book, ev.chapter);
        const kindLabel = kind === 'current' ? '本章事件' : kind === 'prior' ? `前置 · 第${evChNum}章` : `后续 · 第${evChNum}章`;
        return `<li class="ccb-tl-item is-${kind}">
          <span class="ccb-tl-dot" aria-hidden="true"></span>
          <div class="ccb-tl-body">
            <div class="ccb-tl-top">
              <div>
                ${badge(kindLabel, kind === 'current' ? 'mint' : 'muted')}
                <strong>${e(ev.title)}</strong>
                ${kind === 'current' ? badge(st, st === '已发生' ? 'mint' : 'amber') : ''}
              </div>
              <div class="ccb-tl-meta">
                <span>${e(ev.date || '日期待定')}</span>
                <span>· ${e(place?.name || ev.place || '地点待定')}</span>
                ${ib('edit-entry', '编辑事件', 'edit', 'data-kind="events" ' + idattr(ev.id))}
              </div>
            </div>
            ${ev.note ? `<p>${e(ev.note)}</p>` : ''}
          </div>
        </li>`;
      }).join('')}</ol>` : '<p class="ccb-empty-strip">本章尚未绑定时间线事件（写完正文可点「正文反哺四栏」自动提取）。</p>'}
    </div>`;
  } else if (intelTab === 'plot') {
    const causalRows = [
      ...incomingLinks.map((l) => ({ dir: 'in', link: l, peer: plotNames.get(l.from) })),
      ...outgoingLinks.map((l) => ({ dir: 'out', link: l, peer: plotNames.get(l.to) }))
    ];
    intelBody = `<div class="ccb-intel-pane">
      <div class="ccb-pane-head">
        <div class="ccb-pane-summary">
          <span class="badge blue">前置因果 ${incomingLinks.length}</span>
          <span class="badge amber">后续引出 ${outgoingLinks.length}</span>
          <span class="badge mint">相关支线 ${displaySubplots.length}</span>
        </div>
        <div class="actions">
          ${btn('edit-entry', '添加连线', 'plus', 'subtle small', 'data-kind="plotLinks"')}
          ${btn('edit-entry', '新建支线', 'branch', 'subtle small', 'data-kind="lore" data-section="subplots"')}
        </div>
      </div>
      <div class="ccb-section-subhead"><h4>本章因果流向</h4></div>
      ${causalRows.length ? `<div class="ccb-causal-list">${causalRows.map(({ dir, link, peer }) => `<div class="ccb-causal-row is-${dir}">
        <span class="ccb-causal-node${dir === 'out' ? ' is-here' : ''}">${e(dir === 'in' ? peer : `第${chNum}章 · 本章`)}</span>
        <span class="ccb-causal-bridge"><i></i><em>${e(link.note || (dir === 'in' ? '引出本章' : '顺承推进'))}</em><i>→</i></span>
        <span class="ccb-causal-node${dir === 'in' ? ' is-here' : ''}">${e(dir === 'in' ? `第${chNum}章 · 本章` : peer)}</span>
        ${ib('edit-entry', '编辑连线', 'edit', 'data-kind="plotLinks" ' + idattr(link.id))}
      </div>`).join('')}</div>` : '<p class="ccb-empty-strip">暂无与本章相连的因果脉络（可在大纲页点「同步剧情四栏」或手动添加连线）。</p>'}
      <div class="ccb-section-subhead"><h4>相关支线进展</h4></div>
      ${displaySubplots.length ? `<div class="ccb-subplot-stack">${displaySubplots.map((s) => {
        const spKey = 'ccb-sub:' + s.id;
        const spExp = Boolean(ui.outlineExpanded?.has(spKey));
        const spSum = summarizeOutlineCard(s.note || '');
        return `<article class="ccb-subplot-row">
          <div class="ccb-subplot-head">
            <strong>${icon('branch', 13)} ${e(s.name)}</strong>
            <div class="actions">
              ${spSum.isLong ? btn('outline-toggle-expand', spExp ? '收起' : '展开全部', spExp ? 'up' : 'down', 'subtle small', idattr(spKey)) : ''}
              ${ib('edit-entry', '编辑支线', 'edit', 'data-kind="lore" ' + idattr(s.id))}
            </div>
          </div>
          ${s.note?.trim()
            ? (spExp
                ? `<div class="ccb-subplot-full">${e(s.note)}</div>`
                : `<p class="ccb-subplot-preview${spSum.isLong ? ' clickable' : ''}"${spSum.isLong ? ` data-action="outline-toggle-expand" ${idattr(spKey)}` : ''}>${e(spSum.preview)}</p>`)
            : '<p class="ccb-empty">暂无支线详情</p>'}
        </article>`;
      }).join('')}</div>` : '<p class="ccb-empty">暂无支线故事记录。</p>'}
    </div>`;
  } else {
    intelBody = `<div class="ccb-intel-pane">
      <div class="ccb-pane-head">
        <div class="ccb-pane-summary"><span class="badge amber">本章关联灵感 ${ideas.length} 条</span></div>
        ${btn('edit-entry', '记录灵感', 'plus', 'subtle small', 'data-kind="ideas"')}
      </div>
      <div class="ccb-ideas-list">
        ${ideas.map((idea) => `<button class="outline-idea" type="button" data-action="edit-entry" data-kind="ideas" ${idattr(idea.id)}>${icon('bulb')}${e(idea.title)}</button>`).join('') || '<p class="ccb-empty-strip">从灵感卡片墙关联点子，或点右上角直接记录本章灵感。</p>'}
      </div>
    </div>`;
  }

  return topMarkup + `<section class="ccb-card ccb-intel-shell">
      <nav class="ccb-intel-tabs" role="tablist" aria-label="本章四栏情报">
        ${[
          ['foreshadows', '伏笔情况', 'flag', chForeshadowTotal ? `本章 ${chForeshadowTotal} · 待收 ${openForeshadows.length}` : `待收 ${openForeshadows.length}`],
          ['timeline', '时间线', 'clock', `${chEvents.length} 条`],
          ['plot', '情节脉络与支线', 'link', `${totalLinks} 连线 · ${displaySubplots.length} 支线`],
          ['ideas', '关联灵感', 'bulb', `${ideas.length}`]
        ].map(([tabId, label, glyph, countLabel]) => `<button type="button" role="tab" class="ccb-intel-tab${intelTab === tabId ? ' active' : ''}" data-action="chapter-intel-tab" ${idattr(tabId)} aria-selected="${intelTab === tabId}">${icon(glyph, 14)}<span>${e(label)}</span><small>${e(countLabel)}</small></button>`).join('')}
      </nav>
      ${intelBody}
    </section>
  </div>`;
}

function chapterRevisionLogBoard(book, ui, chapter) {
  const chNum = idx(book, chapter.id);
  const allAlerts = chapterAllAlerts(chapter);
  const pending = allAlerts.filter((a) => !a.resolved);
  const resolved = allAlerts.filter((a) => a.resolved);
  const otherRed = bookPendingRevisionChapters(book).filter((item) => item.chapter.id !== chapter.id);
  const formatStamp = (ts) => {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch { return ''; }
  };
  return `<div class="chapter-revisions-board">
    <section class="ccb-card rev-hero">
      <div class="ccb-card-head">
        <div>
          <h3><span class="dot ${pending.length ? 'danger revision-alert' : 'mint written'}" aria-hidden="true"></span>第${chNum}章修改记录与正文核查</h3>
          <p class="muted">${pending.length
            ? `本章有 ${pending.length} 条待核查修改提示（侧栏已亮红点）。正文不会被 AI 擅自改动，你改完或确认无需改动后点「标为已核查」，红点会自动恢复绿点。`
            : '本章当前没有待核查的正文修改提示（侧栏为正常绿点/灰点状态）。你也可以在下方手动记一条修改备忘。'}</p>
        </div>
        <div class="actions">
          ${btn('editor-tab', '去改正文', 'edit', 'primary small', idattr('prose'))}
          ${btn('open-mind-inbox', '查看众生心念', 'spark', 'subtle small')}
        </div>
      </div>
      <form id="manual-revision-form" class="rev-manual-form" data-chapter="${e(chapter.id)}">
        <input type="text" name="summary" maxlength="100" required placeholder="手动添加一条本章修改备忘（如：补一句沈烈收起星卷时的停顿）…">
        <input type="text" name="reason" maxlength="260" placeholder="可选：详细原因或改动位置说明…">
        <button type="submit" class="button subtle small">${icon('plus', 13)}添加并标红</button>
      </form>
    </section>

    <section class="ccb-card">
      <div class="ccb-card-head">
        <h3>待核查修改（${pending.length}）</h3>
        ${pending.length > 1 ? `<button type="button" class="button subtle small" data-action="revision-resolve-all" ${idattr(chapter.id)}>${icon('check', 13)}全部标为已核查</button>` : ''}
      </div>
      ${pending.length ? `<div class="rev-list">${pending.map((alert) => {
        const locating = ui?.revisionLocatingId === alert.id;
        return `<article class="rev-item is-pending">
        <div class="rev-item-head">
          <div class="rev-item-tags">
            ${badge(alert.source || '纸片人心念', alert.source === '手动记录' ? 'blue' : 'pink')}
            ${alert.characterName ? `<button type="button" class="link-button rev-char-link" data-action="edit-entry" data-kind="characters" ${idattr(alert.characterId || '')}>${e(alert.characterName)}</button>` : ''}
            ${alert.schemeKind ? badge(alert.schemeKind, 'amber') : ''}
          </div>
          <small class="muted">${e(formatStamp(alert.createdAt))}</small>
        </div>
        <h4 class="rev-item-summary">${e(alert.summary)}</h4>
        ${alert.reason && alert.reason !== alert.summary ? `<p class="rev-item-reason">${e(alert.reason)}</p>` : ''}
        ${alert.quote ? `<div class="rev-anchor-box"><strong>原文定位锚点：</strong><span>“${e(alert.quote)}”</span></div>` : ''}
        ${alert.suggestion ? `<p class="rev-suggestion-box"><strong>建议改法：</strong>${e(alert.suggestion)}</p>` : ''}
        ${alert.schemeContent ? `<blockquote class="rev-scheme-quote">触发心念：“${e(alert.schemeContent)}”</blockquote>` : ''}
        <div class="rev-item-actions">
          <button type="button" class="button primary small" data-action="revision-locate" data-chapter="${e(chapter.id)}" ${idattr(alert.id)}${locating ? ' disabled' : ''}>${icon('search', 13)}${locating ? '正在精准找段…' : '定位到原文修改'}</button>
          <button type="button" class="button subtle small" data-action="revision-resolve" data-chapter="${e(chapter.id)}" ${idattr(alert.id)}>${icon('check', 13)}标为已核查（红点变绿）</button>
          <button type="button" class="button subtle small" data-action="revision-delete" data-chapter="${e(chapter.id)}" ${idattr(alert.id)}>删除</button>
        </div>
      </article>`;
      }).join('')}</div>` : '<p class="ccb-empty-strip">太好了，本章目前没有未处理的红点修改提示。</p>'}
    </section>

    ${otherRed.length ? `<section class="ccb-card">
      <div class="ccb-card-head"><h3>全书其他标红待改章节（${otherRed.length} 章）</h3></div>
      <div class="rev-other-chapters">${otherRed.map((item) => `<button type="button" class="rev-other-pill" data-action="jump-chapter-revisions" ${idattr(item.chapter.id)} title="${e(chapterAlertTooltip(item.chapter))}"><span class="dot danger revision-alert" aria-hidden="true"></span><strong>第${item.number}章 · ${e(cleanChapterTitle(item.chapter.title))}</strong><small>${item.alerts.length} 条</small></button>`).join('')}</div>
    </section>` : ''}

    ${resolved.length ? `<section class="ccb-card">
      <details class="rev-resolved-details">
        <summary>已核查历史记录（${resolved.length} 条）</summary>
        <div class="rev-list">${resolved.map((alert) => `<article class="rev-item is-resolved">
          <div class="rev-item-head">
            <div class="rev-item-tags">${badge('已核查', 'mint')}${alert.characterName ? `<strong>${e(alert.characterName)}</strong>` : ''}</div>
            <small class="muted">${e(formatStamp(alert.resolvedAt || alert.createdAt))}</small>
          </div>
          <h4 class="rev-item-summary">${e(alert.summary)}</h4>
          ${alert.reason && alert.reason !== alert.summary ? `<p class="rev-item-reason">${e(alert.reason)}</p>` : ''}
          <div class="rev-item-actions">
            <button type="button" class="button subtle small" data-action="revision-reopen" data-chapter="${e(chapter.id)}" ${idattr(alert.id)}>重新标红</button>
            <button type="button" class="button subtle small" data-action="revision-delete" data-chapter="${e(chapter.id)}" ${idattr(alert.id)}>删除</button>
          </div>
        </article>`).join('')}</div>
      </details>
    </section>` : ''}
  </div>`;
}

function chapterDeAiBoard(book, state, ui, chapter, precomputedReport) {
  const report = precomputedReport || analyzeChapterDeAi(plain(chapter.html), { chapter });
  const key = `${book.id}:${chapter.id}`;
  const dui = ui.deai || {};
  const draftsMap = dui.drafts?.get(key) || new Map();
  const pendingPara = dui.pendingKey === key ? dui.pendingParaIndex : -1;
  const batchRunning = Boolean(dui.batchPending && dui.batchKey === key);
  const stylePreset = activeWritingStyle(book, state.global);
  const readyDraftIndices = report.flaggedParagraphs.filter((p) => draftsMap.has(p.index)).map((p) => p.index);

  if (report.empty) {
    return `<div class="deai-board">
      <div class="panel market-empty-box">
        <h3>${icon('shield', 20)} 去 AI 味体检仪</h3>
        <p class="muted">本章尚未写入正文。写完草稿后切回这里，即可秒级扫描 AI 高频套话、说教尾句、机械排比与节奏均质问题，并支持逐段/全章一键去 AI 味精修。</p>
        ${btn('editor-tab', '回到正文写作', 'edit', 'primary', idattr('prose'))}
      </div>
    </div>`;
  }

  const eff = getEffectiveChapterHumanScore(chapter, report);
  const scorePct = Math.max(0, Math.min(100, eff.score));
  const needsZhuqueRework = eff.fromZhuque && eff.score < 86;
  const savedZ = normalizeSavedZhuqueCheck(chapter.zhuqueCheck);
  const zFresh = Boolean(savedZ && savedZ.fingerprint === chapterTextFingerprint(chapter.html));
  const freshRedSegCount = zFresh && Array.isArray(savedZ?.segments) ? savedZ.segments.filter((s) => s.label === 2).length : 0;
  const canStreamPolish = report.stats.flaggedCount > 0 || needsZhuqueRework || freshRedSegCount > 0 || (report.stats.failedCheckpoints || 0) > 0;
  const streamPolishLabel = freshRedSegCount && report.stats.flaggedCount
    ? `直接流式替换本章（${report.stats.flaggedCount} 段 + 朱雀红区 ${freshRedSegCount} 块）`
    : freshRedSegCount
      ? `优先流式重塑朱雀标红区（${freshRedSegCount} 块）`
      : report.stats.flaggedCount
        ? `直接流式替换本章原文（${report.stats.flaggedCount} 段）`
        : '直接流式去AI味回炉本章';
  const curIntensity = normalizeDeAiIntensity(book.deaiIntensity);
  const hasFp = Boolean(String(book.deaiFingerprint || '').trim());
  return `<div class="deai-board">
    <section class="panel deai-hero is-${e(eff.tone)}">
      <button type="button" class="deai-score-ring${dui.rescanPulse ? ' is-pulsing' : ''}" data-action="deai-rescan-local" style="--score-pct:${scorePct}%" title="点击重新执行本地规则体检（仅本地扫描，不调用朱雀 API）">
        <div class="deai-score-inner">
          <strong>${eff.score}</strong>
          <span>${eff.fromZhuque ? '综合人味' : '人味指数'}</span>
          <small class="deai-rescan-hint">点此重检</small>
        </div>
      </button>
      <div class="deai-hero-info">
        <div class="deai-hero-title">
          <h3>第${idx(book, chapter.id)}章 · ${e(cleanChapterTitle(chapter.title))}</h3>
          ${badge(eff.grade, eff.tone)}
          ${eff.fromZhuque ? badge(`本地规则 ${eff.localScore} 分`, eff.localScore >= 86 ? 'mint' : eff.localScore >= 72 ? 'blue' : 'amber') : ''}
          ${stylePreset?.name ? badge(`绑定文风：${stylePreset.name}`, 'mint') : ''}
          ${hasFp ? badge('已锁 8 维风格指纹卡', 'mint') : ''}
        </div>
        <p class="deai-stats-line">
          <span>${fmt(report.totalChars)} 字</span> ·
          <span>${report.paragraphCount} 段</span> ·
          <span>均句长 ${report.stats.avgSentenceLen} 字</span> ·
          <span>句长波动 ${report.stats.burstiness}</span> ·
          <span>对白占比 ${report.stats.dialogueRatio}%</span> ·
          <span>本地检出 <strong>${report.stats.flaggedCount}</strong> 处可精修段</span>
        </p>
        <div class="deai-hero-actions">
          <div class="deai-intensity-group" role="group" aria-label="去AI味改写强度">
            ${DEAI_INTENSITIES.map((it) => `<button type="button" class="deai-intensity-pill${it.id === curIntensity ? ' active' : ''}" data-action="deai-intensity" ${idattr(it.id)} title="${e(it.desc)}">${e(it.short)}度</button>`).join('')}
          </div>
          ${batchRunning
            ? btn('deai-stop', '停止精修', 'close', 'danger small')
            : `${canStreamPolish ? btn('deai-batch-stream-current', streamPolishLabel, 'spark', 'primary small', pendingPara >= 0 ? 'disabled' : '') : ''}`}
          ${readyDraftIndices.length ? btn('deai-apply-all', `一键全部应用到正文 (${readyDraftIndices.length} 段)`, 'check', 'primary small') : ''}
          ${readyDraftIndices.length ? btn('deai-clear-drafts', '清空待审精修稿', 'close', 'subtle small') : ''}
        </div>
      </div>
    </section>

    ${(() => {
      const zCfg = defaultZhuqueConfig(state.global?.zhuqueDetect);
      const hasApi = Boolean(zCfg.endpoint);
      const zBusy = Boolean(dui.zhuquePending && dui.zhuqueKey === key);
      const zErr = dui.zhuqueKey === key ? (dui.zhuqueError || '') : '';
      const zRes = normalizeSavedZhuqueCheck(chapter.zhuqueCheck);
      const curFp = chapterTextFingerprint(chapter.html);
      const isFresh = Boolean(zRes && zRes.fingerprint === curFp);
      const aiPct = typeof zRes?.aiProbability === 'number' ? zRes.aiProbability : null;
      const suspectedPct = typeof zRes?.suspectedProbability === 'number' ? zRes.suspectedProbability : null;
      const humanPct = typeof zRes?.humanProbability === 'number' ? zRes.humanProbability : null;
      const redSegs = Array.isArray(zRes?.segments) ? zRes.segments.filter((s) => s.label === 2) : [];
      const zTone = aiPct !== null && aiPct >= 50 ? 'pink' : (aiPct !== null && aiPct >= 20) || (suspectedPct !== null && suspectedPct >= 50) ? 'amber' : (humanPct !== null && humanPct >= 60 ? 'mint' : (zRes?.verdictTone || 'blue'));
      const zLabel = aiPct !== null && aiPct >= 50
        ? 'AI特征偏高'
        : aiPct !== null && aiPct >= 20
          ? '含部分AI特征'
          : suspectedPct !== null && suspectedPct >= 50
            ? '疑似AI偏高（灰区）'
            : (zRes?.label || '已返回结果');
      return `<section class="panel deai-zhuque-card" aria-label="腾讯朱雀官方 AIGC 复检">
        <div class="deai-zhuque-head">
          <div class="deai-zhuque-title">
            <strong>${icon('shield', 15)} 腾讯朱雀官方 AIGC 复检</strong>
            ${hasApi ? badge('已配置官方 API', 'mint') : badge('免费官网快捷复检 · 支持接入官方 API', 'blue')}
          </div>
          <div class="actions">
            ${btn('deai-zhuque-check', zBusy ? '正在调用朱雀 API…' : (hasApi ? '朱雀 API 复检本章' : '配置并接入朱雀 API'), 'pulse', hasApi ? 'primary small' : 'subtle small', zBusy ? 'disabled' : '')}
            ${btn('deai-zhuque-web', '复制本章并前往朱雀官网', 'copy', 'subtle small')}
            ${hasApi ? btn('deai-zhuque-config', '接口设置', 'gear', 'subtle small') : ''}
          </div>
        </div>
        ${zErr ? `<p class="deai-batch-err-line" style="margin:0">${icon('warning', 13)} <span>${e(zErr)}</span></p>` : ''}
        ${zRes ? `<div class="deai-zhuque-result is-${e(zTone)}">
          <div class="deai-zhuque-metrics">
            <span class="deai-zhuque-badge ${e(zTone)}">${e(zLabel)}</span>
            ${humanPct !== null ? `<span class="zhuque-stat-item"><i class="dot mint" aria-hidden="true"></i>人工特征 <strong>${humanPct}%</strong></span>` : ''}
            ${suspectedPct !== null ? `<span class="zhuque-stat-item"><i class="dot deai-warn" aria-hidden="true"></i>疑似AI <strong>${suspectedPct}%</strong></span>` : ''}
            ${aiPct !== null ? `<span class="zhuque-stat-item"><i class="dot danger" aria-hidden="true"></i>AI特征 <strong>${aiPct}%</strong></span>` : ''}
            <small class="muted">${fmt(zRes.checkedChars || 0)} 字 · ${zRes.elapsedMs || 0}ms · ${isFresh ? '与当前正文同步' : '正文已改动，建议重新复检'}</small>
          </div>
          ${(humanPct !== null && aiPct !== null) ? `<div class="zhuque-tri-bar" title="与朱雀官网同口径三分类占比：绿=人工特征 · 黄=疑似AI灰区 · 红=AI特征">
            <i class="zhuque-tri-human" style="width:${Math.max(0, humanPct)}%"></i>
            <i class="zhuque-tri-suspected" style="width:${Math.max(0, suspectedPct || 0)}%"></i>
            <i class="zhuque-tri-ai" style="width:${Math.max(0, aiPct)}%"></i>
          </div>` : ''}
          ${redSegs.length ? `<details class="deai-zhuque-raw"><summary>朱雀标红 AI特征高危区定位（共 ${redSegs.length} 块，回炉精修将优先打穿这些段落）</summary><div class="zhuque-seg-list">${redSegs.map((seg) => `<div class="zhuque-seg-item"><span class="badge pink">第 ${seg.order} 块 · 置信 ${seg.conf ?? '—'}%</span><p>${e(seg.excerpt)}…</p></div>`).join('')}</div></details>` : ''}
          ${zRes.rawSummary ? `<details class="deai-zhuque-raw"><summary>查看官方接口原始返回 JSON</summary><pre>${e(zRes.rawSummary)}</pre></details>` : ''}
        </div>` : `<p class="muted" style="margin:0;font-size:12px;line-height:1.55">
          本地 6 维体检负责毫秒级筛查和逐段流式去 AI 味；完稿后可点<strong>「复制本章并前往朱雀官网」</strong>免费复核，或填入你自己的腾讯云 EdgeOne <code>zhuque-text</code> 官方 API 一键直连复检。
        </p>`}
      </section>`;
    })()}

    ${batchRunning ? `<div class="guide-live-stream deai-live-card">
      <div class="guide-live-head">
        <span><span class="live-dot" aria-hidden="true"></span><strong>${e(dui.batchLabel || '正在逐段深度去 AI 味精修…')}</strong></span>
        <span class="badge mint">${Math.max(5, Math.min(99, Math.round(dui.batchPct || 10)))}%</span>
      </div>
      <div class="guide-progress-box">
        <div class="guide-progress-track"><div class="guide-progress-fill" style="width:${Math.max(5, Math.min(99, Math.round(dui.batchPct || 10)))}%"></div></div>
        <div class="guide-progress-sub">${e(dui.batchSub || '逐段精修，100% 保留原有剧情事实，可随时点击「停止精修」并保留已完成段落…')}</div>
      </div>
    </div>` : ''}

    ${Array.isArray(report.duplicatePairs) && report.duplicatePairs.length ? `<section class="panel deai-dup-card" aria-label="重复与改写残留段落清理">
      <div class="deai-cp-head">
        <div class="deai-cp-title">
          <strong>${icon('warning', 14)} 检测到 ${report.duplicatePairs.length} 组疑似重复 / 改写残留段落</strong>
          <span class="badge pink">建议先清理</span>
        </div>
        <div class="actions">
          ${btn('deai-clean-all-dups', `一键清理全部旧版重复段（${report.duplicatePairs.length} 处）`, 'check', 'primary small')}
        </div>
      </div>
      <div class="deai-dup-list">
        ${report.duplicatePairs.map((pair) => `<div class="deai-dup-row">
          <div class="deai-dup-meta">
            <span class="badge ${pair.exact ? 'pink' : 'amber'}">${pair.exact ? '100% 完全重复' : `相似度 ${pair.similarity}%`}</span>
            <strong>第 ${pair.firstIndex + 1} 段 ↔ 第 ${pair.secondIndex + 1} 段</strong>
            <small class="muted">建议删除第 ${pair.recommendDelete + 1} 段</small>
            <div class="actions">
              ${btn('deai-delete-dup-one', `删第 ${pair.firstIndex + 1} 段`, 'close', pair.recommendDelete === pair.firstIndex ? 'danger small' : 'subtle small', `data-para-index="${pair.firstIndex}"`)}
              ${btn('deai-delete-dup-one', `删第 ${pair.secondIndex + 1} 段`, 'close', pair.recommendDelete === pair.secondIndex ? 'danger small' : 'subtle small', `data-para-index="${pair.secondIndex}"`)}
            </div>
          </div>
          <div class="deai-dup-compare">
            <p class="${pair.recommendDelete === pair.firstIndex ? 'is-del' : ''}"><b>第${pair.firstIndex + 1}段：</b>${e(pair.firstExcerpt)}…</p>
            <p class="${pair.recommendDelete === pair.secondIndex ? 'is-del' : ''}"><b>第${pair.secondIndex + 1}段：</b>${e(pair.secondExcerpt)}…</p>
          </div>
        </div>`).join('')}
      </div>
    </section>` : ''}

    <section class="deai-dims-grid" aria-label="六维AI味体检明细">
      ${report.dimensions.map((dim) => `<div class="panel deai-dim-card">
        <div class="deai-dim-head">
          <strong>${e(dim.label)}</strong>
          <span class="deai-dim-val ${dim.score >= 85 ? 'good' : dim.score >= 70 ? 'mid' : 'bad'}">${dim.score}分</span>
        </div>
        <div class="deai-dim-bar"><i style="width:${dim.score}%" class="${dim.score >= 85 ? 'good' : dim.score >= 70 ? 'mid' : 'bad'}"></i></div>
        <small class="muted">${dim.count ? `命中 ${dim.count} 处` : '未发现明显痕迹'} · ${e(dim.desc)}</small>
      </div>`).join('')}
    </section>

    ${report.rhythmAlignment ? `<section class="panel deai-rhythm-card" aria-label="单章情节热力曲线贴合度">
      <div class="deai-cp-head">
        <div class="deai-cp-title">
          <strong>${icon('pulse', 14)} 情节热力曲线贴合度</strong>
          <span class="badge ${report.rhythmAlignment.misalignedBeats.length ? 'amber' : 'mint'}">${report.rhythmAlignment.misalignedBeats.length ? `${report.rhythmAlignment.misalignedBeats.length} 拍节奏失调 · 已自动纳入精修` : '5 拍节奏均贴合曲线'}</span>
        </div>
        <div class="actions">
          ${btn('open-rhythm-curve', '调整本章曲线', 'pulse', 'subtle small')}
        </div>
      </div>
      <div class="deai-rhythm-strip">
        ${report.rhythmAlignment.beats.map((b) => {
          const stClass = b.direction === 'too_flat' ? 'is-flat' : b.direction === 'too_rushed' ? 'is-rushed' : 'is-aligned';
          const stText = b.direction === 'too_flat' ? `偏平 -${b.diff}` : b.direction === 'too_rushed' ? `偏急 +${-b.diff}` : '贴合';
          return `<div class="deai-rhythm-beat ${stClass}" title="第${b.index + 1}拍「${e(b.name)}」：实写 ${b.actual}（${e(b.actualLevel.id)}）vs 目标 ${b.target}（${e(b.targetLevel.id)}·${e(b.targetLevel.name)}）">
            <div class="deai-rb-top">
              <strong>${e(b.name)}</strong>
              <span class="deai-rb-tag">${e(stText)}</span>
            </div>
            <div class="deai-rb-nums">
              <span>实写 <b>${b.actual}</b></span>
              <span class="muted">→</span>
              <span>目标 <b style="color:${e(b.targetLevel.color)}">${b.target}</b> <small>(${e(b.targetLevel.id)})</small></span>
            </div>
          </div>`;
        }).join('')}
      </div>
    </section>` : ''}

    ${Array.isArray(report.checkpoints) && report.checkpoints.length ? `<section class="panel deai-checkpoints-card" aria-label="六大 AIGC 通用检测卡点">
      <div class="deai-cp-head">
        <div class="deai-cp-title">
          <strong>${icon('pulse', 14)} 六大 AIGC 检测卡点实时扫描</strong>
          <span class="badge ${report.stats.failedCheckpoints ? 'pink' : 'mint'}">${report.stats.failedCheckpoints ? `命中 ${report.stats.failedCheckpoints} 项卡点` : '6 项全部达标'}</span>
        </div>
        <small class="muted">基于底层三判据（困惑度 / 突发性 / 模式化）· 检测只作参考，改写会留住活人毛边与人味锚点</small>
      </div>
      <div class="deai-cp-grid">
        ${report.checkpoints.map((cp) => `<article class="deai-cp-item is-${e(cp.status)}" title="${e(cp.advice)}">
          <div class="deai-cp-top">
            <span class="deai-cp-num">卡点${cp.num}</span>
            <strong>${e(cp.label)}</strong>
            <span class="deai-cp-basis">${e(cp.basis)}</span>
          </div>
          <div class="deai-cp-metric">
            <span class="deai-cp-val">${e(cp.metric)}</span>
            <small class="muted">目标 ${e(cp.target)}</small>
          </div>
          <p class="deai-cp-advice">${e(cp.advice)}</p>
        </article>`).join('')}
      </div>
    </section>` : ''}

    ${(report.overuseWarnings?.length || report.topTerms?.length) ? `<section class="panel deai-overuse-bar">
      <strong>本章高频 AI 痕迹词：</strong>
      <div class="deai-term-chips">
        ${(report.overuseWarnings || []).map((w) => `<span class="deai-term-chip is-overuse">${e(w.term)} ×${w.count}（高频过载）</span>`).join('')}
        ${(report.topTerms || []).map((t) => `<span class="deai-term-chip">${e(t.term)} ×${t.count}</span>`).join('')}
      </div>
    </section>` : ''}

    <section class="deai-para-section">
      <div class="deai-section-head">
        <h4>检出段落精修台（${report.flaggedParagraphs.length} 段）</h4>
        <small class="muted">所有未标记段落将保持 100% 原封不动，避免整章重写丢失细节或缩水字数。</small>
      </div>
      ${!report.flaggedParagraphs.length
        ? `<div class="panel market-empty-box"><p class="muted">${icon('check', 16)} 本章未检测到明显的 AI 套话、说教尾句或模板排比，人味与节奏表现很自然！</p></div>`
        : `<div class="deai-para-list">${report.flaggedParagraphs.map((item) => {
          const isPolishing = pendingPara === item.index;
          const draftText = draftsMap.get(item.index);
          const sevTone = item.severity === '高' ? 'pink' : item.severity === '中' ? 'amber' : 'blue';
          const draftReport = draftText ? analyzeChapterDeAi(draftText) : null;
          return `<article class="panel deai-para-card${draftText ? ' has-draft' : ''}">
            <div class="deai-para-head">
              <div class="deai-para-tags">
                <strong>第 ${item.index + 1} 段</strong>
                ${badge(`${item.severity}风险`, sevTone)}
                ${item.tags.map((t) => badge(t, 'muted')).join('')}
                <small class="muted">${item.charCount} 字</small>
              </div>
              <div class="actions">
                ${btn('deai-jump-para', '定位正文', 'search', 'subtle small', `data-para-index="${item.index}"`)}
                ${isPolishing
                  ? btn('deai-stop', '停止', 'close', 'danger small')
                  : btn('deai-polish-one', draftText ? '重修一版' : '单段去AI味精修', 'spark', 'primary small', `data-para-index="${item.index}"${(batchRunning || pendingPara >= 0) ? ' disabled' : ''}`)}
              </div>
            </div>
            <div class="deai-para-orig">${highlightDeAiParagraphHTML(item.text, item.hits, e)}</div>
            ${item.hits.some((h) => h.start < 0) ? `<p class="deai-para-note">${icon('bulb', 13)} ${e(item.hits.filter((h) => h.start < 0).map((h) => h.term).join('；'))}</p>` : ''}
            ${draftText ? `<div class="deai-draft-box">
              <div class="deai-draft-head">
                <span>${icon('spark', 14)} <strong>去 AI 味精修预览</strong> ${draftReport ? (draftReport.flaggedParagraphs.length === 0 ? badge('AI痕迹已清零', 'mint') : badge(`残留 ${draftReport.flaggedParagraphs.length} 处`, 'amber')) : ''}</span>
                <div class="actions">
                  ${btn('deai-discard-one', '放弃', 'close', 'subtle small', `data-para-index="${item.index}"`)}
                  ${btn('deai-apply-one', '采纳替换该段', 'check', 'primary small', `data-para-index="${item.index}"`)}
                </div>
              </div>
              <textarea class="deai-draft-edit" data-deai-draft-index="${item.index}" rows="${Math.max(3, Math.min(9, Math.ceil(draftText.length / 42)))}">${e(draftText)}</textarea>
            </div>` : ''}
          </article>`;
        }).join('')}</div>`}
    </section>
  </div>`;
}

function editor(book, state, ui, chapter, elements) {
  const volume = book.volumes.findIndex((item) => item.id === chapter.volume);
  const count = words(chapter.html);
  const goal = book.settings.chapterGoal;
  const ideas = book.ideas.filter((idea) => idea.chapter === chapter.id);
  const chapterKey=book.id+':'+chapter.id;
  const hasProse=chapterHasProse(chapter);
  const proseSyncBusy=Boolean(ui.proseSyncPending?.has(chapterKey));
  const editorTab = ui.editorTab || (ui.outline ? 'outline' : 'prose');
  const pendingAlerts = chapterPendingAlerts(chapter);
  const totalAlerts = chapterAllAlerts(chapter).length;
  const deaiReport = hasProse ? analyzeChapterDeAi(plain(chapter.html), { chapter }) : null;
  const deaiEff = deaiReport && !deaiReport.empty ? getEffectiveChapterHumanScore(chapter, deaiReport) : null;
  const deaiBadgeTone = !deaiEff ? 'muted' : deaiEff.score >= 86 ? 'mint' : deaiEff.score >= 72 ? 'blue' : deaiEff.score >= 56 ? 'amber' : 'danger';
  const findState=ui.find || {};
  const findOpen=Boolean(editorTab === 'prose' && findState.open);
  const revFocus = editorTab === 'prose' && ui.activeRevisionFocus?.chapterId === chapter.id ? ui.activeRevisionFocus : null;
  const revFocusAlert = revFocus ? (chapter.revisionAlerts || []).find((a) => a.id === revFocus.alertId) : null;
  return `<div class="writing-grid">
    <div class="writing-column">
    <section class="panel editor-panel" aria-label="章节编辑器" data-book="${e(book.id)}" data-chapter="${e(chapter.id)}">
      <div class="editor-top"><div class="editor-tabs" aria-label="章节内容">
        ${btn('editor-tab','正文','file',editorTab === 'prose' ? 'editor-tab active' : 'editor-tab',idattr('prose'))}
        ${btn('editor-tab','章节大纲','list',editorTab === 'outline' ? 'editor-tab active' : 'editor-tab',idattr('outline'))}
        <button type="button" class="button ${editorTab === 'revisions' ? 'editor-tab active' : 'editor-tab'}${pendingAlerts.length ? ' has-rev-dot' : ''}" data-action="editor-tab" ${idattr('revisions')}>${icon('clock', 15)}<span>修改记录</span>${pendingAlerts.length ? `<span class="editor-tab-badge danger">${pendingAlerts.length}</span>` : (totalAlerts ? `<span class="editor-tab-badge muted">${totalAlerts}</span>` : '')}</button>
        <button type="button" class="button ${editorTab === 'deai' ? 'editor-tab active' : 'editor-tab'}" data-action="editor-tab" ${idattr('deai')} title="扫描本章 AI 套话、排比与说教尾句并一键精修">${icon('shield', 15)}<span>去AI味体检</span>${deaiEff ? `<span class="editor-tab-badge ${deaiBadgeTone}">${deaiEff.score}</span>` : ''}</button>
      </div><div class="actions chapter-actions">${hasProse ? btn('sync-chapter-prose', proseSyncBusy ? '同步四栏中…' : '同步到四栏', 'branch', 'subtle small', idattr(chapter.id)+(proseSyncBusy?' disabled':'')+' title="从本章正文反哺更新章节细纲、时间线、伏笔、支线与情节脉络，防止后续吃书"') : ''}${btn('toggle-chapter-rail','本章属性','layers','subtle chapter-rail-toggle','aria-expanded="'+ui.chapterRailOpen+'" aria-controls="chapter-rail"')}${ib('edit-entry','编辑章节信息','gear','data-kind="chapters" '+idattr(chapter.id))}</div></div>
      ${revFocusAlert ? `<div class="prose-revision-banner" id="prose-revision-banner" role="region" aria-label="正文定位修改导航">
        <div class="prose-rev-main">
          <div class="prose-rev-title">
            <span class="dot danger revision-alert" aria-hidden="true"></span>
            <strong>${e(revFocusAlert.characterName ? `[${revFocusAlert.characterName}] ` : '')}${e(revFocusAlert.summary)}</strong>
            ${revFocus.matchedText ? `<span class="badge amber">已高亮定位</span>` : `<span class="badge muted">${e(revFocus.notNeeded ? '核查结果：本章正文可不改' : '未匹配原句，请人工核对')}</span>`}
          </div>
          <p class="prose-rev-desc">${e(revFocusAlert.suggestion || revFocusAlert.reason || '')}</p>
        </div>
        <div class="prose-rev-actions">
          ${revFocus.matchedText ? `<button type="button" class="button subtle small" data-action="revision-relocate" title="再次滚动并高亮该句">${icon('search', 13)}定位原句</button>` : ''}
          ${revFocus.matchedText ? `<button type="button" class="button subtle small" data-action="revision-ai-rewrite" title="打开局部改写浮窗，由 AI 拟出这段改写供你预览确认">${icon('spark', 13)}AI 拟改这段</button>` : ''}
          <button type="button" class="button primary small" data-action="revision-resolve-active">${icon('check', 13)}已改完（变绿）</button>
          ${ib('revision-banner-close', '收起修改提示条', 'close')}
        </div>
      </div>` : ''}
      ${findOpen ? `<div class="prose-find-bar" id="prose-find-bar" role="search" aria-label="正文查找与替换">
        <div class="prose-find-row">
          <button type="button" class="icon-button prose-find-toggle-replace" data-action="find-toggle-replace" title="展开/收起替换 (Ctrl+H)" aria-label="展开或收起替换" aria-expanded="${Boolean(findState.replaceOpen)}">${icon(findState.replaceOpen ? 'down' : 'chevron', 14)}</button>
          <div class="prose-find-input-wrap">
            ${icon('search', 14)}
            <input type="text" id="prose-find-input" value="${e(findState.query || '')}" placeholder="查找正文内容…" autocomplete="off" spellcheck="false" aria-label="查找正文内容">
            <span class="prose-find-count" id="prose-find-count"></span>
          </div>
          <div class="prose-find-scope" role="group" aria-label="查找替换范围">
            <button type="button" class="prose-scope-btn${findState.scope!=='book'?' active is-chapter':''}" data-action="find-scope" ${idattr('chapter')} aria-pressed="${findState.scope!=='book'}" title="仅在当前章节正文中查找与替换">当前章</button>
            <button type="button" class="prose-scope-btn${findState.scope==='book'?' active is-book':''}" data-action="find-scope" ${idattr('book')} aria-pressed="${findState.scope==='book'}" title="在全书所有章节正文中查找与替换">全书</button>
          </div>
          <button type="button" class="prose-case-btn${findState.caseSensitive?' active':''}" data-action="find-case" aria-pressed="${Boolean(findState.caseSensitive)}" title="区分大小写">Aa</button>
          <div class="prose-find-nav">
            ${ib('find-prev','上一个匹配 (Shift+Enter)','up')}
            ${ib('find-next','下一个匹配 (Enter)','down')}
            ${ib('find-close','关闭查找 (Esc)','close')}
          </div>
        </div>
        ${findState.replaceOpen ? `<div class="prose-find-row prose-replace-row">
          <span class="prose-replace-spacer" aria-hidden="true"></span>
          <div class="prose-find-input-wrap">
            <input type="text" id="prose-replace-input" value="${e(findState.replaceText || '')}" placeholder="替换为…" autocomplete="off" spellcheck="false" aria-label="替换内容">
          </div>
          <div class="prose-replace-actions">
            ${btn('find-replace-one','替换当前','','subtle small','id="prose-replace-one-btn" title="替换当前高亮处并跳到下一处 (Enter)"')}
            ${btn('find-replace-all', findState.scope==='book' ? '替换全书全部' : '替换本章全部', '', findState.scope==='book' ? 'subtle small is-book-danger' : 'subtle small', 'id="prose-replace-all-btn"')}
          </div>
        </div>` : ''}
        <div class="prose-find-confirm" id="prose-find-confirm" hidden></div>
      </div>` : ''}
      ${(() => {
        const db = ui.deaiBatch && (ui.deaiBatch.active || ui.deaiBatch.finished) && ui.deaiBatch.bookId === book.id ? ui.deaiBatch : null;
        if (!db) return '';
        if (db.finished && !db.active) {
          const log = Array.isArray(db.chapterLog) ? db.chapterLog : [];
          return `<div class="deai-batch-banner is-done" role="status">
            <div class="deai-batch-banner-head">
              <div class="deai-batch-banner-title">
                ${icon(db.modifiedParas > 0 ? 'check' : (db.failedParas > 0 ? 'warning' : 'shield'), 15)}
                <strong>${db.modifiedParas > 0 ? '批量去 AI 味精修已完成' : (db.failedParas > 0 ? '批量去 AI 味结束（部分请求失败）' : '批量去 AI 味已完成（所选章无高危段）')}</strong>
                <span class="badge ${db.modifiedParas > 0 ? 'mint' : (db.failedParas > 0 ? 'amber' : 'blue')}">实改 ${db.modifiedChapters || 0} 章 · ${db.modifiedParas || 0} 段</span>
                ${db.failedParas ? `<span class="badge pink">失败 ${db.failedParas} 段</span>` : ''}
              </div>
              <div class="actions">
                ${btn('deai-batch-dismiss', '关闭提示', 'close', 'subtle small')}
              </div>
            </div>
            ${db.lastError ? `<p class="deai-batch-err-line">${icon('warning', 12)} <span>最近异常：${e(db.lastError)}</span></p>` : ''}
            ${log.length ? `<div class="deai-batch-log-chips">${log.slice(-14).map((item) => {
              const delta = item.newScore - item.oldScore;
              const deltaText = delta > 0 ? ` (+${delta})` : '';
              return `<button type="button" class="deai-log-chip${item.parasChanged > 0 ? ' is-improved' : ''}" data-action="chapter" ${idattr(item.chId)} title="点击查看第${item.number}章">
                第${item.number}章 ${item.oldScore}→${item.newScore}${deltaText}${item.parasChanged ? ` · 改${item.parasChanged}段` : ''}
              </button>`;
            }).join('')}</div>` : ''}
          </div>`;
        }
        const curCh = book.chapters.find((c) => c.id === db.currentChapterId);
        const curVolIdx = curCh ? book.volumes.findIndex((v) => v.id === curCh.volume) : -1;
        const curVol = curVolIdx >= 0 ? book.volumes[curVolIdx] : null;
        const pct = db.queue.length ? Math.min(99, Math.round(((db.completedIds.length + (db.currentParaTotal ? db.currentParaDone / db.currentParaTotal : 0)) / db.queue.length) * 100)) : 5;
        return `<div class="deai-batch-banner${db.paused ? ' is-paused' : ''}" role="status">
          <div class="deai-batch-banner-head">
            <div class="deai-batch-banner-title">
              ${db.paused ? icon('clock', 14) : '<span class="live-dot" aria-hidden="true"></span>'}
              <strong>${db.paused ? '批量去 AI 味已暂停' : '正在正文实时流式去 AI 味精修'}</strong>
              <span class="badge mint">第 ${Math.min(db.completedIds.length + 1, db.queue.length)} / ${db.queue.length} 章 · 已改 ${db.modifiedParas || 0} 段</span>
              ${curCh ? `<small class="muted">${curVol ? `第${curVolIdx + 1}卷 · ` : ''}第${idx(book, curCh.id)}章 ${e(cleanChapterTitle(curCh.title))}${db.currentParaTotal ? `（第 ${Math.min(db.currentParaDone + 1, db.currentParaTotal)}/${db.currentParaTotal} 段）` : ''}</small>` : ''}
            </div>
            <div class="actions">
              ${btn('deai-batch-toggle-pause', db.paused ? '继续精修' : '暂停', db.paused ? 'play' : 'clock', db.paused ? 'primary small' : 'subtle small')}
              ${btn('deai-batch-stop', '停止', 'close', 'danger small')}
            </div>
          </div>
          <div class="guide-progress-track" style="height:6px"><div class="guide-progress-fill" style="width:${Math.max(4, pct)}%"></div></div>
          ${db.lastError ? `<p class="deai-batch-err-line">${icon('warning', 12)} <span>${e(db.lastError)}</span></p>` : ''}
          <p class="deai-batch-stream-line">${icon('spark', 12)} <span>${e(db.liveStreamText ? db.liveStreamText.slice(-160) : (db.paused ? '已暂停，点击「继续精修」从当前章继续…' : (db.activeParaIndex >= 0 ? `正在实时流式替换原文第 ${db.activeParaIndex + 1} 段…` : '正在分析下一章 AI 痕迹段落…')))}</span></p>
        </div>`;
      })()}
      <div class="editor-scroll">
      ${editorTab === 'outline' ? chapterOutlineCommandBoard(book, ui, chapter, volume, ideas, hasProse, proseSyncBusy) :
        editorTab === 'revisions' ? chapterRevisionLogBoard(book, ui, chapter) :
        editorTab === 'deai' ? chapterDeAiBoard(book, state, ui, chapter, deaiReport) :
        `<div class="format-bar" aria-label="正文格式">
          ${ib('format','撤销','undo',idattr('undo'))}${ib('format','重做','redo',idattr('redo'))}<i></i>
          ${ib('format','粗体','bold',idattr('bold'))}${ib('format','斜体','italic',idattr('italic'))}${ib('format','小标题','title',idattr('h3'))}<i></i>
          ${ib('format','项目列表','list',idattr('insertUnorderedList'))}${ib('format','引文','quote',idattr('blockquote'))}<i></i>
          ${ib('find-open','查找正文 (Ctrl+F)','search',idattr('find'))}${ib('find-open','查找并替换 (Ctrl+H)','edit',idattr('replace'))}
          ${btn('focus','专注写作','expand','format-focus')}
        </div>
        <div class="editor-paper">
          <div class="chapter-place"><span>第${cn(idx(book, chapter.id))}章</span><i></i><span>卷${cn(volume + 1)} · ${e(book.volumes[volume]?.title)}</span></div>
          <h2 title="编辑章节信息"><button type="button" data-action="edit-entry" data-kind="chapters" ${idattr(chapter.id)}>第${idx(book, chapter.id)}章 ${e(cleanChapterTitle(chapter.title))}</button></h2>
          <div class="chapter-rule"></div>
          <div id="prose" class="prose ${state.global.font}" style="--prose-size:${Number(state.global.fontSize)}px" contenteditable="${(ui.deaiBatch?.active && !ui.deaiBatch.paused && ui.deaiBatch.currentChapterId === chapter.id) ? 'false' : 'true'}" role="textbox" aria-label="章节正文" aria-multiline="true" data-placeholder="在这里写下第一句…">${(() => {
            const db = ui.deaiBatch?.active && ui.deaiBatch.bookId === book.id && ui.deaiBatch.currentChapterId === chapter.id ? ui.deaiBatch : null;
            if (db && (db.activeParaIndex >= 0 || db.justDoneParaIndex >= 0)) {
              const paras = splitProseParagraphs(plain(chapter.html));
              return paras.map((para, pIdx) => {
                if (pIdx === db.activeParaIndex) {
                  return `<p class="prose-deai-streaming">${e(db.liveStreamText || para)}</p>`;
                }
                if (pIdx === db.justDoneParaIndex) {
                  return `<p class="prose-deai-done">${e(para)}</p>`;
                }
                return `<p>${e(para)}</p>`;
              }).join('');
            }
            return cleanHTML(chapter.html);
          })()}</div>
        </div>`}
      </div>
      <div class="editor-footer">
        <span id="word-count">${fmt(count)} 字</span><span class="footer-separator"></span><span>章节目标 ${fmt(goal)} 字</span>
        <span class="editor-progress"><i id="chapter-progress" style="width:${Math.min(100,100 * count / goal)}%"></i></span>
        <span class="editor-footer-end">${icon('check',14)}<span>本地自动保存</span></span>
      </div>
    </section>
    <section class="panel assistant-panel" aria-label="AI 助手">${assistant(book, ui, chapter, state.global)}</section>
    </div>
    <aside class="panel chapter-rail ${ui.chapterRailOpen?'visible':''}" id="chapter-rail" aria-label="本章属性">
      <header><h2>本章属性</h2>${ib('toggle-chapter-rail','关闭本章属性','close')}</header>
      <div class="chapter-property-tabs" aria-label="章节资料">${[['items','背包','box'],['world','世界','map'],['memory','记忆召回','search']].map(([id,label,glyph])=>
        btn('chapter-pane',label,glyph,'subtle '+(ui.chapterPane===id?'active':''),idattr(id)+' aria-pressed="'+(ui.chapterPane===id)+'"')).join('')}</div>
      <div class="chapter-rail-body">${ui.chapterPane==='memory'
        ? chapterMemoryRecallBody(book, chapter, ui)
        : chapterPropertyBody(elements,ui.chapterPane,ui.elementPending.has(chapterKey),ui.backpackInFlight.get(chapterKey),book.novelSource && !chapter.importElementsScanned)}</div>
    </aside>
  </div>`;
}
const itemStatus={发现:'已发现',获得:'已拾取',使用:'已使用',消耗:'已消耗',携带:'携带中',失去:'已失去'};
function chapterEntityStatus(entry,kind) {
  if (kind==='items') return itemStatus[entry.activity] || entry.status || (entry.holder?'持有中':'本章出现');
  return entry.status || (kind==='clues' && entry.state) || '本章出现';
}

export function chapterMemoryRecallBody(book, chapter, ui = {}) {
  const manualQuery = String(ui?.memoryQuery || '').trim();
  const recall = recallBookMemory(book, chapter, {
    userPrompt: ui?.prompt || '',
    manualQuery,
    topK: manualQuery ? 8 : 5,
    maxTotalChars: manualQuery ? 2600 : 1650,
    excludeRecentCount: 2
  });
  return `<div class="memory-recall-pane">
    <div class="memory-search-bar">
      ${icon('search', 14)}
      <input type="search" id="memory-recall-query" value="${e(ui?.memoryQuery || '')}" placeholder="搜全书前文细节、旧物、承诺或暗语…">
      ${manualQuery ? `<button type="button" class="memory-clear-btn" data-action="memory-clear-query" title="切回自动召回">×</button>` : ''}
    </div>
    <p class="memory-stats-tip">${manualQuery
      ? `全书检索「${e(manualQuery)}」：扫描 ${recall.stats.searchedChapters} 章（${recall.stats.totalChunks} 分块）· 命中 ${recall.stats.hitCount} 处 · ${recall.stats.elapsedMs}ms`
      : `自动跨章召回：已扫描前 ${recall.stats.searchedChapters} 章（${recall.stats.totalChunks} 分块），写作/拆纲时自动将下列细节注入上下文防吃书`}</p>
    ${recall.hits.length ? `<div class="memory-hit-list">${recall.hits.map((h) => `<article class="memory-hit-card">
      <div class="memory-hit-head">
        <strong>第${h.chapterNumber}章 · ${e(h.chapterTitle)}</strong>
        <button type="button" class="button subtle small" data-action="memory-jump" data-chapter="${e(h.chapterId)}" data-para="${h.startPara}">跳转</button>
      </div>
      ${h.matchedTerms?.length ? `<div class="memory-hit-kws">${h.matchedTerms.map((kw) => `<span>${e(kw)}</span>`).join('')}</div>` : ''}
      <p class="memory-hit-excerpt">${e(h.excerpt)}</p>
    </article>`).join('')}</div>`
      : `<div class="memory-empty"><p class="muted">${manualQuery ? '全书已写正文中暂未检索到相关细节。' : '前文已写章节不足 3 章或暂未命中跨章关联细节。写到中后期（第 10–500 章）时，这里会自动捞回前文伏笔与旧物细节！'}</p></div>`}
  </div>`;
}

export function chapterPropertyBody(elements,pane,busy,inFlight,recognize) {
  const entries={...elements};
  if (pane==='items' && inFlight) {
    entries.items=elements.items.map((entry)=>{
      const pickup=inFlight.get(elementKey(entry.name));
      return pickup ? pickup.previous : entry;
    }).filter(Boolean);
  }
  const groups=pane==='items' ? elementKinds.filter(([kind])=>kind==='items') :
    elementKinds.filter(([kind])=>['factions','scenes','clues'].includes(kind));
  const result=groups.filter(([kind])=>entries[kind].length);
  return `<div class="entity-legend" aria-label="正文标色">${elementKinds.map(([kind,label])=>`<span class="entity-${kind}"><i></i>${label}</span>`).join('')}</div>
    ${busy?'<p class="chapter-picking" role="status">正在识别本章内容…</p>':recognize ? btn('recognize-imported-chapter','识别本章','spark','subtle chapter-recognize') : ''}
    ${result.map(([kind,label,glyph])=>`<section class="chapter-entity-group"><h3>${pane==='items'?'本章物品':label}<small>${entries[kind].length} 项</small></h3>
      ${entries[kind].map((entry)=>{
        const status=e(chapterEntityStatus(entry,kind));
        return `<article class="chapter-entity entity-${kind}" data-entity="${e(elementKey(entry.name))}"><span class="chapter-entity-icon">${icon(glyph,17)}</span>
          <div><strong>${e(entry.name)}</strong><small class="chapter-entity-status" title="${status}">${status}</small></div>${entry.quantity?`<span class="entity-quantity">×${fmt(entry.quantity)}</span>`:''}</article>`;
      }).join('')}</section>`).join('') ||
      empty(pane==='items' ? (inFlight?.size?'物品正在入包…':'本章暂未识别到物品。') : '本章暂未识别到势力、场景或伏笔。',pane==='items'?'box':'map')}`;
}
export function assistant(book, ui, chapter, globalSettings = null) {
  const draft = ui.drafts.get(book.id + ':' + chapter.id);
  const busy = ui.pending.has(book.id + ':' + chapter.id);
  const batch = ui.volumeBatch?.active && ui.volumeBatch.bookId === book.id ? ui.volumeBatch : null;
  const volChapters = book.chapters.filter((entry) => entry.volume === chapter.volume);
  const unwrittenInVol = volChapters.filter((entry) => !chapterHasProse(entry)).length;
  const collapsed=ui.assistantCollapsed;
  const toggleLabel=collapsed?'展开 AI 创作助手':'折叠 AI 创作助手';
  const activeRuleCount=activeWritingRules(book,globalSettings).length;
  const styleInfo=activeWritingStyle(book,globalSettings);
  const styleBtnLabel=styleInfo.name ? `文笔：${styleInfo.name}` : (styleInfo.customNote || styleInfo.sample ? '文笔：自定义' : '文笔参考');
  const batchPct = batch && batch.queue.length ? Math.round((batch.completedIds.length / batch.queue.length) * 100) : 0;
  const batchCurrentCh = batch ? book.chapters.find((c) => c.id === batch.currentChapterId) : null;
  return `<div class="rail-heading" data-action="toggle-assistant" title="${e(toggleLabel)}"><span class="rail-icon mint">${icon('spark',16)}</span><h2>AI 创作助手</h2>
      <div class="ai-actions" ${collapsed?'hidden':''}>
        ${[['续写','spark'],['润色','edit'],['情节构思','bulb']].map(([label,glyph]) => btn('assist',label,glyph,'ai-quick',idattr(label)+(busy || batch?' disabled':''))).join('')}
        ${batch
          ? btn('volume-batch-stop',`连写中 ${batch.completedIds.length}/${batch.queue.length}`,'spark','ai-quick is-batch-active','title="点击立即停止连写"')
          : (unwrittenInVol ? btn('volume-batch-open','连写本卷','spark','ai-quick',idattr(chapter.volume)+(busy?' disabled':'')+` title="按序连写本卷未写的 ${unwrittenInVol} 章，逐章自动保存"`) : '')}
      </div>
      ${collapsed && (busy || draft || batch) ? `<small class="assistant-folded-status">${batch?`连写中 ${batch.completedIds.length}/${batch.queue.length}`:busy?'生成中':draft.insert?'有草稿待采纳':'有生成结果'}</small>` : ''}
      ${ib('toggle-assistant',toggleLabel,'down',`aria-expanded="${!collapsed}" aria-controls="assistant-content"`)}</div>
    <div class="assistant-content" id="assistant-content" ${collapsed?'hidden':''}>
    ${batch ? `<div class="batch-live-banner" role="status">
      <div class="batch-live-head">
        <div class="batch-live-title"><span class="build-spinner" aria-hidden="true"></span><strong>正在连写 ${e(batch.volumeLabel)}</strong><span class="badge mint">${batch.completedIds.length} / ${batch.queue.length} 章已保存</span></div>
        <div class="batch-live-actions">
          ${btn('volume-batch-pause-after', batch.pauseAfterCurrent ? '已预约：写完本章暂停' : '写完本章后暂停', 'clock', batch.pauseAfterCurrent ? 'primary small' : 'subtle small')}
          ${btn('volume-batch-stop', '立即停止', 'close', 'danger small')}
        </div>
      </div>
      <p class="batch-live-sub">${batchCurrentCh ? (batch.syncingChapterId===batchCurrentCh.id ? `正在反哺同步第 ${idx(book, batchCurrentCh.id)} 章四栏（时间线 / 伏笔 / 支线 / 情节脉络）…` : `当前正在撰写：第 ${idx(book, batchCurrentCh.id)} 章 · ${e(cleanChapterTitle(batchCurrentCh.title))}${batch.attempt > 1 ? '（自动重试中）' : ''}`) : '正在准备下一章…'}</p>
      <div class="batch-live-progress"><i style="width:${batchPct}%"></i></div>
    </div>` : ''}
    ${draft || busy ? `<div class="assistant-body">
      ${busy && !draft?.text ? `<div class="assistant-response waiting"><div class="response-title">${icon('spark',14)} ${e(draft?.busyLabel || '正在构思')}</div><div class="skeleton"></div><div class="skeleton"></div></div>`
        : `<div class="assistant-response${busy?' streaming':''}">
          <div class="response-title">${icon('spark',14)}<strong>${e(draft.label)}</strong>${draft.text ? `<small>${fmt(words(html(draft.text)))} 字</small>` : ''}${draft.demo ? '<small>示例</small>' : ''}${busy ? `<small>${e(draft.busyLabel || '生成中')}</small>` : ''}</div>
          ${draft.explanation ? `<p class="fix-explanation">${e(draft.explanation)}</p>` : ''}
          ${draft.mode==='fix' && draft.originalExcerpt ? `<details class="fix-original-details"><summary>查看已定位的原文写错段落（替换时只覆盖此段）</summary><blockquote>${e(draft.originalExcerpt)}</blockquote></details>` : ''}
          ${draft.mode==='fix' && !draft.matched && !busy ? `<p class="fix-unmatched-note">未自动匹配到原文精确位置，建议复制下方修正段手动替换，或直接选中原文写错句右键「AI 改写」。</p>` : ''}
          <div class="draft-text">${html(draft.text)}</div>
          <div class="draft-actions">${!busy && draft.mode==='fix' && draft.matched ? btn('apply-fix','替换写错段落','check','primary small') : !busy && draft.mode==='replace-chapter' ? btn('apply-replace-chapter','替换整章正文','check','primary small') : draft.insert && !busy ? btn('insert','插入正文','plus','small subtle') : ''}${ib('copy','复制结果','copy')}</div>
        </div>`}</div>` : ''}
    <form class="composer" id="assistant-form">
      <textarea name="prompt" aria-label="写作指令" rows="3" maxlength="3000" placeholder="输入写作指令或纠偏要求，或留空直接点击发送（自动按本章大纲与上章结尾生成正文）…">${e(ui.prompt)}</textarea>
      <div><span class="composer-meta">${icon('file',13)} 引用第${idx(book,chapter.id)}章
        ${btn('writing-rules',`写作规则 ${activeRuleCount} 条`,'shield','subtle small','title="打开项目设置 → 写作规则中心"')}
        ${btn('writing-style',styleBtnLabel,'edit','subtle small','title="打开项目设置 → 写作文笔参考，指定正文仿写笔法"')}
        ${btn('open-rhythm-curve',`节奏 ${rhythmSummaryText(chapter)}`,'pulse','subtle small','title="打开本章 5 级情节热力曲线，拖动调节高低起伏以指挥 AI 行文节奏"')}
        ${btn('open-memory-recall','前文记忆','search','subtle small','title="查看本次续写自动从全书前文召回的细节，或手动检索前 500 章防吃书"')}</span>${busy && !batch ? btn('stop-assistant','停止生成','close','danger small','title="立即中止当前 AI 生成"') : `<button type="submit" class="send" title="发送写作指令" aria-label="发送写作指令" ${busy?'disabled':''}>${icon('send',16)}</button>`}</div>
    </form>
    ${ui.constraintSuggestion && ui.constraintSuggestion.bookId===book.id ? `<div class="constraint-suggest-banner" role="status">
      <span>${icon('shield',14)}检测到故事/人设限制：「${e(ui.constraintSuggestion.text.length>48?ui.constraintSuggestion.text.slice(0,48)+'…':ui.constraintSuggestion.text)}」</span>
      <div class="actions">
        ${btn('accept-constraint-suggestion','记为本书长期限制','plus','primary small')}
        ${btn('dismiss-constraint-suggestion','忽略','','subtle small')}
      </div>
    </div>` : ''}</div>`;
}
export function stats(book, state, full = false) {
  const daily = Array.from({length:7},(_,i) => [dayKey(i - 6), book.journal[dayKey(i - 6)] || 0]);
  const current = daily.at(-1)[1];
  let streak = 0;
  for (let offset = current ? 0 : -1; book.journal[dayKey(offset)] > 0; offset--) streak++;
  const max = Math.max(1, ...daily.map(([, count]) => count), state.global.dailyGoal);
  const total = full ? book.chapters.reduce((sum, chapter) => sum + words(chapter.html),0) : 0;
  return `<div class="rail-heading"><span class="rail-icon amber">${icon('bars',17)}</span><h2>写作统计</h2>${full ? '' : ib('view','查看写作统计','arrow',idattr('stats'))}</div>
    <div class="stats-numbers"><div><span>今日新增</span><strong>${fmt(current)} <small>字</small></strong></div><div><span>${icon('flame',14)} 连续写作</span><strong>${streak} <small>天</small></strong></div>${full ? `<div><span>作品正文</span><strong>${fmt(total)} <small>字</small></strong></div>` : ''}</div>
    <div class="bars" aria-label="近七日新增字数">${daily.map(([day,count],i) => `<div title="${e(day)} · ${fmt(count)} 字"><div class="bar-track"><i class="${i===6?'today':''}" style="height:${Math.max(2,100 * count / max)}%"></i></div><small>${i===6?'今':day.slice(8)}</small></div>`).join('')}</div>
    <div class="daily-label"><span>日更目标</span><span>${Math.floor(current / state.global.dailyGoal * 100)}% · ${fmt(state.global.dailyGoal)} 字</span></div>
    <div class="daily-track"><i style="width:${Math.min(100,current / state.global.dailyGoal * 100)}%"></i></div>`;
}
export function headingRow(title, copy, actions = '') {
  return `<div class="module-heading"><div><h2>${e(title)}</h2>${copy ? `<p>${e(copy)}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
}
const edit = (kind, id, label='编辑') => ib('edit-entry',label,'edit','data-kind="' + kind + '" ' + idattr(id));
export const add = (kind, label) => btn('edit-entry',label,'plus','primary','data-kind="' + kind + '"');
function writePanel(book, state, ui) {
  switch (ui.view) {
    case 'ideas':
      return headingRow('灵感', book.ideas.length + ' 张卡片', add('ideas','记录灵感')) + `<div class="ideas-grid">
        <div class="cards">${book.ideas.map((idea) => `<article class="record-card" draggable="true" data-drag="idea" ${idattr(idea.id)}>
          <div class="record-top">${badge(idea.tag || '灵感','amber')}${edit('ideas',idea.id)}</div><h3>${e(idea.title)}</h3><p>${e(idea.text)}</p>
          <div class="record-meta">${icon('link',15)}${idea.chapter ? btn('chapter',chapterLabel(book,idea.chapter),'','link-button',idattr(idea.chapter)) : '待关联章节'}</div></article>`).join('') || empty('记录第一张灵感卡。','bulb')}</div>
        <aside class="panel idea-targets"><h3>关联到章节</h3>${book.chapters.map((ch) => `<div data-drop-chapter="${e(ch.id)}">${icon('file',15)}<span>${e(chapterLabel(book,ch.id))}</span><small>${book.ideas.filter((idea) => idea.chapter === ch.id).length || ''}</small></div>`).join('')}</aside>
      </div>`;
    case 'stats':
      return `<section class="panel stats-panel stats-full">${stats(book,state,true)}</section>`;
  }
}
function loreEntries(book,title,section) {
  const rows=section ? book.lore.filter((item)=>loreSettingSection(item)===section.id) : book.lore;
  const syncBtn=section?.id==='subplots'?btn('section-sync-outline','从最新大纲同步','spark','subtle',idattr('subplots')+' title="从最新总纲、卷纲与人物关系自动提炼核心支线"'):'';
  const create=section ? btn('edit-entry',section.kind==='lore'?section.create:'新建说明','plus',
    section.kind==='lore'?'primary':'subtle','data-kind="lore" data-section="'+section.id+'"') : add('lore','新建设定');
  const emptyMsg=section?.id==='subplots'
    ? '暂无支线故事。支线可关联到时间线事件与情节结构，点击右上角「从最新大纲同步」可由 AI 自动提炼全书副线。'
    : `暂无${title}，可新建条目。`;
  return headingRow(title,'',syncBtn+create) + (section ? recordCards('lore',section.icon,rows.map((item)=>({
    id:item.id,title:item.name,label:item.category,note:item.note
  })),emptyMsg) : `<div class="cards bible-cards">${rows.map((item) =>
    `<article class="record-card"><div class="record-top">${badge(item.category,'blue')}${edit('lore',item.id)}</div>
      <h3>${e(item.name)}</h3><p>${e(item.note)}</p></article>`).join('') || empty('添加世界规则、地名或其他设定。','book')}</div>`);
}
function recordCards(kind,glyph,rows,emptyText,settings=true) {
  if (!rows.length) return empty(emptyText,glyph);
  return `<div class="cards${settings?' settings-cards':''}">${rows.map((row)=>{
    const tone=e(row.tone || 'mint');
    return `<article class="record-card">
      <div class="record-top">${row.portrait || `<span class="rail-icon ${tone}">${icon(glyph,20)}</span>`}
        <div class="actions">${row.actions || ''}${edit(kind,row.id,settings?'编辑 '+row.title:'编辑')}</div></div>
      <h3>${e(row.title)}${row.label ? ' '+badge(row.label,tone) : ''}</h3>
      ${row.note ? `<p>${e(row.note)}</p>` : ''}
      ${(row.details || []).map(([symbol,content])=>`<div class="record-meta">${icon(symbol,15)}${content}</div>`).join('')}
    </article>`;
  }).join('')}</div>`;
}
function outlineSettings(book,section,ui) {
  const notes=book.lore.filter((entry)=>loreSettingSection(entry)===section.id && !entry.guideScope);
  const chaptersByVolume=new Map(book.volumes.map((volume)=>[volume.id,[]]));
  const unfiled=[];
  book.chapters.forEach((chapter,index)=>{
    const chapters=chaptersByVolume.get(chapter.volume) || unfiled;
    chapters.push({chapter,number:index+1});
  });
  const groups=book.volumes.map((volume,index)=>({
    volume, ordinal:index+1, label:volumeLabel(volume,index+1),
    chapters:chaptersByVolume.get(volume.id)
  }));
  if (unfiled.length) groups.push({volume:null,ordinal:0,label:'未分卷',chapters:unfiled});
  const collapsedSet=ui?.outlineChaptersCollapsed || new Set();
  const allGroupIds=groups.map((g)=>g.volume?.id || '__unfiled__');
  const allCollapsed=allGroupIds.length>0 && allGroupIds.every((id)=>collapsedSet.has(id));

  const editing=ui?.outlineEditing;
  const expandedSet=ui?.outlineExpanded || new Set();
  const syncState=ui?.outlineSync?.get(book.id) || {};
  const syncPending=Boolean(syncState.pending);
  const dirtyBanner=ui?.outlineSyncDirty && !syncPending && !syncState.proposal
    ? `<div class="outline-sync-banner" role="status">
        <span>${icon('branch',15)}大纲已更新，可一键将变动同步到「支线故事 / 伏笔管理 / 时间线 / 情节结构」。</span>
        <div class="actions">
          ${btn('outline-sync-narrative','一键同步剧情四栏','spark','primary small')}
          ${btn('outline-sync-dismiss-banner','暂不同步','','subtle small')}
        </div>
      </div>` : '';

  const masterLiveStream = ui?.outlineStreamTargets?.get('master:' + book.id) || null;
  return headingRow('全书大纲','',`<div class="actions">${btn('gold-master-outline', masterLiveStream ? '金标重写总纲中…' : '金标重写总纲', 'spark', 'primary small', (masterLiveStream ? 'disabled ' : '') + 'title="采用独立纯文本流式引擎 + 质量门禁自动复检，按《全局逻辑控制台 + 6–10卷路线表 + 角色门禁 + 伏笔账本》重写 3,400–5,200 字可展开金标总纲，并自动补齐缺失分卷"')}${btn('outline-sync-narrative',syncPending?'正在同步四栏…':'同步剧情四栏','branch','subtle',(syncPending?'disabled ':'')+'title="按最新全书总纲、卷纲与章节，一键同步支线故事、伏笔管理、时间线与情节结构"')}${btn('edit-entry','新建总纲','plus','subtle','data-kind="lore" data-section="outline"')}</div>`) +
    dirtyBanner +
    (masterLiveStream ? `<div class="guide-live-stream" style="margin-bottom:10px"><div class="guide-live-head"><span><span class="live-dot" aria-hidden="true"></span><strong>${e(masterLiveStream.label || '正在锻造 3,400–5,200 字执行级金标《全书总纲》…')}</strong></span><span class="badge mint">${Math.max(5, Math.min(99, Math.round(masterLiveStream.pct || 12)))}%</span></div><div class="guide-progress-box"><div class="guide-progress-track"><div class="guide-progress-fill" style="width:${Math.max(5, Math.min(99, Math.round(masterLiveStream.pct || 12)))}%"></div></div><div class="guide-progress-sub">${e(masterLiveStream.sub || '纯文本流式生成 + 自动质量门禁复检中…')}</div></div></div>` : '') +
    `<div class="panel book-outline">${notes.map((note)=>{
      const isEditing=editing?.kind==='lore' && editing.id===note.id;
      const expKey='lore:'+note.id;
      const isExpanded=expandedSet.has(expKey);
      const summary=summarizeOutlineCard(note.note || '', 'book');
      if (isEditing) {
        return `<article class="inline-editing"><form id="outline-inline-form" class="inline-outline-form" data-kind="lore" ${idattr(note.id)}>
          <div class="inline-outline-head">
            <input type="text" name="name" value="${e(note.name)}" required placeholder="大纲标题" aria-label="大纲标题">
            <div class="actions">
              ${btn('outline-insert-template','插入总纲模板','file','subtle small',idattr('book'))}
              ${btn('delete-entry','删除','','danger small','data-kind="lore" '+idattr(note.id))}
              ${btn('outline-inline-cancel','取消','','subtle small')}
              <button class="button primary small" type="submit">${icon('check',14)}保存</button>
            </div>
          </div>
          <textarea name="note" rows="12" placeholder="按「全局逻辑控制台 / 核心机制与天花板 / 闭集标签 / 分卷区间锁 / 角色门禁 / 伏笔禁区 / 防跑偏红线」编写全书总纲…" aria-label="全书大纲内容">${e(note.note || '')}</textarea>
          <p class="form-error" role="alert"></p>
        </form></article>`;
      }
      return `<article class="outline-preview-card${isExpanded?' is-expanded':''}">
        <div class="book-outline-heading">
          <div class="outline-title-group">
            <h3>${e(note.name)}</h3>
            ${summary.chips.map((c)=>badge(c.label,c.tone)).join('')}
            ${summary.totalChars?`<small class="muted">${fmt(summary.totalChars)} 字</small>`:''}
          </div>
          <div class="actions">
            ${summary.isLong?btn('outline-toggle-expand',isExpanded?'收起全文':'展开全文',isExpanded?'up':'down','subtle small',idattr(expKey)):''}
            ${ib('outline-inline-edit','编辑 '+note.name,'edit','data-kind="lore" '+idattr(note.id))}
          </div>
        </div>
        ${note.note?.trim()
          ? (isExpanded
              ? `<div class="outline-expanded-body">${formatStructuredOutlineHTML(note.note, e)}</div>`
              : `<p class="outline-text outline-clamp" data-action="outline-toggle-expand" ${idattr(expKey)} title="${summary.isLong?'点击展开阅读完整总纲':''}">${e(summary.preview)}</p>`)
          : ''}
      </article>`;
    }).join('') || '<p class="outline-empty">暂未编写全书大纲。</p>'}</div>` +
    headingRow('分卷与章节大纲','',`<div class="actions">${allGroupIds.length?btn('outline-toggle-all-chapters',allCollapsed?'展开全部章节':'折叠全部章节',allCollapsed?'down':'up','subtle'):''}${btn('edit-entry','新建分卷','folder','subtle','data-kind="volumes"')}${add('chapters',section.create)}</div>`) +
    `<div class="outline-volumes">${groups.map(({volume,ordinal,label,chapters})=>{
      const keyId=volume?.id || '__unfiled__';
      const volumeCollapsed=collapsedSet.has(keyId);
      const expandCount=volume?(ui?.outlineVolumeCounts?.get(volume.id) || ui?.outlineExpandCount || 8):8;
      const isVolEditing=Boolean(volume && editing?.kind==='volumes' && editing.id===volume.id);
      const volExpKey=volume?'vol:'+volume.id:'';
      const volLiveStream=volExpKey?ui?.outlineStreamTargets?.get(volExpKey):null;
      const volExpanded=Boolean((volExpKey && expandedSet.has(volExpKey)) || volLiveStream);
      const volSummary=summarizeOutlineCard(volume?.outline || '', 'volume');
      const outlineSession=ui?.worldGuide?.get(worldGuideKey(book,'outline'));
      const isPendingTarget=Boolean(volume && outlineSession?.pendingExpand?.volumeId===volume.id);
      return `<section class="panel outline-volume${volumeCollapsed?' collapsed':''}${isPendingTarget?' expand-selected':''}">
        ${isVolEditing ? `<form id="outline-inline-form" class="inline-outline-form inline-volume-form" data-kind="volumes" ${idattr(volume.id)}>
          <div class="outline-volume-heading">
            <div class="inline-volume-title">${icon('folder',15)}<span>第${cn(ordinal)}卷 ·</span>
              <input type="text" name="title" value="${e(volume.title)}" required placeholder="分卷名称" aria-label="分卷名称">
            </div>
            <div class="outline-volume-actions">
              ${btn('outline-insert-template','插入卷纲模板','file','subtle small',idattr('volume'))}
              ${btn('outline-inline-cancel','取消','','subtle small')}
              <button class="button primary small" type="submit">${icon('check',14)}保存</button>
            </div>
          </div>
          <div class="outline-volume-summary">
            <div class="outline-volume-summary-head"><strong>本卷卷纲</strong><small class="inline-hint">Ctrl+Enter 快速保存，Esc 取消</small></div>
            <textarea name="outline" rows="12" placeholder="按「本卷逻辑控制台 / 能力天花板 / 角色门禁 / Phase 刚性切片 / 伏笔红线 / 防跑偏自检」填写本卷卷纲…" aria-label="本卷卷纲">${e(volume.outline || '')}</textarea>
            <p class="form-error" role="alert"></p>
          </div>
        </form>` : `<div class="outline-volume-heading clickable" data-action="outline-toggle-chapters" ${idattr(keyId)} role="button" tabindex="0" aria-expanded="${!volumeCollapsed}" title="${volumeCollapsed?'点击展开本卷章节':'点击折叠本卷章节'}">
          <h3><span class="volume-chevron">${icon(volumeCollapsed?'chevron':'down',13)}</span>${icon('folder',15)}${e(label)}</h3>
          <div class="outline-volume-actions">
            <small>${chapters.length ? `第${chapters[0].number}${chapters.length > 1 ? '–' + chapters.at(-1).number : ''}章 · ` : ''}${chapters.length} 章</small>
            ${volume?`<span class="volume-expand-control${isPendingTarget?' active':''}">
              <input type="number" class="volume-chapter-count" min="1" max="60" step="1" data-volume-count="${e(volume.id)}" value="${expandCount}" aria-label="拆解章节数量" title="设置本次拆解的章节数量（1–60 章）">
              <span class="volume-count-unit">章</span>
              ${btn('expand-volume-chapters',isPendingTarget?'已选定拆章':'按卷纲拆章','spark',isPendingTarget?'primary small':'subtle small',idattr(volume.id)+' title="选定本卷与章数到下方总编剧，补充要求后再点生成大纲"')}
            </span>`:''}
            ${volume?ib('outline-inline-edit','编辑分卷与卷纲','edit','data-kind="volumes" '+idattr(volume.id)):''}
            ${volume?ib('delete-volume','删除分卷','close',idattr(volume.id)):''}
          </div>
        </div>
        ${volume?(volLiveStream
          ? `<div class="outline-volume-summary is-expanded is-live-streaming">
              <div class="outline-volume-summary-head">
                <div class="outline-title-group"><strong>本卷卷纲</strong><span class="live-stream-pill"><span class="live-dot" aria-hidden="true"></span><span data-stream-status="${e(volExpKey)}">${e(volLiveStream.label || '正在生成卷纲…')}</span></span></div>
                <small class="muted" data-stream-pct="${e(volExpKey)}">${Math.round(volLiveStream.pct || 8)}%</small>
              </div>
              <div class="guide-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(volLiveStream.pct || 8)}">
                <div class="guide-progress-fill" data-stream-bar="${e(volExpKey)}" style="width:${Math.max(4, Math.min(99, Math.round(volLiveStream.pct || 8)))}%"></div>
              </div>
            </div>`
          : volume.outline?.trim()
          ? `<div class="outline-volume-summary${volumeCollapsed?' chapters-hidden':''}${volExpanded?' is-expanded':''}">
              <div class="outline-volume-summary-head">
                <div class="outline-title-group"><strong>本卷卷纲</strong>${volSummary.chips.map((c)=>badge(c.label,c.tone)).join('')}<small class="muted">${fmt(volSummary.totalChars)} 字</small></div>
                <div class="outline-volume-summary-btns">
                  ${btn('gold-rewrite-volume-outline','金标重写卷纲','spark','subtle small',idattr(volume.id)+' title="按第一卷金标体量（3600–5200字）纯中文直出并自动深度自检"')}
                  ${volSummary.isLong?btn('outline-toggle-expand',volExpanded?'收起卷纲':'展开全文',volExpanded?'up':'down','subtle small',idattr(volExpKey)):''}
                </div>
              </div>
              ${volExpanded
                ? `<div class="outline-expanded-body">${formatStructuredOutlineHTML(volume.outline, e)}</div>`
                : `<p class="outline-text outline-clamp" data-action="outline-toggle-expand" ${idattr(volExpKey)} title="${volSummary.isLong?'点击展开阅读完整卷纲':''}">${e(volSummary.preview)}</p>`}
            </div>`
          : `<div class="outline-volume-summary empty${volumeCollapsed?' chapters-hidden':''}"><span class="outline-empty">暂未编写本卷卷纲（可点右侧按金标直接生成，或点右上角手写）</span>${btn('gold-rewrite-volume-outline','AI 金标生成卷纲','spark','subtle small',idattr(volume.id))}</div>`):''}`}
        ${volumeCollapsed ? '' : (chapters.length ? `<ol class="outline-chapters">${chapters.map(({chapter,number},idxInVol)=>{
          const isChEditing=editing?.kind==='chapters' && editing.id===chapter.id;
          const displayTitle=cleanChapterTitle(chapter.title);
          const chExpKey='ch:'+chapter.id;
          const chLiveStream=ui?.outlineStreamTargets?.get(chExpKey);
          const chExpanded=Boolean(expandedSet.has(chExpKey) || chLiveStream);
          const chSummary=summarizeOutlineCard(chapter.outline || '', 'chapter');
          if (isChEditing) {
            return `<li class="outline-chapter editing" value="${number}">
              <form id="outline-inline-form" class="inline-outline-form inline-chapter-form" data-kind="chapters" ${idattr(chapter.id)}>
                <div class="inline-outline-head">
                  <span class="inline-ch-num">第${number}章</span>
                  <input type="text" name="title" value="${e(displayTitle)}" required placeholder="章节标题" aria-label="章节标题">
                  <select name="volume" aria-label="所属分卷">${book.volumes.map((v,vi)=>`<option value="${e(v.id)}"${v.id===chapter.volume?' selected':''}>${e(volumeLabel(v,vi+1))}</option>`).join('')}</select>
                  <div class="actions">
                    ${btn('outline-insert-template','插入章纲模板','file','subtle small',idattr('chapter'))}
                    ${btn('delete-entry','删除','','danger small','data-kind="chapters" '+idattr(chapter.id))}
                    ${btn('outline-inline-cancel','取消','','subtle small')}
                    <button class="button primary small" type="submit">${icon('check',14)}保存</button>
                  </div>
                </div>
                <textarea name="outline" rows="12" placeholder="按「逻辑控制台 / 进度自检 / 信息边界与红线 / [起][承][转][合]推演 / 黄金钩子与强制停笔线」填写本章细纲…" aria-label="本章细纲">${e(chapter.outline || '')}</textarea>
                <p class="form-error" role="alert"></p>
              </form>
            </li>`;
          }
          return `<li class="outline-chapter${chExpanded?' is-expanded':''}${chLiveStream?' is-live-streaming':''}" value="${number}"${chSummary.isLong && !chLiveStream ? ` data-action="outline-toggle-expand" ${idattr(chExpKey)} title="${chExpanded?'点击内容框外空白处收起':'点击展开阅读完整章纲'}"` : ''}>
            <h4><span class="outline-ch-no">第${number}章</span><strong class="outline-ch-title">${e(displayTitle)}</strong>${chLiveStream?`<span class="live-stream-pill"><span class="live-dot" aria-hidden="true"></span><span data-stream-status="${e(chExpKey)}">${e(chLiveStream.label || '正在生成…')}</span></span>`:''}</h4>
            <div class="outline-chapter-body">
              ${chLiveStream
                ? `<div class="outline-inline-progress">
                    <div class="guide-progress-meta"><span class="muted" data-stream-sub="${e(chExpKey)}">${e(chLiveStream.sub || '正在按金标流式撰写本章细纲…')}</span><strong class="guide-progress-pct" data-stream-pct="${e(chExpKey)}">${Math.round(chLiveStream.pct || 10)}%</strong></div>
                    <div class="guide-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(chLiveStream.pct || 10)}">
                      <div class="guide-progress-fill" data-stream-bar="${e(chExpKey)}" style="width:${Math.max(5, Math.min(99, Math.round(chLiveStream.pct || 10)))}%"></div>
                    </div>
                  </div>`
                : `${chSummary.chips.length?`<div class="outline-ch-meta">${chSummary.chips.map((c)=>badge(c.label,c.tone)).join('')}${chSummary.totalChars?`<small class="muted">${fmt(chSummary.totalChars)} 字</small>`:''}</div>`:''}
              ${chapter.outline?.trim()
                ? (chExpanded
                    ? `<div class="outline-expanded-body">${formatStructuredOutlineHTML(chapter.outline, e)}</div>`
                    : `<p class="outline-text outline-clamp">${e(chSummary.preview)}</p>`)
                : '<p class="outline-text outline-empty">待编写大纲</p>'}`}
            </div>
            <div class="outline-chapter-actions">${ib('chapter-outline-deepen',ui?.outlineDeepenPending?.has(book.id+':'+chapter.id)?'深化中…':'AI 深化为金标执行级章纲','spark',idattr(chapter.id)+(ui?.outlineDeepenPending?.has(book.id+':'+chapter.id)?' disabled':''))}
              ${ib('chapter-move','上移一章','up',idattr(chapter.id)+' data-dir="up"'+(idxInVol===0?' disabled':''))}
              ${ib('chapter-move','下移一章','down',idattr(chapter.id)+' data-dir="down"'+(idxInVol===chapters.length-1?' disabled':''))}
              ${ib('chapter-insert-after','在此章后插入新章','plus',idattr(chapter.id))}
              ${ib('outline-inline-edit','编辑 第'+number+'章 · '+displayTitle,'edit','data-kind="chapters" '+idattr(chapter.id))}</div>
          </li>`;
        }).join('')}</ol>` : `<p class="outline-empty">本卷暂无章节。${volume?.outline?.trim()?'点击右上角「按卷纲拆章」即可依据本卷卷纲生成多个章节。':''}</p>`)}
      </section>`;
    }).join('')}</div>`;
}
function configuredWorldSteps(book) {
  const configured=new Set();
  for (const entry of book.lore) {
    if (entry.note?.trim() && !['命名规则','基本信息','未分段原文'].includes(entry.name)) configured.add(loreSettingSection(entry));
  }
  for (const {id,kind} of worldSettingSections) {
    if (kind==='realms') {
      if (book.realms.length) configured.add(id);
    } else if (id==='outline') {
      if (book.chapters.some((chapter)=>chapter.outline?.trim()) || book.volumes.some((volume)=>volume.outline?.trim())) configured.add(id);
    } else if (kind!=='lore' && book[kind]?.length) configured.add(id);
  }
  return configured;
}
function worldSettings(book,ui) {
  const section=selectedWorldSetting(ui);
  const stage=worldSettingSections.indexOf(section);
  const configured=configuredWorldSteps(book);
  const previous=worldSettingSections[stage-1], next=worldSettingSections[stage+1];
  const pendingKind=section.id==='relations'?'pendingRelations':section.id==='plot'?'pendingPlotLinks':'';
  const pendingLinks=book[pendingKind] || [];
  const pendingRecords=(book[section.kind] || []).filter((entry)=>entry.pendingRefs);
  const canCollapse=!planningPending(book);
  const collapsed=canCollapse && Boolean(ui.worldRouteCollapsed);
  const missingCount=Math.max(0, worldSettingSections.length - configured.size);
  const wc=ui.worldComplete || {};
  const wcRunning=Boolean(wc.pending && wc.bookId === book.id);
  return `<div class="world-guide">
    <nav class="world-guide-route${collapsed?' collapsed':''}" aria-label="小说框架引导">
      <header><div class="guide-route-title"${canCollapse?' data-action="world-route-toggle" role="button" tabindex="0" style="cursor:pointer" title="'+(collapsed?'点击展开进度条':'点击收起进度条')+'"':''}><h2>完善小说框架</h2><span>${configured.size} / ${worldSettingSections.length} 步已设定</span></div>
        <div class="actions">
          ${wcRunning
            ? btn('world-complete-stop', '停止补全', 'close', 'danger small')
            : btn('world-complete-missing', missingCount > 0 ? `一键补全缺失世界设定（待补 ${missingCount} 栏）` : '深度补强世界与金标总纲', 'spark', missingCount > 0 ? 'primary small' : 'subtle small', 'title="基于当前大纲与角色，分三步自动补齐所有缺失的世界设定、双地图、人物关系网、支线伏笔，并自动升级过短的总纲与卷纲"')}
          ${planningPending(book)?btn('world-guide-skip','直接进入创作台','edit','subtle small'):''}
        </div></header>
      ${wcRunning ? `<div class="guide-live-stream world-complete-live" style="margin:8px 0 4px">
        <div class="guide-live-head">
          <span><span class="live-dot" aria-hidden="true"></span><strong>${e(wc.label || '正在分步补全全书 16 栏世界设定…')}</strong></span>
          <span class="badge mint">${Math.max(5, Math.min(99, Math.round(wc.pct || 10)))}%</span>
        </div>
        <div class="guide-progress-box">
          <div class="guide-progress-track"><div class="guide-progress-fill" style="width:${Math.max(5, Math.min(99, Math.round(wc.pct || 10)))}%"></div></div>
          <div class="guide-progress-sub">${e(wc.sub || '每完成一步将自动落盘保存，可随时停止并保留已完成栏目…')}</div>
        </div>
      </div>` : ''}
      ${collapsed?'':`<div class="world-guide-track" data-book="${e(book.id)}"><ol>${worldSettingSections.map((step,index)=>{
        const ready=configured.has(step.id);
        const skipped=!ready && book.planning?.completed?.includes(step.id);
        const connected=index>0 && configured.has(worldSettingSections[index-1].id);
        const stepAgent=agentForSection(step.id);
        const prevAgent=index>0?agentForSection(worldSettingSections[index-1].id):null;
        const groupBreak=prevAgent && prevAgent.id!==stepAgent.id;
        return `<li class="${[connected?'guide-link-solid':'',groupBreak?'guide-group-break':''].filter(Boolean).join(' ')}">${btn('world-setting',step.label,'',
          'guide-step tone-'+stepAgent.tone+(ready?' configured':skipped?' skipped':''),idattr(step.id)+(step===section?' aria-current="step"':'')+
          ' aria-controls="world-setting-content" title="'+e(stepAgent.name+' · '+step.label+'（'+(ready?'已设定':skipped?'已跳过':'待设定')+'）')+'"')}</li>`;
      }).join('')}</ol></div>`}
    </nav>
    <section id="world-setting-content" class="settings-panel" aria-label="${e(section.label)}" tabindex="-1">
      ${settingContent(book,ui,section)}
      ${pendingLinks.length || pendingRecords.length?`<section class="guide-preview" aria-label="待关联">
        <h3>待关联</h3><div class="guide-preview-body">
        ${pendingRecords.map((entry)=>`<p>${e(entry.name || entry.title)} · ${e(Object.values(entry.pendingRefs).join('、'))}</p>`).join('')}
        ${pendingLinks.map((link)=>`<div class="actions"><span>${e(link.from)} → ${e(link.to)}${link.type?' · '+e(link.type):''}</span>
          ${ib('world-guide-remove-link','移除待关联','close',idattr(link.id)+' data-kind="'+pendingKind+'"')}</div>`).join('')}</div>
      </section>`:''}</section></div>`;
}
function homeHubView(state, ui) {
  const books = state.books || [];
  const active = books.find((b) => b.id === state.active) || books[0] || null;
  const activeCh = active ? (active.chapters.find((c) => c.id === active.activeChapter) || active.chapters.at(-1)) : null;
  const today = dayKey();
  const todayWords = books.reduce((sum, b) => sum + (Number(b.journal?.[today]) || 0), 0);
  const totalWordsAll = books.reduce((sum, b) => sum + b.chapters.reduce((s, ch) => s + words(ch.html), 0), 0);
  const m = ensureMarketState(state.global);
  const coverPalettes = ['ink-jade', 'ink-crimson', 'ink-indigo', 'ink-amber', 'ink-plum'];

  return `<div class="home-hub">
    <section class="panel home-hero">
      <div class="home-hero-copy">
        <span class="home-eyebrow">${icon('spark', 14)} 山海诡卷 · 我的书阁</span>
        <h1>执卷观山海，落笔成万象</h1>
        <p class="muted">共藏 <strong>${books.length}</strong> 部作品 · 累计 <strong>${fmt(totalWordsAll)}</strong> 字 · 今日新增 <strong>${fmt(todayWords)}</strong> 字 · 参考书库 <strong>${m.savedBooks.length}</strong> 本</p>
      </div>
      <div class="home-hero-actions">
        ${active ? btn('switch-book', `继续写《${active.title}》${activeCh ? ` · 第${idx(active, activeCh.id)}章` : ''}`, 'edit', 'primary', idattr(active.id)) : ''}
        ${btn('builder', '新建故事', 'plus', active ? 'subtle' : 'primary')}
        ${btn('upload-novel', '导入小说', 'download', 'subtle')}
        ${btn('home-market-tab', '多书融梗立项', 'layers', 'subtle', idattr('fusion'))}
      </div>
    </section>

    <section class="home-section">
      <div class="home-section-head">
        <div>
          <h2>${icon('book', 18)} 我的书阁</h2>
          <small class="muted">点击任意书籍大封面进入「创作台 / 人物地图 / 世界地图」，也可随时用 API Key 为作品定制竖版封面</small>
        </div>
      </div>
      <div class="home-shelf-grid">
        ${books.map((book, bIdx) => {
          const totalW = book.chapters.reduce((sum, ch) => sum + words(ch.html), 0);
          const writtenChs = book.chapters.filter((ch) => chapterHasProse(ch)).length;
          const pct = book.chapters.length ? Math.min(100, Math.round((writtenChs / book.chapters.length) * 100)) : 0;
          const genre = book.novelSource ? '导入小说' : (book.settings?.genre || (book.demo ? '示例作品' : '原创长篇'));
          const coverSrc = book.coverImage || '';
          const palette = coverPalettes[bIdx % coverPalettes.length];
          const isCurrent = active && book.id === active.id;
          return `<article class="panel home-book-card${isCurrent ? ' is-current' : ''}">
            <div class="home-book-cover ${coverSrc ? 'has-image' : palette}" data-action="switch-book" ${idattr(book.id)} role="button" tabindex="0" title="点击进入《${e(book.title)}》创作工作台">
              ${coverSrc
                ? `<img src="${e(coverSrc)}" alt="${e(book.title)}">`
                : `<div class="home-cover-art">
                    <span class="home-cover-genre">${e(genre.slice(0, 10))}</span>
                    <strong class="home-cover-title">${e(book.title)}</strong>
                    <span class="home-cover-seal">山海诡卷</span>
                  </div>`}
              <div class="home-cover-top-badges">
                ${isCurrent ? '<span class="home-cover-pill current">最近在写</span>' : '<span></span>'}
                <button type="button" class="home-cover-ai-btn" data-action="open-book-cover" ${idattr(book.id)} title="用 API Key 生成或上传书籍封面">${icon('spark', 12)} 封面</button>
              </div>
              ${coverSrc ? `<div class="home-cover-scrim"><span>${e(genre.slice(0, 12))}</span><strong>${e(book.title)}</strong></div>` : ''}
            </div>
            <div class="home-book-meta">
              <div class="home-book-title-row">
                <h3 data-action="switch-book" ${idattr(book.id)} title="点击进入创作">${e(book.title)}</h3>
                ${badge(genre.slice(0, 10), 'mint')}
              </div>
              <p class="home-book-stats">${book.volumes.length} 卷 · ${book.chapters.length} 章（已写 ${writtenChs} 章） · ${fmt(totalW)} 字</p>
              <div class="home-book-bar"><i style="width:${pct}%"></i></div>
              <div class="home-book-actions">
                ${btn('switch-book', '进入创作', 'edit', 'primary small', idattr(book.id))}
                ${book.novelSource ? btn('analyze-novel', '拆解', 'spark', 'subtle small', idattr(book.id)) : ''}
                ${ib('project', '作品设置', 'edit', idattr(book.id))}
                ${ib('delete-book', '删除故事', 'close', idattr(book.id))}
              </div>
            </div>
          </article>`;
        }).join('')}
        ${books.length ? '' : `<div class="panel market-empty-box"><p class="muted">书阁暂时为空，点击上方「新建故事」或「导入小说」开始创作。</p></div>`}
      </div>
    </section>
  </div>`;
}

function bookMarketView(book, state, ui) {
  const m = ensureMarketState(state.global);
  const mui = ui.market || {};
  const tab = ['ranks', 'library', 'fusion'].includes(mui.tab) ? mui.tab : 'ranks';
  const activeSource = marketSources.some((s) => s.id === mui.source) ? mui.source : 'fanqie_hot';
  const curSrcMeta = marketSources.find((s) => s.id === activeSource) || marketSources[0];
  const activeGroup = curSrcMeta.group || 'qidian';
  const groupSources = marketSources.filter((s) => s.group === activeGroup);
  const rankCache = mui.ranksCache?.[activeSource] || null;
  const rawItems = Array.isArray(rankCache?.items) ? rankCache.items : [];
  const risingOnly = Boolean(mui.risingOnly);
  const searchActive = Boolean(mui.searchActive);
  const searchPlatform = mui.searchPlatform || 'all';
  const searchItems = Array.isArray(mui.searchResults?.items) ? mui.searchResults.items : [];
  const displayedItems = searchActive
    ? searchItems
    : rawItems.filter((item) => (!risingOnly || item.isRisingStar));
  const risingTotal = rawItems.filter((item) => item.isRisingStar).length;
  const savedByKey = new Map(m.savedBooks.map((b) => [`${b.platform}:${b.platformId || b.title}`, b]));
  const selectedIds = new Set((m.selectedFusionIds || []).slice(0, MAX_FUSION_BOOKS));
  const selectedBooks = m.savedBooks.filter((b) => selectedIds.has(b.id)).slice(0, MAX_FUSION_BOOKS);
  const hotSearchTags = ['诡秘之主', '玄鉴仙族', '剑来', '民俗诡异', '古言权谋', '无限流'];

  const renderProgress = (label, sub, pct) => `<div class="guide-live-stream market-progress-card">
    <div class="guide-live-head">
      <span><span class="live-dot" aria-hidden="true"></span><strong>${e(label)}</strong></span>
      <span class="badge mint">${Math.max(4, Math.min(99, Math.round(pct || 10)))}%</span>
    </div>
    <div class="guide-progress-box">
      <div class="guide-progress-track"><div class="guide-progress-fill" style="width:${Math.max(4, Math.min(99, Math.round(pct || 10)))}%"></div></div>
      <div class="guide-progress-sub">${e(sub || '正在处理中，请稍候…')}</div>
    </div>
  </div>`;

  const renderBookCard = (item, idxPos, showPlatform = false) => {
    const key = `${item.platform}:${item.platformId || item.title}`;
    const saved = savedByKey.get(key);
    const inFusion = Boolean(saved && selectedIds.has(saved.id));
    const wordsStr = item.words ? `${(item.words / 10000).toFixed(1)} 万字` : '';
    const coverSrc = item.coverUrl || `/api/market/cover?platform=other&title=${encodeURIComponent(item.title.slice(0, 16))}&genre=${encodeURIComponent((item.genre || '').slice(0, 12))}`;
    const rankNum = item.rank || (idxPos + 1);
    const rankTier = !showPlatform && rankNum === 1 ? 'top1' : !showPlatform && rankNum === 2 ? 'top2' : !showPlatform && rankNum === 3 ? 'top3' : '';
    const metaParts = [item.author || '佚名', item.genre, wordsStr, item.status].filter(Boolean);
    return `<article class="market-card${item.isRisingStar ? ' is-rising' : ''}${inFusion ? ' is-selected' : ''}">
      <div class="market-card-cover-wrap">
        <img class="market-card-cover" loading="lazy" src="${e(coverSrc)}" alt="${e(item.title)}">
        ${showPlatform
          ? `<span class="market-plat-tag">${e(item.platform.replace(/文学城|中文网|小说网/, ''))}</span>`
          : `<span class="market-rank-ribbon ${rankTier}">${String(rankNum).padStart(2, '0')}</span>`}
      </div>
      <div class="market-card-body">
        <div class="market-card-title-row">
          <h4>${item.url ? `<a href="${e(item.url)}" target="_blank" rel="noopener noreferrer">${e(item.title)}</a>` : e(item.title)}</h4>
          ${item.isRisingStar ? '<span class="market-star-pill">新秀</span>' : ''}
        </div>
        <div class="market-card-meta-line">${e(metaParts.join(' · '))}</div>
        <p class="market-card-synopsis">${e(item.synopsis || '收录至参考库后可一键拉取公开免费前 10 章试读，拆解文风与开篇结构。')}</p>
        <div class="market-card-foot">
          <span class="market-card-score">${e(item.score || item.publishedAt || '')}</span>
          <div class="market-card-btns">
            ${saved
              ? btn('market-go-library-book', saved.chapters?.length ? `书库 · ${saved.chapters.length}章` : '已在书库', 'check', 'subtle small', idattr(saved.id))
              : btn('market-save-book', '收进书库', 'plus', 'subtle small', `data-rank-key="${e(key)}"`)}
            ${btn('market-toggle-fusion-rank', inFusion ? '✓ 已选融梗' : '选为融梗', 'layers', inFusion ? 'primary small' : 'subtle small', `data-rank-key="${e(key)}"`)}
          </div>
        </div>
      </div>
    </article>`;
  };

  let bodyMarkup = '';
  if (tab === 'ranks') {
    bodyMarkup = `
      <section class="market-search-stage">
        <form id="market-live-search-form" class="market-omni-search">
          <select id="market-search-platform" class="market-scope-select" aria-label="搜书平台">
            ${searchPlatformOptions.map((opt) => `<option value="${e(opt.id)}"${opt.id === searchPlatform ? ' selected' : ''}>${e(opt.label)}</option>`).join('')}
          </select>
          <div class="market-omni-input">
            ${icon('search', 16)}
            <input type="search" id="market-search-input" value="${e(mui.query || '')}" placeholder="输入全网任意书名、作者或题材，回车实时直搜起点 / 晋江 / 纵横…">
            ${mui.query ? `<button type="button" class="market-omni-clear" data-action="market-clear-search" title="清空搜索">×</button>` : ''}
          </div>
          <button type="submit" class="button primary market-omni-btn"${mui.searching ? ' disabled' : ''}>${mui.searching ? '全网检索中…' : '全网搜书'}</button>
        </form>
        <div class="market-hot-queries">
          <span class="muted">热门直搜：</span>
          ${hotSearchTags.map((kw) => `<button type="button" class="market-hot-chip" data-action="market-quick-search" data-query="${e(kw)}">${e(kw)}</button>`).join('')}
          <span class="market-hot-spacer"></span>
          ${btn('market-open-paste-rank', '导入番茄/外部书单', 'plus', 'subtle small')}
        </div>
      </section>

      ${searchActive ? `
        <div class="market-search-banner">
          <div class="market-search-banner-info">
            <strong>${icon('search', 15)} 全网实搜「${e(mui.searchResults?.query || mui.query || '')}」</strong>
            <span class="muted">共找到 ${searchItems.length} 部作品（支持一键收入参考库、自动抓前 10 章与多书深融）</span>
          </div>
          ${btn('market-clear-search', '← 返回平台榜单', 'back', 'subtle small')}
        </div>
        ${mui.searching ? renderProgress(`正在实时检索「${mui.query}」…`, '并行直连起点中文网、晋江文学城与纵横中文网公开书库…', 45) : ''}
        ${mui.searchError ? `<div class="panel market-empty-box"><p class="form-error">${e(mui.searchError)}</p>${btn('market-clear-search', '返回榜单', 'back', 'subtle small')}</div>` : ''}
        ${!mui.searching && !mui.searchError && !searchItems.length ? `<div class="panel market-empty-box"><p class="muted">未检索到与「${e(mui.query)}」直接匹配的作品，试试换更短的书名或作者名，或点「导入外部书单 / 粘贴试读」。</p></div>` : ''}
        ${searchItems.length ? `<div class="market-book-grid">${searchItems.map((item, i) => renderBookCard(item, i, true)).join('')}</div>` : ''}
      ` : `
        <section class="market-board-nav">
          <div class="market-platform-row" role="tablist" aria-label="网文平台">
            <div class="market-platform-tabs">
              ${marketPlatformGroups.map((grp) => `
                <button type="button" class="market-plat-tab${grp.id === activeGroup ? ' active' : ''}" data-action="market-platform-group" ${idattr(grp.id)}>
                  <span>${e(grp.label)}</span>
                  <small>${e(grp.badge)}</small>
                </button>
              `).join('')}
            </div>
            <div class="market-board-utils">
              ${btn('market-refresh', mui.loadingRanks ? '更新中…' : '刷新榜单', 'pulse', 'subtle small', mui.loadingRanks ? 'disabled' : '')}
              ${btn('market-analyze-trend', mui.trendPending ? '分析中…' : 'AI 赛道风向简报', 'spark', 'primary small', (mui.trendPending || !rawItems.length ? 'disabled ' : '') + 'title="用本地模型提炼当前榜单热词、新秀黑马共性与微创新建议"')}
            </div>
          </div>
          <div class="market-subboard-row">
            <div class="market-subboard-pills">
              ${groupSources.map((src) => `
                <button type="button" class="market-sub-pill${src.id === activeSource ? ' active' : ''}" data-action="market-source" ${idattr(src.id)}>${e(src.label)}</button>
              `).join('')}
            </div>
            <div class="market-subboard-right">
              <div class="market-seg-toggle">
                <button type="button" class="${!risingOnly ? 'active' : ''}" data-action="market-rising-toggle" ${idattr('all')}>全部 (${rawItems.length})</button>
                <button type="button" class="${risingOnly ? 'active' : ''}" data-action="market-rising-toggle" ${idattr('rising')}>新起之秀 (${risingTotal})</button>
              </div>
              <details class="market-ext-pop">
                <summary>番茄等外部榜</summary>
                <div class="market-ext-menu">
                  ${externalChartLinks.map((ext) => `<a href="${e(ext.url)}" target="_blank" rel="noopener noreferrer">${icon('link', 12)} ${e(ext.label)}</a>`).join('')}
                  <button type="button" data-action="market-open-paste-rank">${icon('plus', 12)} 粘贴外部榜单入库</button>
                </div>
              </details>
            </div>
          </div>
        </section>

        ${mui.trendPending ? renderProgress('正在分析当前赛道风向与新起之秀共性…', mui.trendSub || '本地模型正在阅读榜单作品并提炼规律…', mui.trendPct) : ''}
        ${!mui.trendPending && m.trendReport?.markdown ? `<section class="panel market-trend-panel">
          <div class="market-section-head">
            <div><h3>${icon('spark', 16)} ${e(m.trendReport.sourceLabel || '当前榜单')} · AI 赛道风向简报</h3><small class="muted">生成于 ${e(new Date(m.trendReport.generatedAt || Date.now()).toLocaleString('zh-CN'))}</small></div>
            <div class="actions">
              ${book ? btn('market-trend-to-idea', '存入本书灵感墙', 'bulb', 'subtle small') : ''}
              ${btn('market-clear-trend', '收起简报', 'close', 'subtle small')}
            </div>
          </div>
          <div class="outline-expanded-body market-trend-body">${formatStructuredOutlineHTML(m.trendReport.markdown, e)}</div>
        </section>` : ''}

        ${mui.rankError ? `<div class="panel market-empty-box"><p class="form-error">${e(mui.rankError)}</p>${btn('market-refresh', '重新拉取榜单', 'pulse', 'primary small')}</div>` : ''}
        ${mui.loadingRanks && !rawItems.length ? renderProgress(`正在拉取「${curSrcMeta.fullLabel || curSrcMeta.label}」…`, '直连平台公开榜单并加载真实书籍封面…', 40) : ''}
        ${!mui.loadingRanks && !rawItems.length && !mui.rankError ? `<div class="panel market-empty-box"><p class="muted">点击刷新拉取「${e(curSrcMeta.fullLabel || curSrcMeta.label)}」实时公开榜单</p>${btn('market-refresh', '拉取实时榜单', 'flame', 'primary')}</div>` : ''}

        ${displayedItems.length ? `<div class="market-book-grid">${displayedItems.map((item, i) => renderBookCard(item, i, false)).join('')}</div>` : (rawItems.length ? `<div class="panel market-empty-box"><p class="muted">当前榜单暂无符合「新起之秀」条件的作品，可切换「全部」或查看「起点 · 新作者新秀榜」。</p></div>` : '')}
      `}
    `;
  } else if (tab === 'library') {
    bodyMarkup = `
      <div class="market-stage-bar">
        <div>
          <h3>参考书库 · 前 10 章深拆与仿写</h3>
          <p class="muted">支持一键直连抓取 <strong>起点 / 晋江 / 纵横 / 17K</strong> 公开免费试读前 10 章，或上传本地 TXT/MD 切分前 10 章，提炼文风 DNA 与深层剧情基因。</p>
        </div>
        <div class="actions">
          ${btn('market-upload-txt', '导入 TXT (切前10章)', 'download', 'subtle small')}
          ${btn('market-open-add-sample', '粘贴新建参考书', 'plus', 'primary small')}
        </div>
      </div>
      ${mui.dnaPendingId ? renderProgress('正在深度拆解前 10 章文风 DNA 与剧情结构基因…', mui.dnaSub || '本地模型正在精读样章，提炼人设张力、世界观规则、剧情骨架与文笔 DNA…', mui.dnaPct) : ''}
      ${!m.savedBooks.length ? `<div class="panel market-empty-box">
        <p class="muted">参考书库还是空的。去「山海书市」搜索或浏览起点、晋江、纵横、17K 热榜收藏标杆作品，或直接导入本地 TXT 前 10 章！</p>
        <div class="actions">
          ${btn('market-tab', '去山海书市找书', 'flame', 'primary', idattr('ranks'))}
          ${btn('market-upload-txt', '上传本地 TXT/MD', 'download', 'subtle')}
          ${btn('market-open-add-sample', '粘贴试读前 10 章', 'plus', 'subtle')}
        </div>
      </div>` : `<div class="market-lib-list">${m.savedBooks.map((ref) => {
        const inFusion = selectedIds.has(ref.id);
        const fetching = mui.fetchingId === ref.id;
        const dissecting = mui.dnaPendingId === ref.id;
        const canFreeFetch = supportsAutoFreeFetch(ref.url);
        const chCount = ref.chapters?.length || 0;
        const dna = ref.styleDna;
        const refCover = ref.coverUrl || `/api/market/cover?platform=other&title=${encodeURIComponent(ref.title.slice(0, 16))}&genre=${encodeURIComponent((ref.genre || '').slice(0, 12))}`;
        return `<article class="panel market-ref-card${inFusion ? ' is-selected' : ''}">
          <div class="market-ref-top">
            <img class="market-ref-cover" loading="lazy" src="${e(refCover)}" alt="${e(ref.title)}">
            <div class="market-ref-main">
              <div class="market-ref-head">
                <div class="market-ref-title">
                  <h4>${e(ref.title)}</h4>
                  ${badge(ref.platform || '参考书', 'muted')}
                  ${ref.author ? `<small class="muted">${e(ref.author)}</small>` : ''}
                  ${ref.genre ? badge(ref.genre, 'blue') : ''}
                  ${badge(chCount ? `已载入 ${chCount} / 10 章` : '待载入样章', chCount ? 'mint' : 'amber')}
                  ${dna ? badge('已深拆基因', 'mint') : ''}
                </div>
                <div class="actions">
                  ${btn('market-toggle-fusion', inFusion ? '✓ 已选融梗' : '选为融梗', 'layers', inFusion ? 'primary small' : 'subtle small', idattr(ref.id))}
                  ${ib('market-remove-book', '移出参考库', 'close', idattr(ref.id))}
                </div>
              </div>
              ${ref.synopsis ? `<p class="market-ref-synopsis">${e(ref.synopsis)}</p>` : ''}
              <div class="market-ref-tools">
                ${canFreeFetch ? btn('market-fetch-chapters', fetching ? '拉取免费试读中…' : (chCount ? '重新拉取前 10 章' : '拉取前 10 章免费试读'), 'download', 'subtle small', idattr(ref.id) + (fetching ? ' disabled' : '')) : ''}
                ${btn('market-open-paste-chapters', chCount ? '编辑/替换样章' : '粘贴前 10 章试读', 'file', 'subtle small', idattr(ref.id))}
                ${btn('market-upload-txt-for', '上传 TXT 导入', 'plus', 'subtle small', idattr(ref.id))}
                ${btn('market-dissect-dna', dissecting ? '深拆前 10 章中…' : (dna ? '重新深拆前 10 章基因' : 'AI 深拆前 10 章基因 & DNA'), 'spark', 'primary small', idattr(ref.id) + ((!chCount || dissecting) ? ' disabled' : '') + (!chCount ? ' title="请先拉取或导入至少 1 章样章"' : ''))}
              </div>
            </div>
          </div>
          ${chCount ? `<details class="market-chapters-fold">
            <summary>已载入前 ${chCount} 章样章（共 ${fmt(ref.chapters.reduce((s, c) => s + c.text.length, 0))} 字）</summary>
            <div class="market-chapters-preview">${ref.chapters.map((ch) => `<div class="market-ch-row"><strong>${e(ch.title)}</strong><small class="muted">${fmt(ch.text.length)} 字</small><p>${e(ch.text.slice(0, 120))}…</p></div>`).join('')}</div>
          </details>` : ''}
          ${dna ? `<div class="market-dna-box">
            <div class="market-dna-head">
              <div><strong>${icon('spark', 14)} 拆书基因档案 · ${e(dna.styleName || ref.title + '仿写风')}</strong></div>
              ${btn('market-apply-dna-style', '一键加入「写作文笔参考」', 'check', 'primary small', idattr(ref.id))}
            </div>
            <p class="market-dna-summary">${e(dna.summary || '')}</p>
            <div class="market-dna-grid">
              ${dna.characterDynamics ? `<div><strong>人设张力与反差模型</strong><p>${e(dna.characterDynamics)}</p></div>` : ''}
              ${dna.worldHooks ? `<div><strong>世界观规则与爽点机制</strong><p>${e(dna.worldHooks)}</p></div>` : ''}
              ${dna.plotSkeleton ? `<div><strong>前十章剧情骨架</strong><p>${e(dna.plotSkeleton)}</p></div>` : ''}
              <div><strong>黄金十章开篇公式</strong><p>${e(dna.goldenOpeningFormula || '')}</p></div>
              <div><strong>句式与对白节奏</strong><p>${e([dna.sentenceRhythm, dna.dialogueStyle].filter(Boolean).join('；'))}</p></div>
              <div><strong>感官意象与氛围</strong><p>${e(dna.sensoryHabits || '')}</p></div>
            </div>
            ${dna.sampleExcerpt ? `<blockquote class="market-dna-sample"><strong>原创仿写示范段：</strong>${e(dna.sampleExcerpt)}</blockquote>` : ''}
          </div>` : ''}
        </article>`;
      }).join('')}</div>`}
    `;
  } else {
    const fusionRes = mui.fusionResult || m.lastFusionResult || null;
    bodyMarkup = `
      <div class="market-stage-bar">
        <div>
          <h3>多书融梗工坊 · 两阶段深融（限 2–${MAX_FUSION_BOOKS} 本 · 绝不爆显存）</h3>
          <p class="muted"><strong>第一阶段</strong>自动为所选书逐本抓取/深拆前 10 章《基因档案》（单次只吃 1 本）；<strong>第二阶段</strong>带入全部基因档案 + 前 10 章目录 + 黄金三章采样深度融合，稳控 16GB 显存内！</p>
        </div>
        <div class="actions">
          ${btn('market-tab', '去书市/搜书选书', 'plus', 'subtle small', idattr('ranks'))}
        </div>
      </div>

      ${m.savedBooks.length ? `<section class="panel market-fusion-picker">
        <div class="market-section-head">
          <h3>已选融梗原料（${selectedBooks.length} / ${MAX_FUSION_BOOKS} 本 · 推荐 2–3 本黄金配比）</h3>
          ${selectedBooks.length ? btn('market-clear-fusion', '清空已选', 'close', 'subtle small') : ''}
        </div>
        <div class="market-fusion-pool">
          ${m.savedBooks.map((ref) => {
            const on = selectedIds.has(ref.id);
            const atLimit = !on && selectedBooks.length >= MAX_FUSION_BOOKS;
            return btn('market-toggle-fusion', `${on ? '✓ ' : '+ '}${ref.title}`, '', on ? 'primary small' : 'subtle small', idattr(ref.id) + (atLimit ? ' disabled title="为保障深度读透前10章且不爆显存，单次最多选 3 本"' : ''));
          }).join('')}
        </div>
        ${selectedBooks.length ? `<div class="market-fusion-cards">${selectedBooks.map((ref) => {
          const picked = Array.isArray(m.fusionAngles[ref.id]) && m.fusionAngles[ref.id].length
            ? m.fusionAngles[ref.id]
            : ['人设反差与情感拉扯'];
          const hasCh = (ref.chapters?.length || 0) > 0;
          const canAuto = supportsAutoFreeFetch(ref.url);
          const hasDeepDna = Boolean(ref.styleDna?.plotSkeleton || ref.styleDna?.characterDynamics || ref.styleDna?.goldenOpeningFormula);
          return `<div class="market-fusion-item">
            <div class="market-fusion-item-head">
              <strong>《${e(ref.title)}》</strong>
              <small class="muted">${e(ref.platform)}${ref.genre ? ' · ' + e(ref.genre) : ''}</small>
              <span class="market-pipe-pill ${hasCh ? 'ready' : canAuto ? 'auto' : 'warn'}">${hasCh ? `① 前${ref.chapters.length}章就绪` : canAuto ? '① 融梗时自动抓前10章' : '① 建议先导样章'}</span>
              <span class="market-pipe-pill ${hasDeepDna ? 'ready' : 'auto'}">${hasDeepDna ? '② 基因档案就绪' : '② 融梗前自动深拆'}</span>
            </div>
            <div class="market-angle-chips">
              <span class="muted">重点吸取：</span>
              ${fusionAngleOptions.map((ang) => {
                const active = picked.includes(ang);
                return `<button type="button" class="angle-chip${active ? ' active' : ''}" data-action="market-toggle-angle" data-id="${e(ref.id)}" data-angle="${e(ang)}">${e(ang)}</button>`;
              }).join('')}
            </div>
          </div>`;
        }).join('')}</div>` : `<p class="muted">请点击上方书名按钮，挑选 2–${MAX_FUSION_BOOKS} 本参考书开始两阶段深融。</p>`}

        <div class="market-fusion-idea">
          <label for="market-fusion-idea-input"><strong>你的原创方向与核心脑洞（可选）</strong></label>
          <textarea id="market-fusion-idea-input" rows="3" maxlength="2000" placeholder="例如：把第一本的世界观诡异法则，融合进第二本的人设拉扯与第三本的黄金三章快节奏，主角是架空晚唐海港里能听见旧物残响的修卷师…">${e(mui.fusionIdea || '')}</textarea>
          <div class="market-fusion-submit">
            ${mui.fusionError ? `<p class="form-error">${e(mui.fusionError)}</p>` : '<small class="muted">系统将自动补齐未抓取的前 10 章并逐本深拆基因，最后合体生成原创架构</small>'}
            ${mui.fusionPending
              ? btn('market-stop-fusion', '停止生成', 'close', 'danger')
              : btn('market-run-fusion', `两阶段深融这 ${selectedBooks.length} 本书`, 'spark', 'primary', selectedBooks.length < 1 ? 'disabled' : '')}
          </div>
        </div>
      </section>` : `<div class="panel market-empty-box"><p class="muted">请先在「山海书市」搜索或浏览榜单，挑选 2–${MAX_FUSION_BOOKS} 本参考小说。</p>${btn('market-tab', '去山海书市选书', 'flame', 'primary', idattr('ranks'))}</div>`}

      ${mui.fusionPending ? renderProgress(mui.fusionStageTitle || '正在执行两阶段深度融梗…', mui.fusionSub || '正在逐本吃透前 10 章深层基因并锻造全新原创架构…', mui.fusionPct) : ''}

      ${!mui.fusionPending && fusionRes ? `<section class="panel market-fusion-result">
        <div class="market-section-head">
          <div>
            <h3>${icon('spark', 16)} 原创融合方案：《${e(fusionRes.title)}》</h3>
            <div class="market-card-sub">${fusionRes.genre ? badge(fusionRes.genre, 'mint') : ''}<small class="muted">${e(fusionRes.style || '')}</small></div>
          </div>
          <div class="actions">
            ${btn('market-create-fused-book', '以此架构立项建新书', 'plus', 'primary')}
          </div>
        </div>
        ${fusionRes.fusionPitch ? `<p class="market-fusion-pitch"><strong>融梗化学反应：</strong>${e(fusionRes.fusionPitch)}</p>` : ''}
        <div class="market-fusion-coverage">
          ${badge(`地理 ${fusionRes.places?.length || 0}`, fusionRes.places?.length ? 'mint' : 'muted')}
          ${badge(`势力 ${fusionRes.factions?.length || 0}`, fusionRes.factions?.length ? 'mint' : 'muted')}
          ${badge(`角色 ${fusionRes.characters?.length || 0}`, fusionRes.characters?.length ? 'mint' : 'muted')}
          ${badge(`关系 ${fusionRes.relations?.length || 0}`, fusionRes.relations?.length ? 'mint' : 'muted')}
          ${badge(`器物 ${fusionRes.items?.length || 0}`, fusionRes.items?.length ? 'mint' : 'muted')}
          ${badge(`支线 ${fusionRes.subplots?.length || 0}`, fusionRes.subplots?.length ? 'mint' : 'muted')}
          ${badge(`伏笔 ${fusionRes.foreshadows?.length || 0}`, fusionRes.foreshadows?.length ? 'mint' : 'muted')}
          ${badge(`时间线 ${fusionRes.events?.length || 0}`, fusionRes.events?.length ? 'mint' : 'muted')}
          ${badge(`情节脉络 ${fusionRes.plotLinks?.length || 0}`, fusionRes.plotLinks?.length ? 'mint' : 'muted')}
        </div>
        ${fusionRes.characters?.length ? `<div class="market-res-block"><h4>核心人设（${fusionRes.characters.length} 人）</h4><div class="market-res-chars">${fusionRes.characters.map((c) => `<div class="market-res-char"><strong>${e(c.name)}</strong> ${badge(c.role || '角色', 'blue')}<p>${e(c.personality || c.note || '')}</p></div>`).join('')}</div></div>` : ''}
        ${fusionRes.volumes?.length ? `<div class="market-res-block"><h4>分卷蓝图（${fusionRes.volumes.length} 卷）</h4><ol class="market-res-vols">${fusionRes.volumes.map((v, i) => `<li><strong>第${cn(i + 1)}卷 · ${e(v.title)}</strong><p>${e(v.outline)}</p></li>`).join('')}</ol></div>` : ''}
        ${fusionRes.openingChapters?.length ? `<div class="market-res-block"><h4>黄金三章开篇细纲</h4><ol class="market-res-vols">${fusionRes.openingChapters.map((ch, i) => `<li><strong>第${i + 1}章 · ${e(ch.title)}</strong><p>${e(ch.outline.slice(0, 260))}${ch.outline.length > 260 ? '…' : ''}</p></li>`).join('')}</ol></div>` : ''}
        ${fusionRes.masterOutline ? `<details class="market-chapters-fold" open><summary>查看完整《全书总纲》</summary><div class="outline-expanded-body">${formatStructuredOutlineHTML(fusionRes.masterOutline, e)}</div></details>` : ''}
      </section>` : ''}
    `;
  }

  return `<div class="market-page">
    <header class="market-masthead">
      <div class="market-masthead-brand">
        <h1>${icon('flame', 22)} 山海书市</h1>
        <p>实时直连 番茄 · 起点 · 晋江 · 纵横 · 17K 热榜与全网搜书 · 前 10 章深拆仿写 · 2–3 本两阶段深融</p>
      </div>
      <nav class="market-seg-nav" role="tablist" aria-label="山海书市模块">
        <button type="button" class="${tab === 'ranks' ? 'active' : ''}" data-action="market-tab" ${idattr('ranks')}>${icon('flame', 14)} 热榜与全网搜书</button>
        <button type="button" class="${tab === 'library' ? 'active' : ''}" data-action="market-tab" ${idattr('library')}>${icon('book', 14)} 参考书库 <em>${m.savedBooks.length}</em></button>
        <button type="button" class="${tab === 'fusion' ? 'active' : ''}" data-action="market-tab" ${idattr('fusion')}>${icon('layers', 14)} 多书融梗 <em>${selectedBooks.length}/${MAX_FUSION_BOOKS}</em></button>
      </nav>
    </header>
    ${bodyMarkup}
  </div>`;
}
function worldGuideAssistant(book,ui) {
  const section=selectedWorldSetting(ui);
  const agent=agentForSection(section.id);
  const outline=section.id==='outline';
  const hasOutline=book.lore.some((entry)=>entry.guideOutline);
  const session=ui.worldGuide.get(worldGuideKey(book,section.id)) || {};
  const audit=ui.worldAudit.get(book.id) || {};
  const sync=ui.outlineSync?.get(book.id) || {};
  const guideMode=ui.worldGuideMode==='story'?'story':'cards';
  const isStory=guideMode==='story';
  const linkedTargets=(agent.linked[section.id] || []).map((id)=>worldSettingSections.find((item)=>item.id===id)?.label).filter(Boolean);
  const collapsed=Boolean(ui.worldGuideCollapsed);
  const pendingBadge=sync.proposal?'有剧情同步方案':session.proposal?'有待应用建议':audit.proposal?'有审校报告':'';
  const pendingExpand=outline && session.pendingExpand?.volumeId ? session.pendingExpand : null;
  const expandVolIndex=pendingExpand ? book.volumes.findIndex((v)=>v.id===pendingExpand.volumeId) : -1;
  const expandVol=expandVolIndex>=0 ? book.volumes[expandVolIndex] : null;
  const expandScope=expandVol ? volumeOutlineScope(book,expandVol.id,pendingExpand.count) : null;
  const expandStart=expandScope?.start || (book.chapters.length+1);
  const expandEnd=expandStart+(pendingExpand?.count || 8)-1;
  const expandLabel=expandVol ? volumeLabel(expandVol,expandVolIndex+1) : '';
  const placeholder=expandVol
    ? `可选：输入你对「${expandLabel}」拆解这 ${pendingExpand.count} 章（第 ${expandStart}–${expandEnd} 章）的补充要求（如侧重剧情、人物互动、节奏或伏笔），也可留空直接点击下方按钮生成…`
    : isStory
      ? (outline?'粘贴你的完整剧情脉络、多卷规划或章节构想，智能体将自动识别分卷并忠实拆解为大纲与关联设定…':'粘贴你的完整剧情文案或详细设定，「'+agent.name+'」将严格按原文忠实拆解并提取到相关栏目…')
      : (outline?'输入剧情方向、多卷构想或留空由 AI 自动分析全书设定生成大纲（也可指定如「第二卷前5章」）…':'告诉「'+agent.name+'」你想在「'+section.label+'」中补充什么…');
  const submitLabel=expandVol
    ? (hasOutline ? `按要求重新生成本卷 ${pendingExpand.count} 章` : `按要求生成本卷 ${pendingExpand.count} 章`)
    : isStory
      ? (outline?'按文案生成大纲':'按文案拆解生成')
      : (outline?(hasOutline?'重新生成大纲':'生成大纲'):'生成建议');
  const liveModuleMarkup = (session.pending || session.liveStreamItems?.length || sync.pending || sync.error || sync.lastApplied) ? `
    <div class="world-guide-top-status">
      ${(session.pending || session.liveStreamItems?.length) ? `<section class="guide-live-stream" id="world-guide-live-stream" aria-label="生成进度">
        <div class="guide-live-head">
          <span>${session.pending ? '<span class="live-dot" aria-hidden="true"></span>' : icon('check',14)}<strong id="world-guide-bar-title">${e(session.pending ? (session.liveProgressLabel || '正在生成中…') : '已全部生成并保存')}</strong></span>
          <div class="guide-live-head-right">
            ${session.pending
              ? `<span class="badge mint" id="world-guide-bar-pct">${Math.round(session.liveProgressPct || 6)}%</span>`
              : `<span class="badge mint">已保存 ${session.liveStreamItems.length} 项</span>${ib('guide-live-clear','关闭此提示','close')}`}
          </div>
        </div>
        ${session.pending ? `<div class="guide-progress-box">
          <div class="guide-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(session.liveProgressPct || 6)}">
            <div class="guide-progress-fill" id="world-guide-bar-fill" style="width:${Math.max(4, Math.min(99, Math.round(session.liveProgressPct || 6)))}%"></div>
          </div>
          <div class="guide-progress-sub" id="world-guide-bar-sub">${e(session.liveProgressSub || '正在连接模型并流式生成，请稍候…')}</div>
        </div>` : ''}
        ${session.liveStreamItems?.length ? `<div class="guide-live-list">${session.liveStreamItems.map((item) => {
          const cleanPreview = summarizeOutlineCard(item.outline || '', item.key?.startsWith('vol:') ? 'volume' : 'chapter').preview || String(item.outline || '').replace(/[#*`>_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
          return `<article class="guide-live-item"><h5>${e(item.title)} ${badge(item.badge || '已落盘','mint')}</h5><p>${e(cleanPreview)}</p></article>`;
        }).join('')}</div>` : ''}
        ${!session.pending && outline ? (
          ui.outlineSyncDirty
            ? `<div class="guide-live-foot">
                <span>${icon('branch',13)} 大纲/章纲已更新，点击即可直接同步到支线、伏笔、时间线与情节脉络：</span>
                ${btn('outline-sync-narrative', sync.pending ? '正在同步四栏…' : '一键同步剧情四栏', 'branch', 'primary small', sync.pending ? 'disabled' : '')}
              </div>`
            : `<div class="guide-live-foot synced">
                <span>${icon('check',13)} 已同步至支线故事、伏笔管理、时间线与情节脉络（无需重复点击）</span>
              </div>`
        ) : ''}
      </section>` : ''}
      ${sync.pending ? `<section class="guide-live-stream sync-live-card" aria-label="同步进度" role="status">
        <div class="guide-live-head">
          <span><span class="live-dot" aria-hidden="true"></span><strong id="outline-sync-bar-title">正在一键同步剧情四栏（支线 · 伏笔 · 时间线 · 情节）…</strong></span>
          <div class="guide-live-head-right">
            <span class="badge mint" id="outline-sync-bar-pct">${Math.round(sync.progressPct || 10)}%</span>
            ${btn('outline-sync-stop','停止同步','close','danger small')}
          </div>
        </div>
        <div class="guide-progress-box">
          <div class="guide-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(sync.progressPct || 10)}">
            <div class="guide-progress-fill" id="outline-sync-bar-fill" style="width:${Math.max(5, Math.min(99, Math.round(sync.progressPct || 10)))}%"></div>
          </div>
          <div class="guide-progress-sub" id="outline-sync-bar-sub">${e(sync.progressSub || '正在比对最新大纲与四栏设定，完成后将自动保存…')}</div>
        </div>
      </section>` : ''}
      ${!sync.pending && sync.lastApplied && !ui.outlineSyncDirty && !session.liveStreamItems?.length ? `<div class="outline-sync-done-bar" role="status">
        <span>${icon('check',14)} ${e(sync.lastApplied.summary)}</span>
        ${ib('outline-sync-clear-done','关闭提示','close')}
      </div>` : ''}
      ${sync.error ? `<p class="form-error guide-audit-error" role="alert">${e(sync.error)}</p>` : ''}
    </div>` : '';
  return `${liveModuleMarkup}<section class="panel world-guide-assistant${collapsed?' collapsed':''}" aria-label="世界设定 AI 创作助手">
      <header data-action="world-guide-toggle" title="${collapsed?'点击展开助手':'点击收起助手'}"><div><span class="rail-icon ${e(agent.tone)}">${icon('spark',17)}</span><h2>${e(agent.name)}</h2>
        ${badge(section.label,agent.tone)}
        ${collapsed && pendingBadge?badge(pendingBadge,'amber'):''}
        ${!collapsed?(isStory?'<span class="guide-current" title="剧情模式：完全按你输入的文案忠实拆解并提取到全书关联栏目">按文案忠实解析 · 全栏目提取</span>':
          linkedTargets.length?`<span class="guide-current" title="可自主联动：${e(linkedTargets.join('、'))}">可联动 ${e(linkedTargets.join(' · '))}</span>`:''):''}</div>
        <div class="actions">
          <span class="guide-mode-switch" role="group" aria-label="生成模式">
            ${btn('world-guide-mode','抽卡','','subtle small'+(guideMode==='cards'?' active':''),idattr('cards')+' aria-pressed="'+(guideMode==='cards')+'" title="生成 3 套不同角度的备选方案供挑选"'+(session.pending?' disabled':''))}
            ${btn('world-guide-mode','剧情','','subtle small'+(guideMode==='story'?' active':''),idattr('story')+' aria-pressed="'+(guideMode==='story')+'" title="完全按你输入的文案忠实拆解并提取到各栏目"'+(session.pending?' disabled':''))}
          </span>
          ${btn('world-guide-audit',audit.pending?'审校中…':'审校并串联','shield','subtle small',
            (audit.pending || session.pending?'disabled ':'')+'title="'+e(worldAgents.critic.role)+'"')}
          ${btn('world-guide-toggle',collapsed?'展开':'收起',collapsed?'up':'down','subtle small',
            'aria-expanded="'+(!collapsed)+'"')}</div></header>
      ${collapsed?'':`<div class="world-guide-body"><p class="guide-task">${e(guideInstructions[section.id])}</p>
      <form id="world-guide-form" data-section="${section.id}">
        ${expandVol ? `<div class="guide-expand-target" id="guide-expand-target" role="status">
          <span>${icon('spark',14)}已选定拆章目标：<strong>${e(expandLabel)}</strong> · 共 <strong data-expand-count>${pendingExpand.count}</strong> 章（<span data-expand-range>第 ${expandStart}–${expandEnd} 章</span>）</span>
          ${btn('world-guide-clear-expand','取消选定','close','subtle small')}
        </div>` : ''}
        <textarea id="world-guide-prompt" name="prompt" aria-label="${outline?'大纲的补充要求':'当前设定的要求'}"
          maxlength="8000" rows="5" placeholder="${e(placeholder)}"${session.pending?' disabled':''}>${e(session.prompt)}</textarea>
        <div class="guide-submit">
          ${session.pending?`<span id="world-guide-progress" role="status">${isStory?'正在按文案忠实解析…':'正在抽卡生成 3 套方案…'}</span>`:''}
          ${session.error?`<p class="form-error" role="alert">${e(session.error)}</p>`:''}
          ${outline && planningPending(book) && book.chapters.length?btn('world-guide-use-current','使用当前大纲','check','subtle'):''}
          ${session.pending
            ? btn('world-guide-stop','停止生成','close','danger')
            : `<button class="button primary" type="submit" ${audit.pending?'disabled':''}>${icon(outline?'file':'send',15)}${e(submitLabel)}</button>`}
        </div>
      </form>
      ${sync.proposal?outlineSyncPreview(sync):''}
      ${audit.error?`<p class="form-error guide-audit-error" role="alert">${e(audit.error)}</p>`:''}
      ${audit.proposal || audit.options?.length?worldAuditPreview(audit):''}
      ${session.proposal || session.options?.length?worldGuidePreview(session,outline,agent,section.id):''}</div>`}
    </section>`;
}
function linkedGroupsMarkup(linked,selected,attr) {
  if (!linked?.length) return '';
  return `<div class="guide-linked-section">
    <h4>${icon('link',14)} 智能体自主串联（勾选后一并应用）</h4>
    ${linked.map((group)=>{
      const checked=!selected || selected.has(group.section);
      return `<div class="guide-linked-group">
        <label class="checkbox-line"><input type="checkbox" ${attr}="${e(group.section)}" ${checked?'checked':''}>
          <strong>${e(group.label)}</strong>${badge(group.preview.length+' 项',group.tone || 'mint')}<small>${e(group.agentName)}</small></label>
        <div class="guide-linked-items">${group.preview.map((row)=>
          `<article><h5>${e(row.title)} ${row.action?badge(row.action,'muted'):''}</h5>${row.note?`<p>${e(row.note)}</p>`:''}</article>`).join('')}</div>
      </div>`;
    }).join('')}</div>`;
}
function optionPickerMarkup(options,activeIndex,action) {
  if (!options || options.length<=1) return '';
  const tones=['mint','blue','amber'];
  return `<div class="guide-option-tabs" role="tablist" aria-label="备选方案">${options.map((opt,index)=>{
    const selected=index===activeIndex;
    const linkedLen=(opt.proposal?.linked || []).length;
    return `<button type="button" role="tab" class="guide-option-tab${selected?' selected':''}" data-action="${action}" ${idattr(index)} aria-selected="${selected}">
      <span class="guide-option-head">${badge(opt.angle,tones[index%3])}${linkedLen?badge('+'+linkedLen+' 栏联动','muted'):''}</span>
      <strong>${e(opt.title)}</strong>
      ${opt.pitch?`<small>${e(opt.pitch)}</small>`:''}
    </button>`;
  }).join('')}</div>`;
}
function worldGuidePreview(session,outline,agent,sectionId='') {
  const options=session.options?.length?session.options:(session.proposal?[{angle:'推荐方案',title:'',pitch:'',proposal:session.proposal}]:[]);
  const activeIndex=Math.min(Math.max(0,session.activeOption || 0),Math.max(0,options.length-1));
  const current=options[activeIndex];
  const proposal=current?.proposal || session.proposal;
  if (!proposal) return '';
  const isStory=session.mode==='story';
  const selected=session.selected;
  const canReplaceSection=['subplots','foreshadows','timeline','plot'].includes(sectionId);
  const records=outline?[
    ...(proposal.volumes || []).map((vol)=>({
      title:vol.volumeLabel+'（卷纲）',note:vol.outline,action:vol.action
    })),
    ...(proposal.chapters || []).map((chapter)=>({
      title:chapter.volumeLabel+' · 第'+chapter.number+'章 · '+chapter.title,note:chapter.outline,action:chapter.action
    }))
  ]:proposal.preview;
  const linkedCount=(proposal.linked || []).filter((group)=>!selected || selected.has(group.section)).length;
  const optionTag=!isStory && options.length>1?`方案 ${activeIndex+1} `:'';
  const applyLabel=isStory
    ? (outline?(linkedCount?`应用大纲并串联（+${linkedCount} 栏）`:'应用大纲'):(linkedCount?`应用解析结果并串联（+${linkedCount} 栏）`:'应用解析结果'))
    : (outline?(linkedCount?`采纳${optionTag}大纲并串联（+${linkedCount} 栏）`:`采纳${optionTag}大纲`)
      :(linkedCount?`采纳${optionTag}并串联（+${linkedCount} 栏）`:`采纳${optionTag}到当前设定`));
  const headingTitle=isStory?(outline?'按文案拆解的大纲':'按文案拆解的设定'):(outline?'大纲方案对比':'设定方案对比');
  const headingBadge=isStory?'剧情忠实解析':(options.length>1?`${options.length} 套方案可选`:'1 套方案');
  const rethinkPlaceholder=isStory?`有遗漏或想调整归类？告诉「${agent.name}」怎么修正…`:`都不满意？告诉「${agent.name}」你想怎么改…`;
  const rethinkLabel=isStory?(session.pending?'解析中…':'按意见重新解析'):(session.pending?'思考中…':'重新思考（换 3 套）');
  return `<section class="guide-preview" aria-label="${e(headingTitle)}">
    <div class="guide-audit-head"><h3>${e(headingTitle)}</h3>${badge(headingBadge,isStory?'mint':agent.tone)}</div>
    ${session.reply?`<p class="discussion-agent-reply">${icon('bot',14)}<span><strong>${e(agent.name)}：</strong>${e(session.reply)}</span></p>`:''}
    ${isStory?'':optionPickerMarkup(options,activeIndex,'world-guide-pick')}
    <div class="guide-preview-body">
      ${outline?`${proposal.scopeLabel?`<p><strong>${e(proposal.scopeLabel)}</strong>${proposal.newVolume?' · 新建分卷':''}</p>`:''}
        ${proposal.shifted?'<p>新增/插入章节后，后面的章号会自动顺延。</p>':''}${proposal.outline?`<p>${e(proposal.outline)}</p>`:''}
        ${proposal.continuity.length?`<article><h4>剧情衔接</h4><ul>${proposal.continuity.map((note)=>`<li>${e(note)}</li>`).join('')}</ul></article>`:''}`:''}
      ${records.map((row)=>`<article><h4>${e(row.title)} ${row.action?badge(row.action,'mint'):''}</h4>${row.note?`<p>${e(row.note)}</p>`:''}</article>`).join('')}
      ${linkedGroupsMarkup(proposal.linked,selected,'data-guide-link')}
    </div>
    <div class="discussion-rethink guide-rethink">
      <input type="text" id="world-guide-rethink" value="${e(session.rethinkHint || '')}" placeholder="${e(rethinkPlaceholder)}" aria-label="让智能体重新思考">
      ${btn('world-guide-rethink',rethinkLabel,'undo','subtle small',session.pending?'disabled':'')}
    </div>
    <div class="actions">${btn('world-guide-dismiss','舍弃建议','','subtle')}
      ${outline && proposal.targetVolumeId && proposal.chapters?.length
        ? btn('world-guide-apply-replace',linkedCount?`全部替换本卷（+${linkedCount} 栏）`:'全部替换本卷','check','subtle',
          'title="清空「'+e(proposal.targetVolumeLabel || '本卷')+'」原有章节，全部替换为本次生成的 '+proposal.chapters.length+' 章"')
        : ''}
      ${canReplaceSection
        ? btn('world-guide-apply-replace-section',linkedCount?`替换本栏旧条目（+${linkedCount} 栏）`:'替换本栏旧条目','check','subtle',
          'title="清空本栏过时旧条目与失效待关联，全部替换为本次同步的新结果"')
        : ''}
      ${btn('world-guide-apply',applyLabel,'check','primary')}</div></section>`;
}
function outlineSyncPreview(sync) {
  const proposal=sync.proposal;
  if (!proposal?.linked?.length) return '';
  const selected=sync.selected || new Set(proposal.linked.map((g)=>g.section));
  const replaceExisting=sync.replaceExisting!==false;
  const selectedCount=proposal.linked.filter((g)=>selected.has(g.section)).length;
  return `<section class="guide-preview guide-sync-preview" aria-label="按最新大纲同步剧情四栏">
    <div class="guide-audit-head"><h3>${icon('branch',15)} 按最新大纲同步剧情四栏</h3>${badge(`${proposal.linked.length} 栏可同步`,'mint')}</div>
    ${proposal.reply?`<p class="discussion-agent-reply">${icon('bot',14)}<span><strong>${e(worldAgents.narrative.name)}：</strong>${e(proposal.reply)}</span></p>`:''}
    <div class="guide-preview-body">
      ${proposal.summary?`<p>${e(proposal.summary)}</p>`:''}
      ${linkedGroupsMarkup(proposal.linked,selected,'data-sync-link')}
    </div>
    <label class="checkbox-line sync-replace-option"><input type="checkbox" data-sync-replace ${replaceExisting?'checked':''}>
      <span>替换所选栏目的过时旧条目并清理失效待关联（推荐，可消除重复伏笔与断链）</span></label>
    <div class="actions">${btn('outline-sync-dismiss','舍弃同步','','subtle')}
      ${btn('outline-sync-apply',`应用同步（${selectedCount} 栏）`,'check','primary',selectedCount?'':'disabled')}</div>
  </section>`;
}
function worldAuditPreview(audit) {
  const options=audit.options?.length?audit.options:(audit.proposal?.linked?.length?[{angle:'修复方案',title:'一键串联修复',pitch:'',proposal:audit.proposal}]:[]);
  const activeIndex=Math.min(Math.max(0,audit.activeOption || 0),Math.max(0,options.length-1));
  const current=options[activeIndex];
  const base=audit.proposal || current?.proposal || {summary:'',issues:[],linked:[]};
  const activeLinked=current?.proposal?.linked || base.linked || [];
  const selected=audit.selected;
  const severityTone={冲突:'pink',断链:'amber',缺漏:'blue'};
  const selectedCount=activeLinked.filter((group)=>selected?.has(group.section)).length;
  const applyLabel=options.length>1?`采纳修复方案 ${activeIndex+1}（${selectedCount} 栏）`:`应用所选串联补丁（${selectedCount} 栏）`;
  return `<section class="guide-preview guide-audit-preview" aria-label="连续性审校报告">
    <div class="guide-audit-head"><h3>${icon('shield',15)} 连续性审校官报告</h3>${badge(worldAgents.critic.name,'amber')}</div>
    ${audit.reply?`<p class="discussion-agent-reply">${icon('bot',14)}<span><strong>${e(worldAgents.critic.name)}：</strong>${e(audit.reply)}</span></p>`:''}
    <div class="guide-preview-body">
      ${base.summary?`<p>${e(base.summary)}</p>`:''}
      ${base.issues?.length?`<div class="guide-audit-issues">${base.issues.map((issue)=>
        `<article><h4>${badge(issue.severity,severityTone[issue.severity] || 'amber')} ${e(issue.title)}</h4><p>${e(issue.detail)}</p></article>`).join('')}</div>`:''}
      ${optionPickerMarkup(options,activeIndex,'world-guide-audit-pick')}
      ${linkedGroupsMarkup(activeLinked,selected,'data-audit-link')}
    </div>
    <div class="discussion-rethink guide-rethink">
      <input type="text" id="world-audit-rethink" value="${e(audit.rethinkHint || '')}" placeholder="对修复力度不满意？告诉审校官你的要求…" aria-label="让审校官重新思考">
      ${btn('world-guide-audit-rethink',audit.pending?'审校中…':'重新思考（换 3 套）','undo','subtle small',audit.pending?'disabled':'')}
    </div>
    <div class="actions">${btn('world-guide-audit-dismiss','关闭报告','','subtle')}
      ${activeLinked.length?btn('world-guide-audit-apply',applyLabel,'check','primary',selectedCount?'':'disabled'):''}</div></section>`;
}
function settingContent(book,ui,section) {
  const {id,label,kind,icon:glyph,create}=section;
  let content;
  if (kind==='lore') content=loreEntries(book,label,section);
  else if (id==='places') {
    const places=new Map(book.places.map((place)=>[place.id,place.name]));
    const missing=extractMissingPlacesFromBook(book);
    const syncBtn=missing.length?btn('sync-places-from-refs',`从势力/事件提取地点 (${missing.length})`,'link','subtle'):'';
    content=headingRow(label,'',syncBtn+ib('upload-map','更换底图','map')+add(kind,create)) +
      recordCards(kind,glyph,book.places.map((place)=>({
        id:place.id,title:place.name,label:place.kind,note:place.note,
        details:places.has(place.parent) ? [['pin',e(places.get(place.parent))]] : []
      })),'添加地点后会显示在世界地图上。');
  } else if (id==='outline') {
    content=outlineSettings(book,section,ui);
  } else if (id==='relations') {
    const people=new Map(book.characters.map((person)=>[person.id,person.name]));
    content=headingRow(label,'',btn('edit-entry',create,'link','primary','data-kind="relations" '+(people.size<2?'disabled':''))) +
      recordCards(kind,glyph,book.relations.map((relation)=>({
        id:relation.id,title:[people.get(relation.from),people.get(relation.to)].map((name)=>name || '未知角色').join(' ↔ '),
        label:relation.type,note:relation.note || ''
      })),people.size<2?'在「角色管理」添加至少两位角色即可建立关系。':'添加一条人物关系。');
  } else {
    const sections={
      factions:()=>factionCards(book,label),items:()=>items(book,label),power:()=>levelList(book,label),
      characters:()=>peopleCards(book,label,ui),foreshadows:()=>foreshadows(book,ui,label),
      plot:()=>plotConnections(book,label),timeline:()=>timeline(book,ui,{settings:true})
    };
    content=sections[id]();
  }
  const notes=kind!=='lore' && id!=='outline' && (['power','plot'].includes(id) || book.lore.some((entry)=>loreSettingSection(entry)===id));
  return content+(notes ? loreEntries(book,'设定说明',section) : '');
}
function plotConnections(book,label) {
  const names=new Map(plotLinkChoices(book));
  const links=(book.plotLinks || []).filter((link)=>link && names.has(link.from) && names.has(link.to));
  const syncBtn=btn('section-sync-outline','从最新大纲同步','spark','subtle',idattr('plot')+' title="按最新总纲、卷纲与章节重建因果连线"');
  const actions=syncBtn+btn('edit-entry','添加连线','link','primary','data-kind="plotLinks" '+(names.size<2?'disabled':''));
  return headingRow(label,'',actions)+`<div class="panel table-wrap"><table>
    <thead><tr><th>起点</th><th>终点</th><th>承接说明</th><th>编辑</th></tr></thead>
    <tbody>${links.map((link)=>`<tr><td>${e(names.get(link.from))}</td><td>${e(names.get(link.to))}</td><td>${e(link.note || '—')}</td>
      <td>${edit('plotLinks',link.id,'编辑剧情连线')}</td></tr>`).join('') || '<tr><td colspan="4">暂无剧情连线。</td></tr>'}</tbody>
    </table></div>`;
}
function mapWorkspace(book, ui) {
  const isWorld = ui.board === 'world';
  const map = isWorld ? worldMap(book,ui) : relationsMap(book,ui);
  const offerBreakdown=book.novelSource && (isWorld ? !book.places.length || !book.factions.length : !book.characters.length || !book.relations.length);
  const detailsLabel = isWorld ? '地点详情' : '角色详情';
  const details = ['details',detailsLabel,isWorld ? 'pin' : 'users',
    () => headingRow(detailsLabel,'') + `<div class="graph-inspector map-inspector">${map.details}</div>`];
  const panels = isWorld ? [
    details,
    ['pace','节奏曲线','pulse',() => pace(book)],
    ['foreshadows','伏笔追踪','flag',() => foreshadows(book,ui)],
    ['plot-map','剧情画布','branch',() => plotMap(book,ui)],
    ['factions','势力名录','layers',() => factionCards(book)]
  ] : [
    details,
    ['characters','角色卡','users',() => peopleCards(book,'',ui)],
    ['heat','出场热力图','grid',() => heatmap(book)],
    ['levels','力量体系','pulse',() => levelList(book)],
    ['items','物品库','box',() => items(book)],
    ['reports','一致性报告','file',() => reports(book,ui)]
  ];
  if (isWorld && book.lore.length) panels.push(['world-lore','世界设定','book',() => loreEntries(book,'世界设定')]);
  const pane = panels.find(([id]) => id === ui.mapPane);
  return `<section class="map-board" aria-labelledby="map-title">
    <div class="map-commandbar"><header class="map-toolbar"><div class="map-title"><h1 id="map-title">${boards[ui.board][0]}</h1><span>${map.summary}</span></div>
      <div class="actions">${offerBreakdown?btn('analyze-novel','拆解小说','spark','subtle',idattr(book.id)):''}${map.actions}${btn('map-fullscreen',ui.mapFullscreen?'退出全屏':'全屏','expand','subtle','aria-pressed="'+ui.mapFullscreen+'"')}</div></header>
    <nav class="map-dock" aria-label="地图资料">${panels.map(([id,label,glyph]) => {
      const active = pane?.[0] === id;
      return btn('map-pane',label,glyph,'subtle '+(active ? 'active' : ''),idattr(id) +
        ` aria-expanded="${active}"` + (active ? ` aria-controls="${id}"` : ''));
    }).join('')}</nav></div>
    <div class="map-body ${pane ? 'has-drawer' : ''} ${['plot-map','heat','pace','foreshadows'].includes(pane?.[0]) ? 'wide-drawer' : ''}">
      <div class="map-canvas" id="${isWorld ? 'atlas-map' : 'relationships'}" tabindex="-1">${map.canvas}
        ${isWorld ? '' : `<p class="map-help">${icon('grip',14)} ${map.help}</p>`}</div>
      ${pane ? `<aside class="overview-pane map-drawer" id="${pane[0]}" aria-label="${pane[1]}" tabindex="-1">
        ${ib('map-dismiss','关闭资料面板','close')}
        <div class="overview-scroll">${pane[3]()}</div></aside>` : ''}
    </div>
  </section>`;
}
function peopleCards(book,settingTitle,ui=null) {
  const noCharacters='添加角色后即可建立关系。';
  const avatarBatch=ui?.avatarBatch?.active && ui.avatarBatch.bookId===book.id ? ui.avatarBatch : null;
  const totalChars=book.characters.length;
  const missingAvatars=book.characters.filter((p)=>!p.avatar).length;
  const batchAvatarBtn=totalChars
    ? (avatarBatch
        ? btn('batch-avatar-stop',`生成头像中 ${avatarBatch.done}/${avatarBatch.total}（停止）`,'close','danger small','title="停止批量生成角色头像"')
        : btn('batch-avatar-open', missingAvatars && missingAvatars<totalChars ? `批量生成头像（缺 ${missingAvatars}）` : '生成所有头像', 'spark', 'subtle', 'title="一键为全部或尚未有头像的角色批量生成统一画风头像"'))
    : '';
  const batchPct=avatarBatch && avatarBatch.total ? Math.round((avatarBatch.done / avatarBatch.total) * 100) : 0;
  const batchBanner=avatarBatch ? `<div class="batch-live-banner batch-avatar-banner" role="status">
    <div class="batch-live-head">
      <div class="batch-live-title"><span class="build-spinner" aria-hidden="true"></span><strong>正在批量生成角色头像</strong><span class="badge mint">${avatarBatch.done} / ${avatarBatch.total} 已保存</span>${avatarBatch.failed?`<span class="badge pink">失败 ${avatarBatch.failed}</span>`:''}</div>
      <div class="batch-live-actions">${btn('batch-avatar-stop','立即停止','close','danger small')}</div>
    </div>
    <p class="batch-live-sub">${avatarBatch.currentName ? `正在绘制：${e(avatarBatch.currentName)}…` : '正在准备下一位角色…'}</p>
    <div class="batch-live-progress"><i style="width:${batchPct}%"></i></div>
  </div>` : '';
  const mindInboxBtn = totalChars ? mindNotifyButton(book, ui) : '';
  if (settingTitle) {
    return headingRow(settingTitle,'',mindInboxBtn+batchAvatarBtn+add('characters','新增角色')) +
      batchBanner +
      recordCards('characters','users',book.characters.map((person)=>{
        const exitInfo=characterExitInfo(book,person);
        const statusTag=exitInfo
          ? (person.status && person.status!=='在世' ? `${person.status} · ${exitInfo.shortLabel}` : exitInfo.shortLabel)
          : (person.status && person.status!=='在世' ? person.status : '');
        const pSchemes = characterSchemes(person);
        const pPending = pSchemes.filter((s) => s.status === '待批').length;
        const pActive = pSchemes.filter((s) => s.status === '准奏' || s.status === '暗藏').length;
        const details=[
          ['shield',e(person.status || '在世')],
          ...(exitInfo ? [['file',`${e(exitInfo.verb)} ${btn('chapter',`第${exitInfo.number}章 · ${exitInfo.title}`,'','link-button',idattr(exitInfo.id))}`]] : []),
          ...(person.gender ? [['users',e(person.gender)]] : []),
          ...(person.faction ? [['flag',e(person.faction)]] : []),
          ...(person.level ? [['pulse',e(person.level)]] : []),
          ['spark', e(`${inferMindWeight(person)}权重${pPending ? ` · 待批 ${pPending}` : ''}${pActive ? ` · 生效 ${pActive}` : ''}`)]
        ];
        return {
          id:person.id,title:person.name,label:[person.role,statusTag].filter(Boolean).join(' · '),tone:person.color,
          note:[
            person.personality?`性格与说话方式：${person.personality}`:'',
            person.taboo?`防备底线与秘密：${person.taboo}`:'',
            person.note
          ].filter(Boolean).join('\n'),
          portrait:characterAvatar(person),actions:btn('character-avatar','生成头像','spark','subtle',idattr(person.id)+(avatarBatch?' disabled':'')+' aria-label="为'+e(person.name)+'生成头像"'),
          details
        };
      }),noCharacters);
  }
  return headingRow('角色卡','',batchAvatarBtn) + batchBanner + `<div class="people-directory">${book.characters.map((c) => {
    const exitInfo=characterExitInfo(book,c);
    const statusTag=exitInfo ? exitInfo.shortLabel : (c.status && c.status!=='在世' ? c.status : '');
    return `<article class="character-row">
      ${characterAvatar(c)}
      <div>${btn('character',c.name,'','link-button',idattr(c.id))}<small>${e([c.role,statusTag,c.faction,c.level].filter(Boolean).join(' · '))}</small></div>
      ${edit('characters',c.id)}
    </article>`;
  }).join('') || empty(noCharacters,'users')}</div>`;
}
function heatmap(book) {
  const texts = book.chapters.map((c) => plain(c.html));
  return headingRow('角色出场热力图', '按正文中的姓名与别名提及次数估算戏份。点击格子可回到该章。') +
    (book.characters.length ? `<div class="panel table-wrap"><table class="heat-table"><thead><tr><th scope="col">角色</th>${book.chapters.map((c,i) => `<th scope="col" title="${e(c.title)}">${i+1}</th>`).join('')}<th scope="col">距最近出场</th></tr></thead><tbody>${book.characters.map((c) => {
      const names = [c.name, ...c.aliases.split(/[、，,\s]+/).filter(Boolean)];
      const counts = texts.map((text) => names.reduce((sum,name) => sum + text.split(name).length-1,0));
      const last = counts.findLastIndex((count) => count > 0);
      return `<tr><th scope="row">${e(c.name)}</th>${counts.map((count,i) =>
        `<td><button type="button" class="heat-cell heat-${Math.min(4,count)}" data-action="chapter" ${idattr(book.chapters[i].id)} aria-label="${e(c.name)}第${i+1}章出场${count}次" title="${count} 次">${count || '·'}</button></td>`).join('')}
        <td class="no-wrap">${last<0?'未出场':(counts.length-1-last)+' 章'}</td></tr>`;
    }).join('')}</tbody></table></div>` : empty('添加角色后可查看出场记录。','grid'));
}
function reports(book, ui) {
  return headingRow('矛盾一致性报告', '核对时间线、人物设定和称谓。', btn('scan',ui.scanning?'正在扫描…':'扫描项目','spark','primary',ui.scanning?'disabled':'')) +
    (book.scanned ? `<p class="report-note">${e(book.scanMode || '本地规则')} · 标出 ${book.reports.length} 条待核对问题</p>` : '') +
    (book.reports.length ? `<div class="panel report-list">${book.reports.map((r) =>
      `<article><span class="rail-icon ${r.type === '时间线冲突' ? 'amber' : 'pink'}">${icon('warning')}</span><div><h3>${e(r.type)}</h3><p>${e(r.detail)}</p>${r.quote ? `<blockquote>${e(r.quote)}</blockquote>` : ''}</div>
      ${idx(book,r.chapter) ? btn('chapter',chapterLabel(book,r.chapter),'file','subtle',idattr(r.chapter)) : ''}</article>`).join('')}</div>` :
      empty(book.scanned?'本次扫描未发现待核对问题。':'运行扫描，列出可以定位到章节的问题。','shield'));
}
function levelList(book,settingTitle) {
  const header=headingRow(settingTitle || '力量体系阶梯','从低到高排列修为境界。',btn('realm','编辑境界','edit','subtle'));
  if (!book.realms.length) return header+empty('暂无境界。','pulse');
  return header+`<div class="panel ladder">${book.realms.toReversed().map((realm,i) =>
    `<div class="ladder-row"><span class="rank">${String(book.realms.length-i).padStart(2,'0')}</span><h3>${e(realm)}</h3>
      <div>${book.characters.filter((c) => c.level === realm).map((c) => btn('edit-entry',c.name,'users','subtle','data-kind="characters" '+idattr(c.id))).join(' ') || '<span class="muted">暂无角色</span>'}</div></div>`).join('')}</div>`;
}
function items(book,settingTitle) {
  const rows=book.items.map((item)=>({
    id:item.id,title:item.name,label:item.kind,tone:'amber',note:item.note,
    details:[
      ['users',e(book.characters.find((person)=>person.id===item.holder)?.name || '无持有人')],
      ['file',idx(book,item.chapter)?btn('chapter',chapterLabel(book,item.chapter),'','link-button',idattr(item.chapter)):'首次出现待定']
    ]
  }));
  return headingRow(settingTitle || '物品与金手指库','追踪法宝、丹药和道具的持有人与首次登场。',add('items','新增物品')) +
    recordCards('items','box',rows,'记录第一件物品。',Boolean(settingTitle));
}
function timeline(book, ui, {settings=false}={}) {
  const list = [...book.events].sort(compareEventDates);
  const title=settings ? '时间线' : '事件时间轴';
  const subplotsById=new Map(book.lore.filter((entry)=>loreSettingSection(entry)==='subplots').map((entry)=>[entry.id,entry.name]));
  const syncBtn=settings?btn('section-sync-outline','从最新大纲同步','spark','subtle',idattr('timeline')+' title="按最新总纲、卷纲与章节同步时间线事件"'):'';
  const statuses=list.map((item)=>eventProgress(book,item));
  const happenedCount=statuses.filter((s)=>s==='已发生').length;
  const pendingCount=statuses.length-happenedCount;
  const sub=settings && list.length
    ? `已发生 ${happenedCount} · 待发生 ${pendingCount} · 绑定章节的事件将随正文写作进度自动更新，也可在编辑中手动锁定。`
    : '按故事内日期排序，绑定章节的事件随正文进度自动判定已发生/待发生。';
  return headingRow(title,sub,syncBtn+add('events','新增事件')) +
    `<div class="panel timeline">${list.map((item,i)=>{
      const place=eventPlace(book,item);
      const status=statuses[i];
      const subplotName=subplotsById.get(item.subplot) || item.pendingRefs?.subplot || '';
      return `<article${!settings && item.id===ui.worldEvent ? ' class="located"' : ''}><time>${e(item.date || '日期待定')}</time><div class="timeline-dot"></div>
        <div><h3>${e(item.title)} ${settings?badge(status,status==='待发生'?'amber':'mint'):''}${subplotName?badge('支线 · '+subplotName,'blue'):''}</h3>
        <p>${e(item.note)}</p><div class="record-meta">
        ${!settings && place ? btn('world-event',place.name,'pin','link-button',idattr(item.id)+' data-keep-pane aria-pressed="'+(item.id===ui.worldEvent)+'"') : icon('pin',15)+e(place?.name || item.place || '地点未定')}
        ${idx(book,item.chapter)?btn('chapter',chapterLabel(book,item.chapter),'file','link-button',idattr(item.chapter)):(item.pendingRefs?.chapter?`<span class="muted">${icon('file',14)} ${e(item.pendingRefs.chapter)}</span>`:'')}</div></div>
        ${edit('events',item.id,settings?'编辑 '+item.title:'编辑')}</article>`;
    }).join('') || empty('添加事件以建立故事时间轴。','clock')}</div>`;
}
function pace(book) {
  const chapters = book.chapters;
  const w = Math.max(720, chapters.length * 54 + 72);
  const x = (index) => 45 + index * (w - 82) / Math.max(1,chapters.length-1);
  const y = (val) => 198 - val * 16;
  const points = (key) => chapters.map((c,i) => x(i) + ',' + y(c[key])).join(' ');
  const lows = [];
  let first = -1;
  for (let i=0;i<=chapters.length;i++) {
    if (chapters[i] && chapters[i].conflict <= 3 && chapters[i].emotion <= 4) {
      if (first < 0) first = i;
    } else if (first >= 0) {
      if (i-first >= 3) lows.push([first,i-1]);
      first = -1;
    }
  }
  return headingRow('节奏 / 爽点曲线','为各章标注 0–10 分。连续三章冲突 ≤ 3 且情绪 ≤ 4 时提示低谷。') + `<section class="panel pace-panel">
    <div class="legend">${dot('mint')}冲突强度 ${dot('blue')}情绪值 ${dot('amber')}连续低谷</div>
    <div class="chart-scroll"><svg class="pace-chart" viewBox="0 0 ${w} 240" width="${w}" role="img" aria-label="章节冲突强度与情绪值曲线">
      ${[0,2,4,6,8,10].map((n) => `<line x1="38" y1="${y(n)}" x2="${w-22}" y2="${y(n)}" class="chart-guide"/><text x="20" y="${y(n)+4}" text-anchor="end">${n}</text>`).join('')}
      ${lows.map(([start,end]) => `<rect x="${x(start)-16}" y="31" width="${x(end)-x(start)+32}" height="168" fill="#ecb775" opacity=".10"/>`).join('')}
      <polyline points="${points('conflict')}" class="line-mint"/><polyline points="${points('emotion')}" class="line-blue"/>
      ${chapters.map((c,i) => `<circle cx="${x(i)}" cy="${y(c.conflict)}" r="4" class="chart-point mint"/><circle cx="${x(i)}" cy="${y(c.emotion)}" r="4" class="chart-point blue"/><text x="${x(i)}" y="221" text-anchor="middle">${i+1}</text>`).join('')}
    </svg></div>
    ${lows.length ? `<p class="low-note">${icon('warning',16)} 连续低谷 ${lows.map(([a,b]) => '第'+(a+1)+'–'+(b+1)+'章').join('、')}</p>` : ''}
    <div class="table-wrap"><table><thead><tr><th>章节</th><th>冲突强度</th><th>情绪值</th><th>标注</th></tr></thead><tbody>
    ${chapters.map((c) => `<tr><td>${e(chapterLabel(book,c.id))}</td><td>${c.conflict}</td><td>${c.emotion}</td><td>${edit('chapters',c.id)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function foreshadows(book, ui, settingTitle) {
  const list = book.foreshadows.filter((f) => !ui.filter || f.state === ui.filter);
  const syncBtn=settingTitle?btn('section-sync-outline','从最新大纲同步','spark','subtle',idattr('foreshadows')+' title="按最新总纲、卷纲与章节同步伏笔埋设与回收"'):'';
  return headingRow(settingTitle || '伏笔追踪','从埋设章节追踪到计划回收章节。',syncBtn+add('foreshadows','埋下伏笔')) +
    `<div class="filters">${['',...foreshadowStates].map((filter) => btn('filter',filter || '全部','','subtle '+(filter===ui.filter?'active':''),idattr(filter))).join('')}</div>
    <div class="panel table-wrap"><table><thead><tr><th>伏笔</th><th>埋下章节</th><th>状态</th><th>计划回收</th><th>编辑</th></tr></thead><tbody>${list.map((f) =>
      `<tr><td><strong>${e(f.title)}</strong><small>${e(f.note)}</small></td>
      <td>${idx(book,f.plant)?btn('chapter',chapterLabel(book,f.plant),'','link-button',idattr(f.plant)):e(f.pendingRefs?.plant || '待定')}</td>
      <td>${badge(f.state,{未收:'amber',已收:'mint',烂尾:'pink'}[f.state])}</td>
      <td>${idx(book,f.payoff)?btn('chapter',chapterLabel(book,f.payoff),'','link-button',idattr(f.payoff)):e(f.pendingRefs?.payoff || '待定')}</td><td>${edit('foreshadows',f.id)}</td></tr>`).join('') || '<tr><td colspan="5">此状态下暂无伏笔。</td></tr>'}</tbody></table></div>`;
}
function factionCards(book,settingTitle) {
  const header=headingRow(settingTitle || '势力名录','记录阵营的领地、成员和争夺对象。',add('factions','新增势力'));
  const noFactions='添加一个宗门、王朝或其他势力。';
  if (settingTitle) {
    return header + recordCards('factions','flag',book.factions.map((faction)=>({
      id:faction.id,title:faction.name,label:faction.kind,tone:faction.color,note:faction.note,
      details:[
        ...(faction.region ? [['pin',e(faction.region)]] : []),
        ['users',book.characters.filter((person)=>person.faction===faction.name).length+' 位角色']
      ]
    })),noFactions);
  }
  return header + `<div class="cards">${book.factions.map((f) =>
    `<article class="record-card"><div class="record-top">${badge(f.kind,f.color)}${edit('factions',f.id)}</div><h3>${e(f.name)}</h3><p>${e(f.note)}</p>
    <div class="record-meta">${icon('pin',15)}${e(f.region)}</div><div class="record-meta">${icon('users',15)}${book.characters.filter((c) => c.faction===f.name).length} 位角色</div></article>`).join('') || empty(noFactions,'flag')}</div>`;
}
