// Le carnet des publications : le robot y note ce qu'il a réellement publié (jour, type, réseau).
// Il complète la question posée à Instagram et à Facebook, dont la réponse peut arriver en retard :
// le 14/12/2026, Facebook ne montrait pas encore une story parue 10 minutes plus tôt, et elle est partie en double.
// Un carnet absent ou illisible ne bloque rien : on se fie alors seulement à Instagram et à Facebook.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function lireCarnet(fichier) {
  try { const c = JSON.parse(readFileSync(fichier, "utf8")); return c && typeof c === "object" && !Array.isArray(c) ? c : {}; } catch { return {}; }
}
export const estNote = (fichier, jour, type, reseau) => !!lireCarnet(fichier)[`${jour} ${type} ${reseau}`];
export function noter(fichier, jour, type, reseau) {
  const c = lireCarnet(fichier);
  c[`${jour} ${type} ${reseau}`] = new Date().toISOString();
  const garde = Object.fromEntries(Object.entries(c).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-40));   // environ 10 jours
  mkdirSync(dirname(fichier), { recursive: true });
  writeFileSync(fichier, JSON.stringify(garde, null, 1));
}
