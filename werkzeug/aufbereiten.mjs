// Macht aus den Rohdateien von Destatis saubere Einträge. Ohne Netz testbar.

// Liest die CSV-Dateien der Destatis-Karten: Semikolon, Dezimalkomma, "-" und "." für keine Angabe.
export function liesCsv(text, spalten) {
  const [kopf, ...zeilen] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/)
    .map(z => [...z.matchAll(/(?:^|;)(?:"([^"]*)"|([^;]*))/g)].map(t => t[1] ?? t[2]));
  const fehlend = ["RS", "NAME", ...spalten].filter(s => !kopf.includes(s));
  if (fehlend.length) throw new Error(`Aufbau geändert, Spalte fehlt: ${fehlend.join(", ")}`);
  return new Map(zeilen.filter(z => /^\d{5}$/.test(z[0])).map(z => {
    const satz = { name: z[kopf.indexOf("NAME")] };
    for (const s of spalten) {
      const roh = z[kopf.indexOf(s)]?.trim() ?? "";
      if (!/^(-|\.|)$|^\d+(,\d+)?$/.test(roh)) throw new Error(`${z[0]} ${s}: „${roh}“ ist keine Zahl`);
      satz[s] = /^\d/.test(roh) ? Number(roh.replace(",", ".")) : null;
    }
    return [z[0], satz];
  }));
}

// "Göttingen, Landkreis" → "Landkreis Göttingen", "Kiel, kreisfreie Stadt" → "Kiel", "Enzkreis, Landkreis" → "Enzkreis"
export function kreisname(roh) {
  const [name, art = ""] = roh.split(",").map(t => t.trim());
  if (!/^(Landkreis|Kreis|Regionalverband)$/.test(art) || /^(Städteregion|Region)\b|kreis$/i.test(name)) return name;
  return `${art} ${name}`;
}

export function kreise(quote, ganztag) {
  return [...quote].map(([id, q]) => {
    const g = ganztag.get(id);
    if (!g) throw new Error(`${id}: fehlt in den Ganztagsdaten`);
    const eintrag = {
      id, name: kreisname(q.name),
      // Je Altersgruppe: betreute Kinder und Quote in Prozent
      u3: [q.bk_u3, q.ant_bk_u3], a1: [q.bk_1bu2, q.ant_bk_1bu2], a2: [q.bk_2bu3, q.ant_bk_2bu3], a3: [q.bk_3bu6, q.ant_bk_3bu6],
      // Kinder mit mehr als sieben Stunden durchgehend am Tag
      gu3: g.bkg_u3, ga3: g.bkg_3bu6,
    };
    for (const feld of ["u3", "a1", "a2", "a3"]) {
      const [zahl, anteil] = eintrag[feld];
      if (!(zahl > 0) || !(anteil > 0) || anteil > 130) throw new Error(`${id} ${feld}: unplausibel (${zahl}, ${anteil})`);
    }
    if (eintrag.gu3 > eintrag.u3[0] || eintrag.ga3 > eintrag.a3[0]) throw new Error(`${id}: mehr Ganztagskinder als betreute Kinder`);
    return eintrag;
  }).sort((a, b) => a.id.localeCompare(b.id));
}

// Wandelt TopoJSON in SVG-Pfade um und bestimmt Nachbarn über gemeinsame Grenzlinien.
export function karte(topo, breite = 1600) {
  const formen = Object.values(topo.objects)[0].geometries;
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const linien = topo.arcs.map(bogen => {
    let x = 0, y = 0;
    return bogen.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]);
  });
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of linien.flat()) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = breite / (x1 - x0);
  const punkte = linien.map(l => l.map(([x, y]) => [Math.round((x - x0) * f), Math.round((y1 - y) * f)]));

  const pfad = (liste, zu) => {
    let [px, py] = liste[0], d = `M${px} ${py}l`;
    const teile = [];
    for (const [x, y] of liste.slice(1)) {
      if (x === px && y === py) continue;
      teile.push(`${x - px} ${y - py}`);
      [px, py] = [x, y];
    }
    return teile.length ? d + teile.join(" ") + (zu ? "z" : "") : "";
  };
  const ring = boegen => boegen.flatMap((nr, i) => {
    const l = nr < 0 ? [...punkte[~nr]].reverse() : punkte[nr];
    return i ? l.slice(1) : l;
  });

  const anlieger = new Map();
  const eintraege = formen.map(form => {
    const id = form.properties.ARS.slice(0, 5);
    const flaechen = form.type === "Polygon" ? [form.arcs] : form.arcs;
    for (const nr of flaechen.flat(2)) {
      const k = nr < 0 ? ~nr : nr;
      anlieger.set(k, (anlieger.get(k) ?? new Set()).add(id));
    }
    return { id, d: flaechen.flat().map(r => pfad(ring(r), true)).join("") };
  });
  for (const e of eintraege)
    e.nachbarn = [...new Set([...anlieger.values()].filter(s => s.has(e.id)).flatMap(s => [...s]))].filter(id => id !== e.id).sort();
  // Ländergrenzen: Linien zwischen Kreisen verschiedener Länder
  const grenzen = [...anlieger].filter(([, s]) => new Set([...s].map(id => id.slice(0, 2))).size > 1).map(([k]) => pfad(punkte[k])).join("");
  eintraege.sort((a, b) => a.id.localeCompare(b.id));
  return [...eintraege, { id: "grenzen", d: grenzen, masse: [breite, Math.ceil((y1 - y0) * f)] }];
}

// Baut aus den INKAR-Antworten je Kreis, Land ("06") und Deutschland ("de") einen Eintrag.
// roh: { feld: { jahr, daten: [{ Schlüssel, Raumbezug, Wert }] } }
export function familie(roh, kreisIds) {
  const eintraege = new Map();
  for (const [feld, { daten, grenzen: [von, bis] }] of Object.entries(roh)) {
    for (const d of daten) {
      const id = d.Raumbezug === "BU" ? "de" : d["Schlüssel"];
      if (!/^(de|\d\d|\d{5})$/.test(id)) throw new Error(`INKAR ${feld}: Schlüssel „${id}“ unbekannt`);
      if (typeof d.Wert !== "number" || d.Wert < von || d.Wert > bis) throw new Error(`INKAR ${id} ${feld}: unplausibel (${d.Wert})`);
      if (!eintraege.has(id)) eintraege.set(id, { id });
      eintraege.get(id)[feld] = Math.round(d.Wert * 10) / 10;
    }
  }
  // Hanau ist seit 2026 ein eigener Kreis, INKAR kennt nur den früheren Main-Kinzig-Kreis.
  const frueher = eintraege.get("06435");
  if (frueher && kreisIds.includes("06415") && !eintraege.has("06415")) {
    eintraege.set("06415", { ...frueher, id: "06415", gemeinsam: true });
    frueher.gemeinsam = true;
  }
  const felder = Object.keys(roh), laender = [...new Set(kreisIds.map(id => id.slice(0, 2)))];
  for (const id of [...kreisIds, ...laender, "de"])
    for (const feld of felder) if (eintraege.get(id)?.[feld] === undefined) throw new Error(`INKAR ${id}: ${feld} fehlt`);
  return [
    ...[...eintraege.values()].sort((a, b) => a.id.localeCompare(b.id)),
    { id: "jahre", ...Object.fromEntries(felder.map(f => [f, roh[f].jahr])) },
  ];
}
