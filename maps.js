import { e, icon, btn, ib, dot, badge, idattr, tones, idx, chapterLabel, empty, cn, characterAvatar, plain } from './ui.js';
import { compareEventDates, eventPlace, loreSettingSection, plotCanvasCards, plotCanvasLayout, plotBoardNodes, plotBoardReferences,
  plotCardLabel, plotGroups, plotNodeKinds, plotNodeSize, validCharacterAvatar, cleanChapterTitle, characterStatusAtChapter, chapterHasProse } from './data.js';

const glyphs = { chapter:'file', event:'clock', payoff:'flag' };
const nodeWidth = 132;
const nodeHeight = 49;
const relationColors = {
  恋爱:'#c9546b', 夫妻:'#c9546b', 婚约:'#d1657a', 暗恋:'#cf6f8d', 前任:'#b36278', 青梅竹马:'#d9778b', 暧昧拉扯:'#c9546b', 强取豪夺:'#b83e56',
  仇敌:'#c2563a', 宿敌:'#b8452a', 情敌:'#cf6846', 竞争对手:'#c9723c', 利用与被利用:'#a85c48', 监视掌控:'#a64b3b',
  同盟:'#3d6ea8', 挚友:'#4682b4', 交易合作:'#4e789c', 恩人:'#3a879e',
  亲属:'#2e8571', 父子:'#2e8571', 母女:'#2e8571', 兄妹:'#33917b', 姐弟:'#33917b', 师徒:'#278a76', 同门:'#2f9482',
  主仆:'#b57c2e', 上下级:'#b57c2e', 君臣:'#a87028',
  旧识:'#7c5fa3',
  其他:'#6b7d85'
};
const LOVE_TYPES = new Set(['恋爱','夫妻','婚约','暗恋','前任','青梅竹马','暧昧拉扯','强取豪夺']);
const RIVAL_TYPES = new Set(['仇敌','宿敌','情敌','竞争对手','利用与被利用','监视掌控']);
const relationTone = (type) => {
  const t = String(type || '');
  if (LOVE_TYPES.has(t) || /爱|恋|婚|妻|夫|情|暧昧|白月光|竹马/.test(t)) return 'pink';
  if (RIVAL_TYPES.has(t) || /仇|敌|杀|恨|反目|囚|控制|利用|对立|死敌|主|仆|君|臣|下属|上级/.test(t)) return 'amber';
  if (/父|母|兄|弟|姐|妹|师|徒|亲|族|门|叔|姑|舅/.test(t)) return 'mint';
  return 'blue';
};
const edgeColor = (type) => {
  if (relationColors[type]) return relationColors[type];
  const t = String(type || '');
  if (/爱|恋|婚|妻|夫|情|暧昧|白月光|竹马/.test(t)) return '#c9546b';
  if (/仇|敌|杀|恨|反目|囚|控制|利用|对立|死敌/.test(t)) return '#c2563a';
  if (/主|仆|君|臣|下属|上级|雇|奴/.test(t)) return '#b57c2e';
  if (/父|母|兄|弟|姐|妹|师|徒|亲|族|门|叔|姑|舅/.test(t)) return '#2e8571';
  if (/盟|友|恩|合作|搭档|伙伴|结拜/.test(t)) return '#3d6ea8';
  return '#4f7c99';
};
const edit = (kind, id) => btn('edit-entry','编辑','edit','subtle','data-kind="'+kind+'" '+idattr(id));
const add = (kind, label) => btn('edit-entry',label,'plus','primary','data-kind="'+kind+'"');
const lowBound = (value, low, high) => Math.max(low, Math.min(high, value));

function plotData(book) {
  const chapterNodes = book.chapters.map((ch,i) => ({
    key: ch.id, id: ch.id, kind: 'chapter', title: ch.title, text: ch.outline, info: '第' + cn(i+1) + '章',
    x: 26 + (Math.floor(i / 7) % 2 ? 6 - i % 7 : i % 7) * 155,
    y: 254 + Math.floor(i / 7) * 280 + (i % 3 === 1 ? -17 : i % 3 === 2 ? 19 : 0)
  }));
  const chaptersById=new Map(chapterNodes.map((node)=>[node.key,node]));
  const events = book.events.map((event,i) => {
    const ch = chaptersById.get(event.chapter);
    return { key:'event:' + event.id, id:event.id, kind:'event', title:event.title, text:event.note, info:event.date || '日期待定',
      chapter:ch?.key, x:ch ? Math.min(980,ch.x + (i%2===0 ? 37 : -35)) : 26+(i%7)*155, y:ch ? ch.y - 123 - (i%2)*28 : 16 };
  });
  const payoffs = book.foreshadows.map((f,i) => {
    const ch = chaptersById.get(f.plant);
    return { key:'payoff:' + f.id, id:f.id, kind:'payoff', title:f.title, text:f.note, info:'伏笔 · ' + f.state,
      chapter:ch?.key, payoff:f.payoff, x:ch ? Math.min(975,ch.x + (i % 2 === 0 ? 17 : -4)) : 26+(i%7)*155,
      y:ch ? ch.y + 104 + (i%2)*26 : 85 };
  });
  const nodes = chapterNodes.map((node) => Object.assign(node,book.plotPositions?.[node.key]));
  for (const node of [...events,...payoffs]) {
    const saved = book.plotPositions?.[node.key];
    if (saved) Object.assign(node,saved);
    else placeBranch(node,nodes);
    nodes.push(node);
  }
  const edges = chapterNodes.slice(1).map((node,i) => ({ from:chapterNodes[i].key, to:node.key, kind:'main' }));
  events.filter((node)=>node.chapter).forEach((node) => edges.push({ from:node.chapter, to:node.key, kind:'branch' }));
  payoffs.forEach((node) => {
    if (node.chapter) edges.push({ from:node.chapter, to:node.key, kind:'seed' });
    if (idx(book,node.payoff)) edges.push({ from:node.key, to:node.payoff, kind:'seed' });
  });
  const nodeKeys = new Set(nodes.map((node) => node.key));
  (book.plotLinks || []).filter((link) => nodeKeys.has(link.from) && nodeKeys.has(link.to))
    .forEach((link) => edges.push({ ...link, kind:'branch' }));
  return { nodes, edges };
}
function placeBranch(node, existing) {
  const top = Math.max(16,node.y);
  const spacing = nodeHeight + 12;
  const offsets = [0,-145,145,-290,290];
  for (let row=0; ;row++) {
    const y = top + row * spacing;
    for (const offset of offsets) {
      const x = node.x + offset;
      if (x < 8 || x > 980) continue;
      const overlap = existing.some((other) => Math.abs(x-other.x) < nodeWidth+6 && Math.abs(y-other.y) < nodeHeight+6);
      if (!overlap) { Object.assign(node,{x,y}); return; }
    }
  }
}
function plotEdge(from,to) {
  const halfWidth=(node)=>(node.width ?? nodeWidth)/2;
  const halfHeight=(node)=>(node.height ?? nodeHeight)/2;
  const cx = (node) => node.x + halfWidth(node);
  const cy = (node) => node.y + halfHeight(node);
  if (Math.abs(cx(from)-cx(to)) > Math.abs(cy(from)-cy(to)) * 1.15) {
    const dir = Math.sign(cx(to)-cx(from)) || 1;
    const start = cx(from) + dir * halfWidth(from);
    const end = cx(to) - dir * halfWidth(to);
    const bend = Math.max(15,Math.min(105,Math.abs(start-end)*.42)) * dir;
    return `M ${start} ${cy(from)} C ${start+bend} ${cy(from)}, ${end-bend} ${cy(to)}, ${end} ${cy(to)}`;
  }
  const dir = Math.sign(cy(to)-cy(from)) || 1;
  const start = cy(from) + dir * halfHeight(from);
  const end = cy(to) - dir * halfHeight(to);
  const bend = Math.max(18,Math.min(85,Math.abs(start-end)*.45)) * dir;
  return `M ${cx(from)} ${start} C ${cx(from)} ${start+bend}, ${cx(to)} ${end-bend}, ${cx(to)} ${end}`;
}
export function plotMap(book, ui, {settings=false}={}) {
  const {nodes,edges} = plotData(book);
  const selected = nodes.find((node) => node.key === ui.plotNode) || nodes.find((node) => node.key === book.activeChapter) || nodes[0];
  const activeEdges = edges.filter((edge) => edge.from === selected?.key || edge.to === selected?.key);
  const connected = new Set(activeEdges.flatMap((edge) => [edge.from,edge.to]));
  const locatedEvent = selected?.kind === 'event' && book.events.find((event) => event.id === selected.id);
  const width = Math.max(1130, ...nodes.map((node) => node.x + nodeWidth + 24));
  const height = Math.max(520, ...nodes.map((node) => node.y + nodeHeight + 30));
  return `<section class="panel graph-panel">
    <div class="graph-toolbar"><div><h2>${settings?'情节脉络':'剧情画布'}</h2><span>${nodes.length} 个节点 <i>·</i> ${edges.length} 条连线</span></div><div class="actions">${btn('edit-entry','添加连线','link','subtle','data-kind="plotLinks" '+(nodes.length<2?'disabled':''))}${add('events','新增事件')}</div></div>
    <div class="graph-split"><div class="plot-viewport canvas-grid" aria-label="剧情节点画布">
      <div class="plot-scene" data-width="${width}" data-height="${height}" style="width:${width}px;height:${height}px">
        <svg class="plot-edges" width="${width}" height="${height}" aria-hidden="true">
        <defs>${[['main','mint'],['branch','blue'],['seed','amber']].map(([name,tone]) => `<marker id="arrow-${name}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="${tones[tone]}"/></marker>`).join('')}</defs>
        ${edges.map((edge) => {
          const from = nodes.find((node) => node.key === edge.from);
          const to = nodes.find((node) => node.key === edge.to);
          if (!from || !to) return '';
          return `<path data-from="${e(from.key)}" data-to="${e(to.key)}" d="${plotEdge(from,to)}" class="edge-${edge.kind} ${activeEdges.includes(edge)?'highlighted':''}" marker-end="url(#arrow-${edge.kind})"/>`;
        }).join('')}</svg>
        ${nodes.map((node) => `<button class="plot-node ${node.kind} ${node===selected?'chosen':connected.has(node.key)?'linked':''}" type="button" data-action="plot-node" ${idattr(node.key)} style="left:${node.x}px;top:${node.y}px" aria-pressed="${node===selected}" title="${e(node.title)}">
          <span class="node-symbol">${icon(glyphs[node.kind],15)}</span><span><small>${e(node.info)}</small><strong>${e(node.title)}</strong></span>
        </button>`).join('')}
      </div>
      <div class="canvas-legend legend">${dot('mint')} 主线 ${dot('blue')} 支线 / 事件 ${dot('amber')} 伏笔回收</div>
      <div class="zoom-tools">${ib('zoom','缩小','minus',idattr('out'))}<output id="zoom-label">100%</output>${ib('zoom','放大','plus',idattr('in'))}${ib('zoom','适应画布','expand',idattr('fit'))}</div>
    </div><aside class="graph-inspector">
      ${selected ? `<span class="rail-icon ${selected.kind==='payoff'?'amber':selected.kind==='event'?'blue':'mint'}">${icon(glyphs[selected.kind],20)}</span>
        <small>${e(selected.info)}</small><h3>${e(selected.title)}</h3><p>${e(selected.text || '尚未填写说明。')}</p>
        <div class="actions">${edit({chapter:'chapters',event:'events',payoff:'foreshadows'}[selected.kind],selected.id)}
        ${!settings && locatedEvent && eventPlace(book,locatedEvent) ? btn('world-event','地图定位','pin','subtle',idattr(locatedEvent.id)+' data-keep-pane') : ''}
        ${selected.chapter || selected.kind==='chapter' ? btn('chapter','打开章节','file','subtle',idattr(selected.chapter || selected.id)) : ''}</div>
        <h4>相邻节点</h4><div class="adjacent">${[...connected].filter((key) => key!==selected.key).map((key) =>
          btn('plot-node',nodes.find((node) => node.key===key)?.title || key,'branch','side-link',idattr(key))).join('') || '<p class="muted">暂无连线</p>'}</div>
        ${activeEdges.some((edge) => edge.id) ? `<h4>自定义连线</h4><div class="adjacent">${activeEdges.filter((edge) => edge.id).map((edge) =>
          `<div><span>${e(nodes.find((node)=>node.key===edge.from)?.title)} → ${e(nodes.find((node)=>node.key===edge.to)?.title)}${edge.note ? `<small>${e(edge.note)}</small>`:''}</span>${edit('plotLinks',edge.id)}</div>`).join('')}</div>` : ''}` : empty('新建章节以开始。','branch')}
    </aside></div>
    <div class="graph-footer">${icon('grip',15)} 拖动画布平移 · 拖动节点布局 · 滚轮缩放</div>
  </section>`;
}

export function freePlotMap(book,ui) {
  const cards=plotCanvasCards(book), layout=plotCanvasLayout(cards);
  const nodes=new Map(cards.map((card)=>[card.key,{...card,...(book.plotPositions?.[card.key] || layout[card.key]),
    ...plotNodeSize}]));
  const groups=plotGroups(book);
  const edges=(book.plotLinks || []).filter((edge)=>edge && nodes.has(edge.from) && nodes.has(edge.to));
  const selected=nodes.get(ui.plotNode);
  const available=plotBoardNodes(book).length>nodes.size;
  return `<section class="plot-map-page">
    <header class="map-toolbar plot-map-toolbar"><div class="map-title"><h1>剧情地图</h1><span>${nodes.size} 个节点 · ${edges.length} 条连线${groups.length?' · '+groups.length+' 个分组':''}</span></div>
      <div class="actions">${btn('plot-board-ai','AI 编排','spark','subtle')}
        ${btn('plot-group-edit','新建分组','folder','subtle')}
        ${btn('plot-map-add','加入已有节点','layers','subtle',available?'':'disabled')}
        ${btn('plot-map-create','新建节点','plus','primary')}
        ${btn('map-fullscreen',ui.mapFullscreen?'退出全屏':'全屏','expand','subtle','aria-pressed="'+ui.mapFullscreen+'"')}</div></header>
    <div class="plot-viewport plot-viewport-free canvas-grid" aria-label="剧情地图画布" tabindex="0">
      <div class="plot-scene">
        ${groups.map((group)=>plotGroupFrame(group,nodes)).join('')}
        <svg class="plot-edges" width="1" height="1" aria-hidden="true">
          <defs><marker id="free-plot-arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>
          ${edges.map(({id,from,to})=>`<path class="free-plot-edge${selected && (from===selected.key||to===selected.key)?' highlighted':''}"
            data-from="${e(from)}" data-to="${e(to)}" data-action="edit-entry" data-kind="plotLinks" ${idattr(id)}
            d="${plotEdge(nodes.get(from),nodes.get(to))}" marker-end="url(#free-plot-arrow)"/>`).join('')}
          <path class="free-plot-preview" marker-end="url(#free-plot-arrow)"/>
        </svg>
        ${[...nodes.values()].map((card)=>`<article class="plot-node free-plot-node plot-tone-${plotNodeKinds[card.kind].tone} ${card===selected?'chosen':''}"
          ${idattr(card.key)} style="left:${card.x}px;top:${card.y}px">
          <button class="plot-node-face" type="button" data-action="plot-node" ${idattr(card.key)} title="${e(card.title)}" aria-pressed="${card===selected}">
            <span class="node-symbol">${icon(plotNodeKinds[card.kind].icon,17)}</span><span><small>${e(plotCardLabel(card))}</small><strong>${e(card.title)}</strong></span>
          </button>
          <button class="plot-link-handle" type="button" data-action="plot-board-connect" ${idattr(card.key)}
            aria-label="从 ${e(card.title)} 添加连线" title="拖到另一个节点连线">${icon('link',14)}</button>
        </article>`).join('')}
      </div>
      ${!nodes.size && !groups.length?`<div class="plot-map-empty"><p>添加剧情所用的章节、人物或其他素材。</p>
        ${btn('plot-map-create','新建节点','plus','subtle')}</div>`:''}
      ${selected?freePlotDetails(book,selected,nodes,edges,groups):''}
      <p class="map-help plot-map-help">拖动空白平移 · 滚轮缩放 · 拖动节点边缘连线</p>
      <div class="zoom-tools">${ib('zoom','缩小','minus',idattr('out'))}<output id="zoom-label">100%</output>
        ${ib('zoom','放大','plus',idattr('in'))}${ib('zoom','查看全图','expand',idattr('fit'))}</div>
    </div></section>`;
}
function plotGroupFrame(group,nodes) {
  const count=new Set(group.members.filter((key)=>nodes.has(key))).size;
  return `<section class="plot-group plot-tone-${group.color}" data-id="${e(group.id)}"
    style="left:${group.x}px;top:${group.y}px;width:${group.width}px;height:${group.height}px" aria-label="${e(group.title)}">
    <header class="plot-group-header" data-plot-group-handle>${icon('folder',16)}<h2 title="${e(group.title)}">${e(group.title)}</h2>
      <small>${count} 个节点</small>${ib('plot-map-create','在此分组新建节点','plus','data-group="'+e(group.id)+'"')}
      ${ib('plot-group-edit','编辑分组 '+group.title,'edit',idattr(group.id))}</header>
    ${count?'':'<p class="plot-group-empty">拖入节点，或在分组中新建</p>'}
    <span class="plot-group-resize" data-plot-group-resize title="拖动调整大小" aria-hidden="true"></span>
  </section>`;
}
function freePlotDetails(book,selected,nodes,edges,groups) {
  const adjacent=edges.filter((edge)=>edge.from===selected.key || edge.to===selected.key);
  const references=new Map(plotBoardReferences(book).map((entry)=>[entry.key,entry]));
  const attachments=(selected.refs || []).map((key)=>references.get(key)).filter(Boolean);
  return `<aside class="plot-floating-details graph-inspector" aria-label="剧情节点详情">
    <header><h3>${e(selected.title)}</h3>${ib('plot-map-dismiss','关闭节点详情','close')}</header>
    ${selected.note?`<p>${e(selected.note)}</p>`:''}
    <div class="actions">${edit(selected.kind,selected.id)}
      ${selected.chapter?btn('chapter','打开章节','file','subtle',idattr(selected.chapter)):''}
      ${btn('plot-board-connect','添加连线','link','subtle',idattr(selected.key)+(nodes.size<2 && plotBoardNodes(book).length<2?' disabled':''))}</div>
    ${groups.length?`<label class="plot-node-group"><span>分组</span><select data-plot-group-node="${e(selected.key)}">
      <option value="">未分组</option>${groups.map(({id,title,members})=>`<option value="${e(id)}"${members.includes(selected.key)?' selected':''}>${e(title)}</option>`).join('')}</select></label>`:''}
    ${attachments.length?`<h4>关联素材</h4><div class="adjacent">${attachments.map((entry)=>
      btn('edit-entry',entry.title,'','side-link','data-kind="'+entry.kind+'" '+idattr(entry.id))).join('')}</div>`:''}
    ${adjacent.length?`<h4>剧情连线</h4><div class="adjacent">${adjacent.map((edge)=>{
      const outgoing=edge.from===selected.key, other=nodes.get(outgoing?edge.to:edge.from);
      return `<div>${btn('plot-map-focus',other.title,'','side-link',idattr(other.key))}
        <small>${outgoing?'指向':'来自'}</small>${ib('edit-entry','编辑连线','edit','data-kind="plotLinks" '+idattr(edge.id))}</div>
        ${edge.note?`<p>${e(edge.note)}</p>`:''}`;
    }).join('')}</div>`:''}
  </aside>`;
}

export function movePlotNode(element, x, y) {
  movePlotNodes(element.closest('.plot-scene'),[{node:element,x,y}]);
}
export function movePlotNodes(scene,moves) {
  if (!moves.length) return;
  const moved=new Set();
  for (const {node,x,y} of moves) {
    node.style.left=x+'px';
    node.style.top=y+'px';
    moved.add(node.dataset.id);
  }
  const nodes = new Map([...scene.querySelectorAll('.plot-node')].map((node) => [node.dataset.id,
    {x:node.offsetLeft,y:node.offsetTop,width:node.offsetWidth,height:node.offsetHeight}]));
  for (const path of scene.querySelectorAll('path[data-from]')) {
    if (moved.has(path.dataset.from) || moved.has(path.dataset.to)) {
      path.setAttribute('d',plotEdge(nodes.get(path.dataset.from),nodes.get(path.dataset.to)));
    }
  }
}

function sealChars(name) {
  const clean=(name || '').trim();
  if (!clean) return '人';
  if (/BOSS/i.test(clean)) return 'BOSS';
  if (clean.length<=2) return clean;
  const stripped=clean.replace(/^(?:当朝|前朝|大|老|小)/,'');
  if (stripped.length===2) return stripped;
  if (clean.length===3) return clean.slice(1);
  return stripped.slice(0,2) || clean.slice(0,2);
}
function isFemaleLead(person) {
  return /(?:^|[·・\/、，,\s])(?:核心)?(?:双)?(?:主角[·・]?)?女主(?:角)?(?=$|[·・\/、，,\s])/.test((person.role || '').trim());
}
function isMaleLead(person) {
  return /(?:^|[·・\/、，,\s])(?:核心)?(?:双)?(?:主角[·・]?)?男主(?:角)?(?=$|[·・\/、，,\s])/.test((person.role || '').trim());
}
function isLeadCharacter(person) {
  return isFemaleLead(person) || isMaleLead(person) || /(?:^|[·・\/、，,\s])(?:核心)?主角(?=$|[·・\/、，,\s])/.test((person.role || '').trim());
}
function shortRole(person) {
  const raw=(person.role || '').trim();
  if (!raw) return '';
  if (isFemaleLead(person)) return '女主';
  if (isMaleLead(person)) return '男主';
  if (/终极反派|大反派|BOSS/i.test(raw)) return '终极反派';
  const parts=raw.split(/[\/、，,]+/).map((s)=>s.trim()).filter(Boolean);
  const meaningful=parts.find((s)=>!/^(?:男主|女主)(?:嫡系|侧|直系)/.test(s)) || parts[0] || raw;
  const cleaned=meaningful.replace(/^(?:男主|女主)(?:侧|直系|嫡系)?/,'').replace(/→.*$/,'').trim() || meaningful;
  return cleaned.length>6?cleaned.slice(0,6):cleaned;
}
function characterAccent(person) {
  if (person.color && person.color!=='mint' && tones[person.color]) return tones[person.color];
  if (isFemaleLead(person)) return '#c85a6e';
  if (isMaleLead(person)) return '#1f8372';
  const meta=`${person.name || ''} ${person.role || ''} ${person.faction || ''}`;
  if (/反派|BOSS|遗部/i.test(meta)) return '#b94a38';
  if (/皇帝|太子|储君|东宫|朝廷|文官|武将|侯府|郎中|编修|官/.test(meta)) return '#3d6ba6';
  if (/亲属|外公|母|父|密友|闺|夫人/.test(meta)) return '#b57e2e';
  if (/船团|海岛|谋士|武跟班|管事/.test(meta)) return '#2d8272';
  return '#6d5c9e';
}
function characterRadius(person, degree, maxDegree, isSelected) {
  const lead=isLeadCharacter(person);
  const major=lead || degree>=Math.max(3,Math.ceil(maxDegree*0.5)) || /反派|BOSS|皇帝|太子|外公|首领/i.test(person.role || '');
  const base=lead?26:major?22:19;
  return isSelected?base+3:base;
}
function simulate(people, edges) {
  const n=people.length;
  const W=1000, H=580, cx=W/2, cy=H/2;
  const degree=new Map(people.map((c)=>[c.id,0]));
  const adj=new Map(people.map((c)=>[c.id,new Set()]));
  for (const edge of edges) {
    if (!adj.has(edge.from) || !adj.has(edge.to) || edge.from===edge.to) continue;
    adj.get(edge.from).add(edge.to);
    adj.get(edge.to).add(edge.from);
    degree.set(edge.from,(degree.get(edge.from) || 0)+1);
    degree.set(edge.to,(degree.get(edge.to) || 0)+1);
  }
  const ranked=[...people].sort((a,b)=>{
    const sa=(isLeadCharacter(a)?100:0)+(degree.get(a.id) || 0);
    const sb=(isLeadCharacter(b)?100:0)+(degree.get(b.id) || 0);
    return sb-sa;
  });
  const coords=new Map();
  const anchored=new Set();
  const dualHub=n>=4 && ranked.length>=2 && (degree.get(ranked[0].id) || 0)>=2 && (degree.get(ranked[1].id) || 0)>=2;
  if (dualHub) {
    let hubA=ranked[0], hubB=ranked[1];
    if (isMaleLead(hubA) && isFemaleLead(hubB)) [hubA,hubB]=[hubB,hubA];
    const ax=368, bx=632, hy=292;
    coords.set(hubA.id,{x:ax,y:hy});
    coords.set(hubB.id,{x:bx,y:hy});
    anchored.add(hubA.id);
    anchored.add(hubB.id);
    const shared=[], leftGroup=[], rightGroup=[], others=[];
    for (const c of ranked.slice(2)) {
      const toA=adj.get(c.id)?.has(hubA.id);
      const toB=adj.get(c.id)?.has(hubB.id);
      if (toA && toB) shared.push(c);
      else if (toA) leftGroup.push(c);
      else if (toB) rightGroup.push(c);
      else others.push(c);
    }
    // Bridge characters gracefully placed along top/bottom central arch (never blocking hubA-hubB line)
    const topShared=shared.filter((_,i)=>i%2===0);
    const botShared=shared.filter((_,i)=>i%2===1);
    topShared.forEach((c,i)=>{
      const span=Math.min(220,(topShared.length-1)*130);
      const x=topShared.length===1?cx:cx-span/2+(span*i)/(topShared.length-1);
      coords.set(c.id,{x,y:106+(topShared.length>2 && i%2?18:0)});
    });
    botShared.forEach((c,i)=>{
      const span=Math.min(220,(botShared.length-1)*130);
      const x=botShared.length===1?cx:cx-span/2+(span*i)/(botShared.length-1);
      coords.set(c.id,{x,y:474-(botShared.length>2 && i%2?18:0)});
    });
    const placeArc=(list,ox,oy,startDeg,endDeg,rx,ry)=>{
      const len=list.length;
      list.forEach((c,i)=>{
        const t=len===1?0.5:i/(len-1);
        const rad=((startDeg+(endDeg-startDeg)*t)*Math.PI)/180;
        const ring=len>8 && i%2===1?1.14:1;
        coords.set(c.id,{x:ox+Math.cos(rad)*rx*ring,y:oy+Math.sin(rad)*ry*ring});
      });
    };
    placeArc(leftGroup,ax,hy,110,250,256,214);
    placeArc(rightGroup,bx,hy,-70,70,256,214);
    others.forEach((c,i)=>{
      const angle=(i*2*Math.PI)/Math.max(1,others.length)-Math.PI/2;
      coords.set(c.id,{x:cx+Math.cos(angle)*390,y:cy+Math.sin(angle)*225});
    });
  } else if (n===1) {
    coords.set(ranked[0].id,{x:cx,y:cy});
  } else {
    coords.set(ranked[0].id,{x:cx,y:cy});
    anchored.add(ranked[0].id);
    const rest=ranked.slice(1);
    rest.forEach((c,i)=>{
      const angle=(i*2*Math.PI)/rest.length-Math.PI/2;
      const rx=Math.min(350,150+rest.length*22), ry=Math.min(205,110+rest.length*14);
      coords.set(c.id,{x:cx+Math.cos(angle)*rx,y:cy+Math.sin(angle)*ry});
    });
  }
  const nodes=people.map((c)=>({...c,...(coords.get(c.id) || {x:cx,y:cy}),degree:degree.get(c.id) || 0}));
  // Gentle collision-separation pass so no nodes or name plaques overlap
  const minDist=116;
  for (let step=0; step<45; step++) {
    for (let i=0; i<nodes.length; i++) for (let j=i+1; j<nodes.length; j++) {
      const a=nodes[i], b=nodes[j], dx=b.x-a.x, dy=b.y-a.y;
      const d=Math.max(1,Math.hypot(dx,dy));
      if (d<minDist) {
        const push=(minDist-d)*0.32;
        const ux=dx/d, uy=dy/d;
        if (!anchored.has(a.id)) { a.x-=ux*push; a.y-=uy*push; }
        if (!anchored.has(b.id)) { b.x+=ux*push; b.y+=uy*push; }
      }
    }
    for (const node of nodes) {
      node.x=lowBound(node.x,82,W-82);
      node.y=lowBound(node.y,68,H-78);
    }
  }
  return new Map(nodes.map((node)=>[node.id,node]));
}
function relationCurve(from,to,rA=22,rB=22,bend=0,t=0.5) {
  const dx=to.x-from.x, dy=to.y-from.y;
  const dist=Math.max(1,Math.hypot(dx,dy));
  const ux=dx/dist, uy=dy/dist;
  const trimA=Math.min(rA+5,dist*0.32), trimB=Math.min(rB+5,dist*0.32);
  const sx=from.x+ux*trimA, sy=from.y+uy*trimA;
  const ex=to.x-ux*trimB, ey=to.y-uy*trimB;
  const mx=(sx+ex)/2, my=(sy+ey)/2;
  const cx=mx-uy*bend, cy=my+ux*bend;
  const omt=1-t;
  const bx=omt*omt*sx+2*omt*t*cx+t*t*ex;
  const by=omt*omt*sy+2*omt*t*cy+t*t*ey;
  return {
    d:`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    sx,sy,ex,ey,bx,by
  };
}
function worldLoreEntries(book) {
  return (book.lore || []).filter((entry)=>entry.note?.trim() && !['命名规则','基本信息','未分段原文'].includes(entry.name) &&
    ['worldview','core'].includes(loreSettingSection(entry)));
}
export function mapBackgroundReadiness(book, kind) {
  const lore=worldLoreEntries(book);
  if (kind==='world') {
    const hasPlaces=(book.places || []).length>0;
    const hasFactions=(book.factions || []).length>0;
    if (!lore.length && !hasPlaces && !hasFactions) {
      return {ready:false,missing:'请先补充「世界观设定」「地理地图」或「势力阵营」信息，再生成专属世界地图背景。',targetSection:'worldview'};
    }
    return {ready:true,missing:'',targetSection:'places'};
  }
  const hasCharacters=(book.characters || []).length>0;
  if (!hasCharacters) {
    return {ready:false,missing:'请先补充「角色管理」与世界观信息，再生成专属人物地图背景。',targetSection:'characters'};
  }
  return {ready:true,missing:'',targetSection:'characters'};
}
function visualMotifs(book) {
  const corpus=[
    book.settings?.genre || '',
    book.settings?.style || '',
    ...worldLoreEntries(book).map((entry)=>entry.note || ''),
    ...(book.places || []).map((p)=>`${p.name} ${p.kind} ${p.note || ''}`),
    ...(book.factions || []).map((f)=>`${f.name} ${f.kind} ${f.region || ''} ${f.note || ''}`),
    ...(book.characters || []).map((c)=>`${c.role || ''} ${c.faction || ''} ${c.note || ''}`)
  ].join('\n');
  const rules=[
    [/海|岛|港|湾|潮|礁|舟|船|盐/, '辽阔深邃的海域、错落岛屿、暗礁海岸与云雾港湾'],
    [/山|峰|岭|崖|谷|峡|岳|林/, '层峦叠嶂的群山、幽深峡谷、苍翠林海与缭绕山岚'],
    [/江|河|湖|溪|渡|泽|水|漕/, '蜿蜒奔流的大江水系、静谧湖泽与远方古渡'],
    [/城|京|宫|殿|朝|府|阁|楼|坊/, '错落雅致的古风城郭轮廓、远景亭台楼阁与朦胧灯火'],
    [/漠|沙|戈壁|荒|废土|烬/, '苍茫大漠、风蚀荒原与苍凉遗迹轮廓'],
    [/雪|冰|寒|霜|冬|北境/, '皑皑雪峰、寒雾松林与清冽冷光'],
    [/星|月|夜|幽|秘境|灵|仙|云/, '缥缈云海、微光星穹与神秘空灵的天光层次'],
    [/都市|霓虹|赛博|科技|星际|机甲|大厦/, '现代或未来都市天际线、雨雾光晕与纵深建筑剪影']
  ];
  const matched=rules.filter(([re])=>re.test(corpus)).map(([,desc])=>desc);
  if (!matched.length) matched.push('开阔秀丽的山川河岳、远近云雾与自然地貌层次');
  return matched.slice(0,4).join('；');
}
const noTextDirective='画面中绝对不能出现任何文字、汉字、英文、字母、数字、书名、地名标签、印章、图例、指南针、边框或水印。pure scenic illustration only, strictly no text, no Chinese characters, no words, no letters, no labels, no map legend, no calligraphy, no seal, no watermark, no typography.';
export function analyzeWorldMap(book) {
  const places = book.places || [];
  const factions = book.factions || [];
  const corpus = [
    book.settings?.genre || '',
    ...worldLoreEntries(book).map((entry) => entry.note || ''),
    ...places.map((p) => `${p.name} ${p.kind} ${p.note || ''}`),
    ...factions.map((f) => `${f.name} ${f.region || ''} ${f.note || ''}`)
  ].join('\n');
  const seaScore = (corpus.match(/海|岛|港|湾|礁|潮|舟|船|滨海|码头|海域/g) || []).length;
  const landScore = (corpus.match(/京|城|朝|府|衙|官道|县|山|宗|原|谷|镇|村/g) || []).length;
  const urbanScore = (corpus.match(/大厦|地铁|CBD|科技|赛博|学院|街区|霓虹|公寓|公司|都市/g) || []).length;
  const desertScore = (corpus.match(/大漠|戈壁|沙海|废土|荒原|关隘|绿洲|黄沙/g) || []).length;

  let type = 'continent_realm';
  let label = '九州山河图';
  let desc = '内陆山川、城郭平原与边疆秘境分布';
  if (urbanScore >= 6 && urbanScore > seaScore) {
    type = 'urban_metro'; label = '都市城区图'; desc = '核心城区、功能板块与周边地标分布';
  } else if (desertScore >= 6 && desertScore > seaScore) {
    type = 'desert_frontier'; label = '大漠边塞图'; desc = '关隘绿洲、古道与荒原遗迹分布';
  } else if (seaScore >= 6 && landScore >= 4) {
    type = 'archipelago_coast'; label = '海陆群岛图'; desc = '西/北内陆帝京与官道，东/南滨海港湾与群岛秘境';
  } else if (seaScore >= 6) {
    type = 'sea_islands'; label = '沧溟海域图'; desc = '主岛、近海群岛与远海秘境海域分布';
  }
  const regionCount = places.filter((p) => p.kind === '地区').length;
  const townCount = places.filter((p) => p.kind === '城镇').length;
  const landmarkCount = places.filter((p) => p.kind === '地标').length;
  return { type, label, desc, regionCount, townCount, landmarkCount, total: places.length };
}

function classifyPlaceZone(place, mapType, allPlaces) {
  const parent = allPlaces.find((p) => p.id === place.parent);
  const nameText = `${place.name || ''} ${parent?.name || ''}`;
  const fullText = `${nameText} ${place.note || ''}`;
  const match = (re) => re.test(nameText) || (!/滨海|县城|县衙|官道|京城|帝京|朝堂|官宅/.test(nameText) && re.test(fullText));
  if (mapType === 'archipelago_coast') {
    if (match(/远海|宝藏|深海|海外大岛|化外|二当家所占/)) return 'far_sea';
    if (match(/滨海|码头|港|县令|县衙|县城|城郊/)) return 'coast';
    if (match(/官道|驿站|渡口|深山|密林/)) return 'road';
    if (match(/京|帝|朝堂|官宅|侯府|翰林|礼部|海防|沈府|苏府|苏家新宅|宫|东宫/)) return 'inland';
    if (match(/黑潮|观星岛|风暴|近海|岛|礁|落日滩|水潭|树屋|石屋|控海|内宅|巡防|海边秘林/)) return 'near_sea';
    return place.kind === '地区' ? 'near_sea' : 'coast';
  }
  if (mapType === 'sea_islands') {
    if (match(/远海|秘境|深海|外海|宝藏/)) return 'far_sea';
    if (match(/港|湾|码头|主岛/)) return 'coast';
    return 'near_sea';
  }
  if (mapType === 'urban_metro') {
    if (match(/中心|CBD|大厦|总部|市中心/)) return 'inland';
    if (match(/港|海|江|河|桥/)) return 'coast';
    if (match(/郊|山|区|园|校/)) return 'road';
    return 'near_sea';
  }
  if (match(/东|海|岛|港|湾|雾海/)) return 'near_sea';
  if (match(/秘境|归墟|远|极|深渊/)) return 'far_sea';
  if (match(/北|山|崖|峰|宗|雪|松|剑/)) return 'inland';
  if (match(/南|谷|林|学宫|镇|溪/)) return 'coast';
  return 'road';
}

const ZONE_BOXES = {
  archipelago_coast: {
    inland:   { x0: 11, x1: 31, y0: 14, y1: 42 },
    road:     { x0: 28, x1: 46, y0: 36, y1: 56 },
    coast:    { x0: 26, x1: 48, y0: 60, y1: 84 },
    near_sea: { x0: 56, x1: 75, y0: 30, y1: 72 },
    far_sea:  { x0: 78, x1: 91, y0: 18, y1: 82 }
  },
  sea_islands: {
    inland:   { x0: 14, x1: 32, y0: 20, y1: 50 },
    road:     { x0: 36, x1: 56, y0: 24, y1: 68 },
    coast:    { x0: 20, x1: 44, y0: 52, y1: 80 },
    near_sea: { x0: 48, x1: 74, y0: 24, y1: 76 },
    far_sea:  { x0: 76, x1: 90, y0: 20, y1: 80 }
  },
  continent_realm: {
    inland:   { x0: 16, x1: 46, y0: 14, y1: 36 },
    road:     { x0: 34, x1: 66, y0: 36, y1: 60 },
    coast:    { x0: 18, x1: 52, y0: 62, y1: 84 },
    near_sea: { x0: 66, x1: 88, y0: 24, y1: 76 },
    far_sea:  { x0: 76, x1: 92, y0: 16, y1: 84 }
  },
  urban_metro: {
    inland:   { x0: 34, x1: 66, y0: 30, y1: 58 },
    road:     { x0: 14, x1: 38, y0: 18, y1: 54 },
    coast:    { x0: 58, x1: 88, y0: 52, y1: 84 },
    near_sea: { x0: 60, x1: 88, y0: 16, y1: 50 },
    far_sea:  { x0: 14, x1: 42, y0: 60, y1: 84 }
  },
  desert_frontier: {
    inland:   { x0: 12, x1: 36, y0: 18, y1: 50 },
    road:     { x0: 36, x1: 64, y0: 32, y1: 62 },
    coast:    { x0: 18, x1: 46, y0: 58, y1: 84 },
    near_sea: { x0: 62, x1: 88, y0: 20, y1: 64 },
    far_sea:  { x0: 66, x1: 90, y0: 58, y1: 84 }
  }
};

export function computeAccuratePlaceLayout(book) {
  const places = (book.places || []).map((p) => ({ ...p }));
  if (!places.length) return { places, factions: (book.factions || []).map((f) => ({ ...f })), analysis: analyzeWorldMap(book) };
  const analysis = analyzeWorldMap(book);
  const boxes = ZONE_BOXES[analysis.type] || ZONE_BOXES.continent_realm;
  const byId = new Map(places.map((p) => [p.id, p]));
  const roots = places.filter((p) => !p.parent || !byId.has(p.parent));
  const childrenByParent = new Map();
  for (const p of places) {
    if (p.parent && byId.has(p.parent)) {
      if (!childrenByParent.has(p.parent)) childrenByParent.set(p.parent, []);
      childrenByParent.get(p.parent).push(p);
    }
  }
  // Place roots into their semantic geographic zones
  const zoneBuckets = new Map();
  for (const r of roots) {
    const z = classifyPlaceZone(r, analysis.type, places);
    if (!zoneBuckets.has(z)) zoneBuckets.set(z, []);
    zoneBuckets.get(z).push(r);
  }
  for (const [z, list] of zoneBuckets.entries()) {
    const box = boxes[z] || boxes.road;
    const cols = Math.max(1, Math.ceil(Math.sqrt(list.length * ((box.x1 - box.x0) / Math.max(1, box.y1 - box.y0)))));
    const rows = Math.max(1, Math.ceil(list.length / cols));
    list.forEach((p, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const tx = cols === 1 ? 0.5 : col / (cols - 1);
      const ty = rows === 1 ? 0.5 : row / (rows - 1);
      p.x = Number((box.x0 + (box.x1 - box.x0) * (0.12 + tx * 0.76)).toFixed(1));
      p.y = Number((box.y0 + (box.y1 - box.y0) * (0.12 + ty * 0.76)).toFixed(1));
    });
  }
  // Gentle repulsion among root places so none overlap
  for (let step = 0; step < 30; step++) {
    for (let i = 0; i < roots.length; i++) for (let j = i + 1; j < roots.length; j++) {
      const a = roots[i], b = roots[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.max(0.5, Math.hypot(dx, dy));
      const minD = 9.5;
      if (dist < minD) {
        const push = (minD - dist) * 0.35;
        const ux = dx / dist, uy = dy / dist;
        a.x = lowBound(a.x - ux * push, 9, 92);
        a.y = lowBound(a.y - uy * push, 11, 86);
        b.x = lowBound(b.x + ux * push, 9, 92);
        b.y = lowBound(b.y + uy * push, 11, 86);
      }
    }
  }
  // Place children clustered cleanly around their parent region
  for (const [parentId, kids] of childrenByParent.entries()) {
    const parent = byId.get(parentId);
    if (!parent) continue;
    const n = kids.length;
    kids.forEach((child, i) => {
      const angle = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
      const ring = n > 6 && i % 2 === 1 ? 8.2 : 5.6;
      child.x = Number(lowBound(parent.x + Math.cos(angle) * ring * 1.12, 8, 93).toFixed(1));
      child.y = Number(lowBound(parent.y + Math.sin(angle) * ring * 0.92, 10, 88).toFixed(1));
    });
  }
  // Final gentle collision pass among all places (preserving cluster proximity)
  for (let step = 0; step < 18; step++) {
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
      const a = places[i], b = places[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.max(0.3, Math.hypot(dx, dy));
      const sameFamily = a.parent && a.parent === b.parent || a.id === b.parent || b.id === a.parent;
      const minD = sameFamily ? 4.4 : 6.2;
      if (dist < minD) {
        const push = (minD - dist) * 0.3;
        const ux = dx / dist, uy = dy / dist;
        if (a.kind !== '地区') { a.x = lowBound(a.x - ux * push, 7, 93); a.y = lowBound(a.y - uy * push, 9, 88); }
        if (b.kind !== '地区') { b.x = lowBound(b.x + ux * push, 7, 93); b.y = lowBound(b.y + uy * push, 9, 88); }
      }
    }
  }
  for (const p of places) { p.x = Number(p.x.toFixed(1)); p.y = Number(p.y.toFixed(1)); }

  // Align factions to their geographic regions
  const usedByRegion = new Map();
  const factions = (book.factions || []).map((f) => {
    const regName = (f.region || '').trim();
    const hit = places.find((p) => p.name === regName)
      || places.find((p) => regName && (p.name.includes(regName) || regName.includes(p.name)));
    if (!hit) return { ...f };
    const cnt = usedByRegion.get(hit.id) || 0;
    usedByRegion.set(hit.id, cnt + 1);
    const ang = cnt * 1.15;
    const rad = cnt === 0 ? 0 : 4.2 + Math.floor(cnt / 4) * 2.5;
    return {
      ...f,
      x: Number(lowBound(hit.x + Math.cos(ang) * rad, 8, 92).toFixed(1)),
      y: Number(lowBound(hit.y + Math.sin(ang) * rad, 10, 86).toFixed(1))
    };
  });
  return { places, factions, analysis };
}

export function mapBackgroundPrompt(book, kind) {
  const genre=book.settings?.genre || '奇幻';
  const style=book.settings?.style || '';
  const motifs=visualMotifs(book);
  const analysis=analyzeWorldMap(book);
  const eraTone=/仙侠|玄幻|武侠|古风|历史|言情/.test(genre)?'东方青绿山水与工笔厚涂融合的写意美学'
    :/科幻|末世|游戏/.test(genre)?'宏大概念艺术数字绘景质感'
    :/悬疑|都市/.test(genre)?'电影感氛围光影与细腻写实绘景'
    :'精致手绘幻想风景插画质感';
  if (kind==='world') {
    const layoutHint = analysis.type === 'archipelago_coast'
      ? '严格按照左陆右海格局构图：左侧偏上为群山环抱的古风帝京城郭与内陆平原，中左为蜿蜒官道通往中下方的滨海县城与海湾码头，右半部为辽阔深海，中右分布主岛群（黑潮岛与礁石海岸），最右侧远海点缀神秘岛屿与云雾秘境。'
      : analysis.type === 'sea_islands'
      ? '以辽阔深海为底，中部与四周错落分布主岛、礁石港湾与远海迷雾岛屿。'
      : analysis.type === 'urban_metro'
      ? '俯视城市规划光影格局，中心为现代核心城区，外围环绕水系、港区与郊野山林。'
      : analysis.type === 'desert_frontier'
      ? '左西为雄关绿洲与商道，中右为绵延沙海、戈壁峡谷与远方遗迹。'
      : '北侧群山连绵，中部江河平原与古风城郭，南侧溪谷林海，东侧海湾岛屿。';
    return [
      `一幅超宽屏横版高空鸟瞰自然地貌全景画卷（${analysis.label}），${eraTone}，${genre}世界氛围。`,
      `核心自然地貌景观：${motifs}。`,
      layoutHint,
      style?`整体光影与色彩气质：${style}，色彩温润雅致、地形轮廓与海陆边界分明。`:'色彩温润雅致，海陆山川边界自然清晰，适合作为俯视风景画布背景。',
      '构图开阔无遮挡，纯自然风景与极远景建筑剪影，不要画成带注释的羊皮纸地图。',
      noTextDirective
    ].join('\n');
  }
  const relTypes=[...new Set((book.relations || []).map((r)=>r.type).filter(Boolean))];
  const mood=relTypes.some((t)=>/仇敌|宿敌/.test(t))?'暗流涌动、张力克制的冷暖光影对比'
    :relTypes.some((t)=>/恋爱|旧识/.test(t))?'温润诗意、朦胧柔和的散景光影'
    :'静谧深远、层次舒展的东方写意光影';
  return [
    `一幅超宽屏横版意境风景背景画，${eraTone}，${genre}题材氛围。`,
    `远景环境意象：${motifs}。`,
    `画面氛围与构图：${mood}${style?'，融合'+style+'气质':''}；中景留白舒展，无人物近景或人脸特写，整体色调柔和通透，便于前景叠加关系图谱。`,
    noTextDirective
  ].join('\n');
}
function mapBgBanner(book, ui, kind) {
  const hasImage=kind==='world'?Boolean(book.mapImage):Boolean(book.peopleBgImage);
  const state=ui.mapBg?.get(book.id+':'+kind) || {};
  if (state.pending) {
    return `<div class="map-bg-banner pending" role="status"><span class="build-spinner" aria-hidden="true"></span>
      <span>正在根据${kind==='world'?'世界观与地理设定':'世界观与角色信息'}生成专属背景图…</span></div>`;
  }
  if (hasImage) return '';
  const readiness=mapBackgroundReadiness(book,kind);
  if (!readiness.ready) {
    return `<div class="map-bg-banner warn" role="status">${icon('warning',14)}<span>${e(readiness.missing)}</span>
      ${btn('world-setting',kind==='world'?'去补充世界观/地理':'去补充角色设定','edit','subtle small',idattr(readiness.targetSection))}</div>`;
  }
  if (state.needModel) {
    return `<div class="map-bg-banner" role="status">${icon('spark',14)}<span>${e(state.error || '配置生图模型后，可按设定自动绘制专属背景。')}</span>
      ${btn('global','配置生图模型','gear','subtle small','data-tab="image"')}</div>`;
  }
  if (state.error) {
    return `<div class="map-bg-banner warn" role="alert">${icon('warning',14)}<span>${e(state.error)}</span>
      ${btn('map-bg-retry','重试生成','undo','subtle small','data-kind="'+kind+'"')}</div>`;
  }
  return '';
}

export function relationsMap(book, ui) {
  const byId = simulate(book.characters, book.relations);
  const savedPositions = book.characterPositions || {};
  const savedVals = Object.values(savedPositions).filter((p)=>Number.isFinite(p?.x) && Number.isFinite(p?.y));
  const legacySmallBox = savedVals.length>0 && savedVals.every((p)=>p.x<=700 && p.y<=360) && Object.keys(savedPositions).length<book.characters.length;
  for (const node of byId.values()) {
    const saved = savedPositions[node.id];
    if (!legacySmallBox && Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) Object.assign(node, { x:saved.x, y:saved.y });
  }
  const selected = byId.get(ui.character) || byId.values().next().value;
  const neighbors = new Set(book.relations.filter((r) => r.from===selected?.id || r.to===selected?.id).flatMap((r) => [r.from,r.to]));
  const maxDegree = Math.max(1, ...[...byId.values()].map((n)=>n.degree || 0));
  const nodeMeta = new Map([...byId.values()].map((node)=>[node.id,{
    r:characterRadius(node,node.degree || 0,maxDegree,node.id===selected?.id),
    accent:characterAccent(node),
    lead:isLeadCharacter(node),
    seal:sealChars(node.name),
    tag:shortRole(node)
  }]));
  const bgPending=Boolean(ui.mapBg?.get(book.id+':people')?.pending);
  const actions = `${btn('relation-relayout','自动排布','branch','subtle','title="按人物核心关系重新自动排布位置"')}${btn('map-bg-dialog',book.peopleBgImage?'重新生成背景':'AI 生成背景','spark','subtle','data-kind="people"'+(bgPending?' disabled':''))}${btn('edit-entry','添加关系','link','subtle','data-kind="relations" '+(book.characters.length<2?'disabled':''))}${add('characters','新增角色')}`;
  const bgStyle=book.peopleBgImage?` style="--people-bg:url('${e(book.peopleBgImage)}')"`:'';

  const pairCounts=new Map();
  const edgesMarkup=book.relations.map((edge,edgeIdx)=>{
    const a=byId.get(edge.from), b=byId.get(edge.to);
    if (!a || !b) return '';
    const pairKey=[edge.from,edge.to].sort().join(':');
    const seen=pairCounts.get(pairKey) || 0;
    pairCounts.set(pairKey,seen+1);
    const metaA=nodeMeta.get(edge.from), metaB=nodeMeta.get(edge.to);
    const color=edgeColor(edge.type);
    const near=edge.from===selected.id || edge.to===selected.id;
    const isLove=LOVE_TYPES.has(edge.type) || /爱|恋|婚|妻|夫|暧昧/.test(edge.type || '');
    const isRival=RIVAL_TYPES.has(edge.type) || /仇|敌|杀|恨|反目|囚/.test(edge.type || '');
    const baseBend=isLove && seen===0 ? -16 : (seen>0 ? (seen%2?30:-30) : ((edgeIdx%2?1:-1)*15));
    const tPos=seen>0 ? 0.5 : (edgeIdx%3===0?0.47:edgeIdx%3===1?0.53:0.5);
    const curve=relationCurve(a,b,metaA.r,metaB.r,baseBend,tPos);
    const labelText=edge.type || '关系';
    const pillW=Math.max(42,labelText.length*11+22);
    return `<g class="relation-edge${near?' is-near':''}${isLove?' is-love':''}" data-from="${e(edge.from)}" data-to="${e(edge.to)}" data-bend="${baseBend}" data-t="${tPos}">
      <title>${e(labelText)}${edge.note?'：'+e(edge.note):''}</title>
      <path class="edge-line" d="${curve.d}" fill="none" stroke="${color}" stroke-width="${near?(isLove?2.6:2):1.25}" stroke-linecap="round" stroke-dasharray="${isRival?'6 4':'none'}" opacity="${near?0.92:0.42}"/>
      <circle class="edge-dot edge-dot-start" cx="${curve.sx.toFixed(1)}" cy="${curve.sy.toFixed(1)}" r="${near?2.6:1.8}" fill="${color}" opacity="${near?0.9:0.45}"/>
      <circle class="edge-dot edge-dot-end" cx="${curve.ex.toFixed(1)}" cy="${curve.ey.toFixed(1)}" r="${near?2.6:1.8}" fill="${color}" opacity="${near?0.9:0.45}"/>
      <g class="edge-badge" transform="translate(${curve.bx.toFixed(1)} ${curve.by.toFixed(1)})" opacity="${near?1:0.72}">
        <rect class="edge-pill" x="${(-pillW/2).toFixed(1)}" y="-10" width="${pillW}" height="20" rx="10" stroke="${color}" stroke-opacity="${near?0.78:0.42}" stroke-width="${near?1.15:0.9}"/>
        <circle cx="${(-pillW/2+9).toFixed(1)}" cy="0" r="2.7" fill="${color}"/>
        <text x="4" y="3.8" text-anchor="middle" fill="${color}" class="edge-label">${e(labelText)}</text>
      </g>
    </g>`;
  }).join('');

  const nodesMarkup=[...byId.values()].map((node)=>{
    const meta=nodeMeta.get(node.id);
    const isSel=node.id===selected.id;
    const isNear=neighbors.has(node.id) || isSel;
    const r=meta.r;
    const avatarR=r-3;
    const clipId=`rel-av-${e(node.id).replace(/[^a-zA-Z0-9_-]/g,'_')}`;
    const nameLen=[...node.name].length;
    const plaqueW=Math.max(58,nameLen*13+22);
    const showSub=(meta.lead || isSel) && meta.tag;
    const plaqueH=showSub?34:22;
    const plaqueY=r+9;
    const sealFont=meta.seal.length>=4?10:meta.seal.length>=2?12.5:15;
    return `<g tabindex="0" role="button" aria-label="${e(node.name)}" aria-pressed="${isSel}" class="person-node${isSel?' is-selected':''}${meta.lead?' is-lead':''}${isNear?' is-near':''}" data-action="character" ${idattr(node.id)} data-x="${node.x.toFixed(1)}" data-y="${node.y.toFixed(1)}" data-r="${r}" transform="translate(${node.x.toFixed(1)} ${node.y.toFixed(1)})" opacity="${isNear?1:0.84}">
      ${isSel?`<circle class="node-halo" r="${r+9}" fill="${meta.accent}" fill-opacity="0.16" stroke="${meta.accent}" stroke-opacity="0.45" stroke-width="1"/>`:''}
      ${meta.lead && !isSel?`<circle class="node-halo-subtle" r="${r+5}" fill="none" stroke="${meta.accent}" stroke-opacity="0.32" stroke-width="1" stroke-dasharray="3 3"/>`:''}
      <circle class="node-disc" r="${r}" stroke="${meta.accent}" stroke-width="${isSel?2.4:meta.lead?2:1.5}"/>
      <circle class="node-inner-ring" r="${(r-3.5).toFixed(1)}" fill="none" stroke="${meta.accent}" stroke-opacity="0.28" stroke-width="0.9"/>
      ${validCharacterAvatar(node.avatar)
        ? `<defs><clipPath id="${clipId}"><circle r="${avatarR}"/></clipPath></defs>
           <image href="${e(node.avatar)}" x="${-avatarR}" y="${-avatarR}" width="${avatarR*2}" height="${avatarR*2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
        : `<text class="node-seal" y="${meta.seal.length>=4?3.5:4.5}" fill="${meta.accent}" text-anchor="middle" font-size="${sealFont}">${e(meta.seal)}</text>`}
      <g class="node-plaque" transform="translate(0 ${plaqueY})">
        <rect class="node-plaque-bg" x="${(-plaqueW/2).toFixed(1)}" y="0" width="${plaqueW}" height="${plaqueH}" rx="10" stroke="${isSel?meta.accent:''}" stroke-opacity="${isSel?0.75:0.22}"/>
        <text y="14.5" text-anchor="middle" class="svg-person-name">${e(node.name)}</text>
        ${showSub?`<text y="27.5" text-anchor="middle" fill="${meta.accent}" class="svg-person-role">${e(meta.tag)}</text>`:''}
      </g>
    </g>`;
  }).join('');

  const activeRelTypes=[...new Set((book.relations || []).map((r)=>r.type).filter(Boolean))];
  const legendItems=activeRelTypes.length
    ? activeRelTypes.slice(0,8).map((type)=>[type,edgeColor(type)])
    : [
        ['恋爱',relationColors['恋爱']],
        ['同盟',relationColors['同盟']],
        ['亲属',relationColors['亲属']],
        ['主仆',relationColors['主仆']],
        ['旧识',relationColors['旧识']],
        ['仇敌',relationColors['仇敌']],
        ['师徒',relationColors['师徒']]
      ];
  const canvas = `<div class="canvas-grid relation-canvas${book.peopleBgImage?' has-custom-bg':''}"${bgStyle}>
    ${mapBgBanner(book,ui,'people')}
    ${selected ? `<svg class="relation-svg" viewBox="0 0 1000 580" role="group" aria-label="角色关系节点">
    <defs>
      <filter id="node-shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0b1a16" flood-opacity="0.18"/>
      </filter>
      <filter id="plaque-shadow" x="-25%" y="-30%" width="150%" height="170%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0b1a16" flood-opacity="0.12"/>
      </filter>
    </defs>
    <g class="relation-scene">
      <g class="relation-edges-layer">${edgesMarkup}</g>
      <g class="relation-nodes-layer">${nodesMarkup}</g>
    </g></svg>
    <div class="canvas-legend legend relation-legend">${legendItems.map(([label,hex])=>`<span class="legend-chip"><i style="background:${hex}"></i>${e(label)}</span>`).join('')}</div>
    <div class="zoom-tools">${ib('relation-zoom','缩小图谱','minus',idattr('out'))}<output id="relation-zoom-label">100%</output>
      ${ib('relation-zoom','放大图谱','plus',idattr('in'))}${ib('relation-zoom','查看全图','expand',idattr('fit'))}</div>
    <div id="character-preview" class="character-preview" role="tooltip" hidden></div>` : empty('新增角色后可建立关系。','graph')}</div>`;
  const details = selected ? `${characterAvatar(selected)}
    <small>${e(selected.role)}</small><h3>${e(selected.name)}</h3><p>${e(selected.note)}</p><div class="actions">${selected.level?badge(selected.level,'mint'):''}${edit('characters',selected.id)}</div>
    <h4>相邻关系</h4><div class="adjacent">${book.relations.filter((r) => r.from===selected.id || r.to===selected.id).map((r) => {
      const other=byId.get(r.from===selected.id?r.to:r.from);
      return `<div>${dot(relationTone(r.type))}${btn('character',other?.name || '其他角色','','link-button',idattr(other?.id))}<small>${e(r.type)}${r.note?' · '+e(r.note):''}</small>${ib('edit-entry','编辑关系','edit','data-kind="relations" '+idattr(r.id))}</div>`;
    }).join('') || '<p class="muted">暂无关系</p>'}</div>` : empty('新增角色后可查看详情。','users');
  return { summary:`${book.characters.length} 位角色 · ${book.relations.length} 条关系`, actions, canvas, details,
    help:'拖动空白处平移 · 滚轮缩放 · 拖动节点自定义位置' };
}

export function characterPreview(character) {
  return `<div class="character-preview-head">${characterAvatar(character)}
    <div><strong>${e(character.name)}</strong>${character.role ? `<span>${e(character.role)}</span>` : ''}</div></div>
    <dl><div><dt>阵营</dt><dd>${e(character.faction || '未加入')}</dd></div>
      <div><dt>修为</dt><dd>${e(character.level || '待设定')}</dd></div></dl>
    ${character.note ? `<p>${e(character.note)}</p>` : ''}`;
}

export function moveCharacterNode(node, x, y) {
  node.dataset.x = x;
  node.dataset.y = y;
  node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  const scene = node.closest('.relation-scene');
  const positions = new Map([...scene.querySelectorAll('.person-node')].map((person) =>
    [person.dataset.id,{x:Number(person.dataset.x),y:Number(person.dataset.y),r:Number(person.dataset.r) || 22}]));
  for (const edge of scene.querySelectorAll('.relation-edge')) {
    if (edge.dataset.from!==node.dataset.id && edge.dataset.to!==node.dataset.id) continue;
    const from = positions.get(edge.dataset.from);
    const to = positions.get(edge.dataset.to);
    if (!from || !to) continue;
    const bend = Number(edge.dataset.bend) || 0;
    const t = Number(edge.dataset.t) || 0.5;
    const curve = relationCurve(from,to,from.r,to.r,bend,t);
    edge.querySelector('.edge-line')?.setAttribute('d',curve.d);
    const startDot=edge.querySelector('.edge-dot-start');
    if (startDot) { startDot.setAttribute('cx',curve.sx.toFixed(1)); startDot.setAttribute('cy',curve.sy.toFixed(1)); }
    const endDot=edge.querySelector('.edge-dot-end');
    if (endDot) { endDot.setAttribute('cx',curve.ex.toFixed(1)); endDot.setAttribute('cy',curve.ey.toFixed(1)); }
    edge.querySelector('.edge-badge')?.setAttribute('transform',`translate(${curve.bx.toFixed(1)} ${curve.by.toFixed(1)})`);
  }
}

function proceduralTerrainSVG(book, analysis, places) {
  const isSeaCoast = analysis.type === 'archipelago_coast';
  const isPureSea = analysis.type === 'sea_islands';
  const isUrban = analysis.type === 'urban_metro';
  const isDesert = analysis.type === 'desert_frontier';
  // Collect sea/island places so we paint matching island landmasses right under them!
  const islandPlaces = (isSeaCoast || isPureSea)
    ? places.filter((p) => {
        const z = classifyPlaceZone(p, analysis.type, places);
        return (z === 'near_sea' || z === 'far_sea') && (p.kind === '地区' || /岛|礁|秘境|滩/.test(p.name));
      }).slice(0, 14)
    : [];
  const bgGrad = isDesert
    ? '<stop offset="0%" stop-color="#2a2117"/><stop offset="55%" stop-color="#3c2d1d"/><stop offset="100%" stop-color="#1f1812"/>'
    : isUrban
    ? '<stop offset="0%" stop-color="#0f1926"/><stop offset="50%" stop-color="#142336"/><stop offset="100%" stop-color="#0c1522"/>'
    : '<stop offset="0%" stop-color="#0e2230"/><stop offset="48%" stop-color="#112b3d"/><stop offset="100%" stop-color="#0a1b28"/>';
  const mainland = isSeaCoast
    ? `<path class="terrain-land" d="M 0 0 L 58 0 C 55 12, 62 20, 56 32 C 51 42, 60 50, 56 62 C 52 74, 62 84, 54 100 L 0 100 Z" fill="url(#land-grad)" stroke="#72a898" stroke-opacity="0.38" stroke-width="0.45"/>
       <path class="terrain-shore" d="M 59 0 C 56 12, 63 20, 57 32 C 52 42, 61 50, 57 62 C 53 74, 63 84, 55 100" fill="none" stroke="#8be0d0" stroke-opacity="0.22" stroke-width="1.3" stroke-dasharray="3 2.2"/>
       <path class="terrain-contour" d="M 6 12 Q 22 6 38 18 T 48 42 Q 36 52 22 44 T 6 12 Z" fill="#1e3d38" fill-opacity="0.38" stroke="#6aa593" stroke-opacity="0.22" stroke-width="0.25"/>
       <path class="terrain-contour" d="M 14 56 Q 32 52 46 66 T 42 90 Q 24 92 14 78 Z" fill="#1c3834" fill-opacity="0.32" stroke="#6aa593" stroke-opacity="0.18" stroke-width="0.25"/>
       <path class="terrain-road" d="M 28 24 C 36 34, 42 42, 40 54 C 38 64, 44 72, 48 78" fill="none" stroke="#d8b26e" stroke-opacity="0.38" stroke-width="0.45" stroke-dasharray="1.6 1.2"/>
       <g class="terrain-mountains" fill="none" stroke="#8fc2b2" stroke-opacity="0.26" stroke-width="0.35">
         <path d="M 10 22 L 15 14 L 20 22 M 17 24 L 23 15 L 29 24 M 36 44 L 41 37 L 46 44 M 42 47 L 46 41 L 51 47"/>
       </g>`
    : isPureSea
    ? `<circle cx="75" cy="50" r="36" fill="none" stroke="#5da8c2" stroke-opacity="0.12" stroke-width="0.3" stroke-dasharray="2 2"/>`
    : isUrban
    ? `<g stroke="#5a85b5" stroke-opacity="0.14" stroke-width="0.25">${Array.from({length:14},(_,i)=>`<line x1="${i*11}" y1="0" x2="${i*11}" y2="100"/>`).join('')}${Array.from({length:9},(_,i)=>`<line x1="0" y1="${i*12}" x2="150" y2="${i*12}"/>`).join('')}</g>
       <path d="M 96 0 C 90 30, 108 55, 98 100 L 150 100 L 150 0 Z" fill="#0c2033" fill-opacity="0.65" stroke="#5fa6c9" stroke-opacity="0.25" stroke-width="0.4"/>`
    : isDesert
    ? `<path d="M 0 18 Q 38 10 75 24 T 150 18 L 150 100 L 0 100 Z" fill="url(#land-grad)" fill-opacity="0.6"/>
       <path d="M 16 74 Q 58 58 98 70 T 144 62" fill="none" stroke="#d8a866" stroke-opacity="0.24" stroke-width="0.5" stroke-dasharray="2 1.8"/>`
    : `<path class="terrain-land" d="M 6 8 Q 48 2 94 12 Q 134 20 142 54 Q 134 86 92 92 Q 44 96 10 82 Q 2 50 6 8 Z" fill="url(#land-grad)" stroke="#72a898" stroke-opacity="0.34" stroke-width="0.45"/>
       <path class="terrain-river" d="M 24 14 C 46 32, 68 38, 86 52 C 102 64, 118 68, 138 78" fill="none" stroke="#5fb3d1" stroke-opacity="0.35" stroke-width="0.9"/>`;

  const islands = islandPlaces.map((p, i) => {
    const cx = Number(p.x) * 1.5, cy = Number(p.y);
    const rx = p.kind === '地区' ? 9.5 : 4.8;
    const ry = p.kind === '地区' ? 6.8 : 3.4;
    const rot = ((i * 37) % 60) - 30;
    return `<g class="terrain-island" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot})">
      <ellipse rx="${(rx + 2.4).toFixed(1)}" ry="${(ry + 1.8).toFixed(1)}" fill="none" stroke="#6cc9c2" stroke-opacity="0.18" stroke-width="0.5" class="island-ripple"/>
      <path d="M ${-rx} 0 Q ${-rx*0.6} ${-ry*1.05} ${rx*0.2} ${-ry*0.9} Q ${rx*1.05} ${-ry*0.5} ${rx*0.95} ${ry*0.2} Q ${rx*0.55} ${ry*1.05} ${-rx*0.3} ${ry*0.85} Q ${-rx*1.05} ${ry*0.45} ${-rx} 0 Z" fill="url(#island-grad)" stroke="#7db5a3" stroke-opacity="0.5" stroke-width="0.35"/>
    </g>`;
  }).join('');

  return `<svg class="procedural-terrain" viewBox="0 0 150 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="ocean-grad" x1="0" y1="0" x2="1" y2="1">${bgGrad}</linearGradient>
      <linearGradient id="land-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1b3532"/><stop offset="55%" stop-color="#22403a"/><stop offset="100%" stop-color="#18302c"/>
      </linearGradient>
      <radialGradient id="island-grad" cx="42%" cy="38%" r="65%">
        <stop offset="0%" stop-color="#2c5349"/><stop offset="100%" stop-color="#1b3733"/>
      </radialGradient>
      <radialGradient id="mist-grad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#c9ece4" stop-opacity="0.14"/><stop offset="100%" stop-color="#c9ece4" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="150" height="100" fill="url(#ocean-grad)"/>
    <g class="terrain-grid" stroke="#8cc8d8" stroke-opacity="0.06" stroke-width="0.2">
      ${[25,50,75,100,125].map((x)=>`<line x1="${x}" y1="0" x2="${x}" y2="100"/>`).join('')}
      ${[20,40,60,80].map((y)=>`<line x1="0" y1="${y}" x2="150" y2="${y}"/>`).join('')}
    </g>
    ${(isSeaCoast || isPureSea) ? `<g class="terrain-waves" fill="none" stroke="#7dd0df" stroke-opacity="0.14" stroke-width="0.3">
      <path d="M 68 18 Q 74 16 80 18 T 92 18 M 102 36 Q 108 34 114 36 T 126 36 M 74 78 Q 80 76 86 78 T 98 78 M 112 72 Q 118 70 124 72 T 136 72 M 84 48 Q 90 46 96 48 T 108 48"/>
    </g>` : ''}
    ${mainland}
    ${islands}
    <g class="terrain-mist">
      <ellipse class="mist-puff mist-a" cx="38" cy="24" rx="22" ry="8" fill="url(#mist-grad)"/>
      <ellipse class="mist-puff mist-b" cx="108" cy="64" rx="26" ry="9" fill="url(#mist-grad)"/>
      <ellipse class="mist-puff mist-c" cx="84" cy="18" rx="20" ry="7" fill="url(#mist-grad)"/>
    </g>
  </svg>`;
}

function detectStepCharacters(book, chapter, event) {
  const corpus = [
    event?.title || '',
    event?.note || '',
    chapter?.title || '',
    chapter?.outline || '',
    chapter?.html ? plain(chapter.html).slice(0, 3500) : ''
  ].join('\n');
  if (!corpus.trim()) return [];
  const hits = [];
  for (const person of (book.characters || [])) {
    if (!person?.name) continue;
    const statusAt = chapter ? characterStatusAtChapter(book, person, chapter.id) : null;
    if (statusAt && statusAt.effectiveStatus === '已故' && !event?.note?.includes(person.name)) continue;
    const names = [person.name, ...String(person.aliases || '').split(/[、，,；;\/|]+/)]
      .map((s) => s.trim()).filter((s) => s.length >= 2);
    const firstPos = names.reduce((best, n) => {
      const pos = corpus.indexOf(n);
      return pos >= 0 && (best < 0 || pos < best) ? pos : best;
    }, -1);
    if (firstPos >= 0) hits.push({ person, pos: firstPos, lead: isLeadCharacter(person) });
  }
  hits.sort((a, b) => Number(b.lead) - Number(a.lead) || a.pos - b.pos);
  return hits.slice(0, 6).map((h) => h.person);
}

function resolvePlaceFromText(book, text, { regionsOnly = false } = {}) {
  if (!text) return null;
  const pool = (book.places || []).filter((p) => p?.name?.trim() && (!regionsOnly || p.kind === '地区'));
  const sorted = [...pool].sort((a, b) => b.name.length - a.name.length);
  const exact = sorted.find((p) => p.name.length >= 2 && text.includes(p.name));
  if (exact) return exact;
  // Fallback: match meaningful 2+ char suffix/core tokens (e.g. "树屋" -> "岛内最高树屋", "石屋" -> "临海石屋")
  const landmarks = sorted.filter((p) => p.kind !== '地区');
  let best = null, bestPos = Infinity;
  for (const p of landmarks) {
    const tokens = p.name.split(/[·・/\s]+/).flatMap((part) => {
      const list = [];
      if (part.length >= 2) list.push(part);
      if (part.length >= 4) list.push(part.slice(-2), part.slice(-3));
      return list;
    }).filter((t) => t.length >= 2 && !/^(海域|近海|远海|官道|岛内|周边|沿线|势力|开篇|核心|大岛|主路)$/.test(t));
    for (const tok of tokens) {
      const pos = text.indexOf(tok);
      if (pos >= 0 && pos < bestPos) { bestPos = pos; best = p; }
    }
  }
  return best;
}

export function buildWorldStoryTimeline(book) {
  const volumes = book.volumes || [];
  const chapters = book.chapters || [];
  const events = book.events || [];
  const eventById = new Map(events.map((ev) => [ev.id, ev]));
  const chapterIndexById = new Map(chapters.map((c, i) => [c.id, i]));
  const steps = [];
  const usedEventIds = new Set();

  // Walk through the ENTIRE book in volume order (written chapters, unwritten chapters, AND unwritten volumes!)
  volumes.forEach((vol, volIdx) => {
    const volOrdinal = volIdx + 1;
    const volChapters = chapters.filter((c) => c.volume === vol.id);
    const volRegion = resolvePlaceFromText(book, `${vol.title || ''} ${vol.outline || ''}`, { regionsOnly: true });
    if (volChapters.length) {
      for (const ch of volChapters) {
        const globalIdx = chapterIndexById.get(ch.id) ?? 0;
        const written = chapterHasProse(ch);
        const chEvents = events.filter((ev) => ev.chapter === ch.id);
        chEvents.forEach((ev) => usedEventIds.add(ev.id));
        const primaryEv = chEvents[0] || null;
        const proseSnippet = written ? plain(ch.html).slice(0, 1200) : '';
        const place = (primaryEv && eventPlace(book, primaryEv))
          || resolvePlaceFromText(book, `${primaryEv?.title || ''} ${primaryEv?.note || ''} ${ch.title} ${ch.outline}`)
          || resolvePlaceFromText(book, proseSnippet)
          || volRegion
          || null;
        steps.push({
          id: primaryEv ? `event:${primaryEv.id}` : `chapter:${ch.id}`,
          kind: 'chapter',
          written,
          eventId: primaryEv?.id || '',
          eventIds: chEvents.map((ev) => ev.id),
          chapterId: ch.id,
          chapterNumber: globalIdx + 1,
          volumeId: vol.id,
          volumeNumber: volOrdinal,
          shortTag: `第${globalIdx + 1}章`,
          title: primaryEv ? primaryEv.title : cleanChapterTitle(ch.title),
          chapterTitle: cleanChapterTitle(ch.title),
          note: primaryEv?.note || ch.outline || '',
          place,
          characters: detectStepCharacters(book, ch, primaryEv)
        });
      }
    } else {
      // Unwritten volume (not split into chapters yet) — still part of the full-book timeline!
      const volPlace = resolvePlaceFromText(book, `${vol.title || ''} ${vol.outline || ''}`) || null;
      const volEvents = events.filter((ev) => !ev.chapter && !usedEventIds.has(ev.id) &&
        ((vol.outline && ev.title && vol.outline.includes(ev.title.slice(0, 4))) ||
         (volPlace && eventPlace(book, ev)?.id === volPlace.id)));
      volEvents.forEach((ev) => usedEventIds.add(ev.id));
      const cleanVolName = (vol.title || `第${cn(volOrdinal)}卷`).replace(/^第\s*[0-9零〇一二两三四五六七八九十百千]+\s*卷\s*[·・:：\-\s]*/, '').trim() || vol.title;
      steps.push({
        id: `volume:${vol.id}`,
        kind: 'volume',
        written: false,
        eventId: volEvents[0]?.id || '',
        eventIds: volEvents.map((ev) => ev.id),
        chapterId: '',
        chapterNumber: 0,
        volumeId: vol.id,
        volumeNumber: volOrdinal,
        shortTag: `第${volOrdinal}卷`,
        title: cleanVolName,
        chapterTitle: `第${cn(volOrdinal)}卷（未写）`,
        note: vol.outline || volEvents[0]?.note || '',
        place: volPlace || (volEvents[0] ? eventPlace(book, volEvents[0]) : null),
        characters: detectStepCharacters(book, null, { title: vol.title, note: vol.outline || '' })
      });
    }
  });

  // Include any unfiled chapters not belonging to a volume
  const volIdSet = new Set(volumes.map((v) => v.id));
  chapters.forEach((ch, idxCh) => {
    if (volIdSet.has(ch.volume)) return;
    const written = chapterHasProse(ch);
    const place = resolvePlaceFromText(book, `${ch.title} ${ch.outline}`) || null;
    steps.push({
      id: `chapter:${ch.id}`,
      kind: 'chapter',
      written,
      eventId: '',
      eventIds: [],
      chapterId: ch.id,
      chapterNumber: idxCh + 1,
      volumeId: '',
      volumeNumber: 0,
      shortTag: `第${idxCh + 1}章`,
      title: cleanChapterTitle(ch.title),
      chapterTitle: cleanChapterTitle(ch.title),
      note: ch.outline || '',
      place,
      characters: detectStepCharacters(book, ch, null)
    });
  });

  steps.forEach((s, i) => { s.index = i; });
  const stepByKey = new Map();
  for (const s of steps) {
    stepByKey.set(s.id, s);
    if (s.chapterId) {
      stepByKey.set(s.chapterId, s);
      stepByKey.set(`chapter:${s.chapterId}`, s);
    }
    for (const evId of (s.eventIds || [])) stepByKey.set(`event:${evId}`, s);
  }

  const resolveNodeToStep = (key) => {
    if (!key) return null;
    if (stepByKey.has(key)) return stepByKey.get(key);
    if (key.startsWith('event:')) {
      const ev = eventById.get(key.slice(6));
      if (ev?.chapter && stepByKey.has(ev.chapter)) return stepByKey.get(ev.chapter);
    }
    if (key.startsWith('payoff:')) {
      const fs = (book.foreshadows || []).find((f) => f.id === key.slice(7));
      if (fs?.plant && stepByKey.has(fs.plant)) return stepByKey.get(fs.plant);
    }
    return null;
  };

  const resolveNodeToEndpoint = (key) => {
    const step = resolveNodeToStep(key);
    if (key?.startsWith('event:')) {
      const ev = eventById.get(key.slice(6));
      if (ev) {
        const place = eventPlace(book, ev) || step?.place || resolvePlaceFromText(book, `${ev.title || ''} ${ev.place || ''} ${ev.note || ''}`);
        if (place) {
          const samePlaceStep = step && step.place?.id === place.id ? step : null;
          return {
            id: key,
            step: samePlaceStep,
            place,
            written: Boolean(step?.written),
            shortTag: step?.shortTag || ev.date || '剧情',
            title: ev.title
          };
        }
      }
    }
    if (step?.place) {
      return { id: step.id, step, place: step.place, written: step.written, shortTag: step.shortTag, title: step.title };
    }
    if (key?.startsWith('chapter:')) {
      const ch = chapters.find((c) => c.id === key.slice(8));
      if (ch) {
        const place = resolvePlaceFromText(book, `${ch.title || ''} ${ch.outline || ''}`);
        if (place) {
          const chNum = (chapterIndexById.get(ch.id) ?? 0) + 1;
          return { id: key, step: step || null, place, written: chapterHasProse(ch), shortTag: `第${chNum}章`, title: cleanChapterTitle(ch.title) };
        }
      }
    }
    return null;
  };

  // Build clean story routes from Plot Canvas (book.plotLinks); only fall back to chapter sequence if a book has no plotLinks
  const writtenSteps = steps.filter((s) => s.written && s.place);
  const edgeKeySet = new Set();
  const plotEdges = [];
  for (const link of (book.plotLinks || [])) {
    const fromEp = resolveNodeToEndpoint(link.from);
    const toEp = resolveNodeToEndpoint(link.to);
    if (!fromEp || !toEp || fromEp.id === toEp.id) continue;
    if (fromEp.place.id === toEp.place.id) continue;
    const ek = `${fromEp.place.id}=>${toEp.place.id}`;
    const existing = plotEdges.find((ed) => ed.fromStep.place.id === fromEp.place.id && ed.toStep.place.id === toEp.place.id);
    if (existing) {
      if (link.note && !existing.note.includes(link.note)) existing.note = `${existing.note} / ${link.note}`;
      if (fromEp.written && toEp.written) existing.written = true;
      continue;
    }
    edgeKeySet.add(ek);
    plotEdges.push({
      fromStep: fromEp.step || fromEp,
      toStep: toEp.step || toEp,
      note: link.note || `${fromEp.title} → ${toEp.title}`,
      source: 'plotCanvas',
      written: Boolean(fromEp.written && toEp.written)
    });
  }
  if (!plotEdges.length) {
    for (let i = 0; i < writtenSteps.length - 1; i++) {
      const a = writtenSteps[i], b = writtenSteps[i + 1];
      if (a.place.id === b.place.id) continue;
      const ek = `${a.place.id}=>${b.place.id}`;
      if (edgeKeySet.has(ek)) continue;
      edgeKeySet.add(ek);
      plotEdges.push({ fromStep: a, toStep: b, note: `${a.shortTag} → ${b.shortTag}`, source: 'sequence', written: true });
    }
  }

  for (const s of steps) {
    if (!s.place) {
      s.incoming = [];
      s.outgoing = [];
      continue;
    }
    const explicitIn = plotEdges.filter((ed) => ed.toStep === s || (s.eventIds?.includes(ed.toStep?.id?.replace?.(/^event:/, ''))));
    const explicitOut = plotEdges.filter((ed) => ed.fromStep === s || (s.eventIds?.includes(ed.fromStep?.id?.replace?.(/^event:/, ''))));
    if (explicitIn.length || explicitOut.length) {
      s.incoming = explicitIn;
      s.outgoing = explicitOut;
    } else if (s.written) {
      const wIdx = writtenSteps.indexOf(s);
      const prev = wIdx > 0 ? writtenSteps[wIdx - 1] : null;
      const next = wIdx >= 0 && wIdx < writtenSteps.length - 1 ? writtenSteps[wIdx + 1] : null;
      s.incoming = prev && prev.place.id !== s.place.id
        ? [{ fromStep: prev, toStep: s, note: `${prev.shortTag} → ${s.shortTag}`, source: 'sequence', written: true }] : [];
      s.outgoing = next && next.place.id !== s.place.id
        ? [{ fromStep: s, toStep: next, note: `${s.shortTag} → ${next.shortTag}`, source: 'sequence', written: true }] : [];
    } else {
      s.incoming = [];
      s.outgoing = [];
    }
  }
  const writtenCount = steps.filter((s) => s.written).length;
  return { steps, writtenSteps, writtenCount, edges: plotEdges };
}

function curvedMapPath(fromPlace, toPlace, bendSign = 1, bendScale = 1) {
  // High-precision 1500 x 1000 coordinate space matching 3:2 map ratio
  const x1 = Number(fromPlace.x) * 15, y1 = Number(fromPlace.y) * 10;
  const x2 = Number(toPlace.x) * 15, y2 = Number(toPlace.y) * 10;
  const dx = x2 - x1, dy = y2 - y1;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist, uy = dy / dist;
  // Tight anchor trim so lines connect directly to pins without floating mid-air when zoomed in
  const trimA = Math.min(3, dist * 0.03);
  const trimB = Math.min(7, dist * 0.06);
  const sx = x1 + ux * trimA, sy = y1 + uy * trimA;
  const ex = x2 - ux * trimB, ey = y2 - uy * trimB;
  const mx = (sx + ex) / 2, my = (sy + ey) / 2;
  // Strictly proportional gentle arc (never balloons short lines into loops)
  const bend = Math.min(54, dist * 0.13) * bendSign * bendScale;
  const cx = mx - uy * bend, cy = my + ux * bend;
  // Midpoint in percentage coordinates (0..100) for crisp HTML micro-pills
  const lxPct = (0.25 * sx + 0.5 * cx + 0.25 * ex) / 15;
  const lyPct = (0.25 * sy + 0.5 * cy + 0.25 * ey) / 10;
  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    lxPct: lowBound(lxPct, 6, 94),
    lyPct: lowBound(lyPct, 7, 93),
    dist
  };
}

const TERRITORY_PALETTE = ['#3ee0c8', '#f5b952', '#70b8ff', '#f2829b', '#b995f8', '#7be084', '#ff9e66', '#67e8f9'];

function territoryLayer(book, places, uniqueConflicts) {
  const regions = places.filter((p) => p.kind === '地区');
  const regionCenters = [];
  const regionMarkup = regions.map((reg, i) => {
    const kids = places.filter((p) => p.parent === reg.id);
    const pts = [reg, ...kids].map((p) => ({ x: Number(p.x) * 15, y: Number(p.y) * 10 }));
    const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
    const cy = pts.reduce((sum, p) => sum + p.y, 0) / pts.length;
    const maxDx = Math.max(...pts.map((p) => Math.abs(p.x - cx)));
    const maxDy = Math.max(...pts.map((p) => Math.abs(p.y - cy)));
    const rx = Math.max(54, Math.min(185, maxDx + 32));
    const ry = Math.max(40, Math.min(135, maxDy + 26));
    regionCenters.push({ cx, cy, rx, ry });
    const c = TERRITORY_PALETTE[i % TERRITORY_PALETTE.length];
    return `<g class="region-zone">
      <ellipse class="territory-aura is-region" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${c}" stroke="${c}" vector-effect="non-scaling-stroke"/>
    </g>`;
  }).join('');

  // Only draw a separate faction aura when it sits outside existing region boundaries (prevents muddy multi-layer oval overlaps)
  const factions = book.factions || [];
  const allSameColor = factions.length > 1 && new Set(factions.map((f) => f.color || 'mint')).size === 1;
  const drawnFactionPts = [];
  const factionMarkup = factions.map((f, i) => {
    const x = Number(f.x) * 15, y = Number(f.y) * 10;
    const coveredByRegion = regionCenters.some((rc) => Math.hypot((x - rc.cx) / rc.rx, (y - rc.cy) / rc.ry) < 0.85);
    const coveredByFaction = drawnFactionPts.some((pt) => Math.hypot(x - pt.x, y - pt.y) < 95);
    if (coveredByRegion || coveredByFaction) return '';
    drawnFactionPts.push({ x, y });
    const r = 68;
    const c = allSameColor ? TERRITORY_PALETTE[(i + 2) % TERRITORY_PALETTE.length] : (tones[f.color] || TERRITORY_PALETTE[i % TERRITORY_PALETTE.length]);
    const d = `M${(x - r).toFixed(1)} ${(y - r * 0.18).toFixed(1)} Q${(x - r * 0.66).toFixed(1)} ${(y - r * 0.86).toFixed(1)} ${(x + r * 0.36).toFixed(1)} ${(y - r * 0.72).toFixed(1)} T${(x + r).toFixed(1)} ${(y + r * 0.14).toFixed(1)} Q${(x + r * 0.7).toFixed(1)} ${(y + r * 0.82).toFixed(1)} ${(x - r * 0.22).toFixed(1)} ${(y + r * 0.66).toFixed(1)} T${(x - r).toFixed(1)} ${(y - r * 0.18).toFixed(1)}Z`;
    return `<g class="faction-zone">
      <path class="territory-aura is-faction" d="${d}" fill="${c}" stroke="${c}" vector-effect="non-scaling-stroke"/>
    </g>`;
  }).join('');

  const conflictMarkup = uniqueConflicts.map((f) => {
    const rival = factions.find((item) => item.id === f.rival);
    if (!rival) return '';
    const x1 = Number(f.x) * 15, y1 = Number(f.y) * 10, x2 = Number(rival.x) * 15, y2 = Number(rival.y) * 10;
    return `<g class="faction-conflict">
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ff9e66" stroke-opacity=".88" stroke-width="1.3" stroke-dasharray="3 2.5" vector-effect="non-scaling-stroke"/>
    </g>`;
  }).join('');

  return `<svg class="territories" viewBox="0 0 1500 1000" preserveAspectRatio="none" shape-rendering="geometricPrecision" aria-hidden="true">${regionMarkup}${factionMarkup}${conflictMarkup}</svg>`;
}

export function worldMap(book, ui) {
  const places = book.places || [];
  const analysis = analyzeWorldMap(book);
  const story = buildWorldStoryTimeline(book);
  const steps = story.steps;
  const defaultStep = story.writtenSteps.at(-1) || steps[0] || null;
  const activeStep = steps.length
    ? (steps.find((s) => s.id === ui.worldStep)
      || (ui.worldEvent ? steps.find((s) => s.eventId === ui.worldEvent || s.eventIds?.includes(ui.worldEvent)) : null)
      || defaultStep)
    : null;
  const selectedPlace = places.find((p) => p.id === ui.worldPlace) || (ui.worldStory && activeStep?.place ? activeStep.place : null);
  const selectedFaction = book.factions.find((f) => f.id === ui.faction);
  const selectedEvent = ui.worldStory && (book.events.find((ev) => ev.id === (ui.worldEvent || activeStep?.eventId)) || null);
  const connected = steps.filter((s) => s.place).map((s) => ({
    event: book.events.find((ev) => ev.id === s.eventId) || { id: s.id, title: s.title, date: s.shortTag, note: s.note, chapter: s.chapterId },
    place: s.place, step: s
  }));
  const regionIds = new Set(places.filter((p) => p.kind==='地区').map((p)=>p.id));
  const overviewPlaces=places.filter((p)=>!regionIds.has(p.parent));
  const conflicts = book.factions.filter((f) => f.rival && book.factions.some((other) => other.id === f.rival));
  const unique = conflicts.filter((f,i) => !conflicts.slice(0,i).some((a) => a.id === f.rival && a.rival===f.id));
  const bgPending=Boolean(ui.mapBg?.get(book.id+':world')?.pending);
  const actions = `
      ${btn('world-relayout','智能排布','spark','subtle','title="按地图类型（'+e(analysis.label)+'）自动校准全部地点与势力坐标"')}
      ${btn('map-bg-dialog',book.mapImage?'重新生成底图':'AI 生成底图','map','subtle','data-kind="world"'+(bgPending?' disabled':''))}
      ${btn('world-story',ui.worldStory?'剧情线已开':'显示剧情线','branch',ui.worldStory?'subtle active':'primary','aria-pressed="'+ui.worldStory+'"')}
      ${btn('map-layer','地域范围','layers','subtle '+(ui.territory?'active':''),'aria-pressed="'+ui.territory+'"')}
      ${ib('upload-map','更换底图','download')}${add('places','新增地点')}`;

  const activePlaceId = ui.worldStory && activeStep?.place ? activeStep.place.id : '';
  const relatedPlaceIds = new Set();
  if (ui.worldStory && activeStep?.place) {
    relatedPlaceIds.add(activeStep.place.id);
    for (const ed of (activeStep.incoming || [])) if (ed.fromStep?.place) relatedPlaceIds.add(ed.fromStep.place.id);
    for (const ed of (activeStep.outgoing || [])) if (ed.toStep?.place) relatedPlaceIds.add(ed.toStep.place.id);
  }

  const timelineDock = steps.length ? worldTimelineDock(book, story, activeStep, ui) : '';
  const canvas = `<div class="world-stage">
    <div class="world-viewport canvas-grid" aria-label="山海地志地图，可滚轮缩放并拖动平移">
      ${mapBgBanner(book,ui,'world')}
      <div class="map-type-pill" title="${e(analysis.desc)}">${icon('map',13)}<strong>${e(analysis.label)}</strong><small>${analysis.regionCount} 地区 · ${analysis.townCount + analysis.landmarkCount} 地标</small></div>
      <div class="world-scene" data-ratio="${Number(book.mapRatio) || 1.5}">
      ${book.mapImage ? `<img src="${e(book.mapImage)}" alt="世界地形底图" draggable="false">` : proceduralTerrainSVG(book, analysis, places)}
      ${ui.territory ? territoryLayer(book, places, unique) : ''}
      ${ui.worldStory && (steps.length || story.edges.length) ? storyLayer(story, activeStep) : ''}
      ${ui.territory ? book.factions.map((f) => `<button type="button" class="map-pin faction-pin ${e(f.color)} ${selectedFaction===f?'chosen':''}" data-action="faction" ${idattr(f.id)} aria-pressed="${selectedFaction===f}" aria-label="${e(f.name)}" title="势力：${e(f.name)}" style="left:${Number(f.x)}%;top:${Number(f.y)}%">${icon('flag',12)}</button>`).join('') : ''}
      ${places.map((place) => {
        const isActive = place.id === activePlaceId;
        const isRelated = relatedPlaceIds.has(place.id);
        const isLocalChild = regionIds.has(place.parent) && !isActive && !isRelated;
        return `<button type="button" class="map-pin place-pin ${place.kind==='地区'?'region-pin':isLocalChild?'zoom-local local-pin':'local-pin'} ${selectedPlace===place?'chosen':''} ${isActive?'is-story-active':isRelated?'is-story-near':''}" data-action="world-place" data-place-drag="${e(place.id)}" ${idattr(place.id)} aria-pressed="${selectedPlace===place}" title="${e(place.kind+' · '+place.name)}（可拖动微调位置）" style="left:${Number(place.x)}%;top:${Number(place.y)}%">
        ${icon(place.kind==='地区'?'map':place.kind==='城镇'?'grid':'pin',12)}<strong>${e(place.name)}</strong></button>`;
      }).join('')}
      ${ui.worldStory && activeStep?.place ? activeStepOverlay(activeStep) : ''}
      </div>
      <div class="map-north" aria-label="地图上方为北">北 <i></i></div>
      <div class="canvas-legend legend atlas-legend">
        ${dot('mint')}<span>地区</span> ${dot('blue')}<span>地标</span>
        ${ui.worldStory ? `<span class="legend-chip"><i style="background:#f4c56a"></i>已写路线</span><span class="legend-chip"><i style="background:#74dcff"></i>规划路线</span><span class="legend-chip"><i style="background:#3ee0c8"></i>来自</span><span class="legend-chip"><i style="background:#ffd266"></i>去往</span>` : ''}
      </div>
      <div class="zoom-tools">${ib('world-zoom','缩小地图','minus',idattr('out'))}<output id="world-zoom-label">100%</output>${ib('world-zoom','放大地图','plus',idattr('in'))}${ib('world-zoom','查看全局','expand',idattr('fit'))}</div>
    </div>
    ${timelineDock}
  </div>`;
  return { summary:`${analysis.label} · ${places.length} 处地点 · ${story.edges.length} 条剧情线 · 已写 ${story.writtenCount}/${steps.length}`, actions, canvas,
    details:worldDetails(book,ui,selectedPlace,selectedFaction,selectedEvent,connected,overviewPlaces,activeStep),
    help:'拖动地图平移 · 滚轮缩放 · 拖动下方时间轴追踪剧情轨迹与出场人物' };
}

function storyLayer(story, activeStep) {
  const { edges } = story;
  const activeInList = activeStep?.place ? (activeStep.incoming || []).filter((ed) => ed.fromStep?.place && ed.toStep?.place && ed.fromStep.place.id !== ed.toStep.place.id) : [];
  const activeOutList = activeStep?.place ? (activeStep.outgoing || []).filter((ed) => ed.fromStep?.place && ed.toStep?.place && ed.fromStep.place.id !== ed.toStep.place.id) : [];
  const activeSet = new Set([...activeInList, ...activeOutList]);

  // Render EVERY edge cleanly with symmetric gentle arcs (no chaotic overlapping bends)
  const bgPaths = [];
  edges.forEach((ed) => {
    if (activeSet.has(ed)) return;
    if (!ed.fromStep?.place || !ed.toStep?.place) return;
    if (ed.fromStep.place.id === ed.toStep.place.id) return;
    const sign = ed.fromStep.place.id < ed.toStep.place.id ? 1 : -1;
    const curve = curvedMapPath(ed.fromStep.place, ed.toStep.place, sign, 0.85);
    const kindCls = ed.written ? 'is-written' : 'is-planned';
    const marker = ed.written ? 'url(#wm-arrow-written)' : 'url(#wm-arrow-planned)';
    const tip = `${ed.fromStep.place.name} → ${ed.toStep.place.name}${ed.note ? '：' + ed.note : ''}`;
    bgPaths.push(`<g class="story-edge-bg ${kindCls}">
      <title>${e(tip)}</title>
      <path class="story-curve-bg ${kindCls}" d="${curve.d}" vector-effect="non-scaling-stroke" marker-end="${marker}"/>
    </g>`);
  });

  const routePills = [];
  const renderHighlightEdge = (ed, kind, idxInGroup) => {
    if (ed.fromStep.place.id === ed.toStep.place.id) return '';
    const sign = kind === 'in' ? -1 : 1;
    const scale = 0.94 + idxInGroup * 0.34;
    const curve = curvedMapPath(ed.fromStep.place, ed.toStep.place, sign, scale);
    const marker = kind === 'in' ? 'url(#wm-arrow-in)' : 'url(#wm-arrow-out)';
    const orbColor = kind === 'in' ? '#64f5df' : '#ffd573';
    const tagText = kind === 'in'
      ? `← 来自 ${ed.fromStep.place.name}`
      : `去往 ${ed.toStep.place.name} →`;
    routePills.push(`<span class="map-route-pill is-${kind}" style="left:${curve.lxPct.toFixed(2)}%;top:${curve.lyPct.toFixed(2)}%">${e(tagText)}</span>`);
    return `<g class="story-curve-active is-${kind}">
      <path class="story-curve-glow" d="${curve.d}" vector-effect="non-scaling-stroke"/>
      <path class="story-curve-flow" d="${curve.d}" vector-effect="non-scaling-stroke" marker-end="${marker}"/>
      <circle class="story-orb" r="3.4" data-base-r="3.4" fill="${orbColor}">
        <animateMotion dur="${kind === 'in' ? '2.4s' : '2.6s'}" repeatCount="indefinite" path="${curve.d}"/>
      </circle>
    </g>`;
  };

  const inMarkup = activeInList.map((ed, i) => renderHighlightEdge(ed, 'in', i)).join('');
  const outMarkup = activeOutList.map((ed, i) => renderHighlightEdge(ed, 'out', i)).join('');
  const hasPlace = Boolean(activeStep?.place);
  const ax = hasPlace ? (Number(activeStep.place.x) * 15).toFixed(1) : 0;
  const ay = hasPlace ? (Number(activeStep.place.y) * 10).toFixed(1) : 0;

  return `<svg class="territories story-route" viewBox="0 0 1500 1000" preserveAspectRatio="none" shape-rendering="geometricPrecision" aria-hidden="true">
    <defs>
      <marker id="wm-arrow-written" viewBox="0 0 10 10" refX="7.8" refY="5" markerWidth="8.2" markerHeight="8.2" data-base-size="8.2" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1.5L9.2 5L1 8.5L2.9 5z" fill="#f5c66b"/>
      </marker>
      <marker id="wm-arrow-planned" viewBox="0 0 10 10" refX="7.8" refY="5" markerWidth="7.6" markerHeight="7.6" data-base-size="7.6" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1.5L9.2 5L1 8.5L2.9 5z" fill="#74dcff"/>
      </marker>
      <marker id="wm-arrow-in" viewBox="0 0 10 10" refX="7.8" refY="5" markerWidth="9.2" markerHeight="9.2" data-base-size="9.2" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1.4L9.3 5L1 8.6L2.9 5z" fill="#3ee0c8"/>
      </marker>
      <marker id="wm-arrow-out" viewBox="0 0 10 10" refX="7.8" refY="5" markerWidth="9.2" markerHeight="9.2" data-base-size="9.2" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1.4L9.3 5L1 8.6L2.9 5z" fill="#ffd266"/>
      </marker>
    </defs>
    <g class="story-bg-layer">${bgPaths.join('')}</g>
    <g class="story-active-layer">${inMarkup}${outMarkup}</g>
    ${hasPlace ? `<g class="story-beacon${activeStep.written?'':' is-planned'}" transform="translate(${ax} ${ay})">
      <circle class="beacon-ring beacon-ring-1" r="10" data-base-r="10" fill="none" stroke="${activeStep.written?'#ffd266':'#74dcff'}" vector-effect="non-scaling-stroke"/>
      <circle class="beacon-ring beacon-ring-2" r="10" data-base-r="10" fill="none" stroke="${activeStep.written?'#3ee0c8':'#74dcff'}" vector-effect="non-scaling-stroke"/>
      <circle class="beacon-core" r="4.2" data-base-r="4.2" fill="${activeStep.written?'#ffd573':'#74dcff'}"/>
    </g>` : ''}
  </svg>${routePills.join('')}`;
}

function activeStepOverlay(step) {
  const x = Number(step.place.x), y = Number(step.place.y);
  const chars = step.characters || [];
  const avatars = chars.map((person, i) => {
    const accent = characterAccent(person);
    const seal = sealChars(person.name);
    const content = validCharacterAvatar(person.avatar)
      ? `<img src="${e(person.avatar)}" alt="${e(person.name)}">`
      : `<span>${e(seal)}</span>`;
    return `<button type="button" class="map-cast-avatar" style="--av-accent:${accent};--av-i:${i}" data-action="world-char-focus" ${idattr(person.id)} aria-label="${e(person.name)}" title="${e(person.name)}${person.role ? ' · ' + person.role : ''}">
      <span class="map-cast-disc">${content}</span>
    </button>`;
  }).join('');
  return `<div class="map-active-stage${step.written?'':' is-unwritten'}" style="left:${x}%;top:${y}%">
    <div class="map-stage-badge">${icon(step.written?'spark':'clock',10)}<span>${e(step.shortTag)} · ${e(step.title)}${step.written?'':'（未写）'}</span></div>
    ${avatars ? `<div class="map-cast-cluster" aria-label="当前剧情点人物">${avatars}</div>` : ''}
  </div>`;
}

function worldTimelineDock(book, story, activeStep, ui) {
  const { steps, writtenCount } = story;
  const curIdx = activeStep ? activeStep.index : 0;
  const playing = Boolean(ui.worldPlaying);
  const isWritten = Boolean(activeStep?.written);
  const fromNames = (activeStep?.incoming || []).map((ed) => `${ed.fromStep.shortTag}·${ed.fromStep.place.name}`).slice(0, 3);
  const toNames = (activeStep?.outgoing || []).map((ed) => `${ed.toStep.shortTag}·${ed.toStep.place.name}`).slice(0, 3);
  const hasRoutes = fromNames.length > 0 || toNames.length > 0;
  const stepNote = (activeStep?.incoming?.[0]?.note || activeStep?.outgoing?.[0]?.note || activeStep?.note || '').slice(0, 96);
  const pct = steps.length > 1 ? (curIdx / (steps.length - 1)) * 100 : 0;
  const lastWrittenIdx = steps.findLastIndex((s) => s.written);
  const writtenPct = lastWrittenIdx >= 0 && steps.length > 1 ? (lastWrittenIdx / (steps.length - 1)) * 100 : 0;
  return `<section class="world-timeline-dock" aria-label="全书剧情时间轴">
    <div class="wtl-head">
      <div class="wtl-controls">
        ${ib('world-step-prev','上一个时间点','chevron','class="wtl-prev" '+(curIdx<=0?'disabled':''))}
        ${btn('world-step-play',playing?'暂停':'演示',playing?'close':'spark',playing?'primary small':'subtle small','title="自动按章节顺序演示已写剧情轨迹"')}
        ${ib('world-step-next','下一个时间点','chevron',curIdx>=steps.length-1?'disabled':'')}
      </div>
      <div class="wtl-now">
        <span class="badge ${isWritten?'amber':'muted'}">${e(activeStep?.shortTag || '')}${isWritten?'':' · 待写'}</span>
        <strong>${e(activeStep?.title || '')}</strong>
        ${activeStep?.place ? `<span class="wtl-place">${icon('pin',12)}${e(activeStep.place.name)}</span>` : '<span class="muted">地点待定</span>'}
        ${hasRoutes
          ? `${fromNames.length ? `<span class="wtl-flow is-in" title="剧情来源">← 来自 ${e(fromNames.join(' / '))}</span>` : ''}
             ${toNames.length ? `<span class="wtl-flow is-out" title="剧情去向">去往 ${e(toNames.join(' / '))} →</span>` : ''}`
          : (!isWritten ? '<span class="wtl-flow is-plan">尚未撰写正文 · 暂无规划连线</span>' : '')}
        ${activeStep?.chapterId ? btn('chapter',isWritten?'读本章':'去写本章','file','subtle small',idattr(activeStep.chapterId)) : ''}
      </div>
      <div class="wtl-cast-mini">
        ${(activeStep?.characters || []).map((c) => {
          const accent = characterAccent(c);
          return `<span class="wtl-avatar-chip" style="--av-accent:${accent}" title="${e(c.name)}${c.role?' · '+c.role:''}">${validCharacterAvatar(c.avatar)?`<img src="${e(c.avatar)}" alt="">`:`<i>${e(sealChars(c.name))}</i>`}${e(c.name)}</span>`;
        }).join('') || '<span class="muted">暂无出场人物</span>'}
      </div>
    </div>
    ${stepNote ? `<p class="wtl-note">${e(stepNote)}</p>` : ''}
    <div class="wtl-track-wrap">
      <div class="wtl-track-written" style="width:${writtenPct.toFixed(2)}%" title="已写进度：${writtenCount} / ${steps.length}"></div>
      <div class="wtl-track-fill" style="width:${pct.toFixed(2)}%"></div>
      <input type="range" class="wtl-scrubber" id="world-timeline-scrubber" min="0" max="${Math.max(0, steps.length - 1)}" step="1" value="${curIdx}" aria-label="拖动切换全书剧情时间点">
      <div class="wtl-milestones">
        ${steps.map((s, i) => {
          const pos = steps.length > 1 ? (i / (steps.length - 1)) * 100 : 50;
          const isVol = s.kind === 'volume';
          const showLabel = steps.length <= 14 || i === 0 || i === steps.length - 1 || i === curIdx || i === lastWrittenIdx || (isVol && i % 2 === 0) || (!isVol && i % Math.ceil(steps.length / 9) === 0);
          return `<button type="button" class="wtl-dot${i===curIdx?' active':s.written?' written':' planned'}${isVol?' is-vol':''}" style="left:${pos.toFixed(2)}%" data-action="world-step" ${idattr(s.id)} title="${e(s.shortTag+' · '+s.title+(s.place?'（'+s.place.name+'）':'')+(s.written?' [已写]':' [未写]'))}">
            <i></i>${showLabel ? `<span>${e(s.shortTag)}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}

function worldDetails(book, ui, place, faction, event, connected, overviewPlaces, activeStep = null) {
  const location = event ? eventPlace(book,event) : place;
  const region = (book.places || []).find((p) => p.id===location?.parent);
  const list = place ? (book.places || []).filter((p) => p.parent===place.id) : overviewPlaces;
  const distinct = ui.worldStory ? connected.filter((link) => !location || link.place.id===location.id || link.place.parent===location.id) : [];
  return `${event ? `<span class="rail-icon amber">${icon('flag',20)}</span><small>${e(event.date || activeStep?.shortTag || '日期待定')} · ${e(location?.name || event.place || '待标注')}</small><h3>${e(event.title)}</h3><p>${e(event.note)}</p>
      <div class="actions">${edit('events',event.id)}${idx(book,event.chapter)?btn('chapter','打开章节','file','subtle',idattr(event.chapter)):''}</div>` :
    place ? `<span class="rail-icon mint">${icon('pin',20)}</span><small>${e(place.kind)}${region?' · '+e(region.name):''}</small>
      <h3>${e(place.name)}</h3><p>${e(place.note)}</p><div class="actions">${edit('places',place.id)}
        ${place.kind==='地区' ? btn('edit-entry','新增下属地点','plus','subtle','data-kind="places" data-parent="'+e(place.id)+'"') : ''}</div>` :
    faction ? `<span class="rail-icon ${e(faction.color)}">${icon('flag',20)}</span><small>${e(faction.kind)} · ${e(faction.region)}</small><h3>${e(faction.name)}</h3><p>${e(faction.note)}</p>${edit('factions',faction.id)}
      <h4>领地争夺</h4><div class="adjacent">${book.factions.filter((f) => f.id!==faction.id && (f.id===faction.rival || f.rival===faction.id)).map((f) =>
        btn('faction',f.name,'flag','side-link',idattr(f.id))).join('') || '<p class="muted">暂无争夺记录</p>'}</div>` :
    '<h3>地理索引</h3>'}
    ${list.length && !event ? `<h4>${place?'所属城镇与地标':'地图地点'}</h4><div class="adjacent">${list.map((p) =>
      btn('world-place',p.name,p.kind==='地区'?'map':'pin','side-link',idattr(p.id))).join('')}</div>` : ''}
    ${ui.worldStory ? `<h4>地点剧情</h4><div class="adjacent">${distinct.map(({event:related,place:here,step}) =>
      `<div class="atlas-event-row">${btn('world-step',related.title,'flag','side-link',idattr(step.id))}<small>${e(step.shortTag)} · ${e(here.name)}</small></div>`).join('') ||
      '<p class="muted">此处暂无已标注的剧情事件。</p>'}</div>` : ''}
    ${!place && !event && !faction && !overviewPlaces.length ? empty('添加第一个地点。','map') : ''}`;
}
