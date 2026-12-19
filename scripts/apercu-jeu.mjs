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

// Typographie : mots isolés en fin de ligne, avant / après le correcteur (?typo), sur trois tailles d'écran
{
  const b6 = await chromium.launch();
  const PET = /^(à|au|aux|de|du|des|le|la|les|un|une|en|et|ou|sur|par|pour|dès|vers|avec|sans|ce|sa|son|ses|y|l'|d')$/i;
  for (const w of [320, 375, 412]) for (const q of [""]) {
    const p = await b6.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Paris", locale: "fr-FR" });
    p.on("pageerror", e => console.log("erreur page", e.message));
    await p.goto(SITE + "/?robot=apercu&fete=aucune&commune=Marseille" + q, { waitUntil: "networkidle" }); await p.waitForTimeout(3500);
    const r = await p.evaluate(src => { const PET = new RegExp(src, "i"); document.querySelectorAll("details").forEach(d => d.open = true); const out = []; let deb = 0;
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { const el = n.parentElement; if (!el || el.closest("script,style") || !el.offsetParent) continue; const t = n.nodeValue; const re = /\S+/g; let m, mots = [];
        while ((m = re.exec(t))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const rc = rg.getClientRects(); if (!rc.length) continue; mots.push([m[0], rc[0].top, rc.length]); if (rc.length > 1 && /[-‑]/.test(m[0])) out.push("mot coupé : " + m[0]); }
        for (let i = 0; i < mots.length - 1; i++) if (mots[i + 1][1] - mots[i][1] > 4 && PET.test(mots[i][0])) out.push("« " + mots[i][0] + " » en fin de ligne : " + t.trim().slice(0, 70)); }
      document.querySelectorAll(".wrap *").forEach(e => { if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "visible" && e.children.length === 0) deb++ });
      return { out: [...new Set(out)], deb, page: document.documentElement.scrollWidth > innerWidth }; }, PET.source);
    console.log("typo", w, "contrôle", r.out.length, "problème(s)", r.page ? "· DÉBORDEMENT DE PAGE" : "", "\n   " + r.out.slice(0, 12).join("\n   "));
    await p.screenshot({ path: `${OUT}/13-typo-${w}-${q ? "apres" : "avant"}.png`, fullPage: true });
    await p.close();
  }
  await b6.close();
}

// Cartes des températures : avant / après (?cartes), les trois onglets du jour
{
  const b6 = await chromium.launch();
  for (const q of [""]) {
    const p = await b6.newPage({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: 2, colorScheme: "dark", timezoneId: "Europe/Paris", locale: "fr-FR" });
    p.on("pageerror", e => console.log("erreur page", e.message));
    await p.goto(SITE + "/?robot=apercu&fete=aucune" + q, { waitUntil: "networkidle" }); await p.waitForTimeout(3000);
    await p.click("#t-secteurs"); await p.waitForTimeout(2500);
    for (const [j, m] of [["mapJ0", "now"], ["mapJ0", "temp"], ["mapJ1", "temp"], ["mapJ0", "pluie"], ["mapJ1", "pluie"]]) {
      await p.click("#" + j); await p.waitForTimeout(500);
      const b = await p.$('#mapMode button[data-m="' + m + '"]'); if (b && await b.isVisible()) { await b.click(); await p.waitForTimeout(1500); } else { console.log("onglet absent", j, m); continue; }
      const leg = await p.evaluate(() => document.getElementById("mapLeg").innerText.replace(/\s+/g, " ").slice(0, 160));
      console.log("carte", q ? "après" : "avant", j, m, leg);
      await (await p.$(".mapcard")).screenshot({ path: `${OUT}/14-carte-${q ? "apres" : "avant"}-${j}-${m}.png` });
    }
    await p.close();
  }
  await b6.close();
}

// Badges de saison : carte du résultat (simple / brillant) et collection du jeu
{
  const b6 = await chromium.launch();
  for (const etat of ["resultat", "brule"]) for (const [sch, lw] of [["dark", 390], ["light", 320]]) {
    const p = await b6.newPage({ viewport: { width: lw, height: 900 }, deviceScaleFactor: 2, colorScheme: sch, timezoneId: "Europe/Paris", locale: "fr-FR", reducedMotion: "reduce" });
    p.on("pageerror", e => console.log("erreur page", e.message));
    await p.goto(SITE + "/?robot=apercu&commune=Aix-en-Provence&fete=noel&defi=" + etat, { waitUntil: "networkidle" }); await p.waitForTimeout(3500);
    const s = await p.$("#defiSec"); if (s && await s.isVisible()) { await s.scrollIntoViewIfNeeded(); await s.screenshot({ path: `${OUT}/15-badge-${etat}-${sch}-carte.png` }); } else console.log("défi absent", etat);
    const n = await p.evaluate(() => { JEU_STATS = true; renderJeu(); const b = document.querySelector(".bdg.saison"); if (b) b.click(); return document.querySelectorAll(".bdg.saison").length; });
    console.log("badges de saison", etat, sch, n);
    await p.addStyleTag({ content: "nav.tabs{display:none!important}" });
    const j = await p.$("#jeuSec"); if (j && await j.isVisible()) { await j.scrollIntoViewIfNeeded(); await j.screenshot({ path: `${OUT}/15-badge-${etat}-${sch}-jeu.png` }); } else console.log("jeu absent", etat);
    await p.close();
  }
  await b6.close();
}

// Sourire du jour : texte affiché et temps du reste de la journée (contrôle de cohérence)
{
  const b6 = await chromium.launch();
  for (const com of ["Aix-en-Provence", "Marseille", "Salon-de-Provence"]) {
    const p = await b6.newPage({ viewport: { width: 390, height: 900 }, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?robot=apercu&fete=aucune&commune=" + encodeURIComponent(com), { waitUntil: "networkidle" }); await p.waitForTimeout(3000);
    console.log("sourire", com, await p.evaluate(n => { const c = COMMUNES[idx(n)], m = meteo(c, st.scen, 0), H = prochainesHeures(c); const r = H ? H.filter(x => !x.demain && x.h <= 20).map(x => x.raf) : []; return "type du jour : " + m.type + " | vent d'ici 20 h : " + (r.length ? Math.max(...r) : "?") + " km/h | sourire : " + motDuJour(c, m, 0); }, com));
    await p.close();
  }
  await b6.close();
}
// Espace créateur : carte « Défis des fêtes » (aperçu avec chiffres d'exemple), clair et sombre
{
  const b7 = await chromium.launch();
  for (const sch of ["light", "dark"]) {
    const p = await b7.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2, colorScheme: sch, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?apercu=defis", { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
    await p.evaluate(() => { studioOuvert = true; route(); }); await p.waitForTimeout(2500);
    const s = await p.$("#suiviJeu"); if (s) { await s.scrollIntoViewIfNeeded(); await s.screenshot({ path: `${OUT}/16-createur-defis-${sch}.png` }); } else console.log("suivi absent");
    await p.close();
  }
  await b7.close();
}
// Contrôle des conseils (s'habiller, pour sortir) sur quelques communes, à l'heure réelle
{
  const b8 = await chromium.launch();
  for (const com of ["Aix-en-Provence", "Marseille", "Salon-de-Provence", "Arles"]) {
    const p = await b8.newPage({ viewport: { width: 390, height: 900 }, timezoneId: "Europe/Paris", locale: "fr-FR" });
    await p.goto(SITE + "/?commune=" + encodeURIComponent(com), { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
    console.log("conseils", com, "|", await p.evaluate(() => [...document.querySelectorAll("#tips > *")].map(e => e.textContent.replace(/\s+/g, " ").trim()).join(" || ")));
    await p.close();
  }
  await b8.close();
}
// Images partagées des défis (pronostic et résultat), pour contrôler l'emblème de chaque fête
{
  const b9 = await chromium.launch();
  for (const [f, etat] of [["noel", "pari"], ["nouvelan", "pari"], ["nouvelan", "resultat"]]) {
    const p = await b9.newPage({ viewport: { width: 390, height: 900 }, timezoneId: "Europe/Paris", locale: "fr-FR" });
    p.on("pageerror", e => console.log("erreur page", e.message));
    await p.goto(SITE + "/?robot=apercu&commune=Aix-en-Provence&fete=" + f + "&defi=" + etat, { waitUntil: "networkidle" }); await p.waitForTimeout(3000);
    const url = await p.evaluate(async () => { try { await document.fonts.ready } catch (e) {} const D = defiDuJour(); if (!D) return null; const g = { v: 12, n: "Aix-en-Provence" }; const res = resultatDefi(D, g); return imageDefi(D, g, res).toDataURL("image/png"); });
    if (etat === "pari") { const c = await p.$("#defiSec"); if (c && await c.isVisible()) { await c.scrollIntoViewIfNeeded(); await c.screenshot({ path: `${OUT}/17-carte-${f}-pari.png` }); } }
    if (url) { const { writeFileSync } = await import("node:fs"); writeFileSync(`${OUT}/17-image-${f}-${etat}.png`, Buffer.from(url.split(",")[1], "base64")); } else console.log("image absente", f, etat);
    await p.close();
  }
  await b9.close();
}
// Story du matin : la ligne sous le titre (secteurs concernés)
{
  const b10 = await chromium.launch();
  const p = await b10.newPage({ viewport: { width: 420, height: 900 }, timezoneId: "Europe/Paris", locale: "fr-FR" });
  await p.goto(SITE + "/?robot=apercu" + Date.now(), { waitUntil: "networkidle" }); await p.waitForTimeout(3000);
  const r = await p.evaluate(async () => { studioOuvert = true; route(); postJour = 0; postJourChoisi = Date.now(); await buildSlides(); STORY_AUTO = "instagram"; let b; try { b = slideStory().toDataURL("image/jpeg", .9).split(",")[1]; } finally { STORY_AUTO = null; } const R = bilanDep(0), R1 = bilanDep(1);
    return { b, sec: [R.sec, R1.sec], l: [R, R1].map(x => x.sec ? "Et " + AUSSI[x.sec] + surSecteurs(x.L.filter(o => o.m.type === x.sec).map(o => o.nom)) + "." : "(pas de 2e temps)") }; });
  const { writeFileSync } = await import("node:fs"); writeFileSync(`${OUT}/18-story.jpg`, Buffer.from(r.b, "base64")); console.log("story, ligne sous le titre (auj., demain) :", r.l.join(" | "));
  await b10.close();
}
