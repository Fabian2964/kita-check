# Kita und Ganztag: Wie gut ist mein Kreis für Familien?

AUSFÜLLEN: ein Satz, was die Seite beantwortet. Statische Seite in `docs/`, alle Eingaben bleiben im Browser.

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`, einzelne Rechengrößen in `docs/daten/werte.json`. Die Seite zeigt beides an.

AUSFÜLLEN: Art, Format, Umfang und bekannte Lücken der Hauptquelle.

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

AUSFÜLLEN: was das Ergebnis nicht berücksichtigt.

## Veröffentlichen

Erst wenn `freigabe` in `projekt.json` gesetzt ist, etwa `{ "von": "Fabian", "am": "2027-01-15" }`, stellt GitHub die Seite online. Diesen Eintrag gibt es nur nach Fabians ausdrücklichem Ja.
