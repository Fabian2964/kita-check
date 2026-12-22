// Rechenkern ohne Bezug zur Oberfläche.
export const LAENDER = {
  "01": "Schleswig-Holstein", "02": "Hamburg", "03": "Niedersachsen", "04": "Bremen", "05": "Nordrhein-Westfalen",
  "06": "Hessen", "07": "Rheinland-Pfalz", "08": "Baden-Württemberg", "09": "Bayern", "10": "Saarland", "11": "Berlin",
  "12": "Brandenburg", "13": "Mecklenburg-Vorpommern", "14": "Sachsen", "15": "Sachsen-Anhalt", "16": "Thüringen",
};
const GANZTAG = { a1: ["gu3", "u3"], a2: ["gu3", "u3"], a3: ["ga3", "a3"] };

// Quote über mehrere Kreise: betreute Kinder geteilt durch alle Kinder. Alle Kinder = betreute / Quote.
export function quote(kreise, feld) {
  let betreut = 0, alle = 0;
  for (const k of kreise) {
    betreut += k[feld][0];
    alle += k[feld][0] / k[feld][1] * 100;
  }
  return alle ? betreut / alle * 100 : null;
}

// Wie viele der betreuten Kinder sind mehr als sieben Stunden durchgehend betreut, in Prozent.
export function ganztags(kreise, feld) {
  const [lang, basis] = GANZTAG[feld];
  const mit = kreise.filter(k => k[lang] !== null);
  const summe = mit.reduce((s, k) => s + k[basis][0], 0);
  return summe ? mit.reduce((s, k) => s + k[lang], 0) / summe * 100 : null;
}

// Zahl der anderen Kreise mit niedrigerer und mit höherer Quote.
export function rang(kreise, id, feld) {
  const wert = kreise.find(k => k.id === id)[feld][1];
  const zaehle = passt => kreise.filter(k => k.id !== id && passt(k[feld][1])).length;
  return { niedriger: zaehle(w => w < wert), hoeher: zaehle(w => w > wert), andere: kreise.length - 1 };
}

// Vier Grenzen für fünf etwa gleich große Gruppen auf der Karte.
export function stufen(kreise, feld) {
  const werte = kreise.map(k => k[feld][1]).sort((a, b) => a - b);
  return [.2, .4, .6, .8].map(q => werte[Math.floor(q * werte.length)]);
}
export const stufe = (wert, grenzen) => grenzen.filter(g => wert >= g).length;

export const normal = t => t.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

// Sucht Postleitzahl, Kreis oder Gemeinde. Liefert höchstens zehn Treffer { id, name, ort }.
export function suche(text, kreise, { plz, orte }, hoechstens = 10) {
  const t = normal(text);
  const name = Object.fromEntries(kreise.map(k => [k.id, k.name]));
  if (/^\d+$/.test(t)) {
    if (t.length < 5) return [];
    return (plz[t] ?? []).filter(id => name[id]).map(id => ({ id, name: name[id], ort: t }));
  }
  if (t.length < 2) return [];
  const treffer = [];
  const guete = n => n === t ? 0 : n.startsWith(t) ? 1 : ` ${n}`.includes(` ${t}`) ? 2 : -1;
  for (const k of kreise) {
    // "München" soll die Stadt vor dem Landkreis zeigen.
    const kurz = k.name.replace(/^(Landkreis|Kreis|Region|Städteregion|Regionalverband) /, "");
    const g = [guete(normal(k.name)) * 10, guete(normal(kurz)) * 10 + (kurz === k.name ? 0 : 2)].filter(x => x >= 0);
    if (g.length) treffer.push({ id: k.id, name: k.name, ort: null, g: Math.min(...g), n: 0 });
    (orte[k.id] ?? []).forEach((o, i) => {
      const go = guete(normal(o));
      // Die kreisfreie Stadt steht schon als Kreis in der Liste.
      if (go >= 0 && !(orte[k.id].length === 1)) treffer.push({ id: k.id, name: k.name, ort: o, g: go * 10 + 1, n: i });
    });
  }
  return treffer.sort((a, b) => a.g - b.g || a.n - b.n || (a.ort ?? a.name).localeCompare(b.ort ?? b.name, "de"))
    .slice(0, hoechstens).map(({ id, name, ort }) => ({ id, name, ort }));
}
