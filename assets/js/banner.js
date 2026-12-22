// 내 배너(200×40, 캔버스는 여섯 배): 사용자가 준 리본 초대장 그대로, 색만 사이트의 파랑·흰색.
// 리본: 레퍼런스에서 리본끼리 엮인 자리를 덩어리째 떠서 이은 그림(media/banner/ribbons.png, 바탕은 투명).
// 마당의 두 마리(허스키, 시바)가 리본 위로도 굽이굽이 걸어 지나가며 흰 발자국을 찍고(발자국은 리본 뒤 바탕에), 발자국은 천천히 사라진다.
// LOOP초가 지나면 처음과 똑같아진다 → 같은 그림을 GIF로도 떴다(media/banner/banner.gif 200×40, banner@2x.gif 400×80).
// 글씨: 레퍼런스의 짜임(밑줄 친 작은 윗줄, 두 줄 제목, 작은 두 줄 날짜), Fraunces. 맨 위에.
import { dogFrame } from './dogs.js';
import { paw } from './scene.js';

const ART = 'media/banner/ribbons.png?v=9', BLUE = '#3f63ad', PAPER = '#f5f6f9';
export const LOOP = 10;           // 한 바퀴(초)
const LIFE = 6.5;                 // 발자국이 사라지기까지(초)
const X0 = -270, L = 1740;        // 걷는 길: 왼쪽 밖에서 오른쪽 밖까지
const KD = 1.6;                   // 강아지 그림 단위 하나가 몇 px(허스키 몸길이 약 190px)
// 걷는 길: 왼쪽 리본 위를 지나 글씨 밑 바닥으로 내려와 걷고, 꼬리 리본을 타고 넘어 매듭 왼쪽으로 올라갔다가 매듭 위를 지나 나간다.
// 글씨만은 피한다(글씨 밑 바닥에선 몸이 아래 가장자리에 걸친다). 마지막 점이 처음 점과 이어진다(한 바퀴)
const PATH = [[-270, 120], [80, 150], [270, 242], [400, 258], [530, 252], [650, 150], [770, 90], [910, 96], [1060, 140], [1470, 120]];
function pathY(x) {
  const P = PATH, n = P.length - 1; x = X0 + frac((x - X0) / L) * L;
  let i = 0; while (i < n - 1 && x > P[i + 1][0]) i++;
  const y = (j) => P[(j + n) % n][1], t = (x - P[i][0]) / (P[i + 1][0] - P[i][0]);
  const a = y(i - 1), b0 = y(i), c = y(i + 1), d = y(i + 2);
  return 0.5 * (2 * b0 + (c - a) * t + (2 * a - 5 * b0 + 4 * c - d) * t * t + (3 * b0 - a - 3 * c + d) * t * t * t);
}
const slope = (x) => (pathY(x + 1) - pathY(x - 1)) / 2;
const frac = (v) => v - Math.floor(v);
// 허스키가 앞, 시바는 조금 뒤에서 곁으로(마당에서처럼). hz: 1초에 걸음 몇 번(LOOP초에 딱 맞게), step·gap·paw: 발자국 간격·벌어짐·크기(px)
const DOGS = [
  { kind: 'husky', lag: 0, side: 2, wob: 0, hz: 2, z: 1, step: 72, gap: 16, paw: 32 },
  { kind: 'shiba', lag: 0.12, side: -9, wob: 10, hz: 2.6, z: 0.74, step: 56, gap: 13, paw: 21 },
];

// 길 위 u(0~1)에서 그 녀석의 자리와 머리 방향
function at(d, u) {
  const x = X0 + u * L, y = pathY(x), m = slope(x), n = Math.hypot(1, m), side = d.side + d.wob * Math.sin(u * 6 * Math.PI);
  return { x: x - (m / n) * side, y: y + side / n, h: Math.atan2(m, 1), nx: -m / n, ny: 1 / n };
}
// 한 바퀴 동안 찍히는 발자국 자리(왼발·오른발 번갈아)
const PRINTS = new Map();
function prints(d) {
  let p = PRINTS.get(d.kind); if (p) return p;
  p = []; let prev = at(d, 0), walked = 0, foot = 0;
  for (let i = 1; i <= 4000; i++) {
    const u = i / 4000, q = at(d, u); walked += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q;
    if (walked < d.step) continue;
    walked = 0; foot ^= 1; const off = (foot ? 1 : -1) * d.gap;
    p.push({ u, x: q.x + q.nx * off, y: q.y + q.ny * off, h: q.h + (foot ? 0.08 : -0.08) });
  }
  PRINTS.set(d.kind, p); return p;
}

let art, ground;
const load = () => (art ||= new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = ART; }));
// 바탕: 파랑에 고운 낟알(레퍼런스 종이처럼)
function groundOf() {
  if (ground) return ground;
  ground = document.createElement('canvas'); ground.width = 1200; ground.height = 240;
  const g = ground.getContext('2d'); g.fillStyle = BLUE; g.fillRect(0, 0, 1200, 240);
  const d = g.getImageData(0, 0, 1200, 240); let sd = 5;
  for (let i = 0; i < d.data.length; i += 4) { sd = (sd * 16807) % 2147483647; const v = (sd / 2147483647 - 0.5) * 16; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v; }
  g.putImageData(d, 0, 0); return ground;
}
const ORD = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const M = (x, y) => [x, y];

/** 1200×240 자리에 t초째 한 장을 그린다(부르는 쪽이 크기를 맞춰 둔다). 리본 그림은 load()가 끝난 뒤에 */
export function drawBanner(g, o = {}, t = 0, img) {
  g.drawImage(groundOf(), 0, 0);
  const ph = frac(t / LOOP);
  // 흰 발자국(지나간 지 오래될수록 옅게)
  for (const d of DOGS) {
    const ud = frac(ph - d.lag);
    for (const p of prints(d)) {
      const age = frac(ud - p.u) * LOOP; if (age >= LIFE) continue;
      const k = 1 - age / LIFE; paw(g, M, p.x, p.y, d.paw, p.h, `rgba(245,246,249,${(0.92 * Math.min(1, k * 1.7)).toFixed(3)})`);
    }
  }
  if (img) g.drawImage(img, 0, 0, 1200, 240);
  // 두 마리(몸 밑 그늘 + 마당과 같은 그림), 리본 위로. 뒤에 있는 녀석부터
  for (const d of [...DOGS].reverse()) {
    const q = at(d, frac(ph - d.lag)), f = dogFrame(d.kind, 'walk', Math.floor(frac(t * d.hz) * 8) % 8, 1);
    g.save(); g.translate(q.x + 4, q.y + 4); g.rotate(q.h); g.fillStyle = 'rgba(16,34,84,.24)';
    g.beginPath(); g.ellipse(-2, 0, 50 * KD * d.z, 31 * KD * d.z, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.save(); g.translate(q.x, q.y); g.rotate(q.h); g.scale(KD / f.k, KD / f.k); g.drawImage(f.c, -f.ax, -f.ay); g.restore();
  }
  // 글씨
  const cx = 455, serif = 'Fraunces, "Playfair Display", serif';
  g.save(); g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '500 19px ' + serif; g.letterSpacing = '0.5px';
  const top = String(o.top || 'Two at 90°N').toUpperCase();
  g.fillText(top, cx, 27); const tw = g.measureText(top).width; g.fillRect(cx - tw / 2, 31, tw, 1.6);
  g.font = '560 54px ' + serif; g.letterSpacing = '-1.2px';
  const [t1, t2] = o.title || ['Path to', 'Arctic'];
  g.fillText(t1, cx, 90); g.fillText(t2, cx, 140);
  const day = o.since ? new Date(o.since + 'T00:00:00') : null;
  if (day && !isNaN(day)) {
    g.font = '520 18px ' + serif; g.letterSpacing = '-0.2px';
    g.fillText(ORD(day.getDate()) + ' ' + day.toLocaleString('en', { month: 'short' }), cx, 175);
    g.fillText('since ' + day.getFullYear(), cx, 195);
  }
  g.restore();
}
export const bannerArt = load;

/** 배너 방의 캔버스에서 돌린다. 방이 닫히거나 캔버스가 빠지면 멈춘다. 움직임 줄이기면 한 장만 */
export async function paintBanner(c, o = {}) {
  let img = null; try { img = await load(); } catch { /* 리본 없이 */ }
  const g = c.getContext('2d'), k = c.width / 1200, still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const frame = (now) => {
    if (!c.isConnected || c.closest('dialog')?.open === false) return;
    g.setTransform(k, 0, 0, k, 0, 0); drawBanner(g, o, still ? 2.4 : (now - t0) / 1000, img);
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
