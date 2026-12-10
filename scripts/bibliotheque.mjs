// Bibliothèque musicale de La météo de Léo : de vrais morceaux différents, chacun avec sa mélodie, ses accords, sa tonalité,
// son tempo, ses instruments et son rythme, rangés par ambiance météo. Chaque jour, le robot prend l'ambiance qui colle aux
// prévisions, puis le morceau suivant de cette ambiance : deux jours de même temps n'ont jamais la même musique.
// Règle choisie par Léo (9/12) : toujours positif. La musique suit l'énergie du temps, jamais une humeur triste :
// pluie = cocooning, mistral = aérien (ciel lavé), froid = cristallin, vigilance = calme et neutre.
// Tout est composé ici (aucune musique extérieure) : aucun risque de droits d'auteur sur Instagram ou Facebook.

const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const mulberry = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Les accords (intervalles depuis la fondamentale) et les gammes (toutes lumineuses)
const Q = { maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], "6": [0, 4, 7, 9], add9: [0, 4, 7, 14], M: [0, 4, 7], m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14], m11: [0, 3, 7, 10, 14, 17], m6: [0, 3, 7, 9], "7": [0, 4, 7, 10], "9": [0, 4, 7, 10, 14], "13": [0, 4, 10, 14, 21],
  "7sus": [0, 5, 7, 10, 14], "7b9": [0, 4, 7, 10, 13] };
const MODES = { ion: [0, 2, 4, 5, 7, 9, 11], dor: [0, 2, 3, 5, 7, 9, 10], lyd: [0, 2, 4, 6, 7, 9, 11], mix: [0, 2, 4, 5, 7, 9, 10] };

// Les ambiances : chacune a son propre son (rythme, batterie, basse, nappe, texture), pour qu'on ne les confonde pas
// ib : instrument de basse (32 contrebasse, 33 basse au doigt, 35 basse fretless) ; pad : nappe (null = aucune) ; tex : petite texture d'ambiance
export const AMBIANCES = {
  lumineux: { titre: "Soleil, ciel lumineux", style: "bossa nova ensoleillée", mel: "vif", comp: "bossa", basse: "bossa", bat: "bossa", ib: 32, pad: null, fen: 55, centre: 74 },
  douceur:  { titre: "Douceur", style: "lounge jazz feutré", mel: "vif", comp: "lounge", basse: "lounge", bat: "nujazz", ib: 33, pad: 89, fen: 55, centre: 72 },
  chaleur:  { titre: "Chaleur", style: "lounge tropical", mel: "vif", comp: "latin", basse: "latin", bat: "latin", ib: 33, pad: null, fen: 57, centre: 74 },
  nuageux:  { titre: "Éclaircies", style: "nu-jazz posé", mel: "vif", comp: "syncope", basse: "lounge", bat: "nujazz", ib: 32, pad: 89, fen: 54, centre: 71 },
  gris:     { titre: "Ciel gris, brouillard", style: "lo-fi douillet", mel: "calme", comp: "lofi", basse: "lofi", bat: "lofi", ib: 33, pad: 89, fen: 53, centre: 70 },
  pluie:    { titre: "Pluie", style: "cocooning au piano", mel: "calme", comp: "arpege", basse: "lent", bat: "pluie", ib: 32, pad: 89, fen: 52, centre: 72, tex: "gouttes" },
  orage:    { titre: "Orage", style: "calme et chaleureux", mel: "calme", comp: "tenu", basse: "lent", bat: "doux", ib: 32, pad: 49, fen: 52, centre: 69 },
  vent:     { titre: "Mistral, vent", style: "aérien, ciel lavé", mel: "air", comp: "doigts", basse: "aerien", bat: "air", ib: 32, pad: 88, fen: 52, centre: 74 },
  froid:    { titre: "Froid, gelée", style: "cristallin et lumineux", mel: "calme", comp: "arpegeLent", basse: "lent", bat: "doux", ib: 35, pad: 92, fen: 55, centre: 78, echo: 1, tex: "scintille" },
  hiver:    { titre: "Neige, verglas", style: "valse boîte à musique", mel: "valse", comp: "valse", basse: "valse", bat: "valse", ib: 32, pad: 48, fen: 55, centre: 78, mes: 3, echo: 1 },
  // Fêtes de fin d'année (validé par Léo le 10/12) : chants traditionnels du domaine public, arrangés en lounge feutré
  noel:     { titre: "Noël", style: "lounge de Noël feutré", mel: "vif", comp: "lounge", basse: "lounge", bat: "noel", ib: 33, pad: 89, fen: 55, centre: 76 },
  nouvelan: { titre: "Nouvel An", style: "lounge festif et chaleureux", mel: "calme", comp: "lounge", basse: "lounge", bat: "nujazz", ib: 32, pad: 89, fen: 55, centre: 74 },
  alerte:   { titre: "Vigilance", style: "calme et neutre, sans batterie", mel: "calme", comp: "tenu", basse: "lent", bat: null, ib: 32, pad: 89, fen: 52, centre: 68 },
};

// Instruments (General MIDI) : 0 piano, 4 piano électrique, 8 célesta, 9 glockenspiel, 10 boîte à musique, 11 vibraphone, 12 marimba,
// 24 guitare nylon, 25 guitare folk, 26 guitare jazz, 42 violoncelle, 46 harpe, 48/49 cordes, 73 flûte, 98 cristal, 114 steel drum
const M = (amb, titre, k, mode, bpm, prog, iMel, iComp, x = {}) => ({ amb, titre, k, mode, bpm, prog, iMel, iComp, ...x });
// Mélodies connues (air) : « temps:durée:degré » en temps depuis le début, degré en demi-tons depuis la tonique ; la suite d'accords a une mesure par case
const VIVE_LE_VENT = "0:1:4 1:1:4 2:2:4 4:1:4 5:1:4 6:2:4 8:1:4 9:1:7 10:1.5:0 11.5:0.5:2 12:4:4 16:1:5 17:1:5 18:1.5:5 19.5:0.5:5 20:1:5 21:1:4 22:1:4 23:0.5:4 23.5:0.5:4 24:1:4 25:1:2 26:1:2 27:1:4 28:2:2 30:2:7 "
  + "32:1:4 33:1:4 34:2:4 36:1:4 37:1:4 38:2:4 40:1:4 41:1:7 42:1.5:0 43.5:0.5:2 44:4:4 48:1:5 49:1:5 50:1.5:5 51.5:0.5:5 52:1:5 53:1:4 54:1:4 55:0.5:4 55.5:0.5:4 56:1:7 57:1:7 58:1:5 59:1:2 60:4:0";
const DOUCE_NUIT = "0:1.5:7 1.5:0.5:9 2:1:7 3:3:4 6:1.5:7 7.5:0.5:9 8:1:7 9:3:4 12:2:14 14:1:14 15:3:11 18:2:12 20:1:12 21:3:7 24:2:9 26:1:9 27:1.5:12 28.5:0.5:11 29:1:9 30:1.5:7 31.5:0.5:9 32:1:7 33:3:4 "
  + "36:2:9 38:1:9 39:1.5:12 40.5:0.5:11 41:1:9 42:1.5:7 43.5:0.5:9 44:1:7 45:3:4 48:2:14 50:1:14 51:1.5:17 52.5:0.5:14 53:1:11 54:3:12 57:3:16 60:1.5:12 61.5:0.5:7 62:1:4 63:1.5:7 64.5:0.5:5 65:1:2 66:6:0";
const ODE_JOIE = "0:1:4 1:1:4 2:1:5 3:1:7 4:1:7 5:1:5 6:1:4 7:1:2 8:1:0 9:1:0 10:1:2 11:1:4 12:1.5:4 13.5:0.5:2 14:2:2 16:1:4 17:1:4 18:1:5 19:1:7 20:1:7 21:1:5 22:1:4 23:1:2 24:1:0 25:1:0 26:1:2 27:1:4 28:1.5:2 29.5:0.5:0 30:2:0 32:1:2 33:1:2 34:1:4 35:1:0 36:1:2 37:0.5:4 37.5:0.5:5 38:1:4 39:1:0 40:1:2 41:0.5:4 41.5:0.5:5 42:1:4 43:1:2 44:1:0 45:1:2 46:2:-5 48:1:4 49:1:4 50:1:5 51:1:7 52:1:7 53:1:5 54:1:4 55:1:2 56:1:0 57:1:0 58:1:2 59:1:4 60:1.5:2 61.5:0.5:0 62:2:0";
const AU_REVOIR = "0:1.5:0 1.5:0.5:0 2:1:0 3:1:4 4:1.5:2 5.5:0.5:0 6:1:2 7:1:4 8:1.5:0 9.5:0.5:0 10:1:4 11:1:7 12:3:9 15:1:9 16:1.5:7 17.5:0.5:4 18:1:4 19:1:0 20:1.5:2 21.5:0.5:0 22:1:2 23:1:4 24:1.5:0 25.5:0.5:-3 26:1:-3 27:1:-5 28:3:0 31:1:-5";
export const MORCEAUX = [
  // Noël : chants traditionnels (domaine public), lounge feutré, grelots discrets
  M("noel", "Vive le vent", 0, "ion", 112, "0:6 | 0:6 | 0:6 | 0:6 | 5:6 | 0:6 | 2:9 | 7:13 | 0:6 | 0:6 | 0:6 | 0:6 | 5:6 | 0:6 | 7:9 | 0:maj7", 8, 4, { air: VIVE_LE_VENT, longueur: 64 }),
  M("noel", "Vive le vent, au coin du feu", 7, "ion", 92, "0:maj7 | 0:6 | 0:maj7 | 0:6 | 5:maj7 | 0:6 | 2:m9 | 7:13 | 0:maj7 | 0:6 | 0:maj7 | 0:6 | 5:maj7 | 0:6 | 7:13 | 0:maj9", 0, 24, { air: VIVE_LE_VENT, longueur: 64, comp: "arpege", basse: "lent", bat: "doux", pad: 89 }),
  M("noel", "Vive le vent, boîte à musique", 5, "ion", 100, "0:maj7 | 0:6 | 0:maj7 | 0:6 | 5:maj7 | 0:6 | 2:m9 | 7:13 | 0:maj7 | 0:6 | 0:maj7 | 0:6 | 5:maj7 | 0:6 | 7:13 | 0:maj9", 10, 46, { air: VIVE_LE_VENT, longueur: 64, comp: "arpegeLent", basse: "lent", bat: null, echo: 1, centre: 80, tex: "scintille" }),
  // Nouvel An : l'« Ode à la joie » (Beethoven, 1824, domaine public), en lounge pétillant avec claquements de mains
  M("nouvelan", "Ode à la joie", 2, "ion", 112, "0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 0:6 | 7:9 | 7:9 0:6 | 7:9 0:6 | 2:m7 7:7 | 0:6 | 7:9 | 0:6 | 7:9 0:maj9", 0, 4, { air: ODE_JOIE, longueur: 64, comp: "lounge", basse: "lounge", bat: "fete", centre: 84 }),
  M("nouvelan", "Ode à la joie, au coin du feu", 7, "ion", 92, "0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 0:6 | 7:9 | 7:9 0:6 | 7:9 0:6 | 2:m7 7:7 | 0:6 | 7:9 | 0:6 | 7:9 0:maj9", 0, 24, { air: ODE_JOIE, longueur: 64, comp: "arpege", basse: "lent", bat: "doux", pad: 89, centre: 80 }),
  M("nouvelan", "Ode à la joie, boîte à musique", 5, "ion", 100, "0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 | 0:6 | 7:9 0:6 | 7:9 | 7:9 0:6 | 7:9 0:6 | 2:m7 7:7 | 0:6 | 7:9 | 0:6 | 7:9 0:maj9", 10, 46, { air: ODE_JOIE, longueur: 64, comp: "arpegeLent", basse: "lent", bat: null, echo: 1, centre: 84, tex: "scintille" }),
  // Soleil, ciel lumineux : bossa nova ensoleillée
  M("lumineux", "Matin clair", 5, "ion", 124, "0:maj9 | 0:maj9 | 2:m9 7:13 | 4:m7 9:7b9 | 2:m9 | 7:13 | 0:maj9 9:7 | 2:m9 7:7sus", 73, 24),
  M("lumineux", "Terrasse", 2, "ion", 118, "0:maj7 | 5:maj7 | 4:m7 | 9:m7 | 2:m9 | 7:13 | 0:maj9 | 7:7sus", 4, 24),
  M("lumineux", "Ciel bleu", 0, "ion", 112, "0:maj9 | 9:m9 | 5:maj9 | 7:13 | 4:m7 | 9:7 | 2:m9 | 7:13", 11, 24),
  M("lumineux", "Plein soleil", 7, "ion", 126, "0:maj7 | 2:m7 7:9 | 0:6 | 5:maj7 | 4:m7 | 9:7 | 2:m7 | 7:7", 0, 24),
  M("lumineux", "Lumière", 9, "lyd", 116, "0:maj9 | 2:add9 | 0:maj9 | 2:add9 | 9:m9 | 2:maj7 | 11:m7 | 4:7sus", 46, 24),
  M("lumineux", "Promenade", 3, "ion", 120, "0:maj7 | 9:m7 | 2:m7 | 7:7 | 4:m7 | 9:7 | 2:m9 | 7:13", 26, 24),
  // Douceur : lounge jazz feutré
  M("douceur", "Douceur", 10, "ion", 96, "0:maj9 | 4:m7 | 5:maj9 | 5:m6 | 4:m7 | 9:7 | 2:m9 | 7:13", 11, 4),
  M("douceur", "Fin d'après-midi", 4, "ion", 94, "5:maj9 | 4:m7 | 2:m9 | 0:maj9 | 5:maj9 | 4:m7 | 2:m9 | 7:7sus", 73, 4),
  M("douceur", "Velours", 7, "ion", 98, "0:maj7 | 0:maj7 | 3:maj7 | 3:maj7 | 0:maj7 | 0:maj7 | 8:maj7 | 7:7sus", 4, 26, { comp: "syncope" }),
  M("douceur", "Café", 0, "ion", 100, "2:m9 | 7:13 | 0:maj9 | 9:7 | 2:m9 | 7:13 | 0:maj9 | 0:maj9", 0, 4),
  // Chaleur : lounge tropical
  M("chaleur", "Été", 9, "ion", 106, "0:6 | 9:m7 | 2:m7 | 7:7 | 0:maj7 | 9:m7 | 2:m9 | 7:7sus", 12, 25),
  M("chaleur", "Sieste", 2, "mix", 104, "0:9 | 5:maj7 | 0:9 | 10:maj7 | 0:9 | 5:maj7 | 7:m7 | 10:maj7", 114, 24),
  M("chaleur", "Cigales", 5, "dor", 110, "0:m9 | 5:9 | 0:m9 | 5:9 | 10:maj7 | 8:maj7 | 7:7sus | 7:7", 73, 12),
  // Éclaircies : nu-jazz posé
  M("nuageux", "Éclaircies", 2, "dor", 90, "0:m9 | 5:9 | 0:m9 | 5:9 | 3:maj7 | 5:6 | 7:m7 | 7:7sus", 4, 26),
  M("nuageux", "Entre deux nuages", 0, "ion", 88, "0:maj7 | 4:m7 | 5:maj7 | 5:m6 | 0:maj7 | 9:m7 | 2:m9 | 7:13", 11, 4),
  M("nuageux", "Ciel changeant", 0, "ion", 92, "9:m9 | 5:maj7 | 0:maj9 | 7:6 | 9:m9 | 5:maj7 | 2:m7 | 7:7sus", 0, 4, { comp: "lounge" }),
  M("nuageux", "Rayon", 5, "ion", 90, "0:maj9 | 10:9 | 0:maj9 | 10:9 | 4:m7 | 9:7 | 2:m9 | 7:7sus", 73, 4),
  M("nuageux", "Passage", 7, "ion", 86, "4:m9 | 9:13 | 2:m9 | 7:13 | 0:maj9 | 0:maj9 | 5:maj7 | 7:7sus", 26, 4),
  // Ciel gris, brouillard : lo-fi douillet
  M("gris", "Ciel gris", 0, "ion", 80, "5:maj7 | 4:m7 | 2:m9 | 0:maj9 | 5:maj7 | 4:7 | 9:m9 | 7:7sus", 0, 4),
  M("gris", "Brume", 9, "ion", 78, "5:maj7 | 4:m7 | 2:m9 | 0:maj9 | 5:maj7 | 7:6 | 0:maj9 | 7:7sus", 26, 4),
  M("gris", "Couvert", 4, "dor", 82, "0:m11 | 5:13 | 0:m11 | 5:13 | 3:maj7 | 5:6 | 7:m7 | 7:7sus", 4, 26),
  M("gris", "Coton", 7, "ion", 76, "0:maj9 | 5:maj9 | 4:m7 | 9:7 | 2:m9 | 5:m6 | 0:maj9 | 7:7sus", 11, 4),
  // Pluie : cocooning au piano, chaleureux (jamais triste)
  M("pluie", "Pluie fine", 2, "ion", 74, "0:maj9 | 9:m7 | 5:maj9 | 7:7sus | 0:maj9 | 4:m7 | 5:maj9 | 7:7sus", 0, 0),
  M("pluie", "Vitres", 9, "ion", 72, "5:maj7 | 7:6 | 4:m7 | 9:m7 | 2:m9 | 7:7sus | 0:maj9 | 0:maj9", 4, 0),
  M("pluie", "Parapluie", 5, "ion", 76, "0:maj9 | 4:m7 | 9:m9 | 7:7sus | 5:maj7 | 4:m7 | 2:m9 | 7:7sus", 0, 46),
  M("pluie", "Gouttes", 0, "lyd", 70, "0:maj9 | 2:add9 | 0:maj9 | 2:add9 | 9:m7 | 5:maj7 | 7:7sus | 7:7sus", 11, 0),
  M("pluie", "Plaid", 7, "ion", 78, "0:6 | 4:m7 | 2:m7 | 7:9 | 0:maj7 | 9:m7 | 2:m9 | 7:7sus", 0, 4),
  // Orage : calme et chaleureux, pour rassurer
  M("orage", "À l'abri", 4, "ion", 68, "0:maj7 | 5:maj7 | 9:m7 | 7:7sus | 0:maj7 | 5:maj9 | 2:m7 | 7:7sus", 0, 48),
  M("orage", "Veillée", 2, "lyd", 66, "0:maj7 | 2:add9 | 0:maj7 | 2:add9 | 4:m7 | 9:m7 | 5:maj7 | 7:7sus", 42, 0, { centre: 62 }),
  M("orage", "Accalmie", 10, "ion", 70, "0:maj9 | 7:m7 | 5:maj9 | 5:m6 | 0:maj9 | 9:m7 | 2:m9 | 7:7sus", 4, 49),
  // Mistral, vent : aérien, ciel lavé (guitare en arpèges, flûte, shaker léger, rien de nerveux)
  M("vent", "Mistral", 4, "ion", 100, "0:add9 | 7:add9 | 9:m7 | 5:maj7 | 0:add9 | 7:add9 | 5:maj7 | 7:7sus", 73, 25),
  M("vent", "Ciel lavé", 2, "mix", 96, "0:add9 | 10:add9 | 5:maj7 | 0:add9 | 0:add9 | 10:add9 | 5:maj7 | 7:7sus", 11, 24),
  M("vent", "Grand bleu", 9, "lyd", 98, "0:maj9 | 2:add9 | 9:m7 | 7:6 | 0:maj9 | 2:add9 | 4:m7 | 7:7sus", 46, 25),
  M("vent", "Ciel balayé", 7, "mix", 102, "0:add9 | 10:6 | 5:maj7 | 0:add9 | 9:m7 | 10:6 | 5:maj7 | 7:7sus", 73, 24),
  M("vent", "Souffle", 0, "ion", 94, "0:maj7 | 5:maj7 | 0:maj7 | 5:maj7 | 9:m7 | 4:m7 | 2:m7 | 7:7sus", 0, 25),
  // Froid, gelée : cristallin et lumineux
  M("froid", "Matin givré", 7, "lyd", 86, "0:maj9 | 2:add9 | 0:maj9 | 2:add9 | 4:m7 | 2:add9 | 0:maj9 | 7:7sus", 8, 46),
  M("froid", "Cristal", 4, "ion", 88, "0:maj9 | 9:m9 | 5:maj7 | 7:6 | 4:m7 | 9:m9 | 5:maj7 | 7:7sus", 11, 46),
  M("froid", "Ciel d'hiver", 2, "ion", 84, "0:maj9 | 7:add9 | 9:m7 | 5:maj7 | 0:maj9 | 4:m7 | 5:maj9 | 7:7sus", 9, 0),
  M("froid", "Gel", 0, "lyd", 82, "0:maj9 | 2:add9 | 7:add9 | 5:maj7 | 0:maj9 | 2:add9 | 4:m7 | 7:7sus", 8, 4),
  M("froid", "Soleil froid", 9, "ion", 90, "0:maj9 | 5:maj9 | 4:m7 | 9:m9 | 2:m9 | 5:maj9 | 0:maj9 | 7:7sus", 98, 46),
  // Neige, verglas : valse à trois temps, boîte à musique
  M("hiver", "Neige", 0, "ion", 104, "0:maj7 | 9:m7 | 2:m7 | 7:7 | 0:maj7 | 5:maj7 | 2:m7 | 7:7sus", 10, 46),
  M("hiver", "Verglas", 9, "ion", 98, "0:maj7 | 4:m7 | 5:maj7 | 7:7 | 0:maj7 | 9:m7 | 2:m7 | 7:7sus", 8, 0),
  M("hiver", "Flocons", 5, "ion", 108, "0:maj9 | 4:m7 | 2:m9 | 7:13 | 9:m7 | 2:7 | 7:m9 | 7:7sus", 9, 46),
  // Vigilance : calme et neutre, sans batterie (ni triste, ni inquiétant)
  M("alerte", "Vigilance", 2, "ion", 64, "0:add9 | 5:maj7 | 9:m7 | 7:7sus", 0, 48),
  M("alerte", "Prudence", 9, "ion", 66, "5:maj7 | 7:6 | 0:add9 | 7:7sus", 4, 49),
];

// Le morceau du jour : on avance d'un morceau par jour dans l'ambiance (la story du matin prend un autre morceau que le Reel)
export function choisirMorceau(amb, date = "", numero = null) {
  const L = MORCEAUX.filter(m => m.amb === amb); if (!L.length) return choisirMorceau("lumineux", date, numero);
  if (numero != null) { const i = ((+numero % L.length) + L.length) % L.length; return { m: L[i], i, n: L.length }; }
  const d = Date.parse(String(date).slice(0, 10) + "T12:00:00Z"), jour = isNaN(d) ? 0 : Math.floor(d / 864e5);
  const i = (jour + (/story/.test(date) ? Math.ceil(L.length / 2) : 0)) % L.length;
  return { m: L[i], i, n: L.length };
}

// Volume de chaque instrument mélodique (certains sons de la banque sont plus forts que d'autres)
const VOL = { 73: 0.82, 9: 0.78, 10: 0.9, 8: 0.95, 98: 0.8, 42: 0.95, 12: 0.95, 46: 0.95, 114: 0.85 };

export function composerBiblio({ ambiance = "lumineux", duree = 16, date = "", intensite = 0.5, numero = null, signature = true } = {}) {
  const amb = AMBIANCES[ambiance] ? ambiance : "lumineux", { m: P, i: idx, n: nb } = choisirMorceau(amb, date, numero);
  const A = { ...AMBIANCES[amb], ...P }, I = Math.max(0, Math.min(1, intensite)), mes = A.mes || 4;
  const rh = mulberry(hash(P.titre + "|" + date)), hum = () => (rh() - 0.5) * 0.03, vh = v => Math.max(1, Math.round(v + (rh() - 0.5) * 6));
  const bpm = P.bpm, TPQ = 480;
  // La signature est courte (une demi-seconde à une seconde) : le morceau démarre juste derrière
  const OFF = signature ? 1.5 : 0, mesures = Math.ceil((duree - OFF * 60 / bpm) / (mes * 60 / bpm)) + 1;
  const k = P.k, sc = MODES[P.mode] || MODES.ion;
  const prog = P.prog.split("|").map(s => s.trim().split(/\s+/).map(t => { const [r, q] = t.split(":"); return { r: +r, q }; }));
  const accordsDe = b => prog[((b % prog.length) + prog.length) % prog.length];
  const accordA = t => { const b = Math.floor(t / mes + 1e-6), L = accordsDe(b), w = t - b * mes; return L.length > 1 && w >= mes / 2 - 1e-6 ? L[1] : L[0]; };
  const pcs = ch => Q[ch.q].map(x => (k + ch.r + x) % 12);
  const voicing = ch => { let iv = Q[ch.q].slice(); if (iv.length >= 4) iv = iv.slice(1); if (iv.length > 4) iv = iv.filter(x => x !== 7); iv = iv.slice(0, 4);
    return iv.map(x => { const pc = (k + ch.r + x) % 12; return A.fen + ((pc - A.fen) % 12 + 12) % 12; }).sort((a, b) => a - b); };
  const racine = ch => 33 + (((k + ch.r - 33) % 12) + 12) % 12;
  const pistes = { mel: [], comp: [], basse: [], pad: [], sig: [], bat: [], tex: [] };
  const brut = (p, t, d, n, v) => p.push([Math.round(t * TPQ), Math.max(1, Math.round(d * TPQ)), n, Math.min(127, v)]);
  const note = (p, t, d, n, v) => brut(p, t + OFF, d, n, v);

  // Signature sonore de La météo de Léo (validée le 28/11), en version courte : do, sol, do, ré, dans la tonalité du morceau
  const sigT = 50 + ((k - 2 + 12) % 12);
  if (signature) [[0, 0, 0.32, 56], [0.33, 7, 0.32, 52], [0.66, 12, 0.32, 56], [1, 14, 1.6, 62]].forEach(([b, d, du, v]) => brut(pistes.sig, b, du, sigT + d, v));

  // ---- Mélodie : fixe pour chaque morceau (c'est elle qui fait qu'on le reconnaît), en forme A A' B A ----
  const rm = mulberry(hash("melodie|" + P.titre));
  const R = {
    vif: [[[0, 1], [1, 0.5], [1.5, 1], [2.5, 1.5], [4.5, 0.5], [5, 0.5], [5.5, 2.5]], [[0.5, 0.5], [1, 0.5], [1.5, 1.5], [3, 1], [4, 0.5], [4.5, 0.5], [5, 0.5], [5.5, 2]],
      [[0, 1.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5], [4, 1.5], [5.5, 0.5], [6, 2]], [[0.5, 1], [1.5, 0.5], [2, 2], [4.5, 0.5], [5, 1], [6, 2]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 1.5], [4.5, 1], [5.5, 0.5], [6, 1.5]]],
    calme: [[[0, 1.5], [1.5, 0.5], [2, 2], [4, 1], [5, 3]], [[0.5, 1], [1.5, 1], [2.5, 1.5], [4.5, 3.5]], [[0, 2], [2, 1], [3, 1], [4, 4]], [[1, 0.5], [1.5, 0.5], [2, 2], [5, 1], [6, 2]], [[0, 1], [1, 1], [2, 2], [4.5, 0.5], [5, 3]]],
    air: [[[0, 3], [3, 1], [4, 4]], [[0, 2], [2, 2], [4, 1], [5, 3]], [[1, 1], [2, 2], [4, 4]], [[0, 1.5], [1.5, 2.5], [4, 4]]],
    valse: [[[0, 2], [2, 1], [3, 3]], [[0, 1], [1, 1], [2, 1], [3, 2], [5, 1]], [[0, 1.5], [1.5, 0.5], [2, 1], [3, 3]], [[1, 1], [2, 1], [3, 1], [4, 2]]],
  }[A.mel];
  const iA = Math.floor(rm() * R.length), iB = (iA + 1 + Math.floor(rm() * (R.length - 1))) % R.length;
  const pas = () => Array.from({ length: 10 }, () => [-2, -1, -1, -1, 1, 1, 1, 2, 2, 3, -3, 0][Math.floor(rm() * 12)]);
  const sA = pas(), sB = pas(), lo = A.centre - 8, hi = A.centre + 10;
  const dans = set => { const o = []; for (let n = lo; n <= hi; n++) if (set.has(n % 12)) o.push(n); return o; };
  const proche = (L, x) => L.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a, L[0]);
  const permises = ch => { const cp = new Set(pcs(ch)), ok = new Set(cp);
    for (const x of sc) { const p = (k + x) % 12; if (![...cp].some(c => (p - c + 12) % 12 === 1 || (c - p + 12) % 12 === 1)) ok.add(p); }
    return { C: dans(cp), L: dans(ok) }; };
  const phrase = (t0, ry, st, depart, fin) => { let prev = depart; const out = [];
    ry.forEach(([o, d], i) => { const t = t0 + o, { C, L } = permises(accordA(t));
      let p; if (i === 0) p = proche(C, prev); else { const j = L.indexOf(proche(L, prev)); let jj = j + st[i]; if (jj < 0 || jj >= L.length) jj = j - st[i]; p = L[Math.max(0, Math.min(L.length - 1, jj))]; }
      const fort = d >= 1 || (Number.isInteger(o) && o % (mes === 3 ? 3 : 2) === 0); if (fort) { let c = proche(C, p); if (i > 0 && st[i] !== 0 && c === prev) { const alt = st[i] > 0 ? C.find(n => n > prev) : [...C].reverse().find(n => n < prev); if (alt != null) c = alt; } p = c; }
      if (fin && i === ry.length - 1) { const T = C.filter(n => n % 12 === k % 12); if (T.length) p = proche(T, p); }
      out.push([t, d, p]); prev = p; });
    return out; };
  let premier = null, dernier = A.centre;
  if (P.air) {   // mélodie connue, jouée telle quelle (en boucle si le morceau est plus long)
    const notes = P.air.split(/\s+/).filter(Boolean).map(s => s.split(":").map(Number)), base = k + 12 * Math.round((A.centre - 7 - k) / 12), fac = VOL[P.iMel] || 1;
    for (let t0 = 0; t0 < mesures * mes; t0 += P.longueur) notes.forEach(([t, d, o], i) => { const tt = t0 + t; if (tt >= mesures * mes - 0.01) return;
      note(pistes.mel, tt + hum(), Math.min(d, mesures * mes - tt) * 0.95, base + o, vh((d >= 2 ? 64 : 60) * fac)); if (A.echo) note(pistes.mel, tt + 0.75, d * 0.6, base + o, vh(22 * fac)); });
  } else
  for (let b = 0; b < mesures; b += 2) {
    const part = Math.floor(b / 2) % 4, t0 = b * mes;
    const ph = part === 2 ? phrase(t0, R[iB], sB, dernier + 3, false) : phrase(t0, R[iA], sA, premier ?? A.centre, part === 3);
    if (premier == null) premier = ph[0][2];
    const fac = VOL[P.iMel] || 1;
    ph.forEach(([t, d, p], i) => { if (t >= mesures * mes) return; note(pistes.mel, t + hum(), d * 0.95, p, vh((i === 0 ? 66 : 60) * fac));
      if (A.echo) note(pistes.mel, t + (mes === 3 ? 1 : 0.75), d * 0.6, p, vh(22 * fac)); });
    dernier = ph[ph.length - 1][2];
  }

  // ---- Accompagnement, nappe, basse, batterie, texture, mesure par mesure ----
  const COMP = {
    tenu: () => [[0, mes, 38]], lounge: () => [[0, 2.3, 44], [2.5, 1.2, 36]], lofi: () => [[0.06, 1.8, 42], [2.56, 1.3, 36]],
    syncope: () => [[0, 0.9, 44], [0.75, 0.6, 34], [2.5, 1.4, 40]], latin: () => [[0.5, 0.4, 40], [1.5, 0.4, 36], [2.5, 0.4, 40], [3, 0.4, 34], [3.5, 0.4, 38]],
    bossa: b => b % 2 ? [[0.5, 0.45, 44], [2, 0.45, 42], [3.5, 0.45, 40]] : [[0, 0.45, 46], [1.5, 0.45, 42], [3, 0.45, 42]],
    valse: () => [[1, 0.8, 34], [2, 0.8, 30]],
    arpege: () => [0, 1, 2, 3, 2, 1, 2, 3].map((j, e) => [e * 0.5, 1.4, 34 - (e % 2) * 4, j]),
    arpegeLent: () => [0, 2, 1, 3, 0, 2, 1, 3].map((j, e) => [e * 0.5, 1.2, 30 - (e % 2) * 4, j]),
    // guitare en arpèges « picking », légère et ample, pour le mistral (aucun accent nerveux)
    doigts: () => [0, 2, 1, 3, 2, 1, 2, 3].map((j, e) => [e * 0.5, 1.1, e === 0 ? 40 : 30, j]),
  };
  const BAS = {
    bossa: [[0, 1.4, "r"], [1.5, 0.5, "r"], [2, 1.4, "5"], [3.5, 0.5, "5"]], lounge: [[0, 1.8, "r"], [2.5, 0.9, "5"], [3.5, 0.45, "a"]],
    lofi: [[0, 1.5, "r"], [1.75, 0.25, "r"], [2.5, 1.3, "5"]], lent: [[0, mes - 0.2, "r"]], aerien: [[0, 1.9, "r"], [2, 1.9, "5"]],
    latin: [[0, 0.9, "r"], [1.5, 1.4, "5"], [3, 0.9, "8"]], valse: [[0, 0.95, "r"]],
  };
  const groove = (nom, b0, b) => { const B = pistes.bat, d = (t, n, v) => note(B, b0 + t + hum() * 0.5, 0.15, n, vh(v));
    switch (nom) {
      case "bossa": [0, 1.5, 2, 3.5].forEach((t, i) => d(t, 36, i % 2 ? 30 : 42)); (b % 2 ? [1, 2.5] : [0, 1.5, 3]).forEach(t => d(t, 37, 36)); for (let e = 0; e < 8; e++) d(e * 0.5, 70, e % 2 ? 16 : 22); break;
      case "nujazz": d(0, 36, 50); d(2.5, 36, 40); [1, 3].forEach(t => d(t, 37, 32)); [0, 1, 2, 3].forEach(t => d(t, 51, 22)); [1.66, 3.66].forEach(t => d(t, 51, 14)); break;
      case "lofi": d(0, 36, 52); d(1.75, 36, 30); d(2.5, 36, 42); [1, 3].forEach(t => d(t + 0.03, 37, 34)); for (let e = 0; e < 8; e++) d(e * 0.5 + (e % 2 ? 0.08 : 0), 42, e % 2 ? 12 : 20); break;
      case "pluie": d(0, 36, 34); d(2.5, 36, 24); for (let e = 0; e < 8; e++) d(e * 0.5, 70, Math.round((e % 2 ? 9 : 13) * (0.8 + I * 0.4))); break;
      case "air": d(0, 36, 30); for (let e = 0; e < 8; e++) d(e * 0.5, 70, e % 2 ? 10 : 15); if (b % 2) d(3.5, 81, 14); break;   // shaker léger, triangle de temps en temps
      case "doux": d(0, 36, 30); for (let e = 0; e < 4; e++) d(e, 70, 12); break;
      case "latin": d(0, 36, 40); d(2, 36, 34); [1, 2.5].forEach(t => d(t, 62, 30)); [3, 3.5].forEach(t => d(t, 63, 36)); d(1.5, 64, 32); for (let e = 0; e < 8; e++) d(e * 0.5, 69, e % 2 ? 12 : 18); break;
      case "fete": d(0, 36, 44); d(2, 36, 38); [1, 3].forEach(t => { d(t, 39, 40); d(t, 37, 22); }); for (let e = 0; e < 8; e++) d(e * 0.5, 42, e % 2 ? 14 : 22); break;   // claquements de mains sur 2 et 4
      case "noel": d(0, 36, 34); d(2, 36, 28); [1, 3].forEach(t => d(t, 37, 24)); for (let e = 0; e < 8; e++) d(e * 0.5, 83, e % 2 ? 14 : 22); break;   // grelots discrets
      case "valse": d(0, 36, 30); [1, 2].forEach(t => d(t, 37, 16)); [0, 1, 2].forEach(t => d(t, 51, 12)); break;
    } };
  for (let b = 0; b < mesures; b++) {
    const b0 = b * mes, finale = b === mesures - 1, L = accordsDe(b), seg = L.length > 1 ? mes / 2 : mes;
    // nappe tenue, très douce
    if (A.pad != null) L.forEach((ch, j) => voicing(ch).forEach(n => note(pistes.pad, b0 + j * seg, seg, n, 24)));
    // accords : la façon de jouer du morceau (posés et tenus sur la dernière mesure)
    const motif = finale ? COMP.tenu() : COMP[A.comp](b);
    motif.forEach(([t, du, v, j]) => { if (t >= mes) return; const ch = accordA(b0 + t), V = voicing(ch);
      if (j == null) V.forEach((n, x) => note(pistes.comp, b0 + t + x * 0.02 + hum(), Math.min(du, mes - t), n, vh(finale ? 34 : v)));
      else note(pistes.comp, b0 + t + hum(), du, V[j % V.length] + (j >= V.length ? 12 : 0), vh(v)); });
    // basse
    (finale ? BAS.lent : BAS[A.basse]).forEach(([t, du, w]) => { if (t >= mes) return; const ch = accordA(b0 + t), r = racine(ch);
      const suiv = racine(accordsDe(b + 1)[0]), n = w === "5" ? r + 7 - (r + 7 > 47 ? 12 : 0) : w === "8" ? r + 12 : w === "a" ? suiv - 1 : r;
      note(pistes.basse, b0 + t, du, n, vh(68)); });
    // batterie (jamais sur la dernière mesure)
    if (A.bat && !finale) groove(A.bat, b0, b);
    // texture : quelques gouttes de célesta pour la pluie, un scintillement aigu pour le froid
    if (A.tex && !finale) { const V = voicing(L[0]).map(n => n + 24);
      if (A.tex === "gouttes") [0.75, 2.25, 3.25].forEach((t, i) => { if (rh() < 0.75) note(pistes.tex, b0 + t + hum(), 0.5, V[(b + i * 2) % V.length], vh(20)); });
      else [0, 0.33, 0.66].forEach((t, i) => { if (b % 2 === 1) note(pistes.tex, b0 + 3 + t, 0.6, V[i % V.length] + 12, vh(16)); }); }
  }

  // ---- écriture du fichier MIDI ----
  const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7)) o.unshift((n & 0x7f) | 0x80); return o; };
  const piste = (canal, prog, vol, pan, notes, reverb = 70) => {
    const ev = [[0, [0xC0 | canal, prog]], [0, [0xB0 | canal, 7, vol]], [0, [0xB0 | canal, 10, pan]], [0, [0xB0 | canal, 91, reverb]], [0, [0xB0 | canal, 93, 20]]];
    for (const [t, d, n, v] of notes) { const tt = Math.max(0, t); ev.push([tt, [0x90 | canal, n, v]]); ev.push([tt + d, [0x80 | canal, n, 0]]); }
    ev.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0));
    const o = []; let last = 0; for (const [t, d] of ev) { o.push(...vlq(t - last), ...d); last = t; } o.push(0, 0xFF, 0x2F, 0);
    return Buffer.concat([Buffer.from("MTrk"), Buffer.from([o.length >>> 24, (o.length >> 16) & 255, (o.length >> 8) & 255, o.length & 255]), Buffer.from(o)]);
  };
  const us = Math.round(60e6 / bpm), meta = [0, 0xFF, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255, 0, 0xFF, 0x58, 4, mes, 2, 24, 8, 0, 0xFF, 0x2F, 0];
  const tempo = Buffer.concat([Buffer.from("MTrk"), Buffer.from([0, 0, 0, meta.length]), Buffer.from(meta)]);
  const tr = [tempo, piste(0, P.iMel, 96, 58, pistes.mel, 80), piste(1, P.iComp, 92, 72, pistes.comp, 70), piste(2, A.ib, 100, 64, pistes.basse, 30)];
  if (pistes.pad.length) tr.push(piste(3, A.pad, 62, 52, pistes.pad, 100));
  if (pistes.sig.length) tr.push(piste(4, 0, 96, 60, pistes.sig, 100));
  if (pistes.tex.length) tr.push(piste(5, 8, 70, 40, pistes.tex, 110));
  if (pistes.bat.length) tr.push(piste(9, 0, 80, 64, pistes.bat, 40));
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tr.length, TPQ >> 8, TPQ & 255]);
  return { midi: Buffer.concat([head, ...tr]), resume: `bibliothèque · ${amb} (${A.style}) · « ${P.titre} » ${idx + 1}/${nb}, ${bpm} bpm`, titre: P.titre };
}
