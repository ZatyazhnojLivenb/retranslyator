'use strict';
/* Акт IV «Запись». Сценарий — docs/act4.md.
   Расшифровка: записи несущей — строки, где [id] — глиф. Выученный глиф во всех записях сразу заменяется словом. */

const GLYPHS = {
  mir:     { c: '◯', w: 'мир',      opts: ['число', 'звезда', 'мир'],
             hint: 'Рядом с ним нарисованы такие же круги, но с разным числом лучей. Разные… чего?' },
  smotret: { c: '◉', w: 'смотреть', opts: ['есть', 'смотреть', 'ждать'],
             hint: 'Круг с точкой посередине. Как зрачок. Тира говорил: «они смотрят на нас».' },
  davat:   { c: '▽', w: 'давать',   opts: ['строить', 'петь', 'давать'],
             hint: 'Стрелка вниз — от них к миру. Что можно сделать миру сверху один раз, чтобы он сгорел?' },
  konec:   { c: '■', w: 'конец',    opts: ['конец', 'начало', 'сон'],
             hint: 'Этот глиф всегда стоит последним. И после него в записи ничего нет.' },
  my:      { c: '◁', w: 'мы',       opts: ['они', 'мы', 'вы'],
             hint: 'Луч смотрит внутрь, к пишущему. «Как мы на них».' },
  vy:      { c: '▷', w: 'вы',       opts: ['мы', 'они', 'вы'],
             hint: 'Тот же глиф, только луч смотрит наружу. К тому, кто читает.' },
};

function lexKnown(id) { return (G.data.lex || []).includes(id); }
function lexLearn(id) {
  G.data.lex = G.data.lex || [];
  if (!G.data.lex.includes(id)) G.data.lex.push(id);
  document.querySelectorAll('.glyph.g-' + id).forEach(s => { s.textContent = GLYPHS[id].w; s.classList.add('known'); });
  $('[data-tab=lex]').hidden = false; drawLex(); badge('lex');
}
function drawLex() {
  const box = $('#lex-list'); box.textContent = '';
  const lex = G.data.lex || [], tes = G.data.tesWords || [];
  if (lex.length) box.appendChild(node('div', 'lex-h', 'Несущая Купели · глифы'));
  lex.forEach(id => {
    const r = node('div', 'lex-row'); r.append(node('b', '', GLYPHS[id].c), node('span', '', GLYPHS[id].w)); box.appendChild(r);
  });
  if (tes.length) box.appendChild(node('div', 'lex-h', 'Язык Нисхождения · переводы Гоблина'));
  tes.forEach(([w, ru]) => {
    const r = node('div', 'lex-row tes'); r.append(node('b', '', w), node('span', '', ru)); box.appendChild(r);
  });
  if (!box.children.length) box.appendChild(node('p', 'dim', 'Пусто.'));
}

/* Запись несущей в ленте. text — с [id] на месте глифов. */
async function record(title, text) {
  Snd.beep(330, .3, .03, 'sine');
  const box = node('div', 'msg alien rec');
  box.append(avatar(null, { noisy: true }), node('div', 'head', title + '  ·  ' + G.clock));
  const body = node('div', 'body'); body.style.whiteSpace = 'pre-wrap'; box.appendChild(body);
  feed.appendChild(box);
  const re = /\[(\w+)\]/g; let last = 0, r;
  while ((r = re.exec(text))) {
    body.appendChild(document.createTextNode(text.slice(last, r.index)));
    const id = r[1], g = GLYPHS[id], sp = node('span', 'glyph g-' + id);
    if (lexKnown(id)) { sp.textContent = g.w; sp.classList.add('known'); } else sp.textContent = g.c;
    body.appendChild(sp); last = re.lastIndex;
  }
  body.appendChild(document.createTextNode(text.slice(last)));
  scroll(); await sleep(700);
  return { box, text };
}
/* Перевод записи с подстановкой гипотезы — для проверки «на глаз». */
function tryRead(text, id, word) {
  return text.replace(/\[(\w+)\]/g, (_, g) => g === id ? word.toUpperCase() : lexKnown(g) ? GLYPHS[g].w : GLYPHS[g].c);
}

/* Гипотеза для одного глифа. recs — записи, где он встречается: проверка по всем сразу. */
async function hypothesis(id, recs) {
  const g = GLYPHS[id];
  if (lexKnown(id)) return;
  document.querySelectorAll('.glyph.g-' + id).forEach(s => s.classList.add('sel'));
  let hinted = false, askedGob = false;
  for (;;) {
    const opts = g.opts.map(w => ({ label: '«' + w + '»', w }));
    if (!hinted) opts.push({ label: 'Спросить Веру', ghost: true, hint: true });
    if (!askedGob) opts.push({ label: 'Спросить Гоблина', ghost: true, gob: true });
    const o = await choose(`Глиф ${g.c} — что это?`, opts, `Встречается в записях: ${recs.length}. Гипотеза верна, если читаются все.`);
    if (o.hint) { hinted = true; await chat(g.hint); continue; }
    if (o.gob) { askedGob = true; await gob('Правильный перевод тут один: «' + GOB_GUESS[id] + '». Я вас категорически уверяю.'); continue; }
    for (const r of recs) await sys('Пробный перевод: ' + tryRead(r.text, id, o.w), o.w === g.w ? '' : 'warn');
    if (o.w === g.w) {
      document.querySelectorAll('.glyph.g-' + id).forEach(s => s.classList.remove('sel'));
      lexLearn(id);
      await sys(`Гипотеза подтверждена: ${g.c} = «${g.w}». Записи перечитаны.`);
      return;
    }
    G.data.lexMiss = (G.data.lexMiss || 0) + 1;
    await sys('Гипотеза не подтверждается: записи не складываются в смысл.', 'bad');
    if (askedGob && o.w === GOB_GUESS[id]) await gob('Вот это поворот.');
  }
}

async function act4() {
  $('[data-tab=lex]').hidden = false; drawLex();
  await a4s1(); await a4s2();
  await shift(4);
  await otboy('20:30');
  await a4s3(); await a4s4();
  await otboy('18:00');
  await a4s5(); await a4s6();
}

/* ---------- Сеанс 1. Несущая 41,3 ---------- */
async function a4s1() {
  await header(1, 'Несущая', '09:00', 6);
  await chat('Я разложила пустые пакеты. Они не пустые. Внутри — модуляция ниже нашего порога. Мы их просто не видели.');
  if (G.flags.archivePackets) {
    await chat('Твой архив пакетов с первых суток пригодился. Первую запись я прочла ночью: это простые числа. Классика — «мы разумны».');
    await record('НЕСУЩАЯ 41,3 · ЗАПИСЬ 1', '· ·· ··· ····· ······· ···········');
  } else {
    await chat('Смотри. Это первый.');
    await record('НЕСУЩАЯ 41,3 · ЗАПИСЬ 1', '· ·· ··· ····· ······· ···········');
    for (;;) {
      const o = await choose('Что это?', [{ label: 'Степени двойки', v: 0 }, { label: 'Простые числа', v: 1 }, { label: 'Дни месяца', v: 0 }]);
      if (o.v) break;
      await chat('Не сходится: после четырёх должно быть восемь. А тут пять.');
    }
    await chat('Простые. Первая точка — «начало», а дальше 2, 3, 5, 7, 11. Классика. «Мы разумны».');
  }
  if (G.flags.sample) {
    lexLearn('mir');
    await sys('Ключ из скана зерна (сутки 1): период 41,3 с · глиф ◯ = «мир»', 'warn');
  }
  const r2 = await record('НЕСУЩАЯ 41,3 · ЗАПИСЬ 2', '[mir] ·   [mir] ··   [mir] ···   [mir] ····   [mir] •····   [mir] ······   [mir] ·······');
  await hypothesis('mir', [r2]);
  await lan('Сколько их?');
  for (;;) {
    const o = await choose('Сколько миров в записи 2?', [{ label: 'Пять', v: 5 }, { label: 'Семь', v: 7 }, { label: 'Девять', v: 9 }]);
    if (o.v === 7) break;
    await lan('Посчитайте ещё раз. Не торопитесь.');
  }
  await chat('Семь. И у пятого — жирная точка. Пятый — Тессера. Где мы — непонятно.');
  chronicle('Внизу ничего не происходит. Впервые за неделю — тишина.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 2. Чужие ---------- */
async function a4s2() {
  await header(2, 'Чужие', '15:00');
  await chat('Ещё три записи. По одной на мир. Короткие, как надписи на камне.');
  const a = await record('ЗАПИСЬ 3 · МИР ПЕРВЫЙ', '[mir]. Мы [smotret]. Долго [smotret]. Мы [davat] — один раз. Они взять. Они — огонь. [mir] — [konec].');
  const b = await record('ЗАПИСЬ 4 · МИР ВТОРОЙ', '[mir]. Мы [smotret]. Мы не [davat]. Они — тихо. Долго тихо. [mir] — уйти внутрь. Мы не знать куда.');
  const c = await record('ЗАПИСЬ 5 · МИР ПЯТЫЙ', '[mir]. Мы [smotret]. Мы не [davat]. Они — взять. …');
  await hypothesis('smotret', [a, b, c]);
  await hypothesis('davat', [a, b, c]);
  await hypothesis('konec', [a]);
  await lan('Они тоже не знают, что правильно. Один раз дали — и мир сгорел. Не дали — и мир ушёл в себя.');
  await chat('«Они взять». Не «мы дали». Орден сам выкопал зёрна. Купель их не дарила.');
  if (G.flags.drop) await chat('…А мы им — давать. Капсулу.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 3. Война ---------- */
async function a4s3() {
  await header(3, 'Война', '06:30', 7);
  setCh('tkach', 'ok');
  await sys('06:30 · входящий сеанс · канал ТКАЧ');
  await msg('tkach', 'ТКАЧ — КЕДРУ. Сеанс 424.',
`Ночью Орден поднял зерно над городом Хельд — он держал сторону короля. Не огонь. Город стал… тихим. Люди ходят по улицам и не отвечают. Как птицы в Купели у Сокола.
Армия короля разбита у брода. Король в архиве. Со мной. Он спрашивает, что делать. Опять.
И ещё: капитан стражи смотрит на меня слишком долго. Кажется, меня продали.`);
  if (transKind('king') === 'right') {
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Кстати. Король тогда не угрожал. Он просил. Передай вашему переводчику.');
    await gob('Вот это поворот. Ладно, бывает и на старуху.');
  }
  const hard = G.data.tkachCounsel === 'hard';
  const opts = [{ label: 'Эвакуировать Ткача', v: 'evac' }];
  if (!hard) opts.push({ label: 'Остаться в роли', v: 'role' });
  opts.push({ label: 'Действовать: увести короля на юг', v: 'act' });
  const o = await choose('Ткач', opts, subs(hard ? 'Ткач: «Поздно быть писарем. Меня уже ищут».' : '', ins('order', 'Орден, которому король должен, сжигает кредитора. Без своей армии королю конец.')));
  G.data.tkachFate = o.v;
  if (o.v === 'evac') {
    eff({ mir: -1 });
    await out('ТКАЧ', 'Уходи. Шаттл ночью, крыша архива.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Понял. Королю скажу, что иду за помощью. Это даже не ложь.');
  if (G.flags.pearPromise && !G.flags.seed) { G.flags.seed = true; await sys('↳ с рейсом пришёл свёрток от Пахаря: семечко груши. Квест «Груша у колодца»'); }
  } else if (o.v === 'role') {
    await out('ТКАЧ', 'Оставайся писарем. Ни шагу из роли.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Ладно. Буду писарем до конца.');
  } else {
    eff({ mir: 1 });
    await out('ТКАЧ', 'Веди его на юг, к верным полкам. Всё, что знаешь.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Выходим через час. Если что — пояс под третьей половицей.');
  }

  if (G.vars.net >= 1 && !G.flags.pakharRecalled) {
    setClock('08:00');
    await sys('08:00 · входящий сеанс · канал ПАХАРЬ');
    const m = await msg('pakhar', 'ПАХАРЬ — КЕДРУ. Сеанс 1215.', 'К нам идут беглецы из Хельда. Те, что не стали «тихими». В погребе уже тридцать.' + (G.flags.drop ? '\n{{drop}}' : ''), { gaps: { drop: 18 } });
    if (G.flags.drop) fill(m.gaps.drop, 'Храмовники нашли пустую капсулу на северном склоне. Ассар держит её на алтаре и называет «небесным семенем». Ищут, кто её подобрал.', 'strange');
  }
  chronicle('Город Хельд «затих» после проповеди Ордена. Армия короля разбита у брода.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 4. Земной эфир ---------- */
async function a4s4() {
  await header(4, 'Земной эфир', '13:00');
  await chat('Последние записи. Свежие. Вот эта — про шестой мир.');
  const a = await record('ЗАПИСЬ 6 · МИР ШЕСТОЙ', '[mir]. [my] [smotret]. Долго. Они — шум. Много шума. Они [smotret] вверх. Они — посылать.');
  await hypothesis('my', [a]);
  await sys('К записи 6 приложен звук', 'warn');
  for (let i = 0; i < 6; i++) { Snd.beep(1000, .12, .04, 'sine'); await sleep(600); }
  Snd.noise(1.4, .04); await sleep(800);
  Snd.beep(440, .4, .02, 'triangle'); Snd.beep(554, .4, .02, 'triangle'); await sleep(600);
  if (G.flags.ins_sputnik) await gob('Бип-бип-бип. Октябрь пятьдесят седьмого. Я ж говорил.');
  await chat('Это… это Земля. Шестой мир — Земля. Они смотрят на нас двести лет.');
  await lan('Мы — шум. Много шума. Справедливо.');
  const b = await record('ЗАПИСЬ 7 · ВЧЕРА', '[mir]. Станция. [vy] [smotret] вниз. Один — [smotret] дольше. Его имя — «кедр».');
  await hypothesis('vy', [b]);
  await record('ЗАПИСЬ 7 · ПРИЛОЖЕНИЕ', `«${G.data.s2quote || 'Принял'}. Наблюдение продолжается. Кедр.»`);
  await chat('Это твоё. Дословно. С первых суток.');

  const opts = [{ label: 'Горну, официально', v: 'gorn' }];
  if ((G.data.lanApp || 0) >= 2) opts.push({ label: 'Ланской, по её личному каналу', v: 'lanskaya' });
  opts.push({ label: 'Отправить Соколу', v: 'sokol' }, { label: 'Никому', v: 'none' });
  if ((G.data.lanApp || 0) >= 2) await lan('У меня есть канал, который не проходит через Горна. Если захотите.');
  const o = await choose('Кому отдать расшифровку?', opts);
  G.data.decryptTo = o.v;
  if (o.v === 'gorn') {
    eff({ trust: 2 });
    await out('ЗЕМЛЯ', 'Несущая 41,3 с содержит записи. Расшифровано: Купель наблюдает семь миров, включая Землю. Около двухсот лет. И станцию — с первых суток моей смены. Словарь — в приложении.' + sig);
    setClock('16:05'); await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Принято. Ни слова никому.');
    await lan('Горн положит это в сейф. Вы понимаете?');
  } else if (o.v === 'lanskaya') {
    lie();
    await sys('13:58 · исходящий · ЛАНСКАЯ → [ЗАКРЫТО] · вложение: словарь несущей', 'warn');
    await lan('Спасибо. Это попадёт к тем, кто будет действовать.');
  } else if (o.v === 'sokol') {
    eff({ contact: 2 });
    await out('СОКОЛ', 'Мы прочли вашу несущую. Словарь — во вложении.' + sig);
    await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Тира прочитал. Смеётся. Говорит: вы научились за три дня, мы учились у вас двести лет.', { cls: 'white' });
  } else {
    await chat('Ты взял себе их архив. Ты понимаешь, что ты сейчас — единственный, кто знает?');
  }
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 5. Говорящий камень ---------- */
async function a4s5() {
  await header(5, 'Говорящий камень', '22:00');
  const d = G.data, f = G.flags;
  setCh('tkach', 'dead'); Snd.beep(220, .5, .05, 'sawtooth');
  if (d.tkachFate === 'evac') {
    await sys('22:00 · входящий сеанс · канал ТКАЧ · Ткач на борту станции', 'bad');
    await say('tkach', 'Ткач', 'Я его оставил. Пояс. Под половицей.');
  } else await sys('22:00 · входящий сеанс · канал ТКАЧ', 'bad');
  await msg('assar', 'ТКАЧ — КЕДРУ.', d.tkachFate === 'evac'
    ? `Небесные.
Я знаю, что вы смотрите. Ваш писарь сбежал, а камень остался. Камень светится, когда вы говорите.
Ответьте мне.
— Ассар, Предстоятель Ордена Нисхождения.`
    : `Небесные.
Я знаю, что вы смотрите. Ваш писарь сказал это под плетью, потом сказал камень у него на поясе — камень светится, когда вы говорите.
Ответьте мне. Или на рассвете писаря сожгут как шпиона неба.
— Ассар, Предстоятель Ордена Нисхождения.`, { cls: 'enemy' });
  meet('assar');
  await translate('assar4');
  f.assarChannel = true;
  await lan('Вот и всё. Наблюдение кончилось. Что дальше — решаете вы.');
  await chat('Кедр. Если ты ему ответишь, он узнает голос неба. Навсегда.');

  if (d.tkachFate === 'evac') {
    const o = await choose('Ответить Ассару?', [{ label: 'Ответить', v: 1 }, { label: 'Молчать', v: 0 }]);
    d.tkachSaved = 'evac';
    if (o.v) { await assarTalk(); eff({ trust: -2 }); f.spokeAssar = true; }
    else await sys('Канал ТКАЧ · без ответа. Камень светится до утра.');
    chronicle('Писарь королевского архива исчез. Орден ищет «камень, который говорит».');
    return cont('Закрыть сеанс');
  }

  const opts = [{ label: 'Молчать', v: 'silence' }, { label: 'Ответить Ассару «как боги»', v: 'gods' }];
  const canNet = G.vars.net >= 2 && !f.pakharRecalled;
  if (canNet) opts.push({ label: 'Сеть Пахаря: ночной побег', v: 'network' });
  if (f.lanskayaStays) opts.push({ label: 'Шаттл Ланской: открытая операция', v: 'shuttle' });
  const o = await choose('Спасение Ткача', opts, subs(canNet ? '' : 'Сеть Пахаря слишком мала для побега.', transKind('assar4') === 'right' ? 'Гоблин: ему нужен разговор, а не писарь.' : '', ins('gods', 'кто прикидывается богом — потом отвечает за всё.')));
  d.tkachSaved = o.v;
  if (o.v === 'silence') {
    eff({ mir: -1 });
    setClock('05:40', 8);
    await msg('assar', 'ТКАЧ — КЕДРУ.', 'Значит, вы боитесь. Или вам всё равно. Я не знаю, что хуже.', { cls: 'enemy' });
    chronicle('Писарь королевского архива сожжён как шпион неба.');
  } else if (o.v === 'gods') {
    await assarTalk();
    eff({ mir: 1, trust: -3 }); f.spokeAssar = true;
    await msg('assar', 'ТКАЧ — КЕДРУ.', 'Писаря отпустят на рассвете. Взамен — ещё один разговор. Через три дня.', { cls: 'enemy' });
    chronicle('Писаря архива отпустили после ночной молитвы Предстоятеля.');
  } else if (o.v === 'network') {
    const ok = G.vars.net >= 3 || f.pakharCovered;
    eff({ net: -1 });
    await out('ПАХАРЬ', 'Ткач в тюрьме Ордена, столица. Рассвет — казнь. Твои люди?' + sig);
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', ok ? 'Двое стражников наши. Будет к утру.' : 'Попробую. Людей мало. Если не вернусь — не ищи.');
    setClock('04:50', 8);
    if (ok) await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', 'Ткач у меня. Живой. Спину ему расписали, но живой.');
    else {
      f.pakharCaptured = true;
      await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Я вышел. Пахаря взяли у ворот вместо меня.');
      setCh('pakhar', 'dead');
    }
    chronicle('Из тюрьмы Ордена бежал писарь.' + (ok ? '' : ' У ворот схвачен караванщик из Сарны.'));
  } else {
    eff({ mir: -1, trust: -2 }); d.lanApp = (d.lanApp || 0) + 2;
    await lan('Я подпишу. Это будет открытая операция. Они увидят корабль.');
    await sys('04:12 · шаттл · площадь Покаяния · высота 40 м · огни включены', 'warn');
    await sleep(1200);
    await sys('04:15 · на борту: наблюдатель Ткач', 'warn');
  if (G.flags.pearPromise && !G.flags.seed) { G.flags.seed = true; await sys('↳ с рейсом пришёл свёрток от Пахаря: семечко груши. Квест «Груша у колодца»'); }
    chronicle('Над площадью Покаяния видели небесную ладью. Шпиона неба забрали с костра.');
  }
  await cont('Закрыть сеанс');
}

/* Первый разговор с тессерианином. */
async function assarTalk() {
  const t = await choose('Первая фраза Ассару', [
    { label: '«Отпусти его. Он человек, как и ты.»', v: 'man' },
    { label: '«Мы приказываем.»', v: 'order' },
    { label: '«Мы смотрим за всеми. За тобой тоже.»', v: 'watch' }]);
  G.data.assarFirst = t.v;
  const txt = { man: 'Отпусти его. Он человек, как и ты.', order: 'Мы приказываем.', watch: 'Мы смотрим за всеми. За тобой тоже.' }[t.v];
  await out('ТКАЧ (АССАР)', txt);
  await sleep(1200);
  const ans = {
    man: 'Человек на небе? Тогда вы такие же, как мы. Это страшнее богов.',
    order: 'Значит, вы боги. Боги не просят за писарей… Я отпущу. Но я буду говорить с вами снова.',
    watch: 'Я знаю. Купель сказала мне это первой.',
  }[t.v];
  await msg('assar', 'ТКАЧ — КЕДРУ.', ans, { cls: 'enemy' });
}

/* ---------- Сеанс 6. Вопрос ---------- */
async function a4s6() {
  await header(6, 'Вопрос', '04:10', 8);
  setCh('sokol', 'white');
  await sys('04:10 · входящий сеанс · канал СОКОЛ');
  const why = { silence: 'почему вы промолчали — про Ткача', gods: 'почему вы заговорили с Ассаром как боги', network: 'почему вы спасли Ткача, а других нет', shuttle: 'почему вы показали им корабль', evac: 'почему вы забрали Ткача и бросили короля' }[G.data.tkachSaved] || 'почему вы так решили';
  await msg('sokol', 'СОКОЛ — КЕДРУ. Сеанс 112.',
`Кедр, они спросили меня, ${why}. Я не знаю, что им сказать.
Они не злые. Они как мы. Они записывают, и спорят, и не знают, правильно ли.
Тира говорит: завтра они будут говорить с тобой сами. Не через меня.
И ещё. Я плохо помню, как выглядит моя мама. Это нормально?`, { cls: 'white' });
  const o = await choose('Соколу', [
    { label: '«Возвращайся. Пока помнишь.»', v: 'pull' }, { label: '«Опиши маму. Для меня.»', v: 'mom' }, { label: '«Это не нормально. Но ты держись.»', v: 'hold' }]);
  if (o.v === 'pull') { G.data.sokolPull = 1; await out('СОКОЛ', 'Возвращайся. Пока помнишь.'); await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Я подумаю. Правда подумаю.', { cls: 'white' }); }
  else if (o.v === 'mom') {
    G.flags.sokolMom = true; eff({ contact: 1 });
    await out('СОКОЛ', 'Запиши её для меня. Опиши маму.');
    await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Невысокая. Руки в муке до локтя — она пекла по субботам. Смеётся громче всех за столом и сразу закрывает рот ладонью. Говорит «Июшка». Пахнет хлебом.\nСпасибо. Теперь я помню.', { cls: 'white' });
  } else { await out('СОКОЛ', 'Это не нормально. Но ты держись.'); await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Держусь.', { cls: 'white' }); }

  await sleep(1500);
  Snd.noise(1, .05);
  await sys('ВХОДЯЩИЙ СЕАНС · ОТПРАВИТЕЛЬ: КУПЕЛЬ · СЕАНС 1', 'bad');
  await sys('НАЧАЛО: 41,3 С', 'bad');
  const cd = node('div', 'countdown', '41'); feed.appendChild(cd); scroll();
  for (let i = 41; i > 35; i--) { cd.textContent = i; Snd.beep(180, .05, .03, 'sine'); await sleep(1000); }
  $('.crt').classList.add('dead');
  await sleep(1500);
  $('.crt').classList.remove('dead');
  await cont('Конец акта');
}

function act4Rows() {
  const v = G.vars, d = G.data, f = G.flags;
  const fate = { evac: 'эвакуирован', role: 'остался в роли', act: 'увёл короля на юг' }[d.tkachFate];
  const saved = { silence: 'сожжён — небо промолчало', gods: 'отпущен — ты говорил с Ассаром', network: f.pakharCaptured ? 'бежал — Пахарь схвачен' : 'бежал через сеть Пахаря', shuttle: 'забран шаттлом на глазах у города', evac: 'на станции' }[d.tkachSaved];
  return [
    ['Мир внизу', bar(v.mir)], ['Доверие Земли', bar(v.trust)], ['Контакт', bar(v.contact)],
    ['Скрыто от Земли (ЛОЖЬ)', String(v.lie)], ['Сеть Пахаря', String(v.net)],
    ['Словарь', (d.lex || []).map(id => GLYPHS[id].c + ' ' + GLYPHS[id].w).join(' · ') + (d.lexMiss ? ` (ошибок: ${d.lexMiss})` : '')],
    ['Ткач', fate + ' → ' + saved],
    ['Ассар', f.spokeAssar ? 'говорил с небом' : 'ждёт ответа'],
    ['Расшифровка', { gorn: 'у Горна', lanskaya: 'у Ланской', sokol: 'у Купели', none: 'только у тебя' }[d.decryptTo]],
  ];
}

function act4Preset() {
  const d = G.data, f = G.flags;
  d.lex = Object.keys(GLYPHS);
  d.tkachFate = Q.fate || 'role'; d.tkachSaved = Q.saved || 'network'; d.decryptTo = Q.decrypt || 'gorn';
  f.assarChannel = true;
  $('[data-tab=lex]').hidden = false; drawLex();
  setClock('04:10', 8);
}

ACT[4] = { title: 'Запись', run: act4, rows: act4Rows, preset: act4Preset, note: 'Купель выходит на связь.' };
