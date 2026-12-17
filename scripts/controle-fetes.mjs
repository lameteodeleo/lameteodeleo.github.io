// Contrôle des fêtes, un jour simulé (SIMDATE=AAAA-MM-JJ) : story du matin, Reel du soir (légendes, pastille, vidéo),
// appli à midi et à 21 h (bandeau, carte du défi) et messages de partage. Rien n'est publié.
import { createRequire } from "module"; import { mkdirSync, writeFileSync } from "fs"; import { execFileSync } from "child_process";
const require = createRequire(import.meta.url); const { chromium } = require("playwright-core");
const SITE = "https://lameteodeleo.fr/", D = process.env.SIMDATE, OUT = "sortie"; mkdirSync(OUT, { recursive: true });
const lignes = []; const L = s => { lignes.push(s); console.log(s); };
const nav = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
async function ouvrir(heure, largeur = 420, echelle = 1) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: 900 }, deviceScaleFactor: echelle, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", bypassCSP: true });
  const p = await ctx.newPage(); p.on("pageerror", e => L(`ERREUR page (${heure}) : ${e.message}`));
  await p.route("**/cloud.umami.is/**", r => r.abort()); await p.route("**/api-gateway.umami.dev/**", r => r.abort());
  await p.goto(SITE + "?robot=" + Date.now() + "&simdate=" + D + "T" + heure, { waitUntil: "load", timeout: 60000 });
  await p.waitForFunction(() => !document.body.classList.contains("boot"), null, { timeout: 30000 }); await p.waitForTimeout(2500);
  L(`— ${heure} : l'appli se croit le ${await p.evaluate(() => new Date().toLocaleString("fr-FR"))}`);
  return p;
}
L(`===== ${D} =====`);
// 1. Story du matin (7 h 10)
try {
  const p = await ouvrir("07:10");
  const r = await p.evaluate(async () => { studioOuvert = true; route(); postJour = 0; postJourChoisi = Date.now(); await buildSlides(); STORY_AUTO = "instagram"; let b64; try { b64 = slideStory().toDataURL("image/jpeg", .9).split(",")[1]; } finally { STORY_AUTO = null; }
    const out = []; for (const n of ["Marseille", "Aix-en-Provence", "Arles"]) { try { const c = COMMUNES[idx(n)]; out.push(n + " : " + motStory(c, meteo(c, st.scen, 0), 0)); } catch (e) { out.push(n + " : ? " + e.message); } } return { b64, out }; });
  writeFileSync(`${OUT}/${D}-1-story.jpg`, Buffer.from(r.b64, "base64")); L("STORY — sourire du jour :\n  " + r.out.join("\n  "));
  await p.context().close();
} catch (e) { L("ÉCHEC story : " + e.message); }
// 2. Reel du soir (18 h 40) : pastille, légendes, vidéo Instagram
try {
  const p = await ouvrir("18:40");
  const fr = await p.evaluate(async () => { studioOuvert = true; route(); document.querySelectorAll("#v-studio details").forEach(d => d.open = true); postJour = 1; postJourChoisi = Date.now(); await buildSlides(); return JSON.stringify(feteReel()); });
  L("REEL — pastille : " + fr);
  for (const reseau of ["instagram", "facebook"]) { await p.click(`#reelReseau .chip[data-r="${reseau}"]`); await p.waitForTimeout(400); L(`REEL — légende ${reseau} :\n` + (await p.$eval("#caption", e => e.value)).split("\n").filter(Boolean).slice(0, 4).map(x => "  " + x).join("\n")); }
  await p.click(`#reelReseau .chip[data-r="instagram"]`); await p.click("#reelGo");
  await p.waitForFunction(() => document.querySelector("#reelOut video"), null, { timeout: 240000 });
  const v = await p.evaluate(async () => { const v = document.querySelector("#reelOut video"); const b = await (await fetch(v.src)).blob(); const ab = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < ab.length; i += 32768) s += String.fromCharCode(...ab.subarray(i, i + 32768)); return btoa(s); });
  writeFileSync(`/tmp/reel-${D}.bin`, Buffer.from(v, "base64"));
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", `/tmp/reel-${D}.bin`, "-vf", "fps=1,scale=270:480,tile=10x1:padding=6:color=white", "-frames:v", "1", `${OUT}/${D}-2-reel.jpg`]);
  await p.context().close();
} catch (e) { L("ÉCHEC Reel : " + e.message); }
// 3. Appli à 12 h et à 21 h : bandeau et carte du défi ; messages de partage
for (const h of ["12:00", "21:00"]) {
  try {
    const p = await ouvrir(h, 390, 2);
    const t = await p.evaluate(() => { const b = document.getElementById("bandeauFete"), d = document.getElementById("defiSec"), f = document.getElementById("fete");
      return { bandeau: b ? b.innerText.replace(/\s+/g, " ").trim() : "(aucun)", defi: d && !d.hidden && d.offsetParent ? d.innerText.replace(/\s+/g, " ").trim() : "(aucun)", fete: f && !f.hidden ? f.innerText.trim() : "" }; });
    L(`APPLI ${h} — bandeau : ${t.bandeau}\nAPPLI ${h} — défi : ${t.defi}` + (t.fete ? `\nAPPLI ${h} — pastille : ${t.fete}` : ""));
    if (h === "21:00") {
      await p.addStyleTag({ content: "nav.tabs{display:none!important}" });
      await p.screenshot({ path: `${OUT}/${D}-3-appli.png`, clip: { x: 0, y: 0, width: 390, height: 900 } });
      const d = await p.$("#defiSec"); if (d && await d.isVisible()) { await d.scrollIntoViewIfNeeded(); await d.screenshot({ path: `${OUT}/${D}-4-defi.png` }); }
      const sh = await p.evaluate(async () => { const out = []; navigator.canShare = () => true; navigator.share = async x => { out.push(x.text); };
        const D = defiDuJour(); if (!D) return "(pas de défi ce jour)"; const g = { v: 12, n: "Aix-en-Provence" }; let res = null; try { res = resultatDefi(D, g); } catch (e) {}
        const b = document.createElement("button"); try { await partagerDefi(D, g, null, b); } catch (e) { out.push("erreur " + e.message); }
        if (res) try { await partagerDefi(D, g, res, b); } catch (e) {} return out.join("\n  ") + (res ? "" : "\n  (pas encore de résultat)"); });
      L("PARTAGE :\n  " + sh);
    }
    await p.context().close();
  } catch (e) { L(`ÉCHEC appli ${h} : ` + e.message); }
}
writeFileSync(`${OUT}/${D}.txt`, lignes.join("\n") + "\n");
await nav.close();
