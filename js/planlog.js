// Hayes – plán (úkoly + události) a záznam času. Čistá logika bez DOM, testovaná v tests/planlog.test.mjs.
// Data: state.plan = { tasks:[{id,text,due,done}], events:[{id,day,from,to,title,done}] }
//       state.timelog = { 'YYYY-MM-DD': [{id,label,min,t}] }

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const MAX_TASKS = 200;
export const MAX_EVENTS = 400;
export const MAX_LOG_PER_DAY = 60;
export const MAX_MIN = 24 * 60;

/** Doplní a vyčistí plan a timelog ve stavu (staré zálohy je nemají). Vrací state. */
export function ensurePlanLog(state) {
  const plan = isObj(state.plan) ? state.plan : {};
  const tasks = (Array.isArray(plan.tasks) ? plan.tasks : [])
    .filter(isObj)
    .map((t) => ({ id: clip(t.id, 40) || newId('t'), text: clip(t.text, 120), due: KEY_RE.test(t.due) ? t.due : null, done: !!t.done }))
    .filter((t) => t.text)
    .slice(0, MAX_TASKS);
  const events = (Array.isArray(plan.events) ? plan.events : [])
    .filter(isObj)
    .filter((e) => KEY_RE.test(e.day) && TIME_RE.test(e.from) && TIME_RE.test(e.to) && clip(e.title, 80))
    .map((e) => ({ id: clip(e.id, 40) || newId('e'), day: e.day, from: e.from, to: e.to > e.from ? e.to : e.from, title: clip(e.title, 80), done: !!e.done }))
    .slice(0, MAX_EVENTS);
  state.plan = { tasks, events };
  const log = {};
  if (isObj(state.timelog)) {
    for (const [k, list] of Object.entries(state.timelog)) {
      if (!KEY_RE.test(k) || !Array.isArray(list)) continue;
      const clean = list
        .filter(isObj)
        .map((x) => ({ id: clip(x.id, 40) || newId('l'), label: clip(x.label, 40), min: Math.round(Number(x.min)), t: Number(x.t) || 0 }))
        .filter((x) => x.label && x.min > 0 && x.min <= MAX_MIN)
        .slice(0, MAX_LOG_PER_DAY);
      if (clean.length) log[k] = clean;
    }
  }
  state.timelog = log;
  return state;
}

// ---------- úkoly ----------
export function addTask(state, text, due = null) {
  ensureShape(state);
  const t = { id: newId('t'), text: clip(text, 120), due: KEY_RE.test(due) ? due : null, done: false };
  if (!t.text) return null;
  if (state.plan.tasks.length >= MAX_TASKS) return null;
  state.plan.tasks.push(t);
  return t;
}
export function toggleTask(state, id) {
  ensureShape(state);
  const t = state.plan.tasks.find((x) => x.id === id);
  if (!t) return null;
  t.done = !t.done;
  return t.done;
}
export function deleteTask(state, id) {
  ensureShape(state);
  const i = state.plan.tasks.findIndex((x) => x.id === id);
  if (i < 0) return null;
  return state.plan.tasks.splice(i, 1)[0];
}
/** Úkoly k zobrazení pro den: s termínem ten den, bez termínu, a prošlé nesplněné. */
export function tasksFor(state, day) {
  ensureShape(state);
  return state.plan.tasks.filter((t) => !t.due || t.due === day || (t.due < day && !t.done));
}

// ---------- události ----------
export function addEvent(state, { day, from, to, title }) {
  ensureShape(state);
  title = clip(title, 80);
  if (!KEY_RE.test(day) || !TIME_RE.test(from) || !title) return null;
  if (!TIME_RE.test(to) || to <= from) to = addMinutes(from, 60);
  if (state.plan.events.length >= MAX_EVENTS) return null;
  const e = { id: newId('e'), day, from, to, title, done: false };
  state.plan.events.push(e);
  return e;
}
export function deleteEvent(state, id) {
  ensureShape(state);
  const i = state.plan.events.findIndex((x) => x.id === id);
  if (i < 0) return null;
  return state.plan.events.splice(i, 1)[0];
}
export function eventsOn(state, day) {
  ensureShape(state);
  return state.plan.events.filter((e) => e.day === day).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}
export function addMinutes(hhmm, n) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + n));
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
export const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };

// ---------- čas ----------
export function addTime(state, day, label, min, t = Date.now()) {
  ensureShape(state);
  label = clip(label, 40);
  min = Math.round(Number(min));
  if (!KEY_RE.test(day) || !label || !(min > 0) || min > MAX_MIN) return null;
  const list = state.timelog[day] || (state.timelog[day] = []);
  if (list.length >= MAX_LOG_PER_DAY) return null;
  const e = { id: newId('l'), label, min, t };
  list.push(e);
  return e;
}
export function deleteTime(state, day, id) {
  ensureShape(state);
  const list = state.timelog[day];
  if (!list) return null;
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [x] = list.splice(i, 1);
  if (!list.length) delete state.timelog[day];
  return x;
}
/** Součty minut podle činnosti za den, seřazené od největší. Vrací {total, items:[{label,min}]}. */
export function dayTotals(state, day) {
  ensureShape(state);
  const by = new Map();
  for (const x of state.timelog[day] || []) {
    const k = x.label.toLowerCase();
    const cur = by.get(k) || { label: x.label, min: 0 };
    cur.min += x.min;
    by.set(k, cur);
  }
  const items = [...by.values()].sort((a, b) => b.min - a.min);
  return { total: items.reduce((s, x) => s + x.min, 0), items };
}
/** Celkové minuty za 7 dní končících dnem `day` (nejstarší první). */
export function weekTotals(state, days) {
  return days.map((d) => dayTotals(state, d).total);
}

// ---------- texty ----------
export function fmtMin(min) {
  min = Math.max(0, Math.round(Number(min) || 0));
  if (min < 120) return min + ' min';
  return Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0');
}
export function greetWord(hour) {
  if (hour < 5) return 'Dobrou noc';
  if (hour < 9) return 'Dobré ráno';
  if (hour < 12) return 'Dobré dopoledne';
  if (hour < 18) return 'Dobré odpoledne';
  if (hour < 22) return 'Dobrý večer';
  return 'Dobrou noc';
}
/** 5. pád jména pro pozdrav: Kuba → Kubo, Marek → Marku, Tomáš → Tomáši, Petr → Petře, Filip → Filipe. */
export function vocative(name) {
  const n = String(name || '').trim();
  if (!n || /\s/.test(n)) return n;
  const low = n.toLowerCase();
  if (low.endsWith('a')) return n.slice(0, -1) + 'o';
  if (/[eiouyáéíóúůýě]$/.test(low)) return n;
  if (/[^aeiouyáéíóúůýě]ek$/.test(low)) return n.slice(0, -2) + 'ku';
  if (/(ch|[khg])$/.test(low)) return n + 'u';
  if (/[šžčřcjďťň]$/.test(low)) return n + 'i';
  if (/[^aeiouyáéíóúůýě]r$/.test(low)) return n.slice(0, -1) + 'ře';
  return n + 'e';
}

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// sloveso v minulém čase → činnost (kořeny bez diakritiky)
const VERBS = [
  [/^(na)?uci(l|la)/, 'učení'], [/^(pro)?studoval/, 'učení'], [/^(pre)?cet(l|la)/, 'čtení'],
  [/^cvici(l|la)/, 'cvičení'], [/^trenoval/, 'trénink'], [/^(za)?behal/, 'běh'], [/^bez(el|ela)/, 'běh'],
  [/^hral/, 'hraní'], [/^pracoval/, 'práce'], [/^uklizel/, 'úklid'], [/^(u)?varil/, 'vaření'],
  [/^kodoval|^programoval/, 'programování'], [/^meditoval/, 'meditace'], [/^chodil|^byl na prochazce/, 'procházka'],
  [/^jezdil/, 'kolo'], [/^plaval/, 'plavání'], [/^kreslil/, 'kreslení'], [/^psal/, 'psaní'], [/^cvicil/, 'cvičení'],
];
/**
 * Pozná zápis času z chatu: „učil jsem se 40 min“, „čtení 1,5 h“, „posilovna 2 h 15 min“.
 * Vrací {label, min} nebo null. Musí obsahovat jednotku (min/h/hod…), aby se nepletl s jídlem.
 */
export function parseTimeLog(text) {
  const raw = clip(text, 200);
  const f = fold(raw);
  if (!f || f.includes('?') || /\b(pripomen|budik|za\s+\d+\s*min)/.test(f)) return null;
  const num = '(\\d+(?:[.,]\\d+)?|pul|pulku)';
  const re = new RegExp(`${num}\\s*(h|hod|hodin[uay]?|hodka|hodky|hodek)\\b(?:\\s*(?:a\\s*)?(\\d+)\\s*(m|min|minut[uy]?)\\b)?|${num}\\s*(m|min|minut[uy]?)\\b`);
  const m = f.match(re);
  if (!m) return null;
  const val = (s) => (s === 'pul' || s === 'pulku' ? 0.5 : Number(String(s).replace(',', '.')));
  let min = 0;
  if (m[1] != null) { min = val(m[1]) * 60 + (m[3] ? Number(m[3]) : 0); } else { min = val(m[5]); }
  min = Math.round(min);
  if (!(min > 0) || min > MAX_MIN) return null;
  // činnost: zbytek věty bez čísla a výplňových slov
  const rest = f.replace(m[0], ' ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const STOP = new Set(['jsem', 'jsme', 'se', 'si', 'sem', 'dnes', 'dneska', 'ted', 'prave', 'asi', 'skoro', 'pres', 'zapis', 'zapis', 'zapsat', 'zaznamenej', 'a', 'na', 'v', 've', 'do', 'po', 'o', 'cas', 'celkem', 'uz', 'tak', 'za', 'hodinu', 'hodiny', 'minut']);
  let label = '';
  for (const w of rest) {
    const v = VERBS.find(([r]) => r.test(w));
    if (v) { label = v[1]; break; }
  }
  if (!label) {
    const words = rest.filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
    if (!words.length) return null;
    // původní tvar slova s diakritikou z textu, pokud jde najít
    const orig = raw.split(/\s+/).find((w) => fold(w).replace(/[^a-z0-9]/g, '') === words[0]);
    label = (orig || words[0]).replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  }
  if (/^(kalori|kcal|gram|vejc|rohlik)/.test(fold(label))) return null;
  return { label, min };
}

function ensureShape(state) {
  if (!isObj(state.plan) || !Array.isArray(state.plan.tasks) || !Array.isArray(state.plan.events)) ensurePlanLog(state);
  if (!isObj(state.timelog)) state.timelog = {};
}
