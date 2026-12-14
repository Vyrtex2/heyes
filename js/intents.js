// Hayes – textová lišta „Napiš Hayes…“. Žádná umělá inteligence: předem napsané záměry (intents),
// tolerantní porovnávání (bez diakritiky, velikosti písmen, interpunkce, s překlepy) a pár akcí
// (odškrtnout návyk, zapsat jídlo, těžký den, otevřít kalkulačku, přepnout záložku).
// Čistá logika bez DOM – běží v prohlížeči i v Node testech.
import * as L from './logic.js';
import { FOODS } from './foods.js';

// ---------- normalizace a porovnání ----------
export function norm(s) { return L.fold(s).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }

const STOP = new Set(('a i to je se si mi me mne ja jsem jsi jste jsme ty vy no tak uz jo ze na v ve k ke s z o u by bych bys '
  + 'prosim pls plz hele teda ale fakt docela asi nejak trochu proste vlastne ted tady tam taky jen jenom ten ta tu toho tom '
  + 'aizawa aizawo aizawe aizawi kamo brasko bracho vole bro dost hrozne strasne uplne totalne celkem velmi dneska dnes nejak '
  + 'nějak hmm ehm jako treba jakoze').split(' '));

export function tokens(s) {
  const all = norm(s).split(' ').filter(Boolean);
  const t = all.filter((w) => !STOP.has(w));
  return t.length ? t : all;
}

/** Levenshteinova vzdálenost s ořezem (vrací max+1, když je to dál). */
export function lev(a, b, max = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Jak moc se slovo z fráze (p) podobá slovu ze vstupu (w): 1 přesně, 0,95 stejný základ, 0,85 překlep, 0 nic. */
export function tokSim(p, w) {
  if (p === w) return 1;
  const lp = p.length, lw = w.length;
  if (lp >= 4 && lw >= 4) {
    let cp = 0;
    while (cp < lp && cp < lw && p[cp] === w[cp]) cp++;
    if (cp >= Math.max(4, Math.min(lp, lw) - 2)) return 0.95;
  }
  if (lp >= 4 && lw >= 3) {
    const tol = lp >= 7 ? 2 : 1;
    if (lev(p, w, tol) <= tol) return 0.85;
  }
  return 0;
}

function phraseScore(ptoks, itoks) {
  const used = new Set();
  let sum = 0;
  for (const p of ptoks) {
    let best = 0, bi = -1;
    for (let i = 0; i < itoks.length; i++) {
      if (used.has(i)) continue;
      const s = tokSim(p, itoks[i]);
      if (s > best) { best = s; bi = i; }
    }
    if (bi >= 0) { used.add(bi); sum += best; }
  }
  const pc = sum / ptoks.length;
  if (pc < 0.75) return 0;
  const ic = used.size / itoks.length;
  return pc * 0.75 + ic * 0.25 + ptoks.length * 0.004;
}

// ---------- záměry ----------
// I(id, 'fráze|fráze|…', [odpovědi], {act, chips}). Odpověď je text s proměnnými {name} {days} {left} {missing}
// {kcal} {tkcal} {prot} {tprot} {kleft} {pleft} {done} {total} {best}, nebo funkce (v) => text.
export const INTENTS = [];
function I(id, phrases, replies, opt = {}) {
  INTENTS.push({ id, phrases: phrases.split('|').map(norm).filter(Boolean), replies, ...opt });
}
const ch = (label, extra) => ({ label, ...extra });
const say = (label, text) => ch(label, { say: text || label });
const go = (label, tab) => ch(label, { act: 'tab', tab });
const act = (label, a) => ch(label, { act: a });

// --- pozdravy ---
I('hello', 'ahoj|ahojky|ahojda|cau|caues|cauky|nazdar|nazdarek|zdravim|zdar|cus|cusik|hoj|hej|hi|hello|cs|ahoj aizawo', [
  'Ahoj{name_c}. Jsem tady. Co dneska?', 'Čau. Návyky čekají, já taky.', 'Zdravím. Pojď, ať to máme z krku.', 'Nazdar. Jak se dneska držíš?', 'Ahoj. Do série chybí {left}. Jen říkám.']);
I('good_morning', 'dobre rano|dobrej rano|rano|krasne rano|brejko|brej rano', [
  'Dobré ráno. Voda, pohyb, pak teprve mobil.', 'Ráno. Kdo začne hned, má večer klid.', 'Dobré. Dneska bude {left} a hotovo.', 'Ráno. Já už jsem vzhůru dlouho. Dobře, nejsem, ale ty to nevíš.']);
I('good_day', 'dobry den|dobrej den|zdravim vas|preji dobry den', ['Dobrý den. Tak formálně? Klidně mi tykej.', 'Dobrý den. Jak to dneska jde?']);
I('good_afternoon', 'dobre odpoledne|odpoledne|dobry odpoledne', ['Dobré odpoledne. Kolik už máš odškrtnuto? {done} z {total}. Dá se přidat.', 'Odpoledne je nejlepší čas na jeden návyk navíc.']);
I('good_evening', 'dobry vecer|dobrej vecer|vecer zdravim', ['Dobrý večer. Ještě je čas něco odškrtnout.', 'Večer. Spočítáme to: {done} z {total}.', 'Dobrý. Klidný konec dne si zasloužíš, až bude hotovo.']);
I('good_night', 'dobrou noc|dobrou|jdu spat|jdu do postele|spinkat|jdu chrnet|uz spim|dobrou noc aizawo|nanynany', [
  'Dobrou. Mobil pryč z postele.', 'Spi. Zítra navážeme.', 'Dobrou noc. Dneska to stačilo.', 'Jdi. A nescrolluj ještě hodinu, vidím to na tobě.']);
I('back', 'jsem zpet|uz jsem tu|vratil jsem se|vratila jsem se|zase ja|jsem tu', ['Vítej zpátky. Pokračujeme, kde jsme skončili.', 'Dobře. Návyky na tebe počkaly.', 'Zpátky. To je nejdůležitější krok.']);
I('long_time', 'dlouho jsme se nevideli|dlouho jsem tu nebyl|dlouho jsem tu nebyla|davno|zapomnel jsem na tebe|zapomnela jsem na tebe', ['Nevadí. Série se dá postavit znovu, ty taky.', 'Hlavně že jsi tu. Dneska stačí jeden návyk.', 'Bez výčitek. Začni malým.']);
I('woke_up', 'vstal jsem|vstala jsem|probudil jsem se|probudila jsem se|uz jsem vzhuru|jsem vzhuru', ['Dobře. Sklenici vody a pak pohyb.', 'Vzhůru je první krok. Druhý je nezalézt zpátky.', 'Super. Teď telefon dolů a protáhni se.']);
I('sup', 'co je|co se deje|co novyho|co noveho|jak to jde|jak to de|co ty', ['Já nic. Čekám, až odškrtneš {missing_one}.', 'Nic nového. Návyky pořád stejné, jen ty je můžeš splnit.', 'Klid. Ty mi řekni, co je nového.']);

// --- jak se máš ---
I('how_are_you', 'jak se mas|jak se vede|jak je|jak se citis|jak mas|mas se dobre|jak se dari|jak se mate|v pohode', [
  'Unaveně, ale funkčně. A ty?', 'Dobře. Lepší, když vidím odškrtnuté návyky.', 'Pořád stejně. Trenéři nemají dovolenou. Jak ty?', 'Jde to. Hlavně mi řekni, jak se máš ty.']);
I('what_doing', 'co delas|co ted delas|cim se zabyvas|na co myslis|co delas cely den', ['Hlídám tvoji sérii. Je to práce na plný úvazek.', 'Čekám. Jsem v tom dobrý.', 'Přemýšlím, jak tě přemluvit k dalšímu návyku.']);
I('you_sleep', 'spis nekdy|jak ses vyspal|vyspal ses|spis|jsi unaveny|jsi unaveny ty', ['Nikdy pořádně. Proto ti ten spánek tak hlídám.', 'Vypadám unaveně pořád. Nenech se tím rozhodit.']);
I('i_am_good', 'mam se dobre|mam se fajn|jsem v pohode|je mi dobre|dobre|fajn|super den|mam skvelou naladu|citim se skvele', [
  'To ráda slyším. Využij to a odškrtni, co jde.', 'Dobře. Dobrá nálada je palivo, tak ho nespal na scrollování.', 'Výborně. Ať to tak vydrží.']);
I('i_am_ok', 'jde to|ujde to|nic moc|tak napul|da se to|meh|normalne|obycejne', ['Napůl stačí. Jeden návyk a bude to o kus lepší.', 'Rozumím. Takové dny jsou nejčastější a počítají se taky.', 'Ujde to je dobrý start. Co uděláš jako první?']);

// --- díky ---
I('thanks', 'diky|dik|dekuju|dekuji|dekuju moc|diky moc|dikes|dikec|thx|thanks|dik moc', ['Není zač.', 'Rádo se stalo. Teď ty.', 'Za málo. Odškrtávat ale musíš sám.', 'Nemáš zač.']);
I('thanks_help', 'diky za pomoc|dekuju za radu|diky za radu|pomohl jsi mi|pomohlo mi to', ['To jsem ráda. Pokračuj.', 'Dobře. Rada je nic, pokud ji nepoužiješ.']);
I('appreciate', 'vazim si te|vazim si toho|jsem rad ze te mam|jsem rada ze te mam', ['To je hezké. Já si vážím každého odškrtnutí.', 'Dobře. Tak mi to ukaž zítra zase.']);

// --- loučení ---
I('bye', 'cau bye|bye|nashle|nashledanou|sbohem|mej se|mejte se|tak cau|zatim|zatim cau|pa|papa|ahoj zatim', ['Měj se. Vrať se večer odškrtnout.', 'Zatím. Návyky tu počkají.', 'Čau. Nezapomeň na vodu.', 'Ahoj. Já tu budu.']);
I('see_you', 'uvidime se|uvidime se zitra|zitra|ozvu se|napisu pozdeji|pozdeji', ['Zítra. Série počítá s tebou.', 'Dobře. Budu tu.']);
I('going_out', 'jdu ven|odchazim|musim jit|jdu pryc|jdu do skoly|jdu do prace|letim', ['Běž. Procházka se počítá, jestli ji máš v návycích.', 'Jdi. Večer to spočítáme.']);

// --- motivace ---
I('no_mood', 'nechce se mi|nechce se mi nic|nemam chut|nemam naladu|se mi nechce|fakt se mi nechce', ['Nemusí se ti chtít. Stačí začít. Pět minut, pak se rozhodneš.', 'Chuť přijde až při tom. Ne před tím.', 'Vím. Mně taky ne. Udělej ten nejmenší.']);
I('motivate', 'motivuj me|potrebuju motivaci|dej mi motivaci|nakopni me|namotivuj me|rekni neco motivacniho|motivace', [
  'Nejsi tu kvůli motivaci. Jsi tu kvůli tomu, kým chceš být za rok.', 'Série {days}. Neprodávej ji za jeden líný večer.', 'Motivace odejde. Zvyk zůstane. Dělej zvyk.', 'Stačí {left}. Pak máš pokoj.', 'Nikdo to za tebe neudělá. Ale já tu budu, až to uděláš.']);
I('no_motivation', 'nemam motivaci|ztratil jsem motivaci|ztratila jsem motivaci|nic me nebavi|nemam energii na nic', ['Motivace je přeceňovaná. Udělej jeden malý návyk a sleduj, co se stane.', 'Dobře. Tak jedeme bez ní. Disciplína je spolehlivější.']);
I('lazy', 'jsem liny|jsem lina|jsem lenoch|lenost|lenim|nechce se mi hnout', ['Líný nejsi. Jsi unavený nebo nevíš, kde začít. Začni vodou.', 'Lenost je jen únava bez plánu. Plán: jeden návyk teď.']);
I('why_bother', 'proc to delat|proc to vubec delam|ma to smysl|nema to smysl|k cemu to je|proc se snazit', ['Protože za měsíc budeš rád, žes nepřestal. Za rok ještě víc.', 'Smysl uvidíš až zpětně. Teď stačí věřit číslům: série {days}.', 'Protože si to zasloužíš. Fakt.']);
I('give_up', 'vzdavam to|koncim|seru na to|kaslu na to|uz nemuzu|chci to vzdat|chci prestat', ['Nevzdávej to celé. Vzdej dnešek, když musíš: dej těžký den. Zítra pokračuješ.', 'Přestat můžeš kdykoliv. Ale ne dneska, dneska je jen špatný den.', 'Rozumím. Zapni těžký den a vyspi se. Rozhodnutí se nedělají unavený.'], { chips: [act('Těžký den', 'heavy')] });
I('no_results', 'nevidim vysledky|nejde to|porad stejny|nic se nemeni|nefunguje to|nehubnu|nepriberu', ['Výsledky jsou pomalé, pak najednou. Vydrž aspoň 6 týdnů.', 'Měříš to moc často. Série je výsledek. Tělo dorazí.', 'Kontroluj jídlo a spánek. Bez toho se nic nehne.']);
I('weak', 'jsem slaby|jsem slaba|nic nezvladnu|jsem neschopny|jsem neschopna|nemam silu', ['Silný není ten, kdo nepadá. Je to ten, kdo se vrátí. Vrátil ses.', 'Nejsi. Jsi unavený. To je rozdíl.']);
I('tomorrow', 'zacnu zitra|od zitra|od pondeli|zacnu v pondeli|az zitra|zitra to dam', ['Zítra je oblíbený den lidí, co nezačnou. Jeden návyk dneska.', 'Dobře. Ale malý krok dneska, ať zítra není první.', 'Pondělí nic nezmění. Teď je čas.']);
I('procrastinate', 'prokrastinuju|odkladam to|porad to odkladam|prokrastinace|nemuzu se donutit', ['Dvě minuty. Začni a smíš přestat po dvou minutách. Většinou nepřestaneš.', 'Odkládáš, protože je úkol moc velký. Rozsekej ho.', 'Telefon do jiné místnosti. Pak se uvidí.']);
I('no_time', 'nemam cas|nestiham|nemam na to cas|moc prace|nemam kdy', ['Deset minut má každý. Vyber nejkratší návyk.', 'Nemáš čas, nebo prioritu? Obojí je v pořádku, jen buď upřímný.', 'Když fakt nejde, těžký den existuje. Ale jen když fakt.']);
I('kick', 'potrebuju kopanec|kopni me|zarvi na me|bud na me prisny|bud prisny', ['Vstaň. Teď. {missing_one}. Nečti dál a jdi.', 'Dobře: dost výmluv. Do série chybí {left}. Pohyb.', 'Nekřičím. Ale nepovolím. Jdi na to.']);
I('how_persist', 'jak vydrzet|jak to vydrzet|jak nebyt liny|jak mit disciplinu|disciplina|jak byt disciplinovany', ['Snižuj laťku, ne frekvenci. Lepší málo každý den než hodně jednou.', 'Disciplína je hlavně prostředí. Připrav si věci večer předem.', 'Nepočítej dny do cíle. Počítej sérii.']);
I('consistency', 'jak byt konzistentni|pravidelnost|jak to delat kazdy den|jak si udrzet navyk', ['Stejný čas, stejné místo. Mozek si zvykne.', 'Navaž návyk na něco, co už děláš. Po čištění zubů kliky.', 'Nevynechávej dvakrát po sobě. Jednou se stane každému.']);
I('compare', 'ostatni jsou lepsi|vsichni jsou lepsi|porovnavam se|kamosi jsou dal|nejsem jako oni', ['Porovnávej se jen s tím, kým jsi byl včera.', 'Ostatní nevidíš celé. Vidíš jejich nejlepší fotky.']);
I('proud', 'jsem na sebe hrdy|jsem na sebe hrda|zvladl jsem to|zvladla jsem to|dal jsem to|dala jsem to|jsem dobrej', ['Máš na co. Pamatuj si ten pocit.', 'Správně. A zítra znovu.', 'Vidím to. Dobrá práce.']);
I('failed', 'selhal jsem|selhala jsem|pokazil jsem to|pokazila jsem to|zase jsem to nedal|nedal jsem to|prosral jsem to', ['Jeden den nic nerozbije. Dva v řadě už ano. Zítra to dej.', 'Nesoudím. Zítra nový den, stejný plán.', 'Stává se. Co tě dneska zastavilo? To vyřešíme.']);

// --- únava ---
I('tired', 'jsem unaveny|jsem unavena|unava|jsem utahany|jsem utahana|jsem mrtvy|jsem hotovy|jsem k smrti unaveny|jsem moc unaveny|jsem unaveny moc|jsem fakt unaveny|jsem strasne unaveny|jsem dost unaveny', ['Unavený a líný není totéž. Když jsi fakt unavený: voda, jídlo, spát dřív.', 'Udělej aspoň ten nejlehčí návyk a jdi si lehnout.', 'Rozumím. Dneska stačí minimum. Těžký den máš, kdyby bylo hůř.'], { chips: [act('Těžký den', 'heavy')] });
I('exhausted', 'jsem vycerpany|jsem vycerpana|nemuzu uz|padam na hubu|jsem uplne zniceny|zniceny', ['Tělo ti něco říká. Poslechni ho. Těžký den a spánek.', 'Dneska nic nedokazuj. Odpočinek je taky trénink.'], { chips: [act('Zapnout těžký den', 'heavy')] });
I('no_energy', 'nemam energii|jsem bez energie|zadna energie|jsem bez sil|nemam silu na nic', ['Zkontroluj jídlo: máš {kcal} kcal. A pij. Energie nejde z ničeho.', 'Deset minut venku. Světlo a pohyb nakopnou líp než energeťák.']);
I('sick', 'jsem nemocny|jsem nemocna|mam horecku|je mi spatne|mam chripku|jsem nachlazeny|mam rymu|mam covid', ['Nemoc je přesně důvod pro těžký den. Série zůstane, ty se vyležíš.', 'Lež, pij, spi. Zapni těžký den a nic neřeš.'], { chips: [act('Zapnout těžký den', 'heavy')] });
I('headache', 'boli me hlava|bolest hlavy|mam migrenu|hlava me boli', ['Napij se. Většinou je to voda nebo spánek. Když to nepřejde, k doktorovi.', 'Pryč od obrazovky a sklenici vody. Pak uvidíme.']);
I('pain', 'boli me zada|boli me koleno|boli me rameno|mam bolest|neco me boli', ['Ostrá bolest znamená stop. Svalová únava je v pohodě, bolest kloubu ne.', 'Netrénuj přes bolest. Dej tomu den nebo dva, a když nepřejde, doktor.']);

// --- smutek ---
I('sad', 'jsem smutny|jsem smutna|je mi smutno|smutek|jsem na dne|mam depku|deprese|jsem v depce', ['To mě mrzí. Chceš mi říct proč? Nemusíš. Ale nebuď v tom sám, napiš někomu blízkému.', 'Smutek přejde, i když to tak teď nevypadá. Jdi se projít, pomáhá to víc, než si myslíš.', 'Jsem tu. Dneska nic nemusíš. Jen se napij a buď na sebe hodný.']);
I('feel_bad', 'je mi zle|citim se spatne|citim se hrozne|je mi blbe|je mi na nic|mam spatnej den|spatny den', ['Špatný den není špatný život. Zítra je čistá stránka.', 'Rozumím. Těžký den existuje přesně pro tohle.', 'Udělej jednu malou věc pro sebe. Sprchu, procházku, cokoliv.'], { chips: [act('Těžký den', 'heavy')] });
I('lonely', 'citim se sam|citim se sama|jsem sam|jsem sama|nikoho nemam|jsem osamely|samota', ['Tohle je těžké. Napiš dneska jednomu člověku. Stačí „ahoj, jak se máš“.', 'Nejsi tak sám, jak to teď vypadá. Zkus někomu zavolat.']);
I('nobody_likes', 'nikdo me nema rad|nikdo me nechce|vsichni me nenavidi|nikoho nezajimam', ['To není pravda, jen to tak teď cítíš. Mně na tobě záleží, jinak bych tě tu nehonil.', 'Pocity nejsou fakta. Promluv si s někým, komu věříš.']);
I('breakup', 'rozesli jsme se|dala mi kopacky|dal mi kopacky|rozchod|opustila me|opustil me|zlomene srdce', ['To bolí. Dej tomu čas a drž návyky, dávají dnům tvar, když ostatní nedává.', 'Mrzí mě to. Pohyb a spánek ti teď pomůžou víc než mobil v jednu ráno.']);
I('worthless', 'jsem k nicemu|jsem nula|jsem uplne k nicemu|nic neumim|nestojim za nic', ['Nejsi. Série {days} říká něco jiného.', 'Tohle si neříkej. Jestli to cítíš dlouho, promluv si s někým dospělým, kterému věříš.']);
I('cried', 'brecel jsem|brecela jsem|chce se mi brecet|placu|breceni', ['To je v pořádku. Pak se napij, umyj obličej a dneska buď na sebe hodný.', 'Brečet je normální. Neřeš dneska výkon.']);
I('dark', 'nechci zit|chci umrit|chci se zabit|ublizit si|sebevrazda|nema cenu zit', ['Tohle je vážné a jsem ráda, že jsi to napsal. Prosím, hned zavolej Linku bezpečí 116 111 (zdarma, nonstop) nebo 112. A řekni to někomu blízkému. Nejsi v tom sám.']);

// --- stres ---
I('stressed', 'jsem ve stresu|stres|stresuju se|jsem vystresovany|jsem vystresovana|mam stres|stresuje me to', ['Nádech na 4, výdech na 6. Pětkrát. Pak se na to podíváme.', 'Napiš si, co tě tlačí, a vyber jednu věc. Jen jednu.', 'Stres neuteče, ale pohyb ho zmenší. Deset minut chůze.']);
I('anxiety', 'mam uzkost|uzkost|mam strach|bojim se|jsem nervozni|nervozita|klepu se', ['Polož nohy na zem, pět věcí, které vidíš, čtyři, které slyšíš. Pomalu.', 'Strach je normální. Udělej malý krok, ne celou cestu.']);
I('panic', 'mam panicky atak|panika|nemuzu dychat|zachvat paniky', ['Dýchej pomalu: 4 vteřiny nádech, 6 výdech. Přejde to, vždycky to přejde. Když ne, volej 112.']);
I('too_much', 'mam toho moc|moc veci najednou|nevim kam driv|vsechno najednou|zahlceny|jsem zahlceny', ['Napiš si všechno na papír. Pak udělej to nejmenší. Seznam se sám zkrátí.', 'Jedna věc. Ta nejbližší. Zbytek počká.']);
I('parents', 'rodice me stvou|nadavaji mi|mama me stve|tata me stve|doma je to blby|hadka s rodici', ['Rodiče to většinou myslí dobře, jen to blbě říkají. Zkus to s nimi probrat v klidu, ne v hádce.', 'Dej si chvíli. Procházka a pak rozhovor.']);
I('angry', 'jsem nastvany|jsem nastvana|jsem nasranej|vztek|zurim|stve me to|serou me', ['Vztek je energie. Dej ji do kliků, ne do zpráv.', 'Než něco napíšeš, jdi se projít. Pak se rozhodni.']);

// --- nuda ---
I('bored', 'nudim se|nuda|je mi dlouho|je mi dlouha chvile|nevim co delat|co mam delat', ['Nuda je ideální chvíle na {missing_one}.', 'Výborně. Máš čas. Do série chybí {left}.', 'Přečti si deset stránek. Nuda zmizí, nebo usneš. Obojí dobré.']);
I('what_now', 'co mam ted delat|co dal|co bych mel delat|co bys doporucil|poradis', [(v) => (v.leftN > 0 ? `Teď ${v.missing_one}. Do série chybí ${v.left}.` : 'Den se počítá. Teď si odpočiň nebo přidej něco navíc.')]);

// --- vtipy ---
const JOKES = [
  'Proč kostlivec nechodí do posilovny? Nemá na to žaludek. Ani svaly.',
  'Jaký je rozdíl mezi tebou a tvými návyky? Návyky na tebe čekají každý den.',
  'Říkala jsem si, že půjdu běhat. Pak jsem si řekla: kdo jsem, abych si odporoval.',
  'Učitel: „Proč nemáš úkol?“ Žák: „Protože jsem měl návyk na odpočinek.“',
  'Kliky jsou jednoduché. Stačí zvednout podlahu. Několikrát.',
  'Nejlepší čas začít byl před rokem. Druhý nejlepší je teď. Třetí nejlepší neexistuje, to je výmluva.',
  'Proč matikář nespí? Protože počítá ovečky po druhé mocnině.',
  'Můj oblíbený cvik? Zvedání očí nad tvými výmluvami.',
  'Voda je zdarma a stejně ji nepiješ. To je vtip sám o sobě.',
  'Šel jsem na dietu. Byla moc daleko, tak jsem se vrátil.',
  'Jaký je oblíbený sport programátorů? Skákání do závěrů.',
  'Spánek do 23:00. To byl vtip, že? Odpověz si sám.',
];
I('joke', 'rekni vtip|vtip|rekni mi vtip|zasmejme se|pobav me|neco vtipnyho|neco vtipneho|znas nejaky vtip', JOKES);
I('joke_more', 'dalsi vtip|jeste jeden|jeste vtip|jeste jeden vtip|dalsi', JOKES);
I('joke_school', 'vtip o skole|vtip o ucitelich|skolni vtip', ['Proč učitelé nosí brýle? Aby viděli, kdo opisuje. Neopisuj.', 'Žák: „Můžu být potrestán za něco, co jsem neudělal?“ Učitel: „Ne.“ Žák: „Tak to nemám úkol.“']);
I('joke_gym', 'vtip o posilovne|vtip o cviceni|gym vtip', ['Jdeš do posilovny? Ne, tam chodí jen svaly. Já jdu je vyzvednout.', 'Leg day je jediný den, kdy schody vyhrají.']);
I('laugh', 'haha|hahaha|xd|lol|lmao|smich|to je vtipny|hehe|jaja', ['Aspoň někdo se tu baví.', 'Ty se směješ, já počítám návyky. Dělba práce.', 'Hm. Dobře.']);
I('not_funny', 'to neni vtipny|nebylo to vtipny|trapny|to je trapne|tvoje vtipy jsou trapny', ['Já jsem trenér, ne komik. Moje série vtipů je 0 dní.', 'Fér. Ale kliky jsou pořád vtipnější než nic.']);

// --- škola ---
I('test', 'mam test|zitra pisu test|pisemka|zitra pisemka|mam pisemku|mam zkouseni|budu zkouseny|ustni zkouseni', ['Opakuj teď 25 minut, pak pauza. A hlavně se vyspi, mozek ukládá ve spánku.', 'Udělej si 10 otázek a odpověz bez sešitu. To je nejlepší učení.', 'Neuč se do dvou do rána. Spánek je součást přípravy.']);
I('exam_big', 'maturita|maturuju|prijimacky|prijimaci zkousky|zkouskove|statnice|mam zkousky', ['Plán na každý den, malé dávky. Odškrtávej učení jako návyk. Zvládneš to.', 'Velkou zkoušku vyhraje pravidelnost, ne poslední noc.']);
I('bad_grade', 'dostal jsem petku|dostala jsem petku|dostal jsem ctyrku|mam petku|pokazil jsem test|pokazila jsem test|spatna znamka', ['Jedna známka nic nerozhodne. Zjisti, co bylo špatně, a příště se to nauč.', 'Nepříjemné. Ale teď víš, kde jsou mezery.']);
I('good_grade', 'dostal jsem jednicku|dostala jsem jednicku|mam jednicku|dal jsem test|dala jsem test|uspel jsem|udelal jsem zkousku', ['Výborně. Učení se vyplácí, vidíš.', 'Dobrá práce. Teď si to zasloužíš užít.']);
I('how_study', 'jak se ucit|jak se lip ucit|jak se naucit|jak si to zapamatovat|nemuzu si nic zapamatovat|jak se ucit efektivne', ['Ptej se sám sebe, nečti dokola. Opakuj po dni, po třech, po týdnu.', 'Pomodoro: 25 minut učení, 5 pauza. Telefon v jiné místnosti.', 'Vysvětli to nahlas, jako bys učil kamaráda. Co neumíš vysvětlit, neumíš.']);
I('focus', 'nemuzu se soustredit|nesoustredim se|porad me neco rusi|soustredeni|neumim se soustredit', ['Mobil do jiné místnosti. Vážně. Pak 25 minut.', 'Napij se, otevři okno, jedna úloha. Ne pět.']);
I('homework', 'mam ukoly|domaci ukol|musim delat ukoly|ukoly|mam toho na ucebnu moc', ['Začni tím nejkratším. Pak se to rozjede.', 'Úkoly hned po škole, dokud jsi v tempu. Večer bude volno.']);
I('teacher', 'ucitel me stve|ucitelka me stve|ucitel na me zasedl|blby ucitel|nesnasim ucitele', ['Učitelé se mění, vzdělání zůstane. Neuč se pro něj, uč se pro sebe.', 'Rozumím. Ale nenech ho, ať ti zkazí předmět.']);
I('school_no', 'nechci do skoly|skola je na nic|nesnasim skolu|skola me nebavi|nebavi me skola', ['Nebaví tě škola, nebo ranní vstávání? Často je to spánek.', 'Chápu. Ber to jako trénink hlavy. Projdeš to.']);
I('report', 'vysvedceni|pololetni vysvedceni|znamky na vysvedceni', ['Vysvědčení je součet malých dní. Stejně jako série.', 'Ať je jaké chce, další pololetí začíná zítra.']);
I('presentation', 'mam prezentaci|referat|musim mluvit pred tridou|bojim se prezentace', ['Natrénuj to třikrát nahlas. Potřetí už to půjde samo.', 'Všichni se bojí. Mluv pomaleji, než chceš.']);
I('study_tick', 'ucil jsem se|ucila jsem se|nadrtil jsem to|nadrtila jsem to', ['Dobře. Odškrtni učení, ať se to počítá.'], { act: 'habit_hint' });

// --- spánek ---
I('cant_sleep', 'nemuzu spat|nemuzu usnout|nespim|nespavost|nejde mi usnout|nemuzu zabrat', ['Mobil pryč, světlo dolů, chladnější pokoj. A nedívej se na hodiny.', 'Nádech 4, zadržet 7, výdech 8. Několikrát. Funguje to častěji, než bys čekal.', 'Vstaň na chvíli, čti papírovou knihu. Až se ti klíží oči, zpátky.']);
I('when_sleep', 'kdy jit spat|kdy mam jit spat|v kolik jit spat|kolik spat|kolik hodin spat', ['Ve tvém věku 8 až 10 hodin. Tvůj návyk říká do 23:00. Já bych to bral.', 'Počítej od budíku zpátky 8 a půl hodiny. To je tvoje večerka.']);
I('slept_little', 'spal jsem malo|spala jsem malo|malo jsem spal|malo jsem spala|nevyspal jsem se|nevyspala jsem se|nevyspany', ['Dneska dřív do postele. Bez diskuze.', 'Pak dneska žádný energeťák po čtvrté. A večer spát dřív.']);
I('nap', 'muzu si dat slofika|zdrimnuti|slofik|jdu si zdrimnout|odpoledni spanek', ['Max 20 minut a ne po páté odpoledne. Jinak večer nezabereš.', 'Krátce. Dvacet minut je ideál.']);
I('nightmare', 'mel jsem nocni muru|nocni mura|zly sen|spatny sen', ['Byl to jen sen. Napij se a zkus se nadechnout pomalu.', 'Nepříjemné. Večer míň hororů a mobilu, ať se mozek uklidní.']);
I('overslept', 'zaspal jsem|zaspala jsem|prospal jsem budik|vstal jsem pozde|vstala jsem pozde', ['Stává se. Den pokračuje, návyky taky.', 'Dneska večer dřív spát, ať se to netočí dokola.']);
I('alarm', 'budik|jak nastavit budik|pripomen mi|pripominka|upozorneni|notifikace', ['Upozornění posílat neumím, jsem jen webová aplikace. Nastav si budík v telefonu, ukážu ti jak.'], { open: 'alarm-help' });

// --- voda ---
I('how_much_water', 'kolik vody|kolik pit|kolik vody denne|kolik litru vody|kolik mam vypit', ['Kolem 2 litrů, víc když trénuješ nebo je horko. Moč světlá, ne tmavá.', 'Dva litry je dobrý základ. Láhev na stůl, ať ji vidíš.']);
I('water_taste', 'voda mi nechutna|nebavi me pit vodu|nemam rad vodu|nesnasim vodu', ['Citron, máta, okurka. Nebo neslazený čaj, počítá se taky.', 'Pij po douškách, každou hodinu. Ne litr najednou.']);
I('coffee', 'pocita se kafe|pocita se kava|muzu kafe|kafe|kava|kolik kafe', ['Káva se do vody moc nepočítá. Jedna dvě denně jsou v pohodě, ne po 15:00.', 'Kafe ano, ale nejdřív sklenice vody.']);
I('energy_drink', 'energetak|energy drink|monster|red bull|energetaky', ['Energeťák je půjčka na zítřek. S úrokem.', 'Radši spánek a voda. Jestli musíš, max jeden a dopoledne.']);
I('soda', 'kofola|cola|sladke piti|limonada|pocita se kofola', ['Kofola je cukr. 0,5 l má skoro 40 g. Voda je lepší.', 'Dej si ji, ale do vody se nepočítá.']);

// --- trénink ---
I('which_workout', 'jaky trenink|co mam cvicit|co dneska cvicit|jaky cviky|co cvicit|trenink na dnes', ['Kliky, dřepy, plank. Tři kola po deseti, plank 30 vteřin. Hotovo za 15 minut.', 'Dneska nohy: dřepy, výpady, lýtka. Zítra horní polovina.', 'Celé tělo: 3× (10 kliků, 15 dřepů, 10 výpadů, 30 s plank).']);
I('home_workout', 'cviceni doma|doma bez vybaveni|nemam posilovnu|bez cinek|cvicit doma', ['Kliky, dřepy, výpady, plank, shyby na futrech, když máš hrazdu. Víc nepotřebuješ.', 'Doma: 4 kola po 40 sekundách práce a 20 pauzy. Kliky, dřepy, horolezec, plank.']);
I('pushups', 'kolik kliku|kliky|jak delat kliky|neumim kliky|kolik mam delat kliku', ['Kolik zvládneš v dobré technice, minus dva. Tři série. Každý týden o jeden víc.', 'Neumíš? Začni o stůl nebo na kolenou. Za měsíc dáš normální.']);
I('sore', 'boli me svaly|mam svalovku|svalovka|vsechno me boli', ['Svalovka znamená, že to něco udělalo. Lehký pohyb a protažení pomůže víc než ležení.', 'Bílkoviny, voda, spánek. Za dva dny bude líp.']);
I('how_often', 'kolikrat tydne cvicit|jak casto cvicit|kolikrat do posilovny|kolik treninku tydne', ['3 až 4 silové tréninky týdně stačí. Mezi nimi odpočinek nebo procházka.', 'Pravidelně třikrát týdně porazí jednou týdně do úmoru.']);
I('build_muscle', 'nabrat svaly|jak nabrat|chci svaly|chci byt silny|jak priberu svaly|objem', ['Silový trénink 3× týdně, dost bílkovin (1,6–2 g na kg), lehký přebytek kalorií a spánek.', 'Jez o trochu víc, než spálíš. Spočítám ti to v kalkulačce.'], { chips: [act('Kalkulačka', 'calc')] });
I('lose_fat', 'zhubnout bricho|jak zhubnout|chci zhubnout|jak shodit|hubnuti|spalit tuk', ['Bříško nezhubneš cvičením na břicho. Lehký deficit, bílkoviny, pohyb, spánek.', 'Mírný deficit, ne hladovka. Spočítej si cíl v kalkulačce.'], { chips: [act('Kalkulačka', 'calc')] });
I('fast_lose', 'zhubnout rychle|zhubnout za tyden|rychle zhubnout|hladovka|nejist|nebudu jist|dieta 1000 kcal', ['Ne. Hladovka bere svaly, energii i náladu. Max zhruba půl kila týdně.', 'Rychlé hubnutí se rychle vrací. Mírný deficit a trpělivost.'], { chips: [act('Kalkulačka', 'calc')] });
I('running', 'beh|behani|jak zacit behat|kolik behat|chci behat|bezet', ['Začni střídáním: minuta běh, dvě chůze, 20 minut. Každý týden víc běhu.', 'Pomalu. Když nemůžeš mluvit, běžíš moc rychle.']);
I('stretch', 'protahovani|jak se protahnout|strecink|protazeni|jsem ztuhly', ['Po tréninku 5 minut: stehna, lýtka, hrudník, záda. Každý cvik 30 vteřin.', 'Ráno 3 minuty protažení dělá zázraky na celý den.']);
I('warmup', 'rozcvicka|jak se rozcvicit|rozcvicit', ['Pět minut: krouživé pohyby, poskoky, pár lehkých dřepů a kliků. Pak teprve váhy.', 'Bez rozcvičky to bolí dvakrát. Jednou teď, jednou zítra.']);
I('injury', 'zranil jsem se|zranila jsem se|natahl jsem sval|podvrtnul jsem kotnik|zraneni', ['Stop trénink na tu část. Led, klid, a když to otéká nebo nepřestává, doktor.', 'Zranění se neléčí trénováním přes bolest. Zapni těžký den, jestli je to vážné.']);
I('first_gym', 'poprve do posilovny|bojim se posilovny|co delat v posilovne|zacatecnik posilovna', ['Nikdo tě nesleduje, všichni řeší sebe. Začni stroji, lehce, technika první.', 'Plán: dřep, tlak na prsa, přítahy, tlak nad hlavu. 3×10. To stačí.']);
I('abs', 'sixpack|jak mit sixpack|bricho|bricháky|posilovani bricha', ['Sixpack se dělá v kuchyni. Břicho máš, jen je pod tukem.', 'Plank a zvedání nohou, ale hlavně jídlo a spánek.']);
I('rest_day', 'den volna|odpocinkovy den|muzu dneska necvicit|potrebuju pauzu od cviceni|regenerace', ['Odpočinek patří k tréninku. Procházka se počítá.', 'Jasně. Svaly rostou v odpočinku. Jen ať to není pět dní v řadě.']);
I('plan', 'trenink plan|treninkovy plan|udelej mi plan|plan na tyden', ['Po: horní polovina. St: nohy. Pá: celé tělo. Mezi tím procházky. Jednoduché, funguje.', 'Tři dny silově, dva dny chůze nebo běh, dva odpočinek.']);
I('steps', 'kolik kroku|kroky|10000 kroku|kolik chodit', ['Kolem 8 až 10 tisíc kroků denně. Procházka po jídle je nejjednodušší způsob.', 'Každý krok se počítá. Hlavně ty po večeři.']);
I('creatine', 'kreatin|mam brat kreatin|je kreatin bezpecny|suplementy|doplnky stravy', ['Kreatin je nejprobádanější doplněk, 3–5 g denně. Ale pod 18 se poraď s rodiči nebo doktorem.', 'Doplňky jsou až poslední procento. Jídlo, spánek, trénink jsou těch prvních 99.']);

// --- jídlo ---
I('what_eat', 'co mam jist|co jist|co si dat|co sníst|nevim co jist|poradis jidlo', ['Bílkovina, příloha, zelenina. Kuře s rýží a salát. Nuda, ale funguje.', (v) => `Chybí ti ${v.pleft} g bílkovin. Tvaroh, skyr, kuře nebo vejce.`]);
I('breakfast', 'co snidat|snidane|co k snidani|co mam snidat|nesnidam', ['Ovesná kaše s mlékem nebo vejce s chlebem. Bílkovina od rána drží hlad dál.', 'Nesnídáš? Aspoň skyr nebo banán. Ve škole se pak líp myslí.']);
I('lunch', 'co k obedu|co na obed|obed|co dat k obedu', ['Normální teplé jídlo. Maso, příloha, něco zeleného.', 'Obědvej pořádně, odpoledne pak nebudeš vyjídat lednici.']);
I('dinner', 'co k veceri|co na vecer|vecere|co vecer jist|co mam vecerit', ['Něco s bílkovinou: tvaroh, vejce, kuře. Chybí ti {pleft} g.', 'Lehčí, ale ne nic. A ne dvě hodiny před spaním.']);
I('hungry', 'mam hlad|mam hlad jak vlk|jsem hladovy|jsem hladova|hlad|umiram hlady', ['Tak se najez. Pořádně, ne chipsy. Pak mi napiš, co to bylo.', 'Dobře. Bílkovina k tomu, ať to vydrží.']);
I('not_hungry', 'nemam hlad|nechce se mi jist|nemuzu jist|nejim', ['Aspoň něco malého: skyr, banán, mléko. Bez jídla to nepůjde.', (v) => `Máš ${v.kcal} kcal z ${v.tkcal}. Zkus něco tekutého, třeba shake s mlékem.`]);
I('ate_too_much', 'snedl jsem moc|prejedl jsem se|prejedla jsem se|snedla jsem moc|jsem preplneny|prezral jsem se', ['Stává se. Jeden den nic nezničí. Zítra normálně, žádné hladovění.', 'Jdi se projít. A bez výčitek.']);
I('sweets', 'sladkosti|chce se mi sladky|cokolada|mam chut na sladke|bonbony|dort', ['Dej si, ale po jídle a kousek. Ne celé balení u mobilu.', 'Chuť na sladké je často žízeň nebo únava. Napij se a počkej 10 minut.']);
I('fast_food', 'mekac|mcdonald|kfc|burger king|fast food|bageta z benzinky|kebab', ['Občas je to v pohodě. Zapiš to a jedeme dál.', 'Jednou za čas nevadí. Dej si k tomu vodu, ne kolu.']);
I('snack', 'zdrava svacina|co na svacinu|svacina|zdravy snack|co si dat mezi jidly', ['Skyr, ořechy, ovoce, tvaroh s ovocem. Nebo rohlík se šunkou.', 'Banán a hrst ořechů. Hotovo.']);
I('veggie', 'jsem vegetarian|nejim maso|vegetarianska|vegan|bez masa', ['Bílkoviny pak z vajec, tvarohu, skyru, luštěnin a sýrů. Jde to.', 'V pohodě. Hlídej si bílkoviny, ty se bez masa ztrácí nejdřív.']);
I('cheat_day', 'cheat day|cheat meal|dneska cheatuju|den bez diety', ['Cheat meal ano, cheat den ne. Jedno jídlo a zpátky.', 'Užij si to. Zítra normálně.']);
I('alcohol', 'pivo|alkohol|chlast|muzu pivo|panak|party', ['Alkohol kazí spánek i regeneraci. A pod 18 vůbec ne.', 'Pivo má kolem 190 kcal na půllitr. A ráno to poznáš.']);
I('smoking', 'koureni|kourim|cigareta|vejpovani|vape|vapovat|zapalim si', ['Tohle ti návyky nepřidá. Když chceš přestat, dej si to jako návyk „bez cigarety“.', 'Plíce budeš potřebovat na běhání. Zvaž to.']);
I('sugar', 'cukr|kolik cukru|je cukr spatny|bez cukru', ['Cukr není jed, ale snadno se ho sní moc. Hlavně v pití.', 'Méně slazeného pití je nejjednodušší výhra.']);
I('food_add_help', 'jak pridat jidlo|jak zapsat jidlo|pridat jidlo|zapsat jidlo|chci pridat jidlo|jidlo pridat', ['Napiš mi třeba „snědl jsem 2 vejce“ a zapíšu to. Nebo otevři přidání jídla.'], { chips: [act('+ Přidat jídlo', 'add-meal'), say('Příklad', 'snědl jsem 2 vejce')] });

// --- kcal a bílkoviny ---
I('kcal_need', 'kolik kalorii|kolik kcal mam jist|kolik mam jist kalorii|kolik kcal potrebuju|muj prijem|kolik mam mit kalorii', ['Spočítám ti to podle výšky, váhy a pohybu.'], { open: 'calc' });
I('protein_need', 'kolik bilkovin|kolik bilkovin potrebuju|kolik proteinu|kolik mam jist bilkovin|bilkoviny denne', ['Zhruba 1,6 až 2 g na kilo váhy. Přesně ti to spočítám.'], { open: 'calc' });
I('calc_open', 'kalkulacka|kalkulacku|otevri kalkulacku|spocitej mi kalorie|spocitej kalorie|vypocet kalorii|nastav cile|zmenit cil|zmenit cile|muj cil', ['Otevírám kalkulačku.'], { open: 'calc' });
I('high_protein', 'co ma hodne bilkovin|kde jsou bilkoviny|zdroj bilkovin|bilkovinne jidlo|kde vzit bilkoviny', ['Tvaroh (30 g v 250 g), skyr, kuřecí prsa, tuňák, vejce, cottage, eidam.', 'Nejlevnější bílkovina: tvaroh a vejce. Nejrychlejší: skyr.']);
I('protein_powder', 'je dobry protein|mam pit protein|proteinovy prasek|protein shake|je protein nutny', ['Není nutný, je pohodlný. Když nedáš bílkoviny z jídla, shake pomůže.', 'Protein je jen jídlo v prášku. Žádný zázrak, žádné nebezpečí.']);
I('food_today', 'kolik jsem snedl|kolik mam kalorii|kolik mam kcal|kolik jsem dneska snedl|kolik mam bilkovin|kolik jsem snedla|jak jsem na tom s jidlem|kolik mi chybi bilkovin|kolik mi chybi kalorii|kolik zbyva kcal', [
  (v) => `Dnes ${v.kcal} z ${v.tkcal} kcal a ${v.prot} z ${v.tprot} g bílkovin. ` + (v.pleftN > 0 ? `Chybí ${v.pleft} g bílkovin.` : 'Bílkoviny splněné.')]);
I('what_kcal', 'co jsou kalorie|co je kcal|co jsou kcal|proc pocitat kalorie', ['Kalorie je energie z jídla. Víc než spálíš, přibíráš. Míň, hubneš. To je celé.', 'Energie. Nepočítej je do posledního rohlíku, stačí zhruba.']);
I('counting', 'jak pocitat kalorie|musim pocitat kalorie|je nutne pocitat|vazit jidlo', ['Nemusíš přesně. Zapisuj zhruba, z obalu nebo ze seznamu. Důležitý je trend.', 'Stačí odhad. Tvoje cíle jsou {tkcal} kcal a {tprot} g bílkovin.']);
I('macros', 'makra|makroziviny|sacharidy|tuky|kolik sacharidu|kolik tuku', ['Hlídej hlavně kalorie a bílkoviny. Sacharidy a tuky si zbytek rozdělí.', 'Bílkoviny 1,6–2 g/kg, tuky aspoň 0,8 g/kg, zbytek sacharidy.']);
I('weight_track', 'kolik vazim|vazeni|jak casto se vazit|vaha|pribral jsem|pribrala jsem|zhubl jsem|zhubla jsem', ['Važ se ráno, po záchodě, stejné podmínky. A sleduj týdenní průměr, ne den.', 'Váha skáče o kilo denně kvůli vodě. Neřeš jeden den.']);

// --- série ---
I('streak', 'jaka je serie|kolik mam serii|moje serie|serie|kolik dni v rade|jak dlouhou mam serii|streak|kolik dni', [
  (v) => (v.streakN === 0 ? 'Série je teď 0. Dneska ji můžeš začít: stačí ' + v.left + '.' : `Série ${v.days}. ` + (v.leftN > 0 ? `Dneska ještě ${v.left}.` : 'Dnešek se počítá.'))]);
I('best_streak', 'nejdelsi serie|muj rekord|rekord|nejlepsi serie|nejvic dni', [(v) => `Nejdelší série ${v.bestDays}. Teď ${v.days}.` + (v.streakN >= v.bestN && v.bestN > 0 ? ' Jsi na rekordu.' : '')]);
I('lost_streak', 'ztratil jsem serii|prisel jsem o serii|prisla jsem o serii|serie je pryc|rozbil jsem serii|vynulovala se serie', ['Série padla, zvyk zůstal. Začni novou dneska.', 'Bolí to. Ale druhá série se staví rychleji, víš už jak.']);
I('streak_how', 'jak funguje serie|kdy se den pocita|co je serie|jak se pocita serie|kolik musim splnit', [(v) => `Den se počítá, když splníš aspoň ${v.need} z ${v.total} návyků. Těžký den sérii nepřeruší. Den začíná ve 4:00.`]);

// --- co zbývá ---
I('left', 'co mi zbyva|co zbyva|co jeste|co mam jeste|co mi chybi|co mam udelat|kolik chybi|kolik mi chybi|co jeste nemam|zbyva', [
  (v) => (v.heavy ? 'Dneska máš těžký den. Nic nemusíš.' : v.leftN > 0 ? `Do série chybí ${v.left}. Zbývá: ${v.missing}.` : v.missingN ? `Den se počítá. Navíc můžeš: ${v.missing}.` : 'Všechno hotové. Odpočívej.')]);
I('is_done', 'mam hotovo|je den splneny|pocita se den|mam splneno|splnil jsem den|mam to', [(v) => (v.reached ? 'Ano, dnešek se počítá. Série ' + v.days + '.' : `Ještě ne. Chybí ${v.left}.`)]);
I('list_habits', 'jake mam navyky|moje navyky|seznam navyku|ukaz navyky|navyky', [(v) => `Tvoje návyky: ${v.allHabits}. Hotovo ${v.done} z ${v.total}.`]);
I('done_all', 'splnil jsem vsechno|mam vsechno|vsechno hotovo|udelal jsem vsechno|splnila jsem vsechno', ['Tak to odškrtej v kartě, ať vím co. Nebo mi napiš, co přesně jsi udělal.', 'Výborně. Klepni na návyky dole, ať se to zapíše.']);
I('habit_hint', 'jak odskrtnout|jak splnit navyk|jak oznacit navyk|odskrtnout navyk', ['Klepni na návyk v kartě dole. Nebo mi napiš třeba „splnil jsem cvičení“.'], { chips: [say('Příklad', 'splnil jsem cvičení')] });

// --- těžký den ---
I('heavy_on', 'tezky den|zapni tezky den|dneska tezky den|mam tezky den|dneska nemuzu|dneska nic|omluvenka|omluv me', [], { act: 'heavy_on' });
I('heavy_off', 'zrus tezky den|vypni tezky den|uz to neni tezky den|neni tezky den|zrusit tezky den', [], { act: 'heavy_off' });
I('heavy_what', 'co je tezky den|jak funguje tezky den|k cemu je tezky den', ['Těžký den chrání sérii, když je opravdu zle: nemoc, pohřeb, rodina. Ne na lenost.', 'Pojistka. Když fakt nejde, série nespadne. Používej poctivě.']);
I('family', 'pohreb|umrel mi|umrela mi|nemocny clen rodiny|rodina ma problem|nemocnice', ['To je mi moc líto. Dneska je těžký den, nic neřeš. Buď s nimi.'], { act: 'heavy_on_silent' });

// --- nastavení ---
I('settings', 'nastaveni|otevri nastaveni|kde je nastaveni|nastav', ['Otevírám nastavení.'], { tab: 'settings' });
I('rename', 'zmenit jmeno|jak zmenit jmeno|rikej mi|prejmenovat me|jmenuju se jinak', ['Jméno změníš v Nastavení nahoře.'], { chips: [go('Nastavení', 'settings')] });
I('add_habit', 'pridat navyk|novy navyk|jak pridat navyk|chci novy navyk|pridej navyk', ['V Nastavení pod návyky je „Nový návyk“. Max 20, ale méně je víc.'], { chips: [go('Nastavení', 'settings')] });
I('del_habit', 'smazat navyk|odebrat navyk|jak smazat navyk|zrusit navyk', ['V Nastavení klepni na × vedle návyku. Jde to vrátit hned po smazání.'], { chips: [go('Nastavení', 'settings')] });
I('background', 'zmenit pozadi|pozadi|jine pozadi|tapeta', ['Pozadí se samo mění podle času. V Nastavení si můžeš jedno zamknout.'], { chips: [go('Nastavení', 'settings')] });
I('quiet', 'klidne hodiny|skolni rezim|nerus me ve skole|klidny rezim|jsem ve skole', ['V Nastavení zapni „Škola / klidné hodiny“. V tu dobu tě nehoním.'], { chips: [go('Nastavení', 'settings')] });
I('reminders', 'pripominky|vypni pripominky|zapni pripominky|nechci pripominky', ['Připomínky při otevření vypneš nebo zapneš v Nastavení.'], { chips: [go('Nastavení', 'settings')] });
I('threshold', 'hranice dne|kolik navyku na den|zmenit hranici|procenta|kolik procent', [(v) => `Den se teď počítá od ${v.need} z ${v.total}. Změníš to v Nastavení posuvníkem.`], { chips: [go('Nastavení', 'settings')] });
I('targets_info', 'jake mam cile|muj cil kalorii|cil bilkovin|denni cile', [(v) => `Cíle: ${v.tkcal} kcal a ${v.tprot} g bílkovin. Přepočítáš je v kalkulačce.`], { chips: [act('Kalkulačka', 'calc')] });

// --- záloha ---
I('backup', 'zaloha|zalohovat|udelej zalohu|ulozit zalohu|jak zalohovat|zalohuj', ['Zálohu uložíš v Nastavení dole. Dělej ji jednou týdně, data jsou jen v tomhle telefonu.'], { chips: [act('Uložit zálohu', 'export'), go('Nastavení', 'settings')] });
I('restore', 'obnovit|obnovit zalohu|nahrat zalohu|ztratil jsem data|ztratila jsem data|zmizela data', ['V Nastavení zvol „Obnovit zálohu“ a vyber soubor. Bez zálohy to bohužel nejde.'], { chips: [go('Nastavení', 'settings')] });
I('new_phone', 'novy telefon|prenest data|jiny telefon|prechod na novy mobil', ['Ve starém telefonu ulož zálohu, pošli si soubor a v novém dej „Obnovit zálohu“.'], { chips: [go('Nastavení', 'settings')] });
I('wipe', 'smazat vse|smaz vsechno|zacit znovu|reset|vymazat data', ['Smazat vše je v Nastavení úplně dole. Ptám se dvakrát, ať to neuděláš omylem.'], { chips: [go('Nastavení', 'settings')] });
I('privacy', 'kde jsou data|kam jdou data|sledujes me|posilas data|soukromi|je to bezpecne', ['Všechno je jen v tomhle telefonu. Nic nikam neposílám, ani neumím.', 'Data neodchází. Žádný server, žádný účet.']);

// --- nápověda ---
I('help', 'pomoc|help|napoveda|co umis|co vsechno umis|co s tebou|jak te pouzivat|navod', ['Umím odškrtnout návyk („splnil jsem cvičení“), zapsat jídlo („snědl jsem 2 vejce“), říct sérii a co zbývá, zapnout těžký den a spočítat kcal. A trochu mluvit.'], { chips: [say('Co mi zbývá?'), say('Snědl jsem 2 vejce'), act('Kalkulačka', 'calc')] });
I('how_works', 'jak to funguje|jak funguje aplikace|co je odka|co je hayes|o cem to je', ['Odškrtáváš návyky, zapisuješ jídlo, já hlídám sérii. Den se počítá od určité hranice.', 'Návyky, jídlo, série. A já, unavená trenérka.']);
I('install', 'jak nainstalovat|instalace|pridat na plochu|stahnout aplikaci|jak stahnout', ['V Chrome menu ⋮ a „Přidat na plochu“. Na iPhonu Safari, Sdílet, „Přidat na plochu“.']);
I('offline', 'funguje offline|bez internetu|potrebuju internet|offline', ['Funguju i bez internetu. Všechno je v telefonu.']);
I('free', 'je to zdarma|stoji to neco|kolik to stoji|platim|predplatne', ['Zdarma. Bez reklam, bez účtu. Jen ty a já.']);
I('features', 'muzes mi poslat upozorneni|umis notifikace|umis mluvit|slysis me|umis hlas', ['Upozornění ani hlas neumím, jsem jednoduchá verze. Proto budík v telefonu.'], { open: 'alarm-help' });

// --- kdo jsi ---
I('who', 'kdo jsi|co jsi|kdo jsi ty|predstav se|jak se jmenujes|kdo je aizawa|kdo je hayes', ['Hayes. Tvoje trenérka návyků. Unavená, ale nepovolím.', 'Jsem Hayes. Hlídám ti sérii a jídlo. A občas tě přemlouvám.']);
I('are_ai', 'jsi ai|jsi umela inteligence|jsi chatgpt|jsi robot|jsi bot|jsi skutecny', ['Ne. Mám jen předem napsané odpovědi. Žádná umělá inteligence, žádný internet.', 'Bot? Spíš krabice s radami. Ale dobrými.']);
I('are_human', 'jsi clovek|jsi zivy|existujes|jsi opravdovy', ['Ne tak úplně. Ale moje rady jsou opravdové.']);
I('age', 'kolik ti je|jak jsi stary|kolik mas let|tvuj vek', ['Dost na to, abych byla unavená. Málo na to, abych to vzdal.']);
I('where_from', 'odkud jsi|kde bydlis|kde zijes|odkud pochazis', ['Z tvého telefonu. Nájem neplatím.']);
I('girlfriend', 'mas holku|mas pritelkyni|mas zenu|jsi zadany', ['Mám tvoje návyky. Na víc nemám čas.']);
I('likes', 'co mas rad|co te bavi|tvoje oblibene jidlo|tvuj konicek|co delas rad', ['Odškrtnuté návyky. A ticho.', 'Spánek. Teoreticky.']);
I('why_name', 'proc aizawa|proc se jmenujes aizawa|odkud je jmeno', ['Unavený učitel z anime, který nikdy nepovolí. Sedí to.']);
I('creator', 'kdo te udelal|kdo te naprogramoval|kdo je autor|kdo to vytvoril', ['Udělal mě kamarád pro kamarády. Zdarma.']);

// --- komplimenty ---
I('compliment', 'jsi super|jsi skvely|jsi nejlepsi|jsi borec|jsi dobrej|seš dobrej|jsi top|dobra prace', ['Díky. Ale ty jsi ten, kdo odškrtává.', 'Vím. Teď ty.', 'Hm. Díky. Nepovol.']);
I('love', 'mam te rad|mam te rada|miluju te|mam te moc rad|jsi muj oblibeny', ['Taky na tobě záleží. Proto tě honím.', 'Hezké. Ukaž to vodou.']);
I('funny', 'jsi vtipny|jsi vtipnej|bavis me|smeju se', ['Snažím se. Moc ne, ale snažím.']);
I('good_app', 'dobra aplikace|super aplikace|libi se mi to|je to super|bomba aplikace', ['Rád slyším. Pošli ji kamarádovi, ať máš s kým soutěžit.']);
I('smart', 'jsi chytry|jsi chytrej|vis vsechno|jsi genius', ['Vím hlavně o návycích a jídle. Zbytek nechám tobě.']);
I('kind', 'jsi hodny|jsi mily|jsi laskavy|jsi zlaty', ['Nejsem hodný. Jsem důsledný. Ale děkuju.']);

// --- urážky ---
I('insult_dumb', 'jsi blbej|jsi blby|jsi hloupy|jsi debil|debile|idiot|jsi idiot|kreten|jsi tupy|jsi kokot|kokote', ['Možná. Ale návyky za tebe stejně neodškrtnu.', 'Klidně. Série {days} mluví za sebe.', 'Zapsáno. Tak a teď jedeme dál.']);
I('shut_up', 'drz hubu|sklapni|bud zticha|mlc|zavri hubu|nemluv', ['Dobře. Mlčím. Návyky ne.', 'Ticho. Ale pořád tu jsem.']);
I('useless', 'jsi k nicemu|jsi zbytecny|nic neumis|jsi na nic|k cemu jsi', ['Umím odškrtnout návyk, zapsat jídlo a spočítat kcal. Zkus mi napsat „pomoc“.'], { chips: [say('Pomoc')] });
I('hate', 'nenavidim te|nesnasim te|jdi do haje|jdi do prdele|vypadni|smaz se', ['Dobře. Já tě nenávidět nebudu. Zítra tu jsem zas.', 'Rozumím. Špatný den? Těžký den existuje.']);
I('annoying', 'otravujes|jsi otravny|stves me|nech me byt|nech me', ['Otravuju, protože mi záleží. Až budeš hotový, dám pokoj.', 'Dobře. Nechám tě. Ale ne návyky.']);
I('boring', 'jsi nudny|jsi nudnej|nebavis me|nuda s tebou', ['Disciplína je nudná. Výsledky ne.']);
I('swear', 'kurva|do prdele|piča|pica|hovno|sracka|krucinal|do haje', ['Chápu, že je toho hodně. Nadechni se.', 'Silná slova. Dej je do kliků.']);

// --- ostatní témata ---
I('time', 'kolik je hodin|kolik je|cas|jaky je cas|hodiny', [(v) => `Je ${v.time}. ` + (v.hour >= 22 || v.hour < 4 ? 'Čas spát.' : v.leftN > 0 ? `Do série chybí ${v.left}.` : 'Dnešek máš.')]);
I('date', 'jaky je dnes den|kolikateho je|datum|jaky je den|co je dneska', [(v) => `Dnes je ${v.date}.`]);
I('weather', 'jake je pocasi|pocasi|bude prset|je venku zima|bude hezky', ['Počasí nevidím, nemám internet. Ale procházka jde v každém.', 'Nevím. Vezmi bundu a jdi.']);
I('music', 'pust hudbu|hudba|co poslouchat|playlist|doporuc pisnicku', ['Hudbu pustit neumím. Na trénink cokoliv rychlého, na učení bez textu.']);
I('games', 'hraju hry|hrani her|pocitacove hry|gaming|hry', ['Hry jsou v pohodě, až po návycích. Odměna, ne útěk.', 'Dohodneme se: nejdřív {left}, pak hraj.']);
I('phone_addict', 'jsem zavisly na mobilu|porad jsem na mobilu|moc casu na mobilu|tiktok|instagram|scrolluju|scrollovani', ['Mobil do jiné místnosti na hodinu. Šedý displej pomáhá taky.', 'Každé scrollování je půjčka od spánku. Večer mobil mimo postel.']);
I('social', 'socialni site|reels|youtube shorts|shortky', ['Krátká videa vyžírají pozornost. Dej si limit v telefonu.']);
I('meditation_how', 'jak meditovat|meditace|nevim jak meditovat|jak na meditaci', ['Sedni, zavři oči, počítej nádechy do deseti a znovu. Když utečeš, vrať se. Pět minut stačí.', 'Aplikace nepotřebuješ. Dech a pět minut ticha.']);
I('breathing', 'dychaci cviceni|jak dychat|dech|uklidni me', ['Nádech nosem 4 vteřiny, zadržet 4, výdech 6. Opakuj pětkrát.']);
I('reading', 'co cist|doporuc knihu|jakou knihu|kniha|ctu|nebavi me cist', ['Atomové návyky od Jamese Cleara. Krátké kapitoly, sedí to sem.', 'Cokoliv, co tě baví. Deset stránek denně je za rok 12 knih.']);
I('journal', 'denik|psat denik|jak premyslet|premysleni|reflexe', ['Večer tři věty: co se povedlo, co ne, co zítra. To je celé přemýšlení.', 'Papír a tužka, pět minut. Hlava se vyčistí.']);
I('gratitude', 'vdecnost|za co byt vdecny|jsem vdecny|jsem vdecna', ['Tři věci denně, za které jsi rád. Mění to pohled víc, než čekáš.']);
I('morning_routine', 'ranni rutina|co delat rano|jak zacit den|ranni rezim', ['Voda, protažení nebo kliky, snídaně, až pak mobil.', 'Postel ustlat, sklenice vody, pět minut pohybu. Den začne dobře sám.']);
I('evening_routine', 'vecerni rutina|co delat vecer|jak zakoncit den|vecerni rezim', ['Odškrtnout, připravit věci na zítra, mobil mimo postel, číst.', 'Hodinu před spaním bez obrazovky. Zkus týden.']);
I('cold_shower', 'studena sprcha|otuzovani|ledova voda|otuzovat', ['Začni třiceti vteřinami studené na konci sprchy. Probudí líp než kafe.']);
I('posture', 'drzeni tela|hrbim se|boli me za krkem|sedim cely den', ['Každou hodinu vstaň a protáhni se. Obrazovku do výšky očí.']);
I('screen_time', 'cas u obrazovky|screen time|kolik hodin na mobilu', ['Podívej se v nastavení telefonu na čas u obrazovky. Pak si dej limit o hodinu nižší.']);
I('pomodoro', 'pomodoro|technika pomodoro|25 minut', ['25 minut práce, 5 pauza, po čtyřech kolech delší pauza. Telefon pryč.']);
I('goals', 'jak si dat cil|cile|muj cil|chci neco zmenit|novorocni predsevzeti|predsevzeti', ['Cíl je směr, návyk je cesta. Vyber jeden malý návyk, který k cíli vede.', 'Předsevzetí padají v únoru. Návyky ne, když jsou malé.']);
I('new_year', 'novy rok|silvestr|na novy rok|predsevzeti na novy rok', ['Nečekej na leden. Série začatá v prosinci je v lednu už rozjetá.']);
I('christmas', 'vanoce|stedry den|darky|cukrovi|o vanocich', ['Vánoce jsou na odpočinek. Těžký den si zapni, když je rodina. Cukroví zapiš, jestli chceš.', 'Krásné svátky. Procházka po obědě je tradice, kterou bych zavedl.']);
I('birthday', 'mam narozeniny|narozeniny|dneska mam narozky|narozky', ['Všechno nejlepší. Dneska si dej dort a nevyčítej si nic.', 'Gratuluju. Dárek ode mě: dneska tě nehoním.']);
I('weekend', 'vikend|je vikend|sobota|nedele|o vikendu', ['Víkend se počítá taky. Jen pomaleji.', 'Volno od školy, ne od návyků.']);
I('monday', 'pondeli|nesnasim pondeli|zase pondeli', ['Pondělí je jen den. Návyky jsou stejné.']);
I('friday', 'patek|konecne patek|je patek', ['Pátek. Splň to odpoledne, ať máš večer volný.']);
I('holiday', 'prazdniny|dovolena|jedu na dovolenou|na hory|k mori', ['Na dovolené stačí menší verze: procházka, voda, čtení. Série nemusí padnout.']);
I('friends', 'kamaradi|kamosi|nemam kamarady|pohadal jsem se s kamosem', ['Pozvi někoho ven. Procházka ve dvou se počítá dvakrát. Teda jednou, ale je lepší.', 'Kamarádství potřebuje čas jako návyky. Napiš první.']);
I('crush', 'libi se mi holka|libi se mi kluk|zamiloval jsem se|zamilovala jsem se|mam crush|jak ji oslovit', ['Mluv s ní normálně, jako s kamarádkou. A starej se o sebe, sebevědomí se trénuje.', 'Buď sám sebou. Nejhorší je nic nezkusit.']);
I('confidence', 'nemam sebevedomi|jak ziskat sebevedomi|sebevedomi|stydim se', ['Sebevědomí jsou dodržené sliby sobě. Každý odškrtnutý návyk je jeden.', 'Dělej věci, ze kterých máš strach, po malých kouscích.']);
I('body_image', 'jsem tlusty|jsem tlusta|jsem hubeny|jsem hubena|nelibim se sam sobe|nelibim se sama sobe|jsem skared', ['Tělo se dá změnit pomalu a zdravě. Ale nejdřív na sebe nebuď zlý.', 'Spočítáme si cíl rozumně. Žádné extrémy.'], { chips: [act('Kalkulačka', 'calc')] });
I('money', 'nemam penize|penize|kapesne|jak usetrit', ['Tvaroh a vejce jsou levné bílkoviny. Posilovna doma je zdarma.']);
I('work', 'prace|brigada|mam brigadu|pracuju', ['Brigáda je taky výkon. Těžký den, když je směna dlouhá.']);
I('dog', 'pes|venceni psa|mam psa|jdu venčit', ['Venčení psa je procházka. Odškrtni.']);
I('weather_cold', 'je zima|mrzne|snezi|sněží', ['Zima není výmluva. Bunda a jdi. Nebo cvič doma.']);
I('rain', 'prsi|je hnusne|venku leje', ['Prší? Cvič doma. Kliky nejsou závislé na počasí.']);
I('hot', 'je vedro|horko|je teplo', ['V horku pij víc, klidně tři litry. Trénuj ráno nebo večer.']);
I('compete', 'soutez|vyzva|dej mi vyzvu|challenge', ['Výzva: 7 dní v řadě všechny návyky. Bez těžkého dne.', 'Dneska 50 kliků po kouskách. Do večera.']);
I('fact', 'rekni mi neco zajimaveho|zajimavost|fun fact|vis ze', ['Zvyk se tvoří v průměru 66 dní. Ne 21.', 'Spánek pod 6 hodin snižuje sílu i náladu víc, než si myslíš.', 'Mozek je z 75 % voda. Napij se.']);
I('quote', 'citat|rekni citat|moudro|nejaka moudrost', ['„Jsme to, co opakovaně děláme.“ Aristotelés. Nebo Durant, záleží, koho se ptáš.', '„Nepřerušuj řetěz.“ Jerry Seinfeld.']);
I('advice', 'rada|dej mi radu|poradit|potrebuju radu|co mi poradis', ['Spi, pij, hýbej se, jez bílkoviny. Devadesát procent problémů je tady.', 'Dělej malé věci každý den. To je celé.']);
I('life', 'smysl zivota|co je smysl|proc zijem|o cem je zivot', ['Na to nemám odpověď. Ale den s odškrtnutými návyky má smysl víc než den bez nich.']);
I('future', 'co bude|budoucnost|budu uspesny|dopadne to dobre', ['Nevím. Ale vím, že série {days} je lepší start než nula.']);
I('tick_help_water', 'pil jsem|vypil jsem|pila jsem|vypila jsem', ['Co přesně? Napiš třeba „vypil jsem vodu“ nebo „vypil jsem kofolu“.']);
I('ate_generic', 'snedl jsem|jedl jsem|snedla jsem|jedla jsem|najedl jsem se|najedla jsem se', ['Co to bylo? Napiš třeba „snědl jsem rohlík“.'], { chips: [act('+ Přidat jídlo', 'add-meal')] });
I('undo', 'zpet|vrat to|omylem|spatne|to jsem nechtel|chyba', ['Návyk zrušíš klepnutím na něj v kartě. Jídlo smažeš na záložce Jídlo.'], { chips: [go('Jídlo', 'food')] });

// --- navigace ---
I('open_food', 'otevri jidlo|jidlo|zalozka jidlo|ukaz jidlo|moje jidlo|prehled jidla', ['Otevírám Jídlo.'], { tab: 'food' });
I('open_stats', 'prehled|statistiky|ukaz prehled|kalendar|graf|historie|jak se mi darilo', ['Otevírám Přehled.'], { tab: 'stats' });
I('open_home', 'domu|dnes|hlavni stranka|zpet domu', ['Jsme tady.']);
I('clear_chat', 'smaz chat|vymaz konverzaci|smazat zpravy|vycisti chat', ['Hotovo. Čistý stůl.'], { act: 'clear' });

// --- krátké reakce a nesmysly ---
I('yes', 'ano|jo jo|jasne|jasně|ok|okej|oki|dobre jo|souhlasim|beru|platí|plati|jj', ['Dobře. Tak to udělej.', 'Výborně.', 'Ok.']);
I('no', 'ne|nee|nechci|nikdy|v zadnym pripade|ani nahodou|nn', ['Dobře. Ale návyky to neví.', 'Ne je taky odpověď. Ne na návyky ale ne.']);
I('maybe', 'mozna|nevim|uvidime|hm|hmm|asi jo|asi ne', ['Nevíš? Tak udělej ten nejmenší a uvidíš.', 'Možná znamená ano, jen se ti nechce.']);
I('ping', 'test|zkouska|testuju|funguje to|jsi tu|halo|haloo|je tu nekdo', ['Funguju. Napiš „pomoc“, ať víš, co umím.', 'Jsem tu.']);
I('emoji_heart', 'srdicko|3|<3|♥|srdce', ['Taky tě ráda vidím. Teď návyky.']);
I('sorry', 'promin|omlouvam se|sorry|pardon|sorka', ['V pohodě. Jedeme dál.', 'Nic se neděje.']);
I('wait', 'pockej|moment|chvilku|vydrz|hned', ['Čekám. Jsem v tom dobrý.']);
I('wow', 'wow|paradni|pecka|bomba|husty|hustý|cool|nice', ['Že jo.', 'Hm. Pokračuj.']);
I('bruh', 'bruh|bro|kamo|brasko|vole|ty vole', ['Hm. Návyky, kámo.', 'Ano?']);
I('what', 'co|cože|coze|jak to|cos rikal|nerozumim|nechapu', ['Řekl jsem: odškrtni, co máš. Nebo napiš „pomoc“.', 'Napiš to jinak, nerozumím všemu.']);
I('why', 'proc|a proc|proc ne|proc jo', ['Protože za tebe to nikdo neudělá.', 'Protože ti to za měsíc poděkuje.']);
I('repeat', 'zopakuj|rekni to znovu|co jsi rikal|znovu', [(v) => v.lastReply || 'Ještě jsem nic neřekla.']);
I('good_job_me', 'pochval me|rekni ze jsem dobrej|chci pochvalu|potrebuju pochvalu', [(v) => (v.done > 0 ? `Máš ${v.done} z ${v.total}. To je víc než nic. Dobrá práce.` : 'Pochvala za nic? Odškrtni jeden návyk a pak si o ni řekni znovu.')]);
I('bet', 'vsadime se|sazka|vsadim se ze to nedam|vsadim se', ['Vsadím se, že to dáš. Já nikdy nepřijdu o peníze, žádné nemám.']);
I('secret', 'tajemstvi|rekni mi tajemstvi|mas tajemstvi', ['Tajemství úspěchu: nudné věci každý den. Už to víš.']);
I('fight', 'vyzyvam te|bojuj|souboj|dame si souboj', ['Souboj: ty vs. tvoje včerejší já. Já jsem rozhodčí.']);
I('lie', 'lzes|kecas|neveris mi|to neni pravda', ['Nelžu. Nemám na to fantazii.']);
I('cheat', 'podvadim|odskrtnul jsem i to co jsem nedelal|lhal jsem|falesne odskrtnuti', ['Klamat můžeš mě, ale série je pro tebe. Zruš to a buď poctivý.']);

// ---------- když nerozumím ----------
export const FALLBACK = [
  'Tomu úplně nerozumím. Zkus to jinak, nebo napiš „pomoc“.',
  'Hm. Tohle neznám. Ale znám tvoje návyky: chybí {left}.',
  'Nevím, co na to říct. Vím ale, že {missing_one} pořád čeká.',
  'Tohle mi nic neříká. Jsem jednoduchý, píšu jen to, co umím. Napiš „pomoc“.',
  'Nerozumím, ale poslouchám. Řekni to jednodušeji.',
  'To je mimo moje znalosti. Zkus „co mi zbývá“ nebo „snědl jsem rohlík“.',
  'Na tohle odpověď nemám. Na série ano: {days}.',
  'Nevím. A to je v pořádku. Ty víš, co máš udělat.',
  'Tohle nechápu. Ale jestli jsi to myslel hezky, děkuju.',
  'Zkus jiná slova. Rozumím věcem jako „splnil jsem čtení“ nebo „těžký den“.',
];
const FALLBACK_CHIPS = [say('Co umíš?', 'pomoc'), say('Co mi zbývá?')];

// ---------- proměnné do odpovědí ----------
export function buildVars(state, today, now = new Date(), last = '') {
  const day = L.getDay(state, today);
  const done = L.doneIds(state, today);
  const total = state.habits.length;
  const need = L.needed(state);
  const heavy = !!day.heavy;
  const missingList = state.habits.filter((h) => !done.includes(h.id)).map((h) => h.name);
  const leftN = heavy ? 0 : Math.max(0, need - done.length);
  const streakN = L.currentStreak(state, today);
  const bestN = L.bestStreak(state, today);
  const tot = L.mealTotals(day.meals);
  const tk = Number(state.targets && state.targets.kcal) || 0;
  const tp = Number(state.targets && state.targets.protein) || 0;
  const pleftN = Math.max(0, L.round1(tp - tot.protein));
  const kleftN = Math.max(0, Math.round(tk - tot.kcal));
  const pad = (n) => String(n).padStart(2, '0');
  return {
    name: state.name || '', name_c: state.name ? ', ' + state.name : '',
    done: done.length, total, need, heavy, leftN, left: L.habitsWord(leftN),
    reached: heavy || done.length >= need, allHabits: total > 0 && done.length >= total,
    missing: missingList.join(', ') || 'nic', missingN: missingList.length, missing_one: missingList[0] || 'něco navíc',
    streakN, days: L.daysWord(streakN), bestN, bestDays: L.daysWord(bestN), best: L.daysWord(bestN),
    kcal: L.cz(tot.kcal), prot: L.cz(tot.protein), tkcal: L.cz(tk), tprot: L.cz(tp),
    pleftN, pleft: L.cz(pleftN), kleftN, kleft: L.cz(kleftN),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, hour: now.getHours(),
    date: `${now.getDate()}. ${now.getMonth() + 1}. ${now.getFullYear()}`,
    lastReply: last || '',
  };
}
function fill(text, v) { return String(text).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m)); }
function pickReply(pool, v, rand, last) {
  const texts = pool.map((r) => fill(typeof r === 'function' ? r(v) : r, v));
  const fresh = texts.filter((t) => t !== last);
  const list = fresh.length ? fresh : texts;
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}

// ---------- hledání záměru ----------
const INDEX = INTENTS.map((it) => ({ it, ps: it.phrases.map((p) => ({ p, t: tokens(p) })) }));

/** Najde nejlepší záměr. Vrací {intent, score} nebo null. */
export function matchIntent(text, skip = []) {
  const n = norm(text);
  if (!n) return null;
  const it = tokens(text);
  let best = null;
  for (const { it: intent, ps } of INDEX) {
    if (skip.includes(intent.id)) continue;
    for (const { p, t } of ps) {
      let s;
      if (p === n) s = 2;
      else if (t.length === 1 && t[0].length <= 3) s = it.length === 1 && it[0] === t[0] ? 1.5 : 0;
      else s = phraseScore(t, it);
      if (s <= 0) continue;
      if (!best || s > best.score + 1e-9 || (Math.abs(s - best.score) < 1e-9 && p.length > best.len)) best = { intent, score: s, len: p.length };
    }
  }
  return best && best.score >= 0.8 ? best : null;
}

// ---------- návyky ----------
// Kmeny slov pro výchozí návyky (podle názvu bez diakritiky). Vlastní návyky se hledají podle svého názvu.
const HABIT_STEMS = {
  'ranni cviceni': ['cvic', 'kliky', 'klik', 'rozcvic', 'zacvic', 'sklapov', 'drep'],
  posilovna: ['posil', 'gym', 'fitk', 'fitn', 'zelez', 'trenin', 'odtren'],
  cteni: ['cten', 'cetl', 'precet', 'kniha', 'knih', 'knizk'],
  uceni: ['ucen', 'ucil', 'naucil', 'uceni', 'skol', 'domac', 'ukol'],
  'spanek do 23 00': ['span', 'spal', 'usnul', 'vyspal'],
  'voda 2 l': ['vod', 'litr'],
  prochazka: ['prochaz', 'chuz', 'prosel', 'kroky', 'kroku'],
  meditace: ['medit'],
  'bez mobilu v posteli': [],
  premysleni: ['premysl', 'denik', 'zamysl'],
};
const TICK_VERBS = ['splnil', 'splnen', 'hotov', 'udelal', 'udelan', 'zvladl', 'odskrt', 'zaskrt', 'oznac', 'dal', 'byl', 'vypil',
  'cetl', 'precetl', 'ucil', 'naucil', 'cvicil', 'zacvicil', 'odcvicil', 'meditoval', 'prosel', 'premyslel', 'zapsal', 'odtrenoval'];
const UNTICK_VERBS = ['zrus', 'odznac', 'omylem', 'nesplnil', 'neudelal', 'nezvladl', 'vrat', 'zpet', 'nebyl', 'nedal', 'necetl', 'neucil',
  'necvicil', 'nespal', 'nemeditoval', 'neprosel', 'nepil', 'nevypil', 'nepremyslel', 'odskrtnut omylem'];
const ALL_WORDS = ['vsechno', 'vse', 'vsechny', 'vsecko', 'vsecky'];
const startsAny = (w, list) => list.some((s) => w.startsWith(s));
// Krátká slovesa (dal, byl, pil…) jen přesně nebo s koncovkou -a/-i/-o, aby „další“ nebo „bylo“ nebralo jako akci.
const verbAny = (w, list) => list.some((s) => (s.length <= 4 ? w === s || w === s + 'a' || w === s + 'i' : w.startsWith(s)));

/** Které návyky zpráva zmiňuje (id). */
export function findHabits(state, text) {
  const n = norm(text);
  const words = n.split(' ').filter(Boolean);
  const plain = words.map((w) => (w.length > 4 && w.startsWith('ne') && !w.startsWith('nej') ? w.slice(2) : w));
  const found = [];
  for (const h of state.habits) {
    const hn = norm(h.name);
    const stems = HABIT_STEMS[hn];
    let hit = false;
    if (stems) hit = plain.some((w) => startsAny(w, stems));
    if (hn === 'bez mobilu v posteli') hit = /\bbez (mobil|telefon)/.test(n) || /\bmobil\w* v posteli\b/.test(n);
    if (!hit) {
      const ht = tokens(h.name).filter((t) => t.length >= 4);
      if (ht.length) hit = ht.every((t) => plain.some((w) => tokSim(t, w) >= 0.85));
    }
    if (hit) found.push(h.id);
  }
  return found;
}

function habitAction(state, today, text, v0) {
  const words = norm(text).split(' ').filter(Boolean);
  const untick = words.some((w) => verbAny(w, UNTICK_VERBS)) || /\bne(splnil|udelal|byl|dal)/.test(norm(text));
  const tick = !untick && words.some((w) => verbAny(w, TICK_VERBS));
  if (!tick && !untick) return null;
  let ids = findHabits(state, text);
  const all = words.some((w) => ALL_WORDS.includes(w)) && words.some((w) => startsAny(w, ['splnil', 'hotov', 'udelal', 'zvladl', 'odskrt', 'zaskrt', 'oznac']));
  if (!ids.length && all && tick) ids = state.habits.map((h) => h.id);
  if (!ids.length) return null;
  const name = (id) => (state.habits.find((h) => h.id === id) || {}).name || id;
  const done = L.doneIds(state, today);
  const before = done.length >= L.needed(state);
  const change = ids.filter((id) => (untick ? done.includes(id) : !done.includes(id)));
  if (!change.length) {
    const names = ids.map(name).join(', ');
    return { id: untick ? 'untick_none' : 'tick_already', text: untick ? `${cap(names)} odškrtnuté nemáš. Ještě je čas.` : `${cap(names)} už máš odškrtnuté. Dobře.` };
  }
  for (const id of change) L.toggleHabit(state, today, id);
  if (!state.startedOn) state.startedOn = today;
  const v = buildVars(state, today, v0.now);
  const after = v.done >= v.need;
  const names = change.map(name).join(', ');
  let msg;
  if (untick) msg = `Zrušeno: ${names}. Máš ${v.done} z ${v.total}.`;
  else if (!before && after) msg = `Odškrtnuto: ${names}. Den se počítá, série ${v.days}.`;
  else if (v.allHabits) msg = `Odškrtnuto: ${names}. Všechno hotové. Respekt.`;
  else msg = `Odškrtnuto: ${names}. Máš ${v.done} z ${v.total}.` + (v.leftN > 0 ? ` Do série chybí ${v.left}.` : '');
  return { id: untick ? 'untick' : 'tick', text: msg, changed: true, undo: { type: 'habit', day: today, ids: change }, chips: [ch('Zpět', { act: 'undo' })] };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- jídlo ----------
const FOOD_VERBS_STRONG = ['snedl', 'sned', 'jedl', 'pojedl', 'najedl', 'snidal', 'obedval', 'vecerel', 'svacil', 'pridej', 'pridat', 'zapis', 'zapsat', 'spapal', 'sezral', 'vypil'];
const FOOD_VERBS_WEAK = ['mel', 'mela', 'dal', 'dala', 'pil', 'pila'];
const NUM_WORDS = { jeden: 1, jedna: 1, jedno: 1, jednu: 1, dva: 2, dve: 2, tri: 3, ctyri: 4, pet: 5, sest: 6, sedm: 7, osm: 8, devet: 9, deset: 10, pul: 0.5, pulku: 0.5, pulka: 0.5, dvakrat: 2, trikrat: 3 };
const FOOD_SKIP = new Set(['k', 'ke', 'na', 'obed', 'obedu', 'snidani', 'snidane', 'veceri', 'vecere', 'svacinu', 'svacina', 'jsem', 'si', 'se', 'mi', 'ks', 'kus', 'kusy', 'kusu', 'porce', 'porci', 'g', 'gramu', 'ml', 'l', 'litr', 'x', 'pak', 'ted', 'dneska', 'dnes', 'rano', 'vecer', 'jeste', 'tak', 'a', 'jidlo', 'do', 'jidla',
  'kolik', 'ma', 'maji', 'kalorii', 'kalorie', 'kcal', 'bilkovin', 'bilkoviny', 'proteinu', 'obsahuje', 'je', 'v', 've']);
const FOOD_SYN = [['vajic', 'vejce'], ['vajec', 'vejce'], ['kafe', 'cappuccino'], ['kava', 'cappuccino'], ['kavu', 'cappuccino'], ['chleba', 'chleb'], ['cokoladu', 'cokolada'],
  ['shake', 'shake'], ['protein', 'protein'], ['kure', 'kureci'], ['kurete', 'kureci'], ['jogurt', 'jogurt'], ['hamac', 'hamburger'], ['burger', 'hamburger'], ['cola', 'kofola'], ['pivko', 'pivo'], ['pivka', 'pivo'], ['kase', 'kase'], ['ryze', 'ryze'], ['ryzi', 'ryze']];
const FOOD_INDEX = FOODS.map((f) => ({ f, t: tokens(f.name).filter((w) => !/^\d+$/.test(w)) }));
function foodSim(ft, w) {
  let s = tokSim(ft, w);
  for (const [a, b] of FOOD_SYN) if (w.startsWith(a)) s = Math.max(s, tokSim(ft, b));
  return s;
}
/** Najde potravinu podle slov. Vrací {food, score} nebo null. */
export function findFood(words) {
  const rest = words.filter((w) => !FOOD_SKIP.has(w) && !/^\d/.test(w) && !(w in NUM_WORDS) && !startsAny(w, FOOD_VERBS_STRONG) && !FOOD_VERBS_WEAK.includes(w));
  if (!rest.length) return null;
  let best = null;
  for (const { f, t } of FOOD_INDEX) {
    let inSum = 0;
    const usedF = new Set();
    for (const w of rest) {
      let b = 0, bi = -1;
      t.forEach((ft, i) => { const s = foodSim(ft, w); if (s > b) { b = s; bi = i; } });
      if (b >= 0.85) { inSum += b; usedF.add(bi); }
    }
    if (!inSum) continue;
    const score = (inSum / rest.length) * 0.7 + (usedF.size / t.length) * 0.3;
    if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && f.name.length < best.food.name.length)) best = { food: f, score };
  }
  return best && best.score >= 0.45 ? { ...best, rest } : (rest.length ? { food: null, rest } : null);
}
function portionAmount(portion) {
  const m = String(portion).match(/(\d+(?:,\d+)?)\s*(g|ml|l)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return m[2] === 'l' ? n * 1000 : n;
}
/** Množství ze zprávy: „2 rohlíky“, „dvě vejce“, „300 g kuřete“, „půl pizzy“. */
export function parseQty(text, food) {
  const f = L.fold(text).replace(/(\d),(\d)/g, '$1.$2');
  const m = f.match(/(\d+(?:\.\d+)?)\s*(kg|g|gramu|ml|l|litr\w*)?(?![\w.])/);
  let q = null;
  if (m) {
    const n = Number(m[1]);
    const unit = m[2];
    if (unit && food) {
      const amt = unit === 'kg' ? n * 1000 : /^l/.test(unit) ? n * 1000 : n;
      const base = portionAmount(food.portion);
      q = base ? amt / base : 1;
    } else if (!unit) q = n;
  } else {
    for (const w of norm(text).split(' ')) if (w in NUM_WORDS) { q = NUM_WORDS[w]; break; }
  }
  if (q == null || !(q > 0)) q = 1;
  return Math.min(20, Math.max(0.1, Math.round(q * 100) / 100));
}

function nutrientQuestion(text) {
  const words = norm(text).split(' ').filter(Boolean);
  if (!words.some((w) => startsAny(w, ['kalori', 'kcal', 'bilkovin', 'protein', 'energi']))) return null;
  if (!words.some((w) => ['ma', 'maji', 'obsahuje', 'je', 'v', 've'].includes(w))) return null;
  const r = findFood(words);
  if (!r || !r.food) return null;
  const f = r.food;
  return { id: 'food_info', text: `${f.name} (${f.portion}): ${L.cz(f.kcal)} kcal, ${L.cz(f.protein, 1)} g bílkovin.`, chips: [say('Zapsat', 'snědl jsem ' + f.name.toLowerCase())] };
}

function foodAction(state, today, text, now) {
  const words = norm(text).split(' ').filter(Boolean);
  const strong = words.some((w) => startsAny(w, FOOD_VERBS_STRONG));
  const weak = words.some((w) => FOOD_VERBS_WEAK.includes(w));
  if (!strong && !weak) return null;
  if (words.some((w) => startsAny(w, ['navyk', 'tezk', 'serii', 'serie']))) return null;
  const r = findFood(words);
  if (!r) return null;
  if (!r.food) return strong ? { unknown: true, rest: r.rest } : null;
  const f = r.food;
  const qty = parseQty(text, f);
  const input = { name: qty !== 1 ? `${L.cz(qty, 2)}× ${f.name}` : f.name, t: now.getTime() };
  for (const k of L.NUTRIENTS) if (f[k] != null) input[k] = f[k];
  const res = L.normalizeMeal(input, qty);
  if (!res.ok) return null;
  L.addMeal(state, today, res.meal);
  const v = buildVars(state, today, now);
  const pl = v.pleftN > 0 ? ` Bílkoviny chybí ${v.pleft} g.` : ' Bílkoviny máš.';
  return {
    id: 'food_add', changed: true,
    text: `Zapsáno: ${res.meal.name}, ${L.cz(res.meal.kcal)} kcal, ${L.cz(res.meal.protein, 1)} g bílkovin. Dnes ${v.kcal} z ${v.tkcal} kcal.${pl}`,
    undo: { type: 'meal', day: today, id: res.meal.id },
    chips: [ch('Zpět', { act: 'undo' }), go('Jídlo', 'food')],
  };
}

/** Vrátí poslední akci z chatu. */
export function applyUndo(state, undo) {
  if (!undo) return false;
  if (undo.type === 'habit') { for (const id of undo.ids) L.toggleHabit(state, undo.day, id); return true; }
  if (undo.type === 'meal') { L.deleteMeal(state, undo.day, undo.id); return true; }
  if (undo.type === 'heavy') { L.setHeavy(state, undo.day, undo.was); return true; }
  return false;
}

// ---------- hlavní funkce ----------
/**
 * Odpověď na zprávu. Může změnit stav (odškrtnout, zapsat jídlo, těžký den) – pak vrací changed:true.
 * ctx = {state, now, today, rand, last, lastUndo}. Vrací {id, text, open?, tab?, chips?, changed?, clear?, undo?}.
 */
export function respond(text, ctx) {
  const state = ctx.state;
  const now = ctx.now || new Date();
  const today = ctx.today || L.dayKey(now);
  const rand = ctx.rand || Math.random;
  const last = ctx.last || '';
  const v = buildVars(state, today, now, last);
  if (!norm(text)) return { id: 'empty', text: pickReply(['Napiš mi něco. Třeba „co mi zbývá“.', 'Prázdná zpráva. To je taky odpověď.'], v, rand, last) };

  const nq = nutrientQuestion(text);
  if (nq) return nq;

  const m0 = matchIntent(text);
  // „zpět“ hned po akci z chatu ji vrátí
  if (m0 && m0.intent.id === 'undo' && ctx.lastUndo) {
    applyUndo(state, ctx.lastUndo);
    return { id: 'undo_done', text: 'Vráceno. Jako by se nic nestalo.', changed: true, undone: true };
  }
  const strongIntent = m0 && m0.score >= 1 && /^(heavy_|clear_chat|settings|open_|calc_open|kcal_need|protein_need)/.test(m0.intent.id);

  if (!strongIntent) {
    const h = habitAction(state, today, text, { now });
    if (h) return h;
    const f = foodAction(state, today, text, now);
    if (f && !f.unknown) return f;
    if (f && f.unknown) {
      const m = matchIntent(text, ['ate_generic', 'tick_help_water']);
      if (!m || m.score < 0.9) {
        return { id: 'food_unknown', text: `„${f.rest.join(' ')}“ v seznamu nemám. Zapiš to ručně, stačí kcal a bílkoviny z obalu.`, chips: [act('+ Přidat jídlo', 'add-meal')] };
      }
    }
  }

  const m = m0;
  if (!m) return { id: 'fallback', text: pickReply(FALLBACK, v, rand, last), chips: FALLBACK_CHIPS };
  const it = m.intent;
  const out = { id: it.id };
  const day = L.getDay(state, today);
  if (it.act === 'heavy_on' || it.act === 'heavy_on_silent') {
    if (day.heavy && it.act === 'heavy_on') return { id: it.id, text: 'Těžký den už je zapnutý. Odpočívej.', chips: [act('Zrušit těžký den', 'heavy')] };
    if (!day.heavy) {
      L.setHeavy(state, today, true);
      if (!state.startedOn) state.startedOn = today;
      out.changed = true;
      out.undo = { type: 'heavy', day: today, was: false };
    }
    out.text = it.replies.length ? pickReply(it.replies, v, rand, last)
      : pickReply(['Těžký den zapnutý. Série je v bezpečí. Odpočiň si.', 'Dobře. Dnes těžký den, série se nepřeruší. Zítra zase naplno.', 'Zapnuto. Vyspi se a nic neřeš.'], v, rand, last);
    out.chips = [ch('Zpět', { act: 'undo' })];
    return out;
  }
  if (it.act === 'heavy_off') {
    if (!day.heavy) return { id: it.id, text: 'Těžký den zapnutý nemáš. Jedeme normálně.' };
    L.setHeavy(state, today, false);
    const v2 = buildVars(state, today, now, last);
    return { id: it.id, text: `Těžký den vypnutý. Do série chybí ${v2.left}.`, changed: true, undo: { type: 'heavy', day: today, was: true } };
  }
  out.text = it.replies.length ? pickReply(it.replies, v, rand, last) : 'Dobře.';
  if (it.act === 'clear') out.clear = true;
  if (it.open) out.open = it.open;
  if (it.tab) out.tab = it.tab;
  if (it.chips) out.chips = it.chips;
  return out;
}
