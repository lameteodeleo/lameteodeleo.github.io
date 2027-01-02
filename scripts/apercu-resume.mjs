// Contrôle du résumé du 13 (essai du prochain Reel) avec les vraies prévisions : rien n'est publié, rien n'est enregistré.
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import { verifierResume } from "./verif-resume.mjs";
const nav = await chromium.launch({ channel: "chrome" }), page = await nav.newPage();
await page.goto("https://lameteodeleo.fr/?robot=" + Date.now(), { waitUntil: "load", timeout: 60000 });
await page.waitForFunction(() => typeof DATA !== "undefined" && DATA && DATA.maj && DATA.par, null, { timeout: 60000 });
const code = await readFile("scripts/resume13.js", "utf8");
const R = await page.evaluate(c => {
  (0, eval)(c.replace("const HAB13=", "var HAB13=").replace("const mediane13=", "var mediane13=") + ";window.resume13=resume13;");
  const out = { maj: String(DATA.maj), reel: enReel(), inconnues: COMMUNES.filter(c => c.dep === "13" && !HAB13[c.n]).map(c => c.n), jours: [] };
  for (let J = 0; J < 7; J++) {
    const r = resume13(J), S = {};
    for (const k of ["mc", "aix", "berre", "salon", "arles"]) {
      const M = COMMUNES.filter(c => c.dep === "13" && c.s === k).map(c => [c.n, reel(c, J), DATA.par[c.n].h[J]]).filter(x => x[1]);
      const e = f => { const a = M.map(f).sort((x, y) => x - y); return a[0] + "/" + a[a.length >> 1] + "/" + a[a.length - 1]; };
      const t = {}; M.forEach(x => { t[x[1].ico] = (t[x[1].ico] || 0) + 1; });
      S[k] = "min " + e(x => x[1].min) + " max " + e(x => x[1].max) + " raf " + e(x => x[1].raf) + " mm " + e(x => x[1].pl) + " " + JSON.stringify(t);
    }
    const mh = DATA.par["Marseille"].h[J].map(e => e[0] + "°/" + e[1] + "/" + e[2] + "%/" + e[3] + "/" + e[5] + "mm").join("  ");
    let vj = ""; try { vj = bilanDep(J).vj || ""; } catch (e) {}
    out.jours.push({ J, date: DATA.par["Marseille"].d[J][0], r, S, mh, vj });
  }
  return out;
}, code);
const brutes = await (await fetch("https://lameteodeleo.fr/data/meteo.json?x=" + Date.now())).json();
console.log("Prévisions du", R.maj, "| réelles :", R.reel, "| communes sans habitants :", R.inconnues.join(", ") || "aucune");
for (const d of R.jours) {
  console.log("\n=== " + d.date + " ===" + (d.vj ? "  [" + d.vj + "]" : ""));
  console.log(d.r.erreur ? "BLOQUÉ : " + d.r.erreur : d.r.titre + " | " + d.r.ligne + " | " + d.r.blocs.map(b => b[0] + " " + b[1] + " " + b[2] + "°").join(" · ") + " | " + JSON.stringify(d.r.controle));
  if (!d.r.erreur) { const V = verifierResume(brutes, d.date, d.r); console.log("   VERIF " + (V.erreurs.length ? "DÉSACCORD : " + V.erreurs.join(" ; ") : "d'accord ✔") + " | " + V.details); }
  for (const [k, v] of Object.entries(d.S)) console.log("   " + k.padEnd(6) + v);
  console.log("   Marseille 7-21 h : " + d.mh);
}
await nav.close();
