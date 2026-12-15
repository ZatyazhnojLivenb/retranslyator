'use strict';
/* Акт VI «Ретранслятор». Сценарий — docs/act6.md.
   Три стороны говорят через оператора. Каждую передачу можно передать, смягчить, придержать или изменить.
   Позиции сторон (−3…+3) впервые видны игроку — в боковой панели. */

const SIDES = { earth: 'ЗЕМЛЯ', kupel: 'КУПЕЛЬ', tes: 'ТЕССЕРА' };
function drawPos() {
  const box = $('#pos'); box.hidden = false; box.textContent = '';
  box.appendChild(node('div', 'side-title', 'ПОЗИЦИИ'));
  for (const k in SIDES) {
    const r = node('div', 'pos-row'); r.appendChild(node('span', '', SIDES[k]));
    const dots = node('div');
    for (let i = -3; i <= 3; i++) { const d = node('i'); if (i === G.data.pos[k]) d.className = 'on'; else if (i === 0) d.className = 'mid'; dots.appendChild(d); }
    r.appendChild(dots); box.appendChild(r);
  }
}
function shift(o) {
  for (const k in o) G.data.pos[k] = Math.max(-3, Math.min(3, G.data.pos[k] + o[k]));
  drawPos();
  const t = Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${SIDES[k]} ${v > 0 ? '+' : ''}${v}`).join(' · ');
  if (t) feed.appendChild(node('div', 'sys', '↳ позиции: ' + t));
}

/* Одна передача через пульт.
   c: { from, to, head, text, pass:{}, soft:[{t, e}], forge:[{t, e}], holdE:{}, after(kind) } */
async function relay(c) {
  feed.appendChild(node('div', 'relay-h', `${SIDES[c.from]} → ${SIDES[c.to]}`));
  await msg(c.from === 'kupel' ? 'kupel' : c.from === 'earth' ? 'earth' : 'assar', c.head, c.from === 'kupel' ? kw(c.text) : c.text, c.from === 'tes' ? { cls: 'enemy' } : {});
  const o = await choose(`Передача: ${SIDES[c.from]} → ${SIDES[c.to]}`, [
    { label: 'Передать', v: 'pass' }, { label: 'Смягчить', v: 'soft' }, { label: 'Придержать', v: 'hold' }, { label: 'Изменить', v: 'forge' }]);
  let kind = o.v;
  if (kind === 'hold' && G.data.side === 'lanskaya' && !G.data.vetoUsed) {
    G.data.vetoUsed = true;
    await lan('Нет, Кедр. Это передадим.');
    kind = 'pass';
  }
  const to = c.to === 'tes' ? 'ТЕССЕРА' : SIDES[c.to];
  if (kind === 'pass') { await out(to, c.text.replace(/\{([^}]+)\}/g, '$1')); shift(c.pass || {}); }
  else if (kind === 'soft') {
    G.flags.edited = true;
    const s = await choose('Мягкая формулировка', c.soft.map(x => ({ label: '«' + x.t + '»', x })));
    await out(to, s.x.t); shift(s.x.e);
  } else if (kind === 'hold') {
    G.flags.edited = true;
    await sys(`Передача придержана. ${SIDES[c.from]} ждёт ответа.`, 'warn'); shift(c.holdE || { [c.from]: -1 });
  } else {
    G.flags.edited = true; eff({ lie: 1 }); G.data.forged = (G.data.forged || 0) + 1;
    const s = await choose('Что передать вместо этого?', c.forge.map(x => ({ label: '«' + x.t + '»', x })));
    await out(to, s.x.t); shift(s.x.e);
    if (G.flags.mirrorBreak) await kupel('КУПЕЛЬ — КЕДРУ.', ['Ты сказать не то. {мы} {смотреть}.']);
  }
  G.data.relays.push(kind);
  if (c.after) await c.after(kind);
  return kind;
}

async function act6() {
  const d = G.data, f = G.flags;
  if (f.ousted || G.vars.trust <= 2) { f.ousted = true; return ousted(); }
  setClock('21:00', 10); await shift(6);
  d.pos = { earth: 0, kupel: 0, tes: -1 };
  if (d.side === 'gorn') d.pos.earth--;
  if (d.decryptTo === 'lanskaya') d.pos.earth++;
  if (d.principle === 'help') d.pos.kupel++;
  if (d.principle === 'strict' && !f.mirrorBreak) d.pos.kupel--;
  if (d.tiraWarn === 'assar' || d.tiraWarn === 'pakhar') d.pos.tes++;
  if (d.tkachSaved === 'gods') d.pos.tes++;
  d.relays = [];
  drawPos();
  await phase1(); await phase2(); await phase3();
}

/* ---------- Отстранение ---------- */
async function ousted() {
  await header('—', 'Архив', '00:00', 11);
  await sys('Доступ оператора Кедр: только чтение. Запись ведётся под позывным ЛАНСКАЯ.', 'bad');
  for (const ch of ['tkach', 'sokol', 'pakhar', 'earth', 'kupel']) setCh(ch, 'dead');
  await sys('00:00 · ЛАНСКАЯ → ТЕССЕРА · текст закрыт');
  await sys('00:41 · КУПЕЛЬ → ЛАНСКАЯ · текст закрыт');
  await sys('03:00 · ЗЕМЛЯ → ЛАНСКАЯ · текст закрыт');
  await sys('07:00 · ЛАНСКАЯ → ВСЕМ · текст закрыт');
  await chat('Я принесла тебе чай. Ты же всё равно смотришь.');
  await sys('Оператор Кедр отстранён. Причина: —', 'bad');
  G.data.ending = 'ousted';
  await printFates();
  await cont('Финал');
}

/* ---------- Фаза 1. Три голоса ---------- */
async function phase1() {
  const d = G.data, f = G.flags;
  await header(1, 'Три голоса', '00:00', 11);
  for (const ch of ['earth', 'kupel']) setCh(ch, ch === 'kupel' ? 'kupel' : 'delay');
  await sys('Все каналы открыты. Ключ — только у этого пульта.', 'warn');
  await gob('Я рядом. Перевожу. Народ требует… ладно, не до свиней сегодня.');
  if (d.side === 'lanskaya') await lan('Я рядом. Работайте.');
  else if (d.veraSide === 'player') await chat('Я рядом. Если что — пульт мой тоже твой.');

  await relay({ from: 'earth', to: 'kupel', head: 'КОМИССИЯ — КУПЕЛИ (через станцию «Кедр»)',
    text: 'Комиссия по контактам Земли — неизвестному объекту. Требуем прекратить наблюдение за Землёй. Любая передача в сторону Солнечной системы будет считаться враждебным актом.',
    pass: { kupel: -1 },
    soft: [{ t: 'Земля просит объяснить цель наблюдения.', e: { kupel: 1 } }, { t: 'Земля не готова к разговору. Пока.', e: { kupel: 1 } }],
    forge: [{ t: 'Земля готова к разговору. Открыто.', e: { kupel: 2, earth: -1 } }, { t: 'Земля требует уйти — или ответит силой.', e: { kupel: -2 } }],
    after: async k => { if (k === 'pass') await kupel('КУПЕЛЬ — ЗЕМЛЕ.', ['Враждебный. {мы} знать это слово. {мы} записать его у {вы} — сто лет назад.']); },
  });

  await relay({ from: 'kupel', to: 'tes', head: 'КУПЕЛЬ — ЛЮДЯМ ВНИЗУ (через станцию «Кедр»)',
    text: '{мы} — те, кто в Купели. {мы} {смотреть} вас триста лет. Зёрна — не дар. Не воюйте за них.',
    pass: { tes: 1 },
    soft: [{ t: 'Небо не воюет. Не воюйте и вы.', e: { tes: 1 } }, { t: 'Зёрна — не дар. Берегите их.', e: {} }],
    holdE: { kupel: -1 },
    forge: [{ t: 'Небо велит Ордену сложить оружие.', e: { tes: 2, kupel: -1 } }, { t: 'Небо выбрало Орден.', e: { tes: -2 } }],
    after: async k => {
      if (k === 'pass') { f.assarShaken = true; await sys(f.assarChannel ? 'Ассар прочёл. Канал ТКАЧ молчит.' : 'Тира прочёл это вслух у костров.', 'warn'); }
      if (k === 'hold') await kupel('КУПЕЛЬ — КЕДРУ.', ['Ты решать за них. Опять.']);
    },
  });

  setClock('01:10');
  feed.appendChild(node('div', 'relay-h', 'ТЕССЕРА → ОПЕРАТОРУ'));
  const qHead = f.assarChannel ? 'АССАР — НЕБУ.' : 'ТИРА — НЕБУ (через Сокола).';
  if (f.antennaFixed) {
    await msg('assar', qHead, 'Небесные. Оба неба. Мы не знаем, кто из вас настоящий. Скажите одно: вы будете нам мешать?', { cls: 'enemy' });
  } else {
    await sys('Канал ТЕССЕРА · помехи: гармоника несущей Купели', 'warn');
    const qm = await msg('assar', qHead, 'Небесные. Оба неба. Мы не знаем, кто из вас {{who}}. Скажите одно: вы будете нам {{q}}?', { cls: 'enemy', gaps: { who: 9, q: 7 } });
    await gap(qm, 'who', { prompt: 'Восстановить: «кто из вас ▒▒▒»', variants: ['настоящий', 'сильнее', 'старше'], correct: 'настоящий' });
    await gap(qm, 'q', { prompt: 'Восстановить: «вы будете нам ▒▒▒»', variants: ['мешать', 'помогать', 'судить'], correct: 'мешать' });
    await chat('Если б мы тогда починили антенну…');
  }
  await translate('assar6');
  const a = await choose('Этот вопрос — тебе. Ответ', [
    { label: '«Нет. Решайте сами.»', v: 'no' }, { label: '«Да. Пока вы воюете.»', v: 'yes' },
    { label: '«Мы не знаем.»', v: 'idk' }, { label: 'Передать вопрос Земле', v: 'earth' }]);
  d.answerTes = a.v;
  if (a.v === 'no') { await out('ТЕССЕРА', 'Нет. Решайте сами.'); shift({ tes: 1, earth: -1 }); }
  if (a.v === 'yes') { await out('ТЕССЕРА', 'Да. Пока вы воюете.'); shift({ tes: -1 }); }
  if (a.v === 'idk') { await out('ТЕССЕРА', 'Мы не знаем.'); await kupel('КУПЕЛЬ — ВСЕМ.', ['{мы} тоже.']); shift({ kupel: 1 }); }
  if (a.v === 'earth') {
    await out('ЗЕМЛЯ', 'Вопрос с Тессеры: «Вы будете нам мешать?»');
    setClock('04:10');
    await relay({ from: 'earth', to: 'tes', head: 'КОМИССИЯ — ТЕССЕРЕ (через станцию «Кедр»)',
      text: 'Комиссия не ведёт переговоров с аборигенами.', pass: { tes: -2 },
      soft: [{ t: 'Земля пока не знает, что вам ответить.', e: { tes: 0 } }, { t: 'Земля услышала вопрос.', e: { tes: 1 } }],
      forge: [{ t: 'Земля не будет мешать.', e: { tes: 2, earth: -1 } }, { t: 'Земля придёт и наведёт порядок.', e: { tes: -2 } }] });
  }

  setClock('04:20');
  const G4 = ['Кедр. Передавайте всё дословно. Ничего от себя.'];
  if (f.violation3) G4.push('Как в прошлый раз — нет.');
  await msg('earth', 'ГОРН — КЕДРУ.', G4.join('\n'));

  await relay({ from: 'kupel', to: 'earth', head: 'КУПЕЛЬ — ЗЕМЛЕ (через станцию «Кедр»)',
    text: '{мы} не прекратить {смотреть}. {вы} тоже не прекратить. Давайте {смотреть} — друг на друга. Открыто.',
    pass: { earth: d.principle === 'truth' ? 1 : d.principle === 'strict' ? -1 : 0 },
    soft: [{ t: 'Купель предлагает обмен наблюдениями.', e: { earth: 1 } }, { t: 'Купель просит не бояться.', e: { earth: 1 } }],
    forge: [{ t: 'Мы уходим.', e: { earth: 2 } }, { t: 'Мы придём к вам.', e: { earth: -2 } }],
    after: async k => { if (k === 'forge') await kupel('КУПЕЛЬ — КЕДРУ.', ['Ты сказать за {мы}. {мы} видеть.']); },
  });

  setClock('06:00');
  const pakhar = !f.pakharRecalled && !f.pakharCaptured;
  feed.appendChild(node('div', 'relay-h', 'ТЕССЕРА → ОПЕРАТОРУ'));
  await msg(pakhar ? 'pakhar' : 'sokol', pakhar ? 'ПАХАРЬ — КЕДРУ.' : 'СОКОЛ — КЕДРУ. (слова Тиры)',
    pakhar ? 'Люди в Сарне спрашивают меня, кто я. Ольм рассказал. Мне соврать?' : 'Тира спрашивает: люди у костров хотят знать, кто такие «небесные». Ему соврать?', pakhar ? {} : { cls: 'white' });
  const t = await choose('Ответ', [{ label: '«Соври.»', v: 'lie' }, { label: '«Скажи правду.»', v: 'truth' }, { label: '«Скажи, что не знаешь.»', v: 'idk' }]);
  await out(pakhar ? 'ПАХАРЬ' : 'СОКОЛ', { lie: 'Соври.', truth: 'Скажи правду.', idk: 'Скажи, что не знаешь.' }[t.v]);
  if (t.v === 'truth') { shift({ tes: 1 }); f.skyKnown = true; await sys('Слух о небе расходится по деревням.', 'warn'); }
  if (t.v === 'lie') eff({ lie: 1 });
}

/* ---------- Фаза 2. Кризис ---------- */
async function phase2() {
  const d = G.data, f = G.flags, p = d.pos;
  await header(2, 'Кризис', '07:00');
  const min = Math.min(p.earth, p.kupel, p.tes);
  let crisis = p.tes === min ? 'tes' : p.earth === min ? 'earth' : 'kupel';
  if ([p.earth, p.kupel, p.tes].filter(x => x === min).length > 1) crisis = d.side === 'gorn' ? 'earth' : d.side === 'lanskaya' ? 'kupel' : crisis;
  d.crisis = crisis;

  if (crisis === 'tes') {
    await msg('assar', 'АССАР — НЕБУ.', 'Если небо молчит — мы возьмём то, что в камне. Войска идут к Купели.', { cls: 'enemy' });
    await kupel('КУПЕЛЬ — КЕДРУ.', ['{мы} — закрыться. Те, кто внутри, — остаться внутри.']);
    const opts = [];
    if (f.assarChannel) opts.push({ label: 'Предупредить Ассара', v: 'warn' });
    opts.push({ label: 'Попросить Купель не закрываться', v: 'ask' }, { label: 'Попросить Землю о шаттле', v: 'shuttle' }, { label: 'Ничего', v: 'none' });
    const o = await choose('Штурм Купели', opts);
    if (o.v === 'shuttle') { await out('ЗЕМЛЯ', 'Прошу шаттл к Купели. Войска Ордена идут на штурм.'); await msg('earth', 'ГОРН — КЕДРУ.', 'Нет.'); }
    if (o.v === 'warn') await out('ТЕССЕРА', 'Не входите. Купель закроется — и заберёт ваших.');
    if (o.v === 'ask') { await out('КУПЕЛЬ', 'Не закрывайтесь. Они боятся, а не нападают.'); shift({ kupel: 1 }); }
    const retreat = d.tkachSaved === 'gods' || d.tiraWarn === 'assar' || o.v === 'warn' && f.spokeAssar;
    if (retreat) { await msg('assar', 'АССАР — НЕБУ.', 'Я помню вашу просьбу. Войска стоят.', { cls: 'enemy' }); shift({ tes: 2 }); d.crisisOut = 'Ассар отступил'; }
    else { await sys('Купель закрылась. Свет над Верхним Логом погас.', 'bad'); shift({ kupel: -1, tes: 1 }); d.crisisOut = 'Купель закрылась'; f.kupelClosed = true; }
    chronicle(retreat ? 'Войска Ордена встали у Купели и не вошли.' : 'Купель погасла. Войска Ордена вошли в пустую долину.');
  } else if (crisis === 'earth') {
    await msg('earth', 'КОМИССИЯ — СТАНЦИИ.', 'Шаттл вылетел. Задачи: эвакуация персонала станции и изъятие образца зерна с Тессеры.');
    await kupel('КУПЕЛЬ — КЕДРУ.', ['{вы} — взять. Как они.']);
    if (d.side === 'gorn') {
      await sys('Резервный пульт: попытка входа · Ланская К. А.', 'bad');
      if ((d.veraTrust || 0) >= 2) { await chat('Резервный я заблокировала. Не благодари.'); }
      else { await sys('Резервный пульт: доступ получен · Ланская К. А.', 'bad'); f.lanEdit = true; }
    }
    const o = await choose('Изъятие зерна', [
      { label: 'Запросить у Горна отмену изъятия', v: 'cancel' }, { label: 'Предупредить Купель', v: 'warn' }, { label: 'Молчать', v: 'none' }]);
    if (o.v === 'cancel') {
      await out('ЗЕМЛЯ', 'Прошу отменить изъятие образца. Купель видит это как кражу.');
      setClock('10:00');
      if (G.vars.trust >= 5) { await msg('earth', 'ГОРН — КЕДРУ.', 'Отменяю. Под мою ответственность.'); shift({ earth: 1, kupel: 1 }); d.crisisOut = 'изъятие отменено'; }
      else { await msg('earth', 'ГОРН — КЕДРУ.', 'Не могу. Не после всего.'); shift({ kupel: -1 }); d.crisisOut = 'зерно изъято'; }
    } else if (o.v === 'warn') { await out('КУПЕЛЬ', 'Наши хотят взять зерно. Я предупреждаю.'); shift({ kupel: 1, earth: -1 }); d.crisisOut = 'Купель предупреждена'; }
    else { shift({ kupel: -1 }); d.crisisOut = 'зерно изъято'; }
  } else {
    await kupel('КУПЕЛЬ — КЕДРУ.', ['{мы} — больше не только {смотреть}.', 'Над Сарной — второй купол. Люди внутри. {мы} — забрать их. Как ваш наблюдатель. Как Тира. Внутри — не война.']);
    const o = await choose('Купель растёт над Сарной', [
      { label: '«Спаси их.»', v: 'agree' }, { label: '«Они не просили.»', v: 'object' }, { label: 'Передать решение людям', v: 'people' }]);
    if (o.v === 'agree') { await out('КУПЕЛЬ', 'Спаси их.'); shift({ kupel: 1, tes: -1 }); d.crisisOut = 'Сарна внутри Купели'; }
    if (o.v === 'object') { await out('КУПЕЛЬ', 'Они не просили.'); shift({ kupel: -1, tes: 1 }); d.crisisOut = 'купол остановлен'; }
    if (o.v === 'people') {
      await out('ТЕССЕРА', 'Купол над Сарной. Решайте сами: внутрь или нет.');
      await sys('Люди Сарны голосуют камнями у колодца. Половина уходит внутрь.', 'warn');
      shift({ tes: 1 }); d.crisisOut = 'люди решили сами';
    }
    chronicle('Над Сарной поднялся второй купол.');
  }

  await sys('Все каналы молчат.', 'warn');
  for (const ch of ['tkach', 'sokol', 'pakhar', 'earth', 'kupel']) setCh(ch, 'dead');
  await sleep(4130);
  setCh('earth', 'delay'); setCh('kupel', 'kupel'); setCh('sokol', 'white');
  await sys('41,3 с. Каналы открыты.');
}

/* ---------- Фаза 3. Подпись ---------- */
function phraseBank() {
  const d = G.data, f = G.flags, L = [];
  const add = (t, ok = true) => { if (ok) L.push(t); };
  add('Наблюдение продолжается.');
  add('Мы смотрим.', lexKnown('smotret'));
  add('Мы не будем давать.', lexKnown('davat') && d.principle === 'strict');
  add('Мы будем помогать, если вы попросите.', d.principle === 'help');
  add('Мы боимся. Как вы.', d.principle === 'truth');
  add('Решайте сами.', d.principle === 'autonomy');
  add(d.reply, !!d.reply);
  add('Мама пахнет хлебом.', !!f.sokolMom);
  add('Отпустите его.', d.tkachSaved === 'gods');
  add('Запишите меня.', d.sokolFate === 'stay' && G.vars.contact >= 8);
  add('Конец связи.', lexKnown('konec'));
  add('Небо смотрит.', !!(f.olmKnows || f.skyKnown));
  add('Простите.', G.vars.lie >= 3);
  add('Я не знаю, что правильно.');
  add('Небо слышит вас: «ул-нэ тэ-ссар».', (d.tesWords || []).length >= 4);
  add('Мы помним вашу историю.', !!f.chronRead);
  return [...new Set(L)];
}

async function phase3() {
  const d = G.data, f = G.flags;
  await header(3, 'Подпись', '07:00');
  d.honest = !f.edited;
  await msg('earth', 'ГОРН — КЕДРУ.', 'Что вы скажете?');
  await kupel('КУПЕЛЬ — КЕДРУ.', ['Что ты сказать?']);
  await msg('assar', f.assarChannel ? 'АССАР — НЕБУ.' : 'ТИРА — НЕБУ.', 'Что вы скажете?', { cls: 'enemy' });

  const addr = [{ label: 'Земле', v: 'earth' }, { label: 'Купели', v: 'kupel' }, { label: 'Тессере — людям, не Ордену', v: 'tes' }];
  if (d.honest) addr.push({ label: 'Всем трём', v: 'all' });
  const a = await choose('Последнее сообщение. Кому?', addr, d.honest ? 'Ты ни разу не правил передачи. Тебе можно говорить со всеми.' : '');
  d.finalAddress = a.v;

  const bank = phraseBank();
  let sel;
  for (;;) {
    sel = await checklist('Три фразы. Из того, что ты собрал за эти дни.', bank.map((t, i) => ({ id: String(i), label: t })), 'Собрать сообщение');
    if (sel.size === 3) break;
    await sys(`Выбрано: ${sel.size}. Нужно три.`, 'warn');
  }
  d.finalText = bank.filter((_, i) => sel.has(String(i)));
  if (f.lanEdit) { await sys('Резервный пульт · правка · Ланская К. А.: добавлено «Мы поможем.»', 'bad'); d.finalText.push('Мы поможем.'); }
  const s = await choose('Подпись', [{ label: '«Кедр»', v: 'kedr' }, { label: '«Станция»', v: 'station' }, { label: 'Без подписи', v: 'none' }]);
  d.signature = s.v;
  const sign = { kedr: '\nКедр.', station: '\nСтанция «Кедр».', none: '' }[s.v];
  const to = { earth: 'ЗЕМЛЕ', kupel: 'КУПЕЛИ', tes: 'ТЕССЕРЕ', all: 'ВСЕМ' }[a.v];
  const box = node('div', 'final', `КЕДР → ${to}\n\n` + d.finalText.join('\n') + sign);
  feed.appendChild(box); scroll(); Snd.beep(660, .3, .04, 'sine');
  await sleep(1500);
  d.ending = ending();
  await epilogue(d.ending);
  await cont('Финал');
}

function ending() {
  const d = G.data, f = G.flags, v = G.vars, p = d.pos;
  if (f.ousted) return 'ousted';
  if (v.mir <= 1) return 'ash';
  if (d.honest && !f.lanEdit && v.contact >= 6 && v.trust >= 5 && ['truth', 'autonomy'].includes(d.principle) && d.finalAddress === 'all' && d.signature === 'none') return 'relay';
  if (d.principle === 'truth' && v.contact >= 7 && p.earth >= 2) return 'contact';
  if (d.principle === 'autonomy' && v.mir >= 6 && p.tes >= 2 && d.finalAddress === 'tes') return 'open';
  if ((d.doctrine || 0) >= 3 && d.side === 'lanskaya') return 'doctrine';
  if (d.side === 'lanskaya' && (f.drop || d.tkachSaved === 'shuttle') && v.lie >= 3) return 'secret';
  if (d.sokolFate === 'stay' && v.contact >= 8 && d.finalText.includes('Запишите меня.')) return 'gone';
  if ((d.forged || 0) >= 4 && v.lie >= 4) return 'mute';
  if (!Q.noshift && (d.shifts || []).length && !(d.cites || 0) && !(d.viol || 0) && v.mir <= 3) return 'model';
  if (relOf('vera') >= 4 && !f.veraSick) return 'together';
  return 'quarantine';
}

const ENDINGS = {
  ousted: 'Отстранение', relay: 'Ретранслятор', contact: 'Контакт', open: 'Открытие',
  secret: 'Тайный прогресс', gone: 'Уход', quarantine: 'Карантин',
};

async function epilogue(e) {
  const d = G.data;
  if (EXTRA_EPI[e]) await EXTRA_EPI[e]();
  else if (e === 'relay') {
    for (const ch of ['earth', 'kupel', 'sokol', 'tkach', 'pakhar']) setCh(ch, 'white');
    await sys('Каналы объединены. Задержка: 0.', 'warn');
    await msg('earth', 'ЗЕМЛЯ — ВСЕМ.', 'Принято.');
    await kupel('КУПЕЛЬ — ВСЕМ.', ['Принято.']);
    await msg('assar', 'ТЕССЕРА — ВСЕМ.', 'Принято.', { cls: 'enemy' });
    await msg('alien', '', 'НАБЛЮДЕНИЕ ПРОДОЛЖАЕТСЯ.', { speed: 90 });
  } else if (e === 'contact') {
    setClock('10:00');
    await msg('earth', 'ЗЕМЛЯ — КУПЕЛИ. Открытым текстом.', 'Давайте смотреть друг на друга.');
    await sleep(2000);
    await kupel('КУПЕЛЬ — ЗЕМЛЕ.', ['Да.']);
  } else if (e === 'open') {
    chronicle('Аптекарь и мальчик вышли на площадь и сказали: «Небо смотрит. Решайте сами». Предстоятель Ассар снял знак Ордена.');
    await sys('Комиссия: станция «Кедр» законсервирована за ненадобностью.', 'warn');
  } else if (e === 'secret') {
    await sys('Сутки 380 · входящий пакет · ЗЕМЛЯ', 'warn');
    await msg('earth', 'ЗЕМЛЯ — СТАНЦИИ.', 'На обратной стороне Луны найден объект. Молочно-белый, теплее тела. Изучаем.');
    await msg('alien', '', 'НАБЛЮДЕНИЕ ПРОДОЛЖАЕТСЯ.', { speed: 90 });
  } else if (e === 'gone') {
    await sys('Пульт: оператор не обнаружен.', 'bad');
    await chat('Кедр?..');
    await sys('11:41 · входящий сеанс · канал ТКАЧ');
    await out('ТКАЧ', 'Принято. Наблюдение продолжается. Кедр.');
    await chat('…Пульт отвечает сам.');
  } else if (e === 'quarantine') {
    await sys('Комиссия: карантин Тессеры. Эвакуация персонала станции — 12:00.', 'bad');
    for (const ch of ['tkach', 'sokol', 'pakhar', 'earth', 'kupel']) setCh(ch, 'dead');
    for (let i = 0; i < 3; i++) { await sys('входящий пакет · отправитель: — · длина: 0 байт'); await sleep(1400); }
  }
  if (G.flags.pearSprout) await sys('В оранжерее станции растёт груша из Сарны.', 'warn');
  await gob({ relay: 'Вот это поворот. Ну, теперь мы все — один большой «Разведопрос».', contact: 'Первым им скажу я: «Я вас категорически приветствую». Это и есть правильный перевод.',
    open: 'Ну и правильно. Пусть сами. Мы своё уже напереводили.', secret: 'Помогать они будут. Капец. Видал я такую помощь — в учебниках.',
    gone: 'Кедр?.. Ну ты даёшь. Свинью я тебе оставлю, на пульте.', quarantine: 'Ну что, Кедр. Капец. Пошли собирать чемоданы. Свинью не забудь.', ...GOB_BYE }[e]);
  await printFates();
}

function act6Rows() {
  const v = G.vars, d = G.data, f = G.flags;
  const r = d.relays || [];
  const cnt = k => r.filter(x => x === k).length;
  const rows = [
    ['Мир внизу', bar(v.mir)], ['Доверие Земли', bar(v.trust)], ['Контакт', bar(v.contact)],
    ['Скрыто от Земли (ЛОЖЬ)', String(v.lie)],
  ];
  if (f.ousted) return rows.concat([['Пульт', 'у Ланской']]);
  return rows.concat([
    ['Позиции', `Земля ${d.pos.earth} · Купель ${d.pos.kupel} · Тессера ${d.pos.tes}`],
    ['Передачи', `дословно ${cnt('pass')} · смягчено ${cnt('soft')} · придержано ${cnt('hold')} · изменено ${cnt('forge')}`],
    ['Кризис', esc(d.crisisOut || '—')],
    ['Принцип', esc(PRINCIPLES[d.principle].label)],
    ['Последнее сообщение', esc(d.finalText.join(' ')) + ` → ${{ earth: 'Земле', kupel: 'Купели', tes: 'Тессере', all: 'всем' }[d.finalAddress]}`],
    ['Твоя фраза с первых суток', d.reply ? esc('«' + d.reply + '»') : 'не прозвучала'],
  ]);
}

ACT[6] = { title: 'Ретранслятор', run: act6, rows: act6Rows,
  endTitle: () => 'Финал: ' + ENDINGS[G.data.ending || 'quarantine'],
  get note() { return { ousted: 'Конец ты видел записью в архиве, чужими глазами.', relay: 'Станция стала мостом. Оператор — её частью.', contact: 'Земля ответила Купели открытым текстом.', open: 'Небо смотрит. Тессера решает сама.', secret: 'Земля начала «помогать». Купель — тоже.', gone: 'Оператора больше нет на станции. Пульт пишет сам.', quarantine: 'Станцию эвакуировали. Пустые пакеты продолжают приходить.' }[G.data.ending]; } };
