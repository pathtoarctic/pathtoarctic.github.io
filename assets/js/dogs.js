// 눈 마당의 두 마리: 큰 개는 검은 허스키, 작은 개는 검은 시바. 평소엔 천천히 어슬렁거리다 쉬고, 눈밭을 누르면 그리로 달려온다.
// 2층 창에서 내려다보니 위에서 본 모습: 팔다리 없이 폭신한 털 덩어리 하나(사용자가 준 웅크린 강아지 사진처럼),
// 얼굴은 정수리와 콧등만 보이고 눈은 점, 코끝만 살짝. 윤곽선 없이 가장자리는 털처럼 보송하게.
// 색은 홈과 같은 파랑·하양: 검은 털은 짙은 파랑, 흰 털은 하양, 시바의 황갈색 털은 옅은 파랑.
// 허스키 무늬: 짙은 정수리가 콧등 쪽으로 뾰족하게 내려오고 눈가·주둥이·볼은 하양, 꼬리 끝 하양.
// 시바 무늬(검은 시바): 머리는 짙고, 하얀 건 코끝 주둥이뿐(가는 황갈 테두리). 눈은 주둥이 옆 황갈 볼에 붙어 있고,
// 그 뒤 정수리에 작은 황갈 눈썹 점 둘. 귀 안쪽에 황갈 한 줄, 목 옆 황갈 털. 꼬리는 등 뒤쪽에 동그랗게 말려 얹혔고 안쪽 옅은 털이 굽은 결로 비친다.
// 털은 두 마리 다 그러데이션 없이 한 색(털 결만). 휴대폰 세로 화면에선 둘 다 작게. 자작나무 줄기는 비켜 돌아간다.
// 움직일 땐 몸이 늘거나 줄지 않고 살랑살랑, 그늘만 살짝 들썩인다. 쉴 때 숨은 아주 조용히. 허스키를 누르면 그의 소개가 열린다. 지나간 자리엔 발자국이 남았다가 천천히 사라진다.
import { paw } from './scene.js';
const TAU = Math.PI * 2;
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 홈 그림과 같은 색(scene.js 팔레트). 밤에는 검은 털이 남색 눈보다 짙게, 흰 털은 달빛 받은 옅은 파랑으로
const PAL = {
  day: { ridge: '#6a86c3', edge: '#5a74ab', flat: '#627dbb', tan: '#9cb2dc', wht: '#f7f9fd', ink: '#2b4a84', ear: '#506aa3', shade: 'rgba(90,116,171,', lit: '#7f98cf', dark: '#4e679e', print: 'rgba(110,138,200,.62)' },
  night: { ridge: '#22335c', edge: '#17233f', flat: '#18243f', tan: '#5d74a8', wht: '#b4c2de', ink: '#080e20', ear: '#1d2b4e', shade: 'rgba(6,12,30,', lit: '#2f4473', dark: '#0b1327', print: 'rgba(12,22,48,.6)' },
};
let NIGHT = false;
export function setDogNight(on) { NIGHT = !!on; }
const U = 0.0094;        // 그림 단위 하나가 마당에서 몇 m인지

// v: 달리기 m/s, walk: 걷기 m/s, stride: 1초에 몇 번 튀는지, z: 크기, box: 그림 범위(단위, 가운데가 몸 중심),
// paw: 발자국 크기(m), step: 발자국 간격(m), gap: 왼발·오른발 벌어짐(m)
const SPEC = {
  husky: { v: 2.6, walk: 0.62, stride: 2, z: 1, box: [-70, -48, 138, 96], paw: 0.17, step: 0.42, gap: 0.085 },
  shiba: { v: 2.4, walk: 0.55, stride: 2.6, z: 0.74, box: [-52, -36, 102, 72], paw: 0.1, step: 0.3, gap: 0.05 },
};

/* ── 털 덩어리 ── */
// 점들을 지나는 매끈한 닫힌 곡선
function smooth(pts, p = new Path2D()) {
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m = mid(pts[n - 1], pts[0]); p.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) { const q = pts[i], m2 = mid(q, pts[(i + 1) % n]); p.quadraticCurveTo(q[0], q[1], m2[0], m2[1]); }
  p.closePath(); return p;
}
// 가장자리가 털처럼 보송한 타원. f: 털 결 크기(1이면 보통)
function fluff(R, x, y, rx, ry, rot = 0, f = 1, p) {
  const n = Math.max(10, Math.round((Math.PI * (rx + ry)) / (6.5 * f)) * 2), c = Math.cos(rot), s = Math.sin(rot), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, out = i % 2 ? (0.5 + R() * 0.7) * 1.9 * f : -(0.1 + R() * 0.3) * f;
    const ex = Math.cos(a) * (rx + out), ey = Math.sin(a) * (ry + out * 0.85);
    pts.push([x + ex * c - ey * s, y + ex * s + ey * c]);
  }
  return smooth(pts, p);
}
const oval = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
// 털 결: 짧고 옅은 붓 자국(꼬리 쪽으로 눕는다)
function strokes(g, R, [x0, y0, x1, y1], n, col, a) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), ang = Math.PI + (y / (y1 - y0)) * 0.9 + (R() - 0.5) * 0.6, L = 2 + R() * 2.5;
    g.strokeStyle = col + (a * (0.5 + R() * 0.5)).toFixed(3) + ')'; g.lineWidth = 1.6 + R() * 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L); g.stroke();
  }
}
const rgba = (h) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},`;
// 귀: 위에서 본 작은 세모(뒤·바깥으로)
const earP = (x, y, a, L, W) => smooth([[x + Math.cos(a + 1.5) * W, y + Math.sin(a + 1.5) * W], [x + Math.cos(a) * L, y + Math.sin(a) * L], [x + Math.cos(a - 1.5) * W, y + Math.sin(a - 1.5) * W]]);

// 한 장면. 위에서 본 모습, 머리가 +x 쪽. run이면 덩어리째 튀는 걸음(p: 0~1), 아니면 엎드려 꼬리 흔들기(w: -1~1)
function dog(g, R, kind, run, p, w, C) {
  const BLK = C, TAN = C.tan, WHT = C.wht, INK = C.ink, EAR = C.ear, SHADE = C.shade, FUR_LIT = C.lit, FUR_DARK = C.dark;
  const husky = kind === 'husky', z = SPEC[kind].z, Z = (v) => v * z;
  // 움직일 땐 크기·길이는 그대로 두고 좌우로만 살랑(쉴 땐 숨만 아주 조금)
  const A = run === 'walk' ? 0.35 : run ? 1 : 0;
  const sx = 1, sy = 1 + (run ? 0 : 0.005 * w);
  const sway = 0.06 * A * Math.sin(p * TAU);
  g.save(); g.rotate(sway); g.scale(sx, sy);
  const hx = Z(husky ? 27 : 25), hr = Z(husky ? 19 : 18.5);
  // 꼬리: 허스키는 엉덩이 옆으로 눕힌 복슬 꼬리(끝 하양), 시바는 등에 말아 얹은 꼬리
  const wag = run ? (0.3 * A + 0.05) * Math.sin(p * TAU * 2) : 0.2 * w;
  // 털은 두 마리 다 한 색(등줄기 밝기·둥근 빛·가장자리 어둑함 같은 그러데이션 없이)
  const FLAT = C.flat;
  if (husky) {
    const tail = new Path2D(), mid = [], rs = [9.5, 9, 8.2, 7.2];
    let [x, y] = [Z(-30), Z(5)];
    for (let i = 0; i < rs.length; i++) {
      const a = Math.PI - 0.3 + wag + i * 0.32;
      x += Math.cos(a) * Z(6.5); y += Math.sin(a) * Z(6.5); mid.push([x, y]);
      fluff(R, x, y, Z(rs[i]), Z(rs[i] * 0.9), a, z * 0.7, tail);
    }
    g.fillStyle = SHADE + '.3)'; g.save(); g.translate(Z(1), Z(1.5)); g.fill(tail); g.restore();
    g.fillStyle = FLAT; g.fill(tail);
    const [lx, ly] = mid[mid.length - 1], la = Math.PI - 0.3 + wag + 3 * 0.32;
    g.fillStyle = WHT; g.fill(fluff(R, lx + Math.cos(la) * Z(4), ly + Math.sin(la) * Z(4), Z(5.5), Z(5.5), la, z * 0.6));
  }
  // 몸통: 둥근 엉덩이, 몸, 어깨, 머리, 주둥이가 한 덩어리
  const body = new Path2D();
  for (const [x, y, rx, ry] of [[Z(-16), 0, Z(21), Z(27)], [Z(-3), 0, Z(25), Z(27.5)], [Z(11), 0, Z(17), Z(25)], [hx, 0, hr * 1.02, hr]]) fluff(R, x, y, rx, ry, 0, z, body);
  const snout = [hx + hr * (husky ? 0.92 : 0.86), 0, Z(husky ? 8.5 : 7), Z(husky ? 7 : 6.2)];
  fluff(R, ...snout, 0, z * 0.6, body);
  g.save(); g.clip(body);
  // 털색: 한 색(그러데이션 없이)
  g.fillStyle = FLAT; g.fillRect(Z(-60), Z(-34), Z(130), Z(68));
  strokes(g, R, [Z(-42), Z(-27), Z(46), Z(27)], 210 * z, rgba(FUR_LIT), 0.42);
  strokes(g, R, [Z(-42), Z(-27), Z(46), Z(27)], 120 * z, rgba(FUR_DARK), 0.24);
  // 얼굴 무늬
  if (husky) {
    // 하얀 눈가·볼·주둥이, 그 사이로 짙은 정수리가 콧등 쪽으로 뾰족하게
    const wp = new Path2D();
    for (const d of [-1, 1]) { fluff(R, hx + Z(8), d * Z(8.8), Z(8.8), Z(7.6), 0, z * 0.6, wp); fluff(R, hx + Z(1.5), d * Z(15.5), Z(7.5), Z(5), 0, z * 0.6, wp); }
    fluff(R, ...snout, 0, z * 0.6, wp);
    g.fillStyle = WHT; g.fill(wp);
    g.fillStyle = FLAT; g.fill(smooth([[hx - Z(7), -Z(6.5)], [hx + Z(13.5), Z(0)], [hx - Z(7), Z(6.5)], [hx - Z(11), 0]]));
    // 목 옆으로 비치는 흰 가슴털
    g.fillStyle = WHT;
    for (const d of [-1, 1]) g.fill(fluff(R, Z(13), d * Z(24.5), Z(7.5), Z(3.4), 0, z * 0.6));
  } else {
    // 주둥이 양옆 황갈 볼(눈이 여기 붙는다), 코끝 하얀 주둥이에 가는 황갈 테두리
    g.fillStyle = TAN;
    for (const d of [-1, 1]) g.fill(fluff(R, hx + Z(10.5), d * Z(7), Z(6), Z(4.4), d * 0.35, z * 0.5));
    g.fill(fluff(R, snout[0] + Z(0.5), 0, snout[2] + Z(1.4), snout[3] + Z(1.3), 0, z * 0.5));
    g.fillStyle = WHT; g.fill(fluff(R, snout[0] + Z(1.2), 0, snout[2], snout[3], 0, z * 0.5));
    // 정수리 눈썹 점
    for (const d of [-1, 1]) { g.fillStyle = TAN; g.beginPath(); g.ellipse(hx + Z(1.5), d * Z(6.2), Z(2.6), Z(2), d * 0.3, 0, TAU); g.fill(); }
    // 목 옆으로 비치는 황갈 털
    g.fillStyle = TAN; for (const d of [-1, 1]) g.fill(fluff(R, Z(12), d * Z(25), Z(6.5), Z(2.8), 0, z * 0.6));
  }
  g.restore();
  // 귀: 정수리 양옆에 작은 세모
  const ear = run ? 0.15 * A * Math.sin(p * TAU + 1) : 0.02 * w;
  g.fillStyle = EAR;
  for (const d of [-1, 1]) g.fill(earP(hx - Z(6), d * Z(12), Math.PI + d * (1.0 + ear), Z(13), Z(6)));
  // 시바 귀 안쪽 황갈 한 줄
  if (!husky) { g.fillStyle = TAN; for (const d of [-1, 1]) g.fill(earP(hx - Z(4.5), d * Z(11), Math.PI + d * (1.0 + ear), Z(8), Z(2.4))); }
  // 시바 꼬리: 등 뒤쪽에 동그랗게 말려 얹힌 모습(속은 하양)
  if (!husky) {
    const cx = Z(-19) + wag * Z(2.5), cy = Z(-5);
    g.fillStyle = SHADE + '.32)'; g.fill(oval(cx + Z(1.5), cy + Z(2), Z(12.5), Z(11.5)));
    const ring = fluff(R, cx, cy, Z(12), Z(11), 0, z * 0.7);
    g.fillStyle = BLK.edge; g.fill(ring);
    g.save(); g.clip(ring); g.fillStyle = BLK.ridge; g.fill(oval(cx - Z(2), cy - Z(2), Z(8), Z(7))); g.restore();
    // 말린 결: 꼬리 안쪽 옅은 털이 살짝 비치는 굽은 붓 자국
    g.strokeStyle = TAN; g.lineCap = 'round'; g.lineWidth = Z(2.6); g.beginPath();
    for (let i = 0; i <= 20; i++) { const a = 0.6 + wag * 0.3 + (i / 20) * 4.1, r = Z(5.2) - (i / 20) * Z(2.2); const X = cx + Math.cos(a) * r, Y = cy + Math.sin(a) * r; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
    g.stroke();
  }
  // 눈은 점만, 코는 코끝에
  for (const d of [-1, 1]) dot(g, hx + Z(husky ? 9 : 8.5), d * Z(husky ? 8.2 : 7.6), Z(husky ? 2.2 : 2), INK);
  g.fillStyle = INK; g.beginPath(); g.ellipse(snout[0] + snout[2] * 0.72, 0, Z(husky ? 2.6 : 2.2), Z(husky ? 3 : 2.6), 0, 0, TAU); g.fill();
  g.restore();
}

// 장면마다 한 번만 그려 두고(홈 그림과 같은 고운 낟알까지) 다시 쓴다
const CACHE = new Map();
export function dogFrame(kind, run, i, s, night = false) {
  const key = `${kind}${run || 's'}${i}@${s}${night ? 'n' : ''}`;
  let f = CACHE.get(key); if (f) return f;
  const [bx, by, bw, bh] = SPEC[kind].box, k = 1.35 * s;
  const c = document.createElement('canvas'); c.width = Math.ceil(bw * k); c.height = Math.ceil(bh * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, -bx * k, -by * k);
  const t = i / 8;
  dog(g, rng(kind === 'husky' ? 811 : 523), kind, run, t, Math.sin(t * TAU), night ? PAL.night : PAL.day);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data, G = rng(17 + i);
  for (let j = 0; j < d.length; j += 4) { if (!d[j + 3]) continue; const v = (G() - 0.5) * 8; d[j] += v; d[j + 1] += v; d[j + 2] += v; }
  g.putImageData(img, 0, 0);
  f = { c, k, ax: -bx * k, ay: -by * k }; CACHE.set(key, f);
  return f;
}

/* ── 움직임 ── */
// gait: null 쉬는 중, 'walk' 어슬렁, 'run' 부르면 달려옴. rest: 쉬는 남은 시간(초)
export function makeDogs() {
  const one = (kind, p) => ({ kind, x: 0, z: 0, tx: 0, tz: 0, v: 0, ang: -Math.PI / 2, gait: null, p, wait: 0, rest: 0, walk: 0, foot: 0, ph: Math.random() });
  return { on: false, yard: null, prints: [], dogs: [one('husky', 0), one('shiba', 0.35)] };
}
const inYard = (Y, x, z) => [clamp(x, 0.9, Y.GW - 0.9), clamp(z, 0.6, Y.GD - 1.6)];
// 강아지 크기(휴대폰 세로 화면에선 작게): 그림, 걸음, 발자국, 둘 사이 간격, 빠르기가 다 이만큼
const size = (Y) => Y.V.dog || 1;
// 자작나무 줄기는 못 뚫고 지나간다: 줄기 둘레(줄기 반지름 + 몸 반경) 안이면 바깥으로 밀어낸다
const body = (Y, d) => (d.kind === 'husky' ? 0.5 : 0.38) * size(Y);
function pushOut(Y, x, z, m) {
  for (const t of Y.trunks) {
    const [bx, bz] = t.base, R = t.tw / 2 + m, dx = x - bx, dz = z - bz, L = Math.hypot(dx, dz);
    if (L < R) { if (L < 1e-6) { x = bx + R; continue; } x = bx + (dx / L) * R; z = bz + (dz / L) * R; }
  }
  return [x, z];
}
// 자작나무 줄기 뒤(그 나무보다 먼 쪽)라 가려지는 자리인지
const hidden = (Y, x, z) => {
  const sx = Y.M(x, z)[0];
  return Y.trunks.some((t) => { const xs = t.poly.map((p) => p[0]); return z > t.base[1] - 0.3 && sx > Math.min(...xs) - Y.W * 0.05 && sx < Math.max(...xs) + Y.W * 0.05; });
};
// 화면 가장자리에서 조금 떨어진 마당 아무 데나(자작나무 줄기 뒤는 피해서)
function spot(Y) {
  let p;
  for (let i = 0; i < 10; i++) {
    p = pushOut(Y, ...inYard(Y, ...Y.Mi(Y.W * (0.2 + Math.random() * 0.6), Y.H * (0.3 + Math.random() * 0.55))), 0.65 * size(Y));
    if (!hidden(Y, ...p)) break;
  }
  return p;
}

// 화면 크기가 바뀌면 새 마당 안에 다시 놓는다. 처음엔 두 마리가 마당 어딘가에 나란히 쉬고 있다
export function fitDogs(D, Y) {
  D.yard = Y; D.prints = [];
  if (!D.on) {
    D.on = true;
    const [x, z] = spot(Y);
    D.dogs.forEach((d, i) => {
      [d.x, d.z] = pushOut(Y, ...inYard(Y, x + (i ? 1.25 : 0) * size(Y), z - (i ? 0.35 : 0) * size(Y)), body(Y, d) + 0.1); [d.tx, d.tz] = [d.x, d.z];
      d.ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.2; d.rest = 1 + Math.random() * 3 + i * 1.5;
    });
    return;
  }
  for (const d of D.dogs) {
    [d.tx, d.tz] = pushOut(Y, ...inYard(Y, d.tx, d.tz), body(Y, d) + 0.1);
    if (!d.gait) [d.x, d.z] = [d.tx, d.tz];
  }
}

// 다음에 어슬렁거릴 곳: 멀지 않게. 시바는 대개 허스키 곁으로
function wander(D, d, i) {
  const Y = D.yard, o = D.dogs[1 - i], F = size(Y);
  let [x, z] = spot(Y);
  if (i === 1 && Math.random() < 0.65) { const a = Math.random() * TAU, r = (1.25 + Math.random() * 0.8) * F; x = o.tx + Math.cos(a) * r; z = o.tz + Math.sin(a) * r * 0.8; }
  const dx = x - d.x, dz = z - d.z, L = Math.hypot(dx, dz), far = 1.8 + Math.random() * 2;
  if (L > far) { x = d.x + (dx / L) * far; z = d.z + (dz / L) * far; }
  [x, z] = inYard(Y, x, z);
  // 다른 녀석이 쉬려는 자리와 겹치지 않게
  const ox = x - o.tx, oz = z - o.tz, od = Math.hypot(ox, oz);
  if (od < 1.2 * F) { const n = od || 1; [x, z] = inYard(Y, o.tx + (ox / n || 1) * 1.2 * F, o.tz + (oz / n) * 1.2 * F); }
  [x, z] = pushOut(Y, x, z, body(Y, d) + 0.1);
  d.tx = x; d.tz = z; d.gait = Math.hypot(x - d.x, z - d.z) > 0.15 ? 'walk' : null; d.rest = 2 + Math.random() * 3;
}

// 누른 자리(캔버스 픽셀)로 부른다. 어디서 무얼 하든 그리로 달려온다. still이면 바로 그 자리에 앉아 있다
export function callDogs(D, sx, sy, still) {
  const Y = D.yard; if (!Y) return;
  // 두 마리가 다 화면 안에 앉도록 누른 자리를 가장자리에서 조금 당긴다
  let [gx, gz] = Y.Mi(clamp(sx, Y.W * 0.16, Y.W * 0.84), clamp(sy, Y.H * 0.14, Y.H * 0.96));
  gx = clamp(gx, 0.9, Y.GW - 0.9); gz = clamp(gz, 0.6, Y.GD - 1.6);
  const F = size(Y), T = [[gx - 0.6 * F, gz + 0.2 * F], [gx + 0.66 * F, gz - 0.28 * F]];
  D.dogs.forEach((d, i) => {
    [d.tx, d.tz] = pushOut(Y, ...T[i], body(Y, d) + 0.1); d.wait = i ? 0.22 : 0;
    if (still) { d.x = d.tx; d.z = d.tz; d.gait = null; d.rest = 8; d.ang = -Math.PI / 2 + (i ? 0.5 : -0.4); return; }
    d.gait = 'run'; d.rest = 0;
  });
}

const LIFE = 11;   // 발자국이 다 사라지기까지(초)
export function stepDogs(D, dt) {
  if (!D.on || !D.yard) return;
  const Y = D.yard;
  D.prints = D.prints.filter((q) => (q.t += dt) < LIFE);
  D.dogs.forEach((d, i) => {
    if (!d.gait) { if ((d.rest -= dt) > 0) return; wander(D, d, i); if (!d.gait) return; }
    if (d.wait > 0) { d.wait -= dt; return; }
    const sp = SPEC[d.kind], run = d.gait === 'run', dx = d.tx - d.x, dz = d.tz - d.z, dist = Math.hypot(dx, dz), F = size(Y);
    // 도착하면 쉰다. 불려 온 뒤엔 조금 더 오래 곁에 머문다
    if (dist < 0.04) { d.gait = null; d.v = 0; d.rest = run ? 7 + Math.random() * 5 : 2.5 + Math.random() * 5; return; }
    d.v += (Math.min((run ? sp.v : sp.walk) * F, (run ? 0.5 : 0.12) * F + dist * 2.4) - d.v) * Math.min(1, dt * (run ? 5 : 2));
    const st = Math.min(dist, d.v * dt), ux0 = dx / dist, uz0 = dz / dist, m = body(Y, d);
    let ux = ux0, uz = uz0;
    for (const t of Y.trunks) {
      const R = t.tw / 2 + m + 0.15, cx = t.base[0] - d.x, cz = t.base[1] - d.z, ahead = cx * ux0 + cz * uz0;
      if (ahead <= 0 || ahead > dist + R) continue;
      const lat = -cx * uz0 + cz * ux0; if (Math.abs(lat) >= R) continue;
      const side = lat >= 0 ? -1 : 1, w = (1 - Math.abs(lat) / R) * clamp((R * 1.5) / Math.max(ahead, 0.15), 0, 2.5);
      ux += side * -uz0 * w; uz += side * ux0 * w;
    }
    const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    [d.x, d.z] = pushOut(Y, d.x + ux * st, d.z + uz * st, m);
    // 발자국: 걸음 간격마다 왼발·오른발 번갈아 하나씩
    if ((d.walk += st) >= sp.step * F && d.z < Y.GD) {
      d.walk = 0; d.foot ^= 1;
      const off = (d.foot ? 1 : -1) * sp.gap * F, h = d.ang;
      D.prints.push({ x: d.x + Math.sin(h) * off, z: d.z - Math.cos(h) * off, h: h + (d.foot ? 0.08 : -0.08), size: sp.paw * Y.V.paw, t: 0 });
    }
    let da = Math.atan2(uz, ux) - d.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
    d.ang += da * Math.min(1, dt * (run ? 9 : 3.5));
    d.p = (d.p + dt * sp.stride * (run ? clamp(d.v / sp.v, 0.45, 1) : 0.5)) % 1;
  });
  // 둘이 포개지지 않게 살짝 떼어 놓는다
  const [a, b] = D.dogs, sx = b.x - a.x, sz = b.z - a.z, dd = Math.hypot(sx, sz), need = size(Y);
  if (dd < need && dd > 1e-4) {
    const k = (need - dd) / 2 / dd; a.x -= sx * k; a.z -= sz * k; b.x += sx * k; b.z += sz * k;
    for (const d of D.dogs) [d.x, d.z] = pushOut(Y, d.x, d.z, body(Y, d));
  }
}

export function paintDogs(g, D, W, H, s, t) {
  g.clearRect(0, 0, W, H);
  if (!D.on || !D.yard) return;
  const Y = D.yard;
  // 자작나무 줄기 모양: 그 나무보다 먼 데 있는 강아지·발자국은 줄기에 가린다
  const behind = (z) => {
    const ts = Y.trunks.filter((t) => z > t.base[1]); if (!ts.length) return null;
    const p = new Path2D(); p.rect(0, 0, W, H);
    for (const t of ts) { t.poly.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py))); p.closePath(); }
    return p;
  };
  const clipBehind = (z) => { const p = behind(z); if (p) g.clip(p, 'evenodd'); };
  // 발자국(뒤로 갈수록 옅게, 줄기 뒤면 가린다)
  for (const q of D.prints) {
    const k = 1 - q.t / LIFE; g.globalAlpha = Math.min(1, k * 1.6) * k;
    g.save(); clipBehind(q.z);
    paw(g, Y.M, q.x, q.z, q.size, q.h, (NIGHT ? PAL.night : PAL.day).print);
    g.restore();
  }
  g.globalAlpha = 1;
  for (const d of [...D.dogs].sort((a, b) => b.z - a.z)) {
    const [x, y] = Y.M(d.x, d.z), k = Y.scaleAt(d.x, d.z) * U * size(Y), sp = SPEC[d.kind];
    if (y < -10 * s) continue;
    g.save(); clipBehind(d.z);
    const moving = d.gait && d.wait <= 0 ? d.gait : false;
    // 쉴 땐 숨을 천천히(헥헥거림은 티 안 나게)
    const i = moving ? Math.floor(d.p * 8) % 8 : Math.floor((t * 0.5 + d.ph) * 8) % 8;
    const f = dogFrame(d.kind, moving, i, s, NIGHT), SHADE = (NIGHT ? PAL.night : PAL.day).shade;
    // 마당 위 진행 방향이 화면에서 어느 쪽인지. 위에서 본 둥근 덩어리라 땅 기울기로는 거의 누르지 않는다
    const e = 0.05, ax = Y.M(d.x + e, d.z), az = Y.M(d.x, d.z + e), c = Math.cos(d.ang), sn = Math.sin(d.ang);
    const vx = (ax[0] - x) * c + (az[0] - x) * sn, vy = (ax[1] - y) * c + (az[1] - y) * sn;
    const q = 0.95 + 0.05 * Math.hypot(az[0] - x, az[1] - y) / Math.hypot(ax[0] - x, ax[1] - y);
    const ang = Math.atan2(vy / q, vx), m = Y.scaleAt(d.x, d.z) * size(Y), z = sp.z;
    // 몸 밑 그늘: 빛 반대쪽(오른쪽 아래)으로 살짝 비켜서. 튀어 오르면 더 비키고 옅어진다 → 덩어리에 높이가 생긴다
    const lift = moving ? (moving === 'walk' ? 0.35 : 1) * Math.sin(d.p * Math.PI) : 0, off = (0.06 + 0.05 * lift) * m;
    g.save(); g.translate(x + off, y + off * 0.55); g.scale(1, q); g.rotate(ang); g.scale(k, k * 0.74);
    const gr = g.createRadialGradient(-2 * z, 0, 12 * z, -2 * z, 0, 50 * z);
    gr.addColorStop(0, SHADE + (0.36 - 0.14 * lift).toFixed(3) + ')'); gr.addColorStop(0.62, SHADE + (0.22 - 0.08 * lift).toFixed(3) + ')'); gr.addColorStop(1, SHADE + '0)');
    g.fillStyle = gr; g.beginPath(); g.arc(-2 * z, 0, 50 * z, 0, TAU); g.fill(); g.restore();
    g.save(); g.translate(x, y); g.scale(1, q); g.rotate(ang); g.scale(k / f.k, k / f.k); g.drawImage(f.c, -f.ax, -f.ay); g.restore();
    g.restore();
    d.scr = { x, y, q, ang, k: k * z, hid: !!behind(d.z) && hidden(Y, d.x, d.z) };
  }
}

/** 누른 자리(캔버스 픽셀)에 있는 강아지(위에서 본 몸통 타원 안). 없으면 null */
export function dogAt(D, sx, sy) {
  for (const d of [...D.dogs].sort((a, b) => a.z - b.z)) {
    const r = d.scr; if (!r || r.hid) continue;
    const dx = sx - r.x, dy = (sy - r.y) / r.q, c = Math.cos(-r.ang), sn = Math.sin(-r.ang);
    const lx = (dx * c - dy * sn) / r.k, ly = (dx * sn + dy * c) / r.k;
    if (((lx - 6) / 56) ** 2 + (ly / 34) ** 2 <= 1) return d.kind;
  }
  return null;
}
