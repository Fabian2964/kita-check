import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { LAENDER, ganztags, quote, rang, stufe, stufen, suche } from "./rechnen.js";

const $ = id => document.getElementById(id);
const element = (name, text = "", klasse = "") => Object.assign(document.createElement(name), { textContent: text, className: klasse });
const svg = (name, angaben) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(angaben)) e.setAttribute(k, v);
  return e;
};
const eins = n => n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ganz = n => n > 100 ? "über 100 %" : `${Math.round(n)} %`;
const KINDER = { a1: "der Einjährigen", a2: "der Zweijährigen", a3: "der Drei- bis Fünfjährigen" };
// § 24 SGB VIII, Absatz 2 und 3
const ANSPRUCH = {
  u3: "Vom ersten bis zum dritten Geburtstag gilt das für Kita oder Tagespflege. Ansprechpartner ist Ihr Jugendamt.",
  a3: "Vom dritten Geburtstag bis zur Einschulung gilt das für die Kita. Ansprechpartner ist Ihr Jugendamt.",
};
const OSTEN = ["11", "12", "13", "14", "15", "16"];

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}

let kreise, werte, orte, karte, familie, gewaehlt = null;
const alter = () => document.querySelector("input[name=alter]:checked").value;
const kreis = id => kreise.find(k => k.id === id);

// Eine Zeile mit Balken. Mit wahl wird daraus eine Schaltfläche.
function balken(name, wert, { eigen = false, wahl = null, hoechstens = 100, text = ganz(wert), marke = null } = {}) {
  const punkt = element("li", "", eigen ? "eigen" : "");
  const zeile = wahl ? Object.assign(element("button"), { type: "button" }) : element("div");
  const spur = element("span", "", "spur"), fuellung = element("span");
  fuellung.style.width = `${Math.min(wert / hoechstens, 1) * 100}%`;
  spur.append(fuellung);
  if (marke !== null) {
    const strich = element("i");
    strich.style.left = `${marke / hoechstens * 100}%`;
    spur.append(strich);
    zeile.classList.add("mit-marke");
  }
  zeile.append(element("span", name, "name"), element("strong", text), spur);
  if (wahl) zeile.addEventListener("click", () => { waehle(wahl); $("gebiet").scrollIntoView({ block: "center" }); });
  punkt.append(zeile);
  return punkt;
}

function urteil(k, feld) {
  const { niedriger, hoeher, andere } = rang(kreise, k.id, feld);
  if (niedriger === andere) return "Der höchste Wert aller Kreise.";
  if (hoeher === andere) return "Der niedrigste Wert aller Kreise.";
  if (niedriger === hoeher) return "Genau im Mittelfeld aller Kreise.";
  return niedriger > hoeher ? `Höher als in ${niedriger} der ${andere} anderen Kreise.` : `Niedriger als in ${hoeher} der ${andere} anderen Kreise.`;
}

function zeige() {
  const feld = alter(), k = gewaehlt && kreis(gewaehlt), land = k?.id.slice(0, 2);
  const imLand = land ? kreise.filter(x => x.id.startsWith(land)) : kreise;
  const wert = k ? k[feld][1] : quote(kreise, feld);

  $("gebiet").textContent = k?.name ?? "Deutschland";
  $("wert").textContent = ganz(wert);
  $("wert").classList.toggle("lang", wert > 100);
  $("erklaerung").textContent = `${KINDER[feld]} werden betreut`;
  $("urteil").textContent = k ? urteil(k, feld) : "Suchen Sie Ihren Ort und vergleichen Sie.";
  $("urteil").classList.toggle("leise", !k);

  $("anspruch").textContent = ANSPRUCH[feld] ?? ANSPRUCH.u3;

  const zeilen = [];
  if (k) zeilen.push(balken(k.name, wert, { eigen: true }));
  if (k && imLand.length > 1) zeilen.push(balken(LAENDER[land], quote(imLand, feld)));
  if (!k) zeilen.push(balken("Westen", quote(kreise.filter(x => !OSTEN.includes(x.id.slice(0, 2))), feld)),
    balken("Osten mit Berlin", quote(kreise.filter(x => OSTEN.includes(x.id.slice(0, 2))), feld)));
  zeilen.push(balken("Deutschland", quote(kreise, feld), { eigen: !k }));
  $("vergleich").replaceChildren(...zeilen);
  $("ueber100").hidden = !(wert > 100);
  $("rechnerisch").textContent = `${eins(wert)} Prozent`;

  const lang = ganztags(k ? [k] : kreise, feld), wer = feld === "a3" ? "betreuten Kindern dieses Alters" : "betreuten Kindern unter drei";
  $("ganztags").textContent = lang === null ? "" :
    `Von 100 ${wer} haben ${Math.round(lang)} einen Ganztagsplatz mit mehr als sieben Stunden am Tag.` + (k ? ` In Deutschland sind es ${Math.round(ganztags(kreise, feld))}.` : "");

  const nachbarn = k && karte ? karte.find(x => x.id === k.id).nachbarn.map(kreis) : [];
  $("nachbarn").hidden = !nachbarn.length;
  $("nachbarliste").replaceChildren(...[...nachbarn, k].filter(Boolean).sort((a, b) => b[feld][1] - a[feld][1])
    .map(x => balken(x.name, x[feld][1], x === k ? { eigen: true } : { wahl: x.id })));

  zeigeAlltag(k, land);
  zeigeLand(land, feld, quote(imLand, feld));
  faerbe(feld);
}

// Wege und Miete. Hängen nicht vom Alter des Kindes ab.
const WEGE = { grundschule: "Grundschule", supermarkt: "Supermarkt", hausarzt: "Hausarztpraxis", apotheke: "Apotheke" };
function zeigeAlltag(k, land) {
  const satz = id => familie.find(x => x.id === id), hier = satz(k?.id ?? "de"), de = satz("de"), jahre = satz("jahre");
  $("alltag").textContent = `Alltag: ${k?.name ?? "Deutschland"}`;
  $("wege").replaceChildren(...Object.entries(WEGE).map(([feld, name]) => {
    const zeile = balken(name, hier[feld], { eigen: true, marke: k ? de[feld] : null });
    if (k) zeile.querySelector(".name").append(element("small", ` Deutschland ${ganz(de[feld])}`));
    return zeile;
  }));
  $("wege").nextElementSibling.firstChild.textContent = k ? "Der Strich zeigt den Wert für Deutschland. Stand " : "Stand ";
  $("wege-stand").textContent = [...new Set(Object.keys(WEGE).map(f => jahre[f]))].sort().join(" und ");
  const hoechstens = Math.max(...familie.filter(x => x.id !== "jahre").map(x => x.miete));
  const zeile = (name, wert, eigen) => balken(name, wert, { eigen, hoechstens, text: `${Math.round(wert)} €` });
  $("miete").replaceChildren(...[
    k && zeile(k.name, hier.miete, true),
    k && k.name !== LAENDER[land] && zeile(LAENDER[land], satz(land).miete),
    zeile("Deutschland", de.miete, !k),
  ].filter(Boolean));
  $("miete-stand").textContent = standText(jahre.miete);
  $("gemeinsam").hidden = !hier.gemeinsam;
}

function zeigeLand(land, feld, betreut) {
  const w = werte.werte, s = land ?? "de", wo = land ? LAENDER[land] : "Deutschland", im = land === "10" ? "Im Saarland" : `In ${wo}`;
  // Ab drei Jahren liegt der Wunsch überall nahe 100. Dort zeigen wir nur den Wert für Deutschland.
  const jeLand = feld !== "a3", wunsch = jeLand ? w[feld === "a1" ? "wunschEinjaehrige" : "wunschZweijaehrige"].wert[s] : w.wunschDreijaehrige.wert;
  $("land-titel").textContent = `Was Eltern in ${jeLand ? wo : "Deutschland"} wünschen`.replace("in Saarland", "im Saarland");
  $("wunsch-text").textContent = `${jeLand ? im : "In Deutschland"} wünschen sich ${wunsch} von 100 Eltern ${{ a1: "Einjähriger", a2: "Zweijähriger", a3: "Dreijähriger" }[feld]} einen Platz.` +
    ` Betreut werden ${jeLand ? "" : `${im.replace("I", "i")} `}${Math.round(betreut)} von 100 ${{ a1: "Einjährigen", a2: "Zweijährigen", a3: "Drei- bis Fünfjährigen" }[feld]}.`;
  $("wunsch").replaceChildren(balken(jeLand ? "Wunsch" : "Wunsch in Deutschland", wunsch),
    balken(jeLand ? "Betreut" : `Betreut in ${wo}`.replace("in Saarland", "im Saarland"), betreut, { eigen: true }));
  const satz = feld === "a3" ? w.jeFachkraftAb3.wert : w.jeFachkraftU3.wert;
  $("personal").textContent = `${feld === "a3" ? "Ab drei Jahren" : "Unter drei Jahren"} kommen rechnerisch ${eins(satz[s])} Kinder auf eine Fachkraft` +
    (land ? `, in Deutschland ${eins(satz.de)}.` : ".") + " Weniger Kinder je Fachkraft heißt mehr Zeit für jedes.";
  $("stunden").textContent = ["", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht"][w.anspruchStunden.wert] ?? w.anspruchStunden.wert;
  const g = w.grundschuleGanztag.wert;
  $("schule").textContent = `Im Schuljahr 2024/25 nutzten ${g.west} von 100 Grundschulkindern im Westen ein Ganztagsangebot, im Osten mit Berlin ${g.ost}.`;
}

function faerbe(feld) {
  const grenzen = stufen(kreise, feld);
  for (const p of $("landkarte").querySelectorAll("[data-id]"))
    p.setAttribute("class", `s${stufe(kreis(p.dataset.id)[feld][1], grenzen)}`);
  const k = gewaehlt && kreis(gewaehlt);
  const umriss = $("umriss");
  if (umriss) umriss.setAttribute("d", k ? karte.find(x => x.id === k.id).d : "");
  $("kartenzeile").textContent = k ? `${k.name}: ${ganz(k[feld][1])}` : "Tippen Sie auf einen Kreis.";
  $("legende").replaceChildren(...[0, 1, 2, 3, 4].map(i => {
    const text = i === 0 ? `unter ${Math.round(grenzen[0])}` : i === 4 ? `ab ${Math.round(grenzen[3])} %` : `ab ${Math.round(grenzen[i - 1])}`;
    return element("li", text, `s${i}`);
  }));
}

function zeichne() {
  const feld = $("landkarte"), grenzen = karte.find(x => x.id === "grenzen");
  feld.setAttribute("viewBox", `-8 -8 ${grenzen.masse[0] + 16} ${grenzen.masse[1] + 16}`);
  feld.replaceChildren(
    ...karte.filter(x => x !== grenzen).map(x => svg("path", { d: x.d, "data-id": x.id })),
    svg("path", { d: grenzen.d, class: "grenzen" }), svg("path", { id: "umriss", d: "" }));
  feld.addEventListener("click", e => e.target.dataset.id && waehle(e.target.dataset.id));
  feld.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse" || !e.target.dataset.id) return;
    const k = kreis(e.target.dataset.id);
    $("kartenzeile").textContent = `${k.name}: ${ganz(k[alter()][1])}`;
  });
  feld.addEventListener("pointerleave", () => faerbe(alter()));
}

function waehle(id) {
  gewaehlt = id;
  history.replaceState(null, "", `#${id}`);
  zeige();
}

// Suchfeld mit Vorschlägen
let treffer = [], aktiv = -1;
function markiere(nr) {
  aktiv = nr;
  [...$("treffer").children].forEach((li, i) => li.setAttribute("aria-selected", i === nr));
  if (nr >= 0) {
    $("ort").setAttribute("aria-activedescendant", `t${nr}`);
    $("treffer").children[nr].scrollIntoView({ block: "nearest" });
  } else $("ort").removeAttribute("aria-activedescendant");
}
function schliesse() {
  $("treffer").hidden = true;
  $("ort").setAttribute("aria-expanded", "false");
  markiere(-1);
}
function uebernimm(t) {
  $("ort").value = t.ort && t.ort !== t.name ? `${t.ort}` : t.name;
  $("suche-status").textContent = "";
  schliesse();
  waehle(t.id);
}
function verwerfe() {
  gewaehlt = null;
  history.replaceState(null, "", location.pathname + location.search);
  zeige();
}
function schlageVor() {
  const text = $("ort").value;
  treffer = suche(text, kreise, orte);
  $("treffer").replaceChildren(...treffer.map((t, i) => {
    const li = Object.assign(element("li"), { id: `t${i}` });
    li.setAttribute("role", "option");
    li.append(element("span", t.ort ?? t.name), ...(t.ort ? [element("small", t.name)] : [element("small", LAENDER[t.id.slice(0, 2)])]));
    li.addEventListener("pointerdown", e => e.preventDefault());
    li.addEventListener("click", () => uebernimm(t));
    return li;
  }));
  markiere(-1);
  $("treffer").hidden = !treffer.length;
  $("ort").setAttribute("aria-expanded", String(treffer.length > 0));
  const leer = !treffer.length && (/^\s*\d{5,}\s*$/.test(text) || (!/^\s*\d/.test(text) && text.trim().length > 2));
  $("suche-status").textContent = leer ? "Nichts gefunden. Bitte prüfen Sie die Schreibweise oder wählen Sie den Kreis auf der Karte. Bei einem Stadtteil hilft der Name der Stadt." : "";
  // Sonst stünde unter der erfolglosen Suche noch der Kreis von vorher.
  if (leer && gewaehlt) verwerfe();
  // Eine Postleitzahl in nur einem Kreis braucht keinen weiteren Schritt.
  if (treffer.length === 1 && /^\s*\d{5}\s*$/.test(text)) {
    schliesse();
    waehle(treffer[0].id);
  }
}

$("form").addEventListener("submit", e => e.preventDefault());
try {
  const [quellen, w, k, o, m, f] = await Promise.all(["quellen.json", "werte.json", "kreise.json", "orte.json", "karte.json", "familie.json"].map(lade));
  [werte, kreise, orte, karte, familie] = [w, k, o, m, f];
  $("quellen").replaceChildren(...quellen.map(q => {
    const punkt = element("li");
    punkt.append(Object.assign(element("a", q.name), { href: q.url, rel: "noopener" }), ` Stand ${standText(q.stand)}. Lizenz: `,
      Object.assign(element("a", q.lizenz.name), { href: q.lizenz.url, rel: "noopener" }), ".");
    return punkt;
  }));
  const stichtag = standText(quellen.find(q => q.id === "kita").stand);
  $("stichtag").textContent = $("stand").textContent = stichtag;
  $("wunsch-stand").textContent = `Wunsch: Elternbefragung ${standText(quellen.find(q => q.id === "bedarf").stand)}. Betreut: amtliche Quote, ${stichtag}.`;
  $("warnung").hidden = !(quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q)) || ueberfaellig(werte.pruefenBis));

  zeichne();
  const lies = () => { const id = location.hash.slice(1); gewaehlt = kreis(id) ? id : null; if (gewaehlt) $("ort").value = kreis(id).name; };
  lies();
  addEventListener("hashchange", () => { lies(); zeige(); });
  zeige();

  $("form").addEventListener("change", e => e.target.name === "alter" && zeige());
  $("ort").addEventListener("input", schlageVor);
  $("ort").addEventListener("focus", () => $("ort").select());
  $("ort").addEventListener("blur", schliesse);
  $("ort").addEventListener("keydown", e => {
    if (e.key === "Escape") return schliesse();
    if (e.key === "Enter") {
      e.preventDefault();
      if (!$("treffer").hidden && treffer.length) uebernimm(treffer[Math.max(aktiv, 0)]);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || $("treffer").hidden) return;
    e.preventDefault();
    markiere((aktiv + (e.key === "ArrowDown" ? 1 : aktiv < 0 ? 0 : -1) + treffer.length) % treffer.length);
  });
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "kita-check:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
