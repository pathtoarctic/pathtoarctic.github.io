// 첫 화면: 눈 마당과 김 서린 창틀을 한 번 그리고, 창밖엔 눈을 내리고, 우표와 노래 둘레엔 반짝이를 깜빡인다.
// 눈밭을 누르면 검은 허스키와 검은 시바가 그 자리로 달려온다(발자국은 남았다가 천천히 사라진다).
// 강아지를 누르면 그 녀석의 이름표(체력·호감도, 허스키는 가이딩도)가 뜨고 쓰다듬기·밥 주기·말 걸기를 할 수 있다(assets/js/pet.js).
// 메뉴는 우표 한 장: 누르면 우표 낱장이 펼쳐지고, 다시 누르거나 바깥을 누르거나 Esc면 접힌다. 낱장의 한 장을 누르면 그 방이 열린다.
// 오른쪽 아래 칸은 김 서린 유리: 마우스가 지나가면(휴대폰은 문지르면) 김이 닦여 낙서가 되고, 천천히 다시 서린다
// 노래 막대의 SNOW를 누르면 낮, NIGHT를 누르면 밤 색으로(그림은 같고 색만). 고른 것은 기억한다
import { paintScene, paintScript, paintFrame, makeFall, paintFall, makeSparks, paintSparks, makeDeco, paintDeco, yard, setNight, P } from './scene.js';
import { store } from './util.js';
import { makeDogs, fitDogs, callDogs, stepDogs, paintDogs, dogAt, setDogNight } from './dogs.js';
import { paintStamp } from './stamp.js';
import { mountRooms } from './rooms.js';
import { mountPet } from './pet.js';
import { mountMusic } from './music.js';

const scene = document.querySelector('.scene'), dogsC = document.querySelector('.dogs'), fall = document.querySelector('.fall');
const frameC = document.querySelector('.frame'), spark = document.querySelector('.spark');
const win = document.querySelector('.window');
const dg = dogsC.getContext('2d'), fg = fall.getContext('2d'), sg = spark.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const dogs = makeDogs();
const pet = mountPet(dogs);
mountMusic();

// 사진은 받아 가지 못하게: 그림(사진·캔버스·영상, 글 안 그림까지) 위에서 오른쪽 클릭과 끌기를 막는다. 글자는 그대로 고를 수 있다
const isPic = (e) => e.composedPath().some((n) => n instanceof Element && (/^(img|canvas|video|picture)$/i.test(n.tagName) || n.matches('.gal,.gv,.po-fr,.card')));
for (const ev of ['contextmenu', 'dragstart']) document.addEventListener(ev, (e) => { if (isPic(e)) e.preventDefault(); }, true);
let W = 0, H = 0, KEY = '', S = 1, flakes = [], sparks = [], deco = null;

// 창 칸 자리를 잰다(캔버스 픽셀)
function panes() {
  return [...win.querySelectorAll('.pane')].filter((p) => p.getClientRects().length).map((p) => { const r = p.getBoundingClientRect(); return [r.left * S, r.top * S, r.width * S, r.height * S]; });
}
const rect = (sel, n) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left * S, r.top * S, r.width * S, r.height * S, n]; };

// 창틀과 유리의 김(노래 글자 둘레는 덜 서리게, 낙서 칸은 더 서리게)
function paintGlass() {
  const d = rect('.doodle');
  paintFrame(frameC, S, panes(), parseFloat(getComputedStyle(win).rowGap) * S, [rect('.player')].filter(Boolean), d ? [d] : []);
  // 낙서 칸의 김을 한 장 떠 둔다(닦인 자리를 다시 서리게 할 때 쓴다)
  wipe.lines = []; wipe.last = {};
  if (!d) { wipe.box = null; return; }
  const [x, y, w, h] = d.map(Math.round), snap = document.createElement('canvas');
  snap.width = Math.max(1, w); snap.height = Math.max(1, h);
  snap.getContext('2d').drawImage(frameC, -x, -y);
  wipe.box = [x, y, w, h]; wipe.snap = snap;
}

/* ── 김 서린 유리에 손가락 낙서 ── */
const doodle = document.querySelector('.doodle'), frameG = frameC.getContext('2d');
const wipe = { box: null, snap: null, lines: [], last: {}, on: false };
const HOLD = 6, FADE = 14;   // 닦인 채 머무는 시간, 다시 서리는 데 걸리는 시간(초)
function addPoint(e) {
  if (!wipe.box) return;
  const x = e.clientX * S, y = e.clientY * S, now = performance.now() / 1000, L = wipe.last[e.pointerId];
  if (L && Math.hypot(x - L.x, y - L.y) < 2.5 * S) return;
  let line = L && L.line;
  if (!line || now - line.t0 > 1.5) { line = { t0: now, t: now, pts: L ? [[L.x, L.y]] : [] }; wipe.lines.push(line); }
  line.pts.push([x, y]); line.t = now;
  wipe.last[e.pointerId] = { x, y, line };
  if (!wipe.on) { wipe.on = true; requestAnimationFrame(drawWipe); }
}
function drawWipe() {
  const now = performance.now() / 1000, g = frameG, [bx, by, bw, bh] = wipe.box || [0, 0, 0, 0];
  wipe.lines = wipe.lines.filter((l) => now - l.t < HOLD + FADE);
  if (!wipe.box) { wipe.on = false; return; }
  g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  g.clearRect(bx, by, bw, bh); g.drawImage(wipe.snap, bx, by);
  g.lineCap = g.lineJoin = 'round';
  // 다시 서릴 때는 처음엔 천천히, 나중엔 빨리(김이 가장자리부터 번져 덮는 느낌)
  const al = (l) => { const k = Math.max(0, Math.min(1, (now - l.t - HOLD) / FADE)); return 1 - k * k; };
  const paths = wipe.lines.filter((l) => l.pts.length > 1).map((l) => { const p = new Path2D(); l.pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return [p, al(l)]; });
  // 닦인 자리 둘레엔 밀려난 김이 조금 더 하얗게 모인다
  const f = Math.max(0.62, Math.min(1, bw / S / 380)) * S;
  for (const [p, a] of paths) { g.strokeStyle = `rgba(${P.fog.join(',')},${(0.5 * P.fogA * a).toFixed(3)})`; g.lineWidth = 24 * f; g.stroke(p); }
  g.globalCompositeOperation = 'destination-out';
  for (const [p, a] of paths) {
    g.strokeStyle = `rgba(0,0,0,${(0.55 * a).toFixed(3)})`; g.lineWidth = 17 * f; g.stroke(p);
    g.strokeStyle = `rgba(0,0,0,${a.toFixed(3)})`; g.lineWidth = 12 * f; g.stroke(p);
  }
  g.globalCompositeOperation = 'source-over';
  g.restore();
  if (wipe.lines.length) requestAnimationFrame(drawWipe); else wipe.on = false;
}
doodle.addEventListener('pointermove', addPoint);
for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) doodle.addEventListener(ev, (e) => { delete wipe.last[e.pointerId]; });

// 반짝이는 글자 덩어리 둘레에(글씨가 다 들어온 뒤에 다시 잰다). 창살 위와 화면 끝에는 놓지 않는다
function placeSparks() {
  const boxes = [rect('.st-main', 4), rect('.player', 2)].filter(Boolean);
  // 그림이 어두운 자리(집 그림자)에는 흰 반짝이, 밝은 눈 위에는 파란 반짝이
  const px = scene.getContext('2d').getImageData(0, 0, W, H).data;
  const dark = (x, y) => { const i = ((y | 0) * W + (x | 0)) * 4; return px[i] + px[i + 1] + px[i + 2] < 560; };
  const glass = panes();
  const onGlass = (x, y, r) => glass.some(([gx, gy, gw, gh]) => x - r > gx && x + r < gx + gw && y - r > gy && y + r < gy + gh);
  sparks = makeSparks(W, H, S, boxes, dark, onGlass);
  deco = makeDeco(W, H, S, glass, [rect('.st-main'), rect('.player')].filter(Boolean), dark);
  if (still.matches) { paintSparks(sg, W, H, S, sparks, 0); paintDeco(sg, S, deco, 0); }
}

// 눈 마당 + 그 위에 깔린 별 글씨(글꼴이 와 있으면)
const SCRIPT = 'Great Vibes';
function paintGround() {
  paintScene(scene, S);
  if (document.fonts?.check(`40px "${SCRIPT}"`)) paintScript(scene, S, SCRIPT);
}
function size() {
  S = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(scene.clientWidth * S), h = Math.round(scene.clientHeight * S);
  const key = [w, h].join();
  if (key === KEY) return;
  KEY = key; W = w; H = h;
  for (const c of [scene, dogsC, fall, frameC, spark]) { c.width = W; c.height = H; }
  paintGround();
  fitDogs(dogs, yard(W, H));
  paintGlass();
  flakes = makeFall(W, H, S);
  placeSparks();
  if (still.matches) { paintFall(fg, W, H, S, flakes, 0, 0); paintDogs(dg, dogs, W, H, S, 0); }
}

let last = 0;
function frame(t) {
  t /= 1000; const dt = Math.min(0.05, last ? t - last : 0); last = t;
  stepDogs(dogs, dt);
  paintDogs(dg, dogs, W, H, S, t);
  paintFall(fg, W, H, S, flakes, t, dt);
  paintSparks(sg, W, H, S, sparks, t);
  paintDeco(sg, S, deco, t);
  if (!still.matches) requestAnimationFrame(frame);
}

// 우표 그림(종류마다 한 번만 그린다)과 소인의 오늘 날짜
const post = document.querySelector('.post'), mainSt = post.querySelector('.st-main'), sheet = post.querySelector('.sheet');
{
  const art = {};
  for (const st of post.querySelectorAll('.st[data-k]')) {
    const k = st.dataset.k;
    if (!art[k]) { const c = document.createElement('canvas'); c.width = 176; c.height = 208; paintStamp(c, k); art[k] = `url(${c.toDataURL('image/jpeg', 0.9)})`; }
    st.style.setProperty('--art', art[k]);
  }
  const d = new Date();
  post.querySelector('.pm-d').textContent = d.toLocaleString('en', { month: 'short' }).toUpperCase() + ' ' + d.getDate();
  post.querySelector('.pm-y').textContent = d.getFullYear();
}
// 우표 메뉴 여닫기
function openPost(on) {
  post.classList.toggle('open', on);
  mainSt.setAttribute('aria-expanded', on);
  sheet.inert = !on;
}
mainSt.addEventListener('click', () => openPost(!post.classList.contains('open')));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && post.classList.contains('open')) { openPost(false); mainSt.focus(); } });

// 허스키를 누르면 그의 소개 카드가 열린다(카드 글꼴은 열 때 처음 한 번만 불러온다).
// 소개에서 둘째 사람 그림을 누르면 베로니카 카드(id 'veronica')
const card = document.getElementById('santa');
const cards = [card, document.getElementById('veronica')].filter(Boolean);
function openCard(which = 'santa') {
  if (!openCard.fonts) {
    openCard.fonts = true;
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&family=Noto+Sans+KR:wght@400;500;600;700;900&family=Noto+Serif+KR:wght@600;700&display=swap';
    document.head.append(l);
  }
  const c = document.getElementById(which) || card;
  c.scrollTop = 0; c.showModal();
}
for (const c of cards) {
  c.querySelector('.card-x').addEventListener('click', () => c.close());
  c.addEventListener('click', (e) => { if (e.target === c) c.close(); });
}
// 강아지 위에선 손가락 모양
const room = document.getElementById('room');
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') document.body.style.cursor = !cards.some((c) => c.open) && !room.open && !e.target.closest?.('.pet') && dogAt(dogs, e.clientX * S, e.clientY * S) ? 'pointer' : ''; });

// 강아지를 누르면 이름표. 눈밭(글자·단추가 아닌 곳)을 누르면 두 마리가 그리로. 우표가 펼쳐져 있거나 이름표가 떠 있으면 먼저 닫기만 한다
// 아이폰은 글자·단추가 아닌 빈 곳을 누르면 click을 보내지 않아서, 손가락(마우스)을 뗀 순간에 받는다. 끌거나 오래 누른 건 누른 걸로 치지 않는다
const press = {};
addEventListener('pointerdown', (e) => { press.d = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
addEventListener('pointercancel', () => { press.d = null; });
addEventListener('pointerup', (e) => {
  const d = press.d; press.d = null;
  if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || e.timeStamp - d.t > 700) return;
  if (e.target.closest?.('a,button,input,textarea,select,label,.post,.player,dialog,.pet')) return;
  if (post.classList.contains('open')) { openPost(false); return; }
  const k = dogAt(dogs, e.clientX * S, e.clientY * S);
  if (k) { pet.show(k, S); return; }
  if (pet.open) { pet.close(); return; }
  callDogs(dogs, e.clientX * S, e.clientY * S, still.matches);
  if (still.matches) paintDogs(dg, dogs, W, H, S, 0);
});

// 우표 낱장의 다섯 장: 누르면 창 위에 종이 한 장이 덮인다(assets/js/rooms.js)
mountRooms({
  onOpen: () => { openPost(false); pet.close(); },
  onClose: (was) => { (was?.isConnected && !was.closest('[inert]') ? was : mainSt).focus({ preventScroll: true }); },
  openCard,
});

/* ── 밤: <html data-night>(글자·종이 색은 assets/css/night.css), 캔버스는 밤 색으로 다시 그린다 ── */
const nightBtn = document.querySelector('.tg-night'), dayBtn = document.querySelector('.tg-day');
function night(on, redraw = true) {
  document.documentElement.toggleAttribute('data-night', on);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#16213d' : '#e3e9f4');
  nightBtn?.setAttribute('aria-pressed', on); dayBtn?.setAttribute('aria-pressed', !on);
  setNight(on); setDogNight(on);
  if (redraw) { KEY = ''; size(); }
}
night(store.get('pa-night', false), false);
// SNOW는 낮으로, NIGHT는 밤으로(이미 그쪽이면 그대로)
const pick = (on) => { if (on === document.documentElement.hasAttribute('data-night')) return; store.set('pa-night', on); night(on); };
nightBtn?.addEventListener('click', () => pick(true));
dayBtn?.addEventListener('click', () => pick(false));

size();
document.fonts?.ready.then(() => { paintGlass(); placeSparks(); });
document.fonts?.load(`80px "${SCRIPT}"`).then(() => { paintGround(); placeSparks(); });
addEventListener('resize', () => { clearTimeout(size.t); size.t = setTimeout(size, 150); });
// 움직임 줄이기를 켠 사람에겐 멈춘 한 장면만
if (!still.matches) requestAnimationFrame(frame);
still.addEventListener?.('change', () => { last = 0; if (!still.matches) requestAnimationFrame(frame); else { paintFall(fg, W, H, S, flakes, 0, 0); paintSparks(sg, W, H, S, sparks, 0); paintDeco(sg, S, deco, 0); paintDogs(dg, dogs, W, H, S, 0); } });
