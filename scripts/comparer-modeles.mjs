// Comparaison de fiabilité des modèles (maximales) : prévisions faites 1 à 6 jours avant, comparées aux mesures des stations Météo-France du 13
const SITE = "https://lameteodeleo.fr";
const J = await (await fetch(SITE + "/data/jeu.json?t=" + Date.now())).json();
const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const jours = Object.keys(J.tx).sort().filter(d => d < auj);
const MOD = { "AROME": "meteofrance_arome_france", "ARPEGE": "meteofrance_arpege_europe", "ECMWF 9 km": "ecmwf_ifs", "ECMWF 25 km": "ecmwf_ifs025", "Mélange actuel (AROME puis ARPEGE)": "meteofrance_seamless", "Jours 4 à 7 actuels (best match)": "best_match" };
const LEADS = [1, 2, 3, 4, 5, 6];
console.log(`Jours mesurés : ${jours.join(", ")} (${Object.keys(J.stations).length} stations)`);
const err = {}; // err[mod][lead] = [écarts]
const vus = new Set();
for (const [id, s] of Object.entries(J.stations)) {
  const hourly = ["temperature_2m", ...LEADS.map(l => "temperature_2m_previous_day" + l)].join(",");
  const u = `https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&hourly=${hourly}&models=${Object.values(MOD).join(",")}&start_date=${jours[0]}&end_date=${jours.at(-1)}&timezone=Europe%2FParis`;
  let r; try { r = await (await fetch(u)).json(); } catch (e) { console.log("échec", s.n, e.message); continue; }
  if (!r.hourly) { console.log("pas de données", s.n, JSON.stringify(r).slice(0, 200)); continue; }
  const T = r.hourly.time;
  for (const [nom, m] of Object.entries(MOD)) for (const l of LEADS) {
    const k = `temperature_2m_previous_day${l}_${m}`, V = r.hourly[k]; if (!V) continue; vus.add(k.replace(/_previous_day\d/, ""));
    for (const d of jours) {
      const o = J.tx[d] && J.tx[d][id]; if (!o || o[0] == null || !o[1] || o[2]) continue;   // seulement les journées complètes mesurées par la station elle-même
      const v = T.map((t, i) => t.startsWith(d) && +t.slice(11, 13) >= 7 && +t.slice(11, 13) <= 22 ? V[i] : null).filter(x => x != null);
      if (v.length < 14) continue;
      ((err[nom] = err[nom] || {})[l] = err[nom][l] || []).push(Math.max(...v) - o[0]);
    }
  }
}
const f = x => (Math.round(x * 10) / 10).toFixed(1);
console.log("\nÉcart moyen sur la maximale (en °C, plus petit = plus fiable) ; entre parenthèses : tendance (+ trop chaud, − trop froid) ; → écart restant une fois la tendance moyenne corrigée (ce que fait le réglage automatique)");
console.log("Modèle".padEnd(38) + LEADS.map(l => ("J+" + l).padStart(16)).join(""));
for (const nom of Object.keys(MOD)) {
  if (!err[nom]) { console.log(nom.padEnd(38) + "  pas disponible"); continue; }
  console.log(nom.padEnd(38) + LEADS.map(l => { const e = err[nom][l]; if (!e || !e.length) return "–".padStart(16); const mae = e.reduce((a, b) => a + Math.abs(b), 0) / e.length, b = e.reduce((a, b) => a + b, 0) / e.length; const c = e.reduce((a, x) => a + Math.abs(x - b), 0) / e.length; return `${f(mae)} (${b >= 0 ? "+" : ""}${f(b)}) →${f(c)}`.padStart(16); }).join(""));
}
console.log("\nSéries reçues :", [...vus].join(", "));
