// 우표 그림(176×208). 전에 사용자가 예쁘다고 한 우표 그대로(흰 톱니 테, 큰 흰 글자, 흰 눈 점)에 색만 홈 팔레트로:
// 바탕은 홈 그늘의 파르스름한 파랑, 짙은 것은 강아지 털·껍질 무늬의 남색, 밝은 것은 홈 눈빛.
// flake 큰 눈송이, cabin 불 켜진 오두막, dogs 엎드린 두 마리(위에서 본 모습), house 눈 덮인 흰 집, paws 발자국 두 줄, moon 초승달
import { dogFrame } from './dogs.js';

const TAU = Math.PI * 2;
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

function snow(g, W, H, R, n, u) {
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = R() * H, r = (0.7 + Math.pow(R(), 3) * 3.4) * u;
    g.save(); if (r > 2.6 * u) g.filter = `blur(${0.7 * u}px)`; g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
  }
}
function ground(g, W, H, y, R, u, col = '#f7f9fd') {
  g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W + 6 * u; x += 6 * u) g.lineTo(x, y + Math.sin(x / (17 * u)) * 2.4 * u + R() * 1.6 * u);
  g.lineTo(W, H); g.fill();
}
function grain(g, W, H, amt) {
  const img = g.getImageData(0, 0, W, H), d = img.data, N = rng(9);
  for (let i = 0; i < d.length; i += 4) { const n = (N() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}

export function paintStamp(c, kind) {
  const g = c.getContext('2d'), W = c.width, H = c.height, u = W / 176, R = rng(kind.length * 97 + 11);
  const deep = kind === 'cabin' || kind === 'moon';
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, deep ? '#6a86c3' : '#a3b6e0'); gr.addColorStop(1, deep ? '#7f98cf' : '#7f98cf');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);

  if (kind === 'flake') {
    g.save(); g.translate(W / 2, H * 0.58); g.strokeStyle = '#fff'; g.lineWidth = 3.2 * u; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -50 * u);
      g.moveTo(0, -30 * u); g.lineTo(-11 * u, -41 * u); g.moveTo(0, -30 * u); g.lineTo(11 * u, -41 * u);
      g.moveTo(0, -16 * u); g.lineTo(-7 * u, -23 * u); g.moveTo(0, -16 * u); g.lineTo(7 * u, -23 * u); g.stroke();
    }
    g.restore();
    snow(g, W, H, R, 50, u);
  } else if (kind === 'cabin') {
    const hy = 146 * u;
    ground(g, W, H, hy, R, u, '#eef2f9');
    const bx = 58 * u, by = hy + 2 * u, cw = 62 * u, ch = 32 * u;
    g.fillStyle = '#2b4a84'; g.fillRect(bx, by - ch, cw, ch);
    g.beginPath(); g.moveTo(bx - 6 * u, by - ch + 1); g.lineTo(bx + cw / 2, by - ch - 24 * u); g.lineTo(bx + cw + 6 * u, by - ch + 1); g.fillStyle = '#243f74'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - 6 * u, by - ch + 1); g.lineTo(bx + cw / 2, by - ch - 24 * u); g.lineTo(bx + cw + 6 * u, by - ch + 1); g.stroke();
    const gl = g.createRadialGradient(bx + 18 * u, by - 18 * u, 0, bx + 18 * u, by - 18 * u, 30 * u); gl.addColorStop(0, 'rgba(236,245,255,.55)'); gl.addColorStop(1, 'rgba(236,245,255,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = '#eef5ff'; g.fillRect(bx + 12 * u, by - 23 * u, 11 * u, 11 * u);
    g.fillStyle = '#2b4a84'; g.fillRect(bx + 17 * u, by - 23 * u, 1.2 * u, 11 * u);
    g.fillStyle = '#1e3666'; g.fillRect(bx + 38 * u, by - 20 * u, 10 * u, 20 * u);
    snow(g, W, H, R, 70, u);
  } else if (kind === 'dogs') {
    // 눈밭에 엎드린 두 마리(위에서 본 모습), 머리는 아래로
    ground(g, W, H, 58 * u, R, u, '#eef2f9');
    for (const [kind2, x, y, a, k] of [['husky', 62, 128, 1.9, 0.86], ['shiba', 132, 158, 1.35, 0.86]]) {
      const f = dogFrame(kind2, false, 2, 1);
      g.save(); g.translate(x * u, y * u); g.rotate(a); g.scale((k * u) / f.k, (k * u) / f.k); g.drawImage(f.c, -f.ax, -f.ay); g.restore();
    }
    snow(g, W, H, R, 40, u);
  } else if (kind === 'house') {
    const fx = 34 * u, fy = 128 * u, fw = 74 * u, ry = 34 * u, sw = 48 * u, fh = 52 * u;
    g.fillStyle = '#c5d2ea'; g.beginPath(); g.moveTo(fx + fw, fy); g.lineTo(fx + fw + sw, fy - 4 * u); g.lineTo(fx + fw + sw, fy + fh - 2 * u); g.lineTo(fx + fw, fy + fh); g.fill();
    g.fillStyle = '#f7f9fd'; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + fw / 2, fy - ry); g.lineTo(fx + fw, fy); g.lineTo(fx + fw, fy + fh); g.lineTo(fx, fy + fh); g.fill();
    g.strokeStyle = 'rgba(90,116,171,.22)'; g.lineWidth = 0.8 * u;
    for (let y = fy - ry + 12 * u; y < fy + fh; y += 5 * u) { g.beginPath(); g.moveTo(fx + 2 * u, y); g.lineTo(fx + fw - 2 * u, y); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(fx + fw / 2 - 2 * u, fy - ry - 4 * u); g.lineTo(fx + fw / 2 + sw, fy - ry - 8 * u); g.lineTo(fx + fw + sw + 7 * u, fy - 2 * u); g.lineTo(fx + fw + 3 * u, fy + 5 * u); g.closePath(); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 6 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx - 5 * u, fy + 3 * u); g.lineTo(fx + fw / 2 - 1 * u, fy - ry - 2 * u); g.lineTo(fx + fw + 4 * u, fy + 4 * u); g.stroke();
    const win = (x, y, w, h) => { g.fillStyle = '#5a74ab'; g.fillRect(x, y, w, h); g.strokeStyle = '#f7f9fd'; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke(); };
    win(fx + 10 * u, fy + 12 * u, 14 * u, 18 * u); win(fx + fw - 24 * u, fy + 12 * u, 14 * u, 18 * u);
    win(fx + fw + 10 * u, fy + 12 * u, 11 * u, 17 * u); win(fx + fw + 28 * u, fy + 11 * u, 11 * u, 17 * u);
    ground(g, W, H, fy + fh - 4 * u, R, u);
    snow(g, W, H, R, 60, u);
  } else if (kind === 'paws') {
    const hy = 120 * u;
    ground(g, W, H, hy, R, u, '#eef2f9');
    const vx = 104 * u, vy = hy + 4 * u;
    for (const [off, k, n0] of [[-9, 1, 0], [9, 0.55, 1]]) {
      for (let i = 0; i < 14; i++) {
        const z = 1 + i * (k < 1 ? 0.32 : 0.55), x = vx + (off * 4.6 * u + (i % 2 ? 1 : -1) * 3 * u * k) / z, y = vy + ((H - vy) * 0.95) / z;
        if (y < vy + 2 * u) break;
        const sc = (9 * u * k) / z;
        g.save(); g.translate(x, y); g.scale(sc, sc * 0.55); g.fillStyle = n0 ? '#93abd9' : '#7f98cf';
        g.beginPath(); g.ellipse(0, 0.16, 0.31, 0.25, 0, 0, TAU); g.fill();
        for (const [px, py] of [[-0.35, -0.12], [-0.12, -0.34], [0.12, -0.34], [0.35, -0.12]]) { g.beginPath(); g.ellipse(px, py, 0.1, 0.14, 0, 0, TAU); g.fill(); }
        g.restore();
      }
    }
    snow(g, W, H, R, 55, u);
  } else if (kind === 'moon') {
    // 초승달과 옅은 구름
    const gl = g.createRadialGradient(106 * u, 108 * u, 0, 106 * u, 108 * u, 60 * u); gl.addColorStop(0, 'rgba(236,245,255,.45)'); gl.addColorStop(1, 'rgba(236,245,255,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f7f9fd';
    g.beginPath(); g.arc(104 * u, 112 * u, 34 * u, Math.PI * 0.3, Math.PI * 1.7); g.arc(118 * u, 104 * u, 30 * u, Math.PI * 1.62, Math.PI * 0.38, true); g.fill();
    g.fillStyle = 'rgba(238,242,249,.4)';
    for (const [x, y, rx, ry] of [[52, 168, 46, 10], [120, 182, 54, 9], [86, 190, 40, 7]]) { g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, -0.1, 0, TAU); g.fill(); }
    snow(g, W, H, R, 45, u);
  }
  grain(g, W, H, 20);
}
