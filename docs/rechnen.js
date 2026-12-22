// Rechenkern ohne Bezug zur Oberfläche.
// AUSFÜLLEN: Beispielrechnung durch die echte ersetzen.
export function berechne(betrag, werte) {
  if (!(betrag > 0)) return null;
  return betrag * werte.beispielsatz.wert;
}

// Liest deutsche Eingaben: "1.234,5", "1 234", "12,5".
export function zahl(text) {
  const t = text.trim().replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+([.,]\d+)?$/.test(t)) return NaN;
  return Number(/^\d{1,3}(\.\d{3})+(,|$)/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", "."));
}
