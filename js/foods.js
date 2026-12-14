// Vestavěné potraviny (CZ/SK) na běžnou porci. Hodnoty jsou orientační průměry z nutričních tabulek a obalů.
// Pořadí: název, porce, kcal, bílkoviny, sacharidy, tuky, cukry, vláknina, sůl (g).

const RAW = [
  // pečivo a snídaně
  ['Rohlík', '1 ks, 43 g', 125, 4, 24, 1.2, 1, 1, 0.6],
  ['Chléb kmínový', '1 krajíc, 50 g', 120, 4, 24, 0.6, 1, 2.2, 0.6],
  ['Celozrnný chléb', '1 krajíc, 50 g', 115, 4.5, 20, 1.2, 1.5, 3.5, 0.5],
  ['Toustový chléb', '2 plátky, 56 g', 150, 5, 28, 1.6, 2.5, 1.5, 0.7],
  ['Toast se šunkou a sýrem', '1 ks', 330, 19, 28, 15, 3, 1.5, 2],
  ['Vejce natvrdo', '1 ks, 55 g', 80, 7, 0.4, 5.5, 0.4, 0, 0.2],
  ['Míchaná vajíčka', '3 vejce', 280, 20, 2, 21, 1.5, 0, 0.8],
  ['Ovesná kaše s mlékem', '60 g vloček, 250 ml mléka', 350, 16, 50, 9, 14, 6, 0.3],
  ['Ovesné vločky', '50 g', 185, 6.5, 30, 3.5, 0.5, 5, 0],
  ['Müsli s mlékem', '50 g, 200 ml mléka', 300, 11, 46, 7, 18, 4, 0.3],
  ['Palačinky s marmeládou', '2 ks', 450, 12, 70, 13, 30, 2, 0.5],
  ['Koláč', '1 ks', 300, 7, 42, 11, 15, 1, 0.3],
  ['Chlebíček', '1 ks', 180, 6, 14, 11, 1.5, 1, 1],
  // mléčné
  ['Tvaroh polotučný', '250 g', 290, 31, 9.5, 13, 9, 0, 0.2],
  ['Tvaroh odtučněný', '250 g', 190, 30, 10, 1.3, 9, 0, 0.2],
  ['Skyr bílý', '140 g', 90, 15, 5.6, 0.3, 5, 0, 0.1],
  ['Bílý jogurt', '150 g', 105, 6, 7, 5, 7, 0, 0.2],
  ['Ovocný jogurt', '150 g', 150, 5, 22, 4.5, 20, 0, 0.15],
  ['Cottage', '180 g', 180, 22, 5, 8, 3, 0, 0.8],
  ['Mléko polotučné', '250 ml', 118, 8.3, 12, 3.8, 12, 0, 0.25],
  ['Kefír', '250 ml', 130, 8, 10, 6, 10, 0, 0.3],
  ['Eidam 30 %', '3 plátky, 50 g', 130, 14, 0.5, 8, 0, 0, 0.9],
  ['Šunka nejvyšší jakosti', '100 g', 115, 20, 1, 3.5, 1, 0, 2.2],
  // maso, ryby
  ['Kuřecí prsa pečená', '150 g', 250, 46, 0, 5.4, 0, 0, 0.3],
  ['Kuře s rýží', '150 g masa, 200 g rýže', 510, 52, 56, 6, 0, 1, 0.5],
  ['Hovězí steak', '200 g', 400, 54, 0, 20, 0, 0, 0.3],
  ['Vepřový řízek smažený', '150 g', 400, 28, 15, 25, 0.5, 0.7, 1],
  ['Kuřecí řízek s bramborovým salátem', '1 porce', 900, 40, 70, 50, 6, 6, 3],
  ['Losos pečený', '150 g', 310, 33, 0, 19.5, 0, 0, 0.2],
  ['Tuňák ve vlastní šťávě', '1 konzerva, 130 g', 140, 32, 0, 1.2, 0, 0, 1.2],
  ['Párek v rohlíku', '1 ks', 330, 12, 28, 18, 3, 1, 2],
  ['Utopenec', '1 ks', 300, 13, 3, 26, 1, 0, 2.5],
  // klasika z jídelny a restaurace
  ['Svíčková na smetaně s knedlíkem', '1 porce, 5 knedlíků', 900, 38, 95, 40, 15, 4, 3],
  ['Guláš s knedlíkem', '1 porce, 6 knedlíků', 850, 40, 90, 35, 6, 4, 3.5],
  ['Vepřo knedlo zelo', '1 porce', 950, 38, 100, 45, 12, 7, 4],
  ['Smažený sýr s hranolky a tatarkou', '1 porce', 1100, 38, 85, 68, 3, 6, 3.5],
  ['Bryndzové halušky', '1 porce', 800, 25, 90, 38, 2, 5, 3.5],
  ['Čočka na kyselo s vejcem', '1 porce', 550, 28, 70, 15, 4, 14, 2],
  ['Rizoto s kuřecím masem', '1 porce', 550, 30, 70, 15, 3, 3, 2],
  ['Špagety boloňské', '1 porce', 650, 30, 75, 22, 8, 5, 2],
  ['Bramboračka', 'talíř, 350 ml', 200, 5, 26, 8, 3, 4, 2],
  ['Česnečka se sýrem a krutony', 'talíř', 350, 12, 30, 20, 2, 2, 2.5],
  // přílohy
  ['Rýže vařená', '200 g', 260, 5, 56, 0.6, 0, 0.8, 0],
  ['Těstoviny vařené', '200 g', 300, 11, 60, 1.8, 1, 3.5, 0],
  ['Brambory vařené', '200 g', 160, 4, 34, 0.2, 1.5, 3.5, 0],
  ['Bramborová kaše', '200 g', 210, 4, 30, 8, 3, 3, 1],
  ['Hranolky', '150 g', 470, 5.5, 60, 23, 0.5, 5, 0.9],
  ['Zeleninový salát s olivovým olejem', '1 miska', 150, 2, 8, 12, 5, 3, 0.3],
  // rychlé jídlo
  ['Pizza margherita', 'celá, 330 g', 850, 35, 110, 28, 8, 6, 4],
  ['Kebab v pitě', '1 ks', 700, 35, 60, 35, 5, 4, 3.5],
  ['Hamburger', '1 velký', 550, 27, 45, 29, 9, 3, 2.3],
  ['Langoš se sýrem a kečupem', '1 ks', 650, 18, 65, 35, 8, 3, 2],
  ['Bageta se šunkou a sýrem', '1 ks', 480, 22, 55, 18, 4, 3, 2.6],
  ['Kuřecí wrap', '1 ks', 520, 30, 50, 20, 5, 4, 2.4],
  // ovoce, zelenina, ořechy
  ['Banán', '1 ks, 120 g', 105, 1.3, 27, 0.4, 14, 3.1, 0],
  ['Jablko', '1 ks, 180 g', 95, 0.5, 25, 0.3, 19, 4.4, 0],
  ['Pomeranč', '1 ks, 150 g', 70, 1.4, 17.6, 0.2, 14, 3.6, 0],
  ['Mrkev', '100 g', 41, 0.9, 10, 0.2, 4.7, 2.8, 0.2],
  ['Ořechy mix', '30 g', 185, 5.5, 5, 16, 1.5, 2, 0],
  ['Arašídové máslo', '1 lžíce, 15 g', 90, 3.8, 3, 7.5, 1, 1, 0.1],
  // protein a sladké
  ['Protein shake s vodou', '1 odměrka, 30 g', 120, 24, 3, 1.5, 2, 0, 0.3],
  ['Protein shake s mlékem', '30 g, 300 ml mléka', 260, 34, 17, 6, 16, 0, 0.6],
  ['Proteinová tyčinka', '60 g', 220, 20, 20, 7, 3, 4, 0.4],
  ['Mléčná čokoláda', '25 g', 135, 1.9, 14, 7.8, 14, 0.5, 0.05],
  ['Horalka', '1 ks, 49 g', 255, 3.5, 30, 13.5, 16, 1, 0.2],
  ['Chipsy', 'balení, 70 g', 375, 4.5, 37, 23, 0.5, 3, 1.1],
  // pití
  ['Pivo 10°', '0,5 l', 190, 1.5, 16, 0, 0, 0, 0],
  ['Kofola', '0,5 l', 155, 0, 39, 0, 39, 0, 0],
  ['Pomerančový džus', '250 ml', 110, 1.7, 26, 0.2, 21, 0.5, 0],
  ['Cappuccino', '1 šálek', 75, 4, 6, 4, 6, 0, 0.1],
];

export const FOODS = RAW.map(([name, portion, kcal, protein, carbs, fat, sugar, fiber, salt], i) => ({
  id: 'b' + i, name, portion, kcal, protein, carbs, fat, sugar, fiber, salt,
}));
