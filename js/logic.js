// Hayes – čistá logika (bez DOM). Běží v prohlížeči i v Node testech.
// Den začíná ve 4:00 místního času. Data jsou v jednom objektu "state" se schématem SCHEMA.

export const SCHEMA = 1;
export const STORAGE_KEY = 'odka.v1';
export const DAY_START_HOUR = 4;
export const DEFAULT_HABITS = ['ranní cvičení', 'posilovna', 'čtení', 'učení', 'spánek do 23:00', 'voda 2 l', 'procházka', 'meditace', 'bez mobilu v posteli', 'přemýšlení'];
export const DEFAULT_TARGETS = { kcal: 3000, protein: 150 };
export const MILESTONES = [3, 5, 7, 10, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];
export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'salt'];
export const MAX_HABITS = 20;

const pad = (n) => String(n).padStart(2, '0');

// ---------- dny ----------
export function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function dayKey(now = new Date()) {
  if (now.getHours() < DAY_START_HOUR) return ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12));
  return ymd(now);
}
export function parseKey(key) { const [y, m, d] = String(key).split('-').map(Number); return new Date(y, m - 1, d, 12); }
export function addDays(key, n) { const d = parseKey(key); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)); }
export function diffDays(from, to) { return Math.round((parseKey(to) - parseKey(from)) / 86400000); }
export function weekday(key) { return parseKey(key).getDay(); } // 0 = neděle
export function isWeekend(key) { const w = weekday(key); return w === 0 || w === 6; }
/** Pondělí týdne, do kterého patří den. */
export function weekStart(key) { const w = weekday(key); return addDays(key, -((w + 6) % 7)); }
/** Hodiny "logického" dne: 4..27 (po půlnoci 24+). */
export function dayHour(now) { const h = now.getHours() + now.getMinutes() / 60; return h < DAY_START_HOUR ? h + 24 : h; }

// ---------- čísla ----------
/** "12,5" / "12.5" / " 1 200 " / "0,3 g" -> číslo; nesmysl -> null. */
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  const s = String(v).replace(/[\s  ]+/g, '').replace(',', '.');
  const m = s.match(/-?\d*\.?\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}
export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
/** České formátování: desetinná čárka, tisíce oddělené úzkou mezerou. */
export function cz(n, digits = 0) {
  const v = Number(n) || 0;
  const f = Math.pow(10, digits);
  const r = Math.round(v * f) / f;
  const neg = r < 0;
  let [i, d] = Math.abs(r).toFixed(digits).split('.');
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (d && /^0+$/.test(d)) d = '';
  return (neg ? '-' : '') + i + (d ? ',' + d.replace(/0+$/, '') : '');
}
export function plural(n, one, few, many) {
  const a = Math.abs(n);
  return a === 1 ? one : a >= 2 && a <= 4 ? few : many;
}
export const daysWord = (n) => `${n} ${plural(n, 'den', 'dny', 'dní')}`;
export const habitsWord = (n) => `${n} ${plural(n, 'návyk', 'návyky', 'návyků')}`;

// ---------- text ----------
export function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
export function uid(prefix = '') { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

// ---------- stav ----------
export function defaultState() {
  return {
    schema: SCHEMA,
    app: 'odka',
    onboarded: false,
    name: '',
    startedOn: null,
    habits: DEFAULT_HABITS.map((name, i) => ({ id: 'h' + (i + 1), name })),
    targets: { ...DEFAULT_TARGETS },
    settings: {
      threshold: 0.6,
      quiet: { on: false, from: '08:00', to: '14:30', days: [1, 2, 3, 4, 5] },
      bg: 'auto',
      reminders: true,
      installDismissed: false,
    },
    days: {},
    favorites: [],
    recentLines: [],
    profile: null,
  };
}

export function emptyDay() { return { done: [], heavy: false, meals: [] }; }
export function getDay(state, key) { return state.days[key] || emptyDay(); }
export function ensureDay(state, key) {
  if (!state.days[key]) state.days[key] = emptyDay();
  return state.days[key];
}
export function pruneDay(state, key) {
  const d = state.days[key];
  if (d && !d.done.length && !d.heavy && !d.meals.length) delete state.days[key];
}

export function doneIds(state, key) {
  const ids = new Set(state.habits.map((h) => h.id));
  return getDay(state, key).done.filter((id) => ids.has(id));
}
export function needed(state) {
  const n = state.habits.length;
  if (!n) return 0;
  return Math.max(1, Math.ceil(n * state.settings.threshold - 1e-9));
}
export function ratio(state, key) {
  const n = state.habits.length;
  return n ? doneIds(state, key).length / n : 0;
}

export function toggleHabit(state, key, id) {
  const d = ensureDay(state, key);
  const i = d.done.indexOf(id);
  if (i >= 0) d.done.splice(i, 1); else d.done.push(id);
  pruneDay(state, key);
  return i < 0;
}
export function setHeavy(state, key, on) {
  const d = ensureDay(state, key);
  d.heavy = !!on;
  pruneDay(state, key);
}

/**
 * Stav dne: 'future' | 'off' (před začátkem) | 'heavy' | 'done' | 'open' (dnešek, ještě nesplněno) | 'missed'.
 * Den, kdy aplikace nebyla otevřena, nemá data, a tak je 'missed'.
 */
export function dayStatus(state, key, today) {
  if (key > today) return 'future';
  if (!state.startedOn || key < state.startedOn) return 'off';
  const d = state.days[key];
  if (d && d.heavy) return 'heavy';
  if (state.habits.length && doneIds(state, key).length >= needed(state)) return 'done';
  return key === today ? 'open' : 'missed';
}
const counts = (s) => s === 'done' || s === 'heavy';

export function currentStreak(state, today) {
  let n = counts(dayStatus(state, today, today)) ? 1 : 0;
  let k = addDays(today, -1);
  while (counts(dayStatus(state, k, today))) { n++; k = addDays(k, -1); }
  return n;
}
export function bestStreak(state, today) {
  if (!state.startedOn) return 0;
  let best = 0, run = 0;
  for (let k = state.startedOn; k <= today; k = addDays(k, 1)) {
    if (counts(dayStatus(state, k, today))) { run++; if (run > best) best = run; } else if (k !== today) run = 0;
  }
  return best;
}
/** Kolik dní v řadě před dneškem bylo vynecháno. */
export function missedRun(state, today) {
  let n = 0, k = addDays(today, -1);
  while (dayStatus(state, k, today) === 'missed') { n++; k = addDays(k, -1); }
  return n;
}
export function countedDays(state, today) {
  if (!state.startedOn) return 0;
  let n = 0;
  for (let k = state.startedOn; k <= today; k = addDays(k, 1)) if (counts(dayStatus(state, k, today))) n++;
  return n;
}

// ---------- jídlo ----------
/** Ověří a sjednotí jídlo z formuláře. qty násobí všechny hodnoty. */
export function normalizeMeal(input, qty = 1) {
  const errors = {};
  const name = String(input.name || '').trim().slice(0, 80);
  if (!name) errors.name = 'Napiš název.';
  const q = parseNum(qty);
  const mult = q && q > 0 ? q : 1;
  const meal = { id: input.id || uid('m'), name, t: input.t || Date.now() };
  for (const k of NUTRIENTS) {
    const raw = input[k];
    const empty = raw == null || String(raw).trim() === '';
    if (empty) {
      if (k === 'kcal' || k === 'protein') errors[k] = 'Povinné.';
      continue;
    }
    const n = parseNum(raw);
    if (n == null || n < 0 || n > 20000) { errors[k] = 'Zadej číslo.'; continue; }
    meal[k] = round1(n * mult);
  }
  return { ok: Object.keys(errors).length === 0, meal, errors };
}
export function mealTotals(meals) {
  const t = {};
  for (const k of NUTRIENTS) t[k] = 0;
  for (const m of meals || []) for (const k of NUTRIENTS) t[k] += Number(m[k]) || 0;
  for (const k of NUTRIENTS) t[k] = round1(t[k]);
  return t;
}
export function hasNutrient(meals, k) { return (meals || []).some((m) => m[k] != null && m[k] !== ''); }
export function addMeal(state, key, meal) { ensureDay(state, key).meals.push(meal); }
export function updateMeal(state, key, meal) {
  const d = ensureDay(state, key);
  const i = d.meals.findIndex((m) => m.id === meal.id);
  if (i >= 0) d.meals[i] = { ...meal, t: d.meals[i].t }; else d.meals.push(meal);
}
export function deleteMeal(state, key, id) {
  const d = ensureDay(state, key);
  d.meals = d.meals.filter((m) => m.id !== id);
  pruneDay(state, key);
}
export function favKey(m) { return fold(m.name) + '|' + (m.kcal || 0) + '|' + (m.protein || 0); }
export function addFavorite(state, meal) {
  const f = { id: uid('f') };
  f.name = meal.name;
  for (const k of NUTRIENTS) if (meal[k] != null) f[k] = meal[k];
  if (state.favorites.some((x) => favKey(x) === favKey(f))) return false;
  state.favorites.unshift(f);
  state.favorites = state.favorites.slice(0, 40);
  return true;
}
export function isFavorite(state, meal) { return state.favorites.some((x) => favKey(x) === favKey(meal)); }

/** Vyhledávání bez ohledu na diakritiku a velikost písmen; začátky slov mají přednost. */
export function searchFoods(list, query, limit = 30) {
  const q = fold(query);
  if (!q) return list.slice(0, limit);
  const words = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const f of list) {
    const name = fold(f.name);
    if (!words.every((w) => name.includes(w))) continue;
    let score = 0;
    if (name.startsWith(q)) score -= 3;
    if (words.every((w) => new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(name))) score -= 1;
    scored.push([score, name.length, f]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return scored.slice(0, limit).map((s) => s[2]);
}

// ---------- klidný režim a připomínky ----------
const toMin = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export function inQuiet(settings, now) {
  const q = settings && settings.quiet;
  if (!q || !q.on) return false;
  if (!q.days.includes(now.getDay())) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  const a = toMin(q.from), b = toMin(q.to);
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

/** Připomínka při otevření podle času (12:00, 17:00, 21:00). Vrací {level, text} nebo null. */
export function reminderFor(state, now) {
  if (!state.settings.reminders || !state.onboarded || !state.habits.length) return null;
  if (inQuiet(state.settings, now)) return null;
  const today = dayKey(now);
  const day = getDay(state, today);
  if (day.heavy) return null;
  const h = dayHour(now);
  const done = doneIds(state, today);
  const need = needed(state) - done.length;
  const missing = state.habits.filter((x) => !done.includes(x.id)).map((x) => x.name);
  const food = mealTotals(day.meals);
  const lowProtein = state.targets.protein > 0 && food.protein < state.targets.protein * 0.5;
  if (h >= 21 && need > 0) {
    const list = missing.slice(0, 4).join(', ') + (missing.length > 4 ? '…' : '');
    return { level: 3, text: `Do série chybí ${habitsWord(need)}. Zbývá: ${list}.` };
  }
  if (h >= 17 && need > 0) return { level: 2, text: `Na dnešní sérii ještě ${habitsWord(need)}.` + (lowProtein ? ` Bílkoviny ${cz(food.protein)} z ${cz(state.targets.protein)} g.` : '') };
  if (h >= 17 && lowProtein) return { level: 2, text: `Bílkoviny zatím ${cz(food.protein)} z ${cz(state.targets.protein)} g. Dej si k večeři něco pořádného.` };
  if (h >= 12 && done.length === 0) return { level: 1, text: `Poledne a zatím nic. Začni třeba: ${missing[0] || 'čímkoliv'}.` };
  return null;
}

// ---------- Hayes: výběr hlášky ----------
export function situation(state, now) {
  const today = dayKey(now);
  const h = dayHour(now);
  const day = getDay(state, today);
  const total = state.habits.length;
  const done = doneIds(state, today).length;
  const need = needed(state);
  const streak = currentStreak(state, today);
  const yest = dayStatus(state, addDays(today, -1), today);
  const gap = missedRun(state, today);
  const hasHistory = Object.keys(state.days).some((k) => k < today);
  const keys = [];
  if (!hasHistory && (!state.startedOn || state.startedOn === today) && done === 0 && !day.heavy) keys.push('first');
  if (day.heavy) keys.push('heavy_on');
  else if (h >= 23) keys.push(done >= need && total ? 'night_done' : 'night');
  else if (total && done >= total) keys.push(MILESTONES.includes(streak) ? 'milestone' : 'all_done');
  else if (total && done >= need) keys.push(MILESTONES.includes(streak) ? 'milestone' : 'day_done');
  else if (inQuiet(state.settings, now)) keys.push('quiet');
  else if (h < 11) {
    if (gap >= 3) keys.push('comeback');
    else if (yest === 'missed') keys.push('after_miss');
    else if (isWeekend(today)) keys.push('weekend');
    else if (streak >= 2) keys.push('morning_streak');
    keys.push('morning');
  } else if (h < 17) {
    if (done === 0 && gap >= 3) keys.push('comeback');
    else if (done === 0 && yest === 'missed') keys.push('after_miss');
    keys.push(done === 0 ? 'midday_none' : 'midday');
  } else if (h < 21) keys.push('evening');
  else keys.push('late');
  const left = Math.max(0, need - done);
  return {
    keys,
    vars: { name: state.name || '', days: daysWord(streak), left: habitsWord(left), done: String(done), total: String(total) },
  };
}

/** Vybere náhodnou hlášku, která není mezi nedávno použitými (a nikdy ne stejnou jako minule). */
export function pickLine(pool, recent = [], rand = Math.random) {
  if (!pool.length) return null;
  const last = recent[recent.length - 1];
  const avoid = new Set(recent);
  let c = pool.filter((l) => !avoid.has(l.id));
  if (!c.length) c = pool.filter((l) => l.id !== last);
  if (!c.length) c = pool;
  return c[Math.floor(rand() * c.length) % c.length];
}
export function rememberLine(recent, id, max = 60) {
  const r = (recent || []).filter((x) => x !== id);
  r.push(id);
  return r.slice(-max);
}
export function fillLine(text, vars) {
  let t = String(text);
  if (!vars.name) t = t.replace(/,\s*\{name\}/g, '').replace(/\{name\},\s*/g, '').replace(/\{name\}/g, '');
  t = t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  t = t.replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** lines = { situace: [text, ...] }. Vrací {id, text, key}. */
export function chooseGreeting(lines, keys, vars, recent, rand = Math.random) {
  for (const key of keys) {
    const arr = lines[key];
    if (!arr || !arr.length) continue;
    const pool = arr.map((text, i) => ({ id: `${key}-${i}`, text }));
    const l = pickLine(pool, recent, rand);
    return { id: l.id, key, text: fillLine(l.text, vars) };
  }
  return null;
}

// ---------- kalkulačka kcal a bílkovin ----------
// Mifflin-St Jeor: muž 10·kg + 6,25·cm − 5·věk + 5, žena … − 161.
export const ACTIVITY = [
  { id: 'sed', f: 1.2, label: 'Sedavě', hint: 'škola, skoro žádný pohyb' },
  { id: 'light', f: 1.375, label: 'Lehce', hint: 'trénink 1–3× týdně' },
  { id: 'mod', f: 1.55, label: 'Středně', hint: 'trénink 3–5× týdně' },
  { id: 'high', f: 1.725, label: 'Hodně', hint: 'trénink 6–7× týdně' },
  { id: 'very', f: 1.9, label: 'Extrémně', hint: 'těžká práce + trénink' },
];
export const GOALS = [
  { id: 'lose', label: 'Zhubnout' },
  { id: 'keep', label: 'Udržet' },
  { id: 'gain', label: 'Nabrat' },
];
export const PROFILE_LIMITS = { age: [13, 90], height: [130, 230], weight: [35, 250] };
export function defaultProfile() { return { sex: 'm', age: null, height: null, weight: null, activity: 'mod', goal: 'keep' }; }

/** Ověří profil. Vrací {ok, profile, errors}. */
export function validateProfile(input) {
  const p = { ...defaultProfile(), ...(input || {}) };
  const errors = {};
  p.sex = p.sex === 'f' ? 'f' : 'm';
  if (!ACTIVITY.some((a) => a.id === p.activity)) p.activity = 'mod';
  if (!GOALS.some((g) => g.id === p.goal)) p.goal = 'keep';
  const msg = { age: 'Věk 13–90 let.', height: 'Výška 130–230 cm.', weight: 'Váha 35–250 kg.' };
  for (const k of ['age', 'height', 'weight']) {
    const n = parseNum(p[k]);
    const [lo, hi] = PROFILE_LIMITS[k];
    if (n == null || n < lo || n > hi) { errors[k] = msg[k]; p[k] = null; } else p[k] = k === 'age' ? Math.round(n) : round1(n);
  }
  return { ok: !Object.keys(errors).length, profile: p, errors };
}
export function bmr({ sex, age, height, weight }) {
  return 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
}
/**
 * Spočítá udržovací příjem, cíl a bílkoviny. Cíl nikdy neklesne pod bazál ani pod 1500 (muž) / 1200 (žena) kcal.
 * Vrací {bmr, tdee, kcal, protein, perKg, floored, note} – kcal zaokrouhleno na 50, bílkoviny na 5 g.
 */
export function calcTargets(profile) {
  const p = profile;
  const b = bmr(p);
  const act = ACTIVITY.find((a) => a.id === p.activity) || ACTIVITY[2];
  const tdee = b * act.f;
  let kcal = tdee;
  if (p.goal === 'lose') kcal = tdee - Math.min(500, tdee * 0.15);
  if (p.goal === 'gain') kcal = tdee + Math.min(300, tdee * 0.1);
  const floor = Math.max(b, p.sex === 'f' ? 1200 : 1500);
  let floored = false;
  if (kcal < floor) { kcal = floor; floored = true; }
  const perKg = p.goal === 'lose' ? 2.0 : p.goal === 'gain' ? 1.8 : 1.6;
  const protein = Math.min(perKg * p.weight, 220);
  const r50 = (n) => Math.round(n / 50) * 50;
  let note = '';
  if (p.age < 18) note = 'Rosteš. Nedrž dietu bez lékaře, jez dost a cíl ber orientačně.';
  else if (floored) note = 'Cíl je na bezpečném minimu. Níž to nepůjde, hubni pomaleji.';
  return { bmr: Math.round(b), tdee: r50(tdee), kcal: r50(kcal), protein: Math.round(protein / 5) * 5, perKg, floored, note };
}

// ---------- záloha ----------
export function exportBackup(state, now = new Date()) {
  return JSON.stringify({ app: 'odka', kind: 'backup', schema: SCHEMA, exportedAt: now.toISOString(), data: state }, null, 2);
}
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Doplní chybějící pole a převede starší schéma na aktuální. Vyhodí chybu u nesmyslu. */
export function migrate(raw) {
  if (!isObj(raw)) throw new Error('Záloha neobsahuje data aplikace.');
  const schema = Number(raw.schema) || 1;
  if (schema > SCHEMA) throw new Error('Záloha je z novější verze aplikace. Nejdřív aplikaci aktualizuj.');
  const base = defaultState();
  const s = { ...base, ...raw, schema: SCHEMA, app: 'odka' };
  s.settings = { ...base.settings, ...(isObj(raw.settings) ? raw.settings : {}) };
  s.settings.quiet = { ...base.settings.quiet, ...(isObj(raw.settings && raw.settings.quiet) ? raw.settings.quiet : {}) };
  if (!Array.isArray(s.settings.quiet.days)) s.settings.quiet.days = [...base.settings.quiet.days];
  const th = Number(s.settings.threshold);
  s.settings.threshold = th >= 0.1 && th <= 1 ? th : 0.6;
  s.targets = { ...base.targets, ...(isObj(raw.targets) ? raw.targets : {}) };
  for (const k of ['kcal', 'protein']) { const n = parseNum(s.targets[k]); s.targets[k] = n != null && n >= 0 ? n : base.targets[k]; }
  if (!Array.isArray(raw.habits)) throw new Error('V záloze chybí seznam návyků.');
  s.habits = raw.habits.filter((h) => isObj(h) && h.id && typeof h.name === 'string').map((h) => ({ id: String(h.id), name: h.name.slice(0, 40) }));
  s.days = {};
  if (raw.days != null && !isObj(raw.days)) throw new Error('V záloze jsou poškozené dny.');
  for (const [k, d] of Object.entries(raw.days || {})) {
    if (!KEY_RE.test(k) || !isObj(d)) continue;
    s.days[k] = {
      done: Array.isArray(d.done) ? d.done.map(String) : [],
      heavy: !!d.heavy,
      meals: Array.isArray(d.meals) ? d.meals.filter((m) => isObj(m) && typeof m.name === 'string').map((m) => {
        const o = { id: String(m.id || uid('m')), name: m.name, t: Number(m.t) || 0 };
        for (const n of NUTRIENTS) { const v = parseNum(m[n]); if (v != null) o[n] = v; }
        return o;
      }) : [],
    };
  }
  s.favorites = Array.isArray(raw.favorites) ? raw.favorites.filter((f) => isObj(f) && typeof f.name === 'string') : [];
  s.recentLines = Array.isArray(raw.recentLines) ? raw.recentLines.map(String).slice(-60) : [];
  s.name = typeof raw.name === 'string' ? raw.name.slice(0, 40) : '';
  s.startedOn = typeof raw.startedOn === 'string' && KEY_RE.test(raw.startedOn) ? raw.startedOn : null;
  s.onboarded = !!raw.onboarded;
  s.profile = isObj(raw.profile) ? validateProfile(raw.profile).profile : null;
  return s;
}

/** Přečte text zálohy. Vrací {ok, state, summary} nebo {ok:false, error}. */
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'Soubor není platná záloha (není to JSON).' }; }
  if (!isObj(obj) || obj.app !== 'odka' || !isObj(obj.data)) return { ok: false, error: 'Tohle není záloha z Hayes.' };
  try {
    const state = migrate(obj.data);
    const days = Object.keys(state.days).length;
    const meals = Object.values(state.days).reduce((a, d) => a + d.meals.length, 0);
    return { ok: true, state, summary: { name: state.name, days, meals, habits: state.habits.length, exportedAt: obj.exportedAt || null } };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
