# Hayes – návod krok za krokem

Hayes je tichá trenérka návyků a jídla bez umělé inteligence, která běží jen v prohlížeči telefonu. (Složka projektu se jmenuje ODKA.)
Nepotřebuje počítač, server, AI ani žádné klíče. Funguje i bez internetu.
Hostovat ji můžeš zdarma na **GitHub Pages**. Každý kamarád má svoje data jen ve svém telefonu.

---

## 1. Vyzkoušej si ji u sebe na počítači

Dvojklik na `index.html` **nestačí** (service worker a moduly potřebují adresu `http://`).

1. Nainstaluj si [Node.js](https://nodejs.org) (verze LTS), pokud ho ještě nemáš.
2. Otevři složku `ODKA`, klikni do adresního řádku Průzkumníka, napiš `cmd` a stiskni Enter.
3. Napiš `node serve.js` a stiskni Enter.
4. V prohlížeči otevři **http://localhost:8080/**.
5. Zastavíš to klávesami `Ctrl + C`.

Testy logiky spustíš příkazem `node --test tests/`.

Ukázka bez ukládání dat: `http://localhost:8080/?demo=day` (nebo `?demo=night`).

---

## 2. Účet na GitHubu a repozitář „odka“

1. Jdi na **https://github.com** a klikni na **Sign up**. Vyplň e-mail, heslo a uživatelské jméno.
   Uživatelské jméno bude součástí adresy aplikace, tak ho vyber s rozmyslem.
2. Po přihlášení klikni vpravo nahoře na **+** a zvol **New repository**.
3. Do **Repository name** napiš `odka`.
4. Nech zvolené **Public** (GitHub Pages zdarma funguje jen pro veřejné repozitáře).
5. Klikni na **Create repository**.

### Nahrání souborů – varianta A: přes web (nejjednodušší)

1. V novém repozitáři klikni na odkaz **uploading an existing file**.
2. Otevři složku `ODKA` v Průzkumníku, označ **všechno uvnitř** (`Ctrl + A`) a přetáhni to do okna prohlížeče.
   - Důležité: soubor `index.html` musí být **přímo v kořeni** repozitáře, ne ve složce `ODKA/`.
   - Složky `screenshots` a `tools` nahrávat nemusíš (nevadí ale).
3. Dole klikni na **Commit changes**.

### Varianta B: GitHub Desktop

1. Stáhni **https://desktop.github.com** a přihlaš se.
2. **File → Add local repository** → vyber složku `ODKA`. Pokud nabídne „create a repository“, potvrď.
3. Vlevo dole napiš krátký popis (např. „první verze“) a klikni **Commit to main**.
4. Nahoře klikni **Publish repository**, název `odka`, **odškrtni** „Keep this code private“ a potvrď.

---

## 3. Zapnutí GitHub Pages

1. V repozitáři klikni na **Settings** (ozubené kolo nahoře).
2. Vlevo zvol **Pages**.
3. V části **Build and deployment → Source** nech **Deploy from a branch**.
4. U **Branch** vyber **main** a složku **/ (root)**. Klikni **Save**.
5. Počkej 1–3 minuty a obnov stránku. Nahoře se objeví adresa:

   **`https://USERNAME.github.io/odka/`**

   (místo `USERNAME` bude tvoje uživatelské jméno na GitHubu).

Tuhle adresu pošli kamarádům.

---

## 4. Instalace do telefonu (pro kamarády)

### Android (Chrome)
1. Otevři adresu v **Chrome**.
2. Buď se dole ukáže lišta „Přidat na plochu“, nebo klepni na **⋮** vpravo nahoře → **Přidat na plochu / Instalovat aplikaci**.
3. Potvrď. Na ploše se objeví ikona Hayes a aplikace se otevírá přes celou obrazovku.

### iPhone (Safari)
1. Otevři adresu v **Safari** (ne v Chrome ani v Instagramu).
2. Klepni na tlačítko **Sdílet** (čtvereček se šipkou) → **Přidat na plochu** → **Přidat**.
3. **Používej Hayes jen z ikony na ploše.** Když ji necháš jen v Safari, iPhone může data po 7 dnech bez používání smazat.

Data zůstávají **jen v daném telefonu**. Nikam se neposílají, ty je nevidíš a kamarádi nevidí tvoje.

---

## 5. Aktualizace aplikace

Když něco změníš:

1. Otevři soubor `sw.js` a na začátku zvyš číslo verze:
   `const CACHE = 'odka-v2';` → `const CACHE = 'odka-v3';` (příště `v4` atd.).
2. Nahraj změněné soubory na GitHub (web: **Add file → Upload files**, nebo GitHub Desktop: **Commit** + **Push origin**).
3. Počkej 1–3 minuty.
4. V telefonu aplikaci **zavři a otevři znovu, klidně dvakrát**. Poprvé se nová verze stáhne, podruhé se zobrazí.

Když verzi v `sw.js` nezvýšíš, telefony můžou dál ukazovat starou verzi.
Data uživatelů se aktualizací nesmažou.

---

## 6. Zálohy a varování

- Všechno je uložené v prohlížeči telefonu. **Smazání dat prohlížeče / webu = smazání všech záznamů.**
- V aplikaci: **Nastavení → Záloha → Uložit zálohu** stáhne soubor `.json`. Ulož si ho třeba na Disk Google nebo do iCloudu.
- **Obnovit zálohu** soubor načte, zkontroluje a před přepsáním se zeptá.
- **Smazat vše** se ptá dvakrát. Pak už nic vrátit nejde (leda ze zálohy).
- Na iPhonu vždycky přes ikonu na ploše (viz bod 4).
- Přenos do nového telefonu: na starém **Uložit zálohu**, na novém **Obnovit zálohu**.

---

## 7. Autorská práva a malované pozadí

Fotky pozadí v `img/bg-*.jpg` jsou obrázky z internetu. **Nejsou naše** a nemáme k nim licenci.
Pro soukromé sdílení s pár kamarády to obvykle nikoho nezajímá, ale veřejná stránka je veřejná.

Pokud chceš mít čisté svědomí:

1. Smaž z repozitáře soubory `img/bg-morning.jpg`, `img/bg-day.jpg`, `img/bg-afternoon.jpg`, `img/bg-coast.jpg`, `img/bg-night.jpg`.
2. Zvyš verzi v `sw.js` (bod 5).

Aplikace pak sama použije vlastní **malované pozadí** (`img/painted-day.svg` a `img/painted-night.svg`), které je naše.
Každý si ho může zapnout i ručně: **Nastavení → Pozadí → Malované**.

Můžeš taky dát vlastní obrázky se stejnými názvy (na výšku, ideálně 1170–1290 px na šířku, pod 400 kB).

---

## 8. Když něco nejde

| Problém | Řešení |
|---|---|
| **404** na adrese GitHub Pages | Počkej pár minut. Zkontroluj, že `index.html` je v kořeni repozitáře (ne ve složce `ODKA/`), že Pages má **main / (root)** a že adresa končí `/odka/`. Název repozitáře musí být přesně `odka` (malými písmeny). |
| Telefon ukazuje **starou verzi** | Zvýšil jsi verzi v `sw.js`? Zavři aplikaci úplně a otevři ji dvakrát. Nouzově: v prohlížeči smaž data jen pro tenhle web (**pozor, smaže i záznamy – nejdřív záloha!**). |
| **Nejde nainstalovat** / chybí „Přidat na plochu“ | Musí to být adresa `https://` (GitHub Pages ji má). Na iPhonu jen v Safari. Na Androidu v Chrome přes **⋮**. Ve vestavěných prohlížečích (Instagram, Messenger) instalace nefunguje – otevři odkaz v normálním prohlížeči. |
| Doma na PC to nejde dvojklikem | Spusť `node serve.js` (bod 1). |
| Připomínky nezvoní | Webová aplikace sama zvonit neumí. Hayes ukáže, co chybí, když ji otevřeš (12, 17, 21 h). Na zvonění si nastav budík – **Nastavení → Připomínky → Jak si nastavit budík**. |
| Zmizela data | Někdo smazal data prohlížeče, nebo iPhone (bez ikony na ploše). Obnov ze zálohy. |
| Hayes nerozumí | Piš krátce a česky, třeba „splnil jsem čtení“. Diakritika ani překlepy nevadí. Když neví, nabídne tlačítka s tím, co umí. |

---

## 9. Psaní s Hayes a kalkulačka

Na stránce **Dnes** je pole **Napiš Hayes…** Nejde o umělou inteligenci, ale o přes 250 předem napsaných situací.
Všechno běží v telefonu a nic se nikam neposílá. Diakritika, velká písmena ani menší překlepy nevadí.

- **Odškrtnout návyk:** „splnil jsem čtení“, „dneska jsem cvičil a četl“. Zrušit: „zruš čtení“.
- **Zapsat jídlo:** „snědl jsem 2 vejce“, „dal jsem si rohlík“. Množství jde napsat i slovem („dvě“, „půl“).
- **Zeptat se:** „kolik kalorií má banán“, „co mi zbývá“, „jaká je moje série“.
- **Těžký den:** „mám těžký den“ / „zruš těžký den“.
- **Zpět:** po každé změně je tlačítko **Zpět**, nebo napiš „zpět“.
- Pozdravy, únava, stres, vtipy, motivace… Hayes odpoví po svém. **Smaž chat** konverzaci vymaže.
- Nad polem je vidět jen poslední výměna, ať návyky zůstanou na očích. Starší zprávy schovává tlačítko **Historie**.

### Kolik jíst

Kalkulačku otevřeš v **Jídlo → Kolik mám jíst?**, v **Nastavení → Denní cíle jídla → Spočítat podle postavy** nebo napsáním „kalkulačka“.
Vyplň pohlaví, věk, výšku, váhu, pohyb a cíl. Výpočet používá vzorec Mifflin-St Jeor a nikdy nejde pod bezpečné minimum (1500 kcal muži, 1200 kcal ženy).
**Použít jako cíl** nastaví denní kcal a bílkoviny.

Je to orientační odhad, ne lékařská rada. Kdo ještě roste, nemá držet dietu bez lékaře.
