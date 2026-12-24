import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Allgemeine Prüfungen, gelten für jede Themenseite.
for (const farbe of ["light", "dark"]) {
  test(`ist barrierefrei und zeigt keine Fehler (${farbe})`, async ({ page }) => {
    const fehler = [];
    page.on("console", m => m.type() === "error" && fehler.push(m.text()));
    page.on("pageerror", e => fehler.push(e.message));
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    for (const auf of await page.locator("details > summary").all()) await auf.click();
    // Vor axe prüfen: Testwerkzeuge fügen eigene Stile ein, die die Inhaltsrichtlinie in WebKit meldet.
    expect(fehler).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" | ")}`)).toEqual([]);
  });

  test(`legt ein Bild ab (${farbe})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    await page.screenshot({ path: `bilder/${info.project.name}-${farbe}.png`, fullPage: true });
  });
}

test("passt auf 320 Pixel Breite", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("sendet nichts nach außen", async ({ page }) => {
  const fremd = [];
  page.on("request", r => new URL(r.url()).origin !== "http://localhost:8123" && fremd.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(fremd).toEqual([]);
});

for (const [eingabe, name] of [["61348", "Hochtaunuskreis"], ["Hanau", "Hanau"]]) {
  test(`führt von ${eingabe} zum Ergebnis`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#wert")).toHaveText("39 %");
    await page.getByLabel("Ort, Postleitzahl oder Kreis").fill(eingabe);
    if (eingabe === "Hanau") await page.keyboard.press("Enter");
    await expect(page.locator("#gebiet")).toHaveText(name);
    await expect(page.locator("#nachbarliste li")).not.toHaveCount(0);
    await expect(page.locator("#umriss")).toHaveAttribute("d", /^M/);
  });
}

test("zeigt den Hochtaunuskreis wie in der Quelle", async ({ page }) => {
  // Destatis, 1. März 2026: 40,6 Prozent unter drei. Gemeinde im Kreis über die Vorschlagsliste wählen.
  await page.goto("/");
  await page.getByRole("combobox").fill("Bad Homb");
  await expect(page.getByRole("option").first()).toContainText("Hochtaunuskreis");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page.locator("#wert")).toHaveText("44 %");
  await expect(page.locator("#urteil")).toHaveText("Höher als in 287 der 400 anderen Kreise.");
  await expect(page).toHaveURL(/#06434$/);
  await expect(page.locator("#land-titel")).toHaveText("Was Eltern in Hessen wünschen");
});

test("wechselt Alter und Nachbarkreis", async ({ page }) => {
  await page.goto("/#13003");
  await page.getByLabel("3 bis 5").check();
  await expect(page.locator("#wert")).toHaveText("über 100 %");
  await expect(page.locator("#ueber100")).toContainText("109,1 Prozent");
  await expect(page.locator("#urteil")).toHaveText("Der höchste Wert aller Kreise.");
  await expect(page.locator("#ueber100")).toBeVisible();
  await page.getByRole("button", { name: /Landkreis Rostock/ }).click();
  await expect(page.locator("#gebiet")).toHaveText("Landkreis Rostock");
});

test("wählt einen Kreis auf der Karte", async ({ page }) => {
  await page.goto("/");
  await page.locator('#landkarte [data-id="13071"]').click();
  await expect(page.locator("#gebiet")).toHaveText("Landkreis Mecklenburgische Seenplatte");
});

test("sagt, wenn nichts gefunden wird", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox").fill("99999");
  await expect(page.locator("#suche-status")).toContainText("Nichts gefunden");
  await expect(page.locator("#gebiet")).toHaveText("Deutschland");
});

test("lässt nach erfolgloser Suche keinen alten Kreis stehen", async ({ page }) => {
  await page.goto("/#06434");
  await expect(page.locator("#gebiet")).toHaveText("Hochtaunuskreis");
  await page.getByRole("combobox").fill("xyzxyz");
  await expect(page.locator("#suche-status")).toContainText("Nichts gefunden");
  await expect(page.locator("#gebiet")).toHaveText("Deutschland");
  await expect(page).not.toHaveURL(/#/);
});

test("zeigt Stichtag, Anspruch und Elternwunsch zum Alter", async ({ page }) => {
  await page.goto("/#06434");
  await expect(page.locator("#stand")).toHaveText("1. März 2026");
  await expect(page.locator("#anspruch")).toContainText("Vom ersten bis zum dritten Geburtstag");
  await expect(page.locator("#wunsch-text")).toHaveText("In Hessen wünschen sich 63 von 100 Eltern Einjähriger einen Platz. Betreut werden 38 von 100 Einjährigen.");
  await page.getByLabel("2 Jahre").check();
  await expect(page.locator("#wunsch-text")).toContainText("80 von 100 Eltern Zweijähriger");
  await page.getByLabel("3 bis 5").check();
  await expect(page.locator("#anspruch")).toContainText("bis zur Einschulung");
  await expect(page.locator("#wunsch-text")).toHaveText("In Deutschland wünschen sich 98 von 100 Eltern Dreijähriger einen Platz. Betreut werden in Hessen 96 von 100 Drei- bis Fünfjährigen.");
});

test("bleibt mit offener Vorschlagsliste barrierefrei", async ({ page }) => {
  await page.goto("/#06434");
  await page.getByRole("combobox").fill("neu");
  await expect(page.getByRole("option")).toHaveCount(10);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" | ")}`)).toEqual([]);
});

test("zeigt Wege und Miete zum Kreis", async ({ page }) => {
  await page.goto("/#06434");
  await expect(page.locator("#alltag")).toHaveText("Alltag: Hochtaunuskreis");
  await expect(page.locator("#wege li").first()).toHaveText("Grundschule Deutschland 74 %84 %");
  await expect(page.locator("#miete li")).toHaveText(["Hochtaunuskreis12 €", "Hessen12 €", "Deutschland11 €"]);
  await expect(page.locator("#gemeinsam")).toBeHidden();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(v => v.id)).toEqual([]);
  await page.goto("/#06415");
  await expect(page.locator("#gemeinsam")).toBeVisible();
  await page.goto("/#11000");
  await expect(page.locator("#miete li")).toHaveCount(2);
});
