// Hayes icon drafts: writes draft-N.svg (+ -maskable.svg) and renders PNGs + overview.png.
// Run with Electron:  <electron.exe> img/icon-drafts/build-drafts.cjs
const fs = require('fs');
const path = require('path');
const os = require('os');
const DIR = __dirname;
const r2 = (n) => +n.toFixed(2);

// ---------- building blocks ----------
function cloud(x, y, s, top, shade) {
  const C = [[0, 0, 30], [32, -16, 38], [70, -4, 30], [-30, 8, 22], [98, 10, 20], [50, 10, 26]];
  const circ = (dx, dy) => C.map(([cx, cy, r]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r}"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${shade}">${circ(0, 0)}<rect x="-48" y="4" width="162" height="22" rx="11"/></g><g fill="${top}">${circ(-2, -6)}</g></g>`;
}

// Sprinting figure facing right, hip at (0,0), about 90 units tall. Opposite arm/leg swing:
// near leg forward + near arm back, far leg kicked back + far arm forward.
const J = {
  farArm: [[11, -31], [22, -21], [30, -30]],
  farLeg: [[-1, 0], [-9, 16], [-24, 10]],
  farFoot: [[-24, 10], [-27, 16]],
  nearLeg: [[2, 0], [18, 6], [14, 25]],
  nearFoot: [[14, 25], [22, 27]],
  nearArm: [[9, -31], [-2, -20], [-13, -25]],
};
const TORSO = 'M-6 1 C-5 -13 -3 -25 3 -35 C8 -37 14 -36 17 -32 C16 -21 12 -9 6 -1 C2 1 -3 2 -6 1Z';
const HEAD = { cx: 18, cy: -45, rx: 8, ry: 8.8 };
const HAIR = 'M26 -45 C27 -53 22 -58 15 -57 L1 -63 L7 -55 L-7 -56 L4 -50 L-6 -45 L6 -45 L-1 -38 L10 -41 L12 -37 C13 -43 17 -46 21 -45 Z';
const SCARF = 'M14 -37 C4 -40 -6 -33 -26 -40 C-20 -36 -18 -33 -24 -29 C-8 -27 3 -33 14 -33 Z';

const st = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const seg = (a, b) => `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
// a limb = upper segment (wider) + lower segment (narrower)
const limb = (p, c, w1, w2) => st(seg(p[0], p[1]), c, w1) + st(seg(p[1], p[2]), c, w2);
const head = (fill, extra = '') => `<ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="${fill}"${extra}/>`;

// filled, tapered limb: each segment is a trapezoid between joint widths, with round joints
function taper(pts, ws, c) {
  let o = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
    const a = ws[i] / 2, b = ws[i + 1] / 2;
    o += `<polygon points="${r2(ax + nx * a)},${r2(ay + ny * a)} ${r2(bx + nx * b)},${r2(by + ny * b)} ${r2(bx - nx * b)},${r2(by - ny * b)} ${r2(ax - nx * a)},${r2(ay - ny * a)}" fill="${c}"/>`;
  }
  pts.forEach(([px, py], i) => { o += `<circle cx="${px}" cy="${py}" r="${ws[i] / 2}" fill="${c}"/>`; });
  return o;
}

// Sprint pose for the silhouette drafts (flight phase, strong forward lean), hip at (0,0), facing right.
const S2 = {
  torso: 'M-6 2 C-3 -12 1 -24 8 -34 C13 -37 19 -35 21 -30 C19 -19 14 -8 8 0 C3 3 -2 4 -6 2Z',
  nearLeg: [[[2, 0], [19, -1], [30, 15]], [11, 7.5, 5]],
  nearShoe: 'M27.5 12 C31 11 34.5 13 39.5 14.8 C43 16 43 19.8 39.5 20 L29 19.6 C25.8 19.3 25.4 14.2 27.5 12Z',
  farLeg: [[[-1, 0], [-10, 14], [-27, 8]], [10.5, 7, 4.8]],
  farShoe: 'M-24 5 C-28.5 3.6 -32.2 6.4 -33.8 11 C-35.2 15.6 -33 18.4 -30.4 16.6 L-25.8 12.6 C-23.2 10.4 -22.2 7 -24 5Z',
  farArm: [[[16, -29], [28, -21], [35, -31]], [6.4, 5, 3.8]], farFist: [35.6, -32, 3.3],
  nearArm: [[[13, -29], [2, -17], [-10, -22]], [6.6, 5.2, 4]], nearFist: [-11, -22.6, 3.4],
  neck: [[[15, -32], [21, -38]], [6, 5]],
  scarf: 'M21 -36 C11 -41 -1 -34 -20 -42 C-28 -45 -35 -43 -41 -48 C-37 -39 -30 -35 -23 -33.5 C-29 -31.5 -34 -27 -39 -28 C-31 -21 -18 -26 -8 -30.5 C2 -34 12 -31 20 -31 Z',
};

function runnerSil({ x, y, s, c, far, rim, scarf }) {
  const fist = ([cx, cy, r], col) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">` +
    taper(...S2.farArm, far) + fist(S2.farFist, far) +
    taper(...S2.farLeg, far) + `<path d="${S2.farShoe}" fill="${far}"/>` +
    `<path d="${S2.scarf}" fill="${scarf || c}"/>` +
    `<path d="${S2.torso}" fill="${c}"/>` +
    taper(...S2.nearLeg, c) + `<path d="${S2.nearShoe}" fill="${c}"/>` +
    taper(...S2.neck, c) +
    `<ellipse cx="24" cy="-42" rx="8" ry="8.8" fill="${c}"/>` +
    `<path d="${HAIR}" fill="${c}" transform="translate(6 3)"/>` +
    (scarf ? `<path d="M21 -36 C16 -38.5 12 -37 9 -34 C13 -32 17 -31.5 21 -31.5Z" fill="${scarf}"/>` : '') +
    taper(...S2.nearArm, c) + fist(S2.nearFist, c) +
    (rim ? st('M21 -30 C19 -19 14 -8 8 0', rim, 1.6) + st('M31.6 -45 C32.6 -40 30.6 -36 27 -34.4', rim, 1.4) : '') +
    `</g>`;
}

function runnerShaded({ x, y, s, k }) {
  const O = k.outline, E = 3; // outline colour and extra width
  const L = (p, c, w1, w2) => limb(p, O, w1 + E, w2 + E) + limb(p, c, w1, w2);
  const S = (d, c, w) => st(d, O, w + E) + st(d, c, w);
  const F = (d, c) => `<path d="${d}" fill="${c}" stroke="${O}" stroke-width="${E / 2 + 0.3}" stroke-linejoin="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">` +
    L(J.farArm, k.skinDark, 5.4, 4.4) + S('M11 -31 L16 -26', k.shirtShade, 6.5) +
    L(J.farLeg, k.skinDark, 8.5, 6.2) + S('M-1 0 L-5 8', k.shortsDark, 10) + S(seg(...J.farFoot), k.shoeDark, 5.4) +
    F(SCARF, k.scarf) +
    F(TORSO, k.shirt) + `<path d="M-6 1 C-5 -13 -3 -25 3 -35 C4 -26 3 -12 0 1Z" fill="${k.shirtShade}"/>` +
    F('M-7 -2 C-2 -4 4 -4 8 -2 L10 4 C4 7 -3 7 -8 5Z', k.shorts) +
    S('M15 -34 L16 -39', k.skin, 5) +
    L(J.nearLeg, k.skin, 8.8, 6.4) + S('M2 0 L10 3', k.shorts, 10.5) + S(seg(...J.nearFoot), k.shoe, 6) +
    head(k.skin, ` stroke="${O}" stroke-width="${E / 2 + 0.2}"`) +
    `<circle cx="23.6" cy="-43.2" r="1.25" fill="${O}"/>` +
    F(HAIR, k.hair) + `<path d="M8 -55 L1 -61 L9 -54Z M5 -50 L-5 -55 L6 -52Z" fill="${k.hairHi}"/>` +
    L(J.nearArm, k.skin, 5.6, 4.6) + S('M9 -31 L5 -27', k.shirt, 7.5) +
    `</g>`;
}

// top-down airliner, nose pointing +x, then rotated
const PLANE =
  'M25 0 C25 -2.6 21 -3.6 16 -3.6 L-20 -3 C-24 -3 -26 -1.6 -26 0 C-26 1.6 -24 3 -20 3 L16 3.6 C21 3.6 25 2.6 25 0Z' +
  'M7 -3 L-6 -27 L-12 -27 L-5 -3Z M7 3 L-6 27 L-12 27 L-5 3Z' +
  'M-16 -2.5 L-23 -11 L-26.5 -11 L-23 -2.5Z M-16 2.5 L-23 11 L-26.5 11 L-23 2.5Z';
let gid = 0;
function plane({ x, y, s, rot, fill, trail }) {
  const a = (rot * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
  const tx = r2(x - dx * 22 * s), ty = r2(y - dy * 22 * s);
  const id = 'trail' + ++gid;
  let d, sx, sy;
  if (trail.from) { [sx, sy] = trail.from; d = `M${sx} ${sy} Q${trail.ctrl[0]} ${trail.ctrl[1]} ${tx} ${ty}`; }
  else { sx = r2(tx - dx * trail.len); sy = r2(ty - dy * trail.len); d = `M${sx} ${sy} L${tx} ${ty}`; }
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${sx}" y1="${sy}" x2="${tx}" y2="${ty}">` +
    `<stop offset="0" stop-color="${trail.color}" stop-opacity="0"/><stop offset="1" stop-color="${trail.color}" stop-opacity="${trail.op || 0.95}"/></linearGradient></defs>` +
    `<path d="${d}" fill="none" stroke="url(#${id})" stroke-width="${trail.w}" stroke-linecap="round"/>` +
    `<path d="${PLANE}" fill="${fill}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
}

function grassTufts(color, y0) {
  let p = '';
  for (let i = 0; i < 14; i++) {
    const x = 10 + i * 37 + (i % 3) * 7, h = 26 + ((i * 17) % 22);
    p += `M${x - 9} ${y0 + 40} Q${x - 2} ${y0 + 20} ${x + 3} ${y0 + 40 - h} Q${x + 2} ${y0 + 18} ${x + 11} ${y0 + 40}Z`;
  }
  return `<path d="${p}" fill="${color}"/>`;
}

// lens-shaped cloud wisp, tapered at both ends
const wisp = (x, y, w, h) => `<path d="M${x} ${y} Q${x + w * 0.45} ${y - h} ${x + w} ${y} Q${x + w * 0.55} ${y + h * 0.45} ${x} ${y}Z"/>`;

// grass blades standing on draft 2's ridge curve (0,428) (120,414) (360,416) (512,430)
function ridgeGrass(color) {
  const B = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  const yAt = (x) => { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (B(m, 0, 120, 360, 512) < x) lo = m; else hi = m; } return B(lo, 428, 414, 416, 430); };
  let p = '';
  for (let i = 0; i < 46; i++) {
    const x = 2 + i * 11.3 + (i % 2) * 3, y = yAt(x) + 2, h = 12 + ((i * 13) % 13), lean = ((i * 7) % 7) - 3;
    p += `M${r2(x - 3.4)} ${r2(y + 3)} Q${r2(x - 0.8)} ${r2(y - h / 2)} ${r2(x + lean)} ${r2(y - h)} Q${r2(x + 1.2)} ${r2(y - h / 2)} ${r2(x + 3.4)} ${r2(y + 3)}Z`;
  }
  return `<path d="${p}" fill="${color}"/>`;
}

// ---------- the three drafts ----------
function draft1() {
  const defs = `<linearGradient id="sky1" x1="0" y1="0" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1d4fc4"/><stop offset=".45" stop-color="#3b86e4"/><stop offset=".68" stop-color="#a6d8ff"/></linearGradient>
    <radialGradient id="sun1" cx="80" cy="60" r="320" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".75"/><stop offset=".2" stop-color="#ffffff" stop-opacity=".45"/>
      <stop offset=".5" stop-color="#ffffff" stop-opacity=".16"/><stop offset=".78" stop-color="#ffffff" stop-opacity=".04"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <linearGradient id="field1" x1="0" y1="350" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#a4de52"/><stop offset="1" stop-color="#4f9f26"/></linearGradient>`;
  const bg = `<rect width="512" height="512" fill="url(#sky1)"/><rect width="512" height="512" fill="url(#sun1)"/>` +
    cloud(132, 262, 1.6, '#ffffff', '#c9daf6') + cloud(412, 318, 0.62, '#ffffff', '#c9daf6') +
    `<path d="M0 338 C60 318 120 322 180 332 C240 342 300 318 380 322 C440 326 480 334 512 330 V512 H0Z" fill="#4b9a86"/>` +
    `<path d="M0 352 C150 342 360 346 512 350 V512 H0Z" fill="url(#field1)"/>` +
    `<g fill="#c3ec7c" opacity=".55"><ellipse cx="120" cy="380" rx="90" ry="5"/><ellipse cx="400" cy="372" rx="70" ry="4"/><ellipse cx="300" cy="440" rx="110" ry="6"/></g>` +
    grassTufts('#3d8c22', 472);
  const fg = `<ellipse cx="236" cy="418" rx="42" ry="6" fill="#2f7a1e" opacity=".42"/>` +
    plane({ x: 388, y: 88, s: 1.5, rot: -14, fill: '#ffffff', trail: { len: 220, color: '#ffffff', w: 6 } }) +
    runnerSil({ x: 228, y: 336, s: 2.6, c: '#16234f', far: '#34508f', scarf: '#ff5f9e' });
  return { defs, bg, fg };
}

function draft2() {
  const defs = `<linearGradient id="sky2" x1="0" y1="0" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#0d1030"/><stop offset=".3" stop-color="#23195a"/><stop offset=".5" stop-color="#5a2470"/>
      <stop offset=".62" stop-color="#c2528f"/><stop offset=".7" stop-color="#ff9ab8"/></linearGradient>
    <radialGradient id="halo2" cx="256" cy="320" r="230" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffc2dc" stop-opacity=".7"/><stop offset="1" stop-color="#ffc2dc" stop-opacity="0"/></radialGradient>
    <linearGradient id="sun2" x1="0" y1="190" x2="0" y2="430" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff3df"/><stop offset="1" stop-color="#ff9fc4"/></linearGradient>
    <linearGradient id="field2" x1="0" y1="418" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2a1d5e"/><stop offset=".5" stop-color="#2f2268"/><stop offset="1" stop-color="#1a1142"/></linearGradient>`;
  const stars = [[60, 60, 2.2], [140, 110, 1.6], [220, 46, 1.8], [470, 210, 1.6], [40, 190, 1.5], [300, 120, 1.4], [460, 40, 2]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const bg = `<rect width="512" height="512" fill="url(#sky2)"/><g fill="#fff" opacity=".8">${stars}</g>` +
    `<circle cx="256" cy="320" r="230" fill="url(#halo2)"/><circle cx="256" cy="322" r="132" fill="url(#sun2)"/>` +
    `<g fill="#7a2f72" opacity=".6">${wisp(18, 246, 150, 7)}${wisp(60, 258, 90, 4)}${wisp(352, 214, 150, 7)}${wisp(400, 226, 86, 4)}</g>` +
    `<path d="M0 392 C80 380 150 386 220 394 C300 402 360 382 430 386 C470 388 495 392 512 390 V512 H0Z" fill="#8a3a7c"/>` +
    `<path d="M0 408 C120 400 300 404 512 402 V512 H0Z" fill="#4a2262"/>` +
    `<path d="M0 428 C120 414 360 416 512 430 V512 H0Z" fill="url(#field2)"/>` +
    ridgeGrass('#2a1d5e') +
    `<g fill="#4a3a8a" opacity=".45"><ellipse cx="130" cy="452" rx="90" ry="4"/><ellipse cx="380" cy="458" rx="80" ry="3.5"/></g>` +
    grassTufts('#120b2c', 474);
  const fg = plane({ x: 384, y: 104, s: 1.45, rot: -12, fill: '#ffe6f2', trail: { len: 220, color: '#ffd6ea', w: 5 } }) +
    `<ellipse cx="248" cy="423" rx="36" ry="4.5" fill="#0e0828" opacity=".5"/>` +
    runnerSil({ x: 240, y: 346, s: 2.6, c: '#0a0920', far: '#3a2766', rim: '#ff9ab8' });
  return { defs, bg, fg };
}

function draft3() {
  const defs = `<linearGradient id="sky3" x1="0" y1="0" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1677d8"/><stop offset=".45" stop-color="#3fa2ee"/><stop offset=".68" stop-color="#c9ecff"/></linearGradient>
    <linearGradient id="field3" x1="0" y1="350" x2="0" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#93dc3c"/><stop offset="1" stop-color="#4aa52a"/></linearGradient>`;
  const flowers = [[70, 420, '#fff'], [110, 470, '#ffe066'], [330, 455, '#fff'], [430, 410, '#ffe066'], [460, 480, '#fff'], [180, 495, '#f48fb1'], [390, 500, '#fff'], [40, 488, '#f48fb1']]
    .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="4" fill="${c}"/>`).join('');
  const bg = `<rect width="512" height="512" fill="url(#sky3)"/>` +
    cloud(56, 316, 1.25, '#ffffff', '#c3d6f2') + cloud(356, 318, 1.35, '#ffffff', '#c3d6f2') +
    `<path d="M0 346 L60 318 L105 334 L170 300 L232 340 L300 322 L360 336 L430 306 L512 340 V512 H0Z" fill="#6f9ee0"/>` +
    `<path d="M0 354 C150 344 360 348 512 352 V512 H0Z" fill="url(#field3)"/>` +
    `<g fill="#b9ec70" opacity=".6"><ellipse cx="140" cy="388" rx="100" ry="5"/><ellipse cx="410" cy="380" rx="80" ry="4"/></g>` +
    flowers + grassTufts('#3f9426', 474);
  const fg = `<ellipse cx="240" cy="418" rx="52" ry="7.5" fill="#2f7a1e" opacity=".5"/>` +
    plane({ x: 394, y: 112, s: 1.45, rot: -28, fill: '#ffffff', trail: { from: [64, 262], ctrl: [210, 140], color: '#ffffff', w: 7 } }) +
    runnerShaded({ x: 228, y: 342, s: 2.6, k: {
      outline: '#16213f', skin: '#f6c9a0', skinDark: '#d9946e', shirt: '#ffffff', shirtShade: '#cfe0f5',
      shorts: '#1a3f8f', shortsDark: '#132e6a', hair: '#1f2a2a', hairHi: '#3f5560',
      scarf: '#d8323c', shoe: '#d8323c', shoeDark: '#9c2430' } });
  return { defs, bg, fg };
}

function svg({ defs, bg, fg }, maskable) {
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">`;
  if (maskable) {
    // full-bleed background; the runner and plane shrunk into the central 80 % safe zone
    return `${head}<defs>${defs}</defs>${bg}<g transform="translate(256 256) scale(.8) translate(-256 -256)">${fg}</g></svg>\n`;
  }
  return `${head}<defs>${defs}<clipPath id="round"><rect width="512" height="512" rx="112"/></clipPath></defs>` +
    `<g clip-path="url(#round)">${bg}${fg}</g></svg>\n`;
}

const DRAFTS = [draft1, draft2, draft3];
const files = [];
DRAFTS.forEach((fn, i) => {
  gid = 0;
  const parts = fn();
  const n = i + 1;
  fs.writeFileSync(path.join(DIR, `draft-${n}.svg`), svg(parts, false));
  gid = 0;
  fs.writeFileSync(path.join(DIR, `draft-${n}-maskable.svg`), svg(fn(), true));
  files.push(`draft-${n}`, `draft-${n}-maskable`);
});
console.log('svg written:', files.join(', '));

// ---------- render with Electron ----------
const { app, BrowserWindow } = require('electron');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'hayes-icon-')));
app.commandLine.appendSwitch('force-device-scale-factor', '1');
setTimeout(() => { console.error('TIMEOUT'); app.exit(3); }, 60000);

app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ show: false, width: 200, height: 200, webPreferences: { sandbox: true, contextIsolation: true } });
    await win.loadURL('data:text/html,<meta charset=utf-8><body></body>');
    const srcs = {};
    for (const f of files) srcs[f] = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DIR, f + '.svg')).toString('base64');
    const out = await win.webContents.executeJavaScript(`(async () => {
      const srcs = ${JSON.stringify(srcs)};
      const load = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
      const res = {}, imgs = {};
      for (const [k, u] of Object.entries(srcs)) {
        imgs[k] = await load(u);
        for (const size of [512, 48]) {
          const c = document.createElement('canvas'); c.width = c.height = size;
          const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
          x.drawImage(imgs[k], 0, 0, size, size);
          res[k + '-' + size] = c.toDataURL('image/png');
        }
      }
      // overview: 3 columns; big 512 preview, then 48 px at real size on dark + light, plain and maskable (circle mask)
      const COL = 360, W = COL * 3 + 40, H = 560;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.fillStyle = '#f3f2f7'; x.fillRect(0, 0, W, H);
      const small = {};
      for (const k of Object.keys(srcs)) small[k] = await load(res[k + '-48']);
      for (let i = 0; i < 3; i++) {
        const cx = 20 + COL * i + COL / 2, k = 'draft-' + (i + 1);
        x.drawImage(imgs[k], cx - 150, 28, 300, 300);
        const y0 = 352, sw = 300, sh = 96;
        x.fillStyle = '#16151d'; x.beginPath(); x.roundRect(cx - sw / 2, y0, sw / 2, sh, [14, 0, 0, 14]); x.fill();
        x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(cx, y0, sw / 2, sh, [0, 14, 14, 0]); x.fill();
        const put = (img, px, py, circle) => {
          x.save(); if (circle) { x.beginPath(); x.arc(px + 24, py + 24, 24, 0, Math.PI * 2); x.clip(); }
          x.drawImage(img, px, py, 48, 48); x.restore();
        };
        for (const [ox, dark] of [[cx - sw / 2, 1], [cx, 0]]) {
          put(small[k], ox + 18, y0 + 24, false);
          put(small[k + '-maskable'], ox + 84, y0 + 24, true);
        }
        x.fillStyle = '#8a8898'; x.font = '13px Segoe UI, sans-serif'; x.textAlign = 'center';
        x.fillText('512 px', cx, 22 + 0);
        x.fillText('48 px  (rounded · maskable)', cx, y0 + sh + 20);
        x.fillStyle = '#1b1a2e'; x.font = 'bold 46px Segoe UI, sans-serif';
        x.fillText(String(i + 1), cx, 530);
      }
      res.overview = c.toDataURL('image/png');
      return res;
    })()`);
    for (const [k, u] of Object.entries(out)) {
      const name = k === 'overview' ? 'overview.png' : k + '.png';
      fs.writeFileSync(path.join(DIR, name), Buffer.from(u.split(',')[1], 'base64'));
      console.log('png', name);
    }
    app.exit(0);
  } catch (e) {
    console.error('FAIL', (e && e.stack) || e);
    app.exit(2);
  }
});
