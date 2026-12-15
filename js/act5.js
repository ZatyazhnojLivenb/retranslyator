'use strict';
/* Акт V «Зеркало». Сценарий — docs/act5.md.
   Купель говорит словами из словаря несущей: слова, которых игрок не выучил в IV, остаются глифами. */

const KUP_WORD = Object.fromEntries(Object.entries(GLYPHS).map(([id, g]) => [g.w, id]));
/* {слово} → слово, если выучено; иначе глиф. */
function kw(text) {
  return text.replace(/\{([^}]+)\}/g, (_, w) => { const id = KUP_WORD[w]; return !id || lexKnown(id) ? w : GLYPHS[id].c; });
}
/* Сеанс Купели: строки приходят по одной, на такт несущей (в прототипе — укороченный такт). */
async function kupel(head, lines) {
  $('[data-ch=kupel]').hidden = false; setCh('kupel', 'kupel');
  const m = await msg('kupel', head, kw(lines[0]), { speed: 22 });
  const body = m.el.querySelector('.body');
  for (const l of lines.slice(1)) {
    await sleep(2600); Snd.beep(140, .05, .02, 'sine');
    await typeSegs(body, [{ text: '\n' + kw(l) }], { speed: 22 });
  }
  await sleep(1200);
  await typeSegs(body, [{ text: '\nНАБЛЮДЕНИЕ ПРОДОЛЖАЕТСЯ.' }], { speed: 40 });
  return m;
}

async function act5() {
  await a5s1(); await a5s2(); await a5s3();
  if (G.flags.ousted) return;
  await shift(5);
  await otboy('21:00');
  await a5s4(); await a5s5(); await a5s6();
}

/* ---------- Сеанс 1. Голос ---------- */
async function a5s1() {
  await header(1, 'Голос', '00:00', 9);
  await sys('00:00:00 · ВХОДЯЩИЙ СЕАНС · КУПЕЛЬ', 'bad');
  const L = ['{мы} {смотреть} этот {мир} триста лет.', '{мы} {смотреть} ваш {мир} двести лет.', '{мы} {смотреть} {вы} — девять дней.',
    'Зёрна — наша запись. {мы} не {давать}. Они взять.', '{вы} — {смотреть}. {мы} — {смотреть}. {мы} — одно.'];
  if (G.flags.heard) L.push('Кедр. Ты слушать глубоко. {мы} слышать, что ты слушать.');
  await kupel('КУПЕЛЬ — КЕДРУ. Сеанс 1.', L);
  await chat('Она пишет как ты. Это твоя подпись.');
  await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Оператор. Ни слова в ответ без моего разрешения. Подтвердите.');
  const o = await choose('Купель ждёт', [
    { label: 'Подтвердить Горну и молчать', v: 'A' }, { label: 'Ответить: «Кто вы?»', v: 'B' }, { label: 'Ответить: «Зачем вы смотрите?»', v: 'C' }]);
  if (o.v === 'A') {
    eff({ trust: 1 });
    await out('ЗЕМЛЯ', 'Подтверждаю. Молчу.' + sig);
    await kupel('КУПЕЛЬ — КЕДРУ.', G.flags.orderSilence ? ['{вы} молчать. {мы} помнить: {вы} уже так. Сутки 1, сеанс 5.'] : ['{вы} молчать. Это тоже ответ.']);
  } else {
    G.flags.violation3 = true; eff({ trust: -1, contact: o.v === 'B' ? 1 : 2 });
    await out('КУПЕЛЬ', o.v === 'B' ? 'Кто вы?' : 'Зачем вы смотрите?');
    await kupel('КУПЕЛЬ — КЕДРУ.', o.v === 'B' ? ['{мы} — те, кто {смотреть}. Как ты.'] : ['Зачем {вы} {смотреть}?']);
  }
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 2. Счёт ---------- */
function protocol() {
  const f = G.flags, d = G.data, L = [];
  if (d.olm === 'A') L.push('Сутки 1. Аптекарь. {вы} — не дать умереть? Нет. {вы} — {смотреть}.');
  else L.push('Сутки 1. Аптекарь. {вы} — не дать умереть. {вы} — молчать про это.');
  if (d.reply) L.push(`Сутки 2. {вы} сказать {мы}: «${d.reply}».`);
  if (d.sokol === 'evac') L.push('Сутки 2. Ваш наблюдатель. {вы} — приказать уйти. Она — не уйти.');
  if (d.sokol === 'stay') L.push('Сутки 2. Ваш наблюдатель. {вы} — оставить. Она — у {мы}.');
  const hid = ['hiddenSample', 'hiddenStrange', 'hiddenOlm', 'sokolSecret'].filter(k => f[k]).length;
  if (hid) L.push(`{вы} — {смотреть}. {вы} — не сказать своим. ${hid} раз.`);
  if (f.editedArchive) L.push('{вы} — менять запись.');
  if (d.voteTheses && d.voteTheses.length) L.push(`Сутки 5. {вы} решать: «${d.voteTheses[0]}»`);
  if (f.drop) L.push('Сутки 5. {вы} — {давать}. Лекарство. Они — взять. Как наше зерно.');
  if (d.tkachSaved === 'gods') L.push('Сутки 7. {вы} — говорить как бог.');
  if (d.tkachSaved === 'shuttle') L.push('Сутки 7. {вы} — показать корабль.');
  if (d.tkachSaved === 'silence') L.push('Сутки 7. {вы} — молчать. Он — {конец}.');
  if (d.tkachSaved === 'network') L.push('Сутки 7. {вы} — забрать своего. Чужими руками.');
  return L;
}

const PRINCIPLES = {
  strict: { label: '«Не вмешиваться. Никогда. Смотреть и молчать.»',
    match: () => G.vars.lie <= 1 && !G.flags.drop && !['gods', 'shuttle'].includes(G.data.tkachSaved),
    yes: ['Хорошо. {мы} — молчать. С {вы} тоже. {мы} не говорить больше.'],
    no: ['Ты говорить одно, делать другое. Как {мы}.'] },
  help: { label: '«Помогать, если умирают.»',
    match: () => G.flags.drop || ['B', 'C', 'D'].includes(G.data.olm) || ['gods', 'network', 'shuttle'].includes(G.data.tkachSaved),
    yes: ['Хорошо. {мы} — помогать. Вашим тоже. Ваш {мир} умирать — {мы} знать как.'],
    no: ['Ты — дать умереть. Ты — {смотреть}. Почему?'] },
  truth: { label: '«Говорить правду. Им и нам.»',
    match: () => G.vars.lie <= 2 && G.vars.contact >= 4,
    yes: ['Хорошо. Правда: {мы} — боимся. Как {вы}.'],
    no: () => [`Ты — прятать. ${G.vars.lie} раз.`] },
  autonomy: { label: '«Пусть решают сами. Сказать им, что небо смотрит, — и отойти.»',
    match: () => G.vars.mir >= 5 && (G.flags.olmKnows || G.vars.mir >= 6),
    yes: ['Хорошо. {мы} — сказать им. Они — решать.'],
    no: ['Ты — решать за них. Девять дней.'] },
};

async function a5s2() {
  await header(2, 'Счёт', '08:00');
  await sys('08:00 · КУПЕЛЬ · протокол наблюдения · объект: станция «Кедр»', 'bad');
  await kupel('КУПЕЛЬ — КЕДРУ. Сеанс 2.', [...protocol(),
    '{вы} — говорить: невмешательство.', '{вы} — делать: вот это.', '{мы} — делать так же. Триста лет.',
    'Скажи: что правильно? {мы} — сделать как ты скажешь. С ними. И с {вы}.']);
  await chat('Кедр… Она не спрашивает, что правильно для них. Она спрашивает, что правильно для всех. Для нас тоже.');
  const o = await choose('Принцип. Купель применит его к Тессере и к Земле.', Object.entries(PRINCIPLES).map(([k, p]) => ({ label: p.label, v: k })), ins('print', 'знание само дорогу найдёт, если рядом есть тот, кто не врёт.'));
  const p = PRINCIPLES[o.v];
  G.data.principle = o.v;
  await out('КУПЕЛЬ', p.label.replace(/[«»]/g, ''));
  const ok = p.match();
  if (!ok) {
    G.flags.mirrorBreak = true;
    const m = node('div', 'mismatch', 'НЕ СОВПАДАЕТ С ЗАПИСЬЮ'); feed.appendChild(m); scroll();
    Snd.beep(200, .4, .05, 'sawtooth'); await sleep(900);
  }
  const lines = ok ? p.yes : (typeof p.no === 'function' ? p.no() : p.no);
  await kupel('КУПЕЛЬ — КЕДРУ.', lines);
  if (o.v === 'truth' && ok) eff({ contact: 2 });
  await chat('Ты только что ответил за всю Землю. Ты это понимаешь?');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 3. Комиссия раскололась ---------- */
async function a5s3() {
  await header(3, 'Комиссия раскололась', '14:00');
  await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.',
`Оператор. Комиссия приняла решение: станцию закрыть, канал заглушить, Купель объявить объектом карантина. Шаттл за персоналом — через двое суток. До этого — ни одной передачи.`);
  await lan('Координатор, при всём уважении — это бегство. Внизу война. Купель предложила разговор.');
  await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Активной доктрины не существует, инспектор. Официально.');
  await lan('Значит, неофициально.');
  await lan('Кедр. Передайте мне пульт. До прилёта шаттла. Я отвечу за всё, что пойдёт по каналам.');
  const o = await choose('Сторона', [
    { label: 'Горн: подтвердить приказ', v: 'gorn' }, { label: 'Ланская: отдать пульт', v: 'lanskaya' }, { label: '«Пульт остаётся у дежурного»', v: 'none' }],
    subs(G.data.lanControl ? 'По решению Комиссии распоряжения Ланской обязательны для оператора.' : '', G.flags.lanskayaKnown ? 'Ты знаешь: Ланская — из Активной доктрины.' : ''));
  G.data.side = o.v;
  if (o.v === 'gorn') {
    eff({ trust: 2 });
    await out('ЗЕМЛЯ', 'Приказ подтверждаю. Пульт остаётся у меня. Передач не будет.' + sig);
    await lan('Жаль. Вы были готовы.');
    await sys('Ланская уходит в свою каюту.');
  } else if (o.v === 'lanskaya') {
    eff({ trust: -3, lie: 1 });
    await sys('Пульт: второй оператор · Ланская К. А. · полный доступ', 'warn');
    await sleep(1200);
    await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Вы отстранены, оператор…');
    await sleep(1800);
    await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', '…когда прилетит шаттл. До этого вы — единственный, кто умеет работать с каналами. Не делайте глупостей.');
  } else {
    eff({ trust: -1 });
    await lan('Отойдите от пульта, оператор. Я имею полномочия.');
    const vt = G.data.veraTrust || 0;
    if (vt >= 2 && !G.flags.veraExposed) {
      G.data.veraSide = 'player';
      await chat('Он дежурный. Вы — гость.');
      await lan('…Понимаю.');
    } else if (G.flags.veraExposed || vt <= 0) {
      G.data.veraSide = 'lanskaya';
      await sys('Пульт оператора: отключён · управление передано: Ланская К. А.', 'bad');
      await chat('Прости, Кедр. Она хотя бы знает, чего хочет.');
      if (G.vars.trust <= 3) { G.flags.ousted = true; await sys('Оператор Кедр отстранён от дежурства.', 'bad'); return; }
    } else {
      G.data.veraSide = 'none';
      await chat('Я не буду выбирать между вами. Я выключу всё.');
      $('.crt').classList.add('dead');
      await sys('Пульт обесточен до утра.', 'bad');
      await sleep(1500); $('.crt').classList.remove('dead');
      archive('КУПЕЛЬ · сеанс 3 (принят без оператора)', kw('{вы} — спорить. {мы} — тоже спорить. Триста лет.'));
    }
  }
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 4. Тира ---------- */
async function a5s4() {
  await header(4, 'Тира', '05:00', 10);
  const f = G.flags, d = G.data;
  const pakhar = !f.pakharRecalled && !f.pakharCaptured;
  if (pakhar) {
    await sys('05:00 · входящий сеанс · канал ПАХАРЬ');
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ. Сеанс 1455.',
`Тира вышел из Купели. Сам. Идёт к лагерю Ордена, к Ассару. Говорит: «Я скажу им, кто смотрит». Беглецы идут за ним — человек сорок. Безоружные.
Ассар поднял войска. Если они встретятся — я не знаю, что будет.
Мне идти с ними? Мне остановить мальчика?`);
  } else {
    await kupel('КУПЕЛЬ — КЕДРУ.', ['Тира — идти к ним. {мы} — не держать.']);
  }
  const opts = [];
  if (pakhar) opts.push({ label: 'Остановить Тиру', v: 'stopped' });
  if (f.assarChannel) opts.push({ label: 'Предупредить Ассара', v: 'assar' });
  if (pakhar) opts.push({ label: 'Пахарь идёт с ними', v: 'pakhar' });
  opts.push({ label: 'Ничего не делать', v: 'none' });
  const o = await choose('Тира идёт к войскам Ордена', opts);
  d.tiraWarn = o.v;
  if (o.v === 'stopped') {
    await out('ПАХАРЬ', 'Останови мальчика. Любой ценой.' + sig);
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', 'Держу его. Люди разошлись. Он сказал мне: «Вы тоже как Орден».');
    eff({ contact: -1 });
  } else if (o.v === 'assar') {
    await out('ТКАЧ (АССАР)', 'Мальчик идёт с миром. Не стреляйте.');
    await msg('assar', 'ТКАЧ — КЕДРУ.', G.flags.spokeAssar ? 'Вы просите. Второй раз. Хорошо.' : 'Небо заговорило. Хорошо. Я услышал.', { cls: 'enemy' });
    eff({ trust: -1 });
  } else if (o.v === 'pakhar') {
    await out('ПАХАРЬ', 'Иди с ними. Пусть это будет процессия, не войско.' + sig);
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', G.vars.net <= 1 ? 'Дошли. Стрела в плечо — моя. Мальчик цел.' : 'Дошли. Пели. Никто не стрелял.');
    eff({ mir: 1 });
  } else {
    if (d.tkachSaved === 'gods') await sys('Ассар помнит «небесную просьбу». Войска пропускают процессию.', 'warn');
    else { eff({ mir: -2 }); await sys('У лагеря Ордена стреляли. Тира ранен.', 'bad'); }
  }
  if (o.v !== 'stopped' && f.assarChannel) {
    setClock('07:20');
    await msg('assar', 'ТКАЧ — КЕДРУ.', 'Мальчик сказал: над нами — двое. Одни из камня, другие из железа. И оба молчат.\nЭто правда?', { cls: 'enemy' });
    await translate('assar5');
    const a = await choose('Ответ Ассару', [{ label: '«Да.»', v: 1 }, { label: '«Нет.»', v: -1 }, { label: 'Молчать', v: 0 }]);
    d.assarYes = a.v;
    if (a.v === 1) { await out('ТКАЧ (АССАР)', 'Да.'); G.flags.orderKnows = true; await msg('assar', 'ТКАЧ — КЕДРУ.', 'Тогда я молился камню. Сорок лет.', { cls: 'enemy' }); }
    if (a.v === -1) { await out('ТКАЧ (АССАР)', 'Нет.'); eff({ lie: 1 }); if (transKind('assar5') === 'right') { await msg('assar', 'ТКАЧ — КЕДРУ.', 'Я хотел правды, а не утешения.', { cls: 'enemy' }); await gob('Капец. Не туда перевёл. Моя вина.'); } }
  }
  chronicle({ stopped: 'Мальчик из Верхнего Лога вышел из Купели, но был остановлен своими.', assar: 'Мальчик из Купели пришёл в лагерь Ордена. Предстоятель вышел к нему сам.', pakhar: 'К лагерю Ордена пришла процессия из Купели. Никто не стрелял.', none: d.tkachSaved === 'gods' ? 'Войска Ордена пропустили процессию из Купели.' : 'У лагеря Ордена стреляли в процессию из Купели.' }[o.v]);
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 5. Сокол ---------- */
async function a5s5() {
  await header(5, 'Сокол', '12:00');
  setCh('sokol', 'white');
  await msg('sokol', 'СОКОЛ — КЕДРУ. Сеанс 140.',
`Кедр. Я теперь почти всё время там. Это не страшно. Это как библиотека, в которой ты — тоже книга.
Они предлагают меня записать. Целиком. Тогда я останусь, даже когда тело кончится. Как Тира, только навсегда.
Или отпусти меня. Скажи «возвращайся» — и я вернусь. Я ещё помню, как.
Или сдай меня Комиссии, пусть заберут силой. Это тоже честно.
Решай ты. Мне так проще.`, { cls: 'white' });
  const mom = G.flags.sokolMom ? '\nМама пахнет хлебом. Видишь, помню.' : '';
  let opts = [{ label: '«Возвращайся.»', v: 'return' }, { label: '«Пусть запишут.»', v: 'stay' }, { label: '«Сообщу Комиссии.»', v: 'report' }];
  for (;;) {
    const o = await choose('Сокол', opts);
    if (o.v === 'return') {
      await out('СОКОЛ', 'Возвращайся.');
      if ((G.data.sokolPull || 0) >= 1 || G.vars.contact <= 5) {
        G.data.sokolFate = 'return'; eff({ contact: -2 });
        await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Иду. Край опять как сухая вода. Пахарь ждёт у ограды.' + mom, { cls: 'white' });
        break;
      }
      await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Я пытаюсь. Не выходит.', { cls: 'white' });
      opts = opts.filter(x => x.v !== 'return'); continue;
    }
    if (o.v === 'stay') {
      G.data.sokolFate = 'stay'; eff({ contact: 3 });
      await out('СОКОЛ', 'Пусть запишут.');
      await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Хорошо. Последнее — без помех, на моём языке: спасибо, что дал решить тебе. Мне правда так проще.' + mom + '\nНАБЛЮДЕНИЕ ПРОДОЛЖАЕТСЯ.', { cls: 'white', glitch: 0 });
    } else {
      G.data.sokolFate = 'report'; eff({ trust: 2 });
      await out('ЗЕМЛЯ', 'Наблюдатель Сокол жива, внутри Аномалии. Готова к изъятию.' + sig);
      await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Благодарю, оператор. Операцию проведём.');
      await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Хорошо. Ты честный.' + mom, { cls: 'white' });
      setCh('sokol', 'dead');
    }
    break;
  }
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 6. Горн, неофициально ---------- */
async function a5s6() {
  await header(6, 'Горн, неофициально', '23:40');
  await sys('23:40 · канал ЗЕМЛЯ · без заголовка Комиссии · задержка: 0', 'warn');
  const L = [`Кедр. Это не приказ. Я пишу как человек.
Комиссия не знает, что делать. Половина хочет бежать, половина — вмешаться. Я — не знаю.
Завтра одновременно заговорят все: мы, они, Купель. Связь между всеми тремя — только через ваш пульт. Ни у кого больше нет ключа.
Я подпишу всё, что вы передадите. Не подведите — или подведите честно.`];
  if (G.data.side === 'lanskaya') L.push('Инспектор будет смотреть через ваше плечо. Это тоже правда, которую вы можете передать.');
  if (G.data.principle === 'strict' && !G.flags.mirrorBreak) L.push('Купель ответила нам вашими словами. Мне от этого спокойнее. И страшнее.');
  L.push('Горн.');
  await msg('earth', 'ГОРН — КЕДРУ.', L.join('\n'));
  await sleep(1200);
  await sys('СУТКИ 11 · 00:00 · ВСЕ КАНАЛЫ ОТКРЫТЫ', 'bad');
  await cont('Конец акта');
}

function act5Rows() {
  const v = G.vars, d = G.data, f = G.flags;
  return [
    ['Мир внизу', bar(v.mir)], ['Доверие Земли', bar(v.trust)], ['Контакт', bar(v.contact)],
    ['Скрыто от Земли (ЛОЖЬ)', String(v.lie)],
    ['Принцип', esc(PRINCIPLES[d.principle].label) + (f.mirrorBreak ? ' · НЕ СОВПАДАЕТ С ЗАПИСЬЮ' : '')],
    ['Сторона', { gorn: 'Горн', lanskaya: 'Ланская', none: 'пульт у дежурного' }[d.side] + (d.veraSide ? ` · Вера: ${{ player: 'с тобой', lanskaya: 'с Ланской', none: 'ни с кем' }[d.veraSide]}` : '')],
    ['Тира', f.ousted ? '—' : { stopped: 'остановлен', assar: 'Ассар предупреждён', pakhar: 'Пахарь с процессией', none: 'никто не вмешался' }[d.tiraWarn] || '—'],
    ['Сокол', f.ousted ? '—' : { return: 'возвращается', stay: 'записана Купелью', report: 'сдана Комиссии' }[d.sokolFate] || '—'],
  ];
}

function act5Preset() {
  const d = G.data;
  d.principle = Q.principle || 'truth'; d.side = Q.side || 'gorn';
  d.tiraWarn = Q.tira || 'pakhar'; d.sokolFate = Q.sokolFate || 'stay';
  $('[data-ch=kupel]').hidden = false; setCh('kupel', 'kupel');
  setClock('23:40', 10);
}

ACT[5] = { title: 'Зеркало', run: act5, rows: act5Rows, preset: act5Preset,
  get note() { return G.flags.ousted ? 'Ты больше не за пультом.' : 'Завтра все три стороны заговорят одновременно. Через тебя.'; } };
