'use strict';
/* «Гоблин» — переводчик Комиссии. «Правильный перевод», словарь Тессеры, подсказки «Разведопроса».
   Сценарий — docs/goblin-otboy.md. */

dossierInit([
  { id: 'goblin', grp: 'st', known: true, name: '«Гоблин»', role: 'переводчик Комиссии', desc: 'Лингвист. До Комиссии — оперативник. Переводит всё, что говорят на Тессере, — «правильно», как он сам выражается.' },
]);

const gob = text => say('goblin', 'Гоблин', text);

function rel(who, n) {
  const d = G.data;
  if (who === 'vera') { d.veraTrust = (d.veraTrust || 0) + n; return; }
  d.rel = d.rel || {}; d.rel[who] = (d.rel[who] || 0) + n;
}
const relOf = who => who === 'vera' ? (G.data.veraTrust || 0) : ((G.data.rel || {})[who] || 0);

/* Подсказка из «Разведопроса» — подзаголовок к выбору. */
const ins = (key, text) => G.flags['ins_' + key] ? 'Разведопрос: ' + text : '';
const subs = (...a) => a.filter(Boolean).join(' · ');

/* ---------- словарь Тессеры ---------- */
function tesWord(tes, ru) {
  const d = G.data; d.tesWords = d.tesWords || [];
  if (d.tesWords.some(w => w[0] === tes)) return;
  d.tesWords.push([tes, ru]);
  $('[data-tab=lex]').hidden = false; drawLex(); badge('lex');
  feed.appendChild(node('div', 'sys', `↳ словарь Тессеры: «${tes}» — ${ru}`)); scroll();
}

/* ---------- «правильный перевод» ---------- */
const TRANS = {
  assar1: { who: 'проповедь Ассара', orig: 'Ниш-ка’ур вэлла арэн-тис.',
    lit: 'Купель взяла в себя тех, кто прав.', smooth: 'Купель приняла праведных.',
    right: 'Купель забрала своих. Остальным — ждать суда.',
    note: '«Вэлла» у них — не «принять», а «забрать». Как добычу. Никакой благодати, народ, тут угроза.', ok: true, word: ['вэлла', 'забрать'] },
  assar2: { who: 'указ Ассара', orig: 'Ниш-ка арэн. Тис-нэ ур, ксан-тис арэн-вэ ул.',
    lit: 'Купель — дверь. Кого назвали — войдёт. Прочие стоят у двери и бьют недостойных.',
    smooth: 'Купель — дверь. Входят лишь те, кого позовут. Остальные будут охранять дверь от недостойных.',
    right: 'Купель — дверь. Ключ у Ордена.',
    note: '«Кого назвали» — это кого Орден назвал. Не Купель. Всё остальное — для красоты.', ok: true, word: ['арэн', 'дверь'] },
  king: { who: 'слова короля Эрвана', orig: 'Корнэ, ор-тэ ма ксар Ассар. Ксар вэлла.',
    lit: 'Корнелий, будь со мной против Ассара. Он заберёт всё.',
    smooth: 'Помоги мне против Ассара, или он заберёт всё.',
    right: 'Помоги — или я сдам тебя Ассару.',
    note: 'Король угрожает, я вам категорически говорю. Так короли и просят.', ok: false, word: ['ксар', 'всё'] },
  assar4: { who: 'Ассар через камень Ткача', orig: 'Тэ-ссар ул-нэ, ар Корнэ фэлла вэнэ-т. Нэ тэ-ссар — ош.',
    lit: 'Ответьте — тогда писарь будет жить. Не ответите — огонь.',
    smooth: 'Ответьте мне. Или на рассвете писаря сожгут как шпиона неба.',
    right: 'Это торг, а не угроза. Ему нужен разговор, а не писарь.',
    note: 'Смотри: «тогда» стоит впереди. Он сначала предлагает, потом пугает. Торгуется.', ok: true, word: ['тэ-ссар', 'ответить'] },
  assar5: { who: 'вопрос Ассара', orig: 'Ул-нэ ксан. Ош-та, мэр-та. Ксан нэ тэ-ссар. Вэр?',
    lit: 'Над нами двое. Каменные и железные. Оба не отвечают. Правда?',
    smooth: 'Мальчик сказал: над нами — двое. Одни из камня, другие из железа. И оба молчат. Это правда?',
    right: 'Он не спрашивает. Он просит сказать «нет».',
    note: 'Голос дрожит, «вэр» в конце протянул. Так спрашивают, когда ответ знают и боятся.', ok: false, word: ['ул-нэ', 'небо'] },
  assar6: { who: 'вопрос Тессеры', orig: 'Ул-нэ ксан. Вэр-та фэлла?',
    lit: 'Оба неба. Вы будете держать нас?',
    smooth: 'Небесные. Оба неба. Вы будете нам мешать?',
    right: '«Мешать» у них — «держать за руку». Он спрашивает, будете ли вы их держать.',
    note: 'Тут слово одно на два смысла: и «не пускать», и «вести». Решай, что он имел в виду.', ok: true, word: ['фэлла', 'держать'] },
};
const transKind = id => ((G.data.trans || []).find(t => t.id === id) || {}).kind;

async function translate(id) {
  const t = TRANS[id], d = G.data; d.trans = d.trans || [];
  await sys(`Оригинал · ${t.who} · язык Нисхождения`, 'warn');
  feed.appendChild(node('div', 'orig', t.orig)); scroll();
  if (!d.gobGreeted) { d.gobGreeted = true; await gob('Я вас категорически приветствую. Перевожу.'); }
  await gob('Правильный перевод такой: «' + t.right + '»');
  await gob(t.note);
  const o = await choose('Перевод в архив и сводку Земле', [
    { label: 'Дословно: «' + t.lit + '»', v: 'lit' },
    { label: 'Литературно: «' + t.smooth + '»', v: 'smooth' },
    { label: 'Правильный перевод (Гоблин)', v: 'right' }]);
  d.trans.push({ id, kind: o.v });
  if (o.v === 'smooth') d.transDrift = (d.transDrift || 0) + 1;
  if (o.v === 'right') { rel('goblin', 1); if (!t.ok) d.transWrong = (d.transWrong || 0) + 1; }
  if (o.v === 'lit') await gob('Дословно так дословно. Зато честно.');
  tesWord(...t.word);
  return { lit: t.lit, smooth: t.smooth, right: t.right }[o.v];
}

/* ---------- подсказки Гоблина в расшифровке (акт IV) ---------- */
const GOB_GUESS = { mir: 'звезда', smotret: 'смотреть', davat: 'давать', konec: 'сон', my: 'мы', vy: 'они' };

/* ---------- строки итога акта: люди станции ---------- */
function lifeRows() {
  const d = G.data, f = G.flags, R = [];
  const ppl = [`Вера ${relOf('vera')}`, `Гоблин ${relOf('goblin')}`];
  if (G.act >= 3) ppl.push(`Ланская ${relOf('lanskaya')}`);
  R.push(['Люди станции', ppl.join(' · ')]);
  const off = Object.entries(d.off || {}).map(([k, n]) => `${OFF[k].short} ${n}/${OFF[k].eps.length}`);
  if (off.length) R.push(['Отбой', off.join(' · ')]);
  if ((d.tesWords || []).length) R.push(['Словарь Тессеры', d.tesWords.map(w => w[0]).join(', ')]);
  const q = [];
  if (f.antennaFixed) q.push('антенна починена'); else if (f.antennaStarted) q.push('антенна фонит');
  if (f.chronRead) q.push('летопись прочитана'); else if (f.tkachArchive) q.push('летопись у тебя');
  if (f.pearSprout) q.push('груша проросла'); else if (f.seed) q.push('семечко груши');
  if (q.length) R.push(['Квесты', q.join(' · ')]);
  if ((d.letters || []).length) R.push(['Письма', d.letters.map(l => (l.sent ? '✓ ' : '✕ ') + l.to).join(' · ')]);
  return R;
}
