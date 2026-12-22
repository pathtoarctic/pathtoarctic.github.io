// 관리 화면: 金魚街 관리 화면과 같은 짜임. 글은 content/posts.json + content/posts/<slug>.html, 설정은 content/site.json.
// 이 집에 맞춰 탭은 쓰기·글 목록·소개(포스터)·갤러리·배너·편지(우체통)·노래.
import { $, $$, esc, dots, store, clean, renderPost } from './util.js';
import { Repo } from './github.js';

// 유튜브 주소(또는 영상 id)에서 id만
const ytId = (u) => { const s = String(u || '').trim(), m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : ''; };

const app = $('#app'), toastEl = $('#toast'), dlg = $('#connect');
const TABS = { write: '쓰기', posts: '글 목록', about: '소개', gallery: '갤러리', banners: '배너', letters: '편지', music: '노래' };
const DRAFT = 'pa-draft', LINK = 'pa-link';
let site, posts, tab = 'write', repo = null, busy = false;
const pending = {}; // 설정에서 고른 파일: 경로 → base64

/* 토큰은 기본으로 이 탭이 열려 있는 동안만 기억한다 */
const sess = {
  get() { try { return JSON.parse(sessionStorage.getItem(LINK)); } catch { return null; } },
  set(v) { sessionStorage.setItem(LINK, JSON.stringify(v)); },
  del() { sessionStorage.removeItem(LINK); },
};
const linkInfo = () => sess.get() || store.get(LINK, null);

let tt = 0;
function toast(msg, bad) {
  toastEl.textContent = msg; toastEl.className = bad ? 'bad' : ''; toastEl.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { toastEl.hidden = true; }, bad ? 9000 : 5000);
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blank = () => ({ slug: '', title: '', category: '', tags: '', date: today(), mode: 'write', body: '' });
let draft = { ...blank(), ...store.get(DRAFT, {}) };

/* ── 연결 ── */
function drawTop() {
  $('#menu').innerHTML = Object.entries(TABS).map(([k, t]) => `<button type="button" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  const b = $('#link'); b.textContent = repo ? '연결됨' : '깃허브 연결'; b.classList.toggle('ok', !!repo);
}
function openConnect() {
  const l = linkInfo() || {};
  // 내 도메인(santaloves.me)이면 이 홈의 저장소를 바로 채운다
  const guess = /(^|\.)santaloves\.me$/.test(location.hostname) ? { owner: 'pathtoarctic', repo: 'pathtoarctic.github.io' }
    : location.hostname.endsWith('.github.io') ? { owner: location.hostname.split('.')[0], repo: location.pathname.split('/').filter((p) => p && !p.includes('.'))[0] || location.hostname } : {};
  dlg.innerHTML = `<form method="dialog"><h2>깃허브 연결</h2>
    <p>이 홈이 들어 있는 저장소를 적어 주세요. 토큰은 깃허브로만 보내고 다른 곳에는 보내지 않아요.</p>
    <label>깃허브 아이디<input name="owner" required autocomplete="off" value="${esc(l.owner || guess.owner || '')}"></label>
    <label>저장소 이름<input name="repo" required autocomplete="off" value="${esc(l.repo || guess.repo || '')}"></label>
    <label>브랜치<input name="branch" required autocomplete="off" value="${esc(l.branch || 'main')}"></label>
    <label>토큰<input name="token" type="password" required autocomplete="off" placeholder="github_pat_로 시작해요"></label>
    <p class="hint"><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">토큰 만들기</a>에서 이 저장소 하나만 고르고, Repository permissions의 Contents를 Read and write로 바꾸세요.</p>
    <label class="check"><input type="checkbox" name="keep"> 이 브라우저에 계속 기억하기 (내 기기에서만)</label>
    <p class="err" role="alert"></p>
    <div class="row"><button type="submit" class="pri">연결하기</button><button type="button" data-x="close">닫기</button>${repo ? '<button type="button" data-x="unlink">연결 끊기</button>' : ''}</div></form>`;
  dlg.showModal();
}
dlg.addEventListener('click', (e) => {
  const x = e.target.dataset?.x;
  if (x === 'close') dlg.close();
  if (x === 'unlink') { sess.del(); store.del(LINK); repo = null; dlg.close(); drawTop(); toast('연결을 끊었어요. 이 브라우저에서 토큰을 지웠어요.'); }
});
dlg.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), err = $('.err', dlg), btn = $('.pri', dlg);
  const info = { owner: f.owner.trim(), repo: f.repo.trim(), branch: f.branch.trim(), token: f.token.trim() };
  btn.disabled = true; btn.textContent = '확인하는 중'; err.textContent = '';
  try {
    if (tab === 'write') keep();
    const r = new Repo(info); await r.check();
    const was = repo; repo = r;
    try { await sync(); } catch (x) { repo = was; throw x; }
    sess.del(); store.del(LINK);
    if (f.keep) store.set(LINK, info); else sess.set(info);
    dlg.close(); drawTop(); draw(); toast('연결했어요. 이제 글을 올릴 수 있어요.');
  } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = '연결하기'; }
});

/* 저장소에 있는 최신 목록을 기준으로 삼는다 */
async function sync() {
  if (repo) {
    [site, posts] = (await Promise.all([repo.read('content/site.json'), repo.read('content/posts.json')])).map((t) => JSON.parse(t));
    return;
  }
  const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => r.json());
  [site, posts] = await Promise.all([get('content/site.json'), get('content/posts.json')]);
}
async function push(files, msg, done) {
  if (!repo) { openConnect(); return false; }
  if (busy) return false;
  busy = true; document.body.classList.add('busy');
  try { await repo.commit(files, msg); toast(done); return true; } catch (e) { toast(e.message, true); return false; } finally { busy = false; document.body.classList.remove('busy'); }
}
const json = (o) => JSON.stringify(o, null, 2) + '\n';

/* ── 쓰기 ── */
// 도구 묶음: [키, 보이는 글, 이름, 펼쳐지는 칸이 있나]
const TOOLS = [
  [['bold', '<b>가</b>', '굵게'], ['italic', '<i>가</i>', '기울임'], ['bi', '<b><i>가</i></b>', '굵은 기울임'], ['under', '<u>가</u>', '밑줄'], ['strike', '<s>가</s>', '취소선']],
  [['size', '크기', '글자 크기', 1], ['space', '자간', '자간', 1], ['color', '<span class="tc">가</span>', '글자색', 1], ['mark', '<span class="tm">가</span>', '형광펜', 1], ['plain', '모양 지우기']],
  [['h2', '큰 제목'], ['h3', '작은 제목'], ['align', '정렬', '정렬', 1], ['ul', '• 목록', '점 목록'], ['ol', '1. 목록', '번호 목록'], ['quote', '인용'], ['fold', '접은글'], ['hr', '구분선']],
  [['link', '링크'], ['image', '사진'], ['video', '유튜브']],
  [['undo', '되돌리기'], ['redo', '다시 하기']],
];
const KEYS = { bold: 'Ctrl+B', italic: 'Ctrl+I', under: 'Ctrl+U', undo: 'Ctrl+Z', redo: 'Ctrl+Y' };
const toolbar = () => TOOLS.map((g) => `<div class="tg">${g.map(([k, t, n, p]) => `<button type="button" data-tool="${k}" title="${n || t}${KEYS[k] ? ` (${KEYS[k]})` : ''}"${n ? ` aria-label="${n}"` : ''}${p ? ' aria-haspopup="dialog" aria-expanded="false"' : ''}>${t}</button>`).join('')}</div>`).join('');

/* 펼쳐지는 칸: 크기, 자간, 글자색, 형광펜, 정렬 */
const SIZES = [12, 14, 15, 17, 19, 21, 24, 28, 32, 40], BASE = 17;
const SPACES = [-5, -3, 0, 3, 6, 10, 15, 20, 30];
const PALETTE = {
  color: [['#22345a', '남색'], ['#2b4a84', '파랑'], ['#7084ab', '회청색'], ['#a9b8d6', '옅은 파랑'], ['#ffffff', '흰색'], ['#c8322a', '빨강'], ['#2e7d4f', '초록'], ['#8a5a2b', '갈색']],
  mark: [['#cfe3ff', '하늘'], ['#e3e9f4', '눈'], ['#fff07a', '노랑'], ['#ffd3e0', '분홍'], ['#c9f2c7', '연두'], ['#ffe0b3', '주황']],
};
const PROP = { color: 'color', mark: 'background-color' };
const FAV = { color: 'pa-colors', mark: 'pa-marks' }, LAST = { color: 'pa-color-last', mark: 'pa-mark-last' };
const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v);
const hexOf = (v) => { v = String(v || '').trim().toLowerCase(); return v.startsWith('#') ? v : '#' + v; };
const sw = (p, c, n) => `<button type="button" class="c" data-p="${p}" data-v="${c}" style="--c:${c}" aria-label="${n}" title="${n}"></button>`;
function popHtml(k) {
  if (k === 'size') return `<p class="h">글자 크기<small>본문 기본 ${BASE}</small></p><div class="chips">${SIZES.map((v) => `<button type="button" data-p="font-size" data-v="${v === BASE ? '' : v + 'px'}"${v === BASE ? ' class="on"' : ''}>${v === BASE ? '기본' : v}</button>`).join('')}</div>
    <div class="own"><label>직접 적기<input type="number" id="own" min="8" max="120" step="1" inputmode="numeric" placeholder="${BASE}"></label><span>px</span><button type="button" data-own="font-size">적용</button></div>`;
  if (k === 'space') return `<p class="h">자간<small>글자 크기의 몇 %만큼 벌릴지</small></p><div class="chips">${SPACES.map((v) => `<button type="button" data-p="letter-spacing" data-v="${v ? v / 100 + 'em' : ''}"${v ? '' : ' class="on"'}>${v ? (v > 0 ? '+' : '−') + Math.abs(v) : '기본'}</button>`).join('')}</div>
    <div class="own"><label>직접 적기<input type="number" id="own" min="-20" max="100" step="1" inputmode="numeric" placeholder="0"></label><span>%</span><button type="button" data-own="letter-spacing">적용</button></div>`;
  if (k === 'align') return `<p class="h">정렬</p><div class="chips">${[['justifyLeft', '왼쪽'], ['justifyCenter', '가운데'], ['justifyRight', '오른쪽'], ['justifyFull', '양쪽']].map(([c, t]) => `<button type="button" data-align="${c}">${t}</button>`).join('')}</div>`;
  const p = PROP[k], fav = store.get(FAV[k], []), last = store.get(LAST[k], PALETTE[k][0][0]);
  return `<p class="h">${k === 'color' ? '글자색' : '형광펜'}</p><div class="sw">${PALETTE[k].map(([c, n]) => sw(p, c, n)).join('')}</div>
    <p class="h">자주 쓰는 색</p>${fav.length ? `<ul class="sw mine">${fav.map((c) => `<li>${sw(p, c, c)}<button type="button" class="x" data-unfav="${c}" aria-label="${c} 지우기" title="지우기">×</button></li>`).join('')}</ul>` : '<p class="none">아래에서 색을 고르고 ‘저장’을 누르면 여기 남아요.</p>'}
    <div class="own"><input type="color" id="wheel" value="${last}" aria-label="색 고르기"><input id="hex" value="${last}" maxlength="7" autocomplete="off" spellcheck="false" aria-label="색 코드"><button type="button" data-own="${p}">적용</button><button type="button" data-fav>저장</button></div>
    <button type="button" class="wide" data-p="${p}" data-v="">${k === 'color' ? '글자색 없애기' : '형광펜 지우기'}</button>`;
}
let popKind = '', popBtn = null;
function openPop(k, btn) {
  const pop = $('#pop');
  if (popKind === k && !pop.hidden) { closePop(); return; }
  popKind = k; popBtn = btn;
  $$('.tools [aria-haspopup]').forEach((b) => b.setAttribute('aria-expanded', String(b === btn)));
  pop.innerHTML = popHtml(k); pop.setAttribute('aria-label', btn.getAttribute('aria-label')); pop.hidden = false; place();
}
function place() {
  const pop = $('#pop'); if (!pop || pop.hidden || !popBtn) return;
  if (innerWidth < 900) { pop.style.left = pop.style.top = ''; return; } // 휴대폰은 아래에서 올라오는 칸
  const r = popBtn.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px'; pop.style.top = r.bottom + 6 + 'px';
}
function closePop(back) {
  const pop = $('#pop'); if (!pop || pop.hidden) return;
  pop.hidden = true; popKind = ''; $$('.tools [aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (back) popBtn?.focus();
}
const tint = () => { const s = $('.tools')?.style; if (s) { s.setProperty('--tc', store.get(LAST.color, '#22345a')); s.setProperty('--tm', store.get(LAST.mark, '#cfe3ff')); } };
function popClick(b) {
  const d = b.dataset;
  if (d.p != null) {
    const v = d.v || null;
    if (v && LAST[popKind]) { store.set(LAST[popKind], v); tint(); }
    paint({ [d.p]: v }); closePop();
  } else if (d.own) {
    let v;
    if (d.own === 'font-size') { const n = +$('#own').value; if (!(n >= 8 && n <= 120)) { toast('8에서 120 사이 숫자를 적어 주세요.', true); return; } v = n + 'px'; }
    else if (d.own === 'letter-spacing') { const t = $('#own').value.trim(), n = +t; if (t === '' || !(n >= -20 && n <= 100)) { toast('-20에서 100 사이 숫자를 적어 주세요.', true); return; } v = n ? n / 100 + 'em' : null; }
    else { v = hexOf($('#hex').value); if (!hexOk(v)) { toast('#a3231c처럼 # 뒤에 여섯 자리로 적어 주세요.', true); return; } store.set(LAST[popKind], v); tint(); }
    paint({ [d.own]: v }); closePop();
  } else if ('fav' in d) {
    const v = hexOf($('#hex').value);
    if (!hexOk(v)) { toast('#a3231c처럼 # 뒤에 여섯 자리로 적어 주세요.', true); return; }
    const k = FAV[popKind]; store.set(k, [v, ...store.get(k, []).filter((c) => c !== v)].slice(0, 18)); store.set(LAST[popKind], v); tint();
    $('#pop').innerHTML = popHtml(popKind); toast('자주 쓰는 색에 남겼어요. 이 브라우저에 저장돼요.');
  } else if (d.unfav) {
    const k = FAV[popKind]; store.set(k, store.get(k, []).filter((c) => c !== d.unfav)); $('#pop').innerHTML = popHtml(popKind);
  } else if (d.align) { if (!use()) return; snap(); cmd(d.align); after(); closePop(); }
}
function popInput(t) {
  if (t.id === 'wheel') $('#hex').value = t.value;
  else if (t.id === 'hex' && hexOk(hexOf(t.value))) $('#wheel').value = hexOf(t.value);
}

/* 고른 자리: 색 칸에 적는 동안 본문의 선택이 풀려도 마지막으로 고른 곳을 되살린다 */
let lastRange = null;
document.addEventListener('selectionchange', () => {
  const r = $('#rich'), s = getSelection();
  if (r && s.rangeCount && r.contains(s.anchorNode) && r.contains(s.focusNode)) lastRange = s.getRangeAt(0).cloneRange();
});
function use() {
  const r = $('#rich'), s = getSelection(); if (!r) return null;
  if (s.rangeCount && r.contains(s.anchorNode) && r.contains(s.focusNode)) return s.getRangeAt(0);
  r.focus({ preventScroll: true });
  if (lastRange && r.contains(lastRange.startContainer) && r.contains(lastRange.endContainer)) { s.removeAllRanges(); s.addRange(lastRange); }
  return s.rangeCount ? s.getRangeAt(0) : null;
}
// 고른 자리를 글자 수로 적어 두었다가 되살린다(감싸기나 되돌리기로 글자 묶음이 바뀌어도 같은 글자가 골라져 있게)
function mark() {
  const r = $('#rich'), s = getSelection(); if (!r || !s.rangeCount || !r.contains(s.anchorNode)) return null;
  const g = s.getRangeAt(0), at = (n, o) => { const x = document.createRange(); x.selectNodeContents(r); x.setEnd(n, o); return x.toString().length; };
  return [at(g.startContainer, g.startOffset), at(g.endContainer, g.endOffset)];
}
function unmark(m) {
  const r = $('#rich'); if (!r || !m) return;
  const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n, sum = 0, a = null, b = null, last = null;
  while ((n = w.nextNode())) {
    const L = n.length; last = n;
    if (!a && m[0] < sum + L) a = [n, m[0] - sum];
    if (m[1] <= sum + L) { b = [n, m[1] - sum]; break; }
    sum += L;
  }
  if (!last) return;
  a ||= [last, last.length]; b ||= [last, last.length];
  const g = document.createRange(); g.setStart(...a); g.setEnd(...b);
  const s = getSelection(); s.removeAllRanges(); s.addRange(g);
}

/* 되돌리기: 본문을 통째로 적어 둔다(직접 감싼 꾸밈도 되돌릴 수 있게) */
const hist = { list: [], at: -1 };
let ht = 0;
function snap() {
  const r = $('#rich'); if (!r || r.hidden) return;
  const h = r.innerHTML; if (hist.list[hist.at]?.h === h) return;
  hist.list.length = hist.at + 1; hist.list.push({ h, m: mark() });
  if (hist.list.length > 100) hist.list.shift();
  hist.at = hist.list.length - 1;
}
function resetHist() { hist.list = []; hist.at = -1; snap(); }
function travel(k) {
  const r = $('#rich'); if (!r) return;
  clearTimeout(ht); snap();
  const i = hist.at + k; if (i < 0 || i >= hist.list.length) return;
  hist.at = i; r.innerHTML = hist.list[i].h; r.focus({ preventScroll: true }); unmark(hist.list[i].m); keep();
}

/* 글자 꾸밈: 고른 글자마다 span 하나로 감싼다. 이미 같은 꾸밈이 있는 span 안이면 그 span을 쪼개서 고친다 */
const BLOCK = /^(P|H[1-6]|LI|UL|OL|BLOCKQUOTE|DIV|FIGURE|FIGCAPTION|DETAILS|SUMMARY|PRE|TD|TH|TR|TBODY|TABLE)$/;
const cmd = (c, v) => document.execCommand(c, false, v);
const unwrap = (e) => e.replaceWith(...e.childNodes);
function isolate(t, top) {
  for (let cur = t; cur !== top; cur = cur.parentNode) {
    const p = cur.parentNode;
    if (cur.previousSibling) { const a = p.cloneNode(false); while (p.firstChild !== cur) a.appendChild(p.firstChild); p.before(a); }
    if (cur.nextSibling) { const z = p.cloneNode(false); while (cur.nextSibling) z.appendChild(cur.nextSibling); p.after(z); }
  }
}
function tidy() {
  const rich = $('#rich'); if (!rich) return;
  for (const s of [...rich.querySelectorAll('span')]) {
    if (!s.isConnected) continue;
    if (!s.style.length) s.removeAttribute('style');
    if (!s.attributes.length) { unwrap(s); continue; }
    if (!s.firstChild) { s.remove(); continue; }
    const k = s.firstChild; // span 안에 span 하나뿐이면 하나로 합친다(안쪽 꾸밈이 이긴다)
    if (s.childNodes.length === 1 && k.nodeName === 'SPAN' && s.attributes.length === 1 && k.attributes.length === 1 && k.style.length) { for (const q of k.style) s.style.setProperty(q, k.style.getPropertyValue(q)); unwrap(k); }
    const same = (x) => x && x.nodeName === 'SPAN' && x.attributes.length === s.attributes.length && x.getAttribute('style') === s.getAttribute('style');
    while (same(s.nextSibling)) { const x = s.nextSibling; s.append(...x.childNodes); x.remove(); }
  }
  rich.normalize();
}
function paint(props) {
  const r = use(); if (!r || r.collapsed) { toast('바꿀 글자를 먼저 골라 주세요.', true); return; }
  snap();
  const rich = $('#rich'), m = mark(), { startContainer: sc, startOffset: so, endContainer: ec, endOffset: eo } = r;
  const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; let n;
  while ((n = w.nextNode())) if (r.intersectsNode(n)) list.push(n);
  for (let t of list) {
    const a = t === sc ? so : 0, b = t === ec ? eo : t.length;
    if (a >= b) continue;
    if (!t.data.trim() && (t.parentNode === rich || /^(UL|OL|TABLE|TBODY|TR|DETAILS)$/.test(t.parentNode.nodeName))) continue; // 문단 사이 빈칸
    if (b < t.length) t.splitText(b);
    if (a > 0) t = t.splitText(a);
    for (const [p, v] of Object.entries(props)) {
      let host = null;
      for (let e = t.parentNode; e && e !== rich && !BLOCK.test(e.nodeName); e = e.parentNode) if (e.nodeName === 'SPAN' && e.style.getPropertyValue(p)) { host = e; break; }
      if (host) { isolate(t, host); if (v) host.style.setProperty(p, v); else host.style.removeProperty(p); }
      else if (v && t.parentNode.nodeName === 'SPAN' && t.parentNode.childNodes.length === 1) t.parentNode.style.setProperty(p, v); // 이미 이 글자만 감싼 span이면 거기에 더한다
      else if (v) { const s = document.createElement('span'); s.style.setProperty(p, v); t.before(s); s.append(t); }
    }
  }
  tidy(); unmark(m); snap(); keep();
}
function after() { const m = mark(); tidy(); unmark(m); snap(); keep(); }

function drawWrite() {
  const cats = [...new Set(posts.map((p) => p.category).filter(Boolean))], html = draft.mode === 'html';
  app.innerHTML = `<form class="write" id="form"><div class="col">
      <label class="title">제목<input name="title" value="${esc(draft.title)}" autocomplete="off"></label>
      <div class="modes" role="group" aria-label="쓰는 방식"><button type="button" data-mode="write" aria-pressed="${!html}">글</button><button type="button" data-mode="html" aria-pressed="${html}">HTML</button></div>
      <div class="tools" role="toolbar" aria-label="꾸미기" ${html ? 'hidden' : ''}>${toolbar()}</div>
      <div class="rich" id="rich" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문" data-empty="여기에 쓰세요. 사진은 끌어다 놓아도 돼요." ${html ? 'hidden' : ''}></div>
      <textarea id="code" aria-label="HTML 본문" spellcheck="false" placeholder="다른 곳에서 만든 HTML을 통째로 붙여 넣으세요." ${html ? '' : 'hidden'}></textarea>
      <section class="peek" ${html ? '' : 'hidden'}><h2>미리보기</h2><div id="peek"></div></section>
    </div><div class="opt">
      <label>카테고리<input name="category" list="cats" value="${esc(draft.category)}" autocomplete="off"></label><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <label>태그<input name="tags" value="${esc(draft.tags)}" placeholder="쉼표로 나눠요" autocomplete="off"></label>
      <label>날짜<input name="date" type="date" value="${esc(draft.date)}"></label>
      <button type="submit" class="pri">${draft.slug ? '고쳐서 올리기' : '올리기'}</button>
      <button type="button" data-new>${draft.slug ? '고치기 그만두기' : '비우고 새로 쓰기'}</button>
      <p class="saved" id="saved"></p></div></form>
      <input type="file" id="pick" accept="image/*" multiple hidden><div class="pop" id="pop" role="dialog" hidden></div>`;
  $('#rich').innerHTML = html ? '' : clean(draft.body);
  $('#code').value = html ? draft.body : '';
  document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false);
  popKind = ''; tint(); resetHist();
  if (html) renderPost($('#peek'), draft.body, 'html');
}
let st = 0;
function keep() {
  const f = $('#form'); if (!f) return;
  for (const k of ['title', 'category', 'tags', 'date']) draft[k] = f.elements[k].value;
  draft.body = draft.mode === 'html' ? $('#code').value : $('#rich').innerHTML;
  clearTimeout(st);
  st = setTimeout(() => {
    const ok = store.set(DRAFT, draft), s = $('#saved');
    if (s) s.textContent = ok ? '이 브라우저에 임시로 남겨 두었어요.' : '사진이 커서 임시로 남기지 못해요. 창을 닫기 전에 올려 주세요.';
  }, 500);
}
/* 큰 사진은 가로 1600까지 줄여서 넣는다 */
async function shrink(file, max = 1600) {
  const raw = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  if (/gif|svg/.test(file.type)) return raw;
  const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = raw; });
  if (im.width <= max && file.size < 700000) return raw;
  const k = Math.min(1, max / im.width), c = document.createElement('canvas');
  c.width = im.width * k; c.height = im.height * k;
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.86);
}
async function addImages(files) {
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    try {
      const u = await shrink(f), alt = f.name.replace(/\.[^.]+$/, '');
      if (draft.mode === 'html') {
        const t = $('#code'); t.setRangeText(`<img src="${u}" alt="${esc(alt)}">`, t.selectionStart, t.selectionEnd, 'end');
        renderPost($('#peek'), t.value, 'html');
      } else { use(); snap(); document.execCommand('insertHTML', false, `<figure><img src="${u}" alt="${esc(alt)}"></figure><p><br></p>`); }
    } catch { toast(`${f.name}은 열 수 없는 사진이에요.`, true); }
  }
  snap(); keep();
}
function tool(k, btn) {
  if (btn?.hasAttribute('aria-haspopup')) { if (k !== 'align') use(); openPop(k, btn); return; }
  closePop();
  if (k === 'undo' || k === 'redo') { travel(k === 'undo' ? -1 : 1); return; }
  if (k === 'image') { $('#pick').click(); return; }
  if (!use()) return;
  snap();
  const sel = esc(String(getSelection()));
  if (k === 'bold' || k === 'italic') cmd(k);
  else if (k === 'under') cmd('underline');
  else if (k === 'strike') cmd('strikeThrough');
  else if (k === 'bi') { // 굵은 기울임: 둘 다 켜져 있으면 둘 다 끄고, 아니면 빠진 쪽을 켠다
    const B = document.queryCommandState('bold'), I = document.queryCommandState('italic');
    if (B && I) { cmd('bold'); cmd('italic'); } else { if (!B) cmd('bold'); if (!I) cmd('italic'); }
  } else if (k === 'plain') { cmd('removeFormat'); paint({ color: null, 'background-color': null, 'font-size': null, 'letter-spacing': null }); return; }
  else if (k === 'ul') cmd('insertUnorderedList');
  else if (k === 'ol') cmd('insertOrderedList');
  else if (k === 'h2' || k === 'h3') cmd('formatBlock', document.queryCommandValue('formatBlock') === k ? 'p' : k);
  else if (k === 'quote') cmd('insertHTML', `<blockquote><p>${sel || '인용할 문장'}</p></blockquote><p><br></p>`);
  else if (k === 'fold') cmd('insertHTML', `<details open><summary>접은글 제목</summary><p>${sel || '접어 둘 내용'}</p></details><p><br></p>`);
  else if (k === 'hr') cmd('insertHTML', '<hr><p><br></p>');
  else if (k === 'link') {
    const u = (prompt('연결할 주소') || '').trim();
    if (/^(https?:|mailto:|#\/)/i.test(u)) { if (sel) cmd('createLink', u); else cmd('insertHTML', `<a href="${esc(u)}">${esc(u)}</a>`); } else if (u) toast('https://로 시작하는 주소를 적어 주세요.', true);
  } else if (k === 'video') {
    const u = prompt('유튜브 주소'), id = ytId(u);
    if (id) cmd('insertHTML', `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="유튜브 영상" allowfullscreen loading="lazy"></iframe><p><br></p>`); else if (u) toast('유튜브 주소가 아니에요.', true);
  }
  after();
}
/* 본문 안의 사진(data:)을 media 폴더의 파일로 꺼낸다 */
function extract(html, slug) {
  const files = [], n = Date.now().toString(36).slice(-5);
  const out = html.replace(/data:image\/(png|jpe?g|gif|webp|avif);base64,([A-Za-z0-9+/=]+)/g, (_, t, d) => {
    const path = `media/${slug}/${n}-${files.length + 1}.${t === 'jpeg' ? 'jpg' : t}`;
    files.push({ path, base64: d });
    return path;
  });
  return { out, files };
}
async function publish() {
  keep();
  if (!draft.title.trim()) { toast('제목을 적어 주세요.', true); $('[name=title]').focus(); return; }
  if (!clean(draft.body).replace(/<(?!img|iframe|video|audio|hr)[^>]+>|&nbsp;|\s/gi, '')) { toast('본문이 비어 있어요.', true); return; }
  if (!repo) { openConnect(); return; }
  if (busy) return;
  busy = true; document.body.classList.add('busy'); $('.opt .pri').textContent = '올리는 중';
  try {
    await sync();
    const old = posts.find((p) => p.slug === draft.slug);
    let slug = draft.slug;
    if (!slug) {
      const d = (draft.date || today()).replaceAll('-', '');
      let k = 1; while (posts.some((p) => p.slug === `${d}-${k}`)) k++;
      slug = `${d}-${k}`;
    }
    const { out, files } = extract(clean(draft.body), slug);
    const meta = {
      ...old, slug, title: draft.title.trim(), date: draft.date || today(), category: draft.category.trim(),
      tags: draft.tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean), mode: draft.mode,
    };
    const next = [meta, ...posts.filter((p) => p.slug !== slug)].sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));
    await repo.commit([...files, { path: `content/posts/${slug}.html`, text: out.trim() + '\n' }, { path: 'content/posts.json', text: json(next) }], `${old ? '고침' : '새 로그'}: ${meta.title}`);
    posts = next; clearTimeout(st); draft = blank(); store.del(DRAFT); tab = 'posts'; drawTop(); draw();
    toast(`‘${meta.title}’ 글을 올렸어요. 1~2분 뒤에 홈에 걸려요.`);
  } catch (e) { toast(e.message, true); const b = $('.opt .pri'); if (b) b.textContent = draft.slug ? '고쳐서 올리기' : '올리기'; } finally { busy = false; document.body.classList.remove('busy'); }
}

/* ── 글 목록 ── */
function drawPosts() {
  app.innerHTML = `<h1>글 목록</h1>${posts.length ? `<ul class="plist">${posts.map((p) => `<li><div><b>${esc(p.title)}</b><span>${dots(p.date)}${p.category ? ', ' + esc(p.category) : ''}</span></div><div class="row"><a href="./#/log/${encodeURIComponent(p.slug)}">보기</a><button type="button" data-edit="${esc(p.slug)}">고치기</button><button type="button" data-del="${esc(p.slug)}">지우기</button></div></li>`).join('')}</ul>` : '<p>아직 올린 글이 없어요. ‘쓰기’에서 첫 글을 올려 보세요.</p>'}`;
}
async function edit(slug) {
  const p = posts.find((x) => x.slug === slug);
  const dirty = draft.title || draft.body.replace(/<[^>]+>|\s/g, '');
  if (dirty && draft.slug !== slug && !confirm('쓰고 있던 글이 사라져요. 이 글을 고칠까요?')) return;
  try {
    const body = repo ? await repo.read(`content/posts/${slug}.html`) : await fetch(`content/posts/${encodeURIComponent(slug)}.html`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('글을 불러오지 못했어요.'); return r.text(); });
    draft = { slug, title: p.title, category: p.category || '', tags: (p.tags || []).join(', '), date: p.date, mode: p.mode === 'html' ? 'html' : 'write', body };
    store.set(DRAFT, draft); tab = 'write'; drawTop(); draw(); scrollTo(0, 0);
  } catch (e) { toast(e.message, true); }
}
async function del(slug) {
  const p = posts.find((x) => x.slug === slug);
  if (!repo) { openConnect(); return; }
  if (!confirm(`‘${p.title}’ 글을 홈에서 지울까요? 깃허브의 이전 기록에는 남아 있어요.`)) return;
  try { await sync(); } catch (e) { toast(e.message, true); return; }
  const next = posts.filter((x) => x.slug !== slug);
  if (await push([{ path: `content/posts/${slug}.html`, remove: true }, { path: 'content/posts.json', text: json(next) }], `지움: ${p.title}`, '지웠어요. 1~2분 뒤에 홈에서 내려가요.')) { posts = next; draw(); }
}

/* ── 설정 ── */
const SETS = {
  banners: { key: 'banners', h: '배너', add: '배너 더하기', row: () => ({ title: '', url: '', image: '' }), f: [['title', '홈 이름 (번호 옆에 나와요)'], ['url', '주소', 'https://'], ['image', '이미지 (없으면 글자만)', '', 'image/*']] },
  gallery: { key: 'gallery', h: '갤러리', add: '그림 더하기', row: () => ({ image: '', title: '', caption: '' }), f: [['image', '그림', '', 'image/*'], ['title', '그림 이름 (화면에는 안 나오고 화면 읽기에만 써요)'], ['caption', '설명 (적으면 크게 볼 때 그림 아래에 나와요. 비워 두면 안 나와요)', '', '', 3]] },
  music: { key: 'music', h: '노래', add: '노래 더하기', row: () => ({ title: '', artist: '', url: '' }), f: [['title', '제목'], ['artist', '가수'], ['url', '유튜브 주소나 음악 파일', 'https://', 'audio/*']] },
};
const field = (o, i, [k, t, ph, file, rows]) => rows ? `<label class="wide">${t}<textarea data-i="${i}" data-k="${k}" rows="${rows}" placeholder="${ph || ''}">${esc(o[k])}</textarea></label>` : typeof ph === 'object' ? `<label class="pick">${t}<select data-i="${i}" data-k="${k}">${Object.entries(ph).map(([v, n]) => `<option value="${v}" ${o[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : `<label>${t}<span class="in"><input data-i="${i}" data-k="${k}" value="${esc(o[k])}" placeholder="${ph || ''}" autocomplete="off">${file ? `<button type="button" data-up="${i}.${k}" data-accept="${file}">파일</button>` : ''}</span></label>`;
function drawSet() {
  const s = SETS[tab], list = site[s.key] ||= [];
  // 노래는 site.json에 mp3면 src, 유튜브면 youtube(영상 id)로 들어 있다. 여기서는 한 칸(url)으로 보여 준다
  if (tab === 'music') for (const m of list) m.url ??= m.src || (m.youtube ? `https://youtu.be/${m.youtube}` : '');
  app.innerHTML = `<h1>${s.h}</h1>${tab === 'music' ? '<p class="lead">노래 막대에서 위에서부터 차례로 나와요. 유튜브 곡은 화면 없이 소리만 나요.</p>' : ''}
    <ol class="set ${tab}">${list.map((o, i) => `<li>${s.f.map((f) => field(o, i, f)).join('')}<div class="row"><button type="button" data-move="${i}.-1" ${i ? '' : 'disabled'}>위로</button><button type="button" data-move="${i}.1" ${i < list.length - 1 ? '' : 'disabled'}>아래로</button><button type="button" data-drop="${i}">빼기</button></div></li>`).join('')}</ol>
    ${tab === 'banners' ? `<section class="mybn"><h2>내 배너</h2><label>배너 이미지 (200×40)<span class="in"><input data-my="image" value="${esc(site.myBanner?.image)}"><button type="button" data-up="my.image" data-accept="image/*">파일</button></span></label></section>` : ''}
    <div class="row end"><button type="button" data-add>${s.add}</button><button type="button" class="pri" data-save>저장하기</button></div>`;
}
function drawAbout() {
  const a = (site.about ||= {}), pair = (a.pair ||= []);
  while (pair.length < 2) pair.push({});
  const box = (attr, label, val, o = {}) => o.rows ? `<label>${label}<textarea ${attr} rows="${o.rows}">${esc(val)}</textarea></label>`
    : `<label>${label}<span class="in"><input ${attr} value="${esc(val)}"${o.type ? ` type="${o.type}"` : ''} placeholder="${o.ph || ''}" autocomplete="off">${o.up ? `<button type="button" data-up="${o.up}" data-accept="image/*">파일</button>` : ''}</span></label>`;
  const who = pair.slice(0, 2).map((p, i) => `<h2>${i ? '오른쪽' : '왼쪽'} 사람</h2><div class="set one">
    ${box(`data-pr="${i}.name"`, '이름', p.name)}${box(`data-pr="${i}.en"`, '그림 밑 영어 한 줄', p.en)}
    ${box(`data-pr="${i}.image"`, '그림', p.image, { up: `pair.${i}.image` })}${box(`data-pr="${i}.text"`, '한마디', p.text, { rows: 2 })}</div>`).join('');
  app.innerHTML = `<h1>소개</h1><p class="lead">소개 포스터에 들어가는 글과 그림이에요. 함께한 첫날을 넣으면 그날을 1일로 세어 매일 바뀌어요.</p><div class="set one">
    ${box('data-a="name"', '둘의 이름 (포스터 맨 아래)', a.name)}${box('data-a="since"', '함께한 첫날', a.since, { type: 'date' })}
    ${box('data-a="image"', '넓은 그림 (제목 아래)', a.image, { up: 'about.image' })}${box('data-a="mini"', '네모 그림 (오른쪽 위)', a.mini, { up: 'about.mini' })}
    ${box('data-a="story"', '가운데 영어 단락', a.story, { rows: 7 })}</div>
    ${who}
    <div class="row end"><button type="button" class="pri" data-save>저장하기</button></div>`;
}
const curList = () => site[SETS[tab].key];
async function saveSet() {
  if (!repo) { openConnect(); return; }
  // 노래: 한 칸(url)을 다시 src(파일) 또는 youtube(영상 id)로 나눠 적는다
  if (tab === 'music') site.music = site.music.filter((t) => String(t.url || '').trim()).map(({ url, src, youtube, ...t }) => { const id = ytId(url); return { ...t, title: String(t.title || '').trim() || '제목 없음', artist: String(t.artist || '').trim(), ...(id ? { youtube: id } : { src: url.trim() }) }; });
  if (tab === 'banners') site.banners = site.banners.filter((b) => b.title.trim() || b.image);
  if (tab === 'gallery') site.gallery = (site.gallery || []).filter((g) => g.image).map((g) => { const o = { ...g }, c = String(o.caption || '').trim(); if (c) o.caption = c; else delete o.caption; return o; });
  const mine = site, used = JSON.stringify(mine);
  const files = Object.entries(pending).filter(([p]) => used.includes(p)).map(([path, base64]) => ({ path, base64 }));
  // 다른 기기에서 고친 다른 항목을 덮지 않도록, 지금 화면의 항목만 바꿔 넣는다
  let latest;
  try { latest = JSON.parse(await repo.read('content/site.json')); } catch (e) { toast(e.message, true); return; }
  if (tab === 'letters') { const p = site.pinnedLetter || {}; site.pinnedLetter = { name: String(p.name || '').trim(), body: String(p.body || '').trim() }; }
  const keys = { about: ['about'], gallery: ['gallery'], banners: ['banners', 'myBanner'], letters: ['guestbook', 'pinnedLetter'], music: ['music'] }[tab];
  for (const k of keys) latest[k] = mine[k];
  if (await push([...files, { path: 'content/site.json', text: json(latest) }], `${TABS[tab]} 고침`, '저장했어요. 1~2분 뒤에 홈에 보여요.')) {
    for (const k of keys) site[k] = latest[k];
    files.forEach((f) => delete pending[f.path]); draw();
  }
}
function upload(spec, accept) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 40e6) { toast('40MB보다 큰 파일은 올릴 수 없어요.', true); return; }
    const isImg = f.type.startsWith('image/');
    const u = isImg ? await shrink(f, tab === 'gallery' ? 2000 : 1400) : await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
    const ext = u.startsWith('data:image/webp') ? 'webp' : (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `media/${isImg ? 'img' : 'music'}/${Date.now().toString(36)}.${ext}`;
    pending[path] = u.split(',')[1];
    const [a, k, k2] = spec.split('.');
    if (a === 'about') site.about[k] = path;
    else if (a === 'pair') site.about.pair[+k][k2] = path;
    else if (a === 'my') (site.myBanner ||= {})[k] = path;
    else {
      const o = curList()[+a]; o[k] = path; if (!isImg && !o.title) o.title = f.name.replace(/\.[^.]+$/, '');
      // 갤러리 그림은 크기를 적어 둔다(홈에서 그림이 오기 전에 줄 높이를 맞춘다)
      if (isImg && tab === 'gallery') { const im = new Image(); im.src = u; try { await im.decode(); o.w = im.naturalWidth; o.h = im.naturalHeight; } catch { delete o.w; delete o.h; } }
    }
    draw(); toast(`${f.name}을 골랐어요. ‘저장하기’를 눌러야 올라가요.`);
  };
  inp.click();
}

/* ── 편지: 우체통은 Supabase(supabase/letters.sql)에 있다. 주인 계정으로 들어오면 봉인한 편지까지 읽고 지운다.
   들어온 상태는 이 탭에만 기억하고, 탭을 닫으면 잊는다 ── */
const SEA = 'pa-sea';
const seaGet = () => { try { const v = JSON.parse(sessionStorage.getItem(SEA)); return v && v.token ? v : null; } catch { return null; } };
const seaDrop = () => { try { sessionStorage.removeItem(SEA); } catch { /* 사생활 보호 모드 */ } };
const seaSet = (v) => { try { sessionStorage.setItem(SEA, JSON.stringify(v)); } catch { /* 사생활 보호 모드 */ } };
const seaFrom = (j, email = '') => ({ token: j.access_token, refresh: j.refresh_token || '', email: j.user?.email || email, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60e3 });
// 지금 쓸 수 있는 로그인. 시간이 다 됐으면 refresh 토큰으로 새로 받고, 안 되면 나간다
async function seaToken(url, key) {
  const s = seaGet(); if (!s) return null;
  if (s.exp > Date.now()) return s;
  if (!s.refresh) { seaDrop(); return null; }
  let r;
  try { r = await fetch(url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) }); } catch { return null; }
  if (!r.ok) { seaDrop(); return null; }
  const n = seaFrom(await r.json(), s.email); seaSet(n); return n;
}
const seaCfg = () => { const g = site.guestbook || {}; return { url: (g.url || '').trim().replace(/\/+$/, ''), key: (g.key || '').trim() }; };
const seaDay = (s) => { const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}. ${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function seaCall(path, o = {}) {
  const { url, key } = seaCfg();
  if (!/^https:\/\//.test(url) || !key) throw new Error('먼저 프로젝트 주소와 공개 키를 넣고 저장해 주세요.');
  const was = !o.token && seaGet(), who = was ? await seaToken(url, key) : null;
  if (was && !who) throw new Error('들어온 지 오래돼서 나가졌어요. 다시 들어와 주세요.');
  let r;
  try { r = await fetch(url + path, { ...o, headers: { apikey: key, Authorization: `Bearer ${o.token || who?.token || key}`, 'Content-Type': 'application/json', ...(o.headers || {}) } }); } catch { throw new Error('Supabase에 닿지 못했어요. 주소와 인터넷 연결을 확인해 주세요.'); }
  if (r.status === 401 && who) { seaDrop(); throw new Error('들어온 지 오래돼서 나가졌어요. 다시 들어와 주세요.'); }
  if (!r.ok) throw new Error({ 400: '이메일이나 비밀번호가 맞지 않아요.', 401: '공개 키가 맞지 않아요.', 404: '편지를 담을 표가 없어요. supabase/letters.sql을 돌렸는지 확인해 주세요.' }[r.status] || `Supabase가 오류를 돌려줬어요 (${r.status}).`);
  return r.status === 204 || r.status === 201 ? null : r.json();
}
function drawLetters() {
  const g = (site.guestbook ||= { url: '', key: '' }), p = (site.pinnedLetter ||= { name: '', body: '' }), who = seaGet();
  app.innerHTML = `<h1>편지</h1><p class="lead">방문자가 보낸 편지는 Supabase에 쌓여요. 처음 한 번 Supabase 프로젝트를 만들고, supabase/letters.sql의 주인 이메일 두 곳을 바꿔 SQL Editor에서 돌린 뒤, 프로젝트 주소와 공개 키(anon 또는 publishable)를 넣고 저장해요. service_role이나 secret 키는 절대 넣지 마세요.</p>
    <div class="set one"><label>프로젝트 주소<input data-g="url" value="${esc(g.url)}" placeholder="https://xxxx.supabase.co" autocomplete="off" spellcheck="false"></label><label>공개 키<input data-g="key" value="${esc(g.key)}" placeholder="anon 또는 publishable 키" autocomplete="off" spellcheck="false"></label></div>
    <h2>먼저 와 있는 편지</h2><p class="lead">우체통 맨 앞에 다른 색 봉투로 늘 놓여 있어요. 둘 다 적어야 보여요.</p>
    <div class="set one"><label>보낸 사람<input data-pin="name" value="${esc(p.name)}" maxlength="20" autocomplete="off"></label><label>편지<textarea data-pin="body" rows="5">${esc(p.body)}</textarea></label></div>
    <div class="row end"><button type="button" class="pri" data-save>저장하기</button></div>
    <h2>받은 편지</h2>${who ? `<p class="lead">${esc(who.email)} 계정으로 들어와 있어요.</p><div class="row"><button type="button" data-sea="load">다시 불러오기</button><button type="button" data-sea="out">나가기</button></div><ol class="set mail" id="mail"><li class="none">불러오는 중이에요…</li></ol>`
      : `<p class="lead">봉인한 편지까지 모두 읽고 지우려면 Supabase에서 만든 주인 계정으로 들어와요. 이 탭을 닫으면 잊어요.</p><form class="set one" id="seain"><label>이메일<input type="email" name="email" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><div class="row end span"><button class="pri">들어가기</button></div></form>`}`;
  if (who) seaLoad();
}
async function seaIn(f) {
  const btn = $('button', f); btn.disabled = true;
  try {
    const j = await seaCall('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: f.email.value.trim(), password: f.password.value }) });
    seaSet(seaFrom(j, f.email.value.trim()));
    drawLetters();
  } catch (e) { toast(e.message, true); btn.disabled = false; }
}
async function seaLoad() {
  const ol = $('#mail'); if (!ol) return;
  try {
    const l = await seaCall('/rest/v1/letters?select=id,created_at,name,body,secret&order=id.desc&limit=300');
    ol.innerHTML = l.length ? l.map((b) => `<li><div class="ml-top"><b>${esc(b.name)}</b><span>${seaDay(b.created_at)}</span>${b.secret ? '<em>봉인</em>' : ''}</div><p class="ml-body">${esc(b.body)}</p><div class="row"><button type="button" data-sink="${b.id}" data-who="${esc(b.name)}">지우기</button></div></li>`).join('') : '<li class="none">아직 받은 편지가 없어요.</li>';
  } catch (e) { ol.innerHTML = `<li class="none">${esc(e.message)}</li>`; if (!seaGet()) drawLetters(); }
}
async function seaSink(id, name) {
  if (!confirm(`${name}의 편지를 지울까요? 지우면 되돌릴 수 없어요.`)) return;
  try { await seaCall(`/rest/v1/letters?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); toast('편지를 지웠어요.'); seaLoad(); } catch (e) { toast(e.message, true); if (!seaGet()) drawLetters(); }
}

function draw() { ({ write: drawWrite, posts: drawPosts, about: drawAbout, letters: drawLetters }[tab] || drawSet)(); }

/* ── 듣기 ── */
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#pop,.tools [aria-haspopup]')) closePop();
  const b = e.target.closest('button'); if (!b) return;
  if (b.closest('#pop')) { popClick(b); return; }
  const d = b.dataset;
  if (b.id === 'link') openConnect();
  else if (d.tab) { if (tab === 'write') keep(); tab = d.tab; drawTop(); draw(); } else if (d.mode && d.mode !== draft.mode) {
    keep();
    if (draft.mode === 'html' && draft.body.trim() && !confirm('글 모드로 바꾸면 꾸밈 일부가 달라질 수 있어요. 바꿀까요?')) return;
    draft.mode = d.mode; draw(); keep();
  } else if (d.tool) tool(d.tool, b);
  else if ('new' in d) { if (!(draft.title || draft.body) || confirm('지금 쓰던 내용을 비울까요?')) { clearTimeout(st); draft = blank(); store.del(DRAFT); draw(); } } else if (d.edit) edit(d.edit);
  else if (d.del) del(d.del);
  else if ('add' in d) { curList().push(SETS[tab].row()); draw(); $$('ol.set li:last-child input')[0]?.focus(); } else if (d.drop) { curList().splice(+d.drop, 1); draw(); } else if (d.move) {
    const [i, k] = d.move.split('.').map(Number), l = curList();
    [l[i], l[i + k]] = [l[i + k], l[i]]; draw(); $(`[data-move="${i + k}.${k}"]:not(:disabled)`)?.focus();
  } else if (d.sea === 'load') seaLoad();
  else if (d.sea === 'out') { seaDrop(); drawLetters(); }
  else if (d.sink) seaSink(d.sink, d.who);
  else if (d.up) upload(d.up, d.accept);
  else if ('save' in d) saveSet();
});
document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-tool],#pop button')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#pop')?.hidden) { closePop(true); return; }
  if (!e.target.closest?.('#rich') || !(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' || k === 'y') { e.preventDefault(); travel(k === 'y' || e.shiftKey ? 1 : -1); }
  else if (k === 'b' || k === 'i' || k === 'u') { clearTimeout(ht); snap(); setTimeout(after); }
});
document.addEventListener('beforeinput', (e) => { if (e.target.closest?.('#rich') && /^history(Undo|Redo)$/.test(e.inputType)) { e.preventDefault(); travel(e.inputType === 'historyUndo' ? -1 : 1); } });
addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
let pv = 0;
document.addEventListener('input', (e) => {
  const t = e.target, d = t.dataset;
  if (t.closest('#pop')) { popInput(t); return; }
  if (t.closest('#form')) { keep(); if (t.id === 'rich') { clearTimeout(ht); ht = setTimeout(snap, 600); } if (t.id === 'code') { clearTimeout(pv); pv = setTimeout(() => renderPost($('#peek'), t.value, 'html'), 250); } return; }
  if (t.closest('dialog')) return;
  if (d.a) site.about[d.a] = t.value;
  else if (d.pr) { const [i, k] = d.pr.split('.'); site.about.pair[+i][k] = t.value; }
  else if (d.my) (site.myBanner ||= {})[d.my] = t.value;
  else if (d.g) (site.guestbook ||= {})[d.g] = t.value.trim();
  else if (d.pin) (site.pinnedLetter ||= {})[d.pin] = t.value;
  else if (d.k) { const o = curList()[+d.i]; o[d.k] = t.value; if (tab === 'gallery' && d.k === 'image') { delete o.w; delete o.h; } } // 손으로 고친 그림은 크기를 홈에서 다시 잰다
});
document.addEventListener('submit', (e) => { if (e.target.id === 'form') { e.preventDefault(); publish(); } else if (e.target.id === 'seain') { e.preventDefault(); seaIn(e.target); } });
document.addEventListener('change', (e) => { if (e.target.id === 'pick') { const l = [...e.target.files]; e.target.value = ''; addImages(l); } });
document.addEventListener('paste', (e) => {
  if (!e.target.closest?.('#rich')) return;
  e.preventDefault();
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (files.length) { addImages(files); return; }
  const text = e.clipboardData.getData('text/plain').replace(/\r/g, '');
  clearTimeout(ht); snap();
  document.execCommand('insertHTML', false, text.includes('\n') ? text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : esc(text));
});
document.addEventListener('dragover', (e) => { if (e.target.closest?.('#rich,#code')) e.preventDefault(); });
document.addEventListener('drop', (e) => { if (e.target.closest?.('#rich,#code') && e.dataTransfer.files.length) { e.preventDefault(); addImages([...e.dataTransfer.files]); } });
addEventListener('beforeunload', (e) => { if (Object.keys(pending).length || busy) e.preventDefault(); });

/* ── 시작 ── */
try {
  const l = linkInfo();
  if (l?.token) repo = new Repo(l);
  try { await sync(); } catch (e) { if (!repo) throw e; repo = null; await sync(); toast(e.message, true); }
  $('#home').textContent = site.name; document.title = `관리 | ${site.name}`;
  drawTop(); draw();
} catch { app.innerHTML = '<h1>관리 화면을 열지 못했어요</h1><p>새로고침해 주세요. 파일을 직접 열었다면 미리보기로 열어야 해요.</p>'; }
