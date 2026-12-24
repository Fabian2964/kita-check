import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ganztags, normal, quote, rang, stufe, stufen, suche } from "../docs/rechnen.js";

const json = datei => JSON.parse(readFileSync(new URL(`../docs/daten/${datei}`, import.meta.url), "utf8"));
const kreise = json("kreise.json"), karte = json("karte.json"), orte = json("orte.json"), quellen = json("quellen.json"), werte = json("werte.json").werte;

// Amtliche Quoten unter drei und drei bis unter sechs Jahren, Stichtag 1. März 2026:
// https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Soziales/Kindertagesbetreuung/Tabellen/betreuungsquote.html
const AMTLICH = {
  "08": [31.7, 94.1], "09": [33.3, 94.9], "11": [48.6, 98.7], "12": [57.6, 97.7], "04": [32.2, 89.9], "02": [47.6, 93.7],
  "06": [34.9, 95.7], "13": [58.8, 99.6], "03": [35.8, 95.7], "05": [33.3, 95.2], "07": [31.9, 95.5], "10": [36.6, 89.9],
  "14": [52.7, 96.1], "15": [57.6, 97.7], "01": [40.8, 92.9], "16": [54.5, 96.6], "": [37.2, 95.3],
};
const stand = quellen.find(q => q.id === "kita").stand;

test("trifft die amtlichen Quoten aller Länder", { skip: stand !== "2026-03-01" && "Vergleichswerte gelten für 2026, bitte nachziehen" }, () => {
  for (const [land, [u3, a3]] of Object.entries(AMTLICH)) {
    const teil = kreise.filter(k => k.id.startsWith(land));
    assert.ok(Math.abs(quote(teil, "u3") - u3) < 0.16, `${land} unter drei: ${quote(teil, "u3")} statt ${u3}`);
    assert.ok(Math.abs(quote(teil, "a3") - a3) < 0.16, `${land} ab drei: ${quote(teil, "a3")} statt ${a3}`);
  }
  // 756.700 Kinder unter drei: https://www.presseportal.de/pm/32102/6360943
  assert.equal(Math.round(kreise.reduce((s, k) => s + k.u3[0], 0) / 100), 7567);
});

test("Kreise, Karte und Orte passen zusammen", () => {
  assert.ok(kreise.length >= 395 && kreise.length <= 405);
  for (const k of kreise) {
    const form = karte.find(x => x.id === k.id);
    assert.ok(form?.d, `${k.name}: fehlt auf der Karte`);
    assert.ok(orte.orte[k.id]?.length, `${k.name}: keine Orte`);
    for (const n of form.nachbarn) assert.ok(karte.find(x => x.id === n).nachbarn.includes(k.id), `${k.name} und ${n}: Nachbarschaft einseitig`);
  }
  assert.equal(new Set(kreise.map(k => k.name)).size, kreise.length);
});

test("jede Länderangabe ist vollständig", () => {
  const erwartet = [...Object.keys(AMTLICH).filter(Boolean), "de"].sort();
  for (const name of ["wunschEinjaehrige", "wunschZweijaehrige", "jeFachkraftU3", "jeFachkraftAb3"]) assert.deepEqual(Object.keys(werte[name].wert).sort(), erwartet);
  // Wunsch aller Eltern mit Kind unter drei, Kinderbetreuungsreport 2026, Abbildung 1.1. Er liegt nahe am Mittel der drei
  // Altersjahre, und unter einem Jahr wünschen nur wenige einen Platz. So fallen vertauschte Länder auf.
  const unterDrei = { "01": 52, "02": 53, "03": 49, "04": 51, "05": 48, "06": 49, "07": 49, "08": 45, "09": 43, 10: 53, 11: 58, 12: 63, 13: 64, 14: 58, 15: 66, 16: 61, de: 49 };
  for (const land of erwartet) {
    const [eins, zwei] = [werte.wunschEinjaehrige.wert[land], werte.wunschZweijaehrige.wert[land]];
    const unterEins = 3 * unterDrei[land] - eins - zwei;
    assert.ok(eins < zwei && unterEins >= 0 && unterEins <= 16, `${land}: ${unterEins}`);
  }
});

const drei = [
  { id: "01001", name: "Kreis Nord", u3: [100, 50], a1: [30, 30], a2: [60, 60], a3: [90, 90], gu3: 50, ga3: null },
  { id: "01002", name: "Süden", u3: [100, 25], a1: [10, 10], a2: [40, 40], a3: [80, 80], gu3: 10, ga3: 40 },
  { id: "01003", name: "Mitte", u3: [100, 25], a1: [20, 20], a2: [40, 40], a3: [85, 85], gu3: 0, ga3: 17 },
];
test("rechnet Quote, Ganztag und Rang", () => {
  assert.equal(quote(drei, "u3"), 30); // 300 von 1.000 Kindern
  assert.equal(quote([], "u3"), null);
  assert.equal(ganztags(drei, "a1"), 20);
  assert.equal(ganztags([drei[0]], "a3"), null);
  assert.deepEqual(rang(drei, "01003", "a1"), { niedriger: 1, hoeher: 1, andere: 2 });
  assert.deepEqual(rang(drei, "01002", "a2"), { niedriger: 0, hoeher: 1, andere: 2 });
  assert.equal(stufe(5, [1, 2, 5, 9]), 3);
  assert.equal(stufen(kreise, "a1").length, 4);
});

test("findet Orte, Kreise und Postleitzahlen", () => {
  const erster = t => suche(t, kreise, orte)[0];
  assert.equal(erster("61348").name, "Hochtaunuskreis");
  assert.equal(erster("bad homburg").name, "Hochtaunuskreis");
  assert.equal(erster("München").id, "09162");
  assert.equal(erster("koln").id, "05315");
  assert.equal(erster("göttingen").id, "03159");
  assert.equal(erster("Landkreis München").id, "09184");
  assert.equal(erster("Hanau").id, "06415");
  assert.equal(erster("Goettingen").id, "03159");
  assert.equal(erster("Muenchen").id, "09162");
  assert.equal(erster("Sankt Ingbert").id, "10045");
  assert.equal(erster("St. Augustin").id, "05382");
  assert.equal(erster("Halle").id, "15002");
  assert.equal(erster("Frankfurt").id, "06412");
  assert.equal(erster("Offenbach").id, "06413");
  assert.deepEqual(erster("Kreuzberg"), { id: "11000", name: "Berlin", ort: "Berlin-Kreuzberg" });
  assert.equal(erster("Berlin Pankow").id, "11000");
  assert.equal(erster("Altona").id, "02000");
  assert.equal(erster("Berlin").ort, null);
  assert.deepEqual(suche("613", kreise, orte), []);
  assert.deepEqual(suche("xyzxyz", kreise, orte), []);
  assert.deepEqual(suche("m", kreise, orte), []);
  assert.ok(suche("neu", kreise, orte).length === 10);
  assert.equal(normal("Weißenfels-Süd"), "weissenfels sud");
});

test("Wege und Mieten stimmen mit Veröffentlichungen überein", () => {
  const daten = JSON.parse(readFileSync(new URL("../docs/daten/familie.json", import.meta.url), "utf8"));
  const satz = id => daten.find(x => x.id === id), jahre = satz("jahre");
  // BBSR-Analysen KOMPAKT 01/2025, Indikatoren zur Nahversorgung, Stand 2023: https://epflicht.ulb.uni-bonn.de/download/pdf/786806
  if (jahre.grundschule === "2023") {
    const { grundschule, supermarkt, hausarzt, apotheke } = satz("de");
    assert.deepEqual([grundschule, supermarkt, hausarzt, apotheke].map(Math.round), [74, 76, 76, 67]);
    assert.equal(Math.round(satz("11").supermarkt), 98);
    assert.equal(Math.round(satz("13").supermarkt), 67);
  }
  // Bundestagsdrucksache 21/6248: München 2024 mit Neubau 21,19 Euro. https://dserver.bundestag.de/btd/21/062/2106248.pdf
  if (jahre.miete === "2024") assert.equal(satz("09162").miete, 21);
});
