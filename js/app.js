// Hayes – uživatelské rozhraní. Vše běží v telefonu, data jsou jen v localStorage.
import * as L from './logic.js';
import { LINES, TICK, TICK_DONE } from './lines.js';
import { FOODS } from './foods.js';
import { respond, applyUndo } from './intents.js';
import * as P from './planlog.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
const WD_SHORT = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
const MONTHS = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
const NUT_LABEL = { carbs: 'Sacharidy', fat: 'Tuky', sugar: 'Cukry', fiber: 'Vláknina', salt: 'Sůl' };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- čas (pro ukázky jde přepsat ?now=2026-12-14T09:30) ----------
const params = new URLSearchParams(location.search);
const NOW_FIXED = params.get('now') ? new Date(params.get('now')) : null;
const now = () => (NOW_FIXED && !isNaN(NOW_FIXED) ? new Date(NOW_FIXED) : new Date());
const today = () => L.dayKey(now());
const DEMO = params.get('demo');

// ---------- stav ----------
let S = load();
const ui = { tab: params.get('tab') || 'home', greet: null, reminderHidden: false, planDay: null, planMonth: null, foodDay: null, recentTicks: [], installEvt: null, obStep: 0, chat: [], chips: [], showReply: false, lastUndo: null, lastReply: '' };
if (!['home', 'food', 'habits', 'plan', 'time'].includes(ui.tab)) ui.tab = 'home';

function load() {
  if (DEMO) return P.ensurePlanLog(DEMO === 'onboarding' ? L.defaultState() : demoState());
  try {
    const raw = localStorage.getItem(L.STORAGE_KEY);
    if (!raw) return P.ensurePlanLog(L.defaultState());
    return P.ensurePlanLog(L.migrate(JSON.parse(raw)));
  } catch (e) {
    try { localStorage.setItem(L.STORAGE_KEY + '.broken', localStorage.getItem(L.STORAGE_KEY) || ''); } catch {}
    console.warn('Hayes: data se nepodařilo načíst, začínám znovu', e);
    return P.ensurePlanLog(L.defaultState());
  }
}
function save() {
  if (DEMO) return;
  try { localStorage.setItem(L.STORAGE_KEY, JSON.stringify(S)); }
  catch { toast('Nepodařilo se uložit. Je plné úložiště?'); }
}

// ---------- pozadí podle denní doby ----------
const BGS = {
  morning: { src: 'img/bg-morning.jpg', pos: '50% 50%', accent: 'lime', label: 'Ráno' },
  day: { src: 'img/bg-day.jpg', pos: '50% 50%', accent: 'lime', label: 'Den' },
  afternoon: { src: 'img/bg-afternoon.jpg', pos: '50% 50%', accent: 'lime', label: 'Odpoledne' },
  evening: { src: 'img/bg-coast.jpg', pos: '50% 50%', accent: 'pink', label: 'Večer' },
  night: { src: 'img/bg-night.jpg', pos: '50% 50%', accent: 'pink', label: 'Noc' },
};
function phase(d) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 4 && h < 9) return 'morning';
  if (h >= 9 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'afternoon';
  if (h >= 19 && h < 21.5) return 'evening';
  return 'night';
}
let bgShown = '';
const THEME = { morning: '#3a7bd5', day: '#3a7bd5', afternoon: '#3a7bd5', evening: '#2a1f5e', night: '#0d1636' };
function setPhase() {
  const set = S.settings.bg;
  const ph = set === 'auto' || set === 'painted' || !BGS[set] ? phase(now()) : set;
  const cfg = BGS[ph];
  const b = document.body;
  for (const k of Object.keys(BGS)) b.classList.toggle('ph-' + k, k === ph);
  document.documentElement.dataset.phase = ph;
  const m = $('meta[name=theme-color]');
  if (m) m.content = THEME[ph];
  const src = set === 'painted' ? paintedFor(ph) : cfg.src;
  if (src === bgShown) return;
  bgShown = src;
  const layers = document.querySelectorAll('#bg .bgl');
  const cur = $('#bg .bgl.on');
  const nxt = cur === layers[0] ? layers[1] : layers[0];
  nxt.style.objectPosition = cfg.pos;
  nxt.onload = () => { nxt.classList.add('on'); if (cur && cur !== nxt) cur.classList.remove('on'); };
  nxt.onerror = () => { if (nxt.src.indexOf('painted') < 0) { bgShown = paintedFor(ph); nxt.src = bgShown; } };
  nxt.src = src;
}
const paintedFor = (ph) => (ph === 'night' || ph === 'evening' ? 'img/painted-night.svg' : 'img/painted-day.svg');

// ---------- drobnosti ----------
const svgp = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CHECK = svgp('M5 12.5l4.5 4.5L19 7');
const XS = svgp('M6 6l12 12M18 6L6 18');
const CHL = svgp('M15 6l-6 6 6 6');
const CHR = svgp('M9 6l6 6-6 6');

function fmtDay(key, withWd = true) {
  const d = L.parseKey(key);
  return (withWd ? WD[d.getDay()] + ' ' : '') + `${d.getDate()}. ${d.getMonth() + 1}.`;
}
function rand() { return Math.random(); }

function toast(text, opt = {}) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>` + (opt.action ? `<button type="button">${esc(opt.action)}</button>` : '');
  t.classList.add('show');
  if (opt.action) t.querySelector('button').onclick = () => { opt.onAction(); t.classList.remove('show'); };
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), opt.ms || (opt.action ? 5000 : 2200));
}

// ---------- sheet (spodní panel) ----------
function openSheet(html, mount) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet-bg" data-act="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  sh.hidden = false;
  requestAnimationFrame(() => sh.classList.add('open'));
  document.body.classList.add('sheetopen');
  if (mount) mount(sh.querySelector('.sheet-panel'));
}
function closeSheet() {
  const sh = $('#sheet');
  if (sh.hidden) return;
  sh.classList.remove('open');
  document.body.classList.remove('sheetopen');
  setTimeout(() => { sh.hidden = true; sh.innerHTML = ''; }, REDUCED ? 0 : 220);
}
function confirmSheet({ title, text, ok = 'Potvrdit', danger = false, typeWord = null }) {
  return new Promise((resolve) => {
    openSheet(`
      <h2 class="sheet-title">${esc(title)}</h2>
      <p class="muted">${text}</p>
      ${typeWord ? `<label class="field"><span>Pro potvrzení napiš <b>${esc(typeWord)}</b></span><input id="cf-word" autocomplete="off" autocapitalize="characters"></label>` : ''}
      <div class="btn-row">
        <button type="button" class="btn ghost" id="cf-no">Zrušit</button>
        <button type="button" class="btn ${danger ? 'danger' : 'primary'}" id="cf-ok" ${typeWord ? 'disabled' : ''}>${esc(ok)}</button>
      </div>`, (p) => {
      const okB = $('#cf-ok', p);
      if (typeWord) $('#cf-word', p).addEventListener('input', (e) => { okB.disabled = e.target.value.trim().toUpperCase() !== typeWord; });
      $('#cf-no', p).onclick = () => { closeSheet(); resolve(false); };
      okB.onclick = () => { closeSheet(); resolve(true); };
    });
  });
}

// ---------- vykreslení ----------
function render() {
  setPhase();
  const lg = $('#login');
  if (!S.onboarded) {
    closeChat();
    document.body.classList.add('locked');
    lg.innerHTML = renderOnboarding();
    lg.hidden = false;
    mountOnboarding();
    return;
  }
  lg.hidden = true;
  lg.innerHTML = '';
  document.body.classList.remove('locked');
  go(ui.tab);
}
const PAGES = { home: () => renderHome(), food: () => renderFood(), habits: () => renderHabits(), plan: () => renderPlan(), time: () => renderTime() };
function go(tab) {
  if (!PAGES[tab]) tab = 'home';
  const changed = !$('#p-' + tab).classList.contains('on');
  for (const p of document.querySelectorAll('.page')) p.classList.toggle('on', p.id === 'p-' + tab);
  for (const b of document.querySelectorAll('#tabbar button')) {
    b.classList.toggle('on', b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  document.body.classList.toggle('sub', tab !== 'home');
  if (tab !== 'home') closeChat();
  PAGES[tab]();
  if (changed) { const sc = $('#p-' + tab + ' .scroll'); if (sc) sc.scrollTop = 0; }
}

// ---------- DNES ----------
function greeting() {
  const n = now();
  const sit = L.situation(S, n);
  const sitKey = sit.keys.join('|');
  if (ui.greet && ui.greet.sitKey === sitKey && Date.now() - ui.greet.at < 30 * 60000) {
    ui.greet.text = ui.greet.raw ? L.fillLine(ui.greet.raw, sit.vars) : ui.greet.text;
    return ui.greet;
  }
  const g = L.chooseGreeting(LINES, sit.keys, sit.vars, S.recentLines, rand);
  if (!g) return { text: '' };
  const raw = LINES[g.key][Number(g.id.split('-').pop())];
  S.recentLines = L.rememberLine(S.recentLines, g.id);
  save();
  ui.greet = { ...g, raw, sitKey, at: Date.now() };
  return ui.greet;
}

function renderHome() {
  const t = today();
  const n = now();
  const day = L.getDay(S, t);
  const done = L.doneIds(S, t);
  const total = S.habits.length;
  const need = L.needed(S);
  const g = greeting();
  const rem = ui.reminderHidden ? null : L.reminderFor(S, n);
  const food = L.mealTotals(day.meals);
  const reached = day.heavy || done.length >= need;

  const hm = n.getHours() * 60 + n.getMinutes();
  const next = P.eventsOn(S, t).find((e) => P.toMin(e.to) > hm);
  const nTasks = P.tasksFor(S, t).filter((x) => !x.done).length;
  const planVal = next ? esc(next.from) : nTasks ? `${nTasks} ${L.plural(nTasks, 'úkol', 'úkoly', 'úkolů')}` : 'volno';
  // Domů je jako u Aizawy jen krajina: štítek, pozdrav, jeden řádek. Souhrn dne je jedna tenká skleněná lišta dole.
  $('#greet').innerHTML = `
    <div class="lab">Hayes · ${esc(fmtDay(t))}</div>
    <h1>${P.greetWord(n.getHours())}${S.name ? ', ' + esc(P.vocative(S.name)) : ''}.</h1>
    <p>${esc(g.text)}</p>`;
  $('#homeExtra').innerHTML = `<div class="homecards">
    ${rem ? `<section class="card note" role="status"><span class="grow">${esc(rem.text)}</span><button type="button" class="del" data-act="hide-rem" aria-label="Skrýt">${XS}</button></section>` : ''}
    ${installBanner()}
  </div>
  <nav class="homebar" aria-label="Souhrn dne">
    <button type="button" data-act="tab-go" data-tab="habits"><span class="lab">Návyky</span><b${reached ? ' class="ok"' : ''}>${done.length} / ${total}</b></button>
    <button type="button" data-act="tab-go" data-tab="food"><span class="lab">Jídlo</span><b>${L.cz(food.kcal)} <small>kcal</small></b></button>
    <button type="button" data-act="tab-go" data-tab="plan"><span class="lab">Plán</span><b>${planVal}</b></button>
  </nav>`;
  const rp = $('#reply');
  if (ui.showReply && ui.lastReply) { rp.innerHTML = `<b>Hayes</b>${esc(ui.lastReply)}`; rp.hidden = false; } else rp.hidden = true;
}

function toggle(id, btn) {
  const t = today();
  const before = L.doneIds(S, t).length >= L.needed(S);
  const on = L.toggleHabit(S, t, id);
  if (!S.startedOn) S.startedOn = t;
  save();
  const after = L.doneIds(S, t).length >= L.needed(S);
  if (navigator.vibrate && on) try { navigator.vibrate(12); } catch {}
  go(ui.tab);
  void before;
  if (on) {
    const pool = (!before && after ? TICK_DONE : TICK).map((text, i) => ({ id: (after && !before ? 'D' : 'T') + i, text }));
    const l = L.pickLine(pool, ui.recentTicks, rand);
    ui.recentTicks = L.rememberLine(ui.recentTicks, l.id, 4);
    toast(l.text, { ms: 1400 });
  }
  void btn;
}

function heavy() {
  const t = today();
  const day = L.getDay(S, t);
  L.setHeavy(S, t, !day.heavy);
  if (!S.startedOn) S.startedOn = t;
  ui.greet = null;
  save();
  render();
}

// ---------- psaní s Hayes (bez AI, jen pravidla v intents.js) ----------
const STARTERS = [{ label: 'Co mi zbývá?', say: 'Co mi zbývá?' }, { label: 'Kalkulačka', act: 'calc' }, { label: 'Co umíš?', say: 'Co umíš?' }];
function renderChatPanel() {
  const n = ui.chat.length;
  const lastMsg = ui.chat[n - 1];
  const own = lastMsg && lastMsg.who === 'bot' ? (lastMsg.chips || []) : [];
  const seen = new Set(own.map((c) => c.label));
  ui.chips = [...own, ...STARTERS.filter((c) => !seen.has(c.label))];
  const h = $('#hist');
  h.innerHTML = n
    ? ui.chat.map((m) => `<div class="m ${m.who === 'me' ? 'u' : 'a'}">${esc(m.text)}</div>`).join('')
    : '<div class="day">Napiš, co potřebuješ. Třeba „snědl jsem 2 vejce“ nebo „učil jsem se 40 min“.</div>';
  $('#chips').innerHTML = ui.chips.map((c, i) => `<button type="button" class="chip" data-act="chat-chip" data-i="${i}">${esc(c.label)}</button>`).join('');
  h.scrollTop = h.scrollHeight;
}
function openChat() {
  document.body.classList.add('chat');
  $('#chat').setAttribute('aria-hidden', 'false');
  ui.showReply = false;
  $('#reply').hidden = true;
  renderChatPanel();
  refocusAsk();
}
function closeChat() {
  if (!document.body.classList.contains('chat')) return;
  document.body.classList.remove('chat');
  $('#chat').setAttribute('aria-hidden', 'true');
  const a = $('#ask');
  if (a) a.blur();
}
const chatOpen = () => document.body.classList.contains('chat');
function chatRefresh() {
  if (chatOpen()) renderChatPanel();
  else ui.showReply = true;
  if (ui.tab === 'home') renderHome();
}
function pushBot(text, chips = []) {
  ui.chat.push({ who: 'bot', text, chips });
  ui.chat = ui.chat.slice(-20);
  ui.lastReply = text;
}
function refocusAsk() {
  const a = $('#ask');
  if (a) try { a.focus({ preventScroll: true }); } catch { a.focus(); }
}
function sendChat(text, focus = false) {
  const q = String(text || '').trim().slice(0, 200);
  if (!q) { if (focus) refocusAsk(); return; }
  const t = today();
  const a = $('#ask');
  if (a) a.value = '';
  const tl = P.parseTimeLog(q);
  if (tl) {
    const e = P.addTime(S, t, tl.label, tl.min, Date.now());
    ui.chat.push({ who: 'me', text: q });
    if (e) {
      pushBot(`Zapsáno: ${e.label} · ${P.fmtMin(e.min)}.`, [{ label: 'Vrátit', act: 'undo' }, { label: 'Čas', act: 'tab', tab: 'time' }]);
      ui.lastUndo = { type: 'time', day: t, id: e.id };
      if (!S.startedOn) S.startedOn = t;
      save();
    } else pushBot('Tohle už nezapíšu, na dnešek je záznamů moc.');
    chatRefresh();
    if (focus && chatOpen()) refocusAsk();
    return;
  }
  const r = respond(q, { state: S, now: now(), today: t, rand, last: ui.lastReply, lastUndo: ui.lastUndo });
  if (r.undone && ui.lastUndo && ui.lastUndo.type === 'time') P.deleteTime(S, ui.lastUndo.day, ui.lastUndo.id);
  if (r.clear) ui.chat = [];
  else ui.chat.push({ who: 'me', text: q });
  pushBot(r.text, r.chips || []);
  ui.lastUndo = r.undo || null;
  if (r.changed) { if (!S.startedOn) S.startedOn = t; ui.greet = null; save(); }
  if (r.tab && r.tab !== ui.tab) { closeChat(); ui.tab = r.tab; go(r.tab); return; }
  chatRefresh();
  if (r.open === 'calc') calcSheet();
  else if (r.open === 'alarm-help') alarmHelp();
  else if (focus && chatOpen()) refocusAsk();
}
function chatUndo() {
  if (!ui.lastUndo) { pushBot('Není co vracet.'); chatRefresh(); return; }
  if (ui.lastUndo.type === 'time') P.deleteTime(S, ui.lastUndo.day, ui.lastUndo.id);
  else applyUndo(S, ui.lastUndo);
  ui.lastUndo = null;
  ui.greet = null;
  save();
  pushBot('Vráceno. Jako by se nic nestalo.');
  chatRefresh();
  if (ui.tab !== 'home') go(ui.tab);
}
function chatChip(c) {
  if (!c) return;
  if (c.say) { sendChat(c.say); return; }
  switch (c.act) {
    case 'undo': chatUndo(); break;
    case 'tab': closeChat(); ui.tab = c.tab; go(c.tab); break;
    case 'add-meal': mealSheet(null); break;
    case 'calc': calcSheet(); break;
    case 'heavy': heavy(); break;
    case 'export': exportData(); break;
    case 'alarm-help': alarmHelp(); break;
  }
}
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (!f) return;
  if (f.id === 'askbar') { e.preventDefault(); sendChat(f.q.value, true); }
  else if (f.id === 'pl-task-form') {
    e.preventDefault();
    if (!P.addTask(S, f.t.value, ui.planDay || today())) { toast('Napiš, co je potřeba udělat.'); return; }
    save(); renderPlan();
    const i = $('#pl-task-form input'); if (i) i.focus({ preventScroll: true });
  } else if (f.id === 'tm-form') {
    e.preventDefault();
    if (!P.addTime(S, today(), f.l.value, L.parseNum(f.m.value), Date.now())) { toast('Napiš činnost a minuty.'); return; }
    save(); renderTime();
  }
});

// ---------- instalace ----------
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installBanner() {
  if (S.settings.installDismissed || isStandalone() || DEMO === 'clean') return '';
  let how;
  if (isIOS()) how = 'V Safari klepni na <b>Sdílet</b> <span class="kbd">⬆︎</span> a pak <b>Přidat na plochu</b>. Bez toho iPhone po 7 dnech nepoužívání data smaže.';
  else if (ui.installEvt) how = 'Nainstaluj si Hayes jako aplikaci. Funguje i bez internetu.';
  else how = 'V Chrome otevři menu <b>⋮</b> a zvol <b>Přidat na plochu</b> nebo <b>Nainstalovat aplikaci</b>.';
  return `<section class="card note" role="note"><span class="grow">${how}
    ${ui.installEvt ? '<br><button type="button" class="btn small primary" data-act="install" style="margin-top:8px">Instalovat</button>' : ''}</span>
    <button type="button" class="del" data-act="hide-install" aria-label="Skrýt">${XS}</button></section>`;
}

// ---------- JÍDLO ----------
function renderFood() {
  const t = today();
  const k = ui.foodDay || t;
  const isToday = k === t;
  const day = L.getDay(S, k);
  const tot = L.mealTotals(day.meals);
  const T = S.targets;
  const extra = ['carbs', 'fat', 'sugar', 'fiber', 'salt'].filter((n) => L.hasNutrient(day.meals, n)).slice(0, 2);
  const left = T.kcal - tot.kcal;
  const leftP = Math.max(0, T.protein - tot.protein);
  const ws = L.addDays(t, -6);
  const days = Array.from({ length: 7 }, (_, i) => L.addDays(ws, i));
  const kc = (d) => L.mealTotals(L.getDay(S, d).meals).kcal;
  const fd = days.map((d) => {
    const v = kc(d);
    return `<button type="button" class="${d === k ? 'sel' : ''}" data-act="fd-day" data-k="${d}" aria-label="${esc(fmtDay(d))}">
      <span class="w">${WD_SHORT[L.weekday(d)]}</span><span style="position:relative;display:block">${rsvg(T.kcal ? v / T.kcal : 0, T.kcal && v > T.kcal * 1.1, 11).replace('<svg', '<svg class="r"')}</span><span class="n">${L.parseKey(d).getDate()}</span></button>`;
  }).join('');
  let coach;
  if (!day.meals.length) coach = isToday ? 'Zatím nic zapsaného. Začni prvním jídlem, ať vidíš, kde jsi.' : 'Tento den nemáš nic zapsané.';
  else if (left < -T.kcal * 0.1) coach = `Jsi ${L.cz(-left)} kcal nad cílem. Nevadí, zítra je nový den.`;
  else if (leftP > 0 && isToday) coach = `Chybí ti ještě ${L.cz(leftP)} g bílkovin. Dej si něco bílkovinného.`;
  else if (leftP > 0) coach = `Bílkovinám chybělo ${L.cz(leftP)} g.`;
  else coach = 'Bílkoviny splněné. Výborně.';
  const mac = [
    `<div><div class="rw">${rsvg(T.protein ? tot.protein / T.protein : 0, false, 10)}<div class="c">${L.cz(tot.protein)}</div></div><div class="l">Bílkoviny<small>z ${L.cz(T.protein)} g</small></div></div>`,
    ...extra.map((n) => {
      // orientační denní hodnoty z kcal cíle (sacharidy 50 %, tuky 30 %, cukry max 10 %), vláknina 30 g, sůl max 5 g
      const ref = Math.round({ carbs: T.kcal * 0.5 / 4, fat: T.kcal * 0.3 / 9, sugar: T.kcal * 0.1 / 4, fiber: 30, salt: 5 }[n] || 0);
      const cap = n === 'sugar' || n === 'salt';
      return `<div><div class="rw">${rsvg(ref ? tot[n] / ref : 0, cap && tot[n] > ref, 10)}<div class="c">${L.cz(tot[n], 1)}</div></div><div class="l">${NUT_LABEL[n]}<small>${cap ? 'max' : 'z'} ${L.cz(ref)} g</small></div></div>`;
    }),
  ].join('');
  const vals = days.map((d) => { const v = kc(d); return { lab: WD_SHORT[L.weekday(d)], v, cls: (d === t ? 'on' : '') + (T.kcal && v > T.kcal * 1.1 ? ' over' : '') }; });
  $('#p-food .scroll').innerHTML = `
  <div class="hd"><div class="lab">${esc(fmtDay(k))}</div><h1>Jídlo</h1></div>
  <section class="card"><div class="fdays">${fd}</div></section>
  <section class="card">
    <div class="fkcal">
      <div class="side"><div class="v">${L.cz(tot.kcal)}</div><div class="l">snědeno</div></div>
      <div class="mid">${rsvg(T.kcal ? tot.kcal / T.kcal : 0, left < -T.kcal * 0.1, 8)}<div class="c"><div class="big">${L.cz(Math.abs(left))}</div><div class="small muted">${left >= 0 ? 'zbývá' : 'navíc'}</div></div></div>
      <div class="side"><div class="v">${L.cz(T.kcal)}</div><div class="l">cíl kcal</div></div>
    </div>
    <div class="fmac">${mac}</div>
    <div class="fcoach">${coach}</div>
  </section>
  ${isToday ? `<button type="button" class="btn primary wide" data-act="add-meal">Přidat jídlo</button>` : ''}
  <p style="text-align:center;margin:10px 0 0"><button type="button" class="link" data-act="calc">Kolik mám jíst? Spočítat cíl</button></p>
  ${S.favorites.length && isToday ? `
  <section class="card">
    <div class="lab row"><span>Oblíbené · klepni a přidáš</span><button type="button" class="link" data-act="edit-favs">Upravit</button></div>
    <div class="favs">${S.favorites.map((f) => `<button type="button" class="hbchip" data-act="fav-add" data-id="${esc(f.id)}"><b>${esc(f.name)}</b> ${L.cz(f.kcal)} kcal</button>`).join('')}</div>
  </section>` : ''}
  <section class="card">
    <div class="lab row"><span>${isToday ? 'Dnes snědeno' : 'Snědeno'}</span><span>${day.meals.length} ${L.plural(day.meals.length, 'jídlo', 'jídla', 'jídel')}</span></div>
    ${day.meals.length ? `<ul class="list">${day.meals.map((m) => `
      <li data-act="edit-meal" data-id="${esc(m.id)}" role="button" tabindex="0"><span class="grow"><span class="t" style="display:block">${esc(m.name)}</span><span class="s">${L.cz(m.protein, 1)} g bílkovin</span></span><span class="v">${L.cz(m.kcal)} kcal</span></li>`).join('')}</ul>`
      : '<p class="empty">Zatím nic.</p>'}
  </section>
  <section class="card">
    <div class="lab">Posledních 7 dní · kcal</div>
    ${fchart(vals, T.kcal, 'Kalorie za posledních 7 dní')}
  </section>`;
}

function mealSheet(meal) {
  const editing = !!meal;
  const m = meal || {};
  const v = (k) => (m[k] != null ? String(m[k]).replace('.', ',') : '');
  const more = editing && ['carbs', 'fat', 'sugar', 'fiber', 'salt'].some((k) => m[k] != null);
  openSheet(`
    <h2 class="sheet-title">${editing ? 'Upravit jídlo' : 'Přidat jídlo'}</h2>
    ${editing ? '' : `<label class="field search"><span class="sr">Hledat</span><input id="f-q" type="search" placeholder="Hledat: rohlík, tvaroh, svíčková…" autocomplete="off" enterkeyhint="search"></label>
    <div id="f-res" class="res"></div>`}
    <form id="f-meal" novalidate>
      <label class="field"><span>Název</span><input name="name" value="${esc(m.name || '')}" maxlength="80" autocomplete="off" required></label>
      <div class="grid2">
        <label class="field"><span>kcal</span><input name="kcal" inputmode="decimal" value="${v('kcal')}" autocomplete="off"></label>
        <label class="field"><span>Bílkoviny (g)</span><input name="protein" inputmode="decimal" value="${v('protein')}" autocomplete="off"></label>
      </div>
      <details class="more"${more ? ' open' : ''}><summary>Další hodnoty (nepovinné)</summary>
        <div class="grid2">
          ${['carbs', 'fat', 'sugar', 'fiber', 'salt'].map((k) => `<label class="field"><span>${NUT_LABEL[k]} (g)</span><input name="${k}" inputmode="decimal" value="${v(k)}" autocomplete="off"></label>`).join('')}
        </div>
      </details>
      ${editing ? '' : `<div class="grid2 qty-row">
        <label class="field"><span>Počet porcí</span><input name="qty" inputmode="decimal" value="1" autocomplete="off"></label>
        <label class="check"><input type="checkbox" name="fav"><span>Uložit do oblíbených</span></label>
      </div>`}
      <p class="form-err" id="f-err" role="alert"></p>
      <div class="btn-row">
        ${editing ? '<button type="button" class="btn danger" id="f-del">Smazat</button>' : '<button type="button" class="btn ghost" data-act="close-sheet">Zrušit</button>'}
        <button type="submit" class="btn primary">${editing ? 'Uložit' : 'Přidat'}</button>
      </div>
    </form>`, (p) => {
    const form = $('#f-meal', p);
    const q = $('#f-q', p);
    if (q) {
      const res = $('#f-res', p);
      const list = [...S.favorites.map((f) => ({ ...f, portion: 'oblíbené', fav: true })), ...FOODS];
      const draw = () => {
        const hits = q.value.trim() ? L.searchFoods(list, q.value, 8) : [];
        res.innerHTML = hits.map((f, i) => `<button type="button" class="res-item" data-i="${i}"><span>${esc(f.name)}${f.fav ? ' <i class="star">★</i>' : ''}</span><small>${esc(f.portion)} · ${L.cz(f.kcal)} kcal · ${L.cz(f.protein, 1)} g</small></button>`).join('')
          + (q.value.trim() && !hits.length ? '<p class="empty small">Nic takového neznám. Vyplň hodnoty z obalu níže.</p>' : '');
        res._hits = hits;
      };
      q.addEventListener('input', draw);
      res.addEventListener('click', (e) => {
        const b = e.target.closest('.res-item');
        if (!b) return;
        const f = res._hits[Number(b.dataset.i)];
        form.name.value = f.name;
        for (const k of L.NUTRIENTS) if (form[k]) form[k].value = f[k] != null ? String(f[k]).replace('.', ',') : '';
        if (['carbs', 'fat', 'sugar', 'fiber', 'salt'].some((k) => f[k] != null)) $('details.more', p).open = false;
        res.innerHTML = `<p class="picked">Vybráno: <b>${esc(f.name)}</b> · ${esc(f.portion)}</p>`;
        q.value = '';
        form.qty.focus();
        form.qty.select();
      });
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = { id: m.id, t: m.t };
      for (const k of ['name', ...L.NUTRIENTS]) input[k] = form[k].value;
      const r = L.normalizeMeal(input, editing ? 1 : form.qty.value);
      for (const el of form.querySelectorAll('.field')) el.classList.remove('bad');
      if (!r.ok) {
        for (const k of Object.keys(r.errors)) form[k] && form[k].closest('.field').classList.add('bad');
        $('#f-err', p).textContent = r.errors.name || 'Doplň kcal a bílkoviny (stačí i 0). Desetinná čárka i tečka fungují.';
        return;
      }
      const t = editing ? (ui.foodDay || today()) : today();
      if (editing) L.updateMeal(S, t, r.meal); else L.addMeal(S, t, r.meal);
      if (!editing && form.fav.checked) L.addFavorite(S, r.meal);
      if (!S.startedOn) S.startedOn = t;
      save();
      closeSheet();
      render();
      toast(editing ? 'Uloženo.' : `Přidáno: ${r.meal.name}`);
    });
    const del = $('#f-del', p);
    if (del) del.onclick = () => {
      const t = ui.foodDay || today();
      const copy = { ...m };
      L.deleteMeal(S, t, m.id);
      save(); closeSheet(); render();
      toast(`Smazáno: ${m.name}`, { action: 'Vrátit', onAction: () => { L.addMeal(S, t, copy); save(); render(); } });
    };
  });
}

function favsSheet() {
  openSheet(`<h2 class="sheet-title">Oblíbené</h2>
    <ul class="fav-edit">${S.favorites.map((f) => `<li><span>${esc(f.name)}<small>${L.cz(f.kcal)} kcal · ${L.cz(f.protein, 1)} g</small></span><button type="button" class="del" data-act="fav-del" data-id="${esc(f.id)}" aria-label="Odebrat ${esc(f.name)}">${XS}</button></li>`).join('') || '<p class="empty">Žádné oblíbené.</p>'}</ul>
    <div class="btn-row"><button type="button" class="btn primary" data-act="close-sheet">Hotovo</button></div>`);
}

// ---------- GRAFY ----------
const WD7 = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];
function rsvg(p, over, sw = 9) {
  const r = 50 - sw / 2 - 1, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number(p) || 0));
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring-bg" cx="50" cy="50" r="${r}" fill="none" stroke-width="${sw}"/>${v > 0 ? `<circle class="ring-fg${over ? ' over' : ''}" cx="50" cy="50" r="${r}" fill="none" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(c * v).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg>`;
}
function fchart(vals, target, label) {
  const W = 320, H = 100, bw = 22, step = W / vals.length;
  const max = Math.max(target ? target * 1.2 : 0, ...vals.map((x) => x.v), 1);
  let b = '';
  vals.forEach((x, i) => {
    const h = Math.max(x.v ? 4 : 2, (x.v / max) * H);
    const cx = i * step + step / 2;
    b += `<rect class="b ${x.cls || ''}" x="${(cx - bw / 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="5"/><text x="${cx.toFixed(1)}" y="${H + 16}" text-anchor="middle">${x.lab}</text>`;
  });
  const ty = target ? (H - (target / max) * H).toFixed(1) : 0;
  return `<svg class="fchart" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${esc(label)}">${target ? `<line class="tg" x1="0" x2="${W}" y1="${ty}" y2="${ty}"/>` : ''}${b}</svg>`;
}
function habitStreak(id, t) {
  let k = L.doneIds(S, t).includes(id) ? t : L.addDays(t, -1);
  let n = 0;
  for (let i = 0; i < 365; i++, k = L.addDays(k, -1)) {
    if (S.startedOn && k < S.startedOn) break;
    if (L.dayStatus(S, k, t) === 'heavy') continue;
    if (!L.doneIds(S, k).includes(id)) break;
    n++;
  }
  return n;
}

// ---------- NÁVYKY ----------
function renderHabits() {
  const t = today();
  const done = L.doneIds(S, t);
  const need = L.needed(S), n = done.length, tot = S.habits.length;
  const cur = L.currentStreak(S, t), best = L.bestStreak(S, t), counted = L.countedDays(S, t);
  const heavy = L.dayStatus(S, t, t) === 'heavy';
  const start = L.addDays(L.weekStart(t), -49);
  let heat = WD7.map((w) => `<span class="w">${w}</span>`).join('');
  for (let i = 0; i < 56; i++) {
    const k = L.addDays(start, i);
    const st = L.dayStatus(S, k, t);
    const cls = st === 'done' ? 'on' : st === 'heavy' ? 'ex' : st === 'off' || st === 'future' ? 'na' : '';
    heat += `<i class="${cls}${k === t ? ' now' : ''}" title="${esc(fmtDay(k))}"></i>`;
  }
  $('#p-habits .scroll').innerHTML = `
  <div class="hd row"><div><div class="lab">${esc(fmtDay(t))}</div><h1>Návyky</h1></div><span class="hdchip">dnes <b>${n} / ${tot}</b></span></div>
  <section class="card hbsum">
    <div class="rw">${rsvg(need ? n / need : 0)}<div class="c">${n}<small>z ${tot}</small></div></div>
    <div class="info"><div class="lab">Série</div><div class="big">${cur} ${L.plural(cur, 'den', 'dny', 'dní')}</div>
      <div class="muted small">nejdelší ${best} · ${counted} ${L.plural(counted, 'den splněn', 'dny splněny', 'dní splněno')}</div>
      <div class="hbpills"><span class="hbpill${n >= need ? ' ok' : ''}">${n >= need ? 'Den splněn' : `Ještě ${need - n} ke splnění`}</span>${heavy ? '<span class="hbpill ex">Těžký den</span>' : ''}</div></div>
  </section>
  ${S.habits.map((h) => {
    const on = done.includes(h.id);
    const st = habitStreak(h.id, t);
    return `<section class="card"><div class="hbtop"><button type="button" class="hbtick${on ? ' ok' : ''}" data-act="toggle" data-id="${esc(h.id)}" aria-pressed="${on}" aria-label="${esc(h.name)}">${CHECK}</button><div class="grow"><div class="hbname">${esc(h.name)}</div><div class="hbsub">${on ? 'Dnes hotovo' : 'Ještě dnes'}</div></div><div class="hbstreak"><div class="n">${st}</div><div class="l">${L.plural(st, 'den', 'dny', 'dní')}</div></div></div></section>`;
  }).join('')}
  <button type="button" class="btn ghost wide" data-act="heavy">${heavy ? 'Zrušit těžký den' : 'Dnes je těžký den'}</button>
  <section class="card" style="margin-top:12px"><div class="lab">Posledních 8 týdnů</div><div class="hbheat">${heat}</div>
    <div class="hblegend"><span><i class="on"></i>splněno</span><span><i class="ex"></i>těžký den</span><span><i></i>vynecháno</span></div></section>
  ${renderSettings()}`;
  mountSettings();
}

// ---------- PLÁN ----------
function renderPlan() {
  const t = today();
  const sel = ui.planDay || t;
  const base = ui.planMonth || sel.slice(0, 7);
  const [y, m] = base.split('-').map(Number);
  const first = `${base}-01`;
  const start = L.weekStart(first);
  const busy = new Set([...S.plan.events.map((e) => e.day), ...S.plan.tasks.filter((x) => x.due && !x.done).map((x) => x.due)]);
  let cells = WD7.map((w) => `<span class="w">${w}</span>`).join('');
  for (let i = 0; i < 42; i++) {
    const k = L.addDays(start, i);
    if (i >= 35 && k.slice(0, 7) !== base) break;
    const cls = [k.slice(0, 7) !== base && 'out', k === t && 'today', k === sel && 'sel'].filter(Boolean).join(' ');
    cells += `<button type="button" class="${cls}" data-act="pl-day" data-k="${k}"><span>${L.parseKey(k).getDate()}</span>${busy.has(k) ? '<i class="dot"></i>' : ''}</button>`;
  }
  const prev = L.addDays(first, -1).slice(0, 7), next = L.addDays(first, 40).slice(0, 7);
  let tl = '';
  for (let h = 6; h <= 23; h++) tl += `<div class="hr">${h}:00</div>`;
  for (const e of P.eventsOn(S, sel)) {
    const a = Math.max(P.toMin(e.from), 360), dur = Math.max(0, P.toMin(e.to) - a);
    tl += `<div class="plev" style="top:${((a - 360) / 60) * 44}px;height:${Math.max(30, (dur / 60) * 44 - 2)}px"><div style="min-width:0"><div class="t">${esc(e.title)}</div><small>${e.from}–${e.to}</small></div><button type="button" class="del" data-act="pl-ev-del" data-id="${esc(e.id)}" aria-label="Smazat ${esc(e.title)}">${XS}</button></div>`;
  }
  if (sel === t) { const d = now(), mm = d.getHours() * 60 + d.getMinutes(); const under = P.eventsOn(S, sel).some((e) => P.toMin(e.from) <= mm && mm < P.toMin(e.to));
    if (mm >= 360) tl += `<div class="plnow${under ? ' under' : ''}" style="top:${((mm - 360) / 60) * 44}px"></div>`; }
  const tasks = P.tasksFor(S, sel).slice().sort((a, b) => a.done - b.done);
  const openN = tasks.filter((x) => !x.done).length;
  $('#p-plan .scroll').innerHTML = `
  <div class="hd row"><div><div class="lab">${esc(fmtDay(t))}</div><h1>Plán</h1></div><span class="hdchip"><b>${openN}</b> ${L.plural(openN, 'úkol', 'úkoly', 'úkolů')}</span></div>
  <section class="card">
    <div class="plnav"><button type="button" data-act="pl-m" data-m="${prev}" aria-label="Předchozí měsíc">${CHL}</button><span class="t">${MONTHS[m - 1]} ${y}</span><button type="button" data-act="pl-m" data-m="${next}" aria-label="Další měsíc">${CHR}</button></div>
    <div class="plcal">${cells}</div>
  </section>
  <section class="card">
    <div class="lab row"><span>${esc(fmtDay(sel))}</span><button type="button" class="link" data-act="pl-add-event">+ Událost</button></div>
    <div class="pltl">${tl}</div>
  </section>
  <section class="card">
    <div class="lab">Úkoly</div>
    ${tasks.length ? `<ul class="list">${tasks.map((x) => `<li class="${x.done ? 'done' : ''}"><button type="button" class="pltask${x.done ? ' ok' : ''}" data-act="pl-task-toggle" data-id="${esc(x.id)}" aria-pressed="${x.done}" aria-label="${esc(x.text)}">${CHECK}</button><div class="grow"><div class="t">${esc(x.text)}</div>${x.due ? `<div class="s${x.due < t && !x.done ? ' late' : ''}">${x.due < t && !x.done ? 'po termínu · ' : ''}${esc(fmtDay(x.due))}</div>` : ''}</div><button type="button" class="del" data-act="pl-task-del" data-id="${esc(x.id)}" aria-label="Smazat úkol">${XS}</button></li>`).join('')}</ul>` : '<p class="empty">Na tento den nemáš žádné úkoly.</p>'}
    <form id="pl-task-form" class="tmform" autocomplete="off"><input class="lbl" name="t" maxlength="120" placeholder="Nový úkol" aria-label="Nový úkol"><button type="submit" aria-label="Přidat úkol"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></form>
  </section>`;
}
function eventSheet() {
  const d = ui.planDay || today();
  openSheet(`<h2 class="sheet-title">Nová událost</h2>
    <form id="ev-form" autocomplete="off">
      <label class="field"><span>Název</span><input name="title" maxlength="80" required></label>
      <label class="field"><span>Den</span><input name="day" type="date" value="${d}"></label>
      <div class="grid2"><label class="field"><span>Od</span><input name="from" type="time" value="16:00"></label><label class="field"><span>Do</span><input name="to" type="time" value="17:00"></label></div>
      <p class="err" hidden></p>
      <div class="btn-row"><button type="button" class="btn ghost" data-act="close-sheet">Zrušit</button><button type="submit" class="btn primary">Uložit</button></div>
    </form>`, (panel) => {
    const f = $('#ev-form', panel);
    f.onsubmit = (e) => {
      e.preventDefault();
      const ev = P.addEvent(S, { day: f.day.value, from: f.from.value, to: f.to.value, title: f.title.value });
      if (!ev) { const er = $('.err', f); er.textContent = 'Vyplň název a čas.'; er.hidden = false; return; }
      ui.planDay = ev.day; ui.planMonth = ev.day.slice(0, 7);
      save(); closeSheet(); renderPlan(); toast('Událost uložena.');
    };
    setTimeout(() => f.title.focus(), 60);
  });
}

// ---------- ČAS ----------
const TM_COL = ['var(--accent)', '#ffd58a', '#8fd3ff', '#ff9c8a', '#c9a8ff', '#9be7c4'];
function renderTime() {
  const t = today();
  const dt = P.dayTotals(S, t);
  const log = (S.timelog[t] || []).slice().sort((a, b) => b.t - a.t);
  const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const days = [...Array(7)].map((_, i) => L.addDays(t, i - 6));
  const wk = P.weekTotals(S, days);
  $('#p-time .scroll').innerHTML = `
  <div class="hd row"><div><div class="lab">${esc(fmtDay(t))}</div><h1>Kam šel čas</h1></div><span class="hdchip"><b>${P.fmtMin(dt.total)}</b> dnes</span></div>
  <section class="card">
    <div class="lab">Dnes</div>
    <div class="tmbig">${P.fmtMin(dt.total)}</div>
    <div class="tmstack">${dt.items.map((x, i) => `<i style="width:${(x.min / (dt.total || 1)) * 100}%;background:${TM_COL[i % TM_COL.length]}"></i>`).join('')}</div>
    ${dt.items.length ? `<div class="tmleg">${dt.items.map((x, i) => `<span><i style="background:${TM_COL[i % TM_COL.length]}"></i><em>${esc(x.label)}</em><b>${P.fmtMin(x.min)}</b></span>`).join('')}</div>` : '<p class="empty">Zatím nic. Zapiš, čemu ses věnoval, nebo napiš Hayes třeba „učil jsem se 40 min“.</p>'}
    <form id="tm-form" class="tmform" autocomplete="off"><input class="lbl" name="l" maxlength="40" placeholder="Činnost, třeba učení" aria-label="Činnost"><input class="min" name="m" inputmode="numeric" maxlength="4" placeholder="min" aria-label="Minuty"><button type="submit" aria-label="Zapsat"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></form>
  </section>
  <section class="card">
    <div class="lab">Záznam</div>
    ${log.length ? `<ul class="list tmlog">${log.map((x) => `<li><span class="tm">${x.t ? hm(x.t) : '–'}</span><div class="grow"><div class="t">${esc(x.label)}</div></div><span class="v">${P.fmtMin(x.min)}</span><button type="button" class="del" data-act="tm-del" data-id="${esc(x.id)}" aria-label="Smazat záznam">${XS}</button></li>`).join('')}</ul>` : '<p class="empty">Dnes ještě žádný záznam.</p>'}
  </section>
  <section class="card">
    <div class="lab row"><span>Posledních 7 dní</span><span>${P.fmtMin(wk.reduce((s, x) => s + x, 0))}</span></div>
    ${fchart(days.map((k, i) => ({ lab: k === t ? 'dnes' : WD_SHORT[L.weekday(k)], v: wk[i], cls: k === t ? 'on' : '' })), 0, 'Čas za týden')}
  </section>`;
}

// ---------- NASTAVENÍ ----------
function renderSettings() {
  const s = S.settings;
  const need = L.needed(S);
  return `
  <div class="hd" style="margin-top:22px"><div class="lab">Nastavení</div></div>
  <section class="card set">
    <h3>Jméno</h3>
    <input class="inp" id="s-name" value="${esc(S.name)}" maxlength="40" autocomplete="given-name" aria-label="Jméno">
    <h3>Návyky · ${S.habits.length} / ${L.MAX_HABITS}</h3>
    <ul class="habit-edit">
      ${S.habits.map((h) => `<li><input data-rename="${esc(h.id)}" value="${esc(h.name)}" maxlength="40" aria-label="Název návyku"><button type="button" class="del" data-act="habit-del" data-id="${esc(h.id)}" aria-label="Odebrat ${esc(h.name)}">${XS}</button></li>`).join('')}
    </ul>
    ${S.habits.length < L.MAX_HABITS ? `<form class="inline" id="s-add"><input name="h" placeholder="Nový návyk" maxlength="40" autocomplete="off"><button class="btn small primary" type="submit">Přidat</button></form>` : ''}
    <label class="field"><span>Den se počítá od <b id="s-th-v">${Math.round(s.threshold * 100)} %</b> <small id="s-th-n">(${need} z ${S.habits.length})</small></span>
      <input id="s-th" type="range" min="30" max="100" step="10" value="${Math.round(s.threshold * 100)}"></label>
    <h3>Denní cíle jídla</h3>
    <div class="grid2">
      <label class="field"><span>kcal</span><input id="s-kcal" inputmode="decimal" value="${L.cz(S.targets.kcal).replace(/ /g, '')}"></label>
      <label class="field"><span>Bílkoviny (g)</span><input id="s-prot" inputmode="decimal" value="${String(S.targets.protein).replace('.', ',')}"></label>
    </div>
    <button type="button" class="btn ghost wide" data-act="calc">Spočítat podle postavy</button>
    <h3>Klidné hodiny</h3>
    ${quietFields('s')}
    <h3>Připomínky</h3>
    <label class="check"><input type="checkbox" id="s-rem" ${s.reminders ? 'checked' : ''}><span>Při otevření ukázat, co chybí (12:00, 17:00, 21:00)</span></label>
    <p class="muted small">Webová aplikace sama nezazvoní. Nastav si v telefonu budík, který ti Hayes připomene.</p>
    <button type="button" class="btn ghost wide" data-act="alarm-help">Jak si nastavit budík</button>
    <h3>Pozadí</h3>
    <div class="seg" role="radiogroup">
      ${[['auto', 'Podle času'], ...Object.entries(BGS).map(([k, v]) => [k, v.label]), ['painted', 'Malované']].map(([k, lbl]) => `<button type="button" role="radio" aria-checked="${s.bg === k}" data-act="bg" data-bg="${k}">${lbl}</button>`).join('')}
    </div>
    <h3>Záloha</h3>
    <p class="muted small">Data jsou jen v tomhle prohlížeči. Smazáním dat prohlížeče zmizí všechno. ${isIOS() ? 'Na iPhonu používej Hayes přidanou na plochu, jinak Safari data po 7 dnech nepoužívání smaže.' : 'Na iPhonu je nutné přidat Hayes na plochu, jinak Safari data po 7 dnech nepoužívání smaže.'} Zálohu si občas ulož.</p>
    <div class="btn-row">
      <button type="button" class="btn ghost" data-act="export">Uložit zálohu</button>
      <button type="button" class="btn ghost" data-act="import">Obnovit zálohu</button>
    </div>
    <input type="file" id="s-file" accept="application/json,.json" hidden>
    <button type="button" class="btn danger wide" style="margin-top:10px" data-act="wipe">Smazat vše</button>
  </section>
  <p class="foot">Hayes · funguje offline · data nikam neodcházejí</p>`;
}
function quietFields(p) {
  const q = S.settings.quiet;
  return `
    <label class="check"><input type="checkbox" id="${p}-q-on" ${q.on ? 'checked' : ''}><span>Škola / klidné hodiny <small>Hayes tě v tu dobu nehoní.</small></span></label>
    <div class="qwrap"${q.on ? '' : ' hidden'}>
      <div class="quiet-body"><input type="time" id="${p}-q-from" value="${esc(q.from)}" aria-label="Od"><span class="faint">až</span><input type="time" id="${p}-q-to" value="${esc(q.to)}" aria-label="Do"></div>
      <div class="days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" data-act="qday" data-d="${d}" aria-pressed="${q.days.includes(d)}">${WD_SHORT[d]}</button>`).join('')}</div>
    </div>`;
}
function bindQuiet(p, root) {
  const q = S.settings.quiet;
  const on = $(`#${p}-q-on`, root);
  if (!on) return;
  on.onchange = () => { q.on = on.checked; $('.qwrap', root).hidden = !q.on; save(); };
  $(`#${p}-q-from`, root).onchange = (e) => { if (e.target.value) { q.from = e.target.value; save(); } };
  $(`#${p}-q-to`, root).onchange = (e) => { if (e.target.value) { q.to = e.target.value; save(); } };
}

function mountSettings() {
  const root = $('#p-habits .scroll');
  $('#s-name', root).onchange = (e) => { S.name = e.target.value.trim().slice(0, 40); ui.greet = null; save(); };
  for (const inp of root.querySelectorAll('[data-rename]')) inp.onchange = () => {
    const h = S.habits.find((x) => x.id === inp.dataset.rename);
    const v = inp.value.trim();
    if (h && v) { h.name = v.slice(0, 40); save(); toast('Přejmenováno.'); } else if (h) inp.value = h.name;
  };
  const add = $('#s-add', root);
  if (add) add.onsubmit = (e) => {
    e.preventDefault();
    const v = add.h.value.trim();
    if (!v) return;
    S.habits.push({ id: L.uid('h'), name: v.slice(0, 40) });
    save(); render(); toast('Návyk přidán.');
    $('#s-add input') && $('#s-add input').focus();
  };
  const th = $('#s-th', root);
  th.oninput = () => {
    S.settings.threshold = Number(th.value) / 100;
    $('#s-th-v').textContent = th.value + ' %';
    $('#s-th-n').textContent = `(${L.needed(S)} z ${S.habits.length})`;
  };
  th.onchange = () => save();
  const tgt = (id, k) => { $(id, root).onchange = (e) => { const n = L.parseNum(e.target.value); if (n != null && n >= 0 && n < 20000) { S.targets[k] = n; save(); toast('Cíl uložen.'); } else { e.target.value = String(S.targets[k]); toast('Zadej číslo.'); } }; };
  tgt('#s-kcal', 'kcal'); tgt('#s-prot', 'protein');
  $('#s-rem', root).onchange = (e) => { S.settings.reminders = e.target.checked; save(); };
  bindQuiet('s', root);
  $('#s-file', root).onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); };
}

function alarmHelp() {
  openSheet(`<h2 class="sheet-title">Jak si nastavit budík</h2>
    <p class="muted">Webová aplikace neumí posílat upozornění sama. Stačí opakovaný budík, který ti Hayes připomene, třeba ve 12:00, 17:00 a 21:00.</p>
    <h3>Android</h3>
    <ol class="steps"><li>Otevři aplikaci <b>Hodiny</b>.</li><li>Záložka <b>Budík</b> → <b>+</b>, nastav čas.</li><li>Zvol dny opakování a do <b>Popisu</b> napiš „Hayes“.</li><li>Když zazvoní, otevři Hayes z plochy a odškrtej.</li></ol>
    <h3>iPhone</h3>
    <ol class="steps"><li>Otevři <b>Hodiny</b> → <b>Budíky</b> → <b>+</b>.</li><li>Nastav čas, <b>Opakovat</b> zvol dny.</li><li>Do <b>Popisku</b> napiš „Hayes“ a ulož.</li><li>Kdo chce víc: aplikace <b>Zkratky</b> → <b>Automatizace</b> → <b>Denní doba</b> → akce <b>Otevřít aplikaci</b>.</li></ol>
    <div class="btn-row"><button type="button" class="btn primary" data-act="close-sheet">Rozumím</button></div>`);
}

// ---------- kalkulačka kcal a bílkovin ----------
function calcSheet() {
  const st = { ...L.defaultProfile(), ...(S.profile || {}) };
  const seg = (name, opts) => `<div class="seg calc-seg" role="radiogroup" data-name="${name}">${opts.map((o) => `<button type="button" role="radio" aria-checked="${o.id === st[name]}" data-v="${o.id}">${esc(o.label)}</button>`).join('')}</div>`;
  const val = (k) => (st[k] == null ? '' : String(st[k]).replace('.', ','));
  const actHint = () => { const a = L.ACTIVITY.find((x) => x.id === st.activity); return a ? a.hint : ''; };
  openSheet(`
    <h2 class="sheet-title">Kolik jíst</h2>
    <p class="muted small">Odhad podle vzorce Mifflin-St Jeor. Orientační číslo, ne lékařská rada.</p>
    <div class="calc-group"><span class="label">Pohlaví</span>${seg('sex', [{ id: 'm', label: 'Muž' }, { id: 'f', label: 'Žena' }])}</div>
    <div class="grid3">
      <label class="field"><span>Věk</span><input id="c-age" inputmode="numeric" maxlength="3" value="${val('age')}" placeholder="17" autocomplete="off"></label>
      <label class="field"><span>Výška cm</span><input id="c-h" inputmode="decimal" maxlength="5" value="${val('height')}" placeholder="180" autocomplete="off"></label>
      <label class="field"><span>Váha kg</span><input id="c-w" inputmode="decimal" maxlength="5" value="${val('weight')}" placeholder="75" autocomplete="off"></label>
    </div>
    <p class="form-err" id="c-err" role="alert"></p>
    <div class="calc-group"><span class="label">Pohyb</span>${seg('activity', L.ACTIVITY)}<small class="muted calc-hint" id="c-hint">${esc(actHint())}</small></div>
    <div class="calc-group"><span class="label">Cíl</span>${seg('goal', L.GOALS)}</div>
    <div class="calc-out" id="c-out" aria-live="polite"></div>
    <div class="btn-row">
      <button type="button" class="btn ghost" data-act="close-sheet">Zrušit</button>
      <button type="button" class="btn primary" id="c-ok" disabled>Použít jako cíl</button>
    </div>`, (p) => {
    let cur = null;
    const okB = $('#c-ok', p);
    const upd = () => {
      st.age = $('#c-age', p).value; st.height = $('#c-h', p).value; st.weight = $('#c-w', p).value;
      const v = L.validateProfile(st);
      const MINLEN = { age: 2, height: 3, weight: 2 };
      const typed = (k) => String(st[k] ?? '').trim().length >= MINLEN[k];
      $('#c-err', p).textContent = Object.entries(v.errors).filter(([k]) => typed(k)).map(([, m]) => m).join(' ');
      $('#c-hint', p).textContent = actHint();
      if (!v.ok) { cur = null; okB.disabled = true; $('#c-out', p).innerHTML = '<p class="muted small calc-empty">Vyplň věk, výšku a váhu. Výsledek se ukáže tady.</p>'; return; }
      const r = L.calcTargets(v.profile);
      cur = { profile: v.profile, r };
      okB.disabled = false;
      $('#c-out', p).innerHTML = `<div class="calc-res">
          <div><b>${L.cz(r.kcal)}</b> <span>kcal denně</span></div>
          <div><b>${L.cz(r.protein)}</b> <span>g bílkovin</span></div>
        </div>
        <p class="muted small">Bazál ${L.cz(r.bmr)} kcal · s pohybem ${L.cz(r.tdee)} kcal · ${L.cz(r.perKg, 1)} g bílkovin na kilo.</p>
        ${r.note ? `<p class="calc-note">${esc(r.note)}</p>` : ''}`;
    };
    p.addEventListener('click', (e) => {
      const b = e.target.closest('.calc-seg button');
      if (!b) return;
      const g = b.parentElement;
      st[g.dataset.name] = b.dataset.v;
      for (const x of g.children) x.setAttribute('aria-checked', String(x === b));
      upd();
    });
    for (const id of ['#c-age', '#c-h', '#c-w']) $(id, p).addEventListener('input', upd);
    okB.onclick = () => {
      if (!cur) return;
      S.profile = cur.profile;
      S.targets.kcal = cur.r.kcal;
      S.targets.protein = cur.r.protein;
      ui.greet = null;
      save();
      closeSheet();
      if (ui.tab === 'home' && ui.chat.length) pushBot(`Nový cíl: ${L.cz(cur.r.kcal)} kcal a ${L.cz(cur.r.protein)} g bílkovin denně. Drž se ho.`);
      render();
      toast(`Cíl uložen: ${L.cz(cur.r.kcal)} kcal, ${L.cz(cur.r.protein)} g bílkovin.`);
    };
    upd();
    if (!st.age) $('#c-age', p).focus({ preventScroll: true });
  });
}

function exportData() {
  const blob = new Blob([L.exportBackup(S, now())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hayes-zaloha-${today()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Záloha uložena do Stažených souborů.');
}
async function importFile(file) {
  if (file.size > 5 * 1024 * 1024) { toast('Soubor je moc velký na zálohu.'); return; }
  const r = L.parseBackup(await file.text());
  if (!r.ok) { toast(r.error, { ms: 4000 }); return; }
  const s = r.summary;
  const when = s.exportedAt ? new Date(s.exportedAt) : null;
  const ok = await confirmSheet({
    title: 'Obnovit ze zálohy?',
    text: `Záloha${s.name ? ' uživatele <b>' + esc(s.name) + '</b>' : ''}${when && !isNaN(when) ? ' ze dne ' + when.getDate() + '. ' + (when.getMonth() + 1) + '. ' + when.getFullYear() : ''}: ${s.habits} návyků, ${s.days} dní, ${s.meals} jídel.<br><b>Současná data v telefonu se nahradí.</b>`,
    ok: 'Obnovit',
  });
  if (!ok) return;
  S = P.ensurePlanLog(r.state);
  S.onboarded = true;
  ui.greet = null;
  save();
  render();
  toast('Obnoveno.');
}
async function wipe() {
  const a = await confirmSheet({ title: 'Smazat všechno?', text: 'Zmizí návyky, série, jídla i nastavení. Pokud nemáš zálohu, nejde to vrátit.', ok: 'Pokračovat', danger: true });
  if (!a) return;
  const b = await confirmSheet({ title: 'Opravdu?', text: 'Poslední krok. Potom začneš úplně od nuly.', ok: 'Smazat vše', danger: true, typeWord: 'SMAZAT' });
  if (!b) return;
  try { localStorage.removeItem(L.STORAGE_KEY); } catch {}
  S = P.ensurePlanLog(L.defaultState());
  ui.greet = null; ui.tab = 'home'; ui.obStep = 0;
  render();
  toast('Smazáno.');
}

// ---------- ONBOARDING ----------
function renderOnboarding() {
  const st = ui.obStep;
  const dots = [0, 1, 2, 3].map((i) => `<i class="${i === st ? 'on' : ''}"></i>`).join('');
  let body = '';
  if (st === 0) body = `
    <div class="lab">Hayes</div>
    <h1>Návyky, jídlo a jedna unavená trenérka.</h1>
    <p class="quote">„Nebudu tě trestat. Budu tě přemlouvat. Jak ti mám říkat?“</p>
    <input id="ob-name" value="${esc(S.name)}" maxlength="40" autocomplete="given-name" placeholder="Tvoje jméno, třeba Kuba" enterkeyhint="next" aria-label="Tvoje jméno">`;
  else if (st === 1) body = `
    <div class="lab">Krok 2 ze 4</div>
    <h1>Co budeš sledovat?</h1>
    <p>Klepnutím přejmenuješ, × odebere. Klidně začni s menším počtem.</p>
    <ul class="habit-edit">${S.habits.map((h) => `<li><input data-rename="${esc(h.id)}" value="${esc(h.name)}" maxlength="40" aria-label="Název návyku"><button type="button" class="del" data-act="ob-del" data-id="${esc(h.id)}" aria-label="Odebrat ${esc(h.name)}">${XS}</button></li>`).join('')}</ul>
    ${S.habits.length < L.MAX_HABITS ? `<form class="inline" id="ob-add"><input name="h" placeholder="Vlastní návyk" maxlength="40" autocomplete="off"><button class="btn small primary" type="submit">Přidat</button></form>` : ''}`;
  else if (st === 2) body = `
    <div class="lab">Krok 3 ze 4</div>
    <h1>Kolik sníst za den?</h1>
    <p>Výchozí je 3 000 kcal a 150 g bílkovin. Kdykoliv změníš v Návycích dole.</p>
    <div class="grid2">
      <label class="field"><span>kcal</span><input id="ob-kcal" inputmode="decimal" value="${String(S.targets.kcal)}"></label>
      <label class="field"><span>Bílkoviny (g)</span><input id="ob-prot" inputmode="decimal" value="${String(S.targets.protein).replace('.', ',')}"></label>
    </div>`;
  else body = `
    <div class="lab">Krok 4 ze 4</div>
    <h1>Škola nebo práce?</h1>
    <p>Nepovinné. V těchto hodinách tě Hayes nebude upozorňovat.</p>
    ${quietFields('ob')}`;
  return `<div class="lg">
      <div class="dots">${dots}</div>
      ${body}
      <p class="err" id="ob-err" role="alert"></p>
      <div class="btn-row">
        ${st > 0 ? '<button type="button" class="btn ghost" data-act="ob-back">Zpět</button>' : ''}
        <button type="button" class="btn primary" data-act="ob-next">${st === 3 ? 'Začít' : 'Další'}</button>
      </div>
    </div>`;
}
function mountOnboarding() {
  const root = $('#login');
  for (const inp of root.querySelectorAll('[data-rename]')) inp.onchange = () => {
    const h = S.habits.find((x) => x.id === inp.dataset.rename);
    if (h && inp.value.trim()) h.name = inp.value.trim().slice(0, 40); else if (h) inp.value = h.name;
  };
  const add = $('#ob-add', root);
  if (add) add.onsubmit = (e) => { e.preventDefault(); const v = add.h.value.trim(); if (!v) return; S.habits.push({ id: L.uid('h'), name: v.slice(0, 40) }); render(); $('#ob-add input') && $('#ob-add input').focus(); };
  const name = $('#ob-name', root);
  if (name) name.addEventListener('keydown', (e) => { if (e.key === 'Enter') obNext(); });
  bindQuiet('ob', root);
}
function obNext() {
  const err = $('#ob-err');
  if (ui.obStep === 0) S.name = ($('#ob-name').value || '').trim().slice(0, 40);
  if (ui.obStep === 1) {
    for (const inp of document.querySelectorAll('[data-rename]')) { const h = S.habits.find((x) => x.id === inp.dataset.rename); if (h && inp.value.trim()) h.name = inp.value.trim().slice(0, 40); }
    if (!S.habits.length) { err.textContent = 'Aspoň jeden návyk, jinak nemám co hlídat.'; return; }
  }
  if (ui.obStep === 2) {
    const k = L.parseNum($('#ob-kcal').value), p = L.parseNum($('#ob-prot').value);
    if (k == null || k <= 0 || k > 20000 || p == null || p < 0 || p > 1000) { err.textContent = 'Zadej čísla, třeba 2500 a 120.'; return; }
    S.targets.kcal = k; S.targets.protein = p;
  }
  if (ui.obStep === 3) {
    S.onboarded = true;
    S.startedOn = today();
    ui.tab = 'home'; ui.greet = null;
    save();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    render();
    return;
  }
  ui.obStep++;
  render();
  const f = document.querySelector('#login input');
  if (f && ui.obStep !== 1) f.focus();
}

// ---------- události ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  switch (a) {
    case 'tab-go': ui.tab = b.dataset.tab; go(ui.tab); break;
    case 'chat-open': openChat(); break;
    case 'chat-close': closeChat(); break;
    case 'fd-day': ui.foodDay = b.dataset.k === today() ? null : b.dataset.k; renderFood(); break;
    case 'pl-m': ui.planMonth = b.dataset.m; renderPlan(); break;
    case 'pl-day': ui.planDay = b.dataset.k; renderPlan(); break;
    case 'pl-task-toggle': P.toggleTask(S, b.dataset.id); save(); renderPlan(); break;
    case 'pl-task-del': {
      const i = S.plan.tasks.findIndex((x) => x.id === b.dataset.id);
      const x = P.deleteTask(S, b.dataset.id);
      if (!x) break;
      save(); renderPlan();
      toast(`Smazáno: ${x.text}`, { action: 'Vrátit', onAction: () => { S.plan.tasks.splice(i, 0, x); save(); renderPlan(); } });
      break;
    }
    case 'pl-add-event': eventSheet(); break;
    case 'pl-ev-del': {
      const x = P.deleteEvent(S, b.dataset.id);
      if (!x) break;
      save(); renderPlan();
      toast(`Smazáno: ${x.title}`, { action: 'Vrátit', onAction: () => { S.plan.events.push(x); save(); renderPlan(); } });
      break;
    }
    case 'tm-del': {
      const k = today(), x = P.deleteTime(S, k, b.dataset.id);
      if (!x) break;
      save(); renderTime();
      toast(`Smazáno: ${x.label}`, { action: 'Vrátit', onAction: () => { (S.timelog[k] = S.timelog[k] || []).push(x); save(); renderTime(); } });
      break;
    }
    case 'toggle': toggle(b.dataset.id, b); break;
    case 'heavy': heavy(); break;
    case 'hide-rem': ui.reminderHidden = true; render(); break;
    case 'hide-install': S.settings.installDismissed = true; save(); render(); break;
    case 'install': if (ui.installEvt) { ui.installEvt.prompt(); ui.installEvt.userChoice.finally(() => { ui.installEvt = null; render(); }); } break;
    case 'add-meal': mealSheet(null); break;
    case 'edit-meal': { const m = L.getDay(S, ui.foodDay || today()).meals.find((x) => x.id === b.dataset.id); if (m) mealSheet(m); break; }
    case 'fav-add': {
      const f = S.favorites.find((x) => x.id === b.dataset.id);
      if (!f) break;
      const r = L.normalizeMeal({ ...f, id: undefined, t: undefined });
      if (!r.ok) break;
      const t = today();
      L.addMeal(S, t, r.meal);
      if (!S.startedOn) S.startedOn = t;
      save(); render();
      toast(`Přidáno: ${f.name}`, { action: 'Zpět', onAction: () => { L.deleteMeal(S, t, r.meal.id); save(); render(); } });
      break;
    }
    case 'edit-favs': favsSheet(); break;
    case 'fav-del': S.favorites = S.favorites.filter((x) => x.id !== b.dataset.id); save(); favsSheet(); render(); break;
    case 'close-sheet': closeSheet(); break;
    case 'alarm-help': alarmHelp(); break;
    case 'calc': calcSheet(); break;
    case 'chat-chip': chatChip(ui.chips && ui.chips[Number(b.dataset.i)]); break;
    case 'bg': S.settings.bg = b.dataset.bg; save(); render(); afterRender(); break;
    case 'qday': {
      const q = S.settings.quiet, d = Number(b.dataset.d);
      q.days = q.days.includes(d) ? q.days.filter((x) => x !== d) : [...q.days, d];
      b.setAttribute('aria-pressed', String(q.days.includes(d)));
      save();
      break;
    }
    case 'export': exportData(); break;
    case 'import': $('#s-file').click(); break;
    case 'wipe': wipe(); break;
    case 'habit-del': {
      const h = S.habits.find((x) => x.id === b.dataset.id);
      if (!h) break;
      if (S.habits.length <= 1) { toast('Aspoň jeden návyk musí zůstat.'); break; }
      const i = S.habits.indexOf(h);
      S.habits.splice(i, 1);
      save(); render(); afterRender();
      toast(`Odebráno: ${h.name}`, { action: 'Vrátit', onAction: () => { S.habits.splice(i, 0, h); save(); render(); afterRender(); } });
      break;
    }
    case 'ob-del': S.habits = S.habits.filter((x) => x.id !== b.dataset.id); render(); break;
    case 'ob-next': obNext(); break;
    case 'ob-back': ui.obStep = Math.max(0, ui.obStep - 1); render(); break;
  }
});
function afterRender() { /* napojení formulářů dělá render() sám */ }
function renderAll() { render(); }
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#sheet').hidden) closeSheet(); else if (document.body.classList.contains('chat')) closeChat();
});

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ui.installEvt = e; if (ui.tab === 'home' && S.onboarded) renderAll(); });
window.addEventListener('appinstalled', () => { ui.installEvt = null; S.settings.installDismissed = true; save(); renderAll(); });
let lastKey = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const k = today();
  if (k !== lastKey) { lastKey = k; ui.greet = null; ui.reminderHidden = false; }
  if (!$('#sheet').hidden) return;
  if (!document.activeElement || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) renderAll();
});
setInterval(() => { if (S.onboarded) setPhase(); if (document.visibilityState === 'visible' && $('#sheet').hidden && ui.tab === 'home' && !(document.activeElement && /INPUT/.test(document.activeElement.tagName))) { const k = today(); if (k !== lastKey) { lastKey = k; ui.greet = null; } renderAll(); } }, 5 * 60000);

// ---------- ukázková data (jen ?demo=…, nic se neukládá) ----------
function demoState() {
  const s = L.defaultState();
  const t = L.dayKey(now());
  let seed = 7;
  const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  s.name = 'Kuba'; s.onboarded = true; s.startedOn = L.addDays(t, -80);
  s.settings.installDismissed = DEMO !== 'install';
  const mealsFor = (k) => {
    const base = [['Ovesná kaše s mlékem', 350, 16], ['Kuře s rýží', 510, 52], ['Tvaroh polotučný', 290, 31], ['Rohlík', 125, 4], ['Svíčková na smetaně s knedlíkem', 900, 38], ['Banán', 105, 1.3], ['Protein shake s mlékem', 260, 34], ['Špagety boloňské', 650, 30]];
    const n = 3 + Math.floor(r() * 4);
    return [...Array(n)].map((_, i) => { const b = base[Math.floor(r() * base.length)]; return { id: k + i, name: b[0], kcal: b[1], protein: b[2], t: 0 }; });
  };
  for (let i = 80; i >= 1; i--) {
    const k = L.addDays(t, -i);
    if ([61, 60, 44, 23].includes(i)) continue; // vynechané dny
    const d = { done: [], heavy: false, meals: i < 60 ? mealsFor(k) : [] };
    if ([52, 31, 9].includes(i)) d.heavy = true;
    else {
      const want = i <= 12 ? 6 + Math.floor(r() * 5) : 3 + Math.floor(r() * 8);
      d.done = s.habits.map((h) => h.id).sort(() => r() - 0.5).slice(0, want);
    }
    s.days[k] = d;
  }
  const todayDone = Number(params.get('done') ?? 6);
  s.days[t] = {
    done: ['h1', 'h2', 'h4', 'h6', 'h7', 'h10', 'h3', 'h5', 'h8', 'h9'].slice(0, todayDone), heavy: false,
    meals: [
      { id: 'a', name: 'Ovesná kaše s mlékem', kcal: 350, protein: 16, carbs: 50, fat: 9, t: 0 },
      { id: 'b', name: 'Kuře s rýží', kcal: 510, protein: 52, carbs: 56, fat: 6, t: 0 },
      { id: 'c', name: 'Tvaroh polotučný', kcal: 290, protein: 31, carbs: 9.5, fat: 13, t: 0 },
      { id: 'd', name: 'Banán', kcal: 105, protein: 1.3, carbs: 27, fat: 0.4, t: 0 },
    ],
  };
  s.favorites = [
    { id: 'f1', name: 'Tvaroh polotučný', kcal: 290, protein: 31 },
    { id: 'f2', name: 'Protein shake s mlékem', kcal: 260, protein: 34 },
    { id: 'f3', name: 'Kuře s rýží', kcal: 510, protein: 52 },
  ];
  P.ensurePlanLog(s);
  const t1 = P.addTask(s, 'Úkol z matiky', t); P.addTask(s, 'Zavolat babičce', t); P.addTask(s, 'Koupit tvaroh', null);
  if (t1) t1.done = true;
  P.addEvent(s, { day: t, from: '08:00', to: '13:30', title: 'Škola' });
  P.addEvent(s, { day: t, from: '16:00', to: '17:30', title: 'Posilovna' });
  P.addEvent(s, { day: t, from: '19:00', to: '20:00', title: 'Učení na test' });
  P.addEvent(s, { day: L.addDays(t, 2), from: '17:00', to: '18:00', title: 'Trénink' });
  const base0 = now().setHours(7, 0, 0, 0);
  P.addTime(s, t, 'učení', 45, base0 + 9 * 36e5); P.addTime(s, t, 'čtení', 30, base0 + 11 * 36e5); P.addTime(s, t, 'cvičení', 60, base0 + 10 * 36e5);
  for (let i = 1; i <= 6; i++) {
    const k = L.addDays(t, -i);
    P.addTime(s, k, 'učení', 30 + Math.floor(r() * 90), 0);
    P.addTime(s, k, 'čtení', 15 + Math.floor(r() * 40), 0);
    if (r() > 0.4) P.addTime(s, k, 'cvičení', 30 + Math.floor(r() * 60), 0);
  }
  return s;
}

// ---------- start ----------
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !DEMO) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    window.__odkaSW = 'registered';
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Je tu nová verze. Zavři a znovu otevři aplikaci.', { ms: 6000 }); });
    });
  }).catch((e) => { window.__odkaSW = 'failed'; console.warn('SW', e); });
}
document.addEventListener('click', (e) => { const b = e.target.closest('#tabbar [data-tab]'); if (b) { ui.tab = b.dataset.tab; go(ui.tab); } });
renderAll();
