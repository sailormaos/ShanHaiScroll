import { newBook, levels, loreSettingSection, bookWritingRules, summarizeConstraintTitle, ensurePlaces } from './data.js';
import { characterGenders } from './chapter-elements.js';
import { e, html, plain, words, fmt, icon, btn, badge, ib, empty, idattr } from './ui.js';
import { field, modalHeader } from './forms.js';
import { guideProposal, resolveGuideReferences } from './world-guide.js';

const genres=['玄幻','仙侠','都市','科幻','历史','言情','悬疑','武侠','奇幻','末世','游戏','军事'];
const categories=['言情','玄幻仙侠','都市现代','科幻未来','历史架空','游戏异界','悬疑冒险','言情古风','武侠江湖','军事战争','末世废土','奇幻冒险'];
const templateFilters=[...categories,'穿越','异兽','重生'];
const plotStyles=['五幕式','三幕式','英雄之旅','起承转合','序破急'];
const styleChoices=['轻松搞笑','热血燃向','严肃深沉','细腻温情','黑暗压抑','诙谐讽刺','史诗磅礴','清新治愈'];
const storyTags={
  叙事套路:['系统流','升级流','无敌流','种田流','练功流','技术流','宠物流','鉴宝流','直播流','经营流','建设流','领主流','签到流','抽奖流','模拟器流'],
  角色处境:['重生','穿越','复仇','废柴逆袭','天才','孤儿','替身','卧底','双重身份','隐世','回归','流亡'],
  题材方向:['异兽','古今穿越','先婚后爱','破镜重圆','双向暗恋','志怪','争霸','群像','冒险','职场','美食','星际','探案','校园','末日求生','权谋','军旅','经营','神话','异能'],
  节奏风格:['快节奏','慢热','热血燃向','爽文','轻喜剧','日常','暗黑','烧脑','治愈','反转','悬念','史诗','写实','紧张']
};
const powers={
  修炼类:['修仙体系','仙道体系','武道体系','斗气体系','内力体系','炼体体系','炼丹体系','符箓体系','阵法体系'],
  超凡类:['魔法体系','异能体系','血脉体系','契约体系','神格体系','灵魂体系','精神体系','元素体系','超能体系'],
  职业类:['职阶体系','猎人体系','工匠体系','商道体系','医术体系','厨艺体系','御兽体系','职业进阶'],
  科技类:['科技体系','机甲体系','基因体系','赛博体系','星舰体系','智能体系','能源体系'],
  特殊类:['气运体系','信仰体系','诡异规则','梦境体系','轮回体系','卡牌体系','无力量体系']
};
const gifts={
  系统类:['系统金手指','签到金手指','抽奖金手指','商城金手指','任务金手指','模拟器金手指','面板金手指','属性金手指','成就金手指'],
  能力类:['重生记忆','天眼','读心','时间回溯','空间移动','预知','复制','推演','治疗','无限学习'],
  外物类:['随身空间','神兵','秘籍','戒指','灵宠','古物','伴生器'],
  身份类:['继承人','隐藏血脉','转世','神选','双重身份','王族','异世来客','师承'],
  特殊类:['运气','愿望','梦境','交换','契约','过去来信','无金手指']
};
const audience=['男频 · 青年向','男频 · 成人向','女频 · 青年向','女频 · 成人向','青少年向','全年龄向'];
const presets=[['短篇','1–10 万字'],['中篇','10–50 万字'],['长篇','50–200 万字'],['超长篇','200–500 万字']];
export const storyArchitectureChoices={
  genre:genres,audience,structure:plotStyles,style:styleChoices,power:Object.values(powers).flat(),
  gift:Object.values(gifts).flat(),length:presets.map(([,label])=>label)
};
const architectureTextFields={title:['小说名称',100],protagonist:['主角名称',60],conflict:['主要冲突',1600]};
export function trackArchitectureEdit(draft,key) {
  if (key==='lengthMode' || key==='customLength') key='length';
  if (Object.hasOwn(architectureTextFields,key) || Object.hasOwn(storyArchitectureChoices,key)) draft.architectureEdits.add(key);
}
function keepArchitectureField(draft,key) {
  if (key==='length' && draft.lengthMode==='custom') return draft.architectureEdits.has(key) && Boolean(draft.customLength.trim());
  return draft.architectureEdits.has(key) && Boolean(draft[key]?.trim());
}
const architectureLabels={title:'小说名称',protagonist:'主角名称',conflict:'主要冲突',genre:'小说类型',
  audience:'受众定位',structure:'情节结构',style:'风格偏好',power:'力量体系',gift:'金手指',length:'篇幅字数'};
export function architectureLocks(draft) {
  const labels=Object.entries(architectureLabels).filter(([key])=>keepArchitectureField(draft,key)).map(([,label])=>label);
  if (draft.architectureTagEdits.size) labels.push('标签');
  return labels.length?`<small>保留手动设定 · ${e(labels.join('、'))}</small>
    ${btn('build-unlock-architecture','允许 AI 重选','','subtle',draft.busy?'disabled':'')}`:'';
}
export function architectureContext(draft) {
  const fields=[...Object.keys(architectureTextFields),...Object.keys(storyArchitectureChoices)];
  return {
    direction:draft.direction.trim(),
    outline:draft.mode==='outline'?draft.outline.trim():'',
    recognizedSections:draft.mode==='outline'?copyOutlineResults(draft.outlineResults):{},
    adopted:draft.mode==='discuss'?draft.adopted:[],
    current:Object.fromEntries(fields.filter((key)=>keepArchitectureField(draft,key)).map((key)=>
      [key,key==='length' && draft.lengthMode==='custom'?draft.customLength+' 字':draft[key]])),
    tags:[...draft.architectureTagEdits].filter(([,keep])=>keep).map(([tag])=>tag),
    excludedTags:[...draft.architectureTagEdits].filter(([,keep])=>!keep).map(([tag])=>tag),
    choices:storyArchitectureChoices
  };
}
function architectureChoice(key,value) {
  if (typeof value!=='string') return undefined;
  const normalize=(text)=>text.normalize('NFKC').replace(/[–—−]/g,'-').replace(/[\s·・]/g,'');
  const selected=normalize(value);
  if (key==='length') {
    const preset=presets.find(([label])=>label===selected);
    if (preset) return preset[1];
  }
  return storyArchitectureChoices[key].find((option)=>normalize(option)===selected);
}
export function applyGeneratedArchitecture(draft,result) {
  if (!result || typeof result!=='object' || Array.isArray(result)) throw new Error('模型未返回可用的故事架构。');
  const changes={},missing=[];
  for (const [key,[label,limit]] of Object.entries(architectureTextFields)) {
    if (keepArchitectureField(draft,key)) continue;
    let value=typeof result[key]==='string'?result[key].trim():'';
    if (key==='protagonist' && value) {
      value=value.split(/\r?\n/).map((line)=>line.trim()).find(Boolean) || '';
      value=value.replace(/[（(][^）)]*[）)]\s*$/,'').trim();
    }
    if (!value || key==='protagonist' && value.length>limit) missing.push(label);
    else changes[key]=value.slice(0,limit);
  }
  const defaults={...freshBuild(),power:'无力量体系',gift:'无金手指'};
  for (const key of Object.keys(storyArchitectureChoices)) {
    if (keepArchitectureField(draft,key)) continue;
    const value=architectureChoice(key,result[key]);
    if (value) {
      changes[key]=value;
      if (key==='length') changes.lengthMode='preset';
    }
    else if (key==='power' || key==='gift') changes[key]=defaults[key];
    else if (key==='genre' || result[key]) missing.push(architectureLabels[key]);
  }
  const suggested=Array.isArray(result.tags)?result.tags.filter((tag)=>typeof tag==='string')
    .map((tag)=>tag.trim()).filter((tag)=>tag.length>0 && tag.length<=24).slice(0,8):[];
  const included=[...draft.architectureTagEdits].filter(([,keep])=>keep).map(([tag])=>tag);
  if (Array.isArray(result.tags)) changes.tags=[...new Set([...included,...suggested.filter((tag)=>draft.architectureTagEdits.get(tag)!==false)])];
  Object.assign(draft,changes);
  return missing;
}
const romanceTemplates = [
  ['time-crossing','古代穿越','言情古风','修复师穿成即将被退婚的织女，为保住染坊与替她挡下退婚的巡检结盟。','无力量体系','起承转合','穿越 市井 先婚后爱','异世来客','细腻温情','证据可以洗清织女的嫌疑，却会连累曾替她作保的巡检。'],
  ['beast','异兽契约','奇幻冒险','驯兽师为救一头受伤的异兽签下共感契约，才发现它化作人形后是城中悬赏的逃犯。','御兽体系','五幕式','异兽 契约 冒险','契约','细腻温情','她必须找出解除共感的方法，否则两人的伤势会彼此传递。'],
  ['two-worlds','古今往返','言情古风','花店店主每天打烊后都会踏入百年前的同一条街，和一位替陌生人寄信的青年渐渐熟悉。','无力量体系','三幕式','穿越 古今穿越 慢热','古物','清新治愈','寄出的最后一封信可以挽回一场旧日事故，也会改变两人第一次见面的那天。'],
  ['strange-tales','山海志怪','奇幻冒险','替妖怪写告别信的抄书人，接到一封由昔日恋人留下、收信人却是自己的信。','契约体系','起承转合','志怪 异兽 破镜重圆','无金手指','细腻温情','送达信件会使写信人忘记这段关系，她必须决定何时交信。'],
  ['old-neighborhood','都市重逢','都市现代','为旧街区做口述史的记者，遇见负责改造方案的前任，两人必须一起完成最后一轮走访。','无力量体系','三幕式','都市 职场 破镜重圆','无金手指','细腻温情','采访揭开的旧事关系到居民的安置，也迫使两人面对当年分开的原因。']
].map(([id,name,category,summary,power,structure,tags,gift,style,conflict])=>({
  id:'romance-'+id,name,category,genre:'言情',summary,power,structure,tags:tags.split(' '),target:'女频 · 青年向',gift,style,conflict
}));
const classicTemplates = [
  ['修仙问道','玄幻仙侠','仙侠','凡人逆天修仙，一步步踏上巅峰的修炼传奇','修仙体系','五幕式','修仙体系 升级流 重生'],
  ['玄幻大世界','玄幻仙侠','玄幻','宏大世界观下的斗气修炼与大陆争霸','斗气体系','五幕式','升级流 争霸 系统流'],
  ['武道至尊','玄幻仙侠','玄幻','以武入道，打破天地枷锁的武修传奇','武道体系','英雄之旅','练功流 升级流 废柴逆袭'],
  ['炼丹宗师','玄幻仙侠','仙侠','以丹入道，炼丹师的逆袭崛起之路','炼丹体系','五幕式','技术流 升级流 经营流'],
  ['气运之子','玄幻仙侠','玄幻','天命加身，气运逆天的传奇主角','气运体系','五幕式','系统流 升级流 天才'],
  ['洪荒封神','玄幻仙侠','仙侠','洪荒时代诸神争锋，演绎封神大战传奇','仙道体系','五幕式','争霸 群像 升级流'],
  ['太古战神','玄幻仙侠','玄幻','无敌战体横推一切，以力证道的至强之路','炼体体系','英雄之旅','无敌流 升级流 热血燃向'],
  ['符篆天师','玄幻仙侠','仙侠','画符驱邪，符道传人的捉妖修仙之路','符箓体系','五幕式','技术流 升级流 探案'],
  ['都市重生','都市现代','都市','重回巅峰起点，逆转人生轨迹的都市传奇','无力量体系','五幕式','重生 经营流 快节奏'],
  ['都市异能','都市现代','都市','觉醒超能力的普通人在都市中的冒险','异能体系','三幕式','系统流 升级流 快节奏'],
  ['商战风云','都市现代','都市','从底层逆袭的商业巨子成长史','无力量体系','五幕式','经营流 快节奏 职场','男频 · 成人向'],
  ['签到打卡','都市现代','都市','每日签到获取奖励，开启不一样的人生','无力量体系','五幕式','签到流 系统流 日常'],
  ['娱乐天王','都市现代','都市','重生娱乐圈，从无名小卒到巨星的传奇之路','无力量体系','五幕式','重生 娱乐圈 经营流'],
  ['医道圣手','都市现代','都市','身怀绝世医术，救死扶伤的都市传奇','无力量体系','五幕式','医术 技术流 日常'],
  ['电竞之巅','都市现代','都市','从青训到世界赛，电竞少年的荣耀征途','无力量体系','英雄之旅','电竞 快节奏 热血燃向','青少年向'],
  ['美食大师','都市现代','都市','厨艺惊天的美食传奇，一口征服天下','无力量体系','三幕式','美食 经营流 日常','全年龄向'],
  ['星际远征','科幻未来','科幻','人类走出地球，征服星辰大海的宇宙史诗','科技体系','英雄之旅','星际 探险 争霸'],
  ['末世危机','末世废土','末世','文明崩塌后的生存与重建之路','基因体系','五幕式','末日求生 升级流 快节奏'],
  ['机甲战争','科幻未来','科幻','驾驶巨型机甲守护家园的热血战斗','机甲体系','五幕式','星际 升级流 技术流'],
  ['赛博朋克','科幻未来','科幻','高科技低生活的近未来都市暗战','赛博体系','三幕式','技术流 快节奏 烧脑','男频 · 成人向'],
  ['边关新律','历史架空','历史','新任县令用一份契约改变边城的命运','无力量体系','起承转合','权谋 经营 写实'],
  ['副本守门人','游戏异界','游戏','失业玩家成了游戏世界里最后的守门人','职业进阶','英雄之旅','升级流 冒险'],
  ['雾港失踪案','悬疑冒险','悬疑','封港之夜，失踪者的航海日志被送回岸上','无力量体系','三幕式','探案 悬念 反转'],
  ['长街待君','言情古风','言情','两位昔日知己在重查旧案时再度相遇','无力量体系','起承转合','双重身份 细腻温情','女频 · 青年向'],
  ['寒江刀客','武侠江湖','武侠','一封被送错的书信引出十年前的江湖旧盟','内力体系','五幕式','群像 冒险'],
  ['黎明防线','军事战争','军事','边防小队必须在补给耗尽前找到援军','无力量体系','三幕式','军旅 群像 写实'],
  ['北境信使','奇幻冒险','奇幻','年轻的信使踏上会抹去来路的邮差古道','魔法体系','英雄之旅','冒险 史诗']
].map(([name,category,genre,summary,power,structure,tags,target='男频 · 青年向'],index)=>
  ({id:'template-'+index,name,category,genre,summary,power,structure,tags:tags.split(' '),target}));
export const catalogue = [...romanceTemplates,...classicTemplates.filter(({genre})=>genre==='言情'),
  ...classicTemplates.filter(({genre})=>genre!=='言情')];
export const outlineSections=[
  '基本信息',
  '世界观','故事核心','地图','势力阵营','货币体系',
  '力量体系','功法体系','特殊设定','物品',
  '角色','人物关系',
  '大纲','支线故事','伏笔','时间线','情节脉络'
];
const sectionAliases={
  '世界观设定':'世界观','核心设定':'故事核心',
  '地理地图':'地图','地理设定':'地图','地点':'地图',
  '势力组织':'势力阵营','阵营':'势力阵营',
  '角色管理':'角色','人物':'角色','人物设定':'角色',
  '人物关系图':'人物关系','关系':'人物关系','关系网':'人物关系',
  '道具':'物品','物品列表':'物品',
  '大纲设定':'大纲','章节大纲':'大纲','分卷大纲':'大纲',
  '支线':'支线故事','副线':'支线故事',
  '伏笔管理':'伏笔',
  '事件时间轴':'时间线','历史时间线':'时间线',
  '情节结构':'情节脉络','剧情脉络':'情节脉络','剧情结构':'情节脉络'
};
export const outlineFields=[
  ['小说名称','主角名称','小说类型','受众定位','篇幅字数'],
  ['世界类型','时代背景','核心规则','地理环境','社会结构','历史背景','特殊元素','主要冲突','势力格局'],
  ['核心主题','核心冲突','重大赌注','预期悬念','结局方向','结局走向'],
  ['地点名称','地点类型','所属地区','地点介绍'],
  ['势力名称','势力类型','所在区域','势力目标'],
  ['货币名称','兑换规则'],
  ['力量体系','境界顺序'],
  ['功法名称','限制'],
  ['名称','规则'],
  ['物品名称','物品类型','持有人','首次出现','用途'],
  ['姓名','类型','性别','阵营','境界','别名','年龄','外貌','简介','表层性格','中层性格','内核性格'],
  ['角色一','角色二','关系类型','关系说明'],
  ['全书总纲','第一卷','卷纲','第一章'],
  ['支线名称','关键人物','推进节点','支线说明'],
  ['伏笔名称','埋设','回收','埋收说明'],
  ['事件名称','时间','地点','关联章节','关联支线','事件详情'],
  ['主线','起点','终点','关联说明']
];
export const outlineTemplate=outlineSections.map((title,index)=>'=== '+title+' ===\n'+outlineFields[index].map((item)=>'['+item+']').join('\n')).join('\n\n');
function outlineHeading(line) {
  const marked=line.trim().match(/^={2,}\s*(.+?)\s*={2,}$|^#{1,6}\s+(.+?)\s*#*$|^【\s*(.+?)\s*】$|^\d+[.、]\s*(.+)$/);
  if (!marked) return '';
  const candidate=marked.slice(1).find(Boolean)?.replace(/[:：]$/,'').trim();
  const title=sectionAliases[candidate] || candidate;
  return outlineSections.includes(title) ? title : '';
}
export function parseOutline(text) {
  const blocks=Object.fromEntries([...outlineSections,'未分段原文'].map((title)=>[title,[]]));
  let current='', buffer=[];
  function commit() {
    const section=current || '未分段原文';
    const value=buffer.join('\n').trim();
    if (value) blocks[section].push(value);
    buffer=[];
  }
  for (const line of text.replace(/\r/g,'').split('\n')) {
    const title=outlineHeading(line) || (line.trim()==='=== 未分段原文 ==='?'未分段原文':'');
    if (title) {
      commit(); current=title;
    } else buffer.push(line);
  }
  commit();
  const source=blocks.未分段原文.join('\n\n');
  if (!blocks.大纲.some(hasOutlineContent) && splitManuscript(source).some(({title})=>title!=='正文')) blocks.大纲.push(source);
  return blocks;
}
export function outlineField(block, label) {
  const names=[label,...(fieldAliases[label] || [])];
  const lines=block?.matchAll(/^\s*(?:\[([^\]]+)\][ \t]*|([^：:\n]+)[：:][ \t]*)([^\n]*)/gm);
  for (const line of lines || []) if (names.includes((line[1] || line[2]).trim()) && line[3].trim()) return line[3].trim();
  return '';
}
function hasOutlineContent(part) {
  return Boolean(part.replace(/^\s*\[[^\]]+\]\s*$/gm,'').trim());
}
export function outlineBlocks(draft) {
  const blocks=parseOutline(draft.outline);
  for (const section of outlineSections) {
    const result=draft.outlineResults[section];
    if (result?.text && !result.stale && (result.edited || !blocks[section].some(hasOutlineContent))) blocks[section]=[result.text];
  }
  return blocks;
}
export function copyOutlineResults(results = {}) {
  return Object.fromEntries(outlineSections.flatMap((section)=>{
    const text=results?.[section]?.text;
    return !results?.[section]?.stale && typeof text==='string' && hasOutlineContent(text) ?
      [[section,{text,...(results[section].edited?{edited:true}:{})}]] : [];
  }));
}
const fieldAliases={
  小说名称:['书名','作品名'],主角名称:['主角','主人公'],小说类型:['题材','体裁'],
  篇幅字数:['篇幅','预计字数'],姓名:['角色姓名','人物姓名','主角名称','主角','主人公'],
  角色一:['甲方','人物A','人物一','关系起点'],角色二:['乙方','人物B','人物二','关系终点'],
  关系类型:['关系'],关系说明:['说明','关系描述'],
  地点名称:['地点','地名'],势力名称:['势力','阵营'],境界顺序:['修炼等级'],
  支线名称:['支线','副线名称'],事件名称:['事件','时间线事件']
};
const outlineCues={
  世界观:/世界规则|灵气复苏|世界由|世界分为|架空王朝|纪元|人魔共存|天地法则/,
  故事核心:/核心(?:主题|冲突|矛盾)|故事主题|最大的赌注|核心悬念|最终抉择/,
  角色:/主角|主人公|配角|反派|重要人物/,
  人物关系:/师徒|仇敌|宿敌|恋爱|暗恋|青梅竹马|同盟|旧识|亲属|母女|父子|兄妹|夫妻|主仆/,
  支线故事:/支线|副线|成长线|复仇线|权谋线|探案线|感情副线/,
  时间线:/时间线|第.{1,6}年|年前|冬至|初春|深秋|爆发|遇险|逃离|决战/,
  情节脉络:/主线|故事开端|中段转折|最后决战|因果|推动/,
  伏笔:/伏笔|埋下线索|埋设线索|呼应前文|回收线索/,
  地图:/地图|坐落于|地处|地理分布|位于.{0,22}(?:山脉|平原|城镇|河流|岛屿)/,
  势力阵营:/势力|阵营|几大宗门|效忠|结盟/,
  力量体系:/力量体系|修炼体系|境界(?:分为|依次|从)|等级(?:依次|分为)|从练气到/,
  特殊设定:/特殊设定|金手指|独有规则|特殊能力|专属能力/,
  货币体系:/货币|通用币|流通媒介|兑换比例|计价|[铜银金]币(?:兑换|等于)/,
  物品:/道具|法宝|丹药|法器|随身物品|关键物品/,
  功法体系:/功法|心法|武学体系|独门绝技|修习.{0,16}(?:诀|经|术)/
};
export function recognizeOutlineLocally(text,section,structuredOnly=false) {
  const index=outlineSections.indexOf(section);
  if (index<0) return '';
  const explicit=parseOutline(text)[section].filter(hasOutlineContent);
  if (explicit.length) return explicit.join('\n\n');
  const entries=new Set();
  const fields=outlineFields[index].filter((field)=>!['名称','规则','类型','简介'].includes(field));
  const headings=[section,...Object.keys(sectionAliases).filter((alias)=>sectionAliases[alias]===section)];
  for (const raw of text.split(/\r?\n|(?<=[。！？])\s*/)) {
    const line=raw.trim().replace(/^(?:[-*]|#{1,6})\s+/, '');
    if (!line || outlineHeading(line) || /^\[[^\]]+\]$/.test(line)) continue;
    const match=line.match(/^(?:\[([^\]]+)\]\s*|([^:：]{1,18})[:：]\s*)(.+)$/);
    const label=match?.[1] || match?.[2];
    const content=match?.[3].trim();
    const field=fields.find((name)=>name===label || fieldAliases[name]?.includes(label));
    if (field && content) entries.add(`[${field}]${content}`);
    else if (!structuredOnly && headings.includes(label) && content) entries.add(content);
    else if (!structuredOnly && outlineCues[section]?.test(line)) entries.add(line);
  }
  return [...entries].join('\n');
}
export const discussionStepMeta=[
  {step:'核心创意与冲突',phase:'第 1 步 · 定方向',hint:'一次敲定题材风格、主角初始困境、核心卖点/金手指思路与最大主冲突（自动同步左侧故事架构）。',
    arch:['故事基础','核心设定与流派','结构与风格','主要冲突'],world:['故事核心'],section:'core'},
  {step:'世界格局与势力',phase:'第 2 步 · 搭舞台',hint:'承接上步核心冲突，搭建世界观底层规则、核心地理舞台与各方势力阵营格局。',
    arch:[],world:['世界观设定','地理地图','势力阵营'],section:'worldview'},
  {step:'力量规则与器物',phase:'第 3 步 · 定规则',hint:'承接世界格局，敲定力量成长体系、功法特色、货币/稀缺资源以及关键特殊设定与核心器物。',
    arch:['力量体系与金手指'],world:['力量体系','功法体系','货币体系','特殊设定','物品列表'],section:'power'},
  {step:'核心角色与关系',phase:'第 4 步 · 塑人物',hint:'在既定势力与规则中塑造主角深度人设、女主/导师/反派阵容以及彼此的人物关系网。',
    arch:[],world:['角色管理','人物关系图'],section:'core'},
  {step:'主线脉络与伏笔',phase:'第 5 步 · 串剧情',hint:'串联前 4 步的人物、势力与规则，规划大纲大势、重要支线、核心伏笔与关键时间线事件。',
    arch:[],world:['大纲设定','支线故事','伏笔管理','时间线','情节脉络'],section:'outline'},
  {step:'自由补充',phase:'可选 · 查漏补缺',hint:'如有额外脑洞或想深挖的局部细节，可基于前 5 步继续碰撞；否则可直接一键构建。',
    arch:[],world:[],section:'worldview'}
];
export const discussionSteps=discussionStepMeta.map(({step,hint})=>[step,hint]);
const archCoverageList=['故事基础','核心设定与流派','结构与风格','力量体系与金手指','主要冲突'];
const worldCoverageList=['世界观设定','故事核心','地理地图','势力阵营','货币体系','力量体系','功法体系','特殊设定','角色管理','人物关系图','物品列表','大纲设定','支线故事','伏笔管理','时间线','情节脉络'];

export const discussionCoreCount=5;
export function discussionProgress(draft) {
  const adoptedSteps=new Set((draft.adopted || []).map((note)=>note.step));
  const skippedSteps=draft.skippedSteps instanceof Set?draft.skippedSteps:new Set();
  const core=discussionStepMeta.slice(0,discussionCoreCount);
  const coveredCore=core.filter(({step})=>adoptedSteps.has(step)).length;
  const handledCore=core.filter(({step})=>adoptedSteps.has(step) || skippedSteps.has(step)).length;
  const coveredArch=new Set();
  const coveredWorld=new Set();
  for (const meta of discussionStepMeta) {
    if (!adoptedSteps.has(meta.step)) continue;
    for (const a of meta.arch) coveredArch.add(a);
    for (const w of meta.world) coveredWorld.add(w);
  }
  if (draft.title?.trim() || draft.direction?.trim()) coveredArch.add('故事基础');
  if (draft.tags?.length) coveredArch.add('核心设定与流派');
  if (draft.style?.trim()) coveredArch.add('结构与风格');
  if (draft.conflict?.trim()) coveredArch.add('主要冲突');
  const ready=handledCore>=core.length || (coveredCore>=4 && adoptedSteps.has('主线脉络与伏笔'));
  return {
    adoptedSteps,skippedSteps,coreCount:core.length,coveredCore,handledCore,
    coveredArch,coveredWorld,archTotal:archCoverageList.length,worldTotal:worldCoverageList.length,ready
  };
}
export function freshBuild() {
  return {
    mode:'template', section:0, title:'', protagonist:'', direction:'', genre:'仙侠', tags:[], customTag:'',
    audience:audience[0], length:presetLength(), lengthMode:'preset', customLength:'', structure:plotStyles[0],
    autoPlot:false, style:'', power:'修仙体系', gift:'系统金手指', conflict:'', original:true,
    template:'', templateTitle:'', filter:'', query:'', mine:false, outline:'', outlineResults:{}, step:0, variant:'cards', prompt:'', adopted:[],
    skippedSteps:new Set(), rejected:{}, rethinkHint:'', agentReply:'', rethinkRound:0,
    proposals:[], proposal:-1, advance:-1, supplement:'', busy:false, error:'',
    plotTitle:'', plotGenre:'', plotChapters:'', plotCore:'', plotCast:'', plotScenes:'', plotWorld:'', plotRules:'', plotAutoChapters:true,
    architectureEdits:new Set(), architectureTagEdits:new Map(), architecturePending:false, architectureError:''
  };
}
function presetLength() { return presets[2][1]; }
export function applyStoryTemplate(draft, template) {
  const defaults=freshBuild();
  for (const key of ['style','gift','conflict']) {
    if (typeof template[key]==='string') {
      draft[key]=template[key];
      draft.architectureEdits.delete(key);
    } else if (!keepArchitectureField(draft,key)) draft[key]=defaults[key];
  }
  Object.assign(draft,{
    template:template.id,templateTitle:template.name,genre:template.genre,direction:template.summary,tags:[...(template.tags || [])],
    power:template.power, structure:template.structure,audience:template.target
  });
  for (const key of ['genre','power','structure','audience']) draft.architectureEdits.delete(key);
  draft.architectureTagEdits.clear();
  draft.architectureError='';
}
export function storyLibrary(state) {
  const books=state.books;
  return `<div class="workspace-top library-heading"><div><h1>故事管理</h1><p>${books.length} 部作品</p></div><div class="actions">
      ${btn('upload-novel','导入小说','download','subtle')}
      ${btn('builder','新建故事','plus','primary')}
    </div></div>
    <div class="library-grid">
      ${books.map((book) => `<article class="panel library-card">
        <div class="library-cover"><img src="/assets/cover.webp" alt=""><span>${e([...book.title].slice(0,3).join(''))}</span></div>
        <div class="library-copy"><div class="library-tags">${badge(book.novelSource?'导入小说':book.demo?'示例作品':book.settings.genre||'原创','mint')}</div>
          <h2>${e(book.title)}</h2><p>${book.chapters.length} 章 · ${fmt(book.chapters.reduce((sum,ch)=>sum+words(ch.html),0))} 字</p>
          ${book.novelSource?`<small title="${e(book.novelSource)}">${e(book.novelSource)}</small>`:''}
        </div>
        <div class="library-actions">
          ${btn('switch-book','打开','book','primary',idattr(book.id))}
          ${book.novelSource?btn('analyze-novel','拆解体系','spark','subtle',idattr(book.id)):''}
          ${ib('project','修改故事','edit',idattr(book.id))}
          ${ib('delete-book','删除故事','close',idattr(book.id))}
        </div>
      </article>`).join('')}
      ${books.length?'':empty('新建故事，或导入一份小说开始拆解。','book')}
    </div>`;
}
const steps = ['故事基础','核心设定与流派','结构与风格','力量体系与金手指','主要冲突'];
const control = (name,label,value,extra) => field(name,label,value,extra);
function pills(action,values,current,inverted=false) {
  return `<div class="build-pills">${values.map((value)=>btn(action,value,'','subtle '+((inverted?current.includes(value):current===value)?'active':''),idattr(value))).join('')}</div>`;
}
function pickerGroups(action, groups, value) {
  return Object.entries(groups).map(([group,options],index) => `<details class="build-options" ${index===0?'open':''} data-group="${e(group)}"><summary>${e(group)}<small>${options.length}</small></summary>${pills(action,options,value,Array.isArray(value))}</details>`).join('');
}
function sectionLayout(draft, index) {
  const parts = [
    () => `<div class="build-fields">
      ${control('direction','创作方向（选填）',draft.direction,{type:'textarea',placeholder:'主角想要什么？什么事情打破了原来的生活？'})}
      ${control('title','小说名称',draft.title,{placeholder:'留空时根据设定取名'})}
      ${control('protagonist','主角名称',draft.protagonist,{placeholder:'留空时可由 AI 取名'})}
      <div><span class="build-caption">小说类型</span>${pills('build-genre',genres,draft.genre)}</div></div>`,
    () => `<span class="build-caption">核心设定 / 流派</span><div class="build-pills selected-tags">${draft.tags.map((tag)=>btn('build-tag',tag+' ×','','subtle active',idattr(tag))).join('')}</div>
      <div class="build-inline"><input name="customTag" value="${e(draft.customTag)}" placeholder="自定义标签" aria-label="自定义标签">${ib('build-custom-tag','添加标签','plus')}</div>
      ${pickerGroups('build-tag',storyTags,draft.tags)}
      ${control('audience','受众定位',draft.audience,{choices:audience})}
      <span class="build-caption">篇幅字数</span>${pills('build-length-mode',['预设','自定义'],draft.lengthMode==='preset'?'预设':'自定义')}
      ${draft.lengthMode==='preset' ? control('length','篇幅预设',draft.length,{choices:presets.map(([label,length])=>[length,label+' · '+length])})
        : control('customLength','自定义字数',draft.customLength,{type:'number',min:1,placeholder:'预计字数'})}`,
    () => `<span class="build-caption">情节结构模式</span>${pills('build-structure',plotStyles,draft.structure)}
      <label class="build-toggle"><input name="autoPlot" type="checkbox" ${draft.autoPlot?'checked':''}>自动生成故事线</label>
      <span class="build-caption">风格偏好</span>${pills('build-style',styleChoices,draft.style)}`,
    () => `<span class="build-caption">力量体系 ${badge(draft.power,'mint')}</span>${pickerGroups('build-power',powers,draft.power)}
      <span class="build-caption">金手指类型 ${badge(draft.gift,'blue')}</span>${pickerGroups('build-gift',gifts,draft.gift)}`,
    () => `${control('conflict','主要冲突',draft.conflict,{type:'textarea',placeholder:'描述核心矛盾，以及失去什么的代价…'})}
      <label class="build-toggle"><input name="original" type="checkbox" ${draft.original?'checked':''}>强制原创命名</label>`
  ];
  return parts[index]();
}
function buildRail(draft) {
  return `<aside class="panel build-rail">
    <header><h2>故事架构</h2>${btn('build-reset','重置','undo','subtle')}</header>
    <div class="build-rail-content">
    ${steps.map((label,index) => `<section class="build-accordion">
      <button type="button" data-action="build-section" ${idattr(index)} aria-expanded="${draft.section===index}">
        <span>${index+1}</span><strong>${label}</strong>${icon(draft.section===index?'down':'chevron',14)}
      </button>
      ${draft.section===index?`<div class="build-section-body">${sectionLayout(draft,index)}</div>`:''}
    </section>`).join('')}
    <section class="build-rail-preview" id="build-rail-preview" aria-label="故事预览">${buildRailPreview(draft)}</section>
    </div>
    <footer class="build-rail-actions">
      ${draft.architectureError?`<p class="form-error" role="alert">${e(draft.architectureError)}</p>`:
        '<small>根据创作方向、大纲或已采纳的探讨内容补全。</small>'}
      <div id="build-architecture-locks">${architectureLocks(draft)}</div>
      ${btn('build-fill-architecture',draft.architecturePending?'正在补全故事架构…':'AI生成','spark','primary',
        (draft.busy?'disabled ':'')+'aria-label="AI生成（补全故事架构）"')}
    </footer>
  </aside>`;
}
export function buildRailPreview(draft) {
  const basic=draft.mode==='outline'?outlineBlocks(draft).基本信息.join('\n'):'';
  const title=draft.title.trim() || outlineField(basic,'小说名称') || draft.templateTitle || '未命名故事';
  const protagonist=draft.protagonist.trim() || outlineField(basic,'主角名称');
  const genre=outlineField(basic,'小说类型') || draft.genre;
  const length=draft.lengthMode==='custom'
    ? Number(draft.customLength)>0?fmt(Number(draft.customLength))+' 字':''
    : outlineField(basic,'篇幅字数') || draft.length;
  const fields=[['主角',protagonist],['受众',outlineField(basic,'受众定位') || draft.audience],
    ['风格',draft.style],['力量体系',draft.power],['金手指',draft.gift]];
  return `<h3>故事预览</h3><p class="build-preview-title">${e(title)}</p>
    <div class="build-preview-tags">${badge(genre,'mint')}${badge(draft.structure,'blue')}${length?badge(length,'muted'):''}</div>
    ${draft.direction.trim()? `<p class="build-preview-copy">${e(draft.direction.trim())}</p>`:''}
    <dl>${fields.filter(([,value])=>value).map(([label,value])=>`<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>
    ${draft.conflict.trim()?`<h4>主要冲突</h4><p class="build-preview-copy">${e(draft.conflict.trim())}</p>`:''}
    ${draft.tags.length?`<div class="build-preview-tags">${draft.tags.map((tag)=>badge(tag,'muted')).join('')}</div>`:''}`;
}
const templateSource=(draft,state)=>draft.mine?state.global.storyTemplates || []:catalogue;
export function storyTemplateForm(template) {
  const {genre,audience,structure,power,style,gift}=storyArchitectureChoices;
  return modalHeader('编辑模板',template.name)+`<form id="story-template-edit-form" ${idattr(template.id)}>
    <div class="form-grid">
      ${field('name','模板名称',template.name,{required:true})}
      ${field('genre','小说类型',template.genre,{choices:genre})}
      ${field('summary','创作方向',template.summary,{type:'textarea'})}
      ${field('target','受众定位',template.target,{choices:audience})}
      ${field('structure','情节结构',template.structure,{choices:structure})}
      ${field('power','力量体系',template.power,{choices:power})}
      ${field('gift','金手指',template.gift,{choices:[['','随故事设定'],...gift]})}
      ${field('style','风格',template.style,{choices:[['','随故事设定'],...style]})}
      ${field('tags','标签',(template.tags || []).join('、'),{hint:'用顿号或逗号分隔。'})}
      ${field('conflict','主要冲突',template.conflict,{type:'textarea'})}
      ${typeof template.outline==='string'?field('outline','原始大纲',template.outline,{type:'textarea',required:true}):''}
      <p class="form-error" role="alert"></p>
    </div><footer class="dialog-foot"><div>${btn('close','取消','','subtle')}
      <button type="submit" class="button primary">保存模板</button></div></footer></form>`;
}
export function catalogueCards(draft,state) {
  const source = templateSource(draft,state);
  const query = draft.query.toLowerCase().trim();
  const visible = source.filter((t)=>(!draft.filter || t.category===draft.filter ||
    t.genre===draft.filter || t.tags?.includes(draft.filter))
    && (!query || [t.name,t.genre,t.category,t.summary,...(t.tags || [])].some((value)=>value?.toLowerCase().includes(query))));
  return visible.map((template,index)=>`<article class="template-card ${draft.template===template.id?'selected':''}">
    <button type="button" class="template-card-select" data-action="build-template" ${idattr(template.id)} aria-pressed="${draft.template===template.id}">
    <span class="template-mark ${['mint','blue','amber','pink'][index%4]}">${icon(['spark','book','flag','layers'][index%4],19)}</span>
    <h3>${e(template.name)}</h3><small>${e(template.genre)} · ${template.outline?'大纲模板':e(template.target)}</small>
    ${template.summary?`<p>${e(template.summary)}</p>`:''}<div>${(template.tags || []).slice(0,3).map((tag)=>badge(tag,'muted')).join('')}</div>
    <footer>${e(template.structure)} <i>·</i> ${e(template.power)}</footer>
    </button>${draft.mine?`<div class="template-card-actions">
      ${btn('edit-story-template','编辑','edit','subtle',idattr(template.id)+' aria-label="编辑模板 '+e(template.name)+'"')}
      ${btn('delete-story-template','删除','','danger',idattr(template.id)+' aria-label="删除模板 '+e(template.name)+'"')}
    </div>`:''}</article>`).join('') || empty(draft.mine && !source.length?'还没有保存过模板。':'找不到符合条件的模板。','search');
}
export function outlinePreview(draft, open = new Set()) {
  const blocks=outlineBlocks(draft);
  const filled=outlineSections.filter((section)=>blocks[section].some(hasOutlineContent));
  return `<div class="outline-summary"><strong>已识别 ${filled.length} / ${outlineSections.length} 个区块</strong><span>${Math.round(filled.length/outlineSections.length*100)}% 已填写</span></div>
  ${outlineSections.map((section)=>{
    const result=draft.outlineResults[section];
    const pending=result?.status==='pending';
    const disabled=draft.busy || pending?'disabled':'';
    if (filled.includes(section)) return `<details class="outline-preview-row" ${idattr(section)} ${open.has(section)?'open':''}>
      <summary><span>${e(section)}</span>${badge(pending?'识别中…':result?.excerpt?'本地摘录':'已识别','mint')}${icon('chevron',13)}</summary>
      <div>${blocks[section].map((part)=>`<pre>${e(part)}</pre>`).join('')}
        ${result?.message?`<p class="outline-result" role="status">${e(result.message)}</p>`:''}
        <div class="actions">${btn('outline-edit','编辑区块','edit','subtle',idattr(section)+' '+disabled)}
          ${btn('outline-recognize','重新识别','spark','subtle',idattr(section)+' data-force="true" '+disabled)}</div>
      </div></details>`;
    const status=pending?'识别中…':result?.stale?'原文已修改':result?.message?'重试':blocks[section].length?'待填写':'未识别';
    return `<div class="outline-preview-row" ${idattr(section)}><button class="outline-recognize" type="button" data-action="outline-recognize"
      ${idattr(section)} aria-label="${e('识别'+section+' · '+status)}" ${pending?'aria-busy="true" aria-disabled="true"':''} ${draft.busy?'disabled':''}>
      <span>${e(section)}</span>${badge(status,'muted')}${icon('spark',13)}</button>
      ${result?.message?`<p class="outline-result" role="status">${e(result.message)}</p>`:''}
      ${result?.stale || result?.message?btn('outline-edit',result.stale?'查看上次结果':'手动填写','edit','subtle',idattr(section)+' '+disabled):''}</div>`;
  }).join('')}`;
}
function templateMode(draft,state) {
  const filters=draft.mine?[...new Set(templateSource(draft,state).map((template)=>template.category || template.genre).filter(Boolean))]:
    templateFilters;
  return `<header class="builder-toolbar template-toolbar">
    <input id="template-search" name="query" type="search" aria-label="搜索模板" placeholder="搜索模板" value="${e(draft.query)}">
    ${filters.length?`<div class="template-filters" role="group" aria-label="题材筛选">
      ${['',...filters].map((filter)=>btn('build-filter',filter || '全部','','subtle'+(filter===draft.filter?' active':''),
        idattr(filter)+' aria-pressed="'+(filter===draft.filter)+'"')).join('')}</div>`:''}
    <div class="actions">${btn('build-mine',draft.mine?'题材模板':'我的模板','book','subtle')}
    ${btn('save-template','保存当前模板','plus','subtle')}</div></header>
    <div class="template-grid" id="template-cards">${catalogueCards(draft,state)}</div>`;
}
function importMode(draft) {
  return `<header class="builder-toolbar outline-toolbar"><div><h2>导入大纲</h2><p>点击右侧区块逐项识别。需要推断时会使用已配置的模型。</p></div><div class="actions">
    ${btn('outline-template','填入模板','grid','subtle')}${btn('upload-outline','上传文件','download','subtle')}${btn('outline-clear','清空','close','subtle')}</div></header>
    <div class="outline-import-grid"><label class="outline-input"><span>大纲编辑 <small id="outline-count">${fmt(draft.outline.length)} 字</small></span>
      <textarea name="outline" placeholder="粘贴故事设定或按区块填写大纲…">${e(draft.outline)}</textarea></label>
      <section class="outline-preview"><h3>解析预览</h3><div id="outline-preview">${outlinePreview(draft)}</div></section></div>`;
}
function discussionMode(draft) {
  const safeIndex=Math.min(Math.max(0,draft.step || 0),discussionStepMeta.length-1);
  const meta=discussionStepMeta[safeIndex];
  const {step:title,hint,phase,arch,world}=meta;
  const picked=draft.proposals[draft.proposal];
  const progress=discussionProgress(draft);
  const tones=['mint','blue','amber'];
  const defaultAngles=['方向一 · 强主线','方向二 · 反套路','方向三 · 深设定'];
  const stepDone=progress.adoptedSteps.has(title);
  const targets=world.map((label)=>[label,'mint']);
  const lastAdopted=(draft.adopted || []).at(-1);
  const placeholder=lastAdopted
    ? `将承接上步「${lastAdopted.step} · ${lastAdopted.title}」继续推演；可写补充想法，或直接留空让策划官顺延碰撞…`
    : '自由写下你的脑洞、题材偏好或开篇灵感（不受左侧默认架构限制，留空也可让策划官抛砖引玉）…';
  return `<div class="discussion-agent-head">
      <div class="discussion-agent-id">
        <span class="rail-icon mint">${icon('spark',17)}</span>
        <div><strong>灵感策划官</strong><small>自由探讨不受左侧架构限制：5 步递进承接，每步提供 3 种深化方案</small></div>
        ${badge(`核心步骤 ${progress.coveredCore}/${progress.coreCount}`,progress.ready?'mint':'blue')}
        ${badge(`世界设定 ${progress.coveredWorld.size}/${progress.worldTotal}`,'amber')}
      </div>
      <div class="actions">
        ${btn('build-skip','跳过本步','arrow','subtle small',draft.busy?'disabled':'')}
      </div>
    </div>
    <nav class="discussion-steps" aria-label="探讨步骤">${discussionStepMeta.map((item,index)=>{
      const done=progress.adoptedSteps.has(item.step);
      const skipped=!done && progress.skippedSteps.has(item.step);
      const active=safeIndex===index;
      return `<button type="button" class="button discussion-step${done?' done':skipped?' skipped':''}${active?' active':''}"
        data-action="build-jump-step" ${idattr(index)} ${active?'aria-current="step"':''} ${draft.busy?'disabled':''} title="${e(item.phase+' · '+item.step)}">
        ${done?icon('check',12):`<i>${index+1}</i>`}<span>${e(item.step)}</span></button>`;
    }).join('')}</nav>
    ${progress.ready?`<div class="discussion-ready-banner" role="status">
      <div><strong>${icon('check',15)} 小说 5 大核心维度已全部串联确认！</strong>
      <p>已采纳 ${draft.adopted.length} 条递进设定（覆盖世界设定 ${progress.coveredWorld.size}/${progress.worldTotal} 项）。现在可以点击「一键 AI 构建所有设定」，由 4 位领域智能体完全按你的探讨脉络建书。</p></div>
      ${btn('generate-story',draft.busy?'构建中…':'立即一键 AI 构建','spark','primary',draft.busy?'disabled':'')}
    </div>`:''}
    <div class="discussion-grid"><div class="discussion-work">
      <div class="discussion-step-head">
        ${badge(phase,'muted')}
        <h2>${safeIndex+1}. ${e(title)}</h2>
        ${stepDone?badge('已采纳','mint'):badge('待确认','muted')}
      </div>
      ${targets.length?`<div class="discussion-targets"><span>本步覆盖：</span>${targets.map(([label,tone])=>badge(label,tone)).join('')}</div>`:''}
      <p>${e(hint)}</p>
      ${lastAdopted?`<div class="discussion-chain-context">
        <header>${icon('link',13)}<strong>承接上步已定设定（共 ${draft.adopted.length} 步链条）</strong>${badge(lastAdopted.step,'mint')}</header>
        <p><strong>${e(lastAdopted.title)}：</strong>${e(lastAdopted.text.slice(0,160))}${lastAdopted.text.length>160?'…':''}</p>
      </div>`:''}
      ${draft.agentReply?`<p class="discussion-agent-reply">${icon('bot',14)}<span>${e(draft.agentReply)}</span></p>`:''}
      ${control('prompt','本步的想法 / 需求',draft.prompt,{type:'textarea',placeholder})}
      <div class="actions">
        ${btn('build-propose',draft.busy?'承接推演中…':draft.proposals.length?'按当前想法重新生成':lastAdopted?'承接上步生成 3 种方案':'生成 3 种灵感反馈','spark','primary',draft.busy?'disabled':'')}
      </div>
      ${draft.proposals.length?`<div class="proposal-grid">${draft.proposals.map((proposal,index)=>`<article class="proposal-card ${draft.proposal===index?'selected':''}">
        <button type="button" class="proposal-card-body" data-action="build-proposal" ${idattr(index)} aria-pressed="${draft.proposal===index}">
          ${badge(proposal.angle || defaultAngles[index] || '方向 '+(index+1),tones[index%3])}
          <h3>${e(proposal.title)}</h3>
          ${proposal.bridge?`<small class="proposal-bridge">${icon('link',11)} ${e(proposal.bridge)}</small>`:''}
          <p>${e(proposal.text)}</p>
          ${proposal.hook?`<small class="proposal-hook">碰撞追问：${e(proposal.hook)}</small>`:''}
        </button>
        <div class="proposal-card-foot">
          ${btn('build-proposal',draft.proposal===index?'已选中（可补充细节）':'选中并细化','','subtle small',idattr(index))}
          ${btn('build-adopt-card','采纳','check','primary small',idattr(index)+(draft.busy?' disabled':''))}
        </div>
      </article>`).join('')}</div>`:''}
      ${picked && picked.directions?.length?`<div class="advance-options"><span class="build-caption">带入下一步的推进焦点（可选）</span>${picked.directions.map((direction,index)=>
        btn('build-advance',direction,'','subtle '+(draft.advance===index?'active':''),idattr(index))).join('')}</div>`:''}
      ${picked?`<div class="proposal-adopt">${control('supplement','补充或微调细节（选填）',draft.supplement,{placeholder:'把你想保留的反转、人名或细节附加上去…'})}
        ${btn('build-adopt','采纳并进入下一步','check','primary',draft.busy?'disabled':'')}</div>`:''}
      ${draft.proposals.length?`<div class="discussion-rethink">
        <input type="text" name="rethinkHint" value="${e(draft.rethinkHint)}" placeholder="都不满意？写下想换的方向（例如：不要系统、偏权谋悬疑、节奏更快）…" aria-label="重新思考方向">
        ${btn('build-rethink',draft.busy?'思考中…':'重新思考（换 3 种）','undo','subtle',draft.busy?'disabled':'')}
      </div>`:''}
    </div><aside class="adopted-notes">
      <h3>小说设定记录本 <small>${draft.adopted.length} 项</small></h3>
      <details class="coverage-checklist" open>
        <summary><span>世界设定覆盖</span><small>${progress.coveredWorld.size} / ${progress.worldTotal} 项</small></summary>
        <div class="coverage-tags">
          ${worldCoverageList.map((label)=>`<span class="coverage-pill${progress.coveredWorld.has(label)?' done':''}">${e(label)}</span>`).join('')}
        </div>
      </details>
      ${draft.adopted.map((note,index)=>{
        const stepIndex=discussionSteps.findIndex(([name])=>name===note.step);
        return `<article><header>
          <button type="button" class="adopted-step-link" data-action="build-jump-step" ${idattr(stepIndex>=0?stepIndex:0)} title="回到该步骤">
            <strong>${e(note.step)} · ${e(note.title)}</strong></button>
          ${ib('build-remove-note','移除采纳项','close',idattr(index))}</header><p>${e(note.text)}</p></article>`;
      }).join('') || '<p class="muted">每步采纳的方案会按递进链条记录在这里，后续步骤会自动承接，最后统一交给「一键 AI 构建所有设定」。</p>'}
    </aside></div>`;
}
function plotMode(draft) {
  const coreLen=(draft.plotCore || '').length;
  return `<header class="builder-toolbar plot-toolbar">
      <div><h2>剧情模式 · 故事信息拆解成书</h2><p>与左侧故事架构无关：直接录入你的故事梗概与关键设定，由 AI 拆解成世界观、人物、势力、伏笔与章节大纲。</p></div>
      <div class="actions">${btn('plot-clear','清空','close','subtle',draft.busy?'disabled':'')}</div>
    </header>
    <div class="plot-mode-body">
      <div class="plot-meta-row">
        ${control('plotTitle','书名（选填）',draft.plotTitle || '',{placeholder:'留空则由 AI 根据剧情拟定'})}
        ${control('plotGenre','题材与风格基调（选填）',draft.plotGenre || '',{placeholder:'如：古言强制爱、细腻拉扯、先虐后甜 / 民国悬疑'})}
        ${control('plotChapters','初始拆章数（选填）',draft.plotChapters || '',{type:'number',min:3,max:40,placeholder:'默认 6–10 章'})}
      </div>
      <label class="field plot-core-field">
        <span class="plot-field-head"><span>核心剧情与故事走向 <em class="required-mark">*</em></span><small id="plot-core-count">${fmt(coreLen)} 字</small></span>
        <textarea name="plotCore" rows="6" maxlength="12000" placeholder="写下你的完整故事想法、开端相遇、主线推进、核心冲突与结局走向（几十到几千字皆可）…">${e(draft.plotCore || '')}</textarea>
      </label>
      <div class="plot-detail-grid">
        ${control('plotCast','关键人物与关系（选填）',draft.plotCast || '',{type:'textarea',rows:4,maxlength:4000,placeholder:'定死你想要的主角/配角姓名、身份、性格反差与关系，例如：\n男主：冷硬克制偏执的海盗头子\n女主：表面温婉、内心有韧劲的落难官家小姐'})}
        ${control('plotScenes','必写名场面 / 转折与伏笔（选填）',draft.plotScenes || '',{type:'textarea',rows:4,maxlength:4000,placeholder:'写下想编排进章节大纲的高光桥段、转折节点或伏笔，例如：\n风暴海上救人 → 石屋约法三章 → 大潮夜逃 → 招安后明媒正娶'})}
        ${control('plotWorld','世界背景 / 地点与特殊设定（选填）',draft.plotWorld || '',{type:'textarea',rows:4,maxlength:4000,placeholder:'时代背景、主要地点、势力格局或特殊规则；纯现实/无玄幻题材留空即可，AI 不会硬塞力量体系'})}
        ${control('plotRules','故事限制 / 避雷要求（选填）',draft.plotRules || '',{type:'textarea',rows:4,maxlength:2500,placeholder:'例如：男主绝不说闺中闲话、无系统金手指、双洁、节奏紧凑（建书后会自动记入本书限制，写正文持续遵守）'})}
      </div>
      <div class="plot-options-row">
        <label class="build-toggle"><input name="plotAutoChapters" type="checkbox" ${draft.plotAutoChapters!==false?'checked':''}>一键构建时同步拆出初始章节大纲</label>
      </div>
    </div>`;
}
export function builderView(draft,state) {
  const modes=[['template','题材模板','grid'],['outline','导入大纲','file'],['discuss','探讨模式','spark'],['plot','剧情模式','branch']];
  const outlinePending=draft.mode==='outline' && Object.values(draft.outlineResults).some((result)=>result.status==='pending');
  const independent=draft.mode==='discuss' || draft.mode==='plot';
  const genDisabled=draft.busy || outlinePending || (draft.mode==='outline' && !draft.outline.trim()) || (draft.mode==='plot' && !draft.plotCore?.trim());
  return `<div class="workspace-top library-heading"><div><h1>新建故事</h1></div>
      ${btn('library','返回故事管理','book','subtle')}</div>
    <div class="build-grid${independent?' no-rail':''}">${independent?'':`<form class="build-form" id="build-form">${buildRail(draft)}</form>`}
    <section class="panel build-work"><div class="build-mode-tabs" aria-label="创建方式">
      ${modes.map(([id,label,glyph])=>btn('build-mode',label,glyph,'subtle '+(draft.mode===id?'active':''),idattr(id))).join('')}</div>
      <form id="build-work-form">
      ${draft.mode==='template'?templateMode(draft,state):draft.mode==='outline'?importMode(draft):draft.mode==='plot'?plotMode(draft):discussionMode(draft)}
      </form>
      <footer class="build-footer"><p class="form-error" role="alert">${e(draft.error)}</p><div class="actions">
        ${draft.mode==='outline' ? btn('outline-organize','AI 一键整理','spark','subtle',draft.busy||outlinePending?'disabled':'') : ''}
        ${draft.mode==='outline' ? btn('outline-save-template','保存为模板','book','subtle',draft.busy||outlinePending||!draft.outline.trim()?'disabled':'') : ''}
        ${draft.mode==='template' ? btn('create-story','直接创建空白项目','plus','subtle',draft.busy?'disabled':'') : ''}
        ${btn('generate-story',draft.busy?'处理中…':'一键 AI 构建所有设定','spark','primary',genDisabled?'disabled':'')}
      </div></footer>
    </section></div>`;
}
export function splitManuscript(text) {
  const chapters=[];
  const pattern=/^(?:#{1,6}\s*)?(?:(?:第[〇零一二三四五六七八九十百千万两0-9０-９]+\s*[章节回]|序章|楔子|尾声)(?:$|[ 　、：:.·\-—]+(.*))|(?:Chapter\s+\d+)\b(?:$|[ .:–-]+(.*)))\s*$/i;
  let title='', body=[];
  function addChapter() {
    const prose=body.join('\n').trim();
    if (title || prose) chapters.push({title:title || '正文',text:prose});
    body=[];
  }
  for (const line of text.replace(/\r/g,'').split('\n')) {
    const match=line.trim().length<=100 && line.trim().match(pattern);
    if (match) {
      addChapter();
      title=match[1] || match[2] || match[0].replace(/^#+\s*/,'');
    } else body.push(line);
  }
  addChapter();
  return chapters.length?chapters:[{title:'正文',text:''}];
}
export function importedNovel(name,source,text) {
  const book=newBook(name);
  book.realms=[];
  book.novelSource=source;
  book.chapters=splitManuscript(text).map((chapter,index)=>({
    ...book.chapters[0], id:'c'+(index+1), title:chapter.title, stage:'定稿', html:html(chapter.text)
  }));
  return book;
}
export function localBreakdown(book) {
  const chapters=book.chapters.map((chapter)=>({ ...chapter,text:plain(chapter.html) }));
  const termGroups=[
    ['力量体系', [...new Set([...levels,'结丹','大乘','飞升','魔法','异能','基因','斗气','觉醒','内力','技能','等级'])]],
    ['势力组织',['宗门','剑宗','王朝','帝国','学宫','帮派','佣兵团','联邦','公会','军团','联盟']],
    ['特殊设定与道具',['系统','法宝','金手指','空间','秘境','契约','面板','符箓','功法','圣器','机甲']]
  ];
  const results=termGroups.map(([topic,terms]) => {
    const found=terms.flatMap((term)=> {
      const index=chapters.findIndex((chapter)=>chapter.text.includes(term));
      return index===-1?[]:[term+'（第 '+(index+1)+' 章）'];
    });
    return {topic,text:found.length?'首次出现 · '+found.join('、'):'正文中未匹配到常见词汇。'};
  });
  return [{topic:'文本结构',text:chapters.length+' 章 · '+fmt(chapters.reduce((sum,chapter)=>sum+words(chapter.html),0))+' 字'},...results];
}

const worldCategories=['世界规则','秘境','历史','地名','文化','其他'];
const placeKinds=['地区','城镇','地标'];
const factionKinds=['宗门','王朝','盟会','学宫','其他'];
const relationTypes=['师徒','仇敌','恋爱','同盟','旧识','亲属','其他'];
const itemKinds=['法宝','丹药','系统道具','金手指','其他'];
const breakdownVersion=2;
const worldTopic=/世界观|世界设定|世界规则|时代背景|社会结构|地理|地点|地名|历史|风俗|文化|力量进阶|力量体系|势力组织|势力阵营|货币|经济|规则|特殊设定|道具|功法/;
const roleTitles='庶女|嫡女|小王爷|王爷|皇子|公主|太子|将军|丞相|弟子|宗主|掌门|家主|庶人|医师|猎人|商人';
const leadName=/(主角|男主角?|女主角?|主人公|反派|配角)(?:名为|叫作?|为|是|[：:（(])?\s*[“"《]?([\p{Script=Han}]{2,4}?)(?=$|[^\p{Script=Han}]|原为|原是)/gu;
const namedIdentity=new RegExp(`(?:^|[。；;，、：:\\n])\\s*([\\p{Script=Han}]{2,4}?)(?:原为|原是|曾为|曾是|本为|本是|为|是)([^，。；\\n]{0,18}?(?:${roleTitles}))(?=$|[，。；、\\s])`,'gu');
const genericName=new RegExp(`^(?:主角|女主|男主|主人公|反派|配角|皇帝|宰相|两人|一名|被|某|未具名)|(?:${roleTitles}|皇帝|宰相|姑娘|夫人|人物|小姐|公子|先生)$`);
const breakdownText=(value,limit) => typeof value==='string' ? value.trim().slice(0,limit) : '';
const breakdownKey=(value)=>value.normalize('NFKC').toLowerCase().trim();
const breakdownList=(value,limit=20)=>Array.isArray(value) ? value.slice(0,limit) : [];
const breakdownHeading=(name)=>name.replace(/^[^：:]+[：:]\s*/, '');

function legacyBreakdownCharacters(report, isInSource) {
  const result=[];
  for (const {topic,text} of report) {
    const description=topic+'\n'+text;
    for (const [,role,name] of description.matchAll(leadName)) {
      if (!genericName.test(name) && isInSource(name)) result.push({name,role,note:text});
    }
    for (const [,name,role] of description.matchAll(namedIdentity)) {
      if (!genericName.test(name) && isInSource(name)) result.push({name,role,note:text});
    }
  }
  return result;
}

function mergeBreakdownNames(existing,rows,build) {
  const known=new Set(existing.map(({name})=>breakdownKey(name)));
  const merged=[...existing];
  for (const row of rows) {
    const key=breakdownKey(row.name);
    if (known.has(key)) continue;
    known.add(key);
    merged.push({id:crypto.randomUUID(),...build(row)});
  }
  return merged;
}

function breakdownMapLayout(existing) {
  const occupied=existing.filter((row)=>Number.isFinite(row.x) && Number.isFinite(row.y));
  const grid=[18,34,50,66,82].flatMap((y)=>[16,33,50,67,84].map((x)=>({x,y})));
  return (near)=>{
    const score=({x,y})=>Math.min(24,...occupied.map((row)=>Math.hypot(x-row.x,y-row.y))) -
      (near ? Math.hypot(x-near.x,y-near.y)*.55 : Math.hypot(x-50,y-50)*.03);
    const position=grid.reduce((best,point)=>score(point)>score(best)?point:best,{x:50,y:50});
    occupied.push(position);
    return position;
  };
}

function breakdownMapEntries(book,answer,world,report,inSource) {
  const named=(entries)=>entries.flatMap((entry)=>{
    const name=breakdownText(entry?.name,60);
    return name && inSource(name) ? [{...entry,name,note:breakdownText(entry.note,1200)}] : [];
  });
  const placeRows=named(breakdownList(answer.places,24));
  for (const entry of [...world,...book.lore]) {
    if (!['地名','秘境'].includes(entry.category)) continue;
    for (const name of breakdownHeading(entry.name).split(/[、，]/).map((part)=>part.trim())) {
      if (name.length<2 || name.length>24 || !inSource(name)) continue;
      const kind=/(?:城|镇|村)$/.test(name) ? '城镇' : /(?:山脉|群岛|平原|国|州|域)$/.test(name) ? '地区' : '地标';
      placeRows.push({name,kind,note:entry.note});
    }
  }
  const position=breakdownMapLayout([...(book.places || []),...book.factions]);
  const places=mergeBreakdownNames(book.places || [],placeRows,(row)=>({
    name:row.name,kind:placeKinds.includes(row.kind)?row.kind:'地标',parent:'',...position(),note:row.note
  }));
  const lookup=new Map(places.map((place)=>[breakdownKey(place.name),place]));
  const created=new Set(places.slice(book.places?.length || 0));
  for (const row of placeRows) {
    const place=lookup.get(breakdownKey(row.name));
    const region=lookup.get(breakdownKey(breakdownText(row.parent,60)));
    if (created.has(place) && place.kind!=='地区' && region?.kind==='地区') place.parent=region.id;
  }

  const factionRows=named(breakdownList(answer.factions));
  for (const {topic,text} of report) {
    if (!/势力组织|势力阵营/.test(topic)) continue;
    for (const name of breakdownHeading(topic).split(/[与及、，]/).map((part)=>part.trim())) {
      if (/^[\p{Script=Han}]{2,12}$/u.test(name) && /(?:家|府|宗|盟|门|军|王朝|帝国|氏|派|会|帮|团|阁|学宫)$/.test(name) && inSource(name)) {
        factionRows.push({name,note:text});
      }
    }
  }
  const factions=mergeBreakdownNames(book.factions,factionRows,(row)=>{
    const region=breakdownText(row.region,60);
    return {name:row.name,kind:factionKinds.includes(row.kind)?row.kind:'其他',region,
      ...position(lookup.get(breakdownKey(region))),color:'mint',rival:'',note:row.note};
  });
  return {places,factions};
}

export function novelBreakdownUpdate(book, answer) {
  const rawReport=Array.isArray(answer) ? answer : answer?.report;
  const report=(Array.isArray(rawReport) ? rawReport : []).flatMap((item)=>{
    const topic=breakdownText(item?.topic,100), text=breakdownText(item?.text,2400);
    return topic && text ? [{topic,text}] : [];
  }).slice(0,14);
  let source;
  const inSource=(name)=>{
    source ??= breakdownKey(book.chapters.map(({html:markup,title})=>title+'\n'+plain(markup)).join('\n'));
    return source.includes(breakdownKey(name));
  };
  const update=buildStoryRecords(book,answer,{report,inSource});
  if (!report.length && !Object.entries(update).some(([kind,rows])=>rows.length>(book[kind]?.length || 0))) return null;
  return {...update,breakdown:report.length?report:(book.breakdown || []),breakdownSynced:breakdownVersion};
}
const validLoreSections=new Set(['worldview','core','currency','power','techniques','special','subplots','outline','plot']);
function buildStoryRecords(book,answer,{report=[],inSource=()=>true,expanding=false}={}) {
  const modelPeople=breakdownList(answer?.characters,36).flatMap((person)=>{
    const name=breakdownText(person?.name,60);
    if (!name || genericName.test(name) || !inSource(name)) return [];
    const gender=characterGenders.includes(person.gender) ? person.gender : '';
    return [{
      name,
      role:breakdownText(person.role,70),
      faction:breakdownText(person.faction,80),
      level:breakdownText(person.level,40),
      aliases:breakdownText(person.aliases,100),
      personality:breakdownText(person.personality,240),
      taboo:breakdownText(person.taboo,240),
      note:breakdownText(person.note,1200),
      ...(gender ? {gender} : {})
    }];
  });
  const knownPeople=new Set(book.characters.flatMap((person)=>[person.name,...(person.aliases || '').split(/[、，,]+/)].map(breakdownKey)));
  const characters=[...book.characters];
  for (const person of [...modelPeople,...legacyBreakdownCharacters(report,inSource)]) {
    const id=breakdownKey(person.name);
    if (knownPeople.has(id)) {
      const index=characters.findIndex((entry)=>breakdownKey(entry.name)===id);
      if (index>=0) {
        const entry=characters[index];
        characters[index]={
          ...entry,
          status:entry.status || '在世',
          role:entry.role || person.role,
          note:entry.note || person.note,
          faction:entry.faction || person.faction || '',
          level:entry.level || person.level || '',
          aliases:entry.aliases || person.aliases || '',
          personality:entry.personality || person.personality || '',
          taboo:entry.taboo || person.taboo || '',
          gender:entry.gender || person.gender || ''
        };
      }
      continue;
    }
    knownPeople.add(id);
    characters.push({
      id:crypto.randomUUID(),
      status:'在世',
      ...person,
      faction:person.faction || '',
      level:person.level || '',
      personality:person.personality || '',
      taboo:person.taboo || '',
      color:'mint',
      aliases:person.aliases || '',
      banned:'',
      note:person.note
    });
  }

  const suppliedWorld=breakdownList(answer?.world,36).flatMap((entry)=>{
    const name=breakdownText(entry?.name,100), note=breakdownText(entry?.note,1600);
    if (!name || !note) return [];
    const section=validLoreSections.has(entry.section) ? entry.section : '';
    return [{name,note,category:worldCategories.includes(entry.category)?entry.category:'世界规则',...(section?{section}:{})}];
  });
  const reportWorld=report.flatMap(({topic,text})=>{
    if (!worldTopic.test(topic) && !/核心|冲突|叙事|脉络|支线|货币|功法|特殊/.test(topic)) return [];
    const category=/地理|地点|地名/.test(topic)?'地名':/历史|时代/.test(topic)?'历史':/风俗|经济|文化|货币/.test(topic)?'文化':'世界规则';
    const section=/核心|冲突|主线/.test(topic)?'core':/叙事|结构|脉络/.test(topic)?'plot':/支线/.test(topic)?'subplots':/货币|经济/.test(topic)?'currency':/功法|技能/.test(topic)?'techniques':/特殊|金手指/.test(topic)?'special':'worldview';
    return [{name:topic,note:text,category,section}];
  });
  const world=[...suppliedWorld,...reportWorld];
  const loreKey=(name)=>breakdownKey(breakdownHeading(name));
  const knownLore=new Set(book.lore.map(({name})=>loreKey(name)));
  const lore=[...book.lore];
  for (const entry of world) {
    const id=loreKey(entry.name);
    if (knownLore.has(id)) continue;
    knownLore.add(id);
    lore.push({ id:crypto.randomUUID(), ...entry });
  }
  const bookOutline=breakdownText(answer?.bookOutline,2400);
  if (bookOutline && !lore.some((entry)=>entry.guideOutline)) {
    lore.push({ id:crypto.randomUUID(), name:'全书总纲', category:'世界规则', section:'outline', guideOutline:true, note:bookOutline });
  }
  const realms=[...new Set([
    ...(book.realms || []),
    ...breakdownList(answer?.realms,20).map((value)=>breakdownText(value,32)).filter((name)=>name && !/^(?:无|无力量体系|无境界|不适用)$/.test(name))
  ])];

  const peopleByName=new Map(characters.map((person)=>[breakdownKey(person.name),person.id]));
  for (const person of characters) for (const alias of (person.aliases || '').split(/[、，,]/)) {
    const key=breakdownKey(alias);
    if (key && !peopleByName.has(key)) peopleByName.set(key,person.id);
  }
  const relations=[...book.relations];
  const relationKey=(from,to,type)=>[...[from,to].sort(),type].join(':');
  const linked=new Map(relations.map((r,i)=>[relationKey(r.from,r.to,r.type),i]));
  for (const relation of breakdownList(answer?.relations,40)) {
    const from=peopleByName.get(breakdownKey(breakdownText(relation?.from,60)));
    const to=peopleByName.get(breakdownKey(breakdownText(relation?.to,60)));
    const type=breakdownText(relation?.type,20);
    const note=breakdownText(relation?.note,240);
    if (!from || !to || from===to || !type) continue;
    const key=relationKey(from,to,type);
    if (linked.has(key)) {
      const idx=linked.get(key);
      if (note && !relations[idx].note) relations[idx]={...relations[idx],note};
      continue;
    }
    linked.set(key,relations.length);
    relations.push({id:crypto.randomUUID(),from,to,type,...(note?{note}:{})});
  }

  const chapterByRef=(ref)=>{
    if (typeof ref==='number' && Number.isInteger(ref) && ref>=1) return book.chapters[ref-1]?.id || '';
    const raw=String(ref ?? '').trim();
    if (!raw) return '';
    const numMatch=raw.match(/^(?:第\s*)?(\d+)(?:\s*章)?$/);
    if (numMatch) return book.chapters[Number(numMatch[1])-1]?.id || '';
    const k=breakdownKey(raw);
    return book.chapters.find((c)=>breakdownKey(c.title)===k)?.id || '';
  };
  const items=mergeBreakdownNames(book.items,breakdownList(answer?.items,30).flatMap((entry)=>{
    const name=breakdownText(entry?.name,60);
    const holder=peopleByName.get(breakdownKey(breakdownText(entry?.holder,60))) || '';
    const chapter=chapterByRef(entry?.chapter);
    return name && inSource(name) ? [{name,kind:itemKinds.includes(entry.kind)?entry.kind:'其他',holder,chapter,
      note:breakdownText(entry.note,1200)}] : [];
  }),(row)=>row);
  const {places,factions}=breakdownMapEntries(book,answer || {},world,report,inSource);
  const placeByName=new Map(places.map((p)=>[breakdownKey(p.name),p.id]));

  const chapters=book.chapters.map((c)=>({...c}));
  let chaptersUpdated=false;
  for (const item of breakdownList(answer?.chapterOutlines,40)) {
    const chId=chapterByRef(item?.chapter);
    const outline=breakdownText(item?.outline,600);
    if (!chId || !outline) continue;
    const target=chapters.find((c)=>c.id===chId);
    if (target && !target.outline?.trim()) {
      target.outline=outline;
      chaptersUpdated=true;
    }
  }

  const knownForeshadows=new Set((book.foreshadows || []).map((f)=>breakdownKey(f.title)));
  const foreshadows=[...(book.foreshadows || [])];
  for (const row of breakdownList(answer?.foreshadows,30)) {
    const title=breakdownText(row?.title,100);
    if (!title || knownForeshadows.has(breakdownKey(title))) continue;
    knownForeshadows.add(breakdownKey(title));
    const plant=chapterByRef(row.plant);
    const payoff=chapterByRef(row.payoff);
    const state=['未收','已收','烂尾'].includes(row.state)?row.state:(payoff?'已收':'未收');
    foreshadows.push({id:crypto.randomUUID(),title,plant,payoff,state,note:breakdownText(row.note,1000)});
  }

  const subplotByName=new Map(lore.filter((entry)=>loreSettingSection(entry)==='subplots').map((entry)=>[breakdownKey(entry.name),entry.id]));
  const knownEvents=new Set((book.events || []).map((ev)=>breakdownKey(ev.title)));
  const events=[...(book.events || [])];
  for (const row of breakdownList(answer?.events,32)) {
    const title=breakdownText(row?.title,100);
    if (!title || knownEvents.has(breakdownKey(title))) continue;
    knownEvents.add(breakdownKey(title));
    const date=breakdownText(row.date,80);
    const dated=/^\d{4}-\d{2}-\d{2}$/.test(date);
    const place=breakdownText(row.place,80);
    const placeId=placeByName.get(breakdownKey(place)) || '';
    const chapter=chapterByRef(row.chapter);
    const subplot=subplotByName.get(breakdownKey(breakdownText(row.subplot,80))) || '';
    const note=[date && !dated?'时间：'+date:'',breakdownText(row.note,1000)].filter(Boolean).join('\n');
    events.push({id:crypto.randomUUID(),title,date:dated?date:'',place,placeId,chapter,subplot,progress:'auto',progressManual:false,note});
  }

  const result={characters,lore,relations,items,places,factions,realms,foreshadows,events};
  const extractedGenre=breakdownText(answer?.genre,48);
  const extractedStyle=breakdownText(answer?.style,200);
  if (extractedGenre || extractedStyle) {
    result.settings={
      ...book.settings,
      ...(extractedGenre ? {genre:extractedGenre} : {}),
      ...(extractedStyle ? {style:extractedStyle} : {})
    };
  }
  const volumeOutline=breakdownText(answer?.volumeOutline,800);
  if (volumeOutline && book.volumes?.[0] && !String(book.volumes[0].outline || '').trim()) {
    result.volumes=book.volumes.map((v,i)=>i===0 ? {...v,outline:volumeOutline} : v);
  }
  if (chaptersUpdated) result.chapters=chapters;
  const rawPlotLinks=breakdownList(answer?.plotLinks,30).filter((row)=>row?.from && row?.to);
  if (rawPlotLinks.length) {
    const working={...book,...result};
    const plotPatch=guideProposal(working,'plot',{records:rawPlotLinks})?.patch;
    if (plotPatch) Object.assign(result,plotPatch);
    Object.assign(result,resolveGuideReferences({...working,...result}));
  }
  return result;
}

export function migrateNovelBreakdown(book) {
  if (!book.novelSource || book.breakdownSynced===breakdownVersion || !Array.isArray(book.breakdown)) return false;
  const update=novelBreakdownUpdate(book,book.breakdown);
  if (!update) return false;
  Object.assign(book,update);
  return true;
}

const importedFields={
  characters:{name:'姓名',role:['类型','身份'],gender:'性别',faction:'阵营',level:'境界',aliases:['别名','称呼'],note:'简介'},
  relations:{from:['角色一','甲方','人物A'],to:['角色二','乙方','人物B'],type:['关系类型','关系'],note:['关系说明','说明']},
  places:{name:'地点名称',kind:'地点类型',parent:'所属地区',note:['地点介绍','简介','说明']},
  factions:{name:'势力名称',kind:'势力类型',region:['区域','所在区域'],note:['势力目标','简介','说明']},
  items:{name:'物品名称',kind:['物品类型','类别'],holder:'持有人',chapter:['首次出现','首次出现章节'],note:['用途','说明']},
  subplots:{name:['支线名称','支线'],note:['支线说明','说明','简介']},
  foreshadows:{title:'伏笔名称',plant:['埋设','埋下章节'],payoff:['回收','计划回收'],note:['埋收说明','说明']},
  events:{title:['事件名称','事件'],date:['时间','日期','故事内日期'],place:['地点','发生地点'],chapter:['关联章节','章节'],subplot:['关联支线','支线'],note:['事件详情','说明','简介']},
  plotLinks:{from:['起点','来源'],to:['终点','目标'],note:['关联说明','说明']}
};
function outlineRecords(block,fields) {
  const labels=Object.values(fields).flat().concat('年龄','外貌','身份','表层性格','中层性格','内核性格','关键人物','推进节点');
  const canonical=(label)=>labels.find((name)=>name===label || fieldAliases[name]?.includes(label));
  const entries=[];
  let record={}, last='';
  for (const line of block.split('\n')) {
    const match=line.match(/^\s*(?:\[([^\]]+)\][ \t]*|([^：:\n]+)[：:][ \t]*)(.*)$/);
    const label=match && canonical((match[1] || match[2]).trim());
    if (label) {
      if ([Object.values(fields)[0]].flat().includes(label) && Object.keys(record).length) { entries.push(record); record={}; }
      record[label]=match[3].trim();
      last=label;
    } else if (line.trim() && last) record[last]+='\n'+line.trim();
  }
  entries.push(record);
  return entries.map((entry)=>{
    const row=Object.fromEntries(Object.entries(fields).map(([key,names])=>[key,[names].flat().map((name)=>entry[name]).find(Boolean) || '']));
    if (fields===importedFields.characters) row.note=[
      ...['年龄','外貌','身份','表层性格','中层性格','内核性格'].filter((name)=>entry[name]).map((name)=>name+'：'+entry[name]),row.note
    ].filter(Boolean).join('\n');
    if (fields===importedFields.subplots) row.note=[
      ...['关键人物','推进节点'].filter((name)=>entry[name]).map((name)=>name+'：'+entry[name]),row.note
    ].filter(Boolean).join('\n');
    return row;
  });
}
function parseOutlineHierarchy(block) {
  if (!block?.trim()) return { bookOutline:'', volumes:[], chapters:[] };
  const volPattern=/^(?:#{1,6}\s*|={2,}\s*|\[)?第[〇零一二两三四五六七八九十百千0-9０-９]+\s*卷(?:$|[ 　、：:.·\-—\]]+(.*))$/;
  const chPattern=/^(?:#{1,6}\s*|\[)?(?:(?:第[〇零一二三四五六七八九十百千万两0-9０-９]+\s*[章节回]|序章|楔子|尾声)(?:$|[ 　、：:.·\-—\]]+(.*))|(?:Chapter\s+\d+)\b(?:$|[ .:–\-\]]+(.*)))\s*$/i;
  const bookOutlineLines=[];
  const volumes=[];
  const chapters=[];
  let mode='none', currentVol=-1, currentCh=null;
  const ensureVol=()=>{ if (currentVol<0) { volumes.push({title:'第一卷',outline:''}); currentVol=0; } };
  const flushCh=()=>{
    if (!currentCh) return;
    const outline=currentCh.lines.join('\n').trim();
    if (currentCh.title || outline) chapters.push({volumeIndex:currentCh.volumeIndex,title:currentCh.title || '未命名章节',outline});
    currentCh=null;
  };
  for (const rawLine of block.replace(/\r/g,'').split('\n')) {
    const trimmed=rawLine.trim();
    const boMatch=trimmed.match(/^(?:\[全书总纲\]|全书总纲[：:])\s*(.*)$/);
    if (boMatch) {
      flushCh(); mode='bookOutline';
      if (boMatch[1].trim()) bookOutlineLines.push(boMatch[1].trim());
      continue;
    }
    const voMatch=trimmed.match(/^(?:\[卷纲\]|(?:本卷)?卷纲[：:])\s*(.*)$/);
    if (voMatch) {
      flushCh(); ensureVol(); mode='volOutline';
      if (voMatch[1].trim()) volumes[currentVol].outline=(volumes[currentVol].outline?volumes[currentVol].outline+'\n':'')+voMatch[1].trim();
      continue;
    }
    const volMatch=trimmed.length<=100 && trimmed.match(volPattern);
    if (volMatch) {
      flushCh();
      const rawTitle=(volMatch[1] || trimmed).replace(/[=\]#]+$/,'').replace(/^(?:#{1,6}\s*|={2,}\s*|\[)/,'').trim();
      volumes.push({title:rawTitle || `第${volumes.length+1}卷`,outline:''});
      currentVol=volumes.length-1;
      mode='volOutline';
      continue;
    }
    const chMatch=trimmed.length<=100 && trimmed.match(chPattern);
    if (chMatch) {
      flushCh(); ensureVol();
      const rawTitle=(chMatch[1] || chMatch[2] || trimmed).replace(/^[\[#]+\s*/,'').replace(/\]$/,'').trim();
      currentCh={volumeIndex:currentVol,title:rawTitle,lines:[]};
      mode='chapter';
      continue;
    }
    if (mode==='chapter' && currentCh) currentCh.lines.push(rawLine);
    else if (mode==='volOutline' && currentVol>=0) {
      if (trimmed) volumes[currentVol].outline=(volumes[currentVol].outline?volumes[currentVol].outline+'\n':'')+trimmed;
    } else if (mode==='bookOutline') {
      if (trimmed) bookOutlineLines.push(trimmed);
    }
  }
  flushCh();
  return { bookOutline:bookOutlineLines.join('\n').trim(), volumes, chapters };
}
const adoptedSections={
  ...Object.fromEntries(discussionStepMeta.map(({step,section})=>[step,section])),
  '开篇':'core','世界观':'worldview','主角身份':'core','金手指':'special','核心冲突':'core',
  '势力阵营':'factions','力量体系':'power','货币体系':'currency','地图':'places','情节脉络':'plot','自由讨论':'worldview'
};

export function hydrateBookWorld(book) {
  if (!book || typeof book !== 'object') return book;
  book.lore ||= [];
  book.characters ||= [];
  book.relations ||= [];
  book.items ||= [];
  book.places ||= [];
  book.factions ||= [];
  book.realms ||= [];
  book.volumes = Array.isArray(book.volumes) && book.volumes.length ? book.volumes : [{ id: 'v1', title: '第一卷', outline: '' }];
  book.chapters ||= [];
  book.foreshadows ||= [];
  book.events ||= [];
  book.plotLinks ||= [];
  book.ideas ||= [];

  const charPalette = ['mint', 'blue', 'amber', 'pink'];
  const normKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '');
  const usedNonMint = book.characters.some((c) => c.color && c.color !== 'mint');
  book.characters = book.characters.map((c, i) => ({
    ...c,
    id: c.id || crypto.randomUUID(),
    status: c.status || '在世',
    faction: String(c.faction || '').trim(),
    level: String(c.level || '').trim(),
    aliases: String(c.aliases || '').trim(),
    personality: String(c.personality || '').trim(),
    taboo: String(c.taboo || '').trim(),
    note: String(c.note || '').trim(),
    color: usedNonMint ? (c.color || charPalette[i % charPalette.length]) : charPalette[i % charPalette.length],
    banned: String(c.banned || '')
  }));

  // 1. Materialize dangling factions referenced by characters
  const factionKeys = new Set(book.factions.map((f) => normKey(f.name)));
  for (const c of book.characters) {
    if (!c.faction || /^(?:无|散修|未知|独立|平民|普通人|无势力)$/.test(c.faction)) continue;
    const fk = normKey(c.faction);
    if (factionKeys.has(fk)) continue;
    factionKeys.add(fk);
    book.factions.push({
      id: crypto.randomUUID(),
      name: c.faction,
      kind: '其他',
      region: '',
      x: 0,
      y: 0,
      color: charPalette[book.factions.length % charPalette.length],
      rival: '',
      note: `与角色「${c.name}」相关的核心势力，可在此补充立场与目标。`
    });
  }

  // 2. Materialize dangling places referenced by factions or timeline events
  const placeKeys = new Set(book.places.map((p) => normKey(p.name)));
  const addPlaceIfMissing = (rawName, kind = '地区', note = '') => {
    const name = String(rawName || '').trim();
    if (!name || /^(?:无|未知|待定|不详)$/.test(name)) return;
    const pk = normKey(name);
    if (placeKeys.has(pk)) return;
    placeKeys.add(pk);
    book.places.push({ id: crypto.randomUUID(), name, kind, parent: '', x: 0, y: 0, note });
  };
  for (const f of book.factions) {
    if (f.region) addPlaceIfMissing(f.region, '地区', `势力「${f.name}」所在区域。`);
  }
  for (const ev of book.events) {
    if (ev.place && !ev.placeId) addPlaceIfMissing(ev.place, '地标', `事件「${ev.title}」发生地。`);
  }

  // 3. Ensure every lore entry carries an explicit world section
  book.lore = book.lore.map((entry) => ({
    ...entry,
    id: entry.id || crypto.randomUUID(),
    category: entry.category || '世界规则',
    section: entry.section || loreSettingSection(entry)
  }));

  // 4. Populate Vol 1 outline fallback from master outline when blank
  const masterOutlineEntry = book.lore.find((entry) => entry.guideOutline || entry.section === 'outline');
  if (book.volumes[0] && !String(book.volumes[0].outline || '').trim() && masterOutlineEntry?.note) {
    book.volumes[0].outline = masterOutlineEntry.note.slice(0, 420);
  }

  // 5. Resolve cross-section ID links (relations, items, foreshadows, timeline, plotLinks)
  Object.assign(book, resolveGuideReferences(book));

  // 6. Assign clean non-overlapping map coordinates for all places & factions
  ensurePlaces(book);

  // 7. Sync planning.completed with all actually populated sections
  const populated = new Set(Array.isArray(book.planning?.completed) ? book.planning.completed : []);
  const checkHas = {
    worldview: book.lore.some((l) => loreSettingSection(l) === 'worldview'),
    core: book.lore.some((l) => loreSettingSection(l) === 'core'),
    places: book.places.length > 0,
    factions: book.factions.length > 0,
    currency: book.lore.some((l) => loreSettingSection(l) === 'currency'),
    power: book.realms.length > 0 || book.lore.some((l) => loreSettingSection(l) === 'power'),
    techniques: book.lore.some((l) => loreSettingSection(l) === 'techniques'),
    special: book.lore.some((l) => loreSettingSection(l) === 'special'),
    characters: book.characters.length > 0,
    relations: book.relations.length > 0,
    items: book.items.length > 0,
    outline: Boolean(masterOutlineEntry) || book.chapters.some((c) => c.outline?.trim()),
    subplots: book.lore.some((l) => loreSettingSection(l) === 'subplots'),
    foreshadows: book.foreshadows.length > 0,
    timeline: book.events.length > 0,
    plot: book.plotLinks.length > 0 || book.lore.some((l) => loreSettingSection(l) === 'plot')
  };
  for (const [secId, hasData] of Object.entries(checkHas)) {
    if (hasData) populated.add(secId);
  }
  book.planning = {
    status: book.planning?.status || 'ready',
    step: book.planning?.step || 'worldview',
    completed: [...populated]
  };
  return book;
}

export function blankStoryFromDraft(draft = {}) {
  const title = (draft?.title || '').trim() || '未命名故事';
  const book = newBook(title);
  book.settings = {
    ...book.settings,
    genre: draft?.architectureEdits?.has('genre') && draft.genre ? draft.genre : '原创',
    style: ''
  };
  book.realms = [];
  book.volumes = [{ id: 'v1', title: '第一卷' }];
  book.chapters = [{ id: 'c1', volume: 'v1', title: '未命名章节', html: '', outline: '', stage: '灵感', conflict: 0, emotion: 0 }];
  book.activeChapter = 'c1';
  book.lore = [];
  book.characters = [];
  book.relations = [];
  book.items = [];
  book.factions = [];
  book.places = [];
  book.events = [];
  book.foreshadows = [];
  book.ideas = [];
  book.planning = { status: 'ready', step: 'worldview', completed: [] };
  return book;
}
export function storyFromDraft(draft,generated={},globalSettings=null) {
  const importing=draft.mode==='outline';
  const discussing=draft.mode==='discuss';
  const plotting=draft.mode==='plot';
  const independent=discussing || plotting;
  const chunks=outlineBlocks(draft);
  const blocks=Object.fromEntries(outlineSections.map((section)=>[section,
    importing?chunks[section].filter(hasOutlineContent).join('\n\n'):'']));
  const modelField=(name)=>typeof generated[name]==='string'?generated[name].trim():'';
  const title=discussing
    ? (modelField('title') || draft.adopted?.[0]?.title || '未命名故事')
    : plotting
      ? ((draft.plotTitle || '').trim() || modelField('title') || '未命名故事')
      : (draft.title.trim() || outlineField(blocks.基本信息,'小说名称') || modelField('title') || draft.templateTitle || '未命名故事');
  const book=newBook(title);
  book.settings.genre=discussing
    ? (modelField('genre') || '其他')
    : plotting
      ? ((draft.plotGenre || '').trim() || modelField('genre') || '原创')
      : (outlineField(blocks.基本信息,'小说类型') ||
        (!importing && keepArchitectureField(draft,'genre')?draft.genre:modelField('genre')) || draft.genre);
  if (plotting) {
    if (/(?:女频|言情|古言|现言|甜宠|虐恋|强制爱|先婚后爱|宫斗|宅斗)/.test(draft.plotGenre || '')) book.settings.platform='晋江';
    book.settings.style=(draft.plotGenre || '').trim();
  } else if (!discussing) {
    if ((outlineField(blocks.基本信息,'受众定位') || draft.audience).startsWith('女频')) book.settings.platform='晋江';
    if (draft.style) book.settings.style=draft.style;
  }
  const characters=outlineRecords(blocks.角色,importedFields.characters).filter((row)=>row.name);
  const protagonist=independent
    ? modelField('protagonist')
    : (draft.protagonist.trim() || outlineField(blocks.基本信息,'主角名称') ||
      characters.find(({role})=>/主角|主人公/.test(role))?.name || modelField('protagonist') || characters[0]?.name);
  const declaredRealms=outlineField(blocks.力量体系,'境界顺序');
  const modelRealms=outlineField(typeof generated.settings?.力量体系==='string'?generated.settings.力量体系:'','境界顺序');
  const realmList=(value)=>value.split(/[、，,→>\s]+/).filter((name)=>name && !/^(?:无|无力量体系|无境界|不适用)$/.test(name));
  const hasExplicitPower=!independent && (draft.architectureEdits.has('power') || Boolean(draft.template));
  const modelLevels=Array.isArray(generated.realms)?generated.realms.filter((value)=>typeof value==='string').flatMap(realmList):undefined;
  const orderedRealms=independent
    ? (modelLevels ?? (modelRealms?realmList(modelRealms):[]))
    : (declaredRealms?realmList(declaredRealms):!importing && draft.power==='无力量体系'?[]:modelLevels ??
      (modelRealms?realmList(modelRealms):!importing && (hasExplicitPower || book.settings.genre==='仙侠') &&
        ['修仙体系','仙道体系'].includes(draft.power)?levels:[]));
  book.realms=[...new Set([...orderedRealms,...characters.flatMap(({level})=>realmList(level))])];
  const defaults=importing?freshBuild():null;
  const parsedOutline=importing?parseOutlineHierarchy(blocks.大纲):{bookOutline:'',volumes:[],chapters:[]};
  const importedSubplots=importing?outlineRecords(blocks.支线故事,importedFields.subplots).filter((row)=>row.name):[];
  const loreOutlineMap=[
    ['世界观','worldview'],['故事核心','core'],['货币体系','currency'],
    ['力量体系','power'],['功法体系','techniques'],['特殊设定','special'],['情节脉络','plot']
  ];
  const settings=[
    ...(independent?[]:[
      ['创作方向',draft.direction,'core'],['主要冲突',draft.conflict,'core'],
      ['情节结构',importing && draft.structure===defaults.structure && draft.audience===defaults.audience &&
        draft.lengthMode==='preset' && draft.length===defaults.length?'':draft.structure+' · '+draft.audience+' · '+(draft.lengthMode==='custom'?draft.customLength+' 字':draft.length),'plot'],
      ['力量体系',draft.power===defaults?.power || draft.power==='无力量体系' ||
        !hasExplicitPower && draft.power==='修仙体系' && book.settings.genre!=='仙侠'?'':draft.power,'power'],
      ['金手指类型',draft.gift===defaults?.gift || draft.gift==='无金手指'?'':draft.gift,'special'],
      ['核心设定 / 流派',draft.tags.join('、'),'core'],['命名规则',draft.original?'角色、地名和势力采用原创命名。':'','worldview'],
      ...loreOutlineMap.map(([name,sec])=>[name,blocks[name],sec]),
      ...(importedSubplots.length
        ? importedSubplots.map((row)=>[row.name,row.note || row.name,'subplots'])
        : (blocks.支线故事?[['支线故事',blocks.支线故事,'subplots']]:[])),
      ...(parsedOutline.bookOutline?[['全书总纲',parsedOutline.bookOutline,'outline',true]]:[]),
      ['未分段原文',importing?chunks.未分段原文.join('\n\n'):'','outline']
    ]),
    ...(plotting ? [
      ['作者世界背景',draft.plotWorld,'worldview'],
      ['作者剧情构想',draft.plotCore,'core'],
      ['作者人物关系设定',draft.plotCast,'core'],
      ['作者设定名场面与伏笔',draft.plotScenes,'plot']
    ] : []),
    ...(plotting ? [] : draft.adopted.map((note)=>[note.step+' · '+note.title,note.text,adoptedSections[note.step] || 'worldview'])),
    ...(modelField('bookOutline') && !parsedOutline.bookOutline ? [[`《${title}》全书总纲`,modelField('bookOutline'),'outline',true]] : []),
    ...(Array.isArray(generated.subplots) ? generated.subplots.filter((s)=>s?.name && (s?.note || s?.name)).map((s)=>[String(s.name).trim(),String(s.note || s.name).trim(),'subplots']) : []),
    ...Object.entries(generated.settings || {}).map(([name,note])=>[blocks[name]?.trim()?'AI 补充 · '+name:name,note,
      loreSettingSection({name,category:'世界规则'})])
  ];
  book.lore=settings.filter(([,note])=>typeof note==='string' && note.trim()).map(([name,note,section,guideOutline])=>
    ({id:crypto.randomUUID(),name,category:'世界规则',note,...(section?{section}:{}),...(guideOutline?{guideOutline:true}:{})}));
  const generatedVolumes=Array.isArray(generated.volumes)
    ? generated.volumes.filter((v)=>typeof v?.title==='string' && v.title.trim()).slice(0,10)
    : [];
  if (parsedOutline.volumes.length) {
    book.volumes=parsedOutline.volumes.map((v,i)=>({id:'v'+(i+1),title:v.title || `第${i+1}卷`,...(v.outline?{outline:v.outline}:{})}));
  } else if (generatedVolumes.length) {
    book.volumes=generatedVolumes.map((v,i)=>({
      id:'v'+(i+1),
      title:String(v.title).trim().replace(/^第[0-9一二三四五六七八九十]+卷[·・\s：:-]*/,'') || `第${i+1}卷`,
      outline:typeof v.outline==='string'?v.outline.trim():''
    }));
  }
  const defined=parsedOutline.chapters.length
    ? parsedOutline.chapters.map(({title,outline,volumeIndex})=>({title,text:outline,volumeId:book.volumes[volumeIndex]?.id || 'v1'}))
    : splitManuscript(blocks.大纲).filter(({title})=>title!=='正文').map((item)=>({...item,volumeId:'v1'}));
  const generatedChapters=Array.isArray(generated.chapters)?generated.chapters.filter((value)=>
    typeof value?.title==='string' && value.title.trim() && typeof value.outline==='string' && value.outline.trim()):[];
  const wantsChapters=importing || (plotting ? draft.plotAutoChapters!==false : (!discussing && draft.autoPlot));
  const chapters=defined.length?defined.map(({title,text,volumeId})=>({
    title,volume:volumeId || 'v1',outline:text || generatedChapters.find((chapter)=>chapter.title===title)?.outline || ''
  })):wantsChapters?[...generatedChapters]:[];
  if (!importing && !independent && draft.autoPlot && !chapters.length && draft.direction.trim()) {
    chapters.push({title:'故事开篇',outline:draft.direction.trim()},{title:'转折',outline:'主角的行动带来计划外的后果。'},
      {title:'收束',outline:'主角作出选择，并承受代价。'});
  }
  book.chapters=chapters.map((chapter,index)=>({
    ...book.chapters[0],id:'c'+(index+1),volume:chapter.volume || 'v1',title:chapter.title,outline:chapter.outline,stage:chapter.outline?'大纲':'灵感',
    ...(!defined.length?{guideGenerated:true}:{})
  }));
  book.activeChapter=book.chapters[0]?.id || '';
  const groups={
    characters,
    relations:outlineRecords(blocks.人物关系,importedFields.relations).filter((row)=>row.from && row.to),
    places:outlineRecords(blocks.地图,importedFields.places),
    factions:outlineRecords(blocks.势力阵营,importedFields.factions),
    items:outlineRecords(blocks.物品,importedFields.items),
    foreshadows:outlineRecords(blocks.伏笔,importedFields.foreshadows),
    timeline:outlineRecords(blocks.时间线,importedFields.events).filter((row)=>row.title),
    plot:outlineRecords(blocks.情节脉络,importedFields.plotLinks).filter((row)=>row.from && row.to)
  };
  for (const section of ['characters','places','factions','items','foreshadows','relations','timeline','plot']) {
    const modelKey={timeline:'events',plot:'plotLinks'}[section] || section;
    const records=Array.isArray(generated[modelKey])?generated[modelKey]:[];
    if (records.length) Object.assign(book,guideProposal(book,section,{records})?.patch);
    if (groups[section]?.length) Object.assign(book,guideProposal(book,section,{records:groups[section]})?.patch);
  }
  if (protagonist) {
    const existing=book.characters.find((person)=>person.name===protagonist);
    if (!existing) book.characters.unshift({id:crypto.randomUUID(),name:protagonist,role:'主角',faction:'',level:'',
      color:'mint',note:modelField('character'),aliases:'',banned:''});
    else if (!existing.role) existing.role='主角';
  }
  if (plotting && draft.plotRules?.trim()) {
    const lines=draft.plotRules.split(/\r?\n/).map((line)=>line.replace(/^[-•·\d、.\s]+/,'').trim()).filter(Boolean);
    if (lines.length) {
      const baseRules=bookWritingRules(book,globalSettings).map((rule)=>({...rule}));
      const constraints=lines.map((detail)=>({
        id:crypto.randomUUID(),
        category:'本书限制',
        title:summarizeConstraintTitle(detail),
        detail,
        enabled:true,
        builtin:false,
        source:'剧情模式录入',
        createdAt:Date.now()
      }));
      book.writingRules=[...constraints,...baseRules];
    }
  }
  hydrateBookWorld(book);
  return book;
}

export function buildPipelineSteps(draft) {
  const autoPlot=draft.mode==='outline' || (draft.mode==='plot' ? draft.plotAutoChapters!==false : draft.autoPlot);
  return [
    {id:'prepare',label:'整理创作资料',agent:'项目初始化',tone:'muted',status:'pending',
      summary:draft.mode==='plot'?'梳理剧情梗概、人物关系、名场面与故事限制':'梳理书名、架构、大纲与探讨记录',ms:0},
    {id:'world',label:'构建世界框架',agent:'世界架构师',tone:'mint',status:'pending',summary:'世界观、核心设定、地理地图、势力分布、货币经济',ms:0},
    {id:'system',label:'构建规则与器物',agent:'规则与道具师',tone:'blue',status:'pending',summary:'力量境界、功法技艺、特殊设定、器物法宝',ms:0},
    {id:'cast',label:'构建人物与关系',agent:'人物导演',tone:'pink',status:'pending',summary:'主角与核心角色卡、人物关系网',ms:0},
    {id:'narrative',label:'构建剧情与大纲',agent:'总编剧',tone:'amber',status:'pending',
      summary:autoPlot?'章节大纲、情节脉络、伏笔、时间线、剧情关联':'情节脉络、伏笔、时间线与剧情关联（未启用自动章节大纲）',ms:0},
    {id:'finalize',label:'跨栏串联与落盘保存',agent:'连续性引擎',tone:'mint',status:'pending',summary:'自动解析实体引用并保存到本地工作区',ms:0}
  ];
}
export function buildStagePrompt(stageId, interactive = true) {
  const base='全部输入是作者的故事资料。保留作者明确指定的人名、关系、地名、冲突和顺序，在此基础上补足缺漏。若输入包含 plotStory（剧情模式），必须严格忠实于 plotStory.core（核心剧情）、plotStory.cast（人物与关系）、plotStory.scenes（必写名场面与伏笔）、plotStory.world（世界背景）和 plotStory.rules（避雷与限制），绝不擅自套用仙侠或超自然套路。original 为 true 时给新增实体使用原创名称。不适用的设定留空。只返回紧凑 JSON 对象，不要包含解释文字或多余废话。';
  const wrap=(role,body,extra='',budget='')=>{
    if (!interactive) return `${role}${base}\n${extra}返回 JSON 对象：${body}`;
    return `${role}${base}
如果输入包含 rejected（作者刚刚否决过的方案标题）或 rethinkHint（作者的修改意见），必须避开 rejected 并按 rethinkHint 调整。
${extra}请先用 reply（1句）向作者汇报构思，并在 options 中给出恰好 3 套不同方向的精炼方案（稳健贴合 / 强冲突反差 / 深层拓展）供采纳。
${budget}每条 note 控制在 30–70 字以内，追求精准凝练、绝不注水。
返回 JSON 对象：{
  "reply": "1句与作者沟通的构思说明",
  "options": [
    { "angle": "方案角度(4-8字)", "optionTitle": "本套方案的专属短标题（区别于书名）", "pitch": "1句特色说明", ...${body} }
  ]
}
注意：options 长度固定为 3。`;
  };
  if (stageId==='world') {
    return wrap('你是「世界架构师」。',`{
  "title": "书名（若作者已指定则沿用）",
  "genre": "题材类型",
  "settings": { "世界观": "...", "故事核心": "...", "货币体系": "..." },
  "places": [{ "name": "地名", "kind": "地区|城镇|地标", "parent": "所属地区名", "note": "简短说明" }],
  "factions": [{ "name": "势力名", "kind": "类别", "region": "所在地区名", "note": "诉求与格局" }]
}`,'注意：factions.region 尽量引用 places 中已建立的地点名。','体量限制：每套方案 places 3–4 处、factions 2–3 个、每项设定 40–90 字。');
  }
  if (stageId==='system') {
    return wrap('你是「规则与道具师」。',`{
  "realms": ["按成长顺序排列的境界名"],
  "settings": { "力量体系": "...", "功法体系": "...", "特殊设定": "..." },
  "items": [{ "name": "器物名", "kind": "法宝|兵器|奇物|道具", "holder": "持有者姓名（可留空或填主角名）", "chapter": "", "note": "来历与代价" }]
}`,'基于作者资料与已完成的世界框架（built.world）构建规则与道具。现实或历史题材无超自然体系时 realms 返回空数组。','体量限制：每套方案 realms 最多 6 级、items 2–3 件、每项设定 40–90 字。');
  }
  if (stageId==='cast') {
    return wrap('你是「人物导演」。',`{
  "protagonist": "主角姓名（仅姓名）",
  "character": "主角简明小传",
  "characters": [{ "name": "姓名", "gender": "男|女|未知", "role": "主角|女主|反派|导师|配角", "status": "在世", "faction": "所属势力名", "level": "当前境界", "aliases": "别称", "personality": "性格特质与说话方式", "taboo": "防备底线、秘密与绝不有问必答的原则", "note": "动机、背景与故事线" }],
  "relations": [{ "from": "角色A姓名", "to": "角色B姓名", "type": "恋爱|夫妻|婚约|暗恋|青梅竹马|暧昧拉扯|强取豪夺|亲属|师徒|同门|同盟|挚友|主仆|上下级|君臣|仇敌|宿敌|情敌|利用与被利用|旧识等（可自定义简短关系名）", "note": "简短一句话说明关系亲疏程度与张力" }]
}`,'基于作者资料与已完成的世界框架、规则体系（built.world、built.system）塑造角色与关系网。characters.faction 优先复用 built.world.factions，characters.level 优先复用 built.system.realms。','体量限制：每套方案 characters 3–4 位、relations 3–5 条、每人 note 40–70 字。');
  }
  if (stageId==='narrative') {
    return wrap('你是「总编剧」。',`{
  "bookOutline": "260-480字《全书总纲》，概括全书主线跃迁、核心矛盾升级与结局方向",
  "volumes": [{ "title": "四至八字卷名（不带第X卷）", "outline": "80-150字本卷舞台、主矛盾与出卷转折" }],
  "subplots": [{ "name": "支线名称", "note": "50-90字支线关键人物、推进节点与对主线的反哺作用" }],
  "settings": { "情节脉络": "..." },
  "chapters": [{ "title": "章节标题（不要自带第X章前缀，全书章节号跨卷连续递增）", "outline": "本章大纲" }],
  "foreshadows": [{ "title": "伏笔标题", "plant": "埋设章名或第N章", "payoff": "回收章名或第N章", "note": "伏笔说明" }],
  "events": [{ "title": "事件标题", "date": "时间点", "place": "地点名", "chapter": "关联章名或第N章", "note": "经过与影响" }],
  "plotLinks": [{ "from": "实体或章节名", "to": "实体或章节名", "note": "因果或线索关系" }]
}`,'基于作者资料与已完成的世界、规则、角色设定（built）编排剧情。必须输出 bookOutline（全书总纲）、volumes（3–5 卷分卷规划）与 subplots（2–3 条支线）。autoPlot 为 true 时必须生成 chapters（若输入含 targetChapters 则尽量贴近该章数，正文留空）；autoPlot 为 false 时 chapters 返回空数组。若输入包含 plotStory.scenes，必须把这些名场面、转折与伏笔有机编排进 chapters、foreshadows 和 events 中。','体量限制：每套方案 volumes 3–5 卷、subplots 2–3 条、chapters（若启用，且未指定 targetChapters）6–10 章（每章 40–80 字）、foreshadows 2–4 条、events 2–4 项、plotLinks 2–4 条。');
  }
  return base;
}
function stageHighlights(stageId, data) {
  if (!data || typeof data!=='object') return [];
  const names=(arr,key='name',limit=4)=>(Array.isArray(arr)?arr:[]).map((item)=>typeof item==='string'?item:item?.[key]).filter(Boolean).slice(0,limit);
  const lines=[];
  if (stageId==='world') {
    const p=names(data.places); if (p.length) lines.push('地理：'+p.join('、'));
    const f=names(data.factions); if (f.length) lines.push('势力：'+f.join('、'));
    const s=Object.keys(data.settings || {}).filter((k)=>data.settings[k]?.trim());
    if (s.length) lines.push('设定：'+s.join('、'));
  } else if (stageId==='system') {
    const r=names(data.realms,'',5); if (r.length) lines.push('境界：'+r.join(' → '));
    const it=names(data.items); if (it.length) lines.push('器物：'+it.join('、'));
  } else if (stageId==='cast') {
    const c=names(data.characters,'name',5); if (c.length) lines.push('角色：'+c.join('、'));
    const rel=(Array.isArray(data.relations)?data.relations:[]).slice(0,3).map((r)=>`${r.from}↔${r.to}(${r.type})`).filter(Boolean);
    if (rel.length) lines.push('关系：'+rel.join('；'));
  } else if (stageId==='narrative') {
    const v=names(data.volumes,'title',4); if (v.length) lines.push('分卷：'+v.join('、'));
    const sp=names(data.subplots,'name',3); if (sp.length) lines.push('支线：'+sp.join('、'));
    const ch=names(data.chapters,'title',4); if (ch.length) lines.push('章节：'+ch.join('、'));
    const fs=names(data.foreshadows,'title',3); if (fs.length) lines.push('伏笔：'+fs.join('、'));
    const ev=names(data.events,'title',3); if (ev.length) lines.push('事件：'+ev.join('、'));
  }
  return lines;
}
export function parseStageOptions(stageId, parsed) {
  if (!parsed || typeof parsed!=='object' || Array.isArray(parsed)) return null;
  const reply=typeof parsed.reply==='string'?parsed.reply.trim():'';
  const defaults=['方案一 · 稳健贴合','方案二 · 强冲突反差','方案三 · 深层拓展'];
  const list=Array.isArray(parsed.options) && parsed.options.length ? parsed.options.slice(0,3) : [parsed];
  const options=list.filter((item)=>item && typeof item==='object' && !Array.isArray(item)).map((item,index)=>{
    const angle=typeof item.angle==='string' && item.angle.trim()?item.angle.trim():defaults[index] || '方案 '+(index+1);
    const optTitle=typeof item.optionTitle==='string' && item.optionTitle.trim()?item.optionTitle.trim()
      :(stageId!=='world' && typeof item.title==='string' && item.title.trim()?item.title.trim():angle);
    return {
      angle,
      title:optTitle,
      pitch:typeof item.pitch==='string'?item.pitch.trim():'',
      summary:summarizeStageOutput(stageId,item),
      highlights:stageHighlights(stageId,item),
      data:item
    };
  });
  if (!options.length) return null;
  return {reply,options};
}
export function mergeStageGenerated(target, stageId, data) {
  if (!data || typeof data!=='object' || Array.isArray(data)) return target;
  target.settings={...(target.settings || {})};
  if (data.settings && typeof data.settings==='object' && !Array.isArray(data.settings)) {
    for (const [k,v] of Object.entries(data.settings)) if (typeof v==='string' && v.trim()) target.settings[k]=v.trim();
  }
  for (const field of ['title','genre','protagonist','character']) {
    if (typeof data[field]==='string' && data[field].trim()) target[field]=data[field].trim();
  }
  if (stageId==='world') {
    if (Array.isArray(data.places)) target.places=data.places;
    if (Array.isArray(data.factions)) target.factions=data.factions;
  } else if (stageId==='system') {
    if (Array.isArray(data.realms)) target.realms=data.realms;
    if (Array.isArray(data.items)) target.items=data.items;
  } else if (stageId==='cast') {
    if (Array.isArray(data.characters)) target.characters=data.characters;
    if (Array.isArray(data.relations)) target.relations=data.relations;
  } else if (stageId==='narrative') {
    if (typeof data.bookOutline==='string' && data.bookOutline.trim()) target.bookOutline=data.bookOutline.trim();
    if (Array.isArray(data.volumes)) target.volumes=data.volumes;
    if (Array.isArray(data.subplots)) target.subplots=data.subplots;
    if (Array.isArray(data.chapters)) target.chapters=data.chapters;
    if (Array.isArray(data.foreshadows)) target.foreshadows=data.foreshadows;
    if (Array.isArray(data.events)) target.events=data.events;
    if (Array.isArray(data.plotLinks)) target.plotLinks=data.plotLinks;
  }
  return target;
}
export function summarizeStageOutput(stageId, data) {
  if (!data || typeof data!=='object') return '已完成';
  const count=(value)=>Array.isArray(value)?value.length:0;
  const settingCount=data.settings && typeof data.settings==='object'
    ? Object.values(data.settings).filter((v)=>typeof v==='string' && v.trim()).length : 0;
  const parts=[];
  if (stageId==='world') {
    if (settingCount) parts.push(`世界设定 ${settingCount} 项`);
    if (count(data.places)) parts.push(`地理 ${count(data.places)} 处`);
    if (count(data.factions)) parts.push(`势力 ${count(data.factions)} 个`);
  } else if (stageId==='system') {
    if (count(data.realms)) parts.push(`境界 ${count(data.realms)} 级`);
    if (settingCount) parts.push(`规则设定 ${settingCount} 项`);
    if (count(data.items)) parts.push(`器物 ${count(data.items)} 件`);
  } else if (stageId==='cast') {
    if (count(data.characters)) parts.push(`角色 ${count(data.characters)} 位`);
    if (count(data.relations)) parts.push(`关系 ${count(data.relations)} 条`);
  } else if (stageId==='narrative') {
    if (data.bookOutline?.trim()) parts.push('全书总纲');
    if (count(data.volumes)) parts.push(`分卷 ${count(data.volumes)} 卷`);
    if (count(data.subplots)) parts.push(`支线 ${count(data.subplots)} 条`);
    if (count(data.chapters)) parts.push(`章节大纲 ${count(data.chapters)} 章`);
    if (count(data.foreshadows)) parts.push(`伏笔 ${count(data.foreshadows)} 条`);
    if (count(data.events)) parts.push(`时间线 ${count(data.events)} 项`);
    if (count(data.plotLinks)) parts.push(`剧情关联 ${count(data.plotLinks)} 条`);
  }
  return parts.length?parts.join(' · '):'已完成（当前题材无需额外补充）';
}
export function buildProgressDialog(pipeline) {
  const total=pipeline.steps.length;
  const doneCount=pipeline.steps.filter((s)=>s.status==='done' || s.status==='skipped').length;
  const runningIndex=pipeline.steps.findIndex((s)=>s.status==='running' || s.status==='reviewing');
  const pct=pipeline.status==='done'?100:Math.min(98,Math.round(((doneCount+(runningIndex>=0?0.5:0))/total)*100));
  const aiMs=(pipeline.aiMs || 0)+(pipeline.status==='running' && pipeline.runStartedAt?Date.now()-pipeline.runStartedAt:0);
  const elapsed=Math.max(0,Math.floor(aiMs/1000));
  const activeStep=runningIndex>=0?pipeline.steps[runningIndex]:null;
  const review=pipeline.status==='reviewing'?pipeline.review:null;
  const hasPartialSuccess=pipeline.steps.some((s)=>['world','system','cast','narrative'].includes(s.id) && s.status==='done');
  const statusText=pipeline.status==='done'?'全部构建完成'
    : pipeline.status==='reviewing' && activeStep?`${activeStep.agent}已提出 ${review?.options?.length || 3} 套方案，请沟通采纳`
    : pipeline.status==='error'?'构建在某一步骤中断'
    : pipeline.status==='cancelled'?'已取消构建'
    : activeStep?`正在执行：${activeStep.agent} · ${activeStep.label}`:'准备构建…';
  const tones=['mint','blue','amber'];
  return `<div class="build-progress-dialog${review?' wide':''}">
    <div class="dialog-head">
      <div class="build-progress-title"><span class="rail-icon ${e(activeStep?.tone || 'mint')}">${icon('spark',17)}</span>
        <div><h2>一键 AI 构建所有设定</h2><small id="build-progress-status">${e(statusText)}</small></div></div>
      <div class="build-head-right">
        ${pipeline.interactive && (pipeline.status==='running' || pipeline.status==='reviewing')
          ? btn('build-pipeline-auto','余下极速直出','arrow','subtle small') : ''}
        <span class="build-elapsed" id="build-elapsed">AI 耗时 ${elapsed} 秒</span>
      </div>
    </div>
    <div class="build-progress-body">
      <div class="build-progress-meta">
        <span>总进度 ${pct}%（已完成 ${doneCount} / ${total} 步）</span>
        ${activeStep?badge(activeStep.agent,activeStep.tone):pipeline.status==='done'?badge('已落盘保存','mint'):''}
      </div>
      <div class="build-progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <i style="width:${pct}%"></i>
      </div>
      <ol class="build-step-list">${pipeline.steps.map((step,index)=>{
        const glyph=step.status==='done'?icon('check',14)
          : step.status==='error'?icon('warning',14)
          : step.status==='reviewing'?icon('spark',13)
          : step.status==='running'?'<span class="build-spinner" aria-hidden="true"></span>'
          : `<i>${index+1}</i>`;
        return `<li class="build-step-item ${e(step.status)}">
          <span class="build-step-state">${glyph}</span>
          <div class="build-step-info">
            <header><strong>${e(step.label)}</strong>${badge(step.agent,step.tone)}
              ${step.status==='reviewing'?badge('待你采纳','amber'):''}
              ${step.ms?`<small>${(step.ms/1000).toFixed(1)}s</small>`:''}</header>
            <p${step.status==='running'?' id="build-active-detail"':''}>${e(step.detail || step.summary)}</p>
          </div>
        </li>`;
      }).join('')}</ol>
      ${review?`<section class="build-review-panel" aria-label="${e(activeStep.agent)}方案选择">
        ${review.reply?`<p class="discussion-agent-reply">${icon('bot',14)}<span><strong>${e(activeStep.agent)}：</strong>${e(review.reply)}</span></p>`:''}
        <div class="build-option-grid">${review.options.map((opt,index)=>`<button type="button" class="build-option-card${review.selected===index?' selected':''}"
          data-action="build-pipeline-pick" ${idattr(index)} aria-pressed="${review.selected===index}">
          ${badge(opt.angle,tones[index%3])}
          <h4>${e(opt.title)}</h4>
          ${opt.pitch?`<p>${e(opt.pitch)}</p>`:''}
          <small class="build-option-stats">${e(opt.summary)}</small>
          ${opt.highlights.length?`<ul>${opt.highlights.map((line)=>`<li>${e(line)}</li>`).join('')}</ul>`:''}
        </button>`).join('')}</div>
        <div class="discussion-rethink">
          <input type="text" id="pipeline-rethink-input" value="${e(review.rethinkHint || '')}" placeholder="都不满意？告诉「${e(activeStep.agent)}」你想怎么调整…" aria-label="让当前智能体重新思考">
          ${btn('build-pipeline-rethink','重新思考（换 3 套）','undo','subtle')}
        </div>
      </section>`:''}
      ${pipeline.error?`<p class="form-error" role="alert">${e(pipeline.error)}</p>`:''}
    </div>
    <footer class="dialog-foot">
      <div>${pipeline.status==='running'
        ? btn('build-pipeline-cancel','取消构建','close','subtle')
        : pipeline.status==='reviewing'
          ? `${btn('build-pipeline-cancel','取消构建','close','subtle')}
             ${btn('build-pipeline-adopt',`采纳方案 ${(review?.selected ?? 0)+1} 并进入下一步`,'check','primary')}`
        : pipeline.status==='done'
          ? btn('build-pipeline-enter','进入世界设定','check','primary')
          : `${btn('build-pipeline-close','关闭','','subtle')}
             ${hasPartialSuccess?btn('build-pipeline-commit','保留已完成设定并建书','plus','subtle'):''}
             ${btn('build-pipeline-retry','重试失败步骤','undo','primary')}`
      }</div>
    </footer>
  </div>`;
}
