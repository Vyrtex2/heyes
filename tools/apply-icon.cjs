// Applies icon draft 1 as the real Hayes icon. Old icons are copied to img/icon-old/ first.
// Run with Electron:  <electron.exe> tools/apply-icon.cjs
const fs = require('fs');
const path = require('path');
const os = require('os');
const ROOT = path.join(__dirname, '..');
const IMG = path.join(ROOT, 'img');
const DRAFTS = path.join(IMG, 'icon-drafts');
const OLD = path.join(IMG, 'icon-old');

const TARGETS = [
  ['draft-1', 512, 'icon-512.png'],
  ['draft-1', 192, 'icon-192.png'],
  ['draft-1-maskable', 512, 'icon-maskable-512.png'],
  // iOS masks the corners itself, so the full-bleed maskable art suits the touch icon best
  ['draft-1-maskable', 180, 'apple-touch-icon.png'],
];

fs.mkdirSync(OLD, { recursive: true });
for (const [, , out] of TARGETS) {
  const p = path.join(IMG, out);
  if (fs.existsSync(p) && !fs.existsSync(path.join(OLD, out))) fs.copyFileSync(p, path.join(OLD, out));
}

const { app, BrowserWindow } = require('electron');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'hayes-apply-icon-')));
app.commandLine.appendSwitch('force-device-scale-factor', '1');
setTimeout(() => { console.error('TIMEOUT'); app.exit(3); }, 60000);

app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ show: false, width: 200, height: 200, webPreferences: { sandbox: true, contextIsolation: true } });
    await win.loadURL('data:text/html,<meta charset=utf-8><body></body>');
    const jobs = TARGETS.map(([src, size, out]) => ({
      src: 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DRAFTS, src + '.svg')).toString('base64'), size, out,
    }));
    const res = await win.webContents.executeJavaScript(`(async () => {
      const jobs = ${JSON.stringify(jobs)}; const res = {};
      for (const j of jobs) {
        const i = new Image(); i.src = j.src; await i.decode();
        const c = document.createElement('canvas'); c.width = c.height = j.size;
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        x.drawImage(i, 0, 0, j.size, j.size);
        res[j.out] = c.toDataURL('image/png');
      }
      return res;
    })()`);
    for (const [out, u] of Object.entries(res)) {
      fs.writeFileSync(path.join(IMG, out), Buffer.from(u.split(',')[1], 'base64'));
      console.log('png', out);
    }
    app.exit(0);
  } catch (e) {
    console.error('FAIL', (e && e.stack) || e);
    app.exit(2);
  }
});
