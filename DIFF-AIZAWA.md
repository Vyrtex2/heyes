# ODKA vs. Aizawa – rozdíly (14. 12. 2026)

Zdroj pravdy: `Jarvis/src/main/phone/aizawa-app.ts` (styly, markup, skript skutečné aplikace Aizawa).
ODKA před přestavbou = `backup-pre-aizawa/` (index.html, app.css, app.js).

## 1. Stavba a záložky
| | Aizawa | ODKA (před) |
|---|---|---|
| Záložky (pořadí) | **Domů, Jídlo, Návyky, Plán, Čas** | Dnes, Jídlo, Přehled, Nastavení |
| Ikony | domek, kroužek s výsečí, 4 čtverce, kalendář, hodiny (stroke 1.8) | brána, miska, sloupce, posuvníky |
| Tab bar | plovoucí pilulka 66 px, `left/right 16px`, `bottom 18px`, radius 33, sklo `rgba(10,16,28,.78)` + blur 28, text 600 11px, aktivní `#b8ec8c` | jiná výška, jiné sklo, jiný akcent |
| Stránky | pevné `section.page` vedle sebe, přepínání třídou `.on`, animace `pgIn` (.32s, posun 6 px) | jeden `<main>` přerenderovaný přes innerHTML |
| Scroll | `.scroll` padding `52px` nahoře, `150px` dole, 16 px po stranách | max-width 480, jiné okraje |
| Pozadí | dvě vrstvy `#bg .bgl` s prolnutím .7s, scrim `rgba(8,16,34,…)` 0→40 % a 52→100 %, `#veil` (blur 9px) na podstránkách | `<img>` + jiný gradient, žádný veil |

## 2. Barvy a písmo
- Aizawa: `--ink #f7f4ec`, `--muted .80`, `--faint .62`, `--accent #b8ec8c`, `--wait #ffd58a`, varování `#ff9c8a`, tmavý základ `#0d1636`, theme-color podle denní doby (`#3a7bd5` den, `#2a1f5e` soumrak, `#0d1636` noc).
- ODKA: `--acc #b8ef7a`, `--ink #f4f6f1`, jiná průhlednost skla, fialový „heavy“ `#9fb4ff`, růžový akcentový režim, `#0d1030`.
- Písmo Aizawa: `"Segoe UI Variable Text","Segoe UI","Roboto",system-ui`, 15 px základ; nadpisy 600 34 px (pozdrav), 600 28 px (stránky), lehká čísla 200–300; štítky `.lab` 500 11px, mezery .16em, VERZÁLKY. ODKA: system-ui 16 px, jiné váhy a velikosti.

## 3. Domů (první stránka)
- Aizawa: jen krajina; nahoře štítek `AIZAWA · PONDĚLÍ 14. 12.` (zelený), velký pozdrav „Dobré odpoledne, Filipe.“ a jeden řádek; vpravo dole kulaté skleněné tlačítko chatu (58 px, 168 px nade dnem) a pod ním tlačítko fotoaparátu (100 px nade dnem); bublina poslední odpovědi nad tlačítkem; chat se „rozroste“ z tlačítka (scale .12 → 1) do celoobrazovkového skleněného panelu s hlavičkou „Aizawa / Všechno, co sis s Aizawou napsal“, historií po dnech a lištou „Napiš Aizawovi…“ s kulatým tlačítkem odeslat (zelené, když je text).
- ODKA: na Domů byl seznam návyků, série, připomínka, čipy a vlastní textová lišta stále viditelná přes krajinu.

## 4. Jídlo
- Aizawa: hlavička `.hd` (datum + „Jídlo“), karta se 7denním pásem kroužků, karta „Kalorie dnes“ (Cíl | velký kruh | Zbývá), karta „Živiny“ se 6 kroužky (kcal, bílkoviny, tuky, sacharidy, cukry, vláknina), lišty sůl a nasycené tuky, rada, karta „Kalorie · týden“ (sloupce), „Bílkoviny · týden“ (čára), „Dnes snědeno“, karta „Tělo a cíl“ s formulářem profilu.
- ODKA: velké kroužky kcal/bílkoviny, jídla po chodech, oblíbené, sheet pro přidání.

## 5. Návyky
- Aizawa: hlavička + čip „dnes **3 / 10**“, souhrnná karta (kroužek hotovo, „nejdelší série“, pilulky návyků), karta pro každý návyk: název, podtitul (splněno %), série vpravo, kulaté zaškrtávátko 34 px, heatmapa 5 týdnů (Po–Ne), legenda.
- ODKA: návyky byly na Domů jako mřížka tlačítek; heatmapa a kalendář v „Přehled“.

## 6. Plán a Čas
- Aizawa: Plán = měsíční kalendář (Po první, tečky, dnešek orámovaný), časová osa dne s čarou „teď“, úkoly s odškrtnutím; Čas = dnes podle činnosti (velké číslo, skládaný pruh, legenda), záznam dne, týdenní sloupce.
- ODKA: nic takového nemělo.

## 7. Texty
Aizawa: „Zatím nic“, „Dnes snědeno“, „Kalorie · týden“, „Napiš Aizawovi…“, „Kam šel čas“, „Zatím žádný záznam“, „Kalendář + úkoly“ …  ODKA používalo vlastní formulace („Přehled“, „Nastavení“, „Dnes“).

## Povolené rozdíly (potřebují Jarvis server nebo AI)
1. Odpovědi v chatu dělá pravidlový mozek `js/intents.js` místo Claude.
2. Tlačítko fotoaparátu (odhad kcal z fotky) je nahrazené stejně vypadajícím tlačítkem **+ jídlo**, které otevře ruční přidání jídla.
3. Plán nemá Google Kalendář: úkoly a události si člověk zapisuje sám v telefonu.
4. Čas: Aizawa zapisuje délku činností z chatu; ODKA má malý formulář (činnost + minuty) a chat („učil jsem se 40 min“).
5. Žádné přihlášení párovacím kódem: místo toho první spuštění (jméno + návyky) ve stejném skleněném okně jako přihlášení Aizawy.
6. Nastavení (úprava návyků, cíle, tiché hodiny, záloha, smazání) – Aizawa ho nemá, ODKA ho potřebuje; je to jedna karta na konci stránky Návyky.
7. Pozadí: ODKA má vlastní `img/bg-*.jpg` (Filipovy obrázky Aizawy nejsou veřejné).
8. Oslovení „Filipe“ je nahrazené jménem z prvního spuštění.

## Stav přestavby
- [x] index.html (stránky jako Aizawa)
- [x] css/app.css (styly Aizawy)
- [x] js/app.js (Domů + chat, Jídlo, Návyky, Plán, Čas) + js/planlog.js
- [x] testy (47/47), sw.js cache odka-v5, snímky v screenshots/ (14. 12. 2026)
- [ ] README/NAVOD: popsat záložky Plán a Čas
