// Aperçu des partages (« Défier un proche », « Envoyer ce sourire ») sur le site en ligne, sans rien envoyer : captures dans demos/partages
import { createRequire } from "module"; import { mkdirSync, writeFileSync } from "fs";
const require = createRequire(import.meta.url); const { chromium } = require("playwright-core");
const SITE = "https://lameteodeleo.fr", OUT = "demos/partages/"; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(), ctx = () => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR", isMobile: true, hasTouch: true, serviceWorkers: "block" });
const faux = () => { window.__env = []; navigator.canShare = () => true; navigator.share = async o => { const f = o.files && o.files[0]; const b64 = f ? await new Promise(r => { const R = new FileReader(); R.onload = () => r(R.result.split(",")[1]); R.readAsDataURL(f); }) : null; window.__env.push({ t: o.text, b64 }); }; };
const page = async c => { await c.addInitScript(faux); const p = await c.newPage(); p.on("pageerror", e => console.log("ERREUR", e.message)); await p.route(/umami/, r => r.abort()); return p; };
const shot = async (p, sel, n) => { const e = await p.$(sel); if (!e) return console.log("absent", sel); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await e.screenshot({ path: OUT + n + ".png" }); };
let c = await ctx(), p = await page(c); await p.goto(SITE + "/?boucle=1&commune=Aubagne", { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
await p.click("#jeuGo"); await p.waitForTimeout(800); await shot(p, "#jeu", "1-apres-pronostic"); await p.click("#jeuDefier"); await p.waitForTimeout(3000);
let e = await p.evaluate(() => window.__env); console.log("DÉFI :", e[0].t); writeFileSync(OUT + "2-image-defi.jpg", Buffer.from(e[0].b64, "base64")); const lien = e[0].t.match(/https:\S+/)[0];
await shot(p, "#motBox", "5-carte-sourire"); await p.click("#share"); await p.waitForTimeout(3000); e = await p.evaluate(() => window.__env); console.log("SOURIRE :", e[1].t); writeFileSync(OUT + "6-image-sourire.jpg", Buffer.from(e[1].b64, "base64")); await c.close();
c = await ctx(); p = await page(c); await p.goto(lien + "&boucle=1", { waitUntil: "networkidle" }); await p.waitForTimeout(4000); await p.screenshot({ path: OUT + "3-arrivee.png" }); await p.click("#jeuPlus"); await p.click("#jeuGo"); await p.waitForTimeout(800); await shot(p, "#jeu", "4-proche-a-joue"); await b.close();
