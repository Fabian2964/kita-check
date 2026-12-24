import assert from "node:assert/strict";
import test from "node:test";
import { familie, karte, kreise, kreisname, liesCsv } from "../werkzeug/aufbereiten.mjs";

// Fiktive Beispieldaten
const KOPF = '"RS";"NAME";"bk_u3";"ant_bk_u3";"bk_1bu2";"ant_bk_1bu2";"bk_2bu3";"ant_bk_2bu3";"bk_3bu6";"ant_bk_3bu6"';
const QUOTE = `${KOPF}\r\n01001;"Musterstadt, kreisfreie Stadt";100;40,5;30;35;70;60;200;95\r\n01002;"Muster, Landkreis";50;30;10;20;40;50;150;90,1`;
const GANZTAG = '"RS";"NAME";"bkg_u3";"bkg_3bu6"\r\n01001;"Musterstadt";60;120\r\n01002;"Muster";-;40\r\n';
const SPALTEN = ["bk_u3", "ant_bk_u3", "bk_1bu2", "ant_bk_1bu2", "bk_2bu3", "ant_bk_2bu3", "bk_3bu6", "ant_bk_3bu6"];

test("liest CSV und baut Einträge", () => {
  const e = kreise(liesCsv(QUOTE, SPALTEN), liesCsv(GANZTAG, ["bkg_u3", "bkg_3bu6"]));
  assert.deepEqual(e[0], { id: "01001", name: "Musterstadt", u3: [100, 40.5], a1: [30, 35], a2: [70, 60], a3: [200, 95], gu3: 60, ga3: 120 });
  assert.equal(e[1].name, "Landkreis Muster");
  assert.equal(e[1].gu3, null);
});

test("bricht bei geändertem Aufbau und unplausiblen Werten ab", () => {
  assert.throws(() => liesCsv(QUOTE, ["neu"]), /Spalte fehlt: neu/);
  assert.throws(() => liesCsv(QUOTE.replace("40,5", "viele"), SPALTEN), /keine Zahl/);
  const g = liesCsv(GANZTAG, ["bkg_u3", "bkg_3bu6"]);
  assert.throws(() => kreise(liesCsv(QUOTE.replace("40,5", "405"), SPALTEN), g), /unplausibel/);
  assert.throws(() => kreise(liesCsv(QUOTE, SPALTEN), new Map()), /fehlt in den Ganztagsdaten/);
  assert.throws(() => kreise(liesCsv(QUOTE, SPALTEN), liesCsv(GANZTAG.replace(";60;", ";600;"), ["bkg_u3", "bkg_3bu6"])), /mehr Ganztagskinder/);
});

test("bildet Kreisnamen", () => {
  assert.equal(kreisname("Lübeck, kreisfreie Stadt, Hansestadt"), "Lübeck");
  assert.equal(kreisname("Kleve, Kreis"), "Kreis Kleve");
  assert.equal(kreisname("Städteregion Aachen, Kreis"), "Städteregion Aachen");
  assert.equal(kreisname("Hochtaunuskreis"), "Hochtaunuskreis");
  assert.equal(kreisname("Enzkreis, Landkreis"), "Enzkreis");
  assert.equal(kreisname("Rhein-Neckar-Kreis, Landkreis"), "Rhein-Neckar-Kreis");
});

test("erkennt Nachbarn und Ländergrenzen", () => {
  // Drei Quadrate nebeneinander, das dritte in einem anderen Land
  const topo = {
    transform: { scale: [1, 1], translate: [0, 0] },
    arcs: [[[1, 0], [0, 1]], [[1, 1], [-1, 0], [0, -1], [1, 0]], [[2, 0], [0, 1]], [[1, 0], [1, 0]], [[2, 1], [-1, 0]], [[2, 0], [1, 0], [0, 1], [-1, 0]]],
    objects: { k: { geometries: [
      { type: "Polygon", properties: { ARS: "01001" }, arcs: [[0, 1]] },
      { type: "Polygon", properties: { ARS: "01002" }, arcs: [[3, 2, 4, ~0]] },
      { type: "MultiPolygon", properties: { ARS: "02000" }, arcs: [[[5, ~2]]] }] } },
  };
  const k = karte(topo, 300);
  assert.deepEqual(k.map(x => x.nachbarn), [["01002"], ["01001", "02000"], ["01002"], undefined]);
  assert.equal(k[3].d, "M200 100l0 -100");
  assert.deepEqual(k[3].masse, [300, 100]);
});

test("baut Alltagswerte je Kreis, Land und Deutschland", () => {
  const roh = werte => ({ miete: { jahr: "2024", grenzen: [3, 50], daten: Object.entries(werte)
    .map(([id, Wert]) => ({ "Schlüssel": id, Raumbezug: id === "1" ? "BU" : id.length === 2 ? "BL" : "KRE", Wert })) } });
  const alle = { "06435": 10.04, "06434": 12, "06": 11, "1": 9 };
  assert.deepEqual(familie(roh(alle), ["06415", "06434", "06435"]), [
    { id: "06", miete: 11 }, { id: "06415", miete: 10, gemeinsam: true }, { id: "06434", miete: 12 },
    { id: "06435", miete: 10, gemeinsam: true }, { id: "de", miete: 9 }, { id: "jahre", miete: "2024" }]);
  // INKAR meldet fehlende Werte zum Teil als 0.
  assert.throws(() => familie(roh({ ...alle, "06434": 0 }), ["06434"]), /unplausibel/);
  assert.throws(() => familie(roh(alle), ["06433"]), /06433: miete fehlt/);
});
