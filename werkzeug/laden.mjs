// Lädt alle automatischen Quellen nach docs/daten/. Läuft täglich in GitHub Actions.
import { fileURLToPath } from "node:url";
import { karte, kreise, liesCsv } from "./aufbereiten.mjs";
import { hole, speichere } from "./holen.mjs";

const ordner = fileURLToPath(new URL("../docs/daten/", import.meta.url));
const BASIS = "https://service.destatis.de/DE/maps/";
const text = async pfad => (await hole(BASIS + pfad)).text();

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

for (const lade of QUELLEN) {
  const daten = await lade();
  const neu = await speichere(ordner, daten);
  console.log(`${daten.quelle}: Stand ${daten.stand}, ${daten.eintraege.length} Einträge, ${neu ? "aktualisiert" : "unverändert"}`);
}
