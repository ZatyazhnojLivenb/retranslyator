'use strict';
/* Движок «Ретранслятора»: лента, печать, помехи, выборы, хроника, архив, звук.
   Сюжет — в story.js, он вызывает функции отсюда. */

const $ = s => document.querySelector(s);
/* Параметры адреса: #fast — без задержек; #act=3 — начать с акта 3 (прошлые акты — по умолчанию); #olm=D и т. п. — подменить итоги. */
const Q = Object.fromEntries(location.hash.slice(1).split('&').filter(Boolean).map(s => { const [k, v = '1'] = s.split('='); return [k, decodeURIComponent(v)]; }));
const G = {
  vars: { mir: 5, trust: 5, contact: 0, lie: 0, net: 0 },
  flags: {},
  data: { stats: { ok: 0, bad: 0, unclear: 0, repeat: 0 } },
  typing: false, skip: false, keyChoice: null,
  fast: !!Q.fast,
  min: 360, day: 1,
};
const NOISE = '▒░▓▚▞▒░';
const sleep = ms => new Promise(r => setTimeout(r, G.fast ? 0 : ms));
const feed = $('#feed'), act = $('#act-in'), actBox = $('#act');

/* ---------- звук ---------- */
const Snd = {
  ctx: null, on: true,
  init() { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } },
  beep(f = 880, d = .08, v = .04, type = 'square') {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + .02);
  },
  noise(d = .4, v = .05) {
    if (!this.on || !this.ctx) return;
    const n = Math.floor(this.ctx.sampleRate * d), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), a = buf.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1400; g.gain.value = v;
    s.buffer = buf; s.connect(f).connect(g).connect(this.ctx.destination); s.start();
  },
  tick() { this.beep(1700 + Math.random() * 500, .012, .006); },
  incoming() { this.beep(660, .09, .045); setTimeout(() => this.beep(990, .12, .045), 110); },
};

/* ---------- часы и фон Купели ---------- */
function setClock(hhmm, day) {
  const [h, m] = hhmm.split(':').map(Number); G.min = h * 60 + m;
  if (day) G.day = day;
  drawClock();
}
function drawClock() {
  const h = Math.floor(G.min / 60) % 24, m = G.min % 60;
  G.clock = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  $('#clock').textContent = G.clock; $('#day').textContent = 'сутки ' + G.day;
}
const clockTimer = setInterval(() => { G.min++; drawClock(); }, 9000);
let pkCount = 127, pkLast = 0;
G.pkMs = 41300;
function pkTick() {
  pkCount++; pkLast = Date.now(); $('#pk-count').textContent = pkCount; if (window.FX) FX.spike(); Snd.beep(140, .05, .02, 'sine');
  G.pkTimer = setTimeout(pkTick, G.pkMs);
}
function startPackets() {
  pkLast = Date.now(); G.pkTimer = setTimeout(pkTick, G.pkMs);
  setInterval(() => { $('#pk-ago').textContent = Math.floor((Date.now() - pkLast) / 1000) + ' с назад'; }, 1000);
}
/* Темп пустых пакетов: 41,3 с по умолчанию; в акте II он учащается. */
function packetRate(ms) { G.pkMs = ms; clearTimeout(G.pkTimer); G.pkTimer = setTimeout(pkTick, Math.min(ms, 1500)); }

/* ---------- живые помехи ---------- */
const noiseStr = n => Array.from({ length: n }, () => NOISE[Math.floor(Math.random() * NOISE.length)]).join('');
const noiseTimer = setInterval(() => {
  document.querySelectorAll('.gap.noisy').forEach(s => { s.textContent = noiseStr(+s.dataset.len); });
}, 120);

/* ---------- лента ---------- */
function scroll() { feed.scrollTop = feed.scrollHeight; }
function node(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function parse(text, m) {
  const segs = [], re = /\{\{(\w+)\}\}/g; let last = 0, r;
  while ((r = re.exec(text))) {
    if (r.index > last) segs.push({ text: text.slice(last, r.index) });
    const len = (m.lens && m.lens[r[1]]) || 6;
    const sp = node('span', 'gap noisy', noiseStr(len)); sp.dataset.len = len; sp.style.setProperty('--n', len);
    m.gaps[r[1]] = sp; segs.push({ gap: sp });
    last = re.lastIndex;
  }
  if (last < text.length) segs.push({ text: text.slice(last) });
  return segs;
}

async function typeSegs(body, segs, { speed = 14, glitch = 0 } = {}) {
  G.typing = true; G.skip = false;
  const cur = node('span', 'cursor'); body.appendChild(cur);
  for (const seg of segs) {
    if (seg.gap) { body.insertBefore(seg.gap, cur); if (!G.skip) await sleep(80); continue; }
    const tn = document.createTextNode(''); body.insertBefore(tn, cur);
    for (let i = 0; i < seg.text.length; i++) {
      if (G.skip || G.fast) { tn.data += seg.text.slice(i); break; }
      const ch = seg.text[i];
      if (glitch && ch !== '\n' && Math.random() < glitch) {
        tn.data += NOISE[Math.floor(Math.random() * NOISE.length)]; await sleep(speed * 3); tn.data = tn.data.slice(0, -1);
      }
      tn.data += ch;
      if (i % 3 === 0) Snd.tick();
      if (ch === '\n' || i % 24 === 0) scroll();
      await sleep(ch === '\n' ? speed * 10 : '.,—!?'.includes(ch) ? speed * 4 : speed);
    }
  }
  cur.remove(); G.typing = false; G.skip = false; scroll();
}

/* ---------- изображения: однобитный дизеринг, приём по строкам ---------- */
const PH_ON = [168, 245, 174], PH_OFF = [3, 8, 5], PH_DIM = [44, 96, 54];
function bitmap(w, h, get, on = PH_ON) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const k = (y * w + i) * 4, col = get(i, y) ? on : PH_OFF;
    d.data[k] = col[0]; d.data[k + 1] = col[1]; d.data[k + 2] = col[2]; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c;
}
const AV = id => (window.AVATARS || {})[id];
const avaCache = {}, portCache = {};
function avatarSrc(id) {
  if (avaCache[id]) return avaCache[id];
  const a = AV(id);
  const c = a ? bitmap(96, 96, (i, y) => a.dither[y][i] === '1') : bitmap(48, 48, () => Math.random() < .16, PH_DIM);
  if (a) avaCache[id] = c; return c;
}
function portraitSrc(id) {
  if (portCache[id]) return portCache[id];
  const f = AV(id) && AV(id).full;
  return portCache[id] = f
    ? bitmap(f.w, f.h, (i, y) => (parseInt(f.rows[y][i >> 2], 16) >> (3 - (i & 3))) & 1)
    : bitmap(160, 120, () => Math.random() < .14, PH_DIM);
}
/* Приём изображения строками; noisy — сдвиги строк и битые точки, как на канале Сокола. */
function receive(cv, src, { step = 4, noisy = false, delay = 30 } = {}) {
  const w = src.width, h = src.height; cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.fillStyle = 'rgb(3,8,5)'; x.fillRect(0, 0, w, h);
  let y = 0;
  return new Promise(res => {
    const tick = () => {
      const n = G.fast ? h : step;
      for (let k = 0; k < n && y < h; k++, y++) {
        const sh = noisy && Math.random() < .14 ? Math.round(Math.random() * 16 - 8) : 0;
        x.drawImage(src, 0, y, w, 1, sh, y, w, 1);
        if (sh) x.drawImage(src, 0, y, w, 1, sh > 0 ? sh - w : sh + w, y, w, 1);
        if (noisy && Math.random() < .35) { x.fillStyle = 'rgb(168,245,174)'; for (let j = 0; j < 3; j++) x.fillRect(Math.random() * w | 0, y, 1, 1); }
      }
      if (y < h) { x.fillStyle = 'rgb(233,255,233)'; x.fillRect(0, y, w, 1); setTimeout(tick, delay); } else res();
    };
    tick();
  });
}
function avatar(id, { noisy = false } = {}) {
  const cv = node('canvas', 'ava');
  receive(cv, id ? avatarSrc(id) : bitmap(48, 48, () => Math.random() < .3), { step: 6, noisy, delay: 20 });
  return cv;
}

const CH_NAMES = { tkach: 'ТКАЧ', sokol: 'СОКОЛ', pakhar: 'ПАХАРЬ', earth: 'ЗЕМЛЯ', kupel: 'КУПЕЛЬ' };
const CH_PERSON = { tkach: 'tkach', sokol: 'sokol', pakhar: 'pakhar', earth: 'gorn', assar: 'assar' };
function setCh(ch, st) { const li = document.querySelector(`#channels li[data-ch=${ch}]`); if (li) li.dataset.st = st; }
function setActive(ch) { document.querySelectorAll('#channels li').forEach(li => li.classList.toggle('active', li.dataset.ch === ch)); }

async function header(n, title, time, day) {
  setClock(time, day);
  const d = node('div', 'sess'); d.append(node('span', '', `СЕАНС ${n} · ${title}`), node('span', 'dim', `сутки ${G.day} · ${time}`));
  feed.appendChild(d); scroll(); Snd.beep(330, .2, .03, 'sine');
  await sleep(500);
}
async function sys(text, cls = '') {
  feed.appendChild(node('div', 'sys ' + cls, text)); scroll();
  if (cls === 'bad') Snd.beep(220, .25, .04, 'sawtooth');
  await sleep(350);
}
/* Реплика человека на станции (Вера, Ланская, Пахарь на борту) — без канала связи. */
async function say(id, name, text) {
  const d = node('div', 'chat ' + id), t = node('div');
  t.append(node('b', '', name + ': '));
  const body = node('span'); t.appendChild(body);
  d.append(avatar(id), t); feed.appendChild(d); scroll();
  await typeSegs(body, [{ text }], { speed: 12 });
  await sleep(300);
}
const chat = text => say('vera', 'Вера', text);
const lan = text => say('lanskaya', 'Ланская', text);
async function out(to, text) {
  const d = node('div', 'out'); d.append(avatar('kedr'), node('div', 'to', `КЕДР → ${to}`));
  const body = node('div'); body.style.whiteSpace = 'pre-wrap'; d.appendChild(body); feed.appendChild(d); scroll();
  Snd.beep(1200, .04, .03);
  await typeSegs(body, [{ text }], { speed: 6 });
  await sleep(300);
}
async function msg(ch, head, text, opts = {}) {
  if (CH_NAMES[ch]) setActive(ch);
  Snd.incoming(); if (ch === 'sokol') Snd.noise(.35, .03);
  const m = { ch, gaps: {}, lens: opts.gaps || {} };
  const box = node('div', 'msg ' + ch + (opts.cls ? ' ' + opts.cls : ''));
  const noisyAva = ch === 'sokol' || ch === 'alien' || ch === 'kupel' || !!opts.cls;
  box.append(avatar(CH_PERSON[ch] || null, { noisy: noisyAva }), node('div', 'head', (head || '—') + '  ·  ' + G.clock));
  const body = node('div', 'body'); box.appendChild(body);
  feed.appendChild(box); scroll();
  await typeSegs(body, parse(text, m), { glitch: opts.glitch ?? (ch === 'sokol' ? .015 : 0), speed: opts.speed || 14 });
  m.el = box;
  await sleep(250);
  return m;
}

/* ---------- пульт ---------- */
function choose(q, options, sub) {
  return new Promise(res => {
    act.textContent = ''; actBox.classList.remove('idle');
    if (q || sub) {
      const qd = node('div', 'q', q || '');
      if (sub) qd.appendChild(node('small', '', sub));
      act.appendChild(qd);
    }
    const box = node('div', 'opts');
    options.forEach((o, i) => {
      const b = node('button', 'btn' + (o.ghost ? ' ghost' : ''));
      b.append(node('kbd', '', String(i + 1)), document.createTextNode(o.label));
      b.addEventListener('click', () => done(o));
      box.appendChild(b);
    });
    act.appendChild(box);
    G.keyChoice = n => { if (options[n - 1]) done(options[n - 1]); };
    G.chooseDone = done;
    function done(o) { G.keyChoice = null; G.chooseDone = null; act.textContent = ''; actBox.classList.add('idle'); Snd.beep(520, .05, .03); res(o); }
    const first = box.querySelector('button'); if (first) first.focus({ preventScroll: true });
    scroll();
  });
}
const cont = (label = 'Далее') => choose('', [{ label }]);

function checklist(q, items, btn = 'Отправить сводку') {
  return new Promise(res => {
    act.textContent = ''; actBox.classList.remove('idle');
    act.appendChild(node('div', 'q', q));
    items.forEach(it => {
      const l = node('label', 'check' + (it.locked ? ' locked' : ''));
      const c = node('input'); c.type = 'checkbox'; c.checked = !!it.checked; c.disabled = !!it.locked; c.dataset.id = it.id;
      l.append(c, node('span', '', it.label)); act.appendChild(l);
    });
    const box = node('div', 'opts'); box.style.marginTop = '10px';
    const b = node('button', 'btn'); b.append(node('kbd', '', '↵'), document.createTextNode(btn));
    b.addEventListener('click', () => {
      const sel = new Set([...act.querySelectorAll('input:checked')].map(c => c.dataset.id));
      act.textContent = ''; actBox.classList.add('idle'); Snd.beep(520, .05, .03); res(sel);
    });
    box.appendChild(b); act.appendChild(box);
    G.keyChoice = null;
  });
}

function fill(span, text, cls) {
  span.className = 'gap ' + cls; span.textContent = text;
  Snd.beep(cls === 'strange' ? 300 : 1500, .05, .03);
}

/* Восстановление пропуска: варианты, «неразборчиво», повтор, «отложить», подсказка. */
async function gap(m, id, cfg) {
  const span = m.gaps[id]; span.classList.add('sel');
  span.scrollIntoView({ block: 'nearest' });
  let infoUsed = false;
  for (;;) {
    const opts = cfg.variants.map(v => ({ label: '«' + v + '»', v, kind: 'pick' }));
    if (cfg.unclear !== false) opts.push({ label: 'Пометить «неразборчиво»', kind: 'unclear', ghost: true });
    if (cfg.repeat) opts.push({ label: 'Запросить повтор', kind: 'repeat', ghost: true });
    if (cfg.later) opts.push({ label: 'Отложить', kind: 'later', ghost: true });
    if (cfg.info && !infoUsed) opts.push({ label: cfg.info.label, kind: 'info', ghost: true });
    const o = await choose(cfg.prompt, opts, cfg.sub);
    if (o.kind === 'info') { infoUsed = true; await cfg.info.run(); continue; }
    span.classList.remove('sel');
    const st = G.data.stats, graded = cfg.correct != null;
    if (o.kind === 'pick') {
      const ok = !graded || o.v === cfg.correct;
      fill(span, o.v, ok ? 'ok' : 'bad');
      if (graded) ok ? st.ok++ : st.bad++;
      return { kind: 'pick', v: o.v, ok };
    }
    if (o.kind === 'unclear') { fill(span, '[неразборчиво]', 'unclear'); if (graded) st.unclear++; return { kind: 'unclear' }; }
    if (o.kind === 'repeat') { await cfg.repeat(); fill(span, cfg.correct, 'ok'); st.repeat++; return { kind: 'repeat', v: cfg.correct, ok: true }; }
    if (o.kind === 'later') return { kind: 'later' };
  }
}

/* ---------- состояние, хроника, архив ---------- */
function eff(o) {
  for (const k in o) G.vars[k] = Math.max(0, Math.min(k === 'net' ? 3 : k === 'lie' ? 99 : 10, G.vars[k] + o[k]));
  drawDev();
}
function drawDev() {
  const fl = Object.keys(G.flags).filter(k => G.flags[k]).join(', ') || '—';
  const v = G.vars;
  $('#dev').textContent = `МИР ${v.mir} · ДОВЕРИЕ ${v.trust} · КОНТАКТ ${v.contact}\nЛОЖЬ ${v.lie} · СЕТЬ ${v.net}\nфлаги: ${fl}`;
}
function badge(tab) { if (!$('[data-tab=' + tab + ']').classList.contains('on')) $('#' + tab + '-badge').hidden = false; }
function chronicle(text) {
  const li = node('li'); li.append(node('small', '', `Год 1-й от Нисхождения · день ${G.day}`), document.createTextNode(text));
  $('#chron-list').appendChild(li); badge('chron');
  feed.appendChild(node('div', 'sys', '↳ запись в хронике')); scroll();
}
function archive(title, body) {
  const list = $('#arch-list'); if (list.querySelector('p')) list.textContent = '';
  const d = node('div', 'arch-item'); d.append(node('b', '', title + '  ·  ' + G.clock), node('pre', '', body));
  list.appendChild(d); badge('arch');
}
function glitch(on) { $('.crt').classList.toggle('glitch', on); }

/* ---------- досье ---------- */
const PEOPLE = {};
function dossierInit(list) { list.forEach(p => { PEOPLE[p.id] = p; if (p.known) addCard(p); }); }
function addCard(p) {
  const card = node('article', 'dcard');
  const cv = node('canvas', 'portrait'); cv.width = 160; cv.height = 120;
  const t = node('div', 'dtxt');
  t.append(node('h3', '', p.name), node('div', 'role', p.role), node('p', '', p.desc));
  p.st = node('div', 'dst', AV(p.id) ? 'изображение: ожидает приёма' : (p.grp === 'tes' ? 'изображение: не передавалось' : 'изображение: не получено'));
  t.appendChild(p.st);
  card.append(cv, t); p.cv = cv;
  $('#dos-' + p.grp).appendChild(card);
  if (!AV(p.id)) receive(cv, portraitSrc(p.id), { step: 999 });
}
function meet(id) {
  const p = PEOPLE[id]; if (!p || p.known) return;
  p.known = true; addCard(p); badge('dos');
  feed.appendChild(node('div', 'sys', '↳ новое досье: ' + p.name)); scroll();
}
let dosBusy = false;
async function receiveDossier() {
  if (dosBusy) return; dosBusy = true;
  for (const p of Object.values(PEOPLE)) {
    if (!p.known || p.received || !AV(p.id)) continue;
    p.received = true; p.st.textContent = 'изображение: приём…';
    p.cv.scrollIntoView({ block: 'nearest' });
    const src = portraitSrc(p.id);
    await receive(p.cv, src, { step: 3, delay: 22, noisy: p.id === 'sokol' });
    p.st.textContent = `изображение: принято · ${src.width}×${src.height}`;
  }
  dosBusy = false;
}

/* ---------- сборка обрывков (акт II) ---------- */
/* frags — в порядке прихода: {id, no, short, text}. Возвращает id в порядке, выбранном игроком. */
async function assemble(title, frags, { hint } = {}) {
  for (;;) {
    const left = [...frags], order = [];
    const box = node('div', 'asm'); box.appendChild(node('div', 'asm-h', 'СБОРКА · ' + title));
    feed.appendChild(box); scroll();
    let hintUsed = false;
    while (left.length) {
      const opts = left.map(f => ({ label: `№ ${f.no} · ${f.short}`, f }));
      if (hint && !hintUsed) opts.push({ label: 'Спросить Веру', ghost: true, hint: true });
      const o = await choose(`Позиция ${order.length + 1} из ${frags.length}`, opts, order.length ? '' : 'Номера сеансов сбиты. Порядок — по смыслу.');
      if (o.hint) { hintUsed = true; await hint(); continue; }
      left.splice(left.indexOf(o.f), 1); order.push(o.f);
      const row = node('div', 'asm-row'); row.append(node('span', 'dim', `${order.length}. № ${o.f.no} · `), document.createTextNode(o.f.text));
      box.appendChild(row); scroll();
    }
    const c = await choose('Сборка готова', [{ label: 'Принять порядок', v: 1 }, { label: 'Собрать заново', v: 0, ghost: true }]);
    if (c.v) return order.map(f => f.id);
    box.classList.add('void');
  }
}

/* ---------- акты ---------- */
/* Каждый файл акта регистрирует ACT[n] = { title, run, rows, preset }.
   rows() — строки итога; preset() — итоги акта по умолчанию, когда игра начата с более позднего акта. */
const ACT = {};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bar = n => `<span class="bar"><i style="width:${n * 10}%"></i></span>${n}`;
class GameOver extends Error { constructor(id) { super('game over: ' + id); this.id = id; } }
async function play(n) {
  G.act = n;
  feed.appendChild(node('div', 'act-title', `АКТ ${ROMAN[n]} · ${ACT[n].title.toUpperCase()}`)); scroll();
  try { await ACT[n].run(); } catch (err) { if (err instanceof GameOver) { endCard(n, true); return; } console.error(err); sys('СБОЙ ПУЛЬТА: ' + err.message, 'bad'); return; }
  endCard(n);
}
function endCard(n, over) {
  const a = ACT[n], e = $('#ending'), fin = over || n === 6, next = !fin && ACT[n + 1];
  const rows = (over ? [['Финал наступил', 'в акте ' + ROMAN[n]]] : a.rows()).concat(lifeRows(), shiftRows(), fin ? fateRows() : []);
  const title = fin ? 'Финал: ' + ENDINGS[G.data.ending || 'quarantine'] : `Конец акта ${ROMAN[n]}`;
  const note = fin ? ENDING_NOTE[G.data.ending || 'quarantine'] : a.note;
  e.innerHTML = `<div class="card"><div class="dim">Ретранслятор</div><h2>${title}</h2>
    ${note ? `<p class="dim">${note}</p>` : ''}
    <ul class="sum">${rows.map(r => `<li><span>${r[0]}</span><span>${r[1]}</span></li>`).join('')}</ul>
    ${next ? `<button class="btn" id="next-act">Акт ${ROMAN[n + 1]} · ${next.title}</button>` : ''}
    <button class="btn ghost" id="again">Начать заново</button>
    <button class="btn ghost" id="close-end">Остаться в ленте</button></div>`;
  e.hidden = false;
  if (next) $('#next-act').addEventListener('click', () => { e.hidden = true; play(n + 1); });
  $('#again').addEventListener('click', () => { location.hash = ''; location.reload(); });
  $('#close-end').addEventListener('click', () => { e.hidden = true; });
}

/* ---------- интерфейс ---------- */
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === t.dataset.tab));
  const b = $('#' + t.dataset.tab + '-badge'); if (b) b.hidden = true;
  if (t.dataset.tab === 'dos') receiveDossier();
  if (t.dataset.tab === 'feed') scroll();
}));
feed.addEventListener('click', () => { if (G.typing) G.skip = true; });
document.addEventListener('keydown', e => {
  if (e.key === '`' || e.key === 'ё') { const d = $('#dev'); d.hidden = !d.hidden; drawDev(); return; }
  if ((e.key === ' ' || e.key === 'Enter') && G.typing) { e.preventDefault(); G.skip = true; return; }
  if (/^[1-9]$/.test(e.key) && G.keyChoice && !G.typing) { e.preventDefault(); G.keyChoice(+e.key); }
});
$('#sound').addEventListener('click', () => { Snd.on = !Snd.on; $('#sound').textContent = 'ЗВУК: ' + (Snd.on ? 'ВКЛ' : 'ВЫКЛ'); });
$('#start').addEventListener('click', () => {
  if (G.started) return; G.started = true;
  Snd.init(); $('#intro').hidden = true; startPackets(); drawDev();
  receive($('#act-ava'), avatarSrc('kedr'), { step: 4, delay: 25 });
  const n = ACT[+Q.act] ? +Q.act : 1;
  for (let k = 1; k < n; k++) if (ACT[k].preset) ACT[k].preset();
  if (Q.flags) Q.flags.split(',').forEach(k => { G.flags[k] = true; });
  for (const k in G.vars) if (Q['v_' + k] != null) G.vars[k] = +Q['v_' + k];
  if (Q.cites) G.data.cites = +Q.cites;
  if (Q.energy) G.data.energy = +Q.energy;
  drawDev(); drawStat(); play(n);
});
