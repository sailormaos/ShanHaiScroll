import { validCharacterAvatar, cleanChapterTitle } from './data.js';

export const e = (value = '') => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
export const characterAvatar=(person)=>{
  const hasPhoto = validCharacterAvatar(person?.avatar);
  return `<span class="character-avatar ${e(person?.color || 'mint')}${hasPhoto ? ' has-photo' : ''}"${hasPhoto ? ` data-avatar-preview="${e(person.avatar)}" data-avatar-name="${e(person?.name || '')}"` : ''}>${hasPhoto
    ? `<img src="${e(person.avatar)}" alt="${e(person?.name || '')}">`
    : e([...(person?.name || '?')][0])}</span>`;
};
export const html = (value) => String(value ?? '').replace(/\r\n/g, '\n').split(/\n+/).map((s) => s.trim()).filter(Boolean).map((s) => '<p>' + e(s) + '</p>').join('');
export const fmt = (value) => new Intl.NumberFormat('zh-CN').format(value);
export function plain(markup = '') {
  const template = document.createElement('template');
  template.innerHTML = markup.replace(/<\/(?:div|p|li|blockquote|h[1-6])>/gi, '$&\n\n').replace(/<br\s*\/?>/gi, '\n');
  return template.content.textContent.replace(/\n{3,}/g, '\n\n').trim();
}
export const words = (markup) => [...plain(markup).replace(/\s/g, '')].length;
export const idx = (book, id) => book.chapters.findIndex((chapter) => chapter.id === id) + 1;
export const chapterName = (book, id) => {
  const found = book.chapters.find((chapter) => chapter.id === id)?.title;
  return found ? cleanChapterTitle(found) : '未指定';
};
export const chapterLabel = (book, id) => idx(book, id) ? '第' + idx(book, id) + '章 · ' + chapterName(book, id) : '未指定';
const numbers = ['零','一','二','三','四','五','六','七','八','九','十'];
export const cn = (n) => numbers[n] || (n < 20 ? '十' + numbers[n-10] : n < 100 ? numbers[Math.floor(n / 10)] + '十' + (numbers[n % 10] || '').replace('零','') : n);
export const tones = { mint: '#67d9b9', amber: '#ecb775', blue: '#8baef5', pink: '#e595a9' };
export const stageTone = { 灵感:'blue', 大纲:'blue', 细纲:'blue', 草稿:'mint', 润色:'amber', 定稿:'muted' };
const paths = {
  edit:'M12 20h9 M4 16l-1 5 5-1L20 8l-4-4L4 16Z M14 6l4 4',
  graph:'M6 9l5-5m2 0 5 5m0 4-5 6m-2 0-5-6 M8 11h8 M6 11h.01 M18 11h.01 M12 3h.01 M12 21h.01',
  branch:'M6 21V8m0 5h7a5 5 0 0 0 5-5V6 M6 6h.01 M18 4h.01 M6 21h.01',
  map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
  check:'m5 12 4 4L19 6',
  cloud:'M6 18h12a4 4 0 0 0 0-8h-1a5 5 0 0 0-9.7-1.6A4.8 4.8 0 0 0 6 18Zm4-5 2 2 4-4',
  expand:'M9 3H5a2 2 0 0 0-2 2v4m12-6h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4m6 0h4a2 2 0 0 0 2-2v-4',
  download:'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  plus:'M12 5v14M5 12h14',
  folder:'M3 7V5h6l3 3h9v11H3V7Z',
  file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6',
  chevron:'m9 18 6-6-6-6',
  down:'m6 9 6 6 6-6',
  up:'m6 15 6-6 6 6',
  board:'M3 4h18v16H3zM9 4v16m6-16v16',
  bulb:'M9 18h6m-5 3h4M8.4 14.3a6 6 0 1 1 7.2 0c-.5.5-.6 1.2-.6 1.7H9c0-.5-.1-1.2-.6-1.7Z',
  book:'M12 5v15m0-15C9 3 6 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z',
  gear:'M9.5 3h5l.7 2.5 2 .9 2.4-.9 2 3.5-1.8 1.7v2.6l1.8 1.7-2 3.5-2.4-.9-2 .9-.7 2.5h-5l-.7-2.5-2-.9-2.4.9-2-3.5 1.8-1.7v-2.6L2.4 9l2-3.5 2.4.9 2-.9L9.5 3ZM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  bars:'M3 20h18M6 16v-4m6 4V5m6 11V8',
  pulse:'M3 13h4l3-7 4 12 3-6h4',
  menu:'M4 6h16M4 12h16M4 18h16',
  close:'m6 6 12 12M18 6 6 18',
  undo:'m8 8-5 5 5 5M3 13h12a5 5 0 0 0 5-5',
  redo:'m16 8 5 5-5 5m5-5H9a5 5 0 0 1-5-5',
  bold:'M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z',
  italic:'M11 4h8M5 20h8m-4 0 6-16',
  title:'M5 5v14m14-14v14M5 12h14',
  list:'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  quote:'M4 7h6v6H4zM14 7h6v6h-6zM10 13c0 3-2 4-4 5m14-5c0 3-2 4-4 5',
  spark:'m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z',
  bot:'M5 8h14v11H5zM12 4v4M3 12v4m18-4v4M9 12h.01m6 0h.01m-6 4h6',
  send:'m3 11 18-8-8 18-2.5-7.5L3 11Zm7.5 2.5 5.5-5.5',
  copy:'M8 8h12v12H8zM4 16V4h12',
  flame:'M12 22c4 0 7-3 7-7 0-3-1.7-5.5-4.5-8-.2 2-1 3-2 3C12.5 6 11 4 9 2c1 4-4 7-4 13 0 4 3 7 7 7Z',
  target:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-5a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-5h.01',
  clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2',
  users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8',
  layers:'m12 3 10 6-10 6L2 9l10-6Zm-10 10 10 6 10-6M2 17l10 6 10-6',
  search:'M16 16l5 5m-3-11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  shield:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z M12 8v4m0 4h.01',
  flag:'M4 22V3m0 1h14l-3 4 3 4H4',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  box:'m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10m-5-16 10 4',
  link:'M9 15l6-6m-8 3-2 2a4 4 0 0 0 6 6l2-2m-2-12 2-2a4 4 0 0 1 6 6l-2 2',
  minus:'M5 12h14',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  grip:'M9 5h.01m6 0h.01M9 12h.01m6 0h.01M9 19h.01m6 0h.01',
  warning:'M12 3 2 21h20L12 3Zm0 7v4m0 3h.01'
};
export function icon(name, size = 17) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (paths[name] || paths.file) + '"/></svg>';
}
export function btn(action, label, glyph = '', kind = '', attrs = '') {
  return '<button type="button" class="button ' + kind + '" data-action="' + action + '" ' + attrs + '>' + (glyph ? icon(glyph) : '') + (label ? '<span>' + e(label) + '</span>' : '') + '</button>';
}
export const ib = (action, label, glyph, attrs = '') => btn(action, '', glyph, 'icon-button', 'title="' + e(label) + '" aria-label="' + e(label) + '" ' + attrs);
export const badge = (label, tone = 'mint') => '<span class="badge ' + tone + '">' + e(label) + '</span>';
export const dot = (tone = 'mint') => '<i class="dot ' + tone + '" aria-hidden="true"></i>';
export const idattr = (id) => 'data-id="' + e(id) + '"';
export const empty = (label, glyph = 'file') => '<div class="empty">' + icon(glyph, 24) + '<p>' + e(label) + '</p></div>';
export function cleanHTML(value) {
  const original = document.createElement('template');
  original.innerHTML = value;
  const safe = document.createElement('template');
  const allowed = new Set(['P','DIV','BR','B','STRONG','I','EM','H2','H3','BLOCKQUOTE','UL','OL','LI']);
  function walk(source, target) {
    for (const child of source.childNodes) {
      if (child.nodeType === 3) target.append(document.createTextNode(child.textContent));
      if (child.nodeType !== 1 || ['SCRIPT','STYLE','IFRAME','OBJECT','TEMPLATE'].includes(child.tagName)) continue;
      if (allowed.has(child.tagName)) {
        const element = document.createElement(child.tagName.toLowerCase());
        target.append(element);
        walk(child, element);
      } else {
        walk(child, target);
      }
    }
  }
  walk(original.content, safe.content);
  return safe.innerHTML;
}
