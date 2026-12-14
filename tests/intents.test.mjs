// Testy psaní s Hayes a kalkulačky:  node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { INTENTS, FALLBACK, matchIntent, respond, applyUndo, norm, lev, parseQty, findFood } from '../js/intents.js';

const T = '2026-12-14';
const NOW = new Date('2026-12-14T15:20');
function st() {
  const s = L.defaultState();
  s.onboarded = true;
  s.startedOn = L.addDays(T, -10);
  return s;
}
const say = (s, text, extra = {}) => respond(text, { state: s, now: NOW, today: T, rand: () => 0, ...extra });
const hid = (s, name) => s.habits.find((h) => norm(h.name) === norm(name)).id;

test('aspoň 250 záměrů, každý s unikátním id a frázemi', () => {
  const ids = INTENTS.map((i) => i.id);
  assert.ok(ids.length >= 250, `záměrů je jen ${ids.length}`);
  assert.equal(new Set(ids).size, ids.length, 'id záměrů se opakují');
  for (const it of INTENTS) {
    assert.ok(it.phrases.length > 0, `${it.id} nemá fráze`);
    assert.ok(it.replies.length > 0 || it.act, `${it.id} nemá odpověď`);
  }
  assert.ok(FALLBACK.length >= 8);
});

test('pokrytá témata', () => {
  const ids = new Set(INTENTS.map((i) => i.id));
  for (const id of ['hello', 'how_are_you', 'thanks', 'bye', 'tired', 'sad', 'stressed', 'joke', 'streak', 'left', 'heavy_on', 'heavy_off', 'settings', 'help', 'calc_open', 'kcal_need', 'protein_need', 'insult_dumb', 'clear_chat', 'open_food', 'open_stats']) {
    assert.ok(ids.has(id), `chybí ${id}`);
  }
});

test('norm a lev: diakritika, velká písmena, interpunkce', () => {
  assert.equal(norm('  Ahój!!! Jak se MÁŠ?? '), 'ahoj jak se mas');
  assert.equal(lev('kalkulacka', 'kalkulacka'), 0);
  assert.equal(lev('kalkulacka', 'kalkulakca'), 2);
  assert.ok(lev('abc', 'xyzxyz') > 2);
});

test('tolerantní hledání: přesně, bez diakritiky, s překlepy', () => {
  const id = (t) => (matchIntent(t) || { intent: { id: null } }).intent.id;
  assert.equal(id('Ahoj'), 'hello');
  assert.equal(id('AHOJ!!!'), 'hello');
  assert.equal(id('Jak se máš?'), 'how_are_you');
  assert.equal(id('jak se mas'), 'how_are_you');
  assert.equal(id('jak se maš'), 'how_are_you');
  assert.equal(id('dekuju'), 'thanks');
  assert.equal(id('Děkuji!'), 'thanks');
  assert.equal(id('řekni vtip'), 'joke');
  assert.equal(id('rekni vtyp'), 'joke');
  assert.equal(id('co mi zbývá'), 'left');
  assert.equal(id('co mi zbiva'), 'left');
  assert.equal(id('kalkulačka'), 'calc_open');
  assert.equal(id('kalkulacla'), 'calc_open');
  assert.equal(id('jsem unavený'), 'tired');
  assert.equal(id('jsem unaveny moc'), 'tired');
});

test('nesmysl dostane laskavou záložní odpověď', () => {
  const s = st();
  const r = say(s, 'qwrtzp xkcd blorp');
  assert.equal(r.id, 'fallback');
  assert.ok(r.text.length > 10);
  assert.ok(!r.text.includes('{'), 'nevyplněná proměnná');
  assert.ok(r.chips && r.chips.length);
  const r2 = respond('qwrtzp xkcd blorp', { state: s, now: NOW, today: T, rand: () => 0, last: r.text });
  assert.notEqual(r2.text, r.text, 'záložní odpověď se neopakuje hned po sobě');
});

test('odpovědi nemají nevyplněné proměnné', () => {
  const s = st();
  for (const it of INTENTS) {
    const r = say(st(), it.phrases[0]);
    assert.ok(!/\{\w+\}/.test(r.text), `${it.id}: ${r.text}`);
  }
  void s;
});

test('odškrtnutí a zrušení návyku', () => {
  const s = st();
  const cteni = hid(s, 'Čtení');
  let r = say(s, 'Splnil jsem čtení');
  assert.equal(r.id, 'tick');
  assert.ok(r.changed);
  assert.ok(L.doneIds(s, T).includes(cteni));
  r = say(s, 'splnil jsem cteni');
  assert.equal(r.id, 'tick_already');
  r = say(s, 'zrus čtení');
  assert.equal(r.id, 'untick');
  assert.ok(!L.doneIds(s, T).includes(cteni));
  r = say(s, 'dneska jsem cvičil a četl');
  assert.equal(r.id, 'tick');
  assert.ok(L.doneIds(s, T).includes(cteni));
  assert.ok(L.doneIds(s, T).includes(hid(s, 'Ranní cvičení')));
});

test('zpět vrátí poslední akci z chatu', () => {
  const s = st();
  const r = say(s, 'splnil jsem posilovnu');
  assert.equal(r.id, 'tick');
  const u = say(s, 'zpět', { lastUndo: r.undo });
  assert.equal(u.id, 'undo_done');
  assert.equal(L.doneIds(s, T).length, 0);
  const s2 = st();
  const r2 = say(s2, 'meditoval jsem');
  assert.ok(applyUndo(s2, r2.undo));
  assert.equal(L.doneIds(s2, T).length, 0);
});

test('zápis jídla s množstvím: snědl jsem 2 vejce', () => {
  const s = st();
  const r = say(s, 'snědl jsem 2 vejce');
  assert.equal(r.id, 'food_add');
  const meals = L.getDay(s, T).meals;
  assert.equal(meals.length, 1);
  assert.match(meals[0].name, /^2× Vejce/);
  const egg = findFood(['vejce']).food;
  assert.equal(meals[0].kcal, Math.round(egg.kcal * 2));
  assert.ok(applyUndo(s, r.undo));
  assert.equal(L.getDay(s, T).meals.length, 0);
});

test('množství slovem a v gramech', () => {
  const egg = findFood(['vejce']).food;
  assert.equal(parseQty('dvě vejce', egg), 2);
  assert.equal(parseQty('pul', egg), 0.5);
  assert.equal(parseQty('vejce', egg), 1);
});

test('neznámé jídlo nabídne ruční zápis', () => {
  const s = st();
  const r = say(s, 'snědl jsem zzyzx');
  assert.equal(r.id, 'food_unknown');
  assert.equal(L.getDay(s, T).meals.length, 0);
});

test('otázka na živiny', () => {
  const s = st();
  const r = say(s, 'kolik kalorií má rohlík');
  assert.equal(r.id, 'food_info');
  assert.match(r.text, /kcal/);
  assert.equal(L.getDay(s, T).meals.length, 0, 'otázka nic nezapisuje');
});

test('těžký den zapnout, vypnout a vrátit', () => {
  const s = st();
  let r = say(s, 'těžký den');
  assert.equal(r.id, 'heavy_on');
  assert.ok(L.getDay(s, T).heavy);
  r = say(s, 'zpet', { lastUndo: r.undo });
  assert.equal(r.id, 'undo_done');
  assert.ok(!L.getDay(s, T).heavy);
  say(s, 'mam tezky den');
  r = say(s, 'zruš těžký den');
  assert.equal(r.id, 'heavy_off');
  assert.ok(!L.getDay(s, T).heavy);
});

test('série, co zbývá, kalkulačka a záložky', () => {
  const s = st();
  assert.equal(say(s, 'jaká je moje série').id, 'streak');
  const left = say(s, 'co mi zbývá');
  assert.equal(left.id, 'left');
  assert.equal(say(s, 'kalkulačka').open, 'calc');
  assert.equal(say(s, 'kolik kalorií mám jíst').open, 'calc');
  assert.equal(say(s, 'nastavení').tab, 'settings');
  assert.equal(say(s, 'smaž chat').clear, true);
});

test('příklady z návodu fungují', () => {
  const s = st();
  assert.equal(say(s, 'dal jsem si rohlík').id, 'food_add');
  assert.equal(say(s, 'kolik kalorií má banán').id, 'food_info');
  assert.equal(say(s, 'help').id, 'help');
  assert.equal(say(s, 'jsem ve stresu').id, 'stressed');
});

// ---------- kalkulačka ----------
test('Mifflin-St Jeor: muž 25 let, 180 cm, 80 kg, středně, udržet', () => {
  const v = L.validateProfile({ sex: 'm', age: 25, height: 180, weight: 80, activity: 'mod', goal: 'keep' });
  assert.ok(v.ok);
  const r = L.calcTargets(v.profile);
  assert.equal(r.bmr, 1805);
  assert.equal(r.tdee, 2800);
  assert.equal(r.kcal, 2800);
  assert.equal(r.protein, 130);
  assert.equal(r.floored, false);
});

test('hubnutí a nabírání mění kcal rozumně', () => {
  const base = { sex: 'm', age: 25, height: 180, weight: 80, activity: 'mod' };
  const lose = L.calcTargets(L.validateProfile({ ...base, goal: 'lose' }).profile);
  const gain = L.calcTargets(L.validateProfile({ ...base, goal: 'gain' }).profile);
  assert.equal(lose.kcal, 2400); // 2797,75 − 15 % = 2378 → 2400
  assert.equal(lose.protein, 160);
  assert.equal(gain.kcal, 3100);
});

test('bezpečné minimum a poznámka pro mladé', () => {
  const r = L.calcTargets(L.validateProfile({ sex: 'f', age: 40, height: 150, weight: 40, activity: 'sed', goal: 'lose' }).profile);
  assert.ok(r.kcal >= 1200);
  assert.ok(r.floored);
  assert.ok(r.note.length > 0);
  const teen = L.calcTargets(L.validateProfile({ sex: 'm', age: 16, height: 175, weight: 65, activity: 'mod', goal: 'lose' }).profile);
  assert.ok(teen.kcal >= 1500);
  assert.match(teen.note, /Rosteš/);
});

test('ověření profilu', () => {
  const v = L.validateProfile({ age: '9', height: '300', weight: '72,5' });
  assert.equal(v.ok, false);
  assert.equal(v.errors.age, 'Věk 13–90 let.');
  assert.equal(v.errors.height, 'Výška 130–230 cm.');
  assert.equal(v.errors.weight, undefined);
  assert.equal(v.profile.weight, 72.5);
  const ok = L.validateProfile({ sex: 'x', age: '17', height: '180', weight: '72', activity: 'nic', goal: 'nic' });
  assert.ok(ok.ok);
  assert.equal(ok.profile.sex, 'm');
  assert.equal(ok.profile.activity, 'mod');
  assert.equal(ok.profile.goal, 'keep');
});

test('migrace zachová profil', () => {
  const s = st();
  s.profile = { sex: 'f', age: 20, height: 168, weight: 60, activity: 'light', goal: 'keep' };
  const m = L.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(m.profile, s.profile);
});
