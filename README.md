# Hayes

A quiet habit and food coach for the phone, with no AI. (Project folder: ODKA.)
Plain HTML, CSS and vanilla JS (ES modules). There is no build step, no framework, no CDN, no server and no API keys.
It runs fully offline and stores all data in `localStorage` (key `odka.v1`, with a schema version) on each user's own phone.

Czech step-by-step guide: **NAVOD.md** / **NAVOD.html**.

## Run locally

```
node serve.js            # http://localhost:8080/
node --test tests/       # logic tests (node:test)
```

Demo without saving data: `?demo=day`, `?demo=night`, `?demo=onboarding`. Add `&now=2026-12-14T22:30` to fix the time and `&tab=food|stats|settings` to open a tab.

## Publish on GitHub Pages

1. Create a public repo named `odka`, with `index.html` at the repo root.
2. Go to Settings → Pages and choose Deploy from a branch → `main` / `(root)`.
3. The app is then at `https://USERNAME.github.io/odka/`. All paths are relative.

After any change, bump `CACHE` in `sw.js` (currently `odka-v4` → `odka-v5`; the `odka-` prefix stays on purpose). Users may need to reopen the app twice.

## Text bar and calculator

- **Text bar (Dnes):** offline intent matching with no AI. `js/intents.js` holds 250+ intents (Czech phrases → replies, actions, chips). Matching ignores accents, case and punctuation and tolerates typos (per-token Levenshtein).
  - Actions: tick or untick habits, log food from `foods.js` with a quantity ("snědl jsem 2 vejce"), answer nutrient questions, report streak and what's left, switch heavy day on or off, undo the last change, open tabs and the calculator.
  - Unknown input gets a varied fallback with suggestion chips.
- **KCAL/protein calculator:** opened from Jídlo, Nastavení or by typing "kalkulačka".
  - Uses Mifflin-St Jeor × activity factor, with the goal giving −15 % (max 500) or +10 % (max 300).
  - Safe floor: max(BMR, 1500 kcal for men / 1200 kcal for women).
  - Protein: 1.6, 2.0 or 1.8 g/kg, capped at 220 g. Under 18 the result shows a "still growing" note.
  - Saves `profile` and sets `targets`.

## Layout

| Path | Contents |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js` | Shell, PWA manifest, offline cache |
| `js/logic.js` | Pure logic: day boundary at 04:00, streaks (≥60 % or "heavy day"), meals, favourites, kcal/protein calculator, backup and migration |
| `js/lines.js` | 150+ Hayes lines |
| `js/foods.js` | About 70 built-in Czech foods |
| `js/intents.js` | Text-bar intents, tolerant matcher, habit/food/heavy-day actions with undo |
| `js/app.js` | UI (incl. chat and calculator sheet) |
| `css/app.css` | Styles: dark frosted glass, one accent per screen |
| `img/` | Backgrounds, painted SVG fallbacks, icons |
| `tests/` | node:test suite |
| `tools/render.cjs` | Dev-only Electron script for images, icons and screenshots (not needed by the app) |

## Image copyright

The photo backgrounds `img/bg-*.jpg` are images collected from the internet. **They are not ours and are not licensed.**
For anything beyond private sharing, delete them and bump the cache version in `sw.js`.
The app then falls back automatically to its own painted backgrounds (`img/painted-*.svg`).
Users can also choose Nastavení → Pozadí → Malované.
