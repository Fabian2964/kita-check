import assert from "node:assert/strict";
import test from "node:test";
import { berechne, zahl } from "../docs/rechnen.js";

// AUSFÜLLEN: mindestens ein extern veröffentlichtes Beispiel nachrechnen, Link in den Kommentar.
test("rechnet mit den hinterlegten Werten", () => {
  assert.equal(berechne(1000, { beispielsatz: { wert: 0.5 } }), 500);
  assert.equal(berechne(NaN, { beispielsatz: { wert: 0.5 } }), null);
});

test("liest deutsche Zahlen", () => {
  assert.equal(zahl("1.234,5"), 1234.5);
  assert.equal(zahl("12,5"), 12.5);
  assert.equal(zahl("200 000"), 200000);
  assert.equal(zahl("1.000"), 1000);
  assert.ok(Number.isNaN(zahl("abc")));
  assert.ok(Number.isNaN(zahl("")));
});
