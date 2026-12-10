// Musique originale des Reels, composée chaque jour par le robot et jouée avec de vrais sons d'instruments
// (banque de sons libre FluidR3 GM, jouée par FluidSynth) : guitare, piano, basse, cordes, batterie douce.
// Le style suit le temps de l'accroche ; la date rend chaque morceau unique ; l'intensité règle l'énergie.
// Usage : node scripts/compose.mjs <ambiance> <durée s> <sortie.mid> [date AAAA-MM-JJ] [intensité 0-1]
import { writeFileSync } from "node:fs";
import { composerBiblio } from "./bibliotheque.mjs";

let graine = 1, rng = null; const alea = () => rng ? rng() : (graine = (graine * 16807) % 2147483647) / 2147483647;
// Générateur bien mélangé (mulberry32) pour le lounge varié : deux dates voisines ne se ressemblent pas
const mulberry = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const choix = L => L[Math.floor(alea() * L.length) % L.length];
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
const accord = (g, deg, n = 4) => Array.from({ length: n }, (_, k) => { const d = deg + 2 * k; return g[d % 7] + 12 * Math.floor(d / 7); });

// Instruments General MIDI : 0 piano, 4 piano électrique, 24 guitare nylon, 25 guitare folk, 32 basse acoustique, 33 basse au doigt,
// 48 cordes, 89 nappe chaude, 73 flûte ; batterie sur le canal 10
// Une seule famille de son, celle que Léo aime : lo-fi au piano électrique feutré. Le temps change la gamme, le tempo et l'énergie.
const GENRES = { lofi: {}, lounge: { bpm: [78, 84] }, lounge2: { bpm: [76, 92] }, chillhop: { bpm: [86, 94] }, house: { bpm: [102, 108] }, jazzhouse: { bpm: [106, 110] } };
const STYLES = {
  soleil: { g: MAJ, bpm: [88, 95], suites: [[0, 5, 3, 4], [0, 4, 5, 3], [3, 0, 4, 5], [0, 3, 5, 4]], toniques: [53, 55, 50, 52, 57], lead: 4, nappe: 89, basse: 32, batterie: "lofi", melodie: 2 },
  vent:   { g: MIN, bpm: [90, 96], suites: [[0, 5, 6, 4], [0, 3, 6, 5], [0, 6, 5, 6], [5, 6, 0, 0]], toniques: [50, 52, 53, 55, 48], lead: 4, nappe: 89, basse: 33, batterie: "lofiPlus", melodie: 1 },
  pluie:  { g: MIN, bpm: [85, 90], suites: [[0, 3, 6, 2], [5, 3, 0, 4], [0, 5, 3, 4], [3, 4, 0, 0]], toniques: [50, 52, 53, 48, 55], lead: 4, nappe: 89, basse: 32, batterie: "lofi", melodie: 1 },
  froid:  { g: MAJ, bpm: [82, 86], suites: [[0, 4, 5, 3], [3, 0, 4, 1], [0, 5, 1, 4], [5, 3, 0, 4]], toniques: [53, 55, 50, 52, 57], lead: 4, nappe: 89, basse: 32, batterie: "doux", melodie: 1 },
  alerte: { g: MIN, bpm: [64, 70], suites: [[0, 0, 5, 4], [0, 5, 0, 6]], toniques: [50, 48], lead: 4, nappe: 89, basse: 32, batterie: "rien", melodie: 0 },
};

// Lounge lo-fi « varié » : même identité (douceur, accords jazz, batterie feutrée), mais chaque jour un autre habillage :
// instrument principal, nappe, façon de jouer les accords, ligne de basse, groove et mélodie changent selon la date et le temps.
const PALETTES = {
  soleil: { lead: [24, 4, 11, 0, 46], nappe: [89, 48, 52], bpm: [84, 92] },
  froid:  { lead: [11, 0, 4, 46],     nappe: [89, 48, 92], bpm: [76, 84] },
  pluie:  { lead: [0, 4, 5, 24],      nappe: [89, 92, 48], bpm: [74, 82] },
  vent:   { lead: [4, 24, 0, 5],      nappe: [48, 89, 52], bpm: [84, 92] },
  alerte: { lead: [4],                nappe: [89],         bpm: [64, 70] },
};
const COMPING = [[[0, 2.3, 46], [2.5, 1.2, 38]], [[0, 1.4, 44], [1.5, 0.9, 36], [3, 0.9, 38]], [[0.5, 0.9, 42], [2, 0.9, 40], [3.5, 0.45, 34]],
  "arpege", [[0, 1.8, 44], [2, 1.8, 40]], [[0, 0.9, 44], [0.75, 0.6, 34], [2.5, 1.4, 40]]];
const BASSES = [[[0, 0, 1.8], [2.5, 7, 0.9], [3.5, "s", 0.45]], [[0, 0, 0.9], [1, 7, 0.9], [2, 12, 0.9], [3, "t", 0.9]], [[0, 0, 1.9], [2, 7, 1.9]], [[0, 0, 1.4], [1.5, 7, 0.9], [2.5, 12, 1.4]]];
export function composer({ ambiance = "soleil", genre = "lofi", duree = 16, date = "", intensite = 0.5, sansSax = true, signature = true, numero = null } = {}) {
  if (genre === "biblio") {
    // Fêtes de fin d'année (validé par Léo le 10/12) : du 18 au 25 décembre « Vive le vent », habillé selon le temps
    // (soleil, pluie ou grisaille, froid) ; du 26 décembre au 1er janvier « Ode à la joie », habillée de la même façon. Jamais en vigilance orange ou rouge.
    const md = String(date).slice(5, 10);
    if (ambiance !== "alerte" && md >= "12-18" && md <= "12-25") return composerBiblio({ ambiance: "noel", duree, date, intensite, numero: ["pluie", "gris", "orage", "nuageux"].includes(ambiance) ? 1 : ["froid", "hiver"].includes(ambiance) ? 2 : 0, signature });
    if (ambiance !== "alerte" && (md >= "12-26" || md === "01-01")) return composerBiblio({ ambiance: "nouvelan", duree, date, intensite, numero: md === "12-31" || md === "01-01" ? 0 : ["pluie", "gris", "orage", "nuageux"].includes(ambiance) ? 1 : ["froid", "hiver"].includes(ambiance) ? 2 : 0, signature });   // le 31 et le 1er : toujours la version pétillante
    return composerBiblio({ ambiance, duree, date, intensite, numero, signature });
  }   // signature validée par Léo le 28/11   // le saxophone est retiré (choix de Léo) : la mélodie est jouée au piano électrique
  const amb0 = ANCIENNE[ambiance] || ambiance, nom = STYLES[amb0] ? amb0 : "soleil", S = STYLES[nom], I = Math.max(0, Math.min(1, intensite));
  if (genre === "lounge2") {   // graine bien mélangée (FNV-1a) : deux dates voisines donnent deux morceaux vraiment différents
    let hsh = 2166136261; for (const ch of nom + "|" + date) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
    rng = mulberry(hsh); for (let i = 0; i < 4; i++) alea();
  } else { rng = null; graine = 7; for (const ch of nom + "|" + date) graine = (graine * 31 + ch.charCodeAt(0)) % 2147483647; if (graine <= 0) graine += 2147483646; for (let i = 0; i < 4; i++) alea(); }
  const ton = choix(S.toniques), suite = choix(S.suites), v = Math.floor(alea() * 3);
  const G = GENRES[genre] ? genre : "lofi", PAL = PALETTES[nom] || PALETTES.soleil, BP = G === "lofi" ? S.bpm : G === "lounge2" ? PAL.bpm : GENRES[G].bpm;
  if (G === "lounge2") {
    const rythmes = [[[0.25, 1], [0.75, 0.5], [1.25, 1.2]], [[0, 0.75], [1, 0.75], [1.5, 0.5], [2, 1.4]], [[0.5, 0.5], [1, 0.5], [1.5, 1.5]], [[0, 1.5], [2, 0.5], [2.5, 1.2]]];
    const deg = () => choix([0, 2, 4, 7, 9]), r1 = choix(rythmes), r2 = choix(rythmes);
    composer.palette = { lead: choix(PAL.lead), nappe: choix(PAL.nappe), comping: Math.floor(alea() * COMPING.length), basse: Math.floor(alea() * BASSES.length),
      groove: nom === "alerte" ? 1 : Math.floor(alea() * 4), forme: alea() < 0.6, respire: alea() < 0.5,
      phrase: [r1.map(([x, du]) => [x, deg(), du]), r2.map(([x, du]) => [x, deg(), du])] };
  }
  const bpm = Math.round(BP[0] + (BP[1] - BP[0]) * (nom === "vent" ? I : alea()));
  const motif = Array.from({ length: 8 }, () => choix([0, 2, 4, 7, 9, 7, 4, -1, -1]));
  const TPQ = 480, temps = 60 / bpm, mesures = Math.ceil(duree / (temps * 4)) + 1;
  const pistes = { lead: [], nappe: [], basse: [], bat: [], sax: [], sig: [] };
  // Signature sonore de La météo de Léo : le même petit motif au piano doux en ouverture, chaque jour (do, sol, do, ré tenu),
  // joué dans la tonalité du jour ; sans tierce, il sonne juste en majeur comme en mineur. La batterie n'entre qu'après.
  if (signature) [[0, 0, 0.55, 58], [0.5, 7, 0.55, 54], [1, 12, 0.55, 58], [1.5, 14, 2.4, 64]].forEach(([b, d, du, vel]) => pistes.sig.push([Math.round(b * 480), Math.round(du * 480), ton + d, vel]));
  const intro0 = m => m === 0;
  const note = (p, beat, dur, n, vel) => p.push([Math.round(beat * TPQ), Math.round(dur * TPQ), n, vel]);
  const hum = () => (alea() - 0.5) * 0.03;                                     // léger « jeu humain »
  if (G !== "lofi") {                                   // chillhop jazzy ou chill house : mêmes accords du jour, autre groove
    const swing = G === "chillhop" ? 0.1 : 0;
    for (let m = 0; m < mesures; m++) {
      const k = m % 4, ac0 = accord(S.g, suite[k], 4).map(n => n + ton), b0 = m * 4, fin = m === mesures - 1;
      const ac = G === "chillhop" ? [...ac0, ac0[0] + 14] : ac0;                       // accords jazz : on ajoute la neuvième
      const bn = ac0[0] - 12 - (ac0[0] - 12 > 45 ? 12 : 0), B = pistes.bat, sw = e => e % 2 ? swing : 0;
      if (G === "lounge2") {
        const PL = composer.palette, acl = [...ac0.map(n => n - 12), ac0[0] + 2], bas = bn - (bn > 40 ? 12 : 0), cadence = PL.forme && m >= mesures / 2;
        // accords : la façon de jouer du jour (et une variante dans la seconde moitié, pour que le morceau avance)
        const cp = COMPING[(PL.comping + (cadence ? 1 : 0)) % COMPING.length];
        if (cp === "arpege") acl.forEach((n, j) => [0, 2].forEach(x => note(pistes.lead, b0 + x + j * 0.5 + hum(), 0.9, n, 40 - j * 2)));
        else cp.forEach(([x, du, vel]) => acl.forEach((n, j) => note(pistes.lead, b0 + x + j * 0.03 + hum(), du, n, vel)));
        ac0.slice(0, 3).forEach(n => note(pistes.nappe, b0, 4, n, PL.nappe === 52 ? 26 : 30));
        BASSES[PL.basse].forEach(([x, d, du]) => note(pistes.basse, b0 + x, du, bas + (d === "s" ? (S.g === MIN ? 10 : 11) : d === "t" ? (S.g === MIN ? 3 : 4) + 12 : d), 70));
        // mélodie du jour : une phrase de 2 mesures (question), reprise avec une autre fin (réponse) ; jamais trop aiguë
        if (!(signature && m === 0) && m % 4 >= 2) { const ph = PL.phrase[m % 2], deg = d => Math.min(ton + 19, ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d));
          ph.forEach(([x, d, du], i) => { const fin2 = m % 8 >= 4 && i === ph.length - 1; note(pistes.sax, b0 + x + hum(), du, deg(fin2 ? 0 : d), 44 + (i === 0 ? 6 : 0)); }); }
        if (!fin && !(signature && m === 0) && !(PL.respire && m % 8 === 7)) { const B = pistes.bat;
          if (PL.groove === 0) { note(B, b0, 0.2, 36, 54); note(B, b0 + 2.5, 0.2, 36, 44); [1, 3].forEach(x => note(B, b0 + x, 0.2, 37, 34)); for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + (e % 2 ? 0.07 : 0), 0.1, 70, e % 2 ? 16 : 22); }
          else if (PL.groove === 1) { for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + (e % 2 ? 0.08 : 0), 0.1, 70, e % 2 ? 18 : 26); [0, 2].forEach(x => note(B, b0 + x, 0.2, 42, 20)); }
          else if (PL.groove === 2) { note(B, b0, 0.2, 36, 56); note(B, b0 + 2, 0.2, 37, 40); for (let e = 0; e < 4; e++) note(B, b0 + e, 0.3, 51, 20); }
          else { [0, 1.5, 2, 3.5].forEach(x => note(B, b0 + x, 0.2, 36, 42)); [0, 0.75, 1.5, 2.5, 3].forEach(x => note(B, b0 + x, 0.15, 37, 28)); for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5, 0.1, 70, 16); }
        }
      } else if (G === "lounge") {
        // lounge lo-fi : accords jazz riches (septième + neuvième) au piano électrique, posés et tenus, nappe chaude,
        // basse ronde et lente, batterie très feutrée (baguette sur le bord, shaker, ride effleurée), mélodie rare avec écho
        const acl = [...ac0.map(n => n - 12), ac0[0] + 2];
        [[0, 2.5], [0, 1.5], [0.5, 2.5]][v].forEach((x, i) => acl.forEach((n, j) => note(pistes.lead, b0 + x + j * 0.03 + hum(), i ? 1.4 : 2.3, n, i ? 40 : 46)));
        ac0.slice(0, 3).forEach(n => note(pistes.nappe, b0, 4, n, 30));
        const bas = bn - (bn > 40 ? 12 : 0);
        [[0, 0, 1.8], [2.5, 7, 0.9], [3.5, S.g === MIN ? 10 : 11, 0.45]].forEach(([x, d, du], i) => { if (v !== 2 || i !== 2) note(pistes.basse, b0 + x, du, bas + d, 70); });
        if (m % 2 && !(signature && m === 0)) motif.forEach((d, e) => { if (d >= 0 && e % 4 === 0) { const h = ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d);
          note(pistes.lead, b0 + e * 0.5 + 0.25 + hum(), 1.1, h, 46); note(pistes.lead, b0 + e * 0.5 + 1, 0.8, h, 22); } });
        if (!fin && !(signature && m === 0)) { note(B, b0, 0.2, 36, 54); note(B, b0 + 2.5, 0.2, 36, 44); [1, 3].forEach(x => note(B, b0 + x, 0.2, 37, 34));
          for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + (e % 2 ? 0.07 : 0), 0.1, 70, e % 2 ? 16 : 22);
          [0, 1, 2, 3].forEach(q => note(B, b0 + q, 0.3, 51, 20)); }
      } else if (G === "chillhop") {
        // piano électrique en accords syncopés, basse qui marche, rythme balancé avec baguette et cymbale douce
        [[0, 1.5, 3], [0.5, 2, 3.5], [0, 2.5]][v].forEach(x => ac.forEach((n, j) => note(pistes.lead, b0 + x + j * 0.02 + hum(), 1.2, n, 50)));
        if (m % 2) motif.forEach((d, e) => { if (d >= 0 && e % 2 === 0) note(pistes.lead, b0 + e * 0.5 + sw(e) + hum(), 0.8, ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d), 52); });
        [0, 1, 2, 3].forEach(q => note(pistes.basse, b0 + q, 0.9, [bn, bn + 7, bn + 12, bn + (S.g === MIN ? 3 : 4) + 7][q] - (q === 2 ? 12 : 0), 68));
        ac0.slice(0, 3).forEach(n => note(pistes.nappe, b0, 4, n, 28));
        if (!fin && !(signature && m === 0)) { [0, 2.5].forEach(x => note(B, b0 + x, 0.2, 36, 70)); [1, 3].forEach(x => note(B, b0 + x, 0.2, 37, 56));
          for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + sw(e), 0.1, 51, e % 2 ? 30 : 42); }
      } else if (G === "jazzhouse") {
        // house jazzy : groove house posé, accords jazz (neuvièmes) au piano électrique, basse mélodique, petites phrases de saxophone alto
        const acj = [...ac0.map(n => n - 12), ac0[0] + 2];                                   // septième + neuvième, dans le médium
        [[0.5, 1.75, 3], [0, 1.5, 2.75], [0.75, 2, 3.5]][v].forEach(x => acj.forEach((n, j) => note(pistes.lead, b0 + x + j * 0.015 + hum(), 0.9, n, 48)));
        const bas = bn - (bn > 40 ? 12 : 0), tierce = S.g === MIN ? 3 : 4;
        [[0, 0], [1, 7], [2, 12], [2.5, 10], [3, tierce + 12], [3.5, 11]].forEach(([x, d], i) => { if (v !== 1 || i !== 3) note(pistes.basse, b0 + x, 0.45, bas + d, 74); });
        ac0.slice(0, 3).forEach(n => note(pistes.nappe, b0, 4, n - 12, 26));
        // saxophone joué comme un vrai musicien : une phrase liée toutes les 2 mesures, des notes qui se posent, une respiration
        if (m % 2 === 1) { const deg = d => ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d);
          const ph = motif.filter(d => d >= 0).slice(0, 4); if (ph.length < 2) ph.push(0, 4);
          const rythmes = [[0, 0.75, 1.5, 2], [0.5, 1, 1.75, 2.5], [0, 1, 1.5, 2.5]][v];
          ph.forEach((d, i) => { const debut = b0 + 0.25 + rythmes[i], der = i === ph.length - 1, duree = der ? 1.6 : (rythmes[i + 1] - rythmes[i]) + 0.08;   // notes liées, la dernière tenue
            note(sansSax ? pistes.lead : pistes.sax, debut + hum(), duree, deg(d), sansSax ? 56 : der ? 66 : 58 + (i % 2 ? 0 : 6)); }); }
        if (!fin && !(signature && m === 0)) {
          if (!intro0(m)) for (let q = 0; q < 4; q++) note(B, b0 + q, 0.2, 36, 70);
          [1, 3].forEach(x => note(B, b0 + x, 0.2, 37, 46));
          for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + (e % 2 ? 0.06 : 0), 0.1, 51, e % 2 ? 28 : 38);
          for (let q = 0; q < 4; q++) note(B, b0 + q + 0.5, 0.2, 46, 22);
        }
      } else {
        // chill house « deep » : accords de septième qui « pompent » sur chaque temps (effet house), basse grave entre les temps,
        // petite mélodie en écho, batterie douce et chaloupée ; 1re mesure sans grosse caisse pour une entrée en douceur
        const ac7 = accord(S.g, suite[k], 4).map(n => n + ton - 12 + (k === 0 ? 0 : 0)), intro = m === 0;
        for (let q = 0; q < 4; q++) ac7.forEach((n, j) => note(pistes.nappe, b0 + q + 0.12, 0.8, n + 12, q === 0 ? 46 : 38));     // nappe qui pompe
        [[0.5, 1.75, 2.5, 3.75], [0.5, 1.5, 2.75, 3.5], [0.75, 1.5, 2.5, 3.75]][v].forEach(x => ac7.forEach((n, j) => note(pistes.lead, b0 + x + j * 0.008, 0.3, n + 12, 44)));   // accords piano en contretemps
        const bas = bn - (bn > 40 ? 12 : 0);
        [0.5, 1.5, 2.5, 3.5].forEach((x, i) => note(pistes.basse, b0 + x, 0.42, bas + [0, 0, 12, 7][i] * (v === 2 && i === 2 ? 0 : 1), intro ? 60 : 82 + 8 * I));
        if (m % 2 && !intro) motif.forEach((d, e) => { if (d >= 0 && e % 2 === 0) { const h = ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d);
          note(pistes.lead, b0 + e * 0.5, 0.6, h, 50); note(pistes.lead, b0 + e * 0.5 + 0.75, 0.5, h, 28); } });               // mélodie + son écho
        if (!fin) {
          if (!intro) for (let q = 0; q < 4; q++) note(B, b0 + q, 0.2, 36, 78);
          [1, 3].forEach(x => { note(B, b0 + x, 0.2, 39, 40); note(B, b0 + x, 0.2, 37, 30); });
          for (let q = 0; q < 4; q++) note(B, b0 + q + 0.5, 0.25, 46, 30);
          for (let e = 0; e < 16; e++) note(B, b0 + e * 0.25 + (e % 2 ? 0.03 : 0), 0.05, 42, e % 4 === 2 ? 24 : e % 2 ? 14 : 18);
          for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + 0.25, 0.05, 70, 20);
        }
      }
    }
  } else {
  for (let m = 0; m < mesures; m++) {
    const k = m % 4, ac = accord(S.g, suite[k], 4).map(n => n + ton), b0 = m * 4, fin = m === mesures - 1;
    // nappe / accords tenus
    ac.slice(0, 3).forEach(n => note(pistes.nappe, b0, 4, n, 34 + (nom === "alerte" ? 10 : 0)));
    // basse
    const bn = ac[0] - 12 - (ac[0] - 12 > 45 ? 12 : 0);
    if (nom === "vent") [0, 1.5, 2, 3.5].forEach((x, i) => note(pistes.basse, b0 + x, 0.9, bn + (i === 2 ? 7 : 0), 70 + 12 * I));
    else if (nom === "soleil") [0, 2.5].forEach((x, i) => note(pistes.basse, b0 + x, 1.4, bn + (i ? 7 : 0), 70));
    else note(pistes.basse, b0, 3.8, bn, 66);
    // instrument principal : accord feutré au piano électrique + petite mélodie (plus fréquente quand il fait beau)
    ac.forEach((n, j) => note(pistes.lead, b0 + j * 0.04 + (nom === "froid" ? 0.2 : 0), nom === "froid" ? 3.8 : 3.5, n, nom === "alerte" ? 40 : 48));
    if (S.melodie && (S.melodie === 2 || m % 2) && !(signature && m === 0)) motif.forEach((d, e) => { if (d >= 0 && (e % 2 === 0 || nom === "soleil")) note(pistes.lead, b0 + e * 0.5 + hum(), 0.9, ton + 12 + (S.g === MIN ? (d === 4 ? 3 : d === 9 ? 8 : d) : d), nom === "soleil" ? 54 : 50); });
    // batterie douce (canal 10) : 36 grosse caisse, 37 baguette sur le bord, 42 charleston fermé, 70 maracas
    if (!fin && S.batterie !== "rien" && !(signature && m === 0)) {
      const B = pistes.bat;
      const motifs = [[0, 1.75, 2.5], [0, 2.5], [0, 0.75, 2.5]];
      if (S.batterie === "lofi" || S.batterie === "lofiPlus") { motifs[v].forEach(x => note(B, b0 + x, 0.2, 36, 66)); [1, 3].forEach(x => note(B, b0 + x, 0.2, 37, 48));
        for (let e = 0; e < 8; e++) note(B, b0 + e * 0.5 + (e % 2 ? 0.08 : 0), 0.1, 42, S.batterie === "lofiPlus" ? (e % 2 ? 34 : 26) + 8 * I : 24); }
      if (S.batterie === "doux") { note(B, b0, 0.2, 36, 52); note(B, b0 + 2.5, 0.2, 36, 44); }
    }
  }
  }
  // ---- écriture du fichier MIDI (format 1) ----
  const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7)) o.unshift((n & 0x7f) | 0x80); return o; };
  const piste = (canal, prog, vol, pan, notes, reverb = 70, expressif = false) => {
    const ev = [[0, [0xC0 | canal, prog]], [0, [0xB0 | canal, 7, vol]], [0, [0xB0 | canal, 10, pan]], [0, [0xB0 | canal, 91, reverb]], [0, [0xB0 | canal, 93, 20]]];
    for (const [t, d, n, vel] of notes) { const tt = Math.max(0, t); ev.push([tt, [0x90 | canal, n, Math.min(127, vel)]]); ev.push([tt + d, [0x80 | canal, n, 0]]);
      if (expressif) {                                   // souffle qui gonfle, note attaquée un peu par en dessous, vibrato sur les notes tenues
        const pb = v => [0xE0 | canal, v & 127, (v >> 7) & 127];
        ev.push([tt, pb(8192 - 1100)]); for (let k = 1; k <= 4; k++) ev.push([tt + Math.round(k * 12), pb(8192 - 1100 + 275 * k)]);
        for (let k = 0; k <= 6; k++) ev.push([tt + Math.round(d * k / 6), [0xB0 | canal, 11, Math.round(78 + 40 * Math.sin(Math.PI * Math.min(1, k / 4.5)))]]);
        if (d >= 480 * 0.9) for (let k = 0; k <= 4; k++) ev.push([tt + Math.round(d * (0.35 + k * 0.15)), [0xB0 | canal, 1, Math.min(70, 15 * k)]]);
        ev.push([tt + d, [0xB0 | canal, 1, 0]]);
      } }
    ev.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0));
    const o = []; let last = 0; for (const [t, d] of ev) { o.push(...vlq(t - last), ...d); last = t; } o.push(0, 0xFF, 0x2F, 0);
    return Buffer.concat([Buffer.from("MTrk"), Buffer.from([o.length >>> 24, (o.length >> 16) & 255, (o.length >> 8) & 255, o.length & 255]), Buffer.from(o)]);
  };
  const us = Math.round(60e6 / bpm), tempo = Buffer.concat([Buffer.from("MTrk"), Buffer.from([0, 0, 0, 11, 0, 0xFF, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255, 0, 0xFF, 0x2F, 0])]);
  const basseG = G === "chillhop" || G === "jazzhouse" || G === "lounge" || G === "lounge2" ? 32 : G === "house" ? 38 : S.basse;
  const PLx = G === "lounge2" ? composer.palette : null;
  const leadG = PLx ? PLx.lead : G === "house" ? 5 : S.lead, nappeG = PLx ? PLx.nappe : G === "house" ? 89 : S.nappe;
  const tr = [tempo, piste(0, leadG, 100, 54, pistes.lead), piste(1, nappeG, G === "house" ? 80 : 72, 74, pistes.nappe, 90), piste(2, basseG, G === "house" ? 88 : 100, 64, pistes.basse, 30)];
  if (pistes.sig.length) tr.push(piste(4, 0, 96, 60, pistes.sig, 100));
  if (pistes.sax.length) tr.push(PLx ? piste(3, [11, 46].includes(PLx.lead) ? 4 : PLx.lead === 24 ? 11 : 24, 74, 72, pistes.sax, 80) : piste(3, 65, 82, 70, pistes.sax, 75, true));
  if (pistes.bat.length) tr.push(piste(9, 0, 82, 64, pistes.bat, 40));
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tr.length, TPQ >> 8, TPQ & 255]);
  return { midi: Buffer.concat([head, ...tr]), resume: `${G} · ${nom}${PLx ? ` [instrument ${PLx.lead}, nappe ${PLx.nappe}, accords ${PLx.comping}, basse ${PLx.basse}, groove ${PLx.groove}]` : ""}, ${bpm} bpm, tonique ${ton}, suite ${suite.join("-")}, variante ${v + 1}` };
}
// Le style du jour : la bibliothèque de morceaux (choix de Léo le 9/12) ; l'ambiance suit les prévisions (voir ambianceDe)
export const BIBLIO_ACTIVE = true;    // validée par Léo le 9/12
export function genreDe(a) { if (BIBLIO_ACTIVE) return "biblio"; return a && a.niveau ? "lofi" : "lounge"; }
// Correspondance avec les anciennes ambiances, pour l'ancienne musique
const ANCIENNE = { lumineux: "soleil", douceur: "soleil", chaleur: "soleil", nuageux: "pluie", gris: "pluie", pluie: "pluie", orage: "pluie", vent: "vent", froid: "froid", hiver: "froid", alerte: "alerte" };
// Le « studio » : aigus durs coupés, chaleur de cassette, compression douce, un peu d'espace et un souffle de vinyle très discret.
// Renvoie un graphe pour -filter_complex : entrée [<entree>], sortie [a].
export function mastering({ entree = "1:a", debut = 0.3, fin = 15, fondu = 1.2, I = -18, TP = -2, souffle = true } = {}) {
  const m = `[${entree}]highpass=f=40,lowpass=f=8000,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3500:t=q:w=1.2:g=-2,acompressor=threshold=0.125:ratio=2.5:attack=15:release=200:makeup=1.4,asoftclip=type=tanh,aecho=0.85:0.55:50|95:0.16|0.08`;
  const f = `afade=t=in:d=${debut},afade=t=out:st=${Math.max(0, fin)}:d=${fondu},loudnorm=I=${I}:TP=${TP}`;
  return souffle
    ? `${m}[m];anoisesrc=c=pink:r=48000:a=0.0035,highpass=f=500,lowpass=f=4500[n];[m][n]amix=inputs=2:duration=first:normalize=0,${f}[a]`
    : `${m},${f}[a]`;
}
// L'ambiance musicale selon les prévisions : le sujet du Reel d'abord, puis le ciel du jour et les températures
export function ambianceDe(a) {
  const t = a && a.t, n = a && +a.n, d = a && a.dom, ico = a && a.ico, max = a && a.max != null ? +a.max : null;
  if (a && a.niveau) return { ambiance: "alerte", intensite: 0.5 };
  const hiver = ico === "neige" || ico === "verglas" || d === "neige";
  if (t === "vent" || t === "mistral") return { ambiance: "vent", intensite: Math.min(1, Math.max(0, (n - 40) / 60)) };
  if (t === "pluie") return { ambiance: d === "orage" || ico === "orage" ? "orage" : "pluie", intensite: Math.min(1, (n || 0) / 30) };
  if (t === "froid" || t === "gel" || t === "neige") return { ambiance: hiver || t === "neige" ? "hiver" : "froid", intensite: 0.5 };
  if (t === "chaud" || t === "chaleur") return { ambiance: "chaleur", intensite: 0.5 };
  if (hiver) return { ambiance: "hiver", intensite: 0.5 };
  if (d === "orage") return { ambiance: "orage", intensite: 0.5 };
  if (d === "pluie" || d === "averses" || ["averses", "bruine", "pluieForte"].includes(ico)) return { ambiance: "pluie", intensite: 0.4 };
  if (d === "mistral" || d === "vent") return { ambiance: "vent", intensite: 0.3 };
  if (d === "gel") return { ambiance: "froid", intensite: 0.5 };
  if (d === "brouillard" || ico === "couvert" || d === "couvert") return { ambiance: "gris", intensite: 0.3 };
  if (d === "nuageux") return { ambiance: "nuageux", intensite: 0.4 };
  if (d === "chaleur" || (max != null && max >= 28)) return { ambiance: "chaleur", intensite: 0.5 };
  if (max != null && max <= 8) return { ambiance: "froid", intensite: 0.5 };
  if (max != null && max >= 16) return { ambiance: "douceur", intensite: 0.5 };
  return { ambiance: "lumineux", intensite: 0.5 };
}
if (process.argv[1] && process.argv[1].endsWith("compose.mjs") && process.argv[2]) {
  const [amb, gen, opt] = process.argv[2].split(":");
  const r = composer({ ambiance: amb, genre: gen || "lofi", sansSax: opt !== "sax", numero: /^\d+$/.test(opt || "") ? +opt : null, signature: true, duree: +(process.argv[3] || 16), date: process.argv[5] || "", intensite: process.argv[6] != null ? +process.argv[6] : 0.5 });
  writeFileSync(process.argv[4] || "musique.mid", r.midi); console.log(r.resume);
}
