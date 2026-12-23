// 창밖 풍경과 창틀. 그림 결은 사용자가 준 그림(お魚用押ボタン)처럼 단순하게: 납작한 색 면, 스펀지로 찍은 듯 부서지는 가장자리, 흰 점 무리.
// 색은 낮 색(희끄무레한 눈, 파르스름한 그늘), 밤에는(setNight) 같은 그림을 밤 색(달빛 받은 남색 눈, 짙은 그늘, 어두운 창틀)으로. 결은 부드러운 유화 붓 자국과 흰 빛 번짐.
// 2층 창에서 약간 비스듬히 내려다본 눈 마당: 집 그림자, 자작나무 한 그루와 그 그림자, 창 밖 나무들의 그림자.
// 발자국은 강아지가 달린 자리에만 남았다가 천천히 사라진다(dogs.js). 색은 하양과 파랑 계열만.

const TAU = Math.PI * 2;
export const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;

const DAY = {
  far: '#d3ddef', near: '#e3e9f4', lit: '#ecf1f9', pale: '#d6dfee',
  shade: '#93abd9', house: '#7f98cf',
  trunk: '#f7f9fd', trunkSh: '#c5d2ea', mark: '#5a74ab',
  frame: '#e2e8f3', frameSh: '#b6c6e1',
  brush: [[246, 249, 253], [200, 213, 236], [255, 255, 255], [214, 223, 238], [184, 201, 232]],
  haze: 'rgba(240,247,255,.42)', fog: [247, 250, 255], fogA: 1, flakeSh: 'rgba(105,135,195,.22)', whiteSh: 'rgba(80,106,165,.72)', script: 30, sub: 0.8,
};
// 밤: 달빛 받은 눈은 짙은 남색, 그늘은 더 짙게, 자작나무 줄기만 옅게 남고, 창틀은 어둡게. 유리 김은 옅은 남색으로
const NIGHT = {
  far: '#1f3058', near: '#2b4170', lit: '#354d80', pale: '#283c68',
  shade: '#16244a', house: '#101b38',
  trunk: '#b4c2de', trunkSh: '#6c80ad', mark: '#1b2b52',
  frame: '#18233f', frameSh: '#0d1630',
  brush: [[58, 82, 132], [30, 46, 86], [78, 104, 158], [42, 62, 104], [24, 38, 74]],
  haze: 'rgba(120,150,215,.2)', fog: [66, 88, 140], fogA: 0.5, flakeSh: 'rgba(6,12,30,.35)', whiteSh: 'rgba(8,16,40,.75)', script: 19, sub: 0.2,
};
export const P = { ...DAY };
export function setNight(on) { Object.assign(P, on ? NIGHT : DAY); }

// 들쭉날쭉한 가장자리의 다각형
function rough(g, pts, R, amp, step) {
  g.beginPath();
  pts.forEach(([x0, y0], i) => {
    const [x1, y1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(1, Math.round(L / step));
    const nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    for (let k = 0; k < n; k++) {
      const t = k / n, j = (R() - 0.5) * amp;
      const x = x0 + (x1 - x0) * t + nx * j, y = y0 + (y1 - y0) * t + ny * j;
      i || k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  });
  g.closePath();
}
function fillR(g, pts, col, R, amp, step) { rough(g, pts, R, amp, step); g.fillStyle = col; g.fill(); }
// 선을 따라 흩뿌린 점(가장자리가 부서져 보이게)
function dots(g, pts, col, R, n, spread, r) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const k = (R() * (pts.length - 1)) | 0, [x0, y0] = pts[k], [x1, y1] = pts[k + 1], t = R();
    g.beginPath(); g.arc(x0 + (x1 - x0) * t + (R() - 0.5) * spread, y0 + (y1 - y0) * t + (R() - 0.5) * spread, r * (0.3 + R() * 0.9), 0, TAU); g.fill();
  }
}
function spray(g, cx, cy, rad, n, R, r0, col = 'rgba(255,255,255,.95)') {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const t = R() * TAU, d = Math.pow(R(), 0.7) * rad;
    g.beginPath(); g.arc(cx + Math.cos(t) * d, cy + Math.sin(t) * d, r0 * (0.35 + R() * 1.1), 0, TAU); g.fill();
  }
}
// 흐리게 그리기. 아이폰 사파리는 캔버스 filter가 없어서 번져야 할 빛이 또렷한 원으로 찍힌다 → 그럴 땐 작은 판에서 직접 번지게 해 늘려 그린다
let blurOK;
function canBlur() {
  if (blurOK === undefined) {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d'); g.filter = 'blur(3px)'; g.fillRect(6, 6, 4, 4);
    blurOK = g.getImageData(3, 8, 1, 1).data[3] > 0;
  }
  return blurOK;
}
function drawSoft(g, src, px) {
  if (canBlur()) { g.save(); g.filter = `blur(${px.toFixed(1)}px)`; g.drawImage(src, 0, 0); g.restore(); return; }
  const sg = 2, k = Math.max(1, px / sg), W = src.width, H = src.height, w = Math.ceil(W / k), h = Math.ceil(H / k), n = Math.ceil(sg * 3);
  // 한 번에 확 줄이면 거칠어서 반씩 줄인다
  let a = src;
  while (a.width / 2 > w) { const b = document.createElement('canvas'); b.width = Math.ceil(a.width / 2); b.height = Math.ceil(a.height / 2); const bg = b.getContext('2d'); bg.imageSmoothingQuality = 'high'; bg.drawImage(a, 0, 0, b.width, b.height); a = b; }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cg = c.getContext('2d'); cg.imageSmoothingQuality = 'high'; cg.drawImage(a, 0, 0, w, h);
  const img = cg.getImageData(0, 0, w, h), d = img.data, K = [];
  let sum = 0; for (let i = -n; i <= n; i++) { const v = Math.exp(-(i * i) / (2 * sg * sg)); K.push(v); sum += v; }
  // 색은 투명도를 곱해 두고 섞는다(가장자리가 검어지지 않게). 가로 한 번, 세로 한 번
  let A = new Float32Array(d.length), B = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4) { const al = d[i + 3] / 255; A[i] = d[i] * al; A[i + 1] = d[i + 1] * al; A[i + 2] = d[i + 2] * al; A[i + 3] = d[i + 3]; }
  for (const [len, lines, st, ln] of [[w, h, 4, w * 4], [h, w, w * 4, 4]]) {
    B.fill(0);
    for (let y = 0; y < lines; y++) for (let x = 0; x < len; x++) for (let j = -n; j <= n; j++) {
      const q = x + j; if (q < 0 || q >= len) continue;
      const o = y * ln + x * st, p = y * ln + q * st, v = K[j + n] / sum;
      B[o] += A[p] * v; B[o + 1] += A[p + 1] * v; B[o + 2] += A[p + 2] * v; B[o + 3] += A[p + 3] * v;
    }
    [A, B] = [B, A];
  }
  for (let i = 0; i < d.length; i += 4) { const al = A[i + 3] / 255; d[i] = al ? A[i] / al : 0; d[i + 1] = al ? A[i + 1] / al : 0; d[i + 2] = al ? A[i + 2] / al : 0; d[i + 3] = A[i + 3]; }
  cg.putImageData(img, 0, 0);
  g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h, 0, 0, w * k, h * k); g.restore();
}
function grain(g, W, H, amt, seed) {
  const img = g.getImageData(0, 0, W, H), d = img.data, N = rng(seed);
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const n = (N() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}

// 땅(미터) ↔ 화면: 네 모서리 대응으로 푼 호모그래피
function homog(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [X, Y] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue; const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c];
    }
  }
  const h = b.map((v, i) => v / A[i][i]);
  return (x, z) => { const w = h[6] * x + h[7] * z + 1; return [(h[0] * x + h[1] * z + h[2]) / w, (h[3] * x + h[4] * z + h[5]) / w]; };
}

// 가로·세로 화면별 배치. G: 마당(가로, 깊이 m), quad: 땅 네 모서리(가까운 왼쪽, 가까운 오른쪽, 먼 오른쪽, 먼 왼쪽)가 놓일 화면 비율.
// 가까운 변이 오른쪽으로 조금 내려가 있어 마당이 비스듬히 보인다.
// trees: 보이는 자작나무들 [밑동 x, y(화면 비율), 줄기 굵기 m] — 첫 그루가 가장 가까운 큰 나무, 나머지는 더 먼 데 가는 나무들.
// far: 창 밖 왼쪽 나무들 [z(m), 그림자 길이 m],
// house: 집 그림자 끝선 깊이(m)
function view(W, H) {
  return W < H * 0.95 ? {
    G: [7, 15], quad: [[-0.3, 0.97], [1.45, 1.14], [1.38, 0.02], [-0.22, -0.16]],
    trees: [[0.84, 0.47, 0.17], [0.34, 0.62, 0.13], [0.55, 0.17, 0.1]], far: [[6.0, 7.5]], house: 2.5, paw: 0.58, dog: 0.7,
  } : {
    G: [14, 18], quad: [[-0.22, 0.9], [1.28, 1.22], [1.18, 0.02], [-0.08, -0.26]],
    trees: [[0.63, 0.6, 0.28], [0.23, 0.3, 0.2], [0.44, 0.12, 0.13]], far: [[9.5, 11.5], [6.2, 8.5]], house: 1.9, paw: 1, dog: 1,
  };
}

// 자작나무 그림자(땅 좌표의 띠 조각들): 줄기 그림자는 끝으로 가며 가늘어지고, 위쪽에서 가지가 양옆으로 갈라진다
function twig(segs, x, z, a, len, w, depth, R) {
  const x2 = x + Math.cos(a) * len, z2 = z + Math.sin(a) * len;
  segs.push([x, z, x2, z2, w, w * 0.45]);
  if (depth <= 0) return;
  const k = 1 + (R() < 0.5 ? 1 : 0);
  for (let i = 0; i < k; i++) {
    const t = 0.45 + R() * 0.45;
    twig(segs, lerp(x, x2, t), lerp(z, z2, t), a + (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.4), len * (0.38 + R() * 0.22), w * 0.6, depth - 1, R);
  }
}
function treeShadow(x0, z0, L, th, w0, R) {
  const segs = [], dx = Math.cos(th), dz = Math.sin(th);
  segs.push([x0, z0, x0 + dx * L, z0 + dz * L, w0, w0 * 0.22]);
  const n = 6 + ((R() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const t = 0.5 + (0.48 * (i + R() * 0.7)) / n, side = i % 2 ? 1 : -1;
    const a = th + side * (0.55 + R() * 0.4), len = L * (0.09 + 0.12 * (1 - t) + R() * 0.04);
    twig(segs, x0 + dx * L * t, z0 + dz * L * t, a, len, w0 * lerp(0.4, 0.2, t), 2, R);
  }
  return segs;
}

// 발자국 하나(땅 좌표): 발바닥 하나와 발가락 넷
const PAW = [[0, 0.17, 0.32, 0.26, 0], [-0.36, -0.12, 0.105, 0.145, -0.45], [-0.12, -0.35, 0.105, 0.145, -0.12], [0.12, -0.35, 0.105, 0.145, 0.12], [0.36, -0.12, 0.105, 0.145, 0.45]];
export function paw(g, M, x, z, size, h, col) {
  const fx = Math.cos(h), fz = Math.sin(h), rx = Math.sin(h), rz = -Math.cos(h);
  g.fillStyle = col; g.beginPath();
  for (const [cx, cy, ax, ay, rot] of PAW) {
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * TAU, ex = Math.cos(t) * ax, ey = Math.sin(t) * ay;
      const lx = cx + ex * Math.cos(rot) - ey * Math.sin(rot), ly = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
      const p = M(x + (rx * lx - fx * ly) * size, z + (rz * lx - fz * ly) * size);
      i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
    }
    g.closePath();
  }
  g.fill();
}

// 유화 붓 자국: 넓고 부드러운 붓질(낮 색 안에서 조금 밝게, 조금 파르스름하게)을 겹쳐 칠하고 살짝 번지게
function brush(g, W, H, R, u, n, a) {
  const cols = P.brush;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const b = c.getContext('2d'); b.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = R() * H, L = (9 + R() * 22) * u, ang = -0.3 + (R() - 0.5) * 1.1, col = cols[(R() * cols.length) | 0];
    b.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(a * (0.4 + R() * 0.6)).toFixed(3)})`; b.lineWidth = (1.8 + R() * 4) * u;
    const ex = x + Math.cos(ang) * L, ey = y + Math.sin(ang) * L, bend = (R() - 0.5) * L * 0.5;
    b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo((x + ex) / 2 - Math.sin(ang) * bend, (y + ey) / 2 + Math.cos(ang) * bend, ex, ey); b.stroke();
  }
  drawSoft(g, c, 0.7 * u);
}

/** 마당(m) ↔ 화면(캔버스 픽셀). 강아지도 이걸로 원근을 맞춘다 */
export function yard(W, H) {
  const V = view(W, H), [GW, GD] = V.G;
  const ground = [[0, 0], [GW, 0], [GW, GD], [0, GD]], screen = V.quad.map(([x, y]) => [x * W, y * H]);
  const M = homog(ground, screen), Mi = homog(screen, ground);
  const scaleAt = (x, z) => { const a = M(x, z), b = M(x + 1, z); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  // 보이는 자작나무 줄기: 밑변은 땅 위 반원(앞쪽)을 따라 둥글게, 위로 갈수록(창에 가까울수록) 굵어진다. 강아지가 그 뒤로 지나가면 가린다
  const u = Math.min(W, H) / 100, top = -u * 2;
  const trunks = V.trees.map(([sx, sy, tw]) => {
    const base = Mi(sx * W, sy * H), [bx, bz] = base, w = tw * scaleAt(bx, bz);
    const front = []; for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; front.push(M(bx + (Math.cos(a) * tw) / 2, bz - Math.sin(a) * tw * 0.5)); }
    const [x0] = M(bx, bz), tx = x0 + (x0 - W / 2) * 0.1, tw2 = w * 1.6;
    return { base, tw, front, x0, top, tx, tw2, w, poly: [...front, [tx + tw2 / 2, top], [tx - tw2 / 2, top]] };
  });
  return { W, H, V, GW, GD, M, Mi, scaleAt, trunks, trunk: trunks[0], toG: ([x, y]) => Mi(x * W, y * H) };
}

/** 창밖 풍경. s는 화면 1px의 실제 픽셀 수 */
export function paintScene(c, s = 1) {
  const g = c.getContext('2d'), W = c.width, H = c.height, R = rng(1219);
  const { V, GW, M, trunks } = yard(W, H), u = Math.min(W, H) / 100;

  // 1. 눈: 먼 쪽(위)은 조금 더 파르스름하게
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, P.far); gr.addColorStop(0.55, P.near); gr.addColorStop(1, P.near);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  brush(g, W, H, R, u, Math.round((W * H) / (u * u) / 14), 0.22);

  // 2. 그림자: 나무 그림자를 한 장에 모아 납작한 한 색으로
  const sh = document.createElement('canvas'); sh.width = W; sh.height = H;
  const sg = sh.getContext('2d');
  const th = -0.14;
  const trees = trunks.map((t, i) => [t.base[0], t.base[1], GW * (i ? 0.26 : 0.34), t.tw]).concat(V.far.map(([z, L]) => [-2.5, z, L, 0.24]));
  sg.fillStyle = '#000';
  for (const [x0, z0, L, w0] of trees) {
    const segs = treeShadow(x0, z0, L, th, w0, R);
    for (const [x1, z1, x2, z2, w1, w2] of segs) {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const q = [M(x1 + nx * w1 / 2, z1 + nz * w1 / 2), M(x2 + nx * w2 / 2, z2 + nz * w2 / 2), M(x2 - nx * w2 / 2, z2 - nz * w2 / 2), M(x1 - nx * w1 / 2, z1 - nz * w1 / 2)];
      rough(sg, q, R, u * 0.18, u * 0.7); sg.fill();
    }
    // 줄기 그림자 가장자리는 점점이 부서진다
    const [x1, z1, x2, z2] = segs[0], line = []; for (let t = 0; t <= 1; t += 0.05) line.push(M(lerp(x1, x2, t), lerp(z1, z2, t)));
    dots(sg, line, '#000', R, 70, u * 1.1, u * 0.3);
  }
  sg.globalCompositeOperation = 'source-in'; sg.fillStyle = P.shade; sg.fillRect(0, 0, W, H);
  g.drawImage(sh, 0, 0);
  // 집 그림자: 창 아래 마당에 비스듬히 드리운 더 짙은 면
  const edge = []; for (let x = -10; x <= GW + 10; x += 0.25) edge.push(M(x, V.house + Math.sin(x * 1.3) * 0.03));
  fillR(g, [...edge, M(GW + 10, -8), M(-10, -8)], P.house, R, u * 0.6, u * 0.9);
  dots(g, edge, P.house, R, 300, u * 1.8, u * 0.45);
  dots(g, edge, P.near, R, 90, u * 0.9, u * 0.32);

  // 3. 그늘 위에도 붓 자국을 옅게
  brush(g, W, H, R, u, Math.round((W * H) / (u * u) / 40), 0.1);

  // 4. 자작나무들(먼 것부터): 밑동은 눈 속에 원근대로 묻히고, 줄기는 위로 갈수록(창에 가까울수록) 굵어진다
  for (const trunk of [...trunks].sort((a, b) => b.base[1] - a.base[1])) {
    const [bx, bz] = trunk.base, { front, x0, top, tx, tw2, w } = trunk;
    // 밑동 오른쪽(그늘 쪽)에 옅은 눈 패임
    const ring = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI * 0.55 + (i / 14) * Math.PI * 1.1; ring.push(M(bx + Math.cos(a) * trunk.tw * 0.93, bz + Math.sin(a) * trunk.tw * 0.72)); }
    fillR(g, ring, P.shade, R, u * 0.15, u * 0.4);
    // 줄기(밑변은 땅 위 반원을 따라 둥글게)
    fillR(g, [...front, [tx + tw2 / 2, top], [tx - tw2 / 2, top]], P.trunk, R, u * 0.15, u);
    fillR(g, [...front.slice(7), [tx + tw2 / 2, top], [tx + tw2 * 0.12, top]], P.trunkSh, R, u * 0.15, u);
    // 껍질 무늬: 짧은 가로 줄이 이쪽저쪽에서
    const by = front[6][1], n = Math.round(by / (u * 6.5));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.3 + R() * 0.5) / n, cx = lerp(x0, tx, t), ww = lerp(w, tw2, t), y = lerp(by - w * 0.6, top, t);
      const len = ww * (0.22 + R() * 0.28), left = i % 2 === 0, xs = left ? cx - ww / 2 : cx + ww / 2 - len, hh = Math.max(1.2, ww * 0.055);
      fillR(g, [[xs, y], [xs + len, y + hh * 0.3], [xs + len * 0.8, y + hh], [xs, y + hh * 0.8]], P.mark, R, hh * 0.4, len / 2);
    }
  }

  // 5. 흰 점 몇 무리(그늘 위에서 더 잘 보인다), 흩어진 점
  g.save(); g.shadowColor = 'rgba(235,245,255,.9)'; g.shadowBlur = u * 0.9;
  for (let i = 0; i < 6; i++) { const p = edge[(edge.length * (0.15 + R() * 0.7)) | 0]; spray(g, p[0], p[1] + u * 3, u * 3.2, 22, R, u * 0.2); }
  for (let i = 0; i < 90; i++) spray(g, R() * W, R() * H, u * 0.5, 1, R, u * 0.24);
  g.restore();

  // 6. 뿌연 흰 빛 두어 덩이(한 번만 흐리게)
  const hz = document.createElement('canvas'); hz.width = W; hz.height = H;
  const hg = hz.getContext('2d'); hg.fillStyle = P.haze;
  for (const [x, y, rx, ry] of [[0.8, 0.18, 0.16, 0.06], [0.2, 0.62, 0.14, 0.05], [0.55, 0.36, 0.1, 0.04], [0.38, 0.86, 0.18, 0.05], [0.92, 0.7, 0.1, 0.06]]) { hg.beginPath(); hg.ellipse(x * W, y * H, rx * W, ry * H, -0.35, 0, TAU); hg.fill(); }
  drawSoft(g, hz, 7 * u);

  grain(g, W, H, 7, 77);
}

// 유리에 서린 김: 창 전체 가장자리·귀퉁이로 갈수록 희뿌옇고, 칸마다 아래 가장자리와 귀퉁이에 조금 더 모이고, 얼룩은 고르지 않게.
// 작은 판에 그려 크게 늘이면 저절로 부드럽게 번진다. keep: 덜 서리게 둘 자리(흰 글자 둘레)
function fog(W, H, panes, keep, R, steam = []) {
  const k = 8, w = Math.ceil(W / k), h = Math.ceil(H / k), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), F = (a) => `rgba(${P.fog.join(',')},${(a * P.fogA).toFixed(3)})`;
  const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, F(a)); gr.addColorStop(1, F(0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  g.fillStyle = F(0.16); g.fillRect(0, 0, w, h);
  const D = Math.hypot(w, h) / 2, vg = g.createRadialGradient(w * 0.5, h * 0.46, D * 0.3, w * 0.5, h * 0.46, D * 1.02);
  vg.addColorStop(0, F(0.04)); vg.addColorStop(0.5, F(0.24)); vg.addColorStop(0.8, F(0.5)); vg.addColorStop(1, F(0.74));
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  for (const [x0, y0, pw0, ph0] of panes) {
    const x = x0 / k, y = y0 / k, pw = pw0 / k, ph = ph0 / k, m = Math.min(pw, ph);
    const lg = g.createLinearGradient(0, y + ph, 0, y + ph - m * 0.44); lg.addColorStop(0, F(0.42)); lg.addColorStop(1, F(0));
    g.fillStyle = lg; g.fillRect(x, y + ph - m * 0.44, pw, m * 0.44);
    for (const [cx, cy] of [[x, y], [x + pw, y], [x, y + ph], [x + pw, y + ph]]) blob(cx, cy, m * 0.38, 0.34);
  }
  for (let i = 0; i < 64; i++) blob(R() * w, R() * h, (0.05 + R() * 0.14) * Math.min(w, h), 0.06 + R() * 0.1);
  // 낙서하는 칸: 김이 더 두껍게(손가락으로 닦으면 자국이 잘 보이게)
  for (const [x0, y0, pw0, ph0] of steam) {
    const x = x0 / k, y = y0 / k, pw = pw0 / k, ph = ph0 / k;
    g.fillStyle = F(0.32); g.fillRect(x, y, pw, ph);
    for (let i = 0; i < 10; i++) blob(x + R() * pw, y + R() * ph, (0.2 + R() * 0.3) * Math.min(pw, ph), 0.08 + R() * 0.08);
  }
  g.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, bw, bh] of keep) {
    const r = (Math.max(bw, bh) / k) * 1.1, cx = (x0 + bw / 2) / k, cy = (y0 + bh / 2) / k, gr = g.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
    gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  return c;
}

/** 창틀: panes는 유리 칸들(캔버스 픽셀), bar는 창살 굵기, keep은 김이 덜 서릴 자리, steam은 김이 더 서릴 칸 */
export function paintFrame(c, s, panes, bar, keep = [], steam = []) {
  const g = c.getContext('2d'), W = c.width, H = c.height, R = rng(31);
  g.clearRect(0, 0, W, H);
  const amp = Math.max(1, bar * 0.14), step = Math.max(3, bar * 0.7);
  g.fillStyle = P.frame; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y, w, h] of panes) fillR(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], '#000', R, amp, step);
  g.globalCompositeOperation = 'source-over';
  // 창살 그늘: 유리 칸 위·왼쪽에 붙은 납작한 띠 하나씩(창틀이 또렷하게 조금 넓고 짙게)
  for (const [x, y, w, h] of panes) {
    const t = bar * 0.52;
    fillR(g, [[x - t, y - t], [x + w, y - t], [x + w, y], [x - t, y]], P.frameSh, R, amp * 0.7, step);
    fillR(g, [[x - t, y], [x, y], [x, y + h], [x - t, y + h]], P.frameSh, R, amp * 0.7, step);
  }
  grain(g, W, H, 6, 5);
  // 유리 칸(뚫린 자리)에만 김을 깐다
  g.globalCompositeOperation = 'destination-over'; g.imageSmoothingQuality = 'high';
  g.drawImage(fog(W, H, panes, keep, rng(41), steam), 0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
}

/* ── 창밖에 내리는 눈(창틀 뒤) ── */
export function makeFall(W, H, s) {
  const R = rng(99), list = [];
  const n = Math.round((W * H) / (s * s) / 4400);
  for (let i = 0; i < n; i++) {
    const d = R(), near = d > 0.95, mid = d > 0.66;
    list.push({
      x: R() * W, y: R() * H, near,
      r: (near ? 3 + R() * 3 : mid ? 1.4 + R() * 1.1 : 0.7 + R() * 0.8) * s,
      v: (near ? 58 + R() * 28 : mid ? 30 + R() * 16 : 13 + R() * 10) * s,
      sw: (5 + R() * 14) * s, f: 0.35 + R() * 0.8, ph: R() * TAU,
    });
  }
  return list;
}

export function paintFall(g, W, H, s, list, t, dt) {
  g.clearRect(0, 0, W, H);
  const wind = -8 * s;
  for (const f of list) {
    f.y += f.v * dt; f.x += wind * dt * (f.v / (40 * s));
    if (f.y > H + 12 * s) { f.y = -12 * s; f.x = Math.random() * (W + 60 * s); }
    if (f.x < -14 * s) f.x += W + 28 * s;
    const x = f.x + Math.sin(t * f.f + f.ph) * f.sw;
    if (f.near) {
      const gr = g.createRadialGradient(x, f.y, 0, x, f.y, f.r);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
    } else {
      g.fillStyle = P.flakeSh; g.beginPath(); g.arc(x, f.y + 0.6 * s, f.r + 0.6 * s, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.97)';
    }
    g.beginPath(); g.arc(x, f.y, f.r, 0, TAU); g.fill();
  }
}

/* ── 반짝이: 사용자가 준 그림처럼 가는 선 하나로 그린 작은 것들. 더하기(가운데가 조금 굵고 끝은 가늘게, 세로가 조금 길다),
   가운데 동그라미가 걸린 더하기, 작은 동그라미, 아주 작은 점. 빛무리 없이 얇고 또렷하게, 글자 덩어리 둘레에 흩어져 천천히 깜빡인다.
   밝은 눈 위엔 파란 선, 어두운 그늘 위엔 흰 선 ── */
const INK = '#5a74ab';

/** 반짝이 자리. boxes: 글자 덩어리 자리(캔버스 픽셀) [x, y, w, h, 개수] — 그 둘레에 가까울수록 촘촘히, 몇 개는 화면에 흩는다(글자 위는 피해서).
 *  ok(x, y, r): 유리 위에 반지름 r만큼 다 들어오는지(창살·화면 끝에 걸치지 않게) */
export function makeSparks(W, H, s, boxes, dark = () => false, ok = () => true) {
  const R = rng(7), list = [], m0 = 12 * s;
  const near = (x, y, d) => list.some((q) => Math.hypot(q.x - x, q.y - y) < d);
  const free = (x, y) => !boxes.some(([bx, by, bw, bh]) => x > bx - m0 && x < bx + bw + m0 && y > by - m0 && y < by + bh + m0);
  // 화면에 흩는 것들은 글자 덩어리 둘레를 넓게 비운다(둘레가 지저분해 보이지 않게)
  const m1 = 120 * s, clear = (x, y) => !boxes.some(([bx, by, bw, bh]) => x > bx - m1 && x < bx + bw + m1 && y > by - m1 && y < by + bh + m1);
  const pick = () => { const r = R(); return r < 0.42 ? 'dot' : r < 0.78 ? 'plus' : r < 0.86 ? 'cross' : r < 0.95 ? 'ring' : 'pair'; };
  const size = (k) => s * (k === 'dot' ? 0.6 + R() * 1 : k === 'ring' ? 2 + R() * 2.6 : k === 'cross' ? 4 + R() * 3.5 : 2.6 + Math.pow(R(), 2) * 8);
  const put = (k, x, y, z, a) => list.push({ k, x: Math.round(x), y: Math.round(y), z, a, w: dark(x, y), f: 0.35 + R() * 1.1, ph: R() * TAU, tw: R() < 0.6 });
  for (const [bx, by, bw, bh, n] of boxes) {
    const cx = bx + bw / 2, cy = by + bh / 2;
    for (let i = 0, got = 0, N = Math.round(n * 3.4); got < N && i < N * 12; i++) {
      // 글자 덩어리 가장자리에서 가까울수록 촘촘하게
      const ang = R() * TAU, d = (6 + Math.pow(R(), 1.5) * 130) * s, ex = Math.cos(ang), ey = Math.sin(ang);
      const t = Math.min(Math.abs(ex) > 1e-3 ? bw / 2 / Math.abs(ex) : 1e9, Math.abs(ey) > 1e-3 ? bh / 2 / Math.abs(ey) : 1e9);
      const x = cx + ex * (t + d), y = cy + ey * (t + d), k = pick(), z = size(k);
      if (!free(x, y) || !ok(x, y, z + 2 * s) || near(x, y, (k === 'dot' ? 5 : 9) * s)) continue;
      put(k, x, y, z, 0.45 + R() * 0.5); got++;
    }
  }
  const area = (W * H) / (s * s);
  for (let i = 0; i < area / 9000; i++) {
    const x = R() * W, y = R() * H, k = R() < 0.65 ? 'dot' : R() < 0.85 ? 'plus' : 'ring', z = size(k);
    if (clear(x, y) && ok(x, y, z + 2 * s) && !near(x, y, 14 * s)) put(k, x, y, z * 0.85, 0.3 + R() * 0.4);
  }
  return list;
}

// 가운데가 조금 굵고 끝으로 가늘어지는 더하기
function plus(g, x, y, z, s) {
  g.lineWidth = 0.7 * s; g.beginPath(); g.moveTo(x - z, y); g.lineTo(x + z, y); g.moveTo(x, y - z * 1.15); g.lineTo(x, y + z * 1.15); g.stroke();
  if (z > 4 * s) { g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(x - z * 0.45, y); g.lineTo(x + z * 0.45, y); g.moveTo(x, y - z * 0.5); g.lineTo(x, y + z * 0.5); g.stroke(); }
}
export function paintSparks(g, W, H, s, list, t) {
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  for (const p of list) {
    const c = p.w ? '#fff' : INK, { x, y, z } = p;
    g.globalAlpha = p.a * (p.tw ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * p.f + p.ph)) : 1);
    g.strokeStyle = g.fillStyle = c;
    if (p.k === 'dot') { g.beginPath(); g.arc(x, y, z, 0, TAU); g.fill(); }
    else if (p.k === 'plus') plus(g, x, y, z, s);
    else if (p.k === 'cross') { plus(g, x, y, z, s); g.lineWidth = 0.8 * s; g.beginPath(); g.arc(x, y, z * 0.42, 0, TAU); g.stroke(); }
    else if (p.k === 'ring') { g.lineWidth = 0.8 * s; g.beginPath(); g.arc(x, y, z, 0, TAU); g.stroke(); }
    else if (p.k === 'pair') { plus(g, x, y, z, s); plus(g, x + z * 1.5, y - z * 0.3, z * 0.7, s); }
  }
  g.globalAlpha = 1;
}

/* ── 유리 꾸밈: 사용자가 준 그림처럼 작은 흰 별을 줄줄이 박아 쓴 필기체 글씨, 흩어진 흰 별,
   가는 네 갈래 반짝임, 음표, 괄호 친 기울임 글씨, 그리고 군데군데 망점으로 찍은 네 갈래 별. 색은 홈 팔레트 ── */
function star5(g, x, y, r, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
// 망점 네 갈래 별 한 장: 비스듬한 격자의 점이 가운데로 갈수록 커져 한 덩이가 되고, 끝으로 갈수록 잘아진다
function toneStar(R, col) {
  const n = Math.ceil(R * 2.8), c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), h = n / 2, sp = Math.max(2.2, R / 6.5);
  g.fillStyle = col;
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    const x = (i - j) * sp * 0.7071, y = (i + j) * sp * 0.7071;
    const f = Math.pow(Math.abs(x) / R, 0.55) + Math.pow(Math.abs(y) / (R * 1.3), 0.55);
    const v = Math.min(1, Math.max(0, (1.15 - f) / 0.95)); if (v <= 0.02) continue;
    g.beginPath(); g.arc(h + x, h + y, sp * 0.62 * Math.pow(v, 0.85), 0, TAU); g.fill();
  }
  return c;
}
// 필기체 글씨 획을 따라 작은 별을 박을 자리(글씨 판 좌표). 획 안을 고르게 띄엄띄엄 채우면 가는 획은 별 한 줄이 된다
function scriptDots(text, F, font, gap) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `${F}px ${font}`;
  const tw = Math.ceil(g.measureText(text).width + F * 0.6), th = Math.ceil(F * 1.7);
  c.width = tw; c.height = th;
  g.font = `${F}px ${font}`; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = F * 0.012; g.strokeText(text, F * 0.3, th / 2); g.fillText(text, F * 0.3, th / 2);
  const d = g.getImageData(0, 0, tw, th).data, A = (x, y) => d[(y * tw + x) * 4 + 3] > 140;
  const edge = [];
  for (let y = 1; y < th - 1; y++) for (let x = 1; x < tw - 1; x++) if (A(x, y)) edge.push([x, y]);
  // 고르게 띄엄띄엄(격자 칸마다 이웃과 gap보다 가까우면 버린다)
  const R = rng(5), cell = new Map(), key = (x, y) => `${Math.floor(x / gap)},${Math.floor(y / gap)}`, out = [];
  for (let i = edge.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [edge[i], edge[j]] = [edge[j], edge[i]]; }
  for (const [x, y] of edge) {
    const gx = Math.floor(x / gap), gy = Math.floor(y / gap); let ok = true;
    for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (const [px, py] of cell.get(`${gx + a},${gy + b}`) || []) if (Math.hypot(px - x, py - y) < gap) { ok = false; break; }
    if (!ok) continue;
    const k = key(x, y); (cell.get(k) || cell.set(k, []).get(k)).push([x, y]); out.push([x, y]);
  }
  return { pts: out, tw, th };
}

/** 눈밭 한가운데 아주 크게 하나, 작은 흰 별로 박은 필기체 "path to arctic"과 그 아래 괄호 친 기울임 글씨.
 *  완전 하양 그대로라 밝은 눈 위에선 보일 듯 말 듯. 휴대폰처럼 세로 화면에선 글줄을 세로로 세운다 */
export function paintScript(c, s, font) {
  const g = c.getContext('2d'), W = c.width, H = c.height, tall = W < H * 0.95, R = rng(77);
  const along = tall ? H : W, across = tall ? W : H;
  const m = document.createElement('canvas').getContext('2d'); m.font = `100px "${font}"`;
  const F = Math.min(along * 1.04 / (m.measureText('path to arctic').width / 100), across * 0.56);
  const rs = Math.max(1.4 * s, F * 0.017), { pts, tw, th } = scriptDots('path to arctic', F, `"${font}"`, rs * 2.3);
  const x0 = (along - tw) / 2, y0 = across * 0.46 - th / 2;
  // 그늘 위에선 흰 별이 도드라지니, 어디서나 밝은 눈 위만큼만 보이게 옅게
  const px = g.getImageData(0, 0, W, H).data;
  const faint = (u, v) => { const [x, y] = tall ? [v, H - u] : [u, v]; if (x < 0 || y < 0 || x >= W || y >= H) return 0; const i = ((y | 0) * W + (x | 0)) * 4; return Math.min(1, P.script / Math.max(1, 255 - (px[i] + px[i + 1] + px[i + 2]) / 3)); };
  g.save();
  if (tall) { g.translate(0, H); g.rotate(-Math.PI / 2); }
  g.fillStyle = '#fff';
  for (const [x, y] of pts) { const a = faint(x0 + x, y0 + y); if (!a) continue; g.globalAlpha = a; star5(g, x0 + x, y0 + y, rs * (0.85 + R() * 0.5), -Math.PI / 2 + (R() - 0.5) * 0.6); g.fill(); }
  g.font = `italic ${Math.round(Math.max(14 * s, F * 0.11))}px "Instrument Serif", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.globalAlpha = P.sub; g.fillText('( ninety degrees north )', along / 2, across * 0.46 + F * 0.72);
  g.restore();
}

/** 유리 꾸밈 한 판(움직이지 않는 것)과 반짝이는 것들. glass: 유리 칸들, boxes: 글자 덩어리(우표, 노래),
 *  dark(x, y): 그늘 위인지. 우표·노래 둘레는 넓게 비운다 */
export function makeDeco(W, H, s, glass, boxes, dark) {
  const R = rng(31), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), tall = W < H * 0.95, live = [];
  const away = (x, y, m) => !boxes.some(([bx, by, bw, bh], i) => { const k = m + 150 * s; return x > bx - k && x < bx + bw + k && y > by - k && y < by + bh + k; });
  const on = (x, y, r) => glass.some(([gx, gy, gw, gh]) => x - r > gx && x + r < gx + gw && y - r > gy && y + r < gy + gh);
  const white = (fn) => { g.save(); g.fillStyle = g.strokeStyle = '#fff'; g.shadowColor = P.whiteSh; g.shadowBlur = 1.6 * s; g.shadowOffsetY = 0.6 * s; fn(); g.restore(); };
  // 흩어진 작은 흰 별, 음표(노래 둘레), 망점 별 — 유리 위 빈자리에
  const spot = (r, m, tries = 40) => { for (let i = 0; i < tries; i++) { const x = R() * W, y = R() * H; if (on(x, y, r) && away(x, y, m)) return [x, y]; } return null; };
  white(() => { for (let i = 0; i < (tall ? 9 : 16); i++) { const p = spot(6 * s, 14 * s); if (p) { star5(g, p[0], p[1], (2.6 + R() * 3.6) * s, -Math.PI / 2 + (R() - 0.5) * 0.7); g.fill(); } } });
  const pl = boxes[1];
  if (pl) white(() => {
    for (const [fx, fy, k] of [[1.04, -0.32, 1], [0.66, -0.55, 0.8]]) {
      const x = pl[0] + pl[2] * fx, y = pl[1] + pl[3] * fy, z = 15 * s * k; if (!on(x, y, z)) continue;
      g.lineWidth = 0.9 * s; g.beginPath(); g.ellipse(x, y, z * 0.26, z * 0.19, -0.4, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(x + z * 0.24, y - z * 0.04); g.lineTo(x + z * 0.24, y - z); g.quadraticCurveTo(x + z * 0.36, y - z * 0.62, x + z * 0.62, y - z * 0.6); g.stroke();
    }
  });
  const tone = (R0) => [toneStar(R0, 'rgba(106,134,195,.78)'), toneStar(R0, 'rgba(255,255,255,.9)')];
  const big = tone(30 * s), small = tone(15 * s);
  const putTone = (x, y, t) => { const sp = t[dark(x, y) ? 1 : 0]; g.drawImage(sp, x - sp.width / 2, y - sp.height / 2); };
  for (let i = 0; i < (tall ? 2 : 3); i++) { const p = spot(40 * s, 130 * s); if (p) putTone(p[0], p[1], i ? small : big); }
  // 3. 가는 네 갈래 반짝임 몇 개 더
  for (let i = 0; i < (tall ? 3 : 5); i++) { const p = spot(10 * s, 18 * s); if (p) live.push({ k: 'flare', x: p[0], y: p[1], z: (6 + R() * 8) * s, f: 0.4 + R() * 0.8, ph: R() * TAU }); }
  return { bg: c, live };
}
// 가는 네 갈래 반짝임(세로가 길다): 흰 선에 아주 옅은 파란 그늘
export function paintDeco(g, s, deco, t) {
  if (!deco) return;
  g.drawImage(deco.bg, 0, 0);
  g.save(); g.fillStyle = '#fff'; g.shadowColor = P.whiteSh; g.shadowBlur = 1.5 * s;
  for (const p of deco.live) {
    const k = 0.5 + 0.5 * Math.sin(t * p.f + p.ph), z = p.z * (0.55 + 0.45 * k), w = 0.9 * s;
    g.globalAlpha = 0.35 + 0.65 * k;
    g.beginPath();
    g.moveTo(p.x, p.y - z * 1.3); g.quadraticCurveTo(p.x + w, p.y - w, p.x + z, p.y); g.quadraticCurveTo(p.x + w, p.y + w, p.x, p.y + z * 1.3);
    g.quadraticCurveTo(p.x - w, p.y + w, p.x - z, p.y); g.quadraticCurveTo(p.x - w, p.y - w, p.x, p.y - z * 1.3); g.fill();
  }
  g.restore();
}
