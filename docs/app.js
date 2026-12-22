import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { berechne, zahl } from "./rechnen.js";

const $ = id => document.getElementById(id);
const euro = n => Math.round(n).toLocaleString("de-DE") + " €";
const element = (name, text) => Object.assign(document.createElement(name), { textContent: text });

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}

function zeigeQuellen(quellen, werte) {
  $("quellen").replaceChildren(...quellen.map(q => {
    const punkt = document.createElement("li");
    const link = Object.assign(element("a", q.name), { href: q.url, rel: "noopener" });
    punkt.append(link, ` Stand ${standText(q.stand)}. Lizenz: ${q.lizenz.name}.`);
    return punkt;
  }));
  const veraltet = quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q)) || ueberfaellig(werte.pruefenBis);
  $("warnung").hidden = !veraltet;
}

function zeige(werte) {
  const ergebnis = berechne(zahl($("betrag").value), werte.werte);
  $("wert").textContent = ergebnis === null ? "–" : euro(ergebnis);
  $("erklaerung").textContent = ergebnis === null ? "Bitte geben Sie einen Betrag ein." : "AUSFÜLLEN: was die Zahl bedeutet.";
}

$("form").addEventListener("submit", e => e.preventDefault());
try {
  const [quellen, werte] = await Promise.all([lade("quellen.json"), lade("werte.json")]);
  zeigeQuellen(quellen, werte);
  $("form").addEventListener("input", () => zeige(werte));
  zeige(werte);
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "kita-check:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
