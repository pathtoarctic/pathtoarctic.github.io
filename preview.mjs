// 미리보기: 이 폴더에서 `node preview.mjs`를 실행하면 http://localhost:4174 에서 열려요.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 4174;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
http.createServer(async (q, s) => {
  try {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^([/\\]|\.\.)+/, '');
    const f = join(root, p || 'index.html');
    const b = await readFile(f);
    const t = type[extname(f).toLowerCase()] || 'application/octet-stream';
    const h = { 'content-type': /text|json|javascript|svg/.test(t) ? t + ';charset=utf-8' : t, 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    // 깃허브 페이지처럼 부분 받기(Range)를 들어준다. 이게 없으면 소리를 앞으로 되돌려 읽지 못해 빗소리가 멈춘다
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
    if (m && (m[1] || m[2])) {
      const a = m[1] ? +m[1] : Math.max(0, b.length - +m[2]), e = m[1] && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1;
      if (a > e || a >= b.length) { s.writeHead(416, { 'content-range': `bytes */${b.length}` }); s.end(); return; }
      s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${e}/${b.length}`, 'content-length': e - a + 1 }); s.end(b.subarray(a, e + 1)); return;
    }
    s.writeHead(200, { ...h, 'content-length': b.length }); s.end(b);
  } catch { s.writeHead(404, { 'content-type': 'text/plain;charset=utf-8' }); s.end('없는 파일이에요'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
