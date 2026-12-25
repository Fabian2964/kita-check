# Wie viele Kinder haben in meinem Kreis einen Kitaplatz?

Ort oder Postleitzahl eingeben und sehen, wie viele Kinder im Alter des eigenen Kindes im Kreis betreut werden, verglichen mit Nachbarkreisen, Land und Deutschland. Statische Seite in `docs/`, alle Eingaben bleiben im Browser.

**Zur Seite: https://fabian2964.github.io/kita-check/**

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`, einzelne Rechengrößen in `docs/daten/werte.json`. Die Seite zeigt beides an.

| Datei | Inhalt | Aktualisierung |
|---|---|---|
| `kreise.json` | betreute Kinder und Quoten je Alter für alle 401 Kreise, Ganztagskinder | automatisch |
| `familie.json` | Wege zu Grundschule, Supermarkt, Hausarztpraxis und Apotheke, Angebotsmieten je Kreis, Land und Deutschland | automatisch |
| `karte.json` | vereinfachte Kreisgrenzen als SVG-Pfade, Nachbarkreise | automatisch |
| `orte.json` | Postleitzahlen und Gemeinden je Kreis | von Hand, aus dem Projekt adress-check |
| `werte.json` | Elternwunsch, Kinder je Fachkraft, Ganztag in der Grundschule | von Hand |

Hauptquelle sind die CSV-Dateien hinter den [Kita-Karten der Statistischen Ämter](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Soziales/Kindertagesbetreuung/kindertagesbetreuung-karte.html), Stichtag 1. März, jährlich neu gegen Jahresende. Eine offizielle Schnittstelle ist das nicht: Ändert sich der Aufbau, bricht `werkzeug/laden.mjs` ab und die alte Fassung bleibt online.

Wege und Mieten kommen aus [INKAR](https://www.inkar.de/) des BBSR, über die Schnittstelle hinter der Anwendung. Sie ist nicht dokumentiert. Fällt sie aus oder ändert sich der Aufbau, warnt `werkzeug/laden.mjs`, die alte Fassung bleibt stehen und die Kitadaten werden trotzdem aktualisiert. Der Server schickt ein Zwischenzertifikat nicht mit, `werkzeug/inkar-kette.pem` ergänzt es (lokal: `NODE_EXTRA_CA_CERTS=werkzeug/inkar-kette.pem npm run daten`). Die Bundeswerte sind mit den [BBSR-Analysen 01/2025](https://epflicht.ulb.uni-bonn.de/download/pdf/786806) abgeglichen.

Geprüft und nicht aufgenommen (24. Dezember 2026):

| Thema | Grund |
|---|---|
| Spielplätze | keine amtliche bundesweite Statistik gefunden. OpenStreetMap hat Zahlen, die Vollständigkeit je Kreis ist unbekannt |
| Zahl der Schulen (INKAR) | alle 53 Kreise in Nordrhein-Westfalen stehen auf 0 |
| Kinderärzte (INKAR) | laut BBSR teils geschätzt und nicht verbindlich, Landshut verdreifacht sich in einem Jahr |
| Schwimmbäder (INKAR) | Berlin fällt in einem Jahr von 111 auf 73, Badestellen zählen mit |
| Erholungsfläche (INKAR) | ostdeutsche Flächenländer außer Sachsen beim Mehrfachen des Westens, vermutlich andere Zuordnung |
| Abgänge ohne Schulabschluss (INKAR) | Hamburg, Münster und Aschaffenburg 2023 gleich wie 2022, vermutlich fortgeschrieben |

Bekannte Lücken:
- Wege Stand 2023, Mieten Stand 2024. Hanau und Main-Kinzig-Kreis nur gemeinsam
- Ganztag für Ein- und Zweijährige nur für alle unter drei zusammen
- Zuordnung von Postleitzahlen zu Kreisen über Einwohner im Zensus-Raster. Postfächer und Großempfänger fehlen
- Quoten über 100 Prozent bei Drei- bis Fünfjährigen in einigen Städten
- Die Werte des Deutschen Jugendinstituts stehen nur in Diagrammen (Abbildungen 1.3 und 1.4) und sind aus dem Text der PDF-Datei übernommen. Ein Test vergleicht sie mit den Werten für alle unter drei Jahren (Abbildung 1.1)
- Stadtteile findet die Suche nur für Berlin und Hamburg, die Liste steht in `docs/rechnen.js`

### Aktualisieren

1. Kreisdaten und Grenzen lädt GitHub täglich selbst. Nach einem neuen Jahrgang (auch von INKAR) die amtlichen Vergleichswerte in `tests/rechnen.test.mjs` und die Erwartungen in `e2e/` nachziehen.
2. Jeden Sommer: neuer Kinderbetreuungsreport und Personal-Kind-Schlüssel in `werte.json`, dazu `stand` in `quellen.json` und `pruefenBis`.
3. Bei neuen Kreisen (zuletzt Hanau 2026) `orte.json` neu erzeugen. Ein Test meldet fehlende Kreise.

`orte.json` steht wegen der Postleitzahlen von OpenStreetMap unter der [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm start` | Vorschau unter http://localhost:8123 |
| `npm run daten` | neue Daten laden |
| `npm test` | Rechenkern und Datenprüfung testen |
| `npm run pruefen` | zeigt, was für den Entwurf noch fehlt |
| `npm run pruefen:veroeffentlichen` | zeigt, was vor der Veröffentlichung noch fehlt |
| `npm run test:e2e` | Bedienung und Barrierefreiheit, legt Bilder in `bilder/` ab |

## Grenzen

Die Quote zeigt, wie viele Kinder betreut werden, nicht wie viele Plätze frei sind oder wie gut eine Kita ist. Wartelisten und Gebühren fehlen. Zum Ganztag an Grundschulen haben wir keine bundesweit vergleichbaren Kreiszahlen gefunden.

## Später

- Personal je Kreis aus dem Ländermonitor, sobald die Nutzung geklärt ist
- Ganztag an Grundschulen je Kreis für Länder, die ihn veröffentlichen, etwa Nordrhein-Westfalen
- Zwei Kreise direkt vergleichen, Fristen für Anmeldungen

## Veröffentlichen

Was auf `main` alle Prüfungen besteht, geht automatisch online. Die Freigabe steht in `projekt.json`.
