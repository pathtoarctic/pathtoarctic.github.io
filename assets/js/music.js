// 왼쪽 아래 노래 막대: content/site.json의 music 목록을 차례로 튼다.
// mp3(src)는 <audio>로, 유튜브 곡(youtube: 영상 id)은 화면 밖에 숨긴 유튜브 플레이어로 소리만(영상은 안 보인다).
// ▶ 재생·멈춤, ◂ ▸ 이전·다음 곡, 가는 선을 누르면 그 자리로. 곡이 끝나면 다음 곡(마지막 다음은 처음).
// 유튜브에서 퍼 가기를 막아 둔 곡은 틀 수 없어서 다음 곡으로 넘어간다.
import { $ } from './util.js';

const fmt = (s) => (!isFinite(s) || s < 0 ? '0:00' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'));

export function mountMusic() {
  const el = $('.player'); if (!el) return;
  const go = $('.pl-go', el), tt = $('.pl-t', el), ar = $('.pl-a', el), line = $('.pl-line', el), bar = $('.pl-line i', el), time = $('.pl-time', el);
  const audio = new Audio(); audio.preload = 'none';
  let list = [], i = 0, playing = false, fresh = true, yt = null, ytReady = null, tick = 0;
  const cur = () => list[i];

  function show() { const t = cur(); tt.textContent = t.title; ar.textContent = t.artist || ''; bar.style.width = '0%'; time.textContent = '0:00'; }
  function state(p) { playing = p; go.textContent = p ? '❚❚' : '▶'; go.setAttribute('aria-label', p ? '멈춤' : '재생'); clearInterval(tick); if (p) tick = setInterval(progress, 250); }
  const pos = () => (cur().youtube ? (yt?.getCurrentTime ? [yt.getCurrentTime() || 0, yt.getDuration() || 0] : [0, 0]) : [audio.currentTime || 0, audio.duration || 0]);
  function progress() { const [t, d] = pos(); bar.style.width = d ? Math.min(100, (t / d) * 100).toFixed(2) + '%' : '0%'; time.textContent = fmt(t); }

  // 유튜브 플레이어는 처음 쓸 때 한 번만 만든다(화면 밖, 200×200)
  function loadYT() {
    return (ytReady ||= new Promise((ok) => {
      const box = document.createElement('div'), holder = document.createElement('div');
      box.className = 'pl-yt'; box.setAttribute('aria-hidden', 'true'); box.append(holder); document.body.append(box);
      const before = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        before?.();
        const p = new YT.Player(holder, {
          width: 200, height: 200, playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0 },
          events: {
            onReady: () => { yt = p; ok(p); },
            onStateChange: (e) => { if (!cur().youtube) return; if (e.data === YT.PlayerState.ENDED) next(); else if (e.data === YT.PlayerState.PLAYING) state(true); },
            onError: () => { if (cur().youtube) next(); },
          },
        });
      };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
    }));
  }

  async function play() {
    const t = cur(); state(true);
    if (t.youtube) {
      audio.pause();
      const p = await loadYT(); if (cur() !== t || !playing) return;
      if (fresh) { fresh = false; p.loadVideoById(t.youtube); } else p.playVideo();
    } else {
      yt?.pauseVideo?.();
      if (fresh) { fresh = false; audio.src = t.src; }
      audio.play().catch(() => { if (cur() === t) state(false); });
    }
  }
  function pause() { if (cur().youtube) yt?.pauseVideo?.(); else audio.pause(); state(false); progress(); }
  function to(n, keep = playing) {
    if (cur().youtube) yt?.stopVideo?.(); else audio.pause();
    i = (n + list.length) % list.length; fresh = true; show();
    if (keep) play(); else state(false);
  }
  const next = () => to(i + 1, true);

  go.addEventListener('click', () => (playing ? pause() : play()));
  $('.pl-prev', el)?.addEventListener('click', () => to(i - 1));
  $('.pl-next', el)?.addEventListener('click', () => to(i + 1));
  audio.addEventListener('ended', () => { if (!cur().youtube) next(); });
  audio.addEventListener('error', () => { if (!cur().youtube && playing) next(); });
  // 선을 누르면 그 자리로
  line.addEventListener('click', (e) => {
    const [, d] = pos(); if (!d) return;
    const r = line.getBoundingClientRect(), at = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d;
    if (cur().youtube) yt?.seekTo?.(at, true); else audio.currentTime = at;
    progress();
  });

  // 화면을 처음 누르면 노래가 흐른다(브라우저는 누르기 전엔 소리를 못 내게 한다). 한 번만, 재생 칸을 먼저 만졌으면 그대로 둔다
  // 아이폰은 빈 곳을 누르면 click을 안 보내서 손가락을 뗀 순간(touchend·pointerup)에 받는다
  let first = true;
  const kick = (e) => {
    if (!first || !list.length) return;
    first = false;
    if (!playing && !el.contains(e.target)) play();
  };
  for (const ev of ['touchend', 'pointerup']) addEventListener(ev, kick, { passive: true });

  fetch('content/site.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then((s) => {
    list = (Array.isArray(s.music) ? s.music : []).filter((t) => t && t.title && (t.src || t.youtube));
    if (list.length) show();
  }).catch(() => {});
}
