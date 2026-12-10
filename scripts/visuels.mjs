// Rend en image chaque visuel de demos/visuels (1080 × 1350), avec les vraies polices de l'appli
import { readdirSync } from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const dossier = new URL("../demos/visuels/", import.meta.url);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
for (const f of readdirSync(dossier).filter(f => f.endsWith(".html"))) {
  await p.goto(new URL(f, dossier).href, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await p.screenshot({ path: new URL(f.replace(/\.html$/, ".png"), dossier).pathname });
  console.log("rendu :", f);
}
await b.close();
