'use strict';
/* Анимации терминала: осциллограф несущей, глобус Тессеры, расшифровка заголовков, помехи,
   печати смены, вспышка замечаний, включение кинескопа. Сюжет о них не знает: всё
   цепляется к ленте через MutationObserver. */

const FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ON = 'rgb(168,245,174)', DIM = 'rgba(95,138,102,.55)';
  let spikeT = -1e9, rot = 0;

  /* ---------- осциллограф несущей Купели ---------- */
  const scope = $('#scope'), sx = scope && scope.getContext('2d');
  function drawScope(t) {
    if (!sx) return;
    const w = scope.width, h = scope.height, mid = h / 2;
    sx.fillStyle = 'rgba(5,11,7,.32)'; sx.fillRect(0, 0, w, h);
    sx.strokeStyle = 'rgba(40,80,50,.5)'; sx.lineWidth = 1;
    sx.beginPath(); for (let x = 0; x <= w; x += 25) { sx.moveTo(x + .5, 0); sx.lineTo(x + .5, h); } sx.moveTo(0, mid + .5); sx.lineTo(w, mid + .5); sx.stroke();
    const age = (t - spikeT) / 1000, env = age < 2.5 ? Math.exp(-age * 2.2) : 0;
    sx.strokeStyle = env > .05 ? 'rgb(233,255,233)' : ON; sx.shadowColor = ON; sx.shadowBlur = 6; sx.lineWidth = 1.4;
    sx.beginPath();
    for (let x = 0; x <= w; x++) {
      const ph = x / w * Math.PI * 6 + t / 260;
      let y = Math.sin(ph) * 3 + (Math.random() - .5) * 2.2;
      const c = w * .62, dx = x - c;
      if (env) y += Math.sin(dx / 2.2) * Math.exp(-(dx * dx) / 260) * mid * .9 * env;
      x ? sx.lineTo(x, mid - y) : sx.moveTo(x, mid - y);
    }
    sx.stroke(); sx.shadowBlur = 0;
  }

  /* ---------- глобус Тессеры: однобитный дизеринг, как аватарки ---------- */
  const globe = $('#globe'), gx = globe && globe.getContext('2d');
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const land = (lo, la) => Math.sin(lo * 3 + Math.sin(la * 4) * 1.3) + Math.sin(lo * 5 - la * 3 + 1.7) * .6 + Math.cos(la * 6 + lo * 2) * .5;
  const KUP = { lo: 1.1, la: .55 };
  let gimg = null;
  function drawGlobe(t) {
    if (!gx) return;
    const S = globe.width, R = S * .36, cx = S / 2, cy = S / 2;
    gimg = gimg || gx.createImageData(S, S);
    const D = gimg.data, L = [-.55, -.35, .76], pulse = Math.max(0, 1 - (t - spikeT) / 1800);
    let kx = -1, ky = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, nx = (x - cx) / R, ny = (y - cy) / R, r2 = nx * nx + ny * ny;
      let on = false;
      if (r2 <= 1) {
        const nz = Math.sqrt(1 - r2), la = Math.asin(-ny), lo = Math.atan2(nx, nz) + rot;
        const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        const v = (land(lo, la) > .35 ? .95 : .38) * (.15 + lit * .95) + (1 - nz) * .08;
        on = v > B4[(y & 3) * 4 + (x & 3)];
        const d = Math.abs(((lo - KUP.lo) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
        if (d < .07 && Math.abs(la - KUP.la) < .07 && nz > .2) { kx = x; ky = y; }
      } else if (Math.abs(Math.sqrt(r2) - 1.05) < .02 && ((x + y) & 1)) on = true;
      const c = on ? [168, 245, 174] : [5, 11, 7];
      D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; D[k + 3] = 255;
    }
    gx.putImageData(gimg, 0, 0);
    if (kx >= 0) { gx.fillStyle = '#fffbe8'; gx.shadowColor = '#fffbe8'; gx.shadowBlur = 4 + pulse * 10; gx.fillRect(kx - 1, ky - 1, 3, 3); gx.shadowBlur = 0; }
    const a = t / 5200, ox = cx + Math.cos(a) * R * 1.45, oy = cy + Math.sin(a) * R * .42 - 4;
    if (Math.sin(a) > -.15 || Math.hypot(ox - cx, oy - cy) > R) {
      gx.fillStyle = '#e9ffe9'; gx.fillRect(Math.round(ox) - 1, Math.round(oy), 3, 1); gx.fillRect(Math.round(ox), Math.round(oy) - 1, 1, 3);
    }
  }

  let last = 0, lastG = 0;
  function frame(t) {
    if (t - last > 33) { drawScope(t); last = t; }
    if (t - lastG > 125) { rot += .018; drawGlobe(t); lastG = t; }
    requestAnimationFrame(frame);
  }
  if (calm) { drawScope(0); drawGlobe(0); } else requestAnimationFrame(frame);

  /* ---------- расшифровка заголовков ---------- */
  const GL = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ0123456789▒░▓#%';
  function scramble(el, dur = 650) {
    if (calm || G.fast) return;
    const tns = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (!w.currentNode.parentElement.closest('.shift-tm')) tns.push([w.currentNode, w.currentNode.data]);
    const t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      for (const [n, s] of tns) {
        const k = Math.floor(s.length * p);
        n.data = s.slice(0, k) + [...s.slice(k)].map(c => c === ' ' || c === '·' ? c : GL[Math.random() * GL.length | 0]).join('');
      }
      if (p < 1) requestAnimationFrame(step); else for (const [n, s] of tns) n.data = s;
    })(t0);
  }

  /* ---------- помехи поперёк экрана ---------- */
  const main = $('.main');
  function tear(strong) {
    if (calm) return;
    const n = strong ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const d = node('div', 'tear'); d.style.top = (10 + Math.random() * 75) + '%'; d.style.height = (2 + Math.random() * (strong ? 14 : 6)) + 'px';
      d.style.animationDelay = (i * 70) + 'ms';
      main.appendChild(d); setTimeout(() => d.remove(), 700);
    }
    if (strong && Snd.on && Snd.noise) Snd.noise(.12, .02);
  }
  (function idle() {
    const kup = document.querySelector('#channels li[data-ch=kupel]:not([hidden])');
    setTimeout(() => { if (G.started) tear(false); idle(); }, (kup ? 9000 : 22000) + Math.random() * 18000);
  })();

  /* ---------- реакция на новые элементы ленты ---------- */
  function flashBad() {
    if (calm) return;
    const f = node('div', 'flash'); $('.crt').appendChild(f); setTimeout(() => f.remove(), 500);
    $('.crt').classList.add('jolt'); setTimeout(() => $('.crt').classList.remove('jolt'), 260);
  }
  function rx(ch) {
    const li = document.querySelector(`#channels li[data-ch=${ch}]`); if (!li) return;
    li.classList.remove('rx'); void li.offsetWidth; li.classList.add('rx');
  }
  new MutationObserver(ms => {
    for (const m of ms) for (const el of m.addedNodes) {
      if (el.nodeType !== 1) continue;
      if (el.matches('.act-title, .sess')) scramble(el);
      else if (el.matches('.msg')) { const ch = [...el.classList].find(c => CH_NAMES[c]); if (ch) rx(ch); if (el.matches('.kupel, .alien')) tear(true); }
      else if (el.matches('.sys.bad')) { flashBad(); if (/ЗАМЕЧАНИЕ|потеря несущей/.test(el.textContent)) tear(true); }
      else if (el.matches('.final')) tear(true);
    }
  }).observe(feed, { childList: true });
  /* печать на карточке пакета */
  new MutationObserver(ms => {
    for (const m of ms) for (const el of m.addedNodes) if (el.nodeType === 1 && el.matches('.pkt-st')) Snd.beep(70, .12, .06, 'square');
  }).observe(feed, { childList: true, subtree: true });
  /* строки итоговой карточки — по очереди */
  new MutationObserver(() => { document.querySelectorAll('#ending .sum li').forEach((li, i) => li.style.setProperty('--i', i)); })
    .observe($('#ending'), { childList: true });

  /* ---------- включение кинескопа и журнал загрузки ---------- */
  $('#start').addEventListener('click', () => {
    if (calm) return;
    const crt = $('.crt'); crt.classList.add('boot'); setTimeout(() => crt.classList.remove('boot'), 1100);
    if (G.fast) return;
    const lines = ['ПУЛЬТ ОПЕРАТОРА · САМОПРОВЕРКА', 'питание ............ норма', 'ретранслятор ....... норма', 'каналы наблюдателей  4 / 4',
      'задержка Земли ..... 3 ч 02 мин', 'фон Купели ......... 41,3 с', 'СМЕНА ПРИНЯТА · КЕДР'];
    const box = node('div', 'boot-log');
    lines.forEach((t, i) => { const l = node('div', '', t); l.style.animationDelay = (250 + i * 170) + 'ms'; box.appendChild(l); });
    feed.insertBefore(box, feed.firstChild);
  });

  return { spike() { spikeT = performance.now(); }, tear, scramble };
})();
