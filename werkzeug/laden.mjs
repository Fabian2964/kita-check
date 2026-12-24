// Lädt alle automatischen Quellen nach docs/daten/. Läuft täglich in GitHub Actions.
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { familie, karte, kreise, liesCsv } from "./aufbereiten.mjs";
import { hole, speichere } from "./holen.mjs";

const ordner = fileURLToPath(new URL("../docs/daten/", import.meta.url));
const BASIS = "https://service.destatis.de/DE/maps/";
const text = async pfad => (await hole(BASIS + pfad)).text();

// INKAR antwortet mit JSON in einem JSON-Text.
const inkar = async (pfad, anfrage) => JSON.parse(await (await hole(`https://www.inkar.de/${pfad}`, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(anfrage),
})).json());
// Nummer in INKAR, Wortlaut zur Kontrolle und plausible Spanne
const INKAR = {
  grundschule: ["366", "Anteil Einwohner mit max. 1000m Entfernung zur nächsten Grundschule", [1, 100]],
  supermarkt: ["360", "Anteil Einwohner mit max. 1000m Entfernung zum nächsten Supermarkt oder Discounter", [1, 100]],
  hausarzt: ["362", "Anteil Einwohner mit max. 1000m Entfernung zur nächsten Hausarztpraxis", [1, 100]],
  apotheke: ["364", "Anteil Einwohner mit max. 1000m Entfernung zur nächsten Apotheke", [1, 100]],
  miete: ["58", "Wiedervermietungsmieten inserierter Wohnungen (Angebotsmieten)", [3, 50]],
};
async function ladeInkar(nummer, name, grenzen) {
  const ebenen = ["KRE", "BL", "BU"];
  const zeiten = (await inkar("Wizard/GetM%C3%B6glich", { IndicatorCollection: [{ Gruppe: nummer }], TimeCollection: "", SpaceCollection: [{ level: "KRE" }] }))["Möglich"];
  if (!zeiten?.length || zeiten.some(z => z.Indikator !== name)) throw new Error(`INKAR ${nummer}: Aufbau geändert, erwartet „${name}“`);
  const jahr = zeiten.map(z => z.ZeitID).sort().at(-1);
  const { Daten: daten } = await inkar("Table/GetDataTable", {
    IndicatorCollection: [{ Gruppe: nummer }], SpaceCollection: ebenen.map(level => ({ level })), pageorder: "1",
    TimeCollection: ebenen.map(level => ({ group: nummer, indicator: nummer, level, time: jahr })),
  });
  return { jahr, daten, grenzen };
}

// Jahr und Name der Grenzdatei stehen nur im Skript der Karte.
const skript = await text("js/kita_betreuungsquote.js");
const jahr = /Betreuungsquote 0 bis unter 3 Jahre (\d{4})/.exec(skript)?.[1];
const grenzen = /data\/VG5000_KRS_(\d{4})(\d\d)(\d\d)\.topojson/.exec(skript);
if (!jahr || !grenzen) throw new Error("Aufbau der Destatis-Karte geändert: Jahr oder Grenzdatei nicht gefunden");
const ganztagSkript = await text("js/kita_ganztag.js");
if (!ganztagSkript.includes(`Kindertagesbetreuung ${jahr}'`)) throw new Error("Ganztag und Betreuungsquote haben verschiedene Jahre");

const QUELLEN = [
  async () => ({
    quelle: "kita", datei: "kreise.json", stand: `${jahr}-03-01`,
    eintraege: kreise(
      liesCsv(await text("data/data_kita_betreuungsquote.csv"),
        ["bk_u3", "ant_bk_u3", "bk_1bu2", "ant_bk_1bu2", "bk_2bu3", "ant_bk_2bu3", "bk_3bu6", "ant_bk_3bu6"]),
      liesCsv(await text("data/data_kita_ganztag.csv"), ["bkg_u3", "bkg_3bu6"])),
  }),
  async () => ({
    quelle: "grenzen", datei: "karte.json", stand: grenzen.slice(1).join("-"),
    eintraege: karte(JSON.parse(await text(grenzen[0]))),
  }),
];

async function sichere(lade) {
  const daten = await lade();
  const neu = await speichere(ordner, daten);
  console.log(`${daten.quelle}: Stand ${daten.stand}, ${daten.eintraege.length} Einträge, ${neu ? "aktualisiert" : "unverändert"}`);
}
for (const lade of QUELLEN) await sichere(lade);

// Ergänzung: Fällt INKAR aus, bleibt die alte Fassung stehen und die Kitadaten werden trotzdem aktualisiert.
try {
  await sichere(async () => {
    const roh = {};
    for (const [feld, angaben] of Object.entries(INKAR)) roh[feld] = await ladeInkar(...angaben);
    const ids = JSON.parse(await readFile(`${ordner}kreise.json`, "utf8")).map(k => k.id);
    return { quelle: "inkar", datei: "familie.json", stand: Object.values(roh).map(r => r.jahr).sort()[0], eintraege: familie(roh, ids) };
  });
} catch (fehler) {
  console.log(`::warning::INKAR nicht aktualisiert: ${fehler.message}`);
}
