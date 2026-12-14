// Pomocný skript (jen pro vývoj): připraví obrázky, ikony a screenshoty pomocí Electronu.
// Spuštění:  <cesta k electron.exe> tools/render.cjs [images] [icons] [shots] [sw]
// Bez argumentů udělá všechno. Aplikace sama Electron nepotřebuje.
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const IMG = path.join(ROOT, 'img');
const SHOTS = path.join(ROOT, 'screenshots');
const LIB = process.env.ODKA_SRC || 'C:\\Users\\filip\\Desktop\\Jarvis\\pictures\\library\\2026-12';
const PORT = 8765;
const want = new Set(process.argv.slice(2).filter((a) => /^(images|icons|shots|sw)$/.test(a)));
const doAll = want.size === 0;
const errors = [];

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'odka-render-')));
app.commandLine.appendSwitch('force-device-scale-factor', '1');
setTimeout(() => { console.error('TIMEOUT'); app.exit(3); }, 180000);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeWin(w = 390, h = 844) {
  const win = new BrowserWindow({
    show: false, paintWhenInitiallyHidden: true, width: w, height: h, useContentSize: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  win.webContents.on('console-message', (...a) => {
    const e = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2], sourceId: a[4], lineNumber: a[3] };
    const lvl = typeof e.level === 'string' ? e.level : ['verbose', 'info', 'warning', 'error'][e.level];
    if (lvl === 'error' || lvl === 'warning') {
      const line = `[${lvl}] ${e.message} (${e.sourceId || ''}:${e.lineNumber || ''})`;
      console.log('  console', line);
      if (lvl === 'error') errors.push(line);
    }
  });
  win.webContents.on('did-fail-load', (_e, code, desc, url, main) => console.log('  did-fail-load', code, desc, url, main ? 'main' : 'sub'));
  win.webContents.on('render-process-gone', (_e, d) => console.log('  render gone', JSON.stringify(d)));
  return win;
}

// ---------- obrázky pozadí ----------
const BG = [
  ['d-20261213-9ff10e-1000038012.jpg', 'bg-day.jpg', 0],
  ['d-20261213-e16fb1-1000038004.jpg', 'bg-morning.jpg', 0],
  ['d-20261213-a83af6-1000038008.jpg', 'bg-afternoon.jpg', 0],
  ['d-20261213-8ea2ad-1000038011.jpg', 'bg-night.jpg', -90],
  ['d-20261213-4f2573-1000038007.jpg', 'bg-coast.jpg', -90],
];
async function images() {
  const win = makeWin(200, 200);
  await win.loadURL('data:text/html,<meta charset=utf-8><body></body>');
  for (const [src, out, rot] of BG) {
    const file = path.join(LIB, src);
    const data = 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64');
    const res = await win.webContents.executeJavaScript(`(async () => {
      const img = new Image(); img.src = ${JSON.stringify(data)}; await img.decode();
      const rot = ${rot}; const sw = img.naturalWidth, sh = img.naturalHeight;
      const rw = rot ? sh : sw, rh = rot ? sw : sh;
      const scale = Math.min(1, 1290 / rw); // nikdy nezvětšujeme: zdroj je strop ostrosti
      const W = Math.round(rw * scale), H = Math.round(rh * scale);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.translate(W / 2, H / 2); x.rotate(rot * Math.PI / 180);
      const dw = sw * scale, dh = sh * scale; x.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      let q = 0.93, url;
      for (;;) { url = c.toDataURL('image/jpeg', q); if (url.length * 0.75 < 400000 || q < 0.6) break; q -= 0.03; }
      return { url, W, H, q, sw, sh };
    })()`);
    const buf = Buffer.from(res.url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(IMG, out), buf);
    console.log(`img ${out}: ${res.sw}x${res.sh} -> ${res.W}x${res.H}, q=${res.q.toFixed(2)}, ${Math.round(buf.length / 1024)} KB`);
  }
  win.destroy();
}

// ---------- ikony ----------
async function icons() {
  const win = makeWin(200, 200);
  await win.loadURL(`http://localhost:${PORT}/?demo=onboarding`);
  // icon.svg má pozadí přes celou plochu a kresbu uvnitř bezpečné zóny, takže poslouží i jako maskovatelná
  const out = { 'icon-192.png': 192, 'icon-512.png': 512, 'icon-maskable-512.png': 512, 'apple-touch-icon.png': 180 };
  for (const [name, size] of Object.entries(out)) {
    const url = await win.webContents.executeJavaScript(`(async () => {
      const img = new Image(); img.src = 'img/icon.svg?' + Date.now(); await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = ${size};
      c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size});
      return c.toDataURL('image/png');
    })()`);
    fs.writeFileSync(path.join(IMG, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('icon', name);
  }
  win.destroy();
}

// ---------- screenshoty ----------
const SHOT_LIST = [
  ['onboarding.png', '?demo=onboarding&now=2026-12-14T10:30'],
  ['home-day.png', '?demo=day&now=2026-12-14T10:30'],
  ['home-night.png', '?demo=night&now=2026-12-14T22:30'],
  ['home-evening.png', '?demo=day&now=2026-12-14T19:10'],
  ['food.png', '?demo=day&now=2026-12-14T13:10&tab=food'],
  ['habits.png', '?demo=night&now=2026-12-14T20:10&tab=habits'],
  ['plan.png', '?demo=day&now=2026-12-14T08:40&tab=plan'],
  ['time.png', '?demo=day&now=2026-12-14T16:40&tab=time'],
  // další stavy: po načtení se spustí krátký skript (klik / posun), pak snímek
  ['onboarding-2-habits.png', '?demo=onboarding&now=2026-12-14T10:30', OB(1)],
  ['onboarding-3-targets.png', '?demo=onboarding&now=2026-12-14T10:30', OB(2)],
  ['onboarding-4-quiet.png', '?demo=onboarding&now=2026-12-14T10:30', OB(3)],
  ['food-add-sheet.png', '?demo=day&now=2026-12-14T13:10&tab=food', `document.querySelector('[data-act="add-meal"]').click()`],
  ['habits-settings.png', '?demo=night&now=2026-12-14T20:10&tab=habits', `(() => { const s = document.querySelector('#p-habits .scroll'); s.scrollTop = s.scrollHeight; })()`],
  ['food-bottom.png', '?demo=day&now=2026-12-14T13:10&tab=food', SCROLL('#p-food')],
  ['habits-heat.png', '?demo=night&now=2026-12-14T20:10&tab=habits', `(() => { const s = document.querySelector('#p-habits .scroll'); const h = document.querySelector('#p-habits .hbheat').closest('.card'); s.scrollTop += h.getBoundingClientRect().top - 90; })()`],
  ['plan-bottom.png', '?demo=day&now=2026-12-14T08:40&tab=plan', SCROLL('#p-plan')],
  // psaní s Hayes: zprávy přes skutečný formulář v otevřeném chatu
  ['home-chat.png', '?demo=day&now=2026-12-14T15:20&done=4', `document.querySelector('[data-act="chat-open"]').click(); ` + CHAT(['ahoj', 'snědl jsem 2 vejce', 'učil jsem se 40 min', 'co mi zbývá'])],
  ['calc-sheet.png', '?demo=day&now=2026-12-14T13:10&tab=food', `(() => { document.querySelector('[data-act="calc"]').click();
    const set = (id, v) => { const i = document.querySelector(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
    set('#c-age', '17'); set('#c-h', '180'); set('#c-w', '72'); })()`],
];
function SCROLL(page) {
  return `(() => { const s = document.querySelector('${page} .scroll'); s.scrollTop = s.scrollHeight; })()`;
}
function CHAT(lines) {
  return `(() => { for (const t of ${JSON.stringify(lines)}) { const f = document.querySelector('#askbar');
    f.querySelector('#ask').value = t; f.requestSubmit(); } })()`;
}
function OB(n) {
  return `(() => { const i = document.querySelector('#ob-name'); if (i) i.value = 'Kuba';
    for (let k = 0; k < ${n}; k++) document.querySelector('[data-act="ob-next"]').click();
    window.scrollTo(0, 0); })()`;
}
async function load(win, url) {
  for (let i = 0; ; i++) {
    try { await win.loadURL(url); return; } catch (e) {
      console.log('  load retry', i + 1, e.message);
      if (i >= 3) throw e;
      await sleep(400);
    }
  }
}
async function capture(win, file) {
  await win.webContents.executeJavaScript(`(() => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}'; document.head.appendChild(s); return true; })()`);
  await win.webContents.executeJavaScript(`Promise.all([...document.images].map(i => i.complete ? 0 : i.decode().catch(() => 0)))`);
  // pozadí: počkat, až se jedna vrstva #bg rozsvítí (crossfade po onload)
  await win.webContents.executeJavaScript(`new Promise(r => { let n = 0; const t = setInterval(() => { if (document.querySelector('#bg .bgl.on') || document.body.classList.contains('locked') || ++n > 40) { clearInterval(t); r(); } }, 50); })`);
  await sleep(500);
  await win.webContents.executeJavaScript('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await win.webContents.capturePage();
  const img = await win.webContents.capturePage();
  fs.writeFileSync(file, img.toPNG());
  const s = img.getSize();
  console.log('shot', path.basename(file), `${s.width}x${s.height}`);
}
async function shots() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const only = process.env.ODKA_SHOT;
  for (const [name, q, js] of SHOT_LIST) {
    if (only && !name.startsWith(only)) continue;
    const win = makeWin();
    await load(win, `http://localhost:${PORT}/${q.replace(/:/g, '%3A')}`);
    if (js) {
      await sleep(300);
      await win.webContents.executeJavaScript(`${js}; document.activeElement && document.activeElement.blur && document.activeElement.blur(); true`);
      await sleep(600);
    }
    await capture(win, path.join(SHOTS, name));
    win.destroy();
  }
  for (const extra of (process.env.ODKA_EXTRA || '').split(';').filter(Boolean)) {
    const [name, q] = extra.split('|');
    const win = makeWin();
    await load(win, `http://localhost:${PORT}/${q.replace(/:/g, '%3A')}`);
    await capture(win, path.join(SHOTS, name));
    win.destroy();
  }
}

// ---------- service worker a offline ----------
async function sw(server) {
  const win = makeWin();
  await win.loadURL(`http://localhost:${PORT}/`);
  const reg = await win.webContents.executeJavaScript(`(async () => {
    const t0 = Date.now(); while (!window.__odkaSW && Date.now() - t0 < 8000) await new Promise(r => setTimeout(r, 100));
    const r = await Promise.race([navigator.serviceWorker.ready.then(() => 'ready'), new Promise(r => setTimeout(() => r('not-ready'), 10000))]);
    const keys = await caches.keys(); let n = 0; for (const k of keys) n += (await (await caches.open(k)).keys()).length;
    return { flag: window.__odkaSW, ready: r, caches: keys, cached: n };
  })()`);
  console.log('sw', JSON.stringify(reg));
  const man = await win.webContents.executeJavaScript(`fetch('manifest.webmanifest').then(r => r.json()).then(m => ({ name: m.name, start: m.start_url, scope: m.scope, display: m.display, icons: m.icons.length }))`);
  console.log('manifest', JSON.stringify(man));
  const iconsOk = await win.webContents.executeJavaScript(`Promise.all(['img/icon-192.png','img/icon-512.png','img/icon-maskable-512.png','img/apple-touch-icon.png'].map(u => fetch(u).then(r => u + ':' + r.status)))`);
  console.log('icons', iconsOk.join(' '));
  // offline: vypneme server a načteme znovu
  server.closeAllConnections && server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await win.loadURL(`http://localhost:${PORT}/?tab=home`);
  await sleep(800);
  const off = await win.webContents.executeJavaScript(`({ controlled: !!navigator.serviceWorker.controller, body: document.body.className, text: document.body.innerText.slice(0, 80).replace(/\\s+/g, ' '), bg: !!document.querySelector('#bg .bgl.on') })`);
  console.log('offline', JSON.stringify(off));
  await capture(win, path.join(SHOTS, '_offline-check.png'));
  win.destroy();
}

app.on('window-all-closed', () => { /* nekončit – další okna přijdou */ });
app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  const server = require(path.join(ROOT, 'serve.js'));
  await new Promise((r) => server.listen(PORT, r));
  try {
    if (doAll || want.has('images')) await images();
    if (doAll || want.has('icons')) await icons();
    if (doAll || want.has('shots')) await shots();
    if (doAll || want.has('sw')) await sw(server);
    else { server.closeAllConnections && server.closeAllConnections(); server.close(); }
    console.log(errors.length ? `CONSOLE ERRORS: ${errors.length}` : 'console: no errors');
    app.exit(errors.length ? 1 : 0);
  } catch (e) {
    console.error('FAIL', e && e.stack || e);
    app.exit(2);
  }
});
