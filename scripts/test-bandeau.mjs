import { createRequire } from "module"; const require = createRequire(import.meta.url); const { chromium } = require("playwright-core");
const nav = await chromium.launch({ channel: "chrome" });
for (const [nom, demain] of [["Aujourd'hui", false], ["Demain sélectionné", true]]) {
  const p = await (await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" })).newPage();
  p.on("pageerror", e => console.log("ERREUR", e.message));
  await p.goto("https://lameteodeleo.fr/?robot=test" + Date.now() + "&commune=Aix-en-Provence", { waitUntil: "load" });
  await p.waitForFunction(() => !document.body.classList.contains("boot")); await p.waitForTimeout(2500);
  if (demain) { await p.click('#days .day[data-i="1"]'); await p.waitForTimeout(800); await p.evaluate(() => window.scrollTo(0, 0)); }
  const b = await p.$("#bandeauFete"); if (!b) { console.log(nom, ": PAS DE BANDEAU"); continue; }
  await b.click(); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const d = document.getElementById("defiSec"), rc = d.getBoundingClientRect(); return { visible: !d.hidden, haut: Math.round(rc.top), jour: st.jour, hash: location.hash, texte: d.innerText.slice(0, 80).replace(/\s+/g, " ") }; });
  console.log(nom, ":", JSON.stringify(r));
  await p.screenshot({ path: `bandeau-${demain ? "demain" : "auj"}.png` });
}
await nav.close();
