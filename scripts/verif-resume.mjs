// Deuxième calcul du résumé du 13, écrit séparément du premier (resume13.js) et à partir du fichier de prévisions lui-même.
// Les deux doivent dire la même chose : sinon, le nouveau Reel ne part pas.
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("./resume13.js", import.meta.url), "utf8");
export const HABITANTS = JSON.parse(source.slice(source.indexOf("{", source.indexOf("HAB13=")), source.indexOf("};", source.indexOf("HAB13=")) + 1));

// Pluie visible : mêmes seuils que l'appli, réécrits ici sous forme de liste de cas
const PLUIE = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]), FORTE = new Set([63, 65, 67, 73, 75, 81, 82, 95, 96, 99]);
export function mouille([, code, risque, , , mm]) {
  const p = risque ?? 100, q = mm ?? 9, annoncee = PLUIE.has(code);
  if (annoncee && (FORTE.has(code) || (mm != null && mm >= 5))) return true;
  if (annoncee && p >= 50 && q >= .5) return true;
  if (!annoncee && code !== 45 && code !== 48 && risque != null && risque >= 50 && mm != null && mm >= .5) return true;
  return risque != null && risque >= 60 && (mm != null ? mm >= .1 : annoncee);
}
// Température du milieu : celle qui est, au total, la plus proche de tous les habitants (autre méthode que le classement)
function milieu(liste) {
  let mieux = null;
  for (const [v] of liste) { const e = liste.reduce((s, [t, h]) => s + h * Math.abs(t - v), 0); if (!mieux || e < mieux.e - 1e-6) mieux = { v, e }; }
  return mieux.v;
}
export function verifierResume(donnees, date, R) {
  const E = [], C = donnees.communes.filter(c => HABITANTS[c.n] && (c.dep || (c.s === "voisins" ? "84" : "13")) === "13").map(c => { const j = c.d.findIndex(d => d[0] === date); return { n: c.n, s: c.s, h: HABITANTS[c.n], heures: j < 0 ? null : c.h[j], jour: j < 0 ? null : c.d[j] }; }).filter(c => c.heures && c.heures.length >= 8 && c.heures.every(x => x && x[0] != null));
  const total = C.reduce((s, c) => s + c.h, 0), tous = Object.values(HABITANTS).reduce((a, b) => a + b, 0);
  if (C.length < 113 || total < tous * .95) return { erreurs: [`seulement ${C.length} communes lues`], details: "" };
  const part = f => { const x = C.filter(f); return [x.length / C.length, x.reduce((s, c) => s + c.h, 0) / total]; }, majorite = f => part(f).every(v => v > .5), pc = f => part(f).map(v => Math.round(v * 100) + " %").join(" / ");
  const T = [milieu(C.map(c => [Math.min(...c.heures.slice(0, 3).map(x => x[0])), c.h])), milieu(C.map(c => [Math.max(...c.heures.slice(3, 6).map(x => x[0])), c.h])), milieu(C.map(c => [(c.heures[6][0] + c.heures[7][0]) / 2, c.h]))];
  R.blocs.forEach((b, i) => { if (Math.abs(b[2] - T[i]) > .75) E.push(`${b[0]} : ${b[2]}° affiché, ${T[i].toFixed(1)}° au deuxième calcul`); });
  const M = [[0, 3], [3, 6], [6, 8]].map(([a, b]) => c => c.heures.slice(a, b).some(mouille)), eauBloc = i => /pluie|bruine|orage|neige/.test(R.blocs[i][1]);
  M.forEach((f, i) => { if (eauBloc(i) !== majorite(f)) E.push(`${R.blocs[i][0]} : pluie ${eauBloc(i) ? "affichée" : "non affichée"}, mais ${pc(f)} des communes / habitants concernés`); });
  const pluie = majorite(M[0]) || majorite(M[1]), titrePluie = /pluie|neige|orage/i.test(R.titre);
  if (titrePluie !== pluie) E.push(`titre « ${R.titre} » contraire à la pluie prévue (${pc(c => M[0](c) || M[1](c))})`);
  const raf = f => C.map(c => [f(c), c.h]), vent = c => c.jour[4];
  if (!pluie && /Mistral|Vent fort/.test(R.titre) && !part(c => vent(c) >= 55).every(v => v > .5)) E.push(`titre « ${R.titre} » sans vent majoritaire`);
  if (R.titre === "Grand soleil" && !majorite(c => c.heures.slice(0, 6).filter(x => x[1] <= 2).length >= 4)) E.push("« Grand soleil » sans majorité de ciel dégagé");
  if (R.titre === "Ciel gris" && !majorite(c => c.heures.slice(0, 6).filter(x => x[1] >= 3).length >= 4)) E.push("« Ciel gris » sans majorité de ciel couvert");
  if (/vent faible/.test(R.ligne) && milieu(raf(vent)) >= 35) E.push("« vent faible » alors que les rafales atteignent " + milieu(raf(vent)) + " km/h");
  const km = R.ligne.match(/(\d+) km\/h/); if (km && Math.abs(+km[1] - milieu(raf(vent))) > 12) E.push(`vent : ${km[1]} km/h affiché, ${milieu(raf(vent))} au deuxième calcul`);
  if (/gel le matin/.test(R.ligne) && !majorite(c => c.jour[3] <= .5)) E.push("gel annoncé sans majorité");
  return { erreurs: E, details: `deuxième calcul : ${T.map(t => t.toFixed(1) + "°").join(" / ")} | pluie matin ${pc(M[0])}, après-midi ${pc(M[1])}, soir ${pc(M[2])} | rafales ${milieu(raf(vent))} km/h | ${C.length} communes` };
}
