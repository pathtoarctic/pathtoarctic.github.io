// 우표 낱장의 다섯 장(log, about, gallery, banner, letters)을 누르면 창 위에 종이 한 장이 덮인다.
// 뒤의 눈 마당은 김 서린 유리 너머처럼 흐려지고, ×나 Esc, 종이 바깥을 누르면 다시 창으로 돌아간다.
// 글과 설정은 content/site.json, 글 목록은 content/posts.json(본문은 content/posts/<slug>.html). 金魚街와 같은 짜임이다.
import { $, $$, esc, dots, store, safeUrl, renderPost } from './util.js';
import { paintStamp } from './stamp.js';
import { dogFrame } from './dogs.js';
import { paintBanner } from './banner.js';

// 주소, 우표 글자, 화면 읽기 이름, 우표 그림
const ROOMS = [['log', '로그', 'cabin'], ['about', '소개', 'dogs'], ['gallery', '갤러리', 'house'], ['banner', '배너', 'paws'], ['letters', '편지', 'moon']];
const room = $('#room');
let site = null, posts = [], filter = { cat: '', q: '' }, cur = '', hooks = {}, lastFocus = null;

async function load() {
  if (site) return;
  const get = (u, d) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : d)).catch(() => d);
  const [s, p] = await Promise.all([get('content/site.json', {}), get('content/posts.json', [])]);
  site = s || {};
  posts = (Array.isArray(p) ? p : []).filter((x) => x && x.slug).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

// 우표 그림(종류마다 한 번)
const ART = {};
const art = (k) => { if (!ART[k]) { const c = document.createElement('canvas'); c.width = 176; c.height = 208; paintStamp(c, k); ART[k] = `url(${c.toDataURL('image/jpeg', 0.9)})`; } return ART[k]; };
const stamp = (k, word, cls = '') => `<span class="st ${cls}" style="--art:${art(k)}" aria-hidden="true"><span class="paper"><b>PATH TO ARCTIC</b><em>${esc(word)}</em></span></span>`;

// 엽서 한 장(뒷면): 위 가운데를 테이프로 유리에 붙였다. 왼쪽엔 제목(굵은 세리프, 끝에 마침표)과 내용,
// 가운데 세로 점선, 오른쪽 위엔 그 방의 우표, 그 아래 주소 줄마다 다섯 방 이름, 맨 아래 보내는 곳.
// 왼쪽 아래엔 작은 발자국 셋과 파란 띠 글자. 종이엔 눈송이 무늬가 같은 색으로 눌려 있다(blind emboss)
const PAW = '<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="13" rx="4.6" ry="3.9"/><ellipse cx="4.6" cy="8.2" rx="1.9" ry="2.3"/><ellipse cx="8" cy="5" rx="1.9" ry="2.4"/><ellipse cx="12" cy="5" rx="1.9" ry="2.4"/><ellipse cx="15.4" cy="8.2" rx="1.9" ry="2.3"/></svg>';
function paper(name, body, title) {
  const [, ko, k] = ROOMS.find((r) => r[0] === name), d = new Date();
  return `<div class="rm-paper"><i class="rm-tape" aria-hidden="true"></i><a class="rm-x" href="#/" aria-label="닫기">×</a><div class="rm-in"><div class="pc">
    <div class="pc-main">
      <h1 class="rm-h" id="rm-h" tabindex="-1">${title || `<span aria-hidden="true">${name}<i>.</i></span><span class="sr">${ko}</span>`}</h1>
      <div class="pc-body">${body}</div>
      <div class="pc-mark" aria-hidden="true"><span class="pc-paws">${PAW}${PAW}${PAW}</span><span class="pc-tag">path to arctic</span></div>
    </div>
    <aside class="pc-side">
      <div class="pc-st">${stamp(k, name, 'rm-st')}</div>
      <nav class="pc-addr" aria-label="메뉴">${ROOMS.map(([h, k2]) => `<a href="#/${h}"${h === name ? ' aria-current="page"' : ''}><span aria-hidden="true">${h}</span><span class="sr">${k2}</span></a>`).join('')}</nav>
      <p class="pc-from" aria-hidden="true"><b>pathtoarctic</b><span>( ninety degrees north )</span><span>${d.toLocaleString('en', { month: 'short' }).toUpperCase()} ${d.getDate()}, ${d.getFullYear()} · 90°N</span></p>
    </aside>
  </div></div></div>`;
}

/* ── log ── */
const LS = 'pa-ls', FSS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24], phone = matchMedia('(max-width: 899.98px)');
const lsNow = () => Math.max(-6, Math.min(30, +store.get(LS, 0) || 0));
const fsKey = () => (phone.matches ? 'pa-fs-m' : 'pa-fs'), fsBase = () => (phone.matches ? 14 : 17);
const fsNow = () => { const v = +store.get(fsKey(), fsBase()); return FSS.includes(v) ? v : fsBase(); };
// 읽는 사람이 고르는 자간과 글씨 크기(이 브라우저에 기억한다. 휴대폰과 PC는 따로)
const reader = () => { const v = lsNow(), f = fsNow(); return `<span class="rd"><span class="rd-g" role="group" aria-label="자간"><span aria-hidden="true">spacing</span><button type="button" data-ls="-2" aria-label="자간 좁히기">−</button><button type="button" data-ls="0" aria-label="자간 기본으로, 지금 ${v}">${v > 0 ? '+' + v : v}</button><button type="button" data-ls="2" aria-label="자간 넓히기">+</button></span><span class="rd-g" role="group" aria-label="글씨 크기"><span aria-hidden="true">size</span><button type="button" data-fs="-1" aria-label="글씨 작게">−</button><button type="button" data-fs="0" aria-label="글씨 크기 기본으로, 지금 ${f}">${f}</button><button type="button" data-fs="1" aria-label="글씨 크게">+</button></span></span>`; };
function spread() {
  const v = lsNow(), f = fsNow(), h = $('#rm-body');
  if (h) { h.style.setProperty('--ls', v ? v / 100 + 'em' : 'normal'); h.style.zoom = f === 17 ? '' : String(f / 17); }
  const b = $('[data-ls="0"]', room); if (b) { b.textContent = v > 0 ? '+' + v : v; b.setAttribute('aria-label', `자간 기본으로, 지금 ${v}`); }
  const s = $('[data-fs="0"]', room); if (s) { s.textContent = f; s.setAttribute('aria-label', `글씨 크기 기본으로, 지금 ${f}`); $('[data-fs="-1"]', room).disabled = f === FSS[0]; $('[data-fs="1"]', room).disabled = f === FSS.at(-1); }
}
phone.addEventListener?.('change', () => spread());

const V = {
  log() {
    const cats = [...new Set(posts.map((p) => p.category).filter(Boolean))];
    return paper('log', `<div class="lg-tools"><div class="lg-cats" role="group" aria-label="카테고리">${['', ...cats].map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${filter.cat === c}">${esc(c || 'all')}<sup>${c ? posts.filter((p) => p.category === c).length : posts.length}</sup></button>`).join('')}</div>
      <form class="lg-find" role="search"><input type="search" id="lg-q" placeholder="search" aria-label="로그 찾기" value="${esc(filter.q)}" autocomplete="off"></form></div>
      <ol class="lg-list" id="lg-list" aria-live="polite"></ol>`);
  },
  post(slug) {
    const i = posts.findIndex((p) => p.slug === slug), p = posts[i];
    if (!p) return paper('log', `<p class="rm-none">없는 글이에요. 지워졌거나 주소가 바뀌었어요.</p><a class="rm-more" href="#/log">← log</a>`);
    const near = (q, t) => (q ? `<a href="#/log/${encodeURIComponent(q.slug)}"><span aria-hidden="true">${t}</span><b>${esc(q.title)}</b></a>` : '<span></span>');
    return paper('log', `<article class="ps"><p class="ps-meta"><a class="ps-back" href="#/log" aria-label="로그 목록으로">← log</a><time datetime="${esc(p.date)}">${dots(p.date)}</time>${p.category ? `<button type="button" data-goto-cat="${esc(p.category)}">${esc(p.category)}</button>` : ''}${(p.tags || []).map((t) => `<button type="button" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}</p>
      <div class="ps-tools">${reader()}</div>
      <div class="ps-body" id="rm-body"><p class="rm-none">불러오는 중</p></div>
      <nav class="ps-near" aria-label="앞뒤 글">${near(posts[i + 1], '← prev')}${near(posts[i - 1], 'next →')}</nav></article>`, `<span class="ps-h">${esc(p.title)}</span>`);
  },
  // 소개: 포스터 한 장(사용자가 준 파란 포스터의 짜임만 빌렸다). 맨 위는 사용자가 좋다고 한 그대로:
  // 칸 너비에 꽉 맞춘 굵은 제목과 크게 겹친 필기체 첫 글자, 옆에 작은 영문 단락과 날짜(없으면 90°N).
  // 오른쪽 위엔 빗금·되감기 멈춤 넘기기·두 이름 아래 테두리 친 네모 그림(맞잡은 손, about.mini), 그 밑에 넓은 그림 한 장,
  // 두 이름과 가운데 굵은 두 줄, 그 아래 두 사람 그림과 가운데 단락, 그림 밑에 작은 글 줄, 맨 아래 둘의 이름. 제목은 둘의 캐치프레이즈(path to arctic)이고, 둘의 이름은 포스터 서명 자리에 둔다. 그림은 모두 홈 색(파랑·하양)으로 바꿔 둔 것(media/about)이고 종이에 찍힌 듯 겹친다
  about() {
    const a = site.about || {}, pair = a.pair || [], d = together(a.since);
    // 제목은 둘의 캐치프레이즈(site.json about.motto로 바꿀 수 있다)
    const head = String(a.motto || 'Path to Arctic').trim(), first = head[0] || '';
    // 맨 아래 서명 자리: 둘의 이름(about.name), 없으면 두 사람 이름을 &로 잇고, 하나라도 비면 두지 않는다
    const duo = a.name || (pair[0]?.name && pair[1]?.name ? `${pair[0].name} & ${pair[1].name}` : '');
    // 제목: 첫 글자는 필기체로 크게 겹치고, 나머지는 굵은 글자 두 줄
    const rest = head.slice(1), cut = rest.length > 7 && rest.indexOf(' ', 2) > 0 ? rest.lastIndexOf(' ', Math.ceil(rest.length / 2) + 2) : -1;
    const big = cut > 0 ? `${esc(rest.slice(0, cut))}<br>${esc(rest.slice(cut + 1))}` : esc(rest);
    const names = pair.map((p) => p.name).filter(Boolean).join(' | ') || 'two at 90°N';
    // 제목 옆 작은 영문 단락. site.json about.note로 바꿀 수 있다
    const note = a.note || 'Two at the top of the world, where the snow keeps every footprint and the night goes on for half a year. Nothing reaches this yard but letters, the wind, and the sound of snow settling on snow.';
    const when = d && d.n >= 1 ? `<p class="po-when" aria-hidden="true"><span>#${esc(String(a.since).slice(0, 4))}</span><b>${esc(String(a.since).slice(5).replace('-', '.'))}</b><span>together since</span></p>`
      : '<p class="po-when" aria-hidden="true"><span>#north pole</span><b>90°N</b><span>000°E · the white yard</span></p>';
    // 가운데 단락. site.json about.story로 바꿀 수 있다
    const story = a.story || 'Far past the last town the snow does not melt and the days do not hurry. The yard is white from the window to the birches, the house keeps one lamp on, and every letter that finds its way here is read twice.';
    const play = '<svg class="po-pl" viewBox="0 0 50 10"><path d="M0 1h1.6v8H0zM8 1v8L2 5zM14 1v8L8 5zM21 1h2.2v8H21zM26 1h2.2v8H26zM34 1v8l6-4zM40 1v8l6-4zM46.4 1H48v8h-1.6z"/></svg>';
    const pic = (src, cls) => src ? `<img class="${cls}" src="${esc(src)}" alt="" draggable="false" decoding="async">` : `<i class="${cls} po-blank"></i>`;
    const nm = (i) => { const p = pair[i] || {}; return p.name ? `<h2 class="po-nm">${esc(p.name)}</h2>` : '<h2 class="po-nm po-none" aria-hidden="true">—</h2>'; };
    // 두 사람: 테두리 친 그림과 그 밑 작은 글 줄. 그림을 누르면 그 사람의 카드(첫 사람 #santa, 둘째 #veronica)
    const who = (i, side) => {
      const p = pair[i] || {}, im = pic(p.image, 'po-im'), cid = i ? 'veronica' : 'santa';
      const fr = $('#' + cid) ? `<button type="button" class="po-fr" data-card="${cid}" aria-haspopup="dialog" aria-label="${esc(p.name || (i ? '두 번째 사람' : '첫 번째 사람'))} 카드 열기">${im}</button>` : `<span class="po-fr">${im}</span>`;
      return `<div class="po-who po-${side}">${fr}${p.en ? `<p class="po-en" lang="en">${esc(p.en)}</p>` : ''}${p.text ? `<p class="po-t">${esc(p.text).split(/(?<=[.?!])[ \t]+/).map((s) => `<span class="po-s">${s}</span>`).join(' ')}</p>` : ''}</div>`;
    };
    const mid = d && d.n >= 1 ? `<p class="po-dd" role="img" aria-label="${esc(d.label)}"><b aria-hidden="true">D+${d.n}<br>together</b><span aria-hidden="true">since ${dots(a.since)}</span></p>`
      : '<p class="po-dd" aria-hidden="true"><b>the two<br>of us</b><span>two at ninety degrees north</span></p>';
    return `<div class="rm-paper po-paper"><a class="rm-x" href="#/" aria-label="닫기">×</a><div class="rm-in"><article class="po">
      <div class="po-head">
        <h1 class="po-h" id="rm-h" tabindex="-1"><span class="sr">소개, ${esc(head)}</span><span class="po-script" aria-hidden="true">${esc(first)}</span><span class="po-big" aria-hidden="true">${big}</span></h1>
        <div class="po-side"><p class="po-note" lang="en" aria-hidden="true">${esc(note)}</p>${when}</div>
        <div class="po-w1" aria-hidden="true"><i class="po-sl"></i><span class="po-play">${play}<em>${esc(names)}</em></span><span class="po-fr">${pic(a.mini || a.image, 'po-im po-sq')}</span></div>
      </div>
      <span class="po-fr po-hero" aria-hidden="true">${pic(a.image, 'po-im po-wide')}</span>
      <div class="po-row">${nm(0)}<div class="po-mid">${mid}</div>${nm(1)}</div>
      <div class="po-cols">${who(0, 'l')}<p class="po-story" lang="en">${esc(story)}</p>${who(1, 'r')}</div>
      ${duo ? `<p class="po-by">${esc(duo)}</p>` : ''}
    </article></div></div>`;
  },
  gallery() {
    const g = gallery();
    return paper('gallery', g.length ? `<ul class="gal">${g.map((x, i) => `<li${x.w && x.h ? ` style="--r:${(x.w / x.h).toFixed(4)}"` : ''}><button type="button" data-gal="${i}" aria-label="${esc(x.title || (x.caption || '').split('\n')[0].slice(0, 40) || `${i + 1}번 그림`)} 크게 보기"><img src="${esc(x.image)}" alt="" draggable="false" loading="lazy" decoding="async"${x.w && x.h ? ` width="${+x.w}" height="${+x.h}"` : ''}></button></li>`).join('')}</ul>
      <dialog class="gv" aria-label="그림 크게 보기"><figure class="gv-f"><img alt="" draggable="false"><figcaption class="gv-t" hidden></figcaption></figure><button type="button" class="gv-x" aria-label="닫기" autofocus>×</button>${g.length > 1 ? '<button type="button" class="gv-p" aria-label="이전 그림">←</button><button type="button" class="gv-n" aria-label="다음 그림">→</button>' : ''}<p class="gv-c" aria-live="polite"></p></dialog>`
      : '<p class="rm-none">아직 걸어 둔 그림이 없어요.</p>');
  },
  banner() {
    const me = site.myBanner || {}, list = (Array.isArray(site.banners) ? site.banners : []).filter((b) => b && b.url);
    const mine = me.image ? `<img class="bn-art" src="${esc(me.image)}" alt="pathtoarctic 배너" width="200" height="40">` : '<canvas class="bn-art" width="1200" height="240" role="img" aria-label="pathtoarctic 배너"></canvas>';
    return paper('banner', `<section class="bn" aria-labelledby="bn-me"><h2 class="rm-k" id="bn-me"><span aria-hidden="true">mine</span><span class="sr">내 배너</span><small>200 × 40</small></h2><div class="bn-me">${mine}</div></section>
      <section class="bn" aria-labelledby="bn-fr"><h2 class="rm-k" id="bn-fr"><span aria-hidden="true">neighbours</span><span class="sr">걸어 둔 배너</span><small>${list.length}</small></h2>
      ${list.length ? `<ol class="bn-list">${list.map((b, i) => `<li><p class="bn-cap"><span class="bn-no" aria-hidden="true">(${i + 1})</span>${b.title ? `<span>${esc(b.title)}</span>` : ''}</p><a href="${esc(safeUrl(b.url))}" target="_blank" rel="noopener noreferrer"${b.title && b.image ? '' : ` aria-label="${esc(b.title || b.url)}"`}>${b.image ? `<img src="${esc(b.image)}" alt="${esc(b.title || '')}" width="200" height="40">` : `<span class="bn-txt">${esc(b.title || b.url)}</span>`}</a></li>`).join('')}</ol>`
        : `<ol class="bn-list empty" aria-hidden="true">${[1, 2, 3].map((i) => `<li><p class="bn-cap"><span class="bn-no">(${i})</span></p><span class="bn-slot">vacant</span></li>`).join('')}</ol><p class="rm-none">아직 걸어 둔 배너가 없어요.</p>`}</section>`);
  },
  letters() {
    const on = !!mailbox();
    return paper('letters', `<form class="lt-form" id="lt-form" novalidate>
        <label class="lt-f"><span aria-hidden="true">from</span><span class="sr">이름</span><input type="text" name="name" maxlength="20" autocomplete="off" required></label>
        <label class="lt-f"><span aria-hidden="true">letter</span><span class="sr">편지</span><textarea name="body" maxlength="600" rows="6" required></textarea></label>
        <div class="lt-row"><label class="lt-seal"><input type="checkbox" name="secret"><span aria-hidden="true">seal</span><span class="sr">봉인하기</span><small>주인만 열어 볼 수 있어요</small></label><span class="lt-left" aria-hidden="true">0 / 600</span><button type="submit" class="lt-go">post</button></div>
        <p class="lt-msg" role="status" aria-live="polite"></p></form>
      <section aria-labelledby="lt-k"><h2 class="rm-k" id="lt-k"><span aria-hidden="true">mailbox</span><span class="sr">받은 편지</span><small class="lt-n">0</small></h2>
        <ul class="lt-box" id="lt-box"></ul>${on ? '' : '<p class="rm-none lt-off">아직 우체통이 이어지지 않았어요. 보낸 편지는 이 화면에만 잠깐 보이고 남지 않아요.</p>'}</section>
      <dialog class="lt-read" aria-labelledby="lt-rn"><div class="lt-sheet"><button type="button" class="rm-x lt-x" aria-label="닫기">×</button><p class="lt-rf" aria-hidden="true">from</p><h2 class="lt-rn" id="lt-rn"></h2><p class="lt-rd"></p><div class="lt-rb"></div></div></dialog>`);
  },
};

/* ── 같이 지낸 날 ── */
function together(since) {
  const [y, m, d] = String(since || '').split('-').map(Number); if (!y || !m || !d) return null;
  const now = new Date(), n = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / 864e5) + 1;
  return n >= 1 ? { n, label: `함께한 지 ${n}일째, ${y}년 ${m}월 ${d}일부터` } : { n: 'D-' + (1 - n), label: `${y}년 ${m}월 ${d}일까지 ${1 - n}일 남음` };
}
const gallery = () => (Array.isArray(site.gallery) ? site.gallery : []).filter((x) => x && x.image);

function drawList() {
  const el = $('#lg-list'); if (!el) return;
  const q = filter.q.trim().toLowerCase();
  const list = posts.filter((p) => (!filter.cat || p.category === filter.cat) && (!q || [p.title, p.category, ...(p.tags || [])].join(' ').toLowerCase().includes(q)));
  $$('.lg-cats button', room).forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === filter.cat));
  el.innerHTML = list.length ? list.map((p) => `<li><a href="#/log/${encodeURIComponent(p.slug)}"><time datetime="${esc(p.date)}">${dots(p.date)}</time><b>${esc(p.title)}</b><span>${esc(p.category || '')}</span></a></li>`).join('')
    : `<li class="rm-none">${posts.length ? `‘${esc(filter.q || filter.cat)}’에 맞는 글이 없어요.` : '아직 올린 글이 없어요.'}</li>`;
}

/* ── 소개 포스터: 제목은 칸 너비에 꽉 맞춘다 ── */
function fitPoster() {
  const h = $('.po-h', room), b = $('.po-big', room);
  if (!h || !b) return;
  const run = () => {
    b.style.fontSize = '100px';
    const w = b.offsetWidth / 100, hd = h.parentElement, w1 = $('.po-w1', room);
    b.style.fontSize = '';
    const g = parseFloat(getComputedStyle(hd).columnGap) || 0;
    const avail = matchMedia('(max-width: 640px)').matches ? hd.clientWidth : hd.clientWidth - (w1?.offsetWidth || 0) - g * 2 - 200;
    if (w > 0 && avail > 0) h.style.setProperty('--fs', Math.max(40, Math.min(200, avail / (w + 0.62) * 0.97)).toFixed(1) + 'px');
    // 두 이름: 한 줄로, 긴 이름이 제 칸에 들어가게 둘 다 같은 크기로 줄인다(VERONICA가 둘로 끊기지 않게)
    const nms = [...room.querySelectorAll('.po-nm:not(.po-none)')];
    nms.forEach((n) => { n.style.fontSize = ''; });
    let k = 1;
    for (const n of nms) {
      const cs = getComputedStyle(n), rg = document.createRange(); rg.selectNodeContents(n);
      const tw = rg.getBoundingClientRect().width, cw = n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (tw > 0 && cw > 0) k = Math.min(k, cw / (tw * 1.06));
    }
    if (k < 1) nms.forEach((n) => { n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * k).toFixed(1) + 'px'; });
  };
  run();
  document.fonts?.load('100px Anton').then(run, () => {});
}

/* ── 갤러리: 줄마다 같은 높이, 파랗게 바랜 채로 있다가 누르면 제 색으로 크게 ── */
function mountGallery(list) {
  const dlg = $('.gv', room); if (!dlg || !list.length) return;
  const img = $('.gv img', dlg), cnt = $('.gv-c', dlg), cap = $('.gv-t', dlg);
  let at = 0, from = null, sx = null, swiped = false;
  $$('.gal img', room).forEach((im) => {
    const li = im.closest('li'); if (li.style.getPropertyValue('--r')) return;
    const fix = () => { if (im.naturalWidth) li.style.setProperty('--r', (im.naturalWidth / im.naturalHeight).toFixed(4)); };
    if (im.complete) fix(); else im.addEventListener('load', fix, { once: true });
  });
  const fit = () => dlg.style.setProperty('--cap', cap.hidden ? '0px' : cap.offsetHeight + 16 + 'px');
  function show(i) {
    at = (i + list.length) % list.length; const g = list[at];
    img.src = g.image; img.alt = g.title || ''; cnt.textContent = `${at + 1} / ${list.length}`;
    const c = String(g.caption || '').trim(); cap.textContent = c; cap.hidden = !c; fit();
  }
  $('.rm-paper', room).addEventListener('click', (e) => {
    const t = e.target.closest('[data-gal]');
    if (t) { from = t; dlg.showModal(); show(+t.dataset.gal); return; }
    if (!dlg.open || !dlg.contains(e.target)) return;
    if (swiped) { swiped = false; return; }
    if (e.target.closest('.gv-p')) show(at - 1);
    else if (e.target.closest('.gv-n')) show(at + 1);
    else if (e.target.closest('.gv-x') || e.target === dlg) dlg.close();
  });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); } });
  dlg.addEventListener('pointerdown', (e) => { sx = e.isPrimary && !e.target.closest('button') ? [e.clientX, e.clientY] : null; });
  dlg.addEventListener('pointerup', (e) => {
    if (!sx) return; const dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null;
    if (list.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; show(at + (dx < 0 ? 1 : -1)); setTimeout(() => { swiped = false; }, 400); }
  });
  dlg.addEventListener('close', () => { img.removeAttribute('src'); if (from?.isConnected) from.focus(); });
}

/* ── 편지: 이름과 글을 써서 부치면 우체통(Supabase)에 쌓인다. 이어지지 않았으면 보내는 모습만 ── */
function mailbox() {
  const gb = site?.guestbook || {}, url = String(gb.url || '').replace(/\/+$/, ''), key = gb.key;
  if (!/^https:\/\/[^/]+$/.test(url) || !key) return null;
  const h = { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const go = async (p, o = {}) => { const r = await fetch(url + p, { ...o, headers: { ...h, ...(o.headers || {}) } }); if (!r.ok) throw new Error(r.status); return r.status === 204 || r.status === 201 ? null : r.json(); };
  return { list: () => go('/rest/v1/rpc/mailbox', { method: 'POST', body: '{}' }), put: (b) => go('/rest/v1/letters', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) }) };
}
const KINDS = ['flake', 'cabin', 'dogs', 'house', 'paws', 'moon'];
const day = (t) => { const d = new Date(t); return isNaN(d) ? '' : `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}`; };
const pm = (t) => { const d = new Date(t); return isNaN(d) ? ['', ''] : [d.toLocaleString('en', { month: 'short' }).toUpperCase() + ' ' + d.getDate(), String(d.getFullYear())]; };
function envelope(l, i, fresh) {
  const [md, y] = l.pinned ? ['90°N', ''] : pm(l.created_at);
  return `<li${fresh ? ' class="fresh"' : ''}><button type="button" class="env${l.secret ? ' sealed' : ''}${l.pinned ? ' pinned' : ''}" data-l="${i}" aria-label="${esc(l.name)}의 편지${l.secret ? ', 봉인됨' : ''} 열기">
    ${stamp(KINDS[(l.id ?? i) % KINDS.length], '', 'env-st')}
    <svg class="env-pm" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.4"/><text x="60" y="58" text-anchor="middle" font-size="15">${esc(md)}</text><text x="60" y="76" text-anchor="middle" font-size="12">${esc(y)}</text></svg>
    <span class="env-to" aria-hidden="true">from</span><b class="env-n">${esc(l.name)}</b>${l.secret ? '<i class="env-seal" aria-hidden="true"></i>' : ''}</button></li>`;
}
function mountLetters() {
  const form = $('#lt-form', room), box = $('#lt-box', room), n = $('.lt-n', room), msg = $('.lt-msg', room), left = $('.lt-left', room), dlg = $('.lt-read', room);
  const api = mailbox(); let list = [], busy = false;
  // 기본으로 도착해 있는 편지(site.json pinnedLetter): 늘 맨 앞, 다른 색 봉투
  const pl = site.pinnedLetter, pin = pl?.name && pl?.body ? { ...pl, pinned: true } : null;
  const all = () => (pin ? [pin, ...list] : list);
  const draw = (fresh) => { const a = all(); box.innerHTML = a.length ? a.map((l, i) => envelope(l, i, fresh && i === (pin ? 1 : 0))).join('') : ''; n.textContent = a.length; };
  draw();
  if (api) api.list().then((r) => { list = Array.isArray(r) ? r : []; draw(); }).catch(() => { msg.textContent = '우체통을 열지 못했어요. 잠시 뒤에 다시 와 주세요.'; });
  form.body.addEventListener('input', () => { left.textContent = `${form.body.value.length} / 600`; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return;
    const name = form.name.value.trim(), body = form.body.value.trim(), secret = form.secret.checked;
    if (!name) { msg.textContent = '이름을 적어 주세요.'; form.name.focus(); return; }
    if (!body) { msg.textContent = '편지를 적어 주세요.'; form.body.focus(); return; }
    busy = true; msg.textContent = '';
    try { if (api) await api.put({ name, body, secret }); }
    catch { busy = false; msg.textContent = '보내지 못했어요. 잠시 뒤에 다시 해 주세요.'; return; }
    form.classList.add('sent');
    setTimeout(() => {
      list.unshift({ id: Date.now(), created_at: new Date().toISOString(), name, body: secret ? null : body, secret, mine: body });
      draw(true); form.reset(); left.textContent = '0 / 600'; form.classList.remove('sent'); busy = false;
      msg.textContent = api ? '부쳤어요.' : '부쳤어요. 우체통이 이어지면 남아요.';
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    const l = all()[+b.dataset.l]; if (!l) return;
    $('.lt-rn', dlg).textContent = l.name; $('.lt-rd', dlg).textContent = l.created_at ? day(l.created_at) : '';
    const rb = $('.lt-rb', dlg), text = l.secret ? null : l.body;
    rb.classList.toggle('sealed', !text); rb.textContent = text || '봉인된 편지예요. 주인만 열어 볼 수 있어요.';
    dlg.showModal(); dlg.from = b;
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.lt-x')) dlg.close(); });
  dlg.addEventListener('close', () => { if (dlg.from?.isConnected) dlg.from.focus(); });
}

/* ── 여닫기 ── */
function parse() {
  const [, name = '', slug] = (location.hash.match(/^#\/([^/]*)(?:\/(.+))?/) || []);
  if (name === 'log' && slug) return { name: 'post', slug: decodeURIComponent(slug) };
  return { name: ROOMS.some((r) => r[0] === name) ? name : '' };
}
async function go() {
  const r = parse();
  if (!r.name) { if (room.open) room.close(); cur = ''; return; }
  await load();
  if (!room.open) lastFocus = document.activeElement;
  room.innerHTML = r.name === 'post' ? V.post(r.slug) : V[r.name]();
  if (!room.open) { room.showModal(); hooks.onOpen?.(); }
  $('.rm-in', room).scrollTop = 0;
  const key = r.name + (r.slug || '');
  if (key !== cur) $('#rm-h', room)?.focus({ preventScroll: true });
  cur = key;
  if (r.name === 'log') drawList();
  if (r.name === 'post') {
    const p = posts.find((x) => x.slug === r.slug), host = $('#rm-body', room);
    if (p && host) {
      spread();
      fetch(`content/posts/${encodeURIComponent(p.slug)}.html`, { cache: 'no-cache' }).then((x) => (x.ok ? x.text() : Promise.reject()))
        .then((html) => { if ($('#rm-body', room) === host) { host.innerHTML = ''; renderPost(host, html, p.mode); } })
        .catch(() => { host.innerHTML = '<p class="rm-none">글을 불러오지 못했어요.</p>'; });
    }
  }
  if (r.name === 'about') fitPoster();
  if (r.name === 'gallery') mountGallery(gallery());
  if (r.name === 'banner') { const c = $('canvas.bn-art', room); if (c) document.fonts?.load('560 54px Fraunces').finally(() => paintBanner(c, { since: site.about?.since })); }
  if (r.name === 'letters') mountLetters();
}

// o.onOpen: 종이가 덮일 때, o.onClose(앞서 잡혀 있던 것): 걷힐 때, o.openCard: 허스키 카드 열기
export function mountRooms(o = {}) {
  hooks = o;
  // 그림은 받아 가지 못하게(길게 누르기, 끌기)
  const pic = (e) => e.target.closest?.('.gal,.gv,.po');
  room.addEventListener('contextmenu', (e) => { if (pic(e)) e.preventDefault(); });
  room.addEventListener('dragstart', (e) => { if (pic(e)) e.preventDefault(); });
  // Esc나 종이 바깥을 누르면 창으로
  room.addEventListener('cancel', (e) => { e.preventDefault(); location.hash = '#/'; });
  room.addEventListener('click', (e) => { if (e.target === room) location.hash = '#/'; });
  room.addEventListener('close', () => { if (location.hash.length > 2) history.replaceState(null, '', location.pathname + location.search); cur = ''; hooks.onClose?.(lastFocus); });
  room.addEventListener('click', (e) => {
    const c = e.target.closest('[data-cat]'); if (c) { filter.cat = c.dataset.cat; drawList(); return; }
    const gc = e.target.closest('[data-goto-cat]'); if (gc) { filter = { cat: gc.dataset.gotoCat, q: '' }; location.hash = '#/log'; return; }
    const tg = e.target.closest('[data-tag]'); if (tg) { filter = { cat: '', q: tg.dataset.tag }; location.hash = '#/log'; return; }
    const ls = e.target.closest('[data-ls]'); if (ls) { const d = +ls.dataset.ls; store.set(LS, d ? lsNow() + d : 0); spread(); return; }
    const fs = e.target.closest('[data-fs]'); if (fs) { const d = +fs.dataset.fs, i = FSS.indexOf(fsNow()); store.set(fsKey(), d ? FSS[Math.max(0, Math.min(FSS.length - 1, i + d))] : fsBase()); spread(); return; }
    const cd = e.target.closest('[data-card]'); if (cd) hooks.openCard?.(cd.dataset.card || 'santa');
  });
  room.addEventListener('input', (e) => { if (e.target.id === 'lg-q') { filter.q = e.target.value; drawList(); } });
  room.addEventListener('submit', (e) => { if (e.target.classList.contains('lg-find')) e.preventDefault(); });
  addEventListener('hashchange', go);
  // 창 크기가 바뀌면 소개 제목을 다시 맞춘다
  addEventListener('resize', () => { if (cur === 'about') fitPoster(); });
  go();
}
