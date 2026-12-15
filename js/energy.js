'use strict';
/* Энергобюджет станции: распределение в начале каждого ОТБОЯ. Дизайн — docs/smena.md, раздел 2. */

async function budget() {
  if (Q.noshift) return;
  const d = G.data, f = G.flags;
  d.energy = d.energy ?? (+Q.energy || 4);
  const items = [];
  const life = d.energy >= 2;
  items.push({ id: 'life', cost: 2, label: `Жизнеобеспечение · 2${life ? '' : ' · НЕ ХВАТАЕТ'}`, checked: life, locked: true });
  items.push({ id: 'heat', cost: 1, label: `Обогрев каюты Веры · 1${d.cold ? ` · без обогрева уже ${d.cold} ноч.` : ''}`, checked: true });
  if (d.pearSpot && !f.pearDead) items.push({ id: 'garden', cost: 1, label: 'Оранжерея: груша · 1', checked: true });
  if (f.antennaFixed) items.push({ id: 'antenna', cost: 1, label: 'Фильтр антенны · 1', checked: true });
  items.push({ id: 'home', cost: 1, label: 'Связь с домом · 1 (иначе письма не уйдут)', checked: false });

  let sel;
  for (;;) {
    sel = await checklist(`Энергия станции: ${d.energy}. Распределить на ночь.`, items, 'Утвердить');
    if (life) sel.add('life');
    const cost = items.filter(it => sel.has(it.id)).reduce((s, it) => s + it.cost, 0);
    if (cost <= d.energy) { d.energy -= cost; break; }
    await sys(`Нужно ${cost}, есть ${d.energy}. Урежь расходы.`, 'warn');
  }

  if (sel.has('life')) d.lifeDebt = 0;
  else { d.lifeDebt = (d.lifeDebt || 0) + 1; await sys('Жизнеобеспечение на минимуме. Температура в модулях — +9 °C.', 'bad'); }

  if (sel.has('heat')) d.cold = 0;
  else {
    d.cold = (d.cold || 0) + 1;
    if (d.cold >= 3 && !f.veraSick) { f.veraSick = true; rel('vera', -2); await chat('Кх… Ничего. Просто простыла. Третья ночь без обогрева — бывает.'); }
    else await chat(d.cold === 1 ? 'У меня в каюте опять холодно. Ладно, посплю в свитере.' : 'Кедр, я понимаю, энергия. Но я мёрзну.');
  }

  if (d.pearSpot && !f.pearDead) {
    if (sel.has('garden')) d.pearSkip = 0;
    else if ((d.pearSkip = (d.pearSkip || 0) + 1) >= 2) { f.pearDead = true; f.pearSprout = false; await sys('Оранжерея: росток груши погиб без света.', 'bad'); }
  }
  if (f.antennaFixed && !sel.has('antenna')) { eff({ contact: -1 }); await sys('Фильтр антенны отключён на ночь. Фон Купели снова в канале Тессеры.', 'warn'); }
  d.homePaid = sel.has('home');
  drawStat();
  await checkEarly();
}
