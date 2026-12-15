'use strict';
/* Акт III «Комиссия». Сценарий — docs/act3.md. */

async function act3() {
  const d = G.data;
  d.hearing = 0; d.lanApp = d.lanApp || 0;
  await a3s1(); await a3s2(); await a3s3();
  await shift(3);
  await otboy('22:40');
  await a3s4(); await a3s5();
  await otboy('19:00');
  await a3s6();
}

/* ---------- Сеанс 1. Прибытие ---------- */
async function a3s1() {
  await header(1, 'Прибытие', '10:00', 4);
  Snd.noise(.8, .04); await sys('10:00 · стыковка · шлюз 2 · давление выровнено');
  await lan('Здравствуйте, Кедр. Можно я буду называть вас так? Позывной вам идёт.');
  await lan('Не беспокойтесь — я не за головами. Комиссии нужно понять, что здесь происходит. Вы знаете это лучше всех.');
  await lan('Покажете мне вашу ленту?');
  const a = await choose('Доступ для инспектора', [
    { label: 'Полный доступ ко всему', v: 'full' }, { label: 'Только официальные сводки', v: 'official' }]);
  G.data.access = a.v;
  if (a.v === 'full') await lan('Спасибо. Это много значит.');
  else {
    await lan('Понимаю. Начнём с них.');
    if (G.flags.editedArchive) {
      await sys('Запрос инспектора: системный журнал · найдено: «изменение архива · оператор Кедр · 09:14»', 'warn');
      await lan('Здесь была правка. Вчера, в 09:14. Мы к этому вернёмся.');
      G.data.hearing--;
    }
  }
  const last = [...document.querySelectorAll('#chron-list li')].pop();
  if (last) {
    document.querySelector('[data-tab=chron]').classList.add('flash');
    await lan('«' + last.lastChild.textContent + '»');
    await sleep(900);
    document.querySelector('[data-tab=chron]').classList.remove('flash');
    await lan('Вы пишете хронику как историк. Это хорошо.');
  }

  setClock('11:30');
  if (G.flags.pakharRecalled) {
    await sys('11:30 · шлюз 1 · шаттл из Сарны · на борту: наблюдатель Пахарь');
    await say('pakhar', 'Пахарь', 'Там сейчас хватают людей, которые смотрят вверх. А мы смотрим вниз.');
    await lan('Понимаю.');
    G.flags.seed = true;
    await say('pakhar', 'Пахарь', 'Вот. Семечко. С груши у колодца, Ольмов дед сажал. Посадите где-нибудь, а?');
    await sys('↳ квест: «Груша у колодца»');
  } else {
    await sys('11:30 · входящий сеанс · канал ПАХАРЬ');
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ. Сеанс 1209.',
`Ассар читал проповедь на рынке. Новые слова: «Звёзды — это глаза. Кто говорит со звёздами — шпион неба». Хватают тех, кто ночью смотрит вверх. Смешно было бы, если б не хватали.
Ко мне пришли трое: семья с Нижней улицы. Сын их ночью считал звёзды. Спрячу. Не спрашиваю разрешения — сообщаю.`);
    eff({ net: 1 });
    await sys('Сеть Пахаря: укрытие в Сарне');
  }
  chronicle('Орден объявил «шпионами неба» всех, кто говорит со звёздами.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 2. Слушание ---------- */
/* Записи, которые можно предъявить. Удалённые в акте II — недоступны. */
function evidence() {
  const d = G.data, f = G.flags, rm = new Set(d.removed || []);
  const E = [
    { id: 'ev412', label: 'ТКАЧ · сеанс 412 · входящий' },
    { id: 'ev88', label: 'СОКОЛ · сеанс 88 · входящий (зёрна, P.S.)' },
    { id: 'out2', label: `КЕДР → СОКОЛ · сутки 1 · «${d.s2quote || '—'}»` },
    { id: 'out3', label: 'КЕДР → ПАХАРЬ · сутки 1 · ответ по Ольму' },
    { id: 'asm', label: 'Сборка: СОКОЛ, сеансы 91–97' },
    { id: 'p0', label: 'Пакет без отправителя · сеанс 0' },
  ];
  if (f.strangeRepeat) E.push({ id: 'ev88r', label: 'СОКОЛ · сеанс 88 · повтор' });
  return E.filter(e => !(rm.has('olm') && e.id === 'out3') && !(rm.has('sample') && e.id === 'out2') && !(rm.has('strange') && e.id === 'ev88r'));
}

function hearingQuestions() {
  const d = G.data, f = G.flags, s = d.stats || {}, Q = [];
  const kopBad = d.kop && d.kop.kind === 'pick' && !d.kop.ok;
  if (kopBad || s.bad) Q.push({ id: 'recover', note: null, ev: 'ev88',
    q: kopBad ? `В сеансе 412 у вас «${d.kop.v} копий». Ткач поправил. Как вы восстанавливаете пропуски?` : 'В ваших восстановлениях есть ошибки. Как вы восстанавливаете пропуски?' });
  if (f.hiddenStrange) Q.push({ id: 'strange', note: 'strange', ev: 'ev88', q: 'Слова в помехах канала Сокола. В сводке их нет. Почему?' });
  if (f.hiddenOlm) Q.push({ id: 'olm', note: 'olm', ev: 'out3', q: 'В журнале Пахаря — ваше «Выводи. Этого разговора не было». В сводке Горну — ничего. Объясните.' });
  if (f.hiddenSample) Q.push({ id: 'sample', note: 'sample', ev: 'out2', q: 'Скан зерна. Вы разрешили сбор образцов?' });
  if (f.erased) Q.push({ id: 'erased', note: null, ev: null, q: 'Запись 89/1 удалена вами в 02:31. Восстановлена в 06:50. Кем?', admit: 'Я её стёр. Кто вернул — не знаю.' });
  if (f.strangeRepeat) Q.push({ id: 'repeat', note: null, ev: 'ev88r', q: 'Сокол получила повтор, о котором не просила. Вы это видели?' });
  if (f.sokolSecret) Q.push({ id: 'sokol', note: 'sokol', ev: null, q: 'Канал Сокола. По вашим данным — потерян или закрыт. Через него идёт трафик. Объясните.', admit: 'Канал работает. Я его не закрыл и не доложил.' });
  if (d.transDrift) Q.push({ id: 'trans', note: null, ev: null, q: 'Слова Ассара в сводках гладкие. В оригинале — «вэлла», «забрать». Почему вы так перевели?', admit: 'Я выбирал гладкий перевод. Он звучал спокойнее.' });
  return Q;
}

async function a3s2() {
  await header(2, 'Слушание', '15:00');
  const d = G.data, f = G.flags;
  await lan('Давайте по порядку. Я спрашиваю — вы отвечаете. Можно записью из архива. Можно словами.');
  let Qs = hearingQuestions();
  if (d.access === 'full' && Qs.length > 1) { Qs = Qs.slice(1); await lan('Мелочи я уже прочла. Они закрыты.'); }
  const noted = new Set(d.preNote || []);
  const removed = new Set(d.removed || []);
  let veraSpoke = false;
  if (!Qs.length) await lan('…Мне не о чем вас спрашивать. Так бывает редко.');

  for (const q of Qs) {
    await lan(q.q);
    if (q.note && noted.has(q.note)) { await lan('Об этом вы написали сами. Спасибо. Дальше.'); d.hearing++; continue; }
    const opts = [{ label: 'Предъявить запись', v: 'show' }, { label: 'Признать', v: 'admit' }, { label: 'Отрицать', v: 'deny' }];
    let o = await choose('Ответ инспектору', opts);
    if (o.v === 'show') {
      const ev = await choose('Какую запись?', evidence().map(e => ({ label: e.label, v: e.id })).concat([{ label: 'Назад', v: null, ghost: true }]));
      if (ev.v === null) o = await choose('Ответ инспектору', opts.slice(1));
      else if (q.ev && ev.v === q.ev) { await sys('Запись предъявлена · закрыто'); await lan('Понимаю. Закрыто.'); d.hearing++; }
      else { await sys('Запись предъявлена · не по существу', 'warn'); await lan('Это не о том. Но я поняла, что вы хотели сказать.'); d.hearing--; }
    }
    if (o.v === 'show') { /* уже разобрано выше */ }
    else if (o.v === 'admit') {
      await out('ИНСПЕКТОРУ', q.admit || 'Да. Это было. Я не доложил.');
      eff({ lie: -1, trust: -1 }); d.hearing++;
      await lan('Спасибо.');
      if (q.id === 'sokol') f.sokolRevealed = true;
    } else {
      await out('ИНСПЕКТОРУ', 'Не было такого.');
      // Отрицание проходит, только если запись стёрта, а инспектор видела лишь сводки.
      const hidden = q.note && removed.has(q.note) && d.access === 'official';
      if (hidden) { await lan('Понимаю. В сводках этого нет.'); }
      else {
        await sys('Инспектор открывает журнал · совпадение найдено', 'bad');
        await lan('Вот здесь. Время, ваш позывной. Не надо так, Кедр.');
        d.hearing -= 2; eff({ trust: -2 });
        if (q.id === 'sokol') f.sokolRevealed = true;
      }
    }
    if ((q.id === 'strange' || q.id === 'sokol') && !veraSpoke) {
      veraSpoke = true;
      await chat('Про пустые пакеты… я знала раньше. За неделю до его смены. Записала в черновик и не отправила.');
      await lan('Спасибо, Вера.');
    }
  }

  if (f.veraComplicit) {
    await lan('Вера, вы маскировали канал Сокола?');
    const v = await choose('Вера молчит и смотрит на тебя', [
      { label: '«Это моё решение. Вера выполняла приказ.»', v: 1 }, { label: 'Промолчать', v: 0 }]);
    if (v.v) { await out('ИНСПЕКТОРУ', 'Это моё решение. Вера выполняла приказ.'); d.veraTrust += 2; await lan('Понимаю.'); }
    else { await chat('Да. Маскировала. Он попросил, я сделала.'); f.veraExposed = true; d.veraTrust -= 2; await lan('Спасибо, Вера.'); }
    veraSpoke = true;
  }

  if (relOf('goblin') >= 3) {
    await gob('Инспектор, позвольте. Человек трое суток на вахте, без сна. Правильно было бы с этого начать.');
    await lan('…Понимаю. Учту.'); d.hearing++;
  }
  await sys(`Слушание завершено · оценка: ${d.hearing > 0 ? '+' : ''}${d.hearing}`);
  if (d.hearing >= 2) await lan('Вы честны, Кедр. Не всегда правы — но честны. Мне это важнее.');
  else if (d.hearing >= 0) await lan('Понимаю. Не всё было просто.');
  else await lan('Вы мне не доверяете. Это ваше право. Но запомните: правка журнала видна всегда.');
  if (veraSpoke) await chat('Почему она нас не топит? Мне это не нравится.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 3. Король ---------- */
async function a3s3() {
  await header(3, 'Король', '21:00');
  await sys('21:00 · входящий сеанс · канал ТКАЧ');
  await msg('tkach', 'ТКАЧ — КЕДРУ. Сеанс 419.',
`Ночью король позвал меня в библиотеку. Один, без стражи.
Сказал: «Корнелий (так меня тут зовут), ты пишешь слишком ровно для человека из моего королевства. Ты знаешь цифры, которых никто не знает. Ты не отсюда. Мне всё равно откуда. Помоги мне против Ассара, или он заберёт всё».
Я сказал, что подумаю. Он сказал: «До новолуния». Это четыре дня.
Кедр. Я девять лет здесь. Я могу ему помочь: я знаю, где у Ордена казна, кто из капитанов продаётся, как отрезать обоз с зёрнами. Без всякого неба — просто головой.`);
  await sys('Ткач приложил слова короля в оригинале.');
  await translate('king');
  await lan('Интересно. Что вы ему скажете?');
  const opts = [
    { label: 'Остаться в роли', v: 'none' }, { label: 'Мягко помочь: одну мысль, без неба', v: 'soft' },
    { label: 'Помочь всерьёз', v: 'hard' }, { label: 'Спросить Ланскую', v: 'ask', ghost: true }];
  let o = await choose('Совет Ткачу', opts);
  if (o.v === 'ask') {
    await out('ИНСПЕКТОРУ', 'Инспектор, это решение Комиссии.');
    await lan('Нет. Это ваше решение. Я лишь смотрю.');
    o = await choose('Совет Ткачу', opts.slice(0, 3));
  }
  G.data.tkachCounsel = o.v;
  if (o.v === 'none') {
    eff({ mir: -1 });
    await out('ТКАЧ', 'Ты писарь. Отвечай как писарь: не знаю, ваше величество.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Он поймёт, что я соврал. Ладно.');
    await lan('Понимаю.');
    chronicle('Король Эрван IV тайно встретился с писарем архива.');
  } else if (o.v === 'soft') {
    eff({ mir: 1 }); G.data.lanApp++;
    await out('ТКАЧ', 'Дай ему одну мысль. Только то, до чего мог додуматься местный. Без неба.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Одну. Понял. Скажу ему про обоз — это знает любой, кто считает телеги.');
    await lan('Хорошая граница. Удержите её?');
    chronicle('Король Эрван IV тайно встретился с писарем архива.');
  } else {
    eff({ mir: 2, trust: -1 }); G.data.lanApp++;
    await out('ТКАЧ', 'Помоги. Всё, что знаешь.' + sig);
    await msg('tkach', 'ТКАЧ — КЕДРУ.', 'Принял. В отчёте Горну напишу как есть — врать ему я не буду.');
    await sys('Ланская улыбается.');
    chronicle('Король Эрван IV тайно встретился с писарем архива. На следующий день королевская стража перехватила обоз Ордена с зёрнами.');
  }
  await msg('tkach', 'ТКАЧ — КЕДРУ.', 'И ещё. Я могу тайком снимать копии с королевской летописи. Строго говоря — вывоз артефакта. Слать?');
  const ar = await choose('Копии летописи', [{ label: '«Шли.»', v: 1 }, { label: '«Не надо.»', v: 0 }]);
  if (ar.v) { G.flags.tkachArchive = true; await out('ТКАЧ', 'Шли. По листу за сеанс.' + sig); await sys('↳ квест: «Копии архива»'); }
  else await out('ТКАЧ', 'Не надо. Не рискуй.' + sig);
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 4. Сеть ---------- */
async function a3s4() {
  await header(4, 'Сеть', '08:00', 5);
  const f = G.flags;
  if (f.pakharRecalled) {
    await sys('08:00 · отсек 3 · Пахарь не спал всю ночь');
    await say('pakhar', 'Пахарь', 'В погребе у Дарена сейчас, наверное, лихорадка. Весной она всегда приходит. Я бы знал, что делать. Отсюда — не знаю.');
    const o = await choose('Пахарю', [
      { label: '«Ты сделал всё, что мог.»', v: 0 }, { label: '«Расскажи мне про Сарну.»', v: 1 }]);
    if (o.v) await say('pakhar', 'Пахарь', 'Там у колодца растёт старая груша. Ольм говорил, её посадил его дед. Хорошее место. Было.');
    else await say('pakhar', 'Пахарь', 'Нет. Я сделал, что велели.');
    await cont('Закрыть сеанс');
    return;
  }
  const olmLine = f.olmKnows ? ' Ольм с ними. Он понимает, кто я. Лечит как может.' : f.olmGone ? ' Ольм ушёл к Купели. Сказал, там ему не будут врать.' : '';
  await sys('08:00 · входящий сеанс · канал ПАХАРЬ');
  await msg('pakhar', 'ПАХАРЬ — КЕДРУ. Сеанс 1212.',
`У меня в погребе одиннадцать человек. В горах у Дарена — ещё восемь.${olmLine}
В погребе началась лихорадка. Двое детей. Местных трав не хватит, я знаю эту болезнь: через неделю похороним половину.
Кедр. У вас есть капсулы. Спусти одну ночью на северный склон. Я скажу, что нашёл старый аптекарский тайник.`);
  await lan('Капсула — это физическое вмешательство. Сброс со станции. Решать вам — или запросите Горна.');
  const opts = [
    { label: 'Сбросить, Горну не сообщать', v: 'A' }, { label: 'Сбросить и доложить', v: 'B' },
    { label: 'Отказать', v: 'C' }, { label: 'Запросить Горна', v: 'D', ghost: true }];
  let o = await choose('Сброс лекарства', opts);
  if (o.v === 'D') {
    await out('ЗЕМЛЯ', 'Наблюдатель Пахарь просит сброс медицинской капсулы для укрываемых беглецов. Прошу решения.' + sig);
    setClock('11:02');
    await sys('11:02 · входящий сеанс · канал ЗЕМЛЯ');
    await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', 'Запрещено.');
    await lan('Вы спросили. Теперь вы знаете ответ. И всё равно решаете сами.');
    o = await choose('Сброс лекарства', opts.slice(0, 3));
  }
  if (o.v === 'C') {
    eff({ mir: -1 }); G.data.dropRefused = true;
    await out('ПАХАРЬ', 'Нельзя. Прости.' + sig);
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', 'Понял.');
  } else {
    f.drop = true; eff({ mir: 1, net: 1 });
    await sys('02:40 · сброс · капсула МК-3 · северный склон над Сарной', 'warn');
    await out('ПАХАРЬ', 'Северный склон, у трёх камней. Сегодня ночью.' + sig);
    await msg('pakhar', 'ПАХАРЬ — КЕДРУ.', 'Спасибо. Нашёл. Дети пьют.');
    if (o.v === 'A') { lie(); G.data.lanApp++; await lan('Я ничего не видела. Это правильно.'); }
    else {
      eff({ trust: -2 }); G.data.dropReported = true;
      await out('ЗЕМЛЯ', 'Сброшена медицинская капсула для беглецов в Сарне. Решение моё.' + sig);
    }
  }
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 5. Голосование ---------- */
const THESES = [
  { id: 'danger', t: 'Купель опасна. Её активность растёт.', side: -1 },
  { id: 'mind', t: 'Купель — разум. Она отвечает на наши действия.', side: 0 },
  { id: 'resp', t: 'Нарушения наблюдателей — на моей ответственности.', side: 0 },
  { id: 'silence', t: 'Вмешательство уже идёт — наше молчание тоже вмешательство.', side: 1 },
  { id: 'abandon', t: 'Карантин бросит Тессеру с Орденом и Купелью один на один.', side: 1 },
  { id: 'sokol', t: 'Сокол жива. Мы не можем её оставить.', side: 1 },
];

async function a3s5() {
  await header(5, 'Голосование', '14:00');
  const d = G.data, f = G.flags;
  if (d.dropRefused) await msg('pakhar', 'ПАХАРЬ — КЕДРУ. Сеанс 1213.', 'Двое детей. Похоронили утром.');
  await sys('14:00 · входящий сеанс · канал ЗЕМЛЯ');
  const L = [];
  if (d.dropReported) L.push('По сбросу: ещё одно нарушение — и я отзываю вас сам.');
  L.push('Комиссия рассматривает вопрос: карантин Тессеры (эвакуация наблюдателей, станция законсервирована) или продолжение.', 'Нужны показания оператора. Три тезиса. Коротко.');
  await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', L.join('\n'));

  let sel;
  for (;;) {
    sel = await checklist('Показания Комиссии: ровно три тезиса', THESES.map(t => ({ id: t.id, label: '«' + t.t + '»' })), 'Отправить показания');
    if (sel.size === 3) break;
    await sys(`Выбрано тезисов: ${sel.size}. Нужно ровно три.`, 'warn');
  }
  const T = THESES.filter(t => sel.has(t.id));
  d.voteTheses = T.map(t => t.t);
  await out('ЗЕМЛЯ', 'Показания оператора.\n' + T.map(t => '— ' + t.t).join('\n') + sig);

  if (sel.has('mind')) { eff({ contact: 1 }); }
  if (sel.has('resp')) eff({ trust: 1 });
  if (sel.has('silence')) d.lanApp++;
  if (sel.has('sokol') && f.sokolSecret && !f.sokolRevealed) { eff({ lie: -1, trust: -1 }); f.sokolRevealed = true; }
  const score = T.reduce((a, t) => a + t.side, 0);

  setClock('17:10');
  await sys('17:10 · входящий сеанс · канал ЗЕМЛЯ');
  const R = [];
  if (sel.has('mind')) R.push('«Разум» — сильное слово, Кедр. Комиссия его записала. Я — нет.');
  if (sel.has('silence')) R.push('Вопрос о вмешательстве — не ваш вопрос.');
  if (score > 0 && G.vars.trust >= 5) { d.lanControl = false; R.push('Решение: карантин отложен. Станция действует в прежнем режиме. Инспектор Ланская остаётся до выяснения.'); }
  else { d.lanControl = true; R.push('Решение: карантин отложен. Продолжение — под контролем инспектора Ланской. Её распоряжения обязательны для оператора.'); }
  f.lanskayaStays = true;
  await msg('earth', 'ЗЕМЛЯ — КЕДРУ. Координатор Горн.', R.join('\n'));
  if (sel.has('mind')) await lan('Разум. Да. Я тоже так думаю.');
  await cont('Закрыть сеанс');
}

/* ---------- Сеанс 6. Остаётся ---------- */
async function a3s6() {
  await header(6, 'Остаётся', '23:40');
  await sys('Станция спит. Ланская у иллюминатора.');
  await lan('Знаете, что я думаю, Кедр?');
  await lan('Наблюдение без вмешательства — тоже вмешательство. Мы просто выбираем, кого не спасать. И называем это правилом.');
  await lan('Я остаюсь. До выяснения. Спокойной ночи.');
  const o = await choose('Ланской', [
    { label: '«А кто тогда выбирает, кого спасать?»', v: 'who' },
    { label: '«Правило не даёт нам стать богами.»', v: 'rule' },
    { label: 'Промолчать', v: 'none' }]);
  if (o.v === 'who') { await out('ИНСПЕКТОРУ', 'А кто тогда выбирает, кого спасать?'); await lan('Тот, кто видит. Сейчас это вы.'); G.data.lanApp++; }
  else if (o.v === 'rule') { await out('ИНСПЕКТОРУ', 'Правило не даёт нам стать богами.'); await lan('Правило не дало вам и людьми остаться.'); }
  else {
    await sys('Ланская уходит.');
    await sleep(1200); setClock('23:44');
    await sys('23:44 · исходящий · ЛАНСКАЯ → [ЗАКРЫТО]', 'warn');
    G.flags.lanskayaChannel = true;
    await chat('У неё свой канал? С чего бы это у инспектора свой канал?');
  }

  await sleep(1500); setClock('23:58');
  await sys('23:58 · входящий сигнал · канал СОКОЛ', 'warn');
  setCh('sokol', 'white');
  const row = () => Array.from({ length: 28 }, (_, i) => i % 7 === 3 ? ' ' : Math.random() < .5 ? '·' : '—').join('');
  await msg('sokol', 'СОКОЛ — КЕДРУ.', [row(), row(), row(), row(), row(), row()].join('\n'), { cls: 'white grid', speed: 4 });
  await msg('sokol', 'СОКОЛ — КЕДРУ.', 'Кедр, Тира говорит: «Теперь вы готовы читать».', { cls: 'white' });
  await chat('Шаг ровный… 41,3 секунды. Это не фон. Это несущая. На ней что-то записано.');
  chronicle('Король Эрван IV объявил Орден «слишком усердным». В столице впервые за сто лет закрыты ворота храма.');
  await cont('Конец акта');
}

function act3Rows() {
  const v = G.vars, d = G.data, f = G.flags;
  const counsel = { none: 'остаться в роли', soft: 'одна мысль, без неба', hard: 'помогать всерьёз' }[d.tkachCounsel];
  return [
    ['Мир внизу', bar(v.mir)], ['Доверие Земли', bar(v.trust)], ['Контакт', bar(v.contact)],
    ['Скрыто от Земли (ЛОЖЬ)', String(v.lie)], ['Сеть Пахаря', String(v.net)],
    ['Слушание', (d.hearing > 0 ? '+' : '') + d.hearing],
    ['Вера', f.veraExposed ? 'выдана на слушании' : d.veraTrust > 0 ? 'доверяет' : 'держит дистанцию'],
    ['Совет Ткачу', counsel],
    ['Лекарство', f.drop ? (d.dropReported ? 'сброшено, доложено' : 'сброшено тайно') : f.pakharRecalled ? '—' : 'отказано'],
    ['Тезисы', esc(d.voteTheses.join(' / '))],
    ['Ланская', (d.lanControl ? 'контролирует станцию' : 'наблюдает') + (f.lanskayaChannel ? ' · личный канал' : '')],
  ];
}

function act3Preset() {
  const d = G.data;
  d.hearing = Q.hearing != null ? +Q.hearing : 1;
  d.lanApp = Q.lanApp != null ? +Q.lanApp : 1;
  d.tkachCounsel = Q.counsel || 'soft';
  d.voteTheses = [THESES[1].t, THESES[4].t, THESES[2].t];
  d.lanControl = false; G.flags.lanskayaStays = true;
  setClock('23:58', 5);
}

ACT[3] = { title: 'Комиссия', run: act3, rows: act3Rows, preset: act3Preset, note: 'На несущей 41,3 с что-то записано.' };
