// 마당의 강아지를 누르면 뜨는 게임 상태창: 이름, 체력, 호감도(허스키는 가이딩도)와 쓰다듬기·밥 주기·말 걸기.
// 반응은 ~한다 체로 한 글자씩 찍히고, 그 아래에 오른 수치가 한 줄 뜬다. 글씨는 픽셀 글꼴 갈무리(Galmuri11).
// 수치는 이 브라우저에 남는다(localStorage). 체력과 가이딩은 시간이 지나면 조금씩 줄어든다.
// 이름은 content/site.json의 pets로 바꿀 수 있다. 이름표가 떠 있는 동안 그 강아지는 제자리에 머문다.
import { store } from './util.js';

const KEY = 'pa-pets';
const KIND = { husky: 'black husky', shiba: 'black shiba' };
const NAME = { husky: 'SANTA', shiba: 'VERONICA' };
const START = { husky: { hp: 80, love: 20, guide: 55 }, shiba: { hp: 80, love: 30 } };
const DECAY = { hp: 4, guide: 5 };   // 한 시간에 줄어드는 만큼
const GAIN = { pet: { love: 3, guide: 8 }, feed: { hp: 25, love: 2 }, talk: { love: 1, guide: 2 } };
const LABEL = { hp: '체력', love: '호감도', guide: '가이딩' };
const SAY = {
  husky: {
    hi: ['고개를 들어 이쪽을 본다.', '느릿느릿 다가와 발치에 앉는다.'],
    hungry: '배가 고픈지 빈 그릇 쪽을 자꾸 본다.',
    wild: '눈빛이 사납다. 가이딩이 모자란 모양이다.',
    pet: ['눈을 가늘게 뜨고 손바닥에 머리를 기댄다.', '꼬리가 천천히 한 번 흔들린다.', '손이 멈추자 코끝으로 툭, 더 하라고 한다.', '가슴 깊은 데서 낮게 그르렁거린다.'],
    feed: ['순식간에 다 먹고 빈 그릇을 내려다본다.', '먹는 내내 눈은 이쪽에 둔다.', '다 먹고 입가를 한 번 핥는다.'],
    talk: ['귀 한쪽만 이쪽으로 돌린다.', "낮게 '워우' 하고 대답한다.", '못 들은 척하는데 꼬리가 움직인다.', '고개를 갸웃한다.'],
    full: '배가 부른지 그릇을 코로 밀어낸다.',
    tired: '조금 귀찮은지 고개를 돌린다.',
  },
  shiba: {
    hi: ['꼬리를 말아 올린 채 종종걸음으로 온다.', '귀를 쫑긋 세우고 이쪽을 본다.'],
    hungry: '배가 고픈지 앞발로 그릇을 톡톡 친다.',
    pet: ['몸을 휙 뒤집어 배를 보여 준다.', '앞발로 손을 꾹 눌러 더 해 달라고 한다.', '눈을 감고 콧등을 찡긋한다.'],
    feed: ['오물오물, 아주 진지하게 먹는다.', '한 알 남겨 두고 이쪽을 본다. 더 달라는 뜻이다.', '다 먹고 그 자리에서 빙글 한 바퀴 돈다.'],
    talk: ["'왕!' 짧게 대답한다.", '귀를 뒤로 눕히고 웃는 얼굴이 된다.', '고개를 이쪽저쪽 갸웃거린다.'],
    full: '배가 불러서 그릇 옆에 벌러덩 눕는다.',
    tired: '흥, 하고 등을 돌린다.',
  },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lim = (v) => Math.max(0, Math.min(100, v));

export function mountPet(D) {
  const names = { ...NAME };
  fetch('content/site.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then((s) => { for (const k in NAME) if (s.pets?.[k]?.name) names[k] = s.pets[k].name; }).catch(() => {});

  const el = document.createElement('section');
  el.className = 'pet'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog');
  el.innerHTML = '<div class="pet-hd"><span>STATUS</span><button class="pet-x" type="button" aria-label="닫기">×</button></div><h2 class="pet-n"></h2><p class="pet-k"></p><dl class="pet-st"></dl>'
    + '<div class="pet-log"><p class="pet-say" aria-hidden="true"></p><p class="pet-sys" aria-hidden="true"></p><p class="sr" aria-live="polite"></p></div>'
    + '<div class="pet-do"><button type="button" data-do="pet">쓰다듬기</button><button type="button" data-do="feed">밥 주기</button><button type="button" data-do="talk">말 걸기</button></div>';
  document.body.append(el);
  const $ = (s) => el.querySelector(s);
  let kind = null, dog = null, recent = [], all = {}, typing = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // 저장해 둔 수치에 지난 시간만큼 줄어든 몫을 빼서 읽는다
  function load() {
    const a = store.get(KEY, {}), now = Date.now();
    for (const k in START) {
      const s = (a[k] = { ...START[k], ...(a[k] || {}) }), h = Math.max(0, (now - (s.t || now)) / 36e5);
      for (const q in DECAY) if (q in START[k]) s[q] = lim(s[q] - DECAY[q] * h);
      s.t = now;
    }
    store.set(KEY, a); return a;
  }
  function paint(delta = {}) {
    for (const dd of el.querySelectorAll('.pet-st dd')) {
      const q = dd.dataset.q, v = Math.round(all[kind][q]), o = dd.querySelector('.v');
      dd.querySelector('i').style.width = v + '%'; dd.querySelector('.bar').setAttribute('aria-valuenow', v);
      o.innerHTML = v + '<small>/100</small>';
      if (delta[q]) { o.classList.remove('up'); void o.offsetWidth; o.classList.add('up'); }   // 오른 수치는 잠깐 반짝(얼마나 올랐는지는 아래 줄에)
    }
  }
  // 대사는 한 글자씩(움직임 줄이기면 한 번에), 아래 줄은 오른 수치
  function say(t, sys = '') {
    const p = $('.pet-say'); clearInterval(typing);
    $('.pet-sys').textContent = sys ? '▸ ' + sys : ''; $('.sr').textContent = t + (sys ? ' ' + sys : '');
    if (still.matches) { p.textContent = t; return; }
    let i = 0; p.textContent = ''; el.classList.add('typing');
    typing = setInterval(() => { p.textContent = t.slice(0, ++i); if (i >= t.length) { clearInterval(typing); el.classList.remove('typing'); } }, 32);
  }

  function act(what) {
    const s = all[kind], now = Date.now(), d = {};
    recent = recent.filter((t) => now - t < 8000); recent.push(now);
    let line, sys = '';
    if (recent.length > 6) line = SAY[kind].tired;
    else if (what === 'feed' && s.hp >= 95) { line = SAY[kind].full; sys = '체력이 가득하다'; }
    else {
      for (const q in GAIN[what]) if (q in START[kind]) { const v = lim(s[q] + GAIN[what][q]), g = Math.round(v) - Math.round(s[q]); s[q] = v; if (g) d[q] = g; }
      line = pick(SAY[kind][what]);
      sys = Object.entries(d).map(([q, g]) => LABEL[q] + ' ' + (g > 0 ? '+' : '') + g).join('   ');
    }
    s.t = now; store.set(KEY, all); paint(d); say(line, sys);
  }

  // 강아지 위(자리가 없으면 아래)에, 화면 밖으로 나가지 않게
  function place(S) {
    const r = dog?.scr, w = el.offsetWidth, h = el.offsetHeight, m = 12;
    const x = r ? r.x / S : innerWidth / 2, y = r ? r.y / S : innerHeight / 2;
    let top = y - 44 - h; if (top < m) top = Math.min(innerHeight - h - m, y + 44);
    el.style.left = Math.max(m, Math.min(innerWidth - w - m, x - w / 2)) + 'px';
    el.style.top = Math.max(m, top) + 'px';
  }
  function show(k, S) {
    all = load(); kind = k;
    if (dog && dog.kind !== k) dog.rest = 1.5;
    dog = D.dogs.find((d) => d.kind === k);
    if (dog) { dog.gait = null; dog.v = 0; dog.rest = 1e9; dog.tx = dog.x; dog.tz = dog.z; }
    el.setAttribute('aria-label', names[k]);
    $('.pet-k').textContent = KIND[k]; $('.pet-n').textContent = names[k];
    $('.pet-st').innerHTML = Object.keys(START[k]).map((q) => `<dt>${LABEL[q]}</dt><dd data-q="${q}"><span class="bar" role="meter" aria-label="${LABEL[q]}" aria-valuemin="0" aria-valuemax="100"><i></i></span><span class="v"></span></dd>`).join('');
    paint();
    const s = all[k];
    say(s.hp < 25 ? SAY[k].hungry : s.guide < 25 ? SAY[k].wild : pick(SAY[k].hi));
    el.hidden = false; place(S); el.focus({ preventScroll: true });
  }
  function close() {
    if (el.hidden) return;
    el.hidden = true; clearInterval(typing); el.classList.remove('typing'); if (dog) dog.rest = 1.5; dog = kind = null;
  }
  $('.pet-x').addEventListener('click', close);
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) act(b.dataset.do); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('resize', close);
  return { show, close, get open() { return !el.hidden; } };
}
