export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dots = (d) => String(d || '').replaceAll('-', '. ');
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 사생활 보호 모드 */ } },
};
export const safeUrl = (u) => (/^\s*(javascript|vbscript|data:text)/i.test(u || '') ? '#' : u || '#');

/* 남의 HTML을 붙여 넣어도 스크립트는 돌지 않게 걸러 낸다.
   걸러 낸 글을 다시 읽으면 모양이 바뀌며 코드가 살아나는 수법이 있어서, 더 바뀌지 않을 때까지 되풀이한다. */
const DROP = 'script,object,embed,applet,base,meta,math,noscript,template,noembed,noframes,xmp,plaintext,foreignObject,link:not([rel="stylesheet"])';
const SRC = /^(href|src|action|formaction|xlink:href|data|poster|background|ping)$/i;
function once(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(DROP).forEach((e) => e.remove());
  doc.querySelectorAll('*').forEach((e) => {
    for (const a of [...e.attributes]) {
      const v = a.value.replace(/[\s\u0000-\u001f]/g, '');
      if (/^on/i.test(a.name) || a.name === 'srcdoc' || a.name === 'attributename') e.removeAttribute(a.name);
      else if (SRC.test(a.name) && /^(javascript|vbscript|data:(?!image\/(png|jpe?g|gif|webp|avif|svg\+xml)|audio\/|video\/))/i.test(v)) e.removeAttribute(a.name);
    }
    if (e.tagName === 'IFRAME' && !/^https:\/\//i.test(e.getAttribute('src') || '')) e.remove();
    if (e.tagName === 'A' && e.getAttribute('target') === '_blank') e.setAttribute('rel', 'noopener noreferrer');
  });
  return [...doc.head.querySelectorAll('style,link')].map((x) => x.outerHTML).join('') + doc.body.innerHTML;
}
export function clean(html) {
  let cur = String(html || '');
  for (let i = 0; i < 8; i++) { const next = once(cur); if (next === cur) return next; cur = next; }
  return esc(cur); // 끝내 안정되지 않는 글은 글자로만 보여 준다
}

const PROSE = `
:host{display:block;color:var(--text,#1b1d1e);font:400 17px/1.85 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;letter-spacing:var(--ls,normal);word-break:keep-all;overflow-wrap:anywhere}
*{box-sizing:border-box}
img,video{max-width:100%;height:auto}
img{-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
iframe{max-width:100%;border:0}
`;
const PROSE_WRITE = `
p,ul,ol,blockquote,figure,details,pre,table,iframe{margin:0 0 1.25em}
h2{font-size:26px;font-weight:700;line-height:1.4;margin:2em 0 .6em}
ul,ol{padding-left:1.4em}
h3{font-size:19px;font-weight:700;margin:1.8em 0 .5em}
a{color:inherit;text-underline-offset:4px;text-decoration-thickness:1px}
blockquote{padding:0 0 0 22px;border-left:1px solid var(--ink,#0b0c0d);font-size:18px;font-weight:500;line-height:1.8}
blockquote p{margin:0}
hr{border:0;height:9px;margin:2.6em auto;width:104px;background:radial-gradient(circle at 4.5px 4.5px,var(--ink,#0b0c0d) 3.2px,transparent 3.7px) 0 0/19px 9px}
details{border-top:1px solid var(--ink,#0b0c0d);border-bottom:1px solid var(--ink,#0b0c0d);padding:0}
summary{cursor:pointer;padding:12px 0;font-weight:700;list-style:none;display:flex;justify-content:space-between;gap:16px}
summary::-webkit-details-marker{display:none}
summary::after{content:"↘";font-weight:400}
details[open] summary::after{content:"↖"}
figure{margin-left:0;margin-right:0}figcaption{font-size:14px;color:var(--mid,#555b5d);margin-top:8px}
code{font-size:.9em;background:var(--code,#cfd3d4);padding:.1em .35em}
pre{background:#0b0c0d;color:#eceeed;padding:18px 20px;overflow:auto;font-size:14px;line-height:1.7}pre code{background:none;padding:0}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid var(--line,#9aa1a3);padding:8px 10px 8px 0;text-align:left;vertical-align:top}
iframe[src*="youtube"]{width:100%;aspect-ratio:16/9;height:auto}
img{display:block}
`;
/* 글 본문은 그림자 DOM 안에 그려서, 붙여 넣은 HTML과 홈의 디자인이 서로 건드리지 않는다 */
export function renderPost(host, html, mode) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${PROSE}${mode === 'html' ? '' : PROSE_WRITE}</style>${clean(html)}`;
  return root;
}
