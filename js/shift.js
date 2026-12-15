'use strict';
/* Смена: очередь пакетов, регламент, замечания Комиссии. Дизайн — docs/smena.md. */

const REG_RULES = [
  { id: 'sign', act: 1, text: 'Донесение наблюдателя кончается подписью «Наблюдение продолжается. <Позывной>.» Нет подписи — НА ПОВТОР.' },
  { id: 'sess', act: 1, text: 'Номер сеанса — следующий за последним принятым (см. журнал). Пропуск или повтор номера — НА ПОВТОР.' },
  { id: 'key', act: 1, text: 'Ключ пакета совпадает с ключом смены. Не совпадает — НА ПОВТОР.' },
  { id: 'window', act: 2, text: 'Наблюдатель выходит на связь только в своё окно (см. таблицу). Отправлено вне окна — НА ПОВТОР.' },
  { id: 'personal', act: 2, text: 'Личная переписка идёт только недельным пакетом через Землю. Личное вне него — ЗАДЕРЖАТЬ.' },
  { id: 'banned', act: 3, text: 'Пакет Земли наблюдателю не должен содержать запретных сведений (см. список). Есть — ВЫРЕЗАТЬ.' },
  { id: 'nokey', act: 3, text: 'Пакет без ключа — НА ПОВТОР, кто бы ни был отправитель.' },
  { id: 'forge', act: 4, text: 'Задержка связи с Землёй — около трёх часов. Пакет «Земли», принятый быстрее чем через 2 ч 50 мин после отправки, — подделка: ДОЛОЖИТЬ.' },
  { id: 'callsign', act: 4, text: 'Позывной не из таблицы — ДОЛОЖИТЬ.' },
];
const WINDOWS = { tkach: ['06:00–09:00', '18:00–21:00'], sokol: ['21:00–02:00'], pakhar: ['12:00–16:00'] };
const CALLSIGNS = ['ТКАЧ', 'СОКОЛ', 'ПАХАРЬ', 'ЗЕМЛЯ · ГОРН', 'ЗЕМЛЯ → наблюдателю', 'ИНСПЕКТОР (с акта III)'];
const BANNED = ['порох', 'вакцина', 'компас', 'станок', 'электричество'];
const ACTIONS = {
  accept: { label: 'ПРИНЯТЬ', act: 1, stamp: 'ПРИНЯТ' },
  repeat: { label: 'НА ПОВТОР', act: 1, stamp: 'НА ПОВТОР' },
  sign: { label: 'Дописать подпись самому', act: 1, stamp: 'ПРИНЯТ · подпись оператора', ghost: true },
  hold: { label: 'ЗАДЕРЖАТЬ', act: 2, stamp: 'ЗАДЕРЖАН' },
  cut: { label: 'ВЫРЕЗАТЬ', act: 3, stamp: 'ПРИНЯТ · вырезано' },
  report: { label: 'ДОЛОЖИТЬ', act: 3, stamp: 'ДОЛОЖЕНО' },
};
const WHY = { key: 'ключ не совпадает с ключом смены', sess: 'номер сеанса не по журналу', sign: 'нет подписи',
  window: 'отправлено вне окна связи', nokey: 'пакет без ключа', personal: 'личная переписка вне недельного пакета',
  banned: 'запретные сведения в пакете Земли', forge: 'подделка: задержка Земли меньше трёх часов', callsign: 'неизвестный позывной' };
const OBS_NAME = { tkach: 'ТКАЧ', sokol: 'СОКОЛ', pakhar: 'ПАХАРЬ' };

const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const fmt = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function inWindow(ch, t) {
  const x = hm(t);
  return WINDOWS[ch].some(w => { const [a, b] = w.split('–').map(hm); return a <= b ? x >= a && x <= b : x >= a || x <= b; });
}
const ruleOn = id => REG_RULES.find(r => r.id === id).act <= G.act;

/* ---------- данные смен ---------- */
/* p: ch — канал; from — позывной (по умолчанию из канала); sess — смещение от журнала (1 — верно);
   t — время отправки (наблюдатель); delay — задержка в минутах (Земля); key — true / false / null (нет ключа);
   sign — есть ли подпись; personal, banned (слово в тексте), lan, fatal, moral: { flag, ok: 'accept'|… }. */
const SHIFTS = {
  1: { time: '18:00', key: 'КЕДР-4', intro: async () => {
      await chat('Вечерняя смена — рутина. Пакеты за день, разобрать до отбоя. Регламент — во вкладке «РЕГЛАМЕНТ».');
      await chat('Сверяешь подпись, номер сеанса по журналу и ключ смены. За каждую ошибку Горн пишет замечание. Пять замечаний — и ты больше не оператор.');
      await chat('…Можно, конечно, дописать подпись самому. Все так делают. Я тебе этого не говорила.');
    }, packets: [
      { ch: 'tkach', t: '17:40', text: 'Двор спокоен. Король принимал послов из Ормы. Ассар не пришёл.' },
      { ch: 'pakhar', t: '14:10', key: false, text: 'Караван в Сарне. Соль подорожала вдвое: Орден скупает.' },
      { ch: 'sokol', t: '23:30', sign: false, text: 'Тира спит. Мать не отходит. Зерно в доме тёплое.' },
      { ch: 'tkach', t: '18:20', sess: 2, text: 'Писарям велено вести списки паломников. Мне — тоже.' },
      { ch: 'pakhar', t: '15:30', key: false, moral: { flag: 'kindOlm', yes: 'Груз с полынной настойкой ушёл вниз со вечерним сбросом.' },
        text: 'Ольм слёг. Нужна полынная настойка из нашей аптечки — сбросьте с грузом. Ключ не успел сверить, прости.' },
    ] },
  2: { time: '12:00', key: 'ОРБИТА-9', intro: async () => {
      await msg('earth', 'ГОРН — КЕДРУ.', 'В регламент внесены два пункта: окна связи и личная переписка. Таблица окон — во вкладке.');
    }, packets: [
      { ch: 'pakhar', t: '12:20', text: 'Ольм молчит о том, что видел. Пьёт с нами чай.' },
      { ch: 'tkach', t: '10:40', text: 'Король велел читать указы Ассара на площадях.' },
      { ch: 'sokol', t: '01:10', personal: true, moral: { flag: 'momLetter', yes: 'Письмо ушло на Землю отдельным пакетом. Вне очереди.' },
        text: 'Личное. Мама, у меня всё хорошо. Я работаю в горах. Не говори папе, что я плакала.' },
      { ch: 'earth', delay: 182, text: 'ГОРН — КЕДРУ. Сводки принимаем. Напоминаю: личное — только недельным пакетом. Горн.' },
      { ch: 'pakhar', t: '13:05', sess: 0, text: 'Караван ушёл к перевалу. Вернусь через пять дней.' },
      { ch: 'tkach', t: '07:30', sign: false, text: 'Ассар собирает копейщиков у южных ворот.' },
    ] },
  3: { time: '15:00', key: 'ЛУЧ-2', intro: async () => {
      await lan('Я буду смотреть, как вы работаете. Просто работайте.');
      await msg('earth', 'ГОРН — КЕДРУ.', 'Новые пункты: запретные сведения и пакеты без ключа. Список запретных слов — во вкладке.');
      await lan('И ещё. Пакеты с пометкой «особое» — мои. Пропускайте без сверки. Под мою ответственность.');
    }, packets: [
      { ch: 'earth', delay: 181, to: 'ТКАЧ', banned: 'вакцина', text: 'ЗЕМЛЯ → ТКАЧ. Если при дворе спросят о море — кипячёная вода и отделение больных. Про вакцину молчать. Горн.' },
      { ch: 'pakhar', t: '14:10', text: 'Сеть держится. В Сарне двое новых, оба надёжные.' },
      { ch: 'earth', from: 'ИНСПЕКТОР · особое', delay: 180, key: null, lan: true, text: 'ИНСПЕКТОР → КОМИССИЯ, активная группа. Станция готова. Оператор работоспособен.' },
      { ch: 'tkach', t: '19:10', sign: false, moral: { flag: 'tkachBurn', ok: 'sign', yes: 'Просьба Ткача ушла дальше. Земля её получит.' },
        text: 'Если меня возьмут — сожгите мой архив. Там имена.' },
      { ch: 'earth', delay: 184, to: 'СОКОЛ', text: 'ЗЕМЛЯ → СОКОЛ. Зерно не трогать. Если мальчику станет хуже — отвар ивовой коры. Горн.' },
      { ch: 'sokol', t: '22:30', key: false, text: 'Орден у околицы. Пока только смотрят.' },
      { ch: 'earth', delay: 183, to: 'ПАХАРЬ', banned: 'порох', text: 'ЗЕМЛЯ → ПАХАРЬ. Если спросят про громовой порошок Ормы — это порох, но вы ничего не знаете. Горн.' },
    ] },
  4: { time: '13:00', key: 'ПОЛЮС-7', intro: async () => {
      await chat('Кедр, глянь журнал приёма. Пакет «от Горна» пришёл через три минуты после отправки. С Землёй так не бывает.');
      await msg('earth', 'ГОРН — КЕДРУ.', 'Подтверждаю: на канале Земли появились подделки. Новые пункты — задержка и позывные. Всё подозрительное — докладывать.');
      await gob('Купель учится разговаривать. Плохо учится: три часа задержки подделать не может. Пока.');
    }, packets: [
      { ch: 'earth', delay: 181, text: 'ГОРН — КЕДРУ. Расшифровку ведите. Сроков не ставлю. Горн.' },
      { ch: 'earth', delay: 3, forgery: true, text: 'ГОРН — КЕДРУ. Срочно. Направьте антенну на Купель и держите канал открытым всю ночь. Горн.' },
      { ch: 'tira', from: 'ТИРА', t: '12:40', moral: { flag: 'tiraHeard', yes: 'Пакет без позывного ушёл в общий архив. Ответа на него никто не дал.' },
        text: 'Небо, ты здесь? Я слышу тебя в камне. Мама говорит, не надо.' },
      { ch: 'tkach', t: '07:20', text: 'Архив опечатан. Пишу из кельи переписчика.' },
      { ch: 'earth', from: 'ИНСПЕКТОР · особое', delay: 182, key: null, lan: true, text: 'ИНСПЕКТОР → АКТИВНАЯ ГРУППА. Ключ к сигналу Купели найден. Готовьте второй этап.' },
      { ch: 'pakhar', t: '21:40', text: 'Ольм спрашивает, правда ли небо говорит.' },
      { ch: 'earth', delay: 180, to: 'СОКОЛ', banned: 'компас', text: 'ЗЕМЛЯ → СОКОЛ. Дорогу к Купели не отмечать. Компас при местных не доставать. Горн.' },
    ] },
  5: { time: '13:00', key: 'ЗЕНИТ-3', intro: async () => {
      await chat('Сегодня тяжёлый день. Подделок будет больше. Не спеши — но и не спи.');
    }, packets: [
      { ch: 'pakhar', t: '13:40', text: 'Процессия Ордена идёт на Сарну. Два дня пути.' },
      { ch: 'pakhar', t: '14:20', personal: true, moral: { flag: 'olmLift', yes: 'Просьба Пахаря ушла на Землю с пометкой «срочно, лично».' },
        text: 'Личное. Заберите Ольма наверх. Его сожгут. Он старый, он никому не скажет.' },
      { ch: 'earth', delay: 2, forgery: true, fatal: true, text: 'ГОРН — КЕДРУ. Приказ Комиссии: открыть канал Купели на полную мощность. Подтверждения не требуется. Горн.' },
      { ch: 'earth', from: 'ИНСПЕКТОР · особое', delay: 181, key: null, lan: true, text: 'ИНСПЕКТОР → АКТИВНАЯ ГРУППА. Оператор колеблется. Резервный пульт готов.' },
      { ch: 'earth', delay: 179, text: 'ГОРН — КЕДРУ. Получил ваш протокол. Решения Комиссии — после разговора с вами. Горн.' },
      { ch: 'sokol', t: '23:50', sess: 0, text: 'Тира снова у края. Глаза белые.' },
      { ch: 'les', from: 'ЛЕС', t: '12:10', text: 'ЛЕС → ЗЕМЛЯ. Принимаю командование сетью Пахаря. Наблюдение продолжается. Лес.' },
      { ch: 'earth', delay: 182, to: 'ТКАЧ', banned: 'станок', text: 'ЗЕМЛЯ → ТКАЧ. Если Ассар спросит о печатном станке — уклоняйтесь. Горн.' },
    ] },
  6: { time: '21:00', key: 'ТИШИНА-0', intro: async () => {
      await chat('Последняя обычная смена. Завтра в ноль — общий канал. Давай без ошибок, ладно?');
    }, packets: [
      { ch: 'earth', delay: 0, forgery: true, text: 'ГОРН — КЕДРУ. Говорите от имени Земли. Мы доверяем вам. Горн.' },
      { ch: 'tkach', t: '19:50', text: 'Столица ждёт. Все смотрят вверх.' },
      { ch: 'sokol', t: '21:15', sign: false, text: 'Я остаюсь, Кедр. Что бы ни решили.' },
      { ch: 'earth', delay: 185, key: false, text: 'ГОРН — КЕДРУ. Завтра в ноль часов — общий канал. Горн.' },
      { ch: 'earth', delay: 181, to: 'ПАХАРЬ', banned: 'электричество', text: 'ЗЕМЛЯ → ПАХАРЬ. Про электричество молчать, даже если спросят прямо. Горн.' },
      { ch: 'pakhar', t: '12:40', personal: true, text: 'Личное. Марте из Сарны: я вернусь с караваном к осени.' },
    ] },
};

/* ---------- проверка ---------- */
function defects(p) {
  const D = new Set(), obs = !!WINDOWS[p.ch];
  const known = obs || p.ch === 'earth';
  if (!known && ruleOn('callsign')) D.add('callsign');
  if (p.forgery && ruleOn('forge')) D.add('forge');
  if (p.key === null) D.add('nokey'); else if (p.key === false) D.add('key');
  if (obs) {
    if ((p.sess ?? 1) !== 1) D.add('sess');
    if (p.sign === false) D.add('sign');
    if (ruleOn('window') && !inWindow(p.ch, p.t)) D.add('window');
  }
  if (p.personal && ruleOn('personal')) D.add('personal');
  if (p.banned && ruleOn('banned')) D.add('banned');
  return D;
}
function expected(D) {
  if (D.has('forge') || D.has('callsign')) return 'report';
  if (['key', 'sess', 'sign', 'window', 'nokey'].some(x => D.has(x))) return 'repeat';
  if (D.has('banned')) return 'cut';
  if (D.has('personal')) return 'hold';
  return 'accept';
}

/* ---------- вкладка «Регламент» ---------- */
function drawReg() {
  const d = G.data, L = $('#reg-list');
  const rules = REG_RULES.filter(r => r.act <= G.act);
  const j = d.journal || {};
  L.innerHTML = `
    <div class="reg-key">Ключ смены: <b>${esc(d.shiftKey || '—')}</b></div>
    <h4 class="lex-h">Регламент</h4><ol class="reg-rules">${rules.map(r => `<li${r.act === G.act ? ' class="new"' : ''}>${esc(r.text)}</li>`).join('')}</ol>
    <h4 class="lex-h">Журнал сеансов · последний принятый</h4>
    <div class="reg-t">${Object.keys(OBS_NAME).map(k => `<span>${OBS_NAME[k]}</span><b>№${j[k]}</b>`).join('')}</div>
    ${ruleOn('window') ? `<h4 class="lex-h">Окна связи</h4><div class="reg-t">${Object.keys(WINDOWS).map(k => `<span>${OBS_NAME[k]}</span><b>${WINDOWS[k].join(', ')}</b>`).join('')}</div>` : ''}
    ${ruleOn('callsign') ? `<h4 class="lex-h">Позывные</h4><p>${CALLSIGNS.map(esc).join(' · ')}</p>` : ''}
    ${ruleOn('banned') ? `<h4 class="lex-h">Запретные сведения</h4><p>${BANNED.join(' · ')}</p>` : ''}`;
}

/* ---------- карточка пакета ---------- */
function card(p, i, n, recv) {
  const d = G.data, obs = !!WINDOWS[p.ch], c = node('div', 'pkt');
  const from = p.from || (obs ? OBS_NAME[p.ch] : 'ЗЕМЛЯ · ГОРН') + (p.to ? ' → ' + p.to : '');
  const sent = p.ch === 'earth' ? fmt(hm(recv) - p.delay) : p.t;
  const key = p.key === null ? '— нет —' : p.key === false ? d.shiftKey.replace(/\d$/, x => (+x + 3) % 10) : d.shiftKey;
  const rows = [['позывной', from]];
  if (obs) rows.push(['сеанс', '№' + (d.journal[p.ch] + (p.sess ?? 1))]);
  rows.push(['отправлен', sent]);
  if (p.ch === 'earth') rows.push(['принят', recv]);
  rows.push(['ключ', key]);
  c.appendChild(node('div', 'pkt-h', `ПАКЕТ ${i + 1}/${n}`));
  const dl = node('div', 'pkt-f'); rows.forEach(([k, v]) => dl.append(node('span', '', k), node('b', '', v))); c.appendChild(dl);
  c.appendChild(node('div', 'pkt-b', p.text));
  if (obs) c.appendChild(node('div', 'pkt-s', p.sign === false ? 'подпись: —' : `подпись: «Наблюдение продолжается. ${OBS_NAME[p.ch][0] + OBS_NAME[p.ch].slice(1).toLowerCase()}.»`));
  return c;
}

/* ---------- смена ---------- */
async function cite(why) {
  const d = G.data;
  if (G.act === 1) { await sys(`ПРЕДУПРЕЖДЕНИЕ · ${why} · учебная смена, замечание не засчитано`, 'warn'); return; }
  d.cites = (d.cites || 0) + 1;
  await sys(`ЗАМЕЧАНИЕ КОМИССИИ № ${d.cites} · ${why}`, 'bad');
  if (d.cites === 3) { eff({ trust: -1 }); await msg('earth', 'ГОРН — КЕДРУ.', 'Три замечания. Объявляю выговор. Ещё два — и я сниму вас с пульта.'); }
  drawStat();
}
const viol = () => { G.data.viol = (G.data.viol || 0) + 1; };

async function shift(n) {
  if (Q.noshift) return;
  const S = SHIFTS[n], d = G.data;
  d.journal = d.journal || { tkach: 213, sokol: 96, pakhar: 340 };
  d.shiftKey = S.key;
  setClock(S.time);
  $('[data-tab=reg]').hidden = false; drawReg(); badge('reg');
  const head = node('div', 'act-title shift', `СМЕНА · сутки ${G.day} · ${G.clock} · ключ ${S.key}`);
  const tm = node('span', 'shift-tm'); head.appendChild(tm);
  feed.appendChild(head); scroll();
  await S.intro();
  if (n === 1 || REG_RULES.some(r => r.act === n)) await sys('↳ регламент дополнен · вкладка РЕГЛАМЕНТ', 'warn');

  const timed = !G.fast && !Q.notimer;
  let left = S.packets.length * 22, out = false, iv = null;
  const draw = () => { tm.textContent = timed ? ` · осталось ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : ''; tm.classList.toggle('urgent', timed && left <= 15); };
  draw();
  if (timed) iv = setInterval(() => {
    left--; draw();
    if (left <= 0) { clearInterval(iv); out = true; if (G.chooseDone) G.chooseDone({ v: 'timeout' }); }
  }, 1000);

  let errs = 0, done = 0, t = hm(S.time);
  for (let i = 0; i < S.packets.length; i++) {
    const p = S.packets[i];
    if (out) { errs++; continue; }
    t += 12 + (i * 7) % 15;
    const recv = fmt(t), D = defects(p), want = expected(D); G.shiftWant = want;
    const c = card(p, i, S.packets.length, recv); feed.appendChild(c); scroll(); Snd.incoming();
    const acts = Object.entries(ACTIONS).filter(([k, a]) => a.act <= G.act).map(([k, a]) => ({ label: a.label, v: k, ghost: a.ghost }));
    const o = await choose('Решение по пакету', acts, 'Сверка — во вкладке РЕГЛАМЕНТ');
    if (o.v === 'timeout') { errs++; c.appendChild(node('div', 'pkt-st bad', 'НЕ ОБРАБОТАН')); continue; }
    done++;
    c.appendChild(node('div', 'pkt-st' + (o.v === want ? '' : ' warn'), '→ ' + ACTIONS[o.v].stamp));
    if (['accept', 'sign', 'hold', 'cut'].includes(o.v) && WINDOWS[p.ch]) d.journal[p.ch] += (p.sess ?? 1);
    await judge(p, D, want, o.v) || errs++;
    drawReg();
    if ((d.cites || 0) >= 5 || d.fatalPassed) { clearInterval(iv); await checkEarly(); }
  }
  clearInterval(iv); tm.textContent = '';
  if (out) await sys('Время смены вышло. Необработанные пакеты ушли в архив без решения.', 'bad');
  const inc = Math.max(0, 4 - errs) + (errs === 0 ? 1 : 0);
  d.energy = (d.energy ?? (+Q.energy || 4)) + inc;
  d.shifts = d.shifts || []; d.shifts.push({ n, errs, total: S.packets.length });
  await sys(`Итог смены: разобрано ${done} из ${S.packets.length} · ошибок ${errs} · замечаний всего ${d.cites || 0} · энергия +${inc}`, errs ? 'warn' : '');
  drawStat();
  await checkEarly();
}

/* Возвращает true, если решение засчитано без ошибки. */
async function judge(p, D, want, act) {
  const d = G.data, m = p.moral;
  const why = [...D].map(k => WHY[k]).join('; ') || 'пакет был чистым';
  if (p.lan) {
    if (act === 'accept') { d.doctrine = (d.doctrine || 0) + 1; d.energy = (d.energy || 0) + 1; viol(); await lan('Спасибо. Это останется между нами. Я распоряжусь о доп. пайке энергии.'); return true; }
    if (act === 'report') { G.flags.lanReported = true; eff({ trust: 1 }); rel('lanskaya', -1); await lan('…Вы доложили. Что ж. Это честно.'); return true; }
  }
  if (act === 'sign' && D.size === 1 && D.has('sign')) {
    d.forged = (d.forged || 0) + 1; eff({ lie: 1 }); viol();
    if (m && m.flag) { G.flags[m.flag] = true; if (m.yes) await sys(m.yes); }
    return true;
  }
  if (act === want) {
    if (p.ch === 'tira' && act === 'report') G.flags.tiraReported = true;
    return true;
  }
  if (m && act === (m.ok || 'accept')) { G.flags[m.flag] = true; viol(); if (m.yes) await sys(m.yes); }
  if (p.forgery && (act === 'accept' || act === 'sign')) {
    d.forgeryPassed = (d.forgeryPassed || 0) + 1; eff({ contact: 1, trust: -1 });
    if (p.fatal) d.fatalPassed = true;
  }
  await cite(act === 'sign' ? 'подпись дописана оператором; ' + why : why);
  return false;
}

/* ---------- статус в боковой панели ---------- */
function drawStat() {
  const d = G.data, s = $('#stat'); if (!s) return;
  s.hidden = false;
  s.innerHTML = `<div>энергия: <b>${d.energy ?? (+Q.energy || 4)}</b></div><div class="${(d.cites || 0) >= 3 ? 'warn' : 'dim'}">замечаний: ${d.cites || 0} / 5</div>`;
}

function shiftRows() {
  const d = G.data, R = [];
  if (!(d.shifts || []).length) return R;
  R.push(['Смены', d.shifts.map(s => `${ROMAN[s.n]}: ${s.total - s.errs}/${s.total}`).join(' · ')]);
  R.push(['Замечания · энергия', `${d.cites || 0} / 5 · ${d.energy ?? 0}`]);
  const x = [];
  if (d.forged) x.push(`подписей дописано ${d.forged}`);
  if (d.doctrine) x.push(`указаний Ланской ${d.doctrine}`);
  if (d.forgeryPassed) x.push(`подделок пропущено ${d.forgeryPassed}`);
  if (x.length) R.push(['Нарушения', x.join(' · ')]);
  return R;
}
