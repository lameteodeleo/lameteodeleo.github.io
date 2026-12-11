// Aperçu du jeu sur le site en ligne, dans trois situations (sans rien publier) : captures dans demos/jeu
import { createRequire } from "module"; import { mkdirSync, writeFileSync } from "fs";
const require = createRequire(import.meta.url); const { chromium } = require("playwright-core");
const SITE = "https://lameteodeleo.fr", OUT = "demos/jeu"; mkdirSync(OUT, { recursive: true });
const iso = k => { const d = new Date(Date.now() + k * 864e5); return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); };
const j = await (await fetch(SITE + "/data/jeu.json?t=" + Date.now())).json();
let jour = null, st = null; for (const k of [-1, -2]) { const t = j.tx && j.tx[iso(k)]; if (t && Object.keys(t).length) { jour = iso(k); st = Object.keys(t)[0]; break; } }
console.log("Résultat de test :", jour, st);
// Audit des mesures : pour chaque jour, combien de stations ont une journée complète, et les heures manquantes
console.log("Jeu · mise à jour :", j.maj, "· stations :", Object.keys(j.stations || {}).length);
for (const d of Object.keys(j.h || {}).sort()) {
  const S = j.h[d], ids = Object.keys(S), compl = ids.filter(id => (j.tx[d] || {})[id] && j.tx[d][id][1]);
  const manq = ids.filter(id => !compl.includes(id)).map(id => (j.stations[id] || {}).n + " (" + [...Array(16)].map((_, k) => k + 7).filter(h => S[id][h] == null).join(",") + ")");
  console.log("Jeu", d, ":", ids.length, "stations,", compl.length, "complètes", manq.length ? "· incomplètes : " + manq.join(" ; ") : "");
}
const echant = Object.keys(j.tx || {}).sort().slice(-3, -1);
for (const d of echant) console.log("Jeu max", d, ":", Object.entries(j.tx[d]).slice(0, 8).map(([id, v]) => (j.stations[id] || {}).n + " " + v[0] + "°").join(" · "));

const base = { p: {}, b: { b1: 1, b3: 1 }, mois: { [iso(0).slice(0, 7)]: 44 }, ne: 9, se: 13.5, vr: {} };
if (jour) { base.p[jour] = { n: "Saint-Cannat", st, v: 6 }; base.vr[jour] = Date.now() - 3 * 36e5; }
const etats = [["1-avant-de-jouer", base, false], ["2-pari-fait", { ...base, p: { ...base.p, [iso(1)]: { n: "Saint-Cannat", st, v: 9 } } }, false], ["3-points-ouverts", base, true]];
const b = await chromium.launch();
for (const [nom, d, ouvrir] of etats) {
  const p = await b.newPage({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR" });
  await p.addInitScript(x => { try { localStorage.setItem("meteoenrire-jeu", x); } catch (e) {} }, JSON.stringify(d));
  await p.goto(SITE + "/?robot=apercu", { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  if (ouvrir) { await p.click("#jeuPts").catch(e => console.log("pas de bouton points", e.message)); await p.waitForTimeout(500); }
  const vis = await p.evaluate(() => ({ rappel: !document.getElementById("jeuRappel")?.hidden, legende: !document.getElementById("barNote")?.hidden }));
  console.log(nom, "petite carte Jouer visible :", vis.rappel, "· légende visible :", vis.legende);
  const s = await p.$("#jeuSec"); if (s) { await s.scrollIntoViewIfNeeded(); await s.screenshot({ path: `${OUT}/${nom}.png` }); } else console.log("section du jeu absente");
  await p.close();
}
await b.close();

// Aperçu de « Le 13 secteur par secteur » avec les vraies prévisions (aujourd'hui, puis demain avec un secteur ouvert)
{
  const b2 = await chromium.launch();
  const p = await b2.newPage({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR" });
  await p.goto(SITE + "/?robot=apercu#secteurs", { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  let s = await p.$("#sgrid"); if (s) { await s.scrollIntoViewIfNeeded(); await s.screenshot({ path: `${OUT}/4-secteurs-aujourdhui.png` }); }
  await p.click("#mapJ1").catch(() => {}); await p.waitForTimeout(600);
  await p.click('.sech[data-k="salon"]').catch(() => {}); await p.waitForTimeout(400);
  s = await p.$("#sgrid"); if (s) await s.screenshot({ path: `${OUT}/5-secteurs-demain.png` });
  console.log("secteurs :", await p.evaluate(() => [...document.querySelectorAll(".sech")].map(x => x.innerText.replace(/\s+/g, " ")).join(" | ")));
  await b2.close();
}

// Aperçu du résumé de « Ma météo » (encadré sous les températures) pour quelques communes
{
  const b3 = await chromium.launch();
  for (const n of ["Aix-en-Provence", "Marseille", "Arles"]) {
    const p = await b3.newPage({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?robot=apercu&commune=" + encodeURIComponent(n), { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
    const s = await p.$(".hero"); const slug = n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, "-");
    if (s) await s.screenshot({ path: `${OUT}/6-resume-${slug}.png` });
    console.log("résumé", n, ":", await p.evaluate(() => document.getElementById("resume")?.innerText.replace(/\n/g, " | ")));
    await p.close();
  }
  await b3.close();
}

// Aperçu du décor des fêtes (?fete=noel / nouvelan), en mode sombre et clair, sur le vrai site
{
  const b4 = await chromium.launch();
  for (const f of ["noel", "nouvelan"]) for (const sch of ["dark", "light"]) {
    const p = await b4.newPage({ viewport: { width: 390, height: 1000 }, deviceScaleFactor: 2, colorScheme: sch, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?robot=apercu&fete=" + f, { waitUntil: "networkidle" }); await p.waitForTimeout(3000);
    console.log("fête", f, sch, await p.evaluate(() => [typeof periodeFete, document.documentElement.dataset.fete || "-", location.search].join(" | ")));
    await p.screenshot({ path: `${OUT}/7-fete-${f}-${sch}.png` });
    await p.close();
  }
  await b4.close();
}

// Petits écrans : quelque chose dépasse-t-il de l'écran ? (320, 360, 375 px de large)
{
  const b5 = await chromium.launch();
  for (const w of [320, 360, 375]) for (const f of ["aucune", "noel"]) {
    const p = await b5.newPage({ viewport: { width: w, height: 700 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?robot=apercu&fete=" + f, { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll("body *").forEach(el => {
        const b = el.getBoundingClientRect(); if (!b.width || b.right <= innerWidth + 1) return;
        let a = el.parentElement, cache = false;
        while (a) { const s = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { if (a.getBoundingClientRect().right <= innerWidth + 1) { cache = true; break } } a = a.parentElement }
        if (!cache) out.push((el.id ? "#" + el.id : "") + "." + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(" ")[0] + "<" + el.tagName.toLowerCase() + ">:" + Math.round(b.right));
      });
      return { largeurPage: document.documentElement.scrollWidth, ecran: innerWidth, depasse: out.slice(0, 12) };
    });
    console.log("petit écran", w, f, JSON.stringify(r));
    if (f === "aucune") await p.screenshot({ path: `${OUT}/8-petit-${w}.png` });
    await p.close();
  }
  await b5.close();
}

// Aperçu des défis des fêtes : chaque moment (avant le pari, pari fait, jour J, résultat) + images à partager
{
  const b6 = await chromium.launch();
  for (const f of ["noel", "nouvelan"]) for (const etat of ["", "pari", "jour", "resultat"]) {
    const p = await b6.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2, colorScheme: f === "noel" ? "dark" : "light", timezoneId: "Europe/Paris", locale: "fr-FR" });
    p.on("pageerror", e => console.log("erreur page", e.message));
    await p.goto(SITE + "/?robot=apercu&commune=Aix-en-Provence&fete=" + f + (etat ? "&defi=" + etat : ""), { waitUntil: "networkidle" }); await p.waitForTimeout(3500);
    const ok = await p.evaluate(() => { const s = document.getElementById("defiSec"); if (!s || s.hidden) return false; s.scrollIntoView({ block: "center" }); return true; });
    console.log("défi", f, etat || "avant", ok);
    if (ok) { const el = await p.$("#defiSec"); await el.screenshot({ path: `${OUT}/12-defi-${f}-${etat || "avant"}.png` }); }
    if (ok && (etat === "pari" || etat === "resultat")) {
      const b64 = await p.evaluate(async () => { await document.fonts.ready; const D = defiDuJour(), d = jeuLire(), g = (d.defis && d.defis[D.cible]) || { v: 13, n: "Aix-en-Provence" }; const res = DEFI_URL === "resultat" ? resultatDefi(D, g) : null; return imageDefi(D, g, res).toDataURL("image/png").split(",")[1]; });
      writeFileSync(`${OUT}/12-defi-${f}-${etat}-image.png`, Buffer.from(b64, "base64"));
    }
    await p.close();
  }
  await b6.close();
}
