// Testy plánu a záznamu času:  node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import * as P from '../js/planlog.js';

test('ensurePlanLog doplní prázdný plán a čas do starého stavu', () => {
  const s = L.defaultState();
  P.ensurePlanLog(s);
  assert.deepEqual(s.plan, { tasks: [], events: [] });
  assert.deepEqual(s.timelog, {});
});

test('ensurePlanLog vyhodí rozbité záznamy a nechá dobré', () => {
  const s = L.defaultState();
  s.plan = { tasks: [{ id: 'a', text: ' úkol ', due: '2026-12-14', done: 1 }, { text: '' }, 'x', { text: 'bez data', due: 'zítra' }],
    events: [{ day: '2026-12-14', from: '09:00', to: '10:00', title: 'Škola' }, { day: 'x', from: '09:00', to: '10:00', title: 'a' }, { day: '2026-12-14', from: '25:00', to: '26:00', title: 'b' }] };
  s.timelog = { '2026-12-14': [{ label: 'čtení', min: 30 }, { label: '', min: 5 }, { label: 'x', min: -2 }, { label: 'y', min: 99999 }], bad: [{ label: 'a', min: 1 }], '2026-12-13': [] };
  P.ensurePlanLog(s);
  assert.equal(s.plan.tasks.length, 2);
  assert.equal(s.plan.tasks[0].text, 'úkol');
  assert.equal(s.plan.tasks[0].done, true);
  assert.equal(s.plan.tasks[1].due, null);
  assert.equal(s.plan.events.length, 1);
  assert.deepEqual(Object.keys(s.timelog), ['2026-12-14']);
  assert.equal(s.timelog['2026-12-14'].length, 1);
});

test('migrate + ensurePlanLog: plán a čas přežijí zálohu', () => {
  const s = L.defaultState();
  P.ensurePlanLog(s);
  P.addTask(s, 'Koupit mléko', '2026-12-14');
  P.addTime(s, '2026-12-14', 'čtení', 25);
  const back = L.parseBackup(L.exportBackup(s));
  assert.ok(back.ok, back.error);
  const st = P.ensurePlanLog(back.state);
  assert.equal(st.plan.tasks[0].text, 'Koupit mléko');
  assert.equal(st.timelog['2026-12-14'][0].min, 25);
});

test('úkoly: přidat, odškrtnout, smazat, výběr pro den', () => {
  const s = L.defaultState();
  const a = P.addTask(s, 'Dnes', '2026-12-14');
  const b = P.addTask(s, 'Kdykoliv');
  const c = P.addTask(s, 'Prošlý', '2026-12-10');
  P.addTask(s, 'Zítra', '2026-12-15');
  assert.equal(P.addTask(s, '   '), null);
  assert.deepEqual(P.tasksFor(s, '2026-12-14').map((t) => t.id), [a.id, b.id, c.id]);
  assert.equal(P.toggleTask(s, c.id), true);
  assert.deepEqual(P.tasksFor(s, '2026-12-14').map((t) => t.id), [a.id, b.id]);
  assert.equal(P.deleteTask(s, a.id).text, 'Dnes');
  assert.equal(P.deleteTask(s, 'nic'), null);
  assert.equal(s.plan.tasks.length, 3);
});

test('události: přidat se seřazením, oprava konce, smazat', () => {
  const s = L.defaultState();
  P.addEvent(s, { day: '2026-12-14', from: '14:00', to: '15:30', title: 'Trénink' });
  const e = P.addEvent(s, { day: '2026-12-14', from: '08:00', to: '07:00', title: 'Škola' });
  assert.equal(e.to, '09:00');
  assert.equal(P.addEvent(s, { day: '2026-12-14', from: '8:00', title: 'x' }), null);
  assert.deepEqual(P.eventsOn(s, '2026-12-14').map((x) => x.title), ['Škola', 'Trénink']);
  P.deleteEvent(s, e.id);
  assert.equal(P.eventsOn(s, '2026-12-14').length, 1);
  assert.equal(P.addMinutes('23:30', 60), '23:59');
  assert.equal(P.toMin('01:30'), 90);
});

test('čas: součty podle činnosti a týden', () => {
  const s = L.defaultState();
  P.addTime(s, '2026-12-14', 'Čtení', 20);
  P.addTime(s, '2026-12-14', 'čtení', 25);
  const x = P.addTime(s, '2026-12-14', 'posilovna', 60);
  P.addTime(s, '2026-12-13', 'učení', 90);
  assert.equal(P.addTime(s, '2026-12-14', 'x', 0), null);
  const t = P.dayTotals(s, '2026-12-14');
  assert.equal(t.total, 105);
  assert.deepEqual(t.items.map((i) => [i.label, i.min]), [['posilovna', 60], ['Čtení', 45]]);
  assert.deepEqual(P.weekTotals(s, ['2026-12-13', '2026-12-14', '2026-12-15']), [90, 105, 0]);
  P.deleteTime(s, '2026-12-14', x.id);
  assert.equal(P.dayTotals(s, '2026-12-14').total, 45);
});

test('fmtMin a greetWord', () => {
  assert.equal(P.fmtMin(45), '45 min');
  assert.equal(P.fmtMin(119), '119 min');
  assert.equal(P.fmtMin(125), '2 h 05');
  assert.equal(P.greetWord(3), 'Dobrou noc');
  assert.equal(P.greetWord(7), 'Dobré ráno');
  assert.equal(P.greetWord(10), 'Dobré dopoledne');
  assert.equal(P.greetWord(15), 'Dobré odpoledne');
  assert.equal(P.greetWord(20), 'Dobrý večer');
  assert.equal(P.greetWord(23), 'Dobrou noc');
});

test('vocative dá jméno do 5. pádu', () => {
  assert.equal(P.vocative('Kuba'), 'Kubo');
  assert.equal(P.vocative('Marek'), 'Marku');
  assert.equal(P.vocative('Tomáš'), 'Tomáši');
  assert.equal(P.vocative('Petr'), 'Petře');
  assert.equal(P.vocative('Filip'), 'Filipe');
  assert.equal(P.vocative('Vojtěch'), 'Vojtěchu');
  assert.equal(P.vocative('Ondřej'), 'Ondřeji');
  assert.equal(P.vocative('Marie'), 'Marie');
  assert.equal(P.vocative(''), '');
});

test('parseTimeLog pozná zápis času z chatu', () => {
  assert.deepEqual(P.parseTimeLog('učil jsem se 40 min'), { label: 'učení', min: 40 });
  assert.deepEqual(P.parseTimeLog('ucila jsem se 40 minut'), { label: 'učení', min: 40 });
  assert.deepEqual(P.parseTimeLog('čtení 1,5 h'), { label: 'čtení', min: 90 });
  assert.deepEqual(P.parseTimeLog('posilovna 2 h 15 min'), { label: 'posilovna', min: 135 });
  assert.deepEqual(P.parseTimeLog('četl jsem půl hodiny'), { label: 'čtení', min: 30 });
  assert.deepEqual(P.parseTimeLog('Hrál jsem 2 hodiny'), { label: 'hraní', min: 120 });
});

test('parseTimeLog nechá jídlo, otázky a připomínky být', () => {
  assert.equal(P.parseTimeLog('snědl jsem 2 vejce'), null);
  assert.equal(P.parseTimeLog('kolik kalorií má banán'), null);
  assert.equal(P.parseTimeLog('kolik jsem se dnes učil?'), null);
  assert.equal(P.parseTimeLog('za 10 min mi připomeň vodu'), null);
  assert.equal(P.parseTimeLog('40 min'), null);
  assert.equal(P.parseTimeLog('splnil jsem čtení'), null);
});
