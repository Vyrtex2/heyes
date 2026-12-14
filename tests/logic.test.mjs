// Testy logiky Hayes:  node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { LINES, lineCount } from '../js/lines.js';
import { FOODS } from '../js/foods.js';

const at = (s) => new Date(s); // místní čas

function started(today, back = 30) {
  const s = L.defaultState();
  s.onboarded = true;
  s.startedOn = L.addDays(today, -back);
  return s;
}
const all = (s) => s.habits.map((h) => h.id);
const six = (s) => all(s).slice(0, 6);

test('hranice dne je ve 4:00', () => {
  assert.equal(L.dayKey(at('2026-12-14T03:59')), '2026-12-13');
  assert.equal(L.dayKey(at('2026-12-14T04:00')), '2026-12-14');
  assert.equal(L.dayKey(at('2026-12-14T23:59')), '2026-12-14');
  assert.equal(L.dayKey(at('2027-01-01T01:30')), '2026-12-31');
  assert.equal(L.dayKey(at('2026-03-01T02:00')), '2026-02-28');
  assert.equal(L.dayHour(at('2026-12-14T02:30')), 26.5);
});

test('práh 60 % z 10 návyků je 6', () => {
  const s = L.defaultState();
  assert.equal(L.needed(s), 6);
  s.habits = s.habits.slice(0, 3);
  assert.equal(L.needed(s), 2);
});

test('série: splněné dny, těžký den ji nepřeruší, vynechaný ano', () => {
  const t = '2026-12-14';
  const s = started(t);
  for (let i = 1; i <= 5; i++) s.days[L.addDays(t, -i)] = { done: six(s), heavy: false, meals: [] };
  assert.equal(L.currentStreak(s, t), 5, 'dnešek otevřený neruší sérii');
  s.days[L.addDays(t, -3)] = { done: [], heavy: true, meals: [] };
  assert.equal(L.dayStatus(s, L.addDays(t, -3), t), 'heavy');
  assert.equal(L.currentStreak(s, t), 5, 'těžký den se počítá');
  s.days[L.addDays(t, -2)] = { done: all(s).slice(0, 5), heavy: false, meals: [] };
  assert.equal(L.dayStatus(s, L.addDays(t, -2), t), 'missed', '5 z 10 nestačí');
  assert.equal(L.currentStreak(s, t), 1);
  s.days[t] = { done: six(s), heavy: false, meals: [] };
  assert.equal(L.currentStreak(s, t), 2);
  assert.equal(L.dayStatus(s, t, t), 'done');
});

test('den bez otevření aplikace je vynechaný', () => {
  const t = '2026-12-14';
  const s = started(t);
  s.days[L.addDays(t, -1)] = { done: six(s), heavy: false, meals: [] };
  s.days[L.addDays(t, -3)] = { done: six(s), heavy: false, meals: [] };
  assert.equal(L.dayStatus(s, L.addDays(t, -2), t), 'missed');
  assert.equal(L.currentStreak(s, t), 1);
  assert.equal(L.missedRun(L.defaultState(), t), 0);
  const s2 = started(t);
  assert.equal(L.missedRun(s2, t), 30);
  assert.equal(L.dayStatus(s2, L.addDays(t, -40), t), 'off');
  assert.equal(L.dayStatus(s2, L.addDays(t, 1), t), 'future');
});

test('nejdelší série a počet dní', () => {
  const t = '2026-12-14';
  const s = started(t, 20);
  for (let i = 20; i >= 11; i--) s.days[L.addDays(t, -i)] = { done: six(s), heavy: false, meals: [] };
  for (let i = 3; i >= 1; i--) s.days[L.addDays(t, -i)] = { done: [], heavy: true, meals: [] };
  assert.equal(L.bestStreak(s, t), 10);
  assert.equal(L.currentStreak(s, t), 3);
  assert.equal(L.countedDays(s, t), 13);
});

test('přepínání návyku a těžký den uklidí prázdný den', () => {
  const s = started('2026-12-14');
  assert.equal(L.toggleHabit(s, '2026-12-14', 'h1'), true);
  assert.deepEqual(s.days['2026-12-14'].done, ['h1']);
  assert.equal(L.toggleHabit(s, '2026-12-14', 'h1'), false);
  assert.equal(s.days['2026-12-14'], undefined);
  L.setHeavy(s, '2026-12-14', true);
  assert.equal(s.days['2026-12-14'].heavy, true);
  L.setHeavy(s, '2026-12-14', false);
  assert.equal(s.days['2026-12-14'], undefined);
});

test('čísla s čárkou i tečkou', () => {
  assert.equal(L.parseNum('12,5'), 12.5);
  assert.equal(L.parseNum('12.5'), 12.5);
  assert.equal(L.parseNum(' 1 200 '), 1200);
  assert.equal(L.parseNum('0,3 g'), 0.3);
  assert.equal(L.parseNum('abc'), null);
  assert.equal(L.parseNum(''), null);
  assert.equal(L.cz(12.5, 1), '12,5');
  assert.equal(L.cz(3000).replace(/\D/g, ''), '3000');
  assert.equal(L.cz(7.0, 1), '7');
});

test('jídlo: povinné hodnoty, desetinná čárka, násobení porcí', () => {
  const bad = L.normalizeMeal({ name: '', kcal: '', protein: 'x' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name && bad.errors.kcal && bad.errors.protein);
  const ok = L.normalizeMeal({ name: 'Skyr', kcal: '90', protein: '15,2', salt: '0,1', fat: '' }, '2');
  assert.equal(ok.ok, true);
  assert.equal(ok.meal.kcal, 180);
  assert.equal(ok.meal.protein, 30.4);
  assert.equal(ok.meal.salt, 0.2);
  assert.equal('fat' in ok.meal, false);
});

test('součty jídla za den', () => {
  const s = started('2026-12-14');
  L.addMeal(s, '2026-12-14', { id: 'a', name: 'A', kcal: 350, protein: 16.4, carbs: 50 });
  L.addMeal(s, '2026-12-14', { id: 'b', name: 'B', kcal: 510.5, protein: 52.3 });
  const t = L.mealTotals(L.getDay(s, '2026-12-14').meals);
  assert.equal(t.kcal, 860.5);
  assert.equal(t.protein, 68.7);
  assert.equal(t.carbs, 50);
  assert.equal(t.fat, 0);
  L.updateMeal(s, '2026-12-14', { id: 'b', name: 'B', kcal: 100, protein: 10 });
  assert.equal(L.mealTotals(L.getDay(s, '2026-12-14').meals).kcal, 450);
  L.deleteMeal(s, '2026-12-14', 'a');
  L.deleteMeal(s, '2026-12-14', 'b');
  assert.equal(s.days['2026-12-14'], undefined);
});

test('oblíbená jídla bez duplicit', () => {
  const s = L.defaultState();
  assert.equal(L.addFavorite(s, { name: 'Tvaroh', kcal: 290, protein: 31 }), true);
  assert.equal(L.addFavorite(s, { name: 'TVAROH ', kcal: 290, protein: 31 }), false);
  assert.equal(L.isFavorite(s, { name: 'tvaroh', kcal: 290, protein: 31 }), true);
});

test('hledání potravin bez diakritiky', () => {
  assert.ok(FOODS.length >= 60);
  for (const f of FOODS) assert.ok(f.name && f.kcal > 0 && f.protein >= 0, f.name);
  assert.equal(L.searchFoods(FOODS, 'svickova')[0].name, 'Svíčková na smetaně s knedlíkem');
  assert.ok(L.searchFoods(FOODS, 'KURE').some((f) => f.name === 'Kuře s rýží'));
  assert.equal(L.searchFoods(FOODS, 'zzzz').length, 0);
});

test('záloha: export a obnovení vrátí totéž', () => {
  const t = '2026-12-14';
  const s = started(t);
  s.name = 'Kuba';
  s.days[t] = { done: ['h1', 'h2'], heavy: false, meals: [{ id: 'm1', name: 'Rohlík', kcal: 125, protein: 4, t: 1 }] };
  s.days['2026-12-10'] = { done: [], heavy: true, meals: [] };
  L.addFavorite(s, { name: 'Skyr', kcal: 90, protein: 15 });
  const r = L.parseBackup(L.exportBackup(s, at('2026-12-14T10:00')));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, s);
  assert.equal(r.summary.days, 2);
  assert.equal(r.summary.meals, 1);
});

test('záloha: nesmysl odmítne', () => {
  assert.equal(L.parseBackup('ahoj').ok, false);
  assert.equal(L.parseBackup('{"app":"jine","data":{}}').ok, false);
  assert.equal(L.parseBackup('{"app":"odka","data":{"days":{}}}').ok, false);
  assert.equal(L.parseBackup(JSON.stringify({ app: 'odka', data: { schema: 99, habits: [] } })).ok, false);
});

test('klidné hodiny', () => {
  const st = { quiet: { on: true, from: '08:00', to: '14:30', days: [1, 2, 3, 4, 5] } };
  assert.equal(L.inQuiet(st, at('2026-12-14T10:00')), true); // pondělí
  assert.equal(L.inQuiet(st, at('2026-12-14T15:00')), false);
  assert.equal(L.inQuiet(st, at('2026-12-13T10:00')), false); // neděle
  st.quiet.on = false;
  assert.equal(L.inQuiet(st, at('2026-12-14T10:00')), false);
});

test('připomínky ve 12, 17 a 21', () => {
  const t = '2026-12-14';
  const s = started(t);
  assert.equal(L.reminderFor(s, at('2026-12-14T10:00')), null);
  assert.equal(L.reminderFor(s, at('2026-12-14T12:30')).level, 1);
  assert.equal(L.reminderFor(s, at('2026-12-14T17:30')).level, 2);
  assert.equal(L.reminderFor(s, at('2026-12-14T21:30')).level, 3);
  s.days[t] = { done: six(s), heavy: false, meals: [{ id: 'x', name: 'x', kcal: 2000, protein: 150 }] };
  assert.equal(L.reminderFor(s, at('2026-12-14T21:30')), null);
  s.days[t] = { done: [], heavy: true, meals: [] };
  assert.equal(L.reminderFor(s, at('2026-12-14T21:30')), null);
});

test('hlášky: dost textů a nikdy stejná dvakrát po sobě', () => {
  assert.ok(lineCount() >= 150, 'aspoň 150 hlášek, je ' + lineCount());
  for (const [k, arr] of Object.entries(LINES)) assert.ok(arr.length >= 2, 'málo hlášek: ' + k);
  const keys = ['morning'];
  let recent = [];
  let prev = null;
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 500; i++) {
    const g = L.chooseGreeting(LINES, keys, { name: 'Kuba', days: '3 dny', left: '2 návyky', done: '4', total: '10' }, recent, rand);
    assert.notEqual(g.id, prev);
    assert.doesNotMatch(g.text, /\{\w+\}/);
    prev = g.id;
    recent = L.rememberLine(recent, g.id);
  }
  // i u malé zásoby se neopakuje poslední
  const pool = [{ id: 'a' }, { id: 'b' }];
  let last = 'a';
  for (let i = 0; i < 50; i++) { const p = L.pickLine(pool, [last], Math.random); assert.notEqual(p.id, last); last = p.id; }
});

test('hláška bez jména nenechá viset čárku', () => {
  assert.equal(L.fillLine('Ráno, {name}. Jdeme.', { name: '' }), 'Ráno. Jdeme.');
  assert.equal(L.fillLine('{name}, jdeme.', { name: '' }), 'Jdeme.');
  assert.equal(L.fillLine('Máš {days}.', { name: '', days: '3 dny' }), 'Máš 3 dny.');
});

test('situace pro hlášky existují v textech', () => {
  const t = '2026-12-14';
  const s = started(t);
  for (const h of ['06:00', '10:00', '13:00', '18:00', '22:00', '23:30', '02:00']) {
    const sit = L.situation(s, at(`2026-12-15T${h}`));
    assert.ok(sit.keys.some((k) => LINES[k] && LINES[k].length), h + ' ' + sit.keys);
  }
});
