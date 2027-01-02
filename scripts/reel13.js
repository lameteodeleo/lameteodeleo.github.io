/* Le nouveau Reel (11 s) : l'essentiel du 13, le sourire, puis l'appli et l'abonnement. Une seule journée, du matin au soir.
   Chargé par le robot dans la page de l'appli, après resume13.js. Il utilise ses prévisions, ses paysages, ses icônes et ses sourires. */
const REEL13 = (() => {
  const W = 1080, H = 1920, T1 = 4, T2 = 8, T3 = 11, MAX = 870, POL = '"Nunito Sans", Arial, sans-serif', JAUNE = "#FFC21A";
  const cl = v => Math.max(0, Math.min(1, v)), s3 = v => { v = cl(v); return v * v * (3 - 2 * v); }, eo = v => 1 - Math.pow(1 - cl(v), 3), pop = v => { v = cl(v); return v < .6 ? eo(v / .6) * 1.07 : 1.07 - .07 * eo((v - .6) / .4); };
  const toile = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; }, tmp = toile(), tx = tmp.getContext("2d");
  // Le voile prend la couleur du temps, pour que les textes ressortent sur tous les ciels
  const VOILE = { temp: ["10,40,110", .50, .36], vent: ["4,40,104", .50, .42], chaud: ["96,22,8", .50, .46], gris: ["30,44,70", .56, .50], pluie: ["14,24,44", .50, .36], froid: ["22,24,84", .50, .42], soir: ["26,16,74", .50, .42] };
  const signe = v => String(v).replace("-", "\u2212") + "°";
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  let P = null;

  // ---------- Le sourire : les phrases déjà validées, choisies selon le résumé du 13 ----------
  // La blague du manteau, en trois temps (jours froids, dans le Reel seulement)
  const MANTEAU = "Il y en a toujours un qui sort sans manteau. Même en grelottant, il dira\u00a0: « J'ai pas froid. »";
  function sourire(R, d) {
    const md = (d.getMonth() + 1) + "-" + d.getDate();
    if (md === "12-25") return "Joyeux Noël à tout le 13\u00a0!";
    if (md === "1-1") return "Bonne année à tout le 13\u00a0!";
    const S = { ...SOURIRE_13, froid: SOURIRE_13.froid.concat(MANTEAU) }, k = R.titre === "Neige" ? "neige" : R.titre === "Orages" ? "orage" : R.cas === "pluie" ? "pluie" : R.titre === "Mistral" ? "mistral" : R.cas;
    let L = S[k] || S.nuages; if (["soleil", "gris", "nuages"].includes(k) && R.blocs[1][2] <= 9) L = L.concat(S.froid);
    return L[(Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + Math.floor(L.length / 2)) % L.length];
  }
  // Coupure des lignes : jamais un petit mot seul en bas, jamais un article en fin de ligne
  const LIEN = /^(le|la|les|l'|un|une|de|du|des|et|à|au|aux|en|sur|dans|comme|sans|son|sa|ses|vos|votre|tous|contre|par|plus|que|qui|a|se|est|très|bonne|deux|d'un)$/i;
  function couper(s, fs) {
    tx.font = "800 " + fs + "px " + POL; const w = s.replace(/ (?=[?!:;»])/g, "\u00a0").replace(/« /g, "«\u00a0").split(" "), larg = a => tx.measureText(a).width; let best = null;
    const go = (i, L) => { if (L.length > 4) return;
      if (i === w.length) { if (L.length > 1 && !/[ \u00a0]/.test(L[L.length - 1])) return; const l = L.map(larg), c = L.length * 10000 + Math.max(...l) + 2 * (Math.max(...l) - Math.min(...l)); if (!best || c < best.c) best = { c, L }; return; }
      for (let j = i + 1; j <= w.length; j++) { const l = w.slice(i, j).join(" "); if (larg(l) > MAX) break; if (j < w.length && LIEN.test(w[j - 1])) continue; go(j, L.concat(l)); } };
    go(0, []); return best && best.L;
  }
  function decouperBlague(s) {
    if (s === MANTEAU) return { trois: true, debut: "qui sort sans manteau.", chute: ["« J'ai pas froid. »"], fs: 132 };
    const k = s.match(/^(.*?)(\u00a0:|\.)\s+(.+)$/), debut = k ? k[1] + (k[2] === "." ? "" : k[2]) : "", b = k ? cap1(k[3]) : s;
    for (const fs of [112, 102, 92, 84, 76, 68]) { const L = couper(b, fs); if (L && (L.length <= 3 || fs <= 76)) return { debut, chute: L, fs }; }
    return null;
  }

  // ---------- Le plan du soir : tout ce qui sera écrit ----------
  function plan(J) {
    const B = bilanDep(J); if (B.al) return { ancien: "vigilance orange ou rouge : Reel sérieux habituel" };
    const R = resume13(J); if (R.erreur) return { ancien: R.erreur };
    const d = dayDate(J), date = cap1(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })).replace(/ 1 /, " 1er ");
    const phrase = sourire(R, d), blague = decouperBlague(phrase); if (!blague) return { ancien: "sourire trop long : " + phrase };
    const [m, a, s] = R.blocs, vent = R.cas === "vent", eau = i => /pluie|bruine|orage|neige|averses/.test(i);
    const ciel = (i, t, q) => eau(i) ? (i === "neige" ? "gris" : "pluie") : /couvert|brouillard/.test(i) ? "gris" : q === "s" ? "soir" : vent ? "vent" : t >= 34 ? "chaud" : q === "m" && t <= 8 ? "froid" : "temp";
    const cm = R.cas === "pluie" ? (R.titre === "Neige" ? "gris" : "pluie") : R.cas === "gris" || R.cas === "brouillard" ? "gris" : R.cas === "chaud" ? "chaud" : ciel(m[1], m[2], "m");
    const verglas = (() => { try { return conseilsPost(J).some(o => o.warn && /verglas/i.test(o.txt)); } catch (e) { return false; } })();
    P = { J, R, date, phrase, blague, ciels: [cm, ciel(a[1], a[2], "a"), ciel(s[1], s[2], "s")], decor: paysageDuJour(d), vent: vent || /mistral/.test(R.ligne), alerte: B.vj ? vigCourte(B) : verglas ? "⚠\u00a0 Risque de verglas" : "" };
    return P;
  }
  function legende(reseau) {
    const { R, date } = P, [m, a, s] = R.blocs, det = R.ligne.replace(/^dans le 13, /, ""), froid = a[2] <= 9 && R.cas !== "pluie" && R.cas !== "vent";
    const E = { pluie: "🌧️", vent: "💨", chaud: "🥵", froid: "🥶", brouillard: "🌫️", soleil: "☀️", gris: "☁️", nuages: "⛅" }, emo = R.titre === "Neige" ? "❄️" : R.titre === "Orages" ? "⛈️" : E[R.cas];
    const Q = R.titre === "Neige" ? "Et vous, plutôt bonhomme de neige ou chocolat chaud ? 😄" : R.titre === "Orages" ? "Et vous, l'orage, vous le regardez ou vous fermez les volets ? 😄" : R.cas === "pluie" ? "Et vous, plutôt parapluie ou capuche ? 😄" : R.cas === "vent" ? (R.titre === "Mistral" ? "Et vous, le mistral, vous l'aimez ou il vous agace ? 😄" : "Et vous, le vent, vous l'aimez ou il vous agace ? 😄") : froid || R.cas === "froid" ? "Et vous, plutôt manteau ou « j'ai pas froid » ? 😄" : R.cas === "chaud" ? "Et vous, plutôt plage ou volets fermés ? 😄" : R.cas === "soleil" ? "Et vous, plutôt balade ou terrasse ? 😄" : "Et vous, plutôt canapé ou balade ? 😄";
    const t = v => String(v) + "°";
    return (P.alerte ? "⚠️ " + P.alerte.replace(/^⚠\u00a0 /, "").replace(/ · /, " ") + ".\n\n" : "") + emo + " " + date + " dans le 13 : " + R.titre.toLowerCase() + ", " + det + ".\n\n🌡️ " + t(m[2]) + " le matin, " + t(a[2]) + " l'après-midi, " + t(s[2]) + " le soir.\n\n" + Q + "\n\n📍 Votre commune, heure par heure : " + (reseau === "facebook" ? "https://lameteodeleo.fr" : "lameteodeleo.fr (lien en bio)") + "\n\n#meteo #bouchesdurhone #marseille #provence #aixenprovence";
  }
  // Relecture avant publication : chaque chiffre est revérifié à partir des prévisions brutes
  function controle(leg) {
    const G = [], R = P.R, L = COMMUNES.filter(c => c.dep === "13").map(c => DATA.par[c.n].h[P.J]);
    const borne = (nom, v, f) => { const a = L.map(f).filter(isFinite); if (v < Math.round(Math.min(...a)) || v > Math.round(Math.max(...a))) G.push(nom + " " + v + "° hors des prévisions du 13"); };
    borne("matin", R.blocs[0][2], h => Math.min(h[0][0], h[1][0], h[2][0])); borne("après-midi", R.blocs[1][2], h => Math.max(h[3][0], h[4][0], h[5][0])); borne("soir", R.blocs[2][2], h => (h[6][0] + h[7][0]) / 2);
    const tout = [P.date, R.titre, R.ligne, P.phrase, P.alerte, leg].join(" | "); if (/undefined|NaN|null|\[object/.test(tout)) G.push("texte incomplet : " + tout.slice(0, 200));
    const j = dayDate(P.J).toLocaleDateString("sv-SE"); if (DATA.par["Marseille"].d[P.J][0] !== j) G.push("la date ne correspond pas aux prévisions");
    for (const [s, fs, p] of [[R.titre, 172, 800], [R.ligne, 70, 700], [P.blague.debut, 76, 700]]) { tx.font = p + " " + fs + "px " + POL; const t = fs * Math.min(1, MAX / tx.measureText(s).width); if (t < (fs > 100 ? 100 : 44)) G.push("texte trop petit : « " + s + " » (" + Math.round(t) + " px)"); }
    return G;
  }

  // ---------- Le dessin ----------
  const scene = (x, ty, t) => { paysage(x, W, H, ty, t, H * .64, P.vent, P.decor); const [c, a, m] = VOILE[ty], g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(.57, `rgba(${c},${m})`); g.addColorStop(.67, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},.25)`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  const jour = (x, t) => { const [m, a, s] = P.ciels, ka = m === a ? 0 : s3((t - 2.4) / 2.4), ks = a === s ? 0 : s3((t - 7) / 1.8); x.save(); const z = 1 + .045 * t / T3; x.translate(W / 2, H * .72); x.scale(z, z); x.translate(-W / 2, -H * .72);
    if (ks > 0) { if (ks < 1) scene(x, a, t); scene(tx, s, t); x.globalAlpha = ks; x.drawImage(tmp, 0, 0); } else { if (ka < 1) scene(x, m, t); if (ka > 0) { scene(tx, a, t); x.globalAlpha = ka; x.drawImage(tmp, 0, 0); } } x.restore(); };
  const li = (x, s, y, fs, col, a = 1, dy = 0, sc = 1, p = 800) => { if (a <= 0 || !s) return; x.save(); x.globalAlpha = a; x.translate(W / 2, y + dy); x.scale(sc, sc); x.textAlign = "center"; x.font = p + " " + fs + "px " + POL; const w = x.measureText(s).width; if (w > MAX) x.font = p + " " + fs * MAX / w + "px " + POL; x.shadowColor = "rgba(5,16,50,.65)"; x.shadowBlur = 26; x.shadowOffsetY = 5; x.fillStyle = col; x.fillText(s, 0, 0); x.restore(); };
  const bouton = (x, y, h, fond, encre, s, fs, a, sc) => { if (a <= 0) return; x.save(); x.globalAlpha = a; x.translate(W / 2, y + h / 2); x.scale(sc, sc); x.save(); x.shadowColor = "rgba(5,20,60,.45)"; x.shadowBlur = 34; x.shadowOffsetY = 12; x.fillStyle = fond; rr(x, -420, -h / 2, 840, h, h / 2); x.fill(); x.restore(); x.fillStyle = encre; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 " + fs + "px " + POL; x.fillText(s, 0, 4); x.restore(); };
  const etiquette = (x, s, y, h, fs, p, fond, encre, a = 1) => { x.save(); x.globalAlpha = a; x.font = p + " " + fs + "px " + POL; let w = x.measureText(s).width; if (w > MAX - 70) { x.font = p + " " + fs * (MAX - 70) / w + "px " + POL; w = MAX - 70; } w += 88; x.shadowColor = "rgba(5,20,60,.45)"; x.shadowBlur = 26; x.shadowOffsetY = 8; x.fillStyle = fond; rr(x, W / 2 - w / 2, y, w, h, h / 2); x.fill(); x.shadowColor = "transparent"; x.fillStyle = encre; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(s, W / 2, y + h / 2 + 3); x.restore(); };
  function image(x, t) {
    jour(x, t); const R = P.R, s1 = s3((t - (T1 - .35)) / .45), s2 = s3((t - (T2 - .35)) / .45);
    if (t < T1 + .15) { const a = 1 - s1, d = -34 * s1, y = 765, h = 410; li(x, R.titre, 545, 172, "#fff", a, d, 1 + .05 * Math.exp(-t * 5) * Math.cos(t * 16)); li(x, R.ligne, 660, 70, JAUNE, a, d, 1, 700);
      x.save(); x.globalAlpha = a; x.translate(0, d); x.fillStyle = "rgba(16,24,70,.82)"; rr(x, 90, y, 900, h, 60); x.fill();
      R.blocs.forEach(([n, ic, te], i) => { const cx = W / 2 + (i - 1) * 300, u = -16 * Math.max(0, Math.sin(cl((t - .35 - .25 * i) / .45) * Math.PI)); x.globalAlpha = a; if (i) { x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(cx - 151, y + 60, 2, h - 120); }
        x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "700 46px " + POL; x.fillText(n, cx, y + 84); tx.clearRect(0, 0, W, H); cIcon(tx, ic, cx - 68, y + 116, 136, true, { sun: JAUNE, hot: "#FF8C82", cloud: "#FFFFFF", rain: "#8FC4FF", wind: "#8FD3FF" }); x.drawImage(tmp, 0, u);
        x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "800 112px " + POL; const k = signe(te), m = x.measureText(k); x.fillText(k, cx + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, y + 358 + u); });
      x.restore(); if (P.alerte) etiquette(x, P.alerte, 1188, 74, 42, 800, "#FFD43B", "#2A2005", a); }
    if (t > T1 - .1 && t < T2 + .15) { const u = t - T1, o = 1 - s2, d = -34 * s2, B = P.blague, n = B.chute.length, y0 = n > 2 ? 560 : n > 1 ? 600 : 640, lh = Math.round(B.fs * 1.18); if (B.trois) { li(x, "Il y en a toujours un", 530, 92, "#fff", o * s3(u / .3), d + (1 - eo(u / .4)) * 60, 1, 700); li(x, B.debut, 650, 92, "#fff", o * s3((u - .08) / .3), d + (1 - eo((u - .08) / .4)) * 60, 1, 700); } else li(x, B.debut, y0, 76, "#fff", o * s3(u / .3), d + (1 - eo(u / .4)) * 60, 1, 700);
      if (B.trois) { const en = v => o * s3((u - v) / .3), mo = v => d + (1 - eo((u - v) / .4)) * 60, k = u - 2.05; li(x, "Même en grelottant, il dira\u00a0:", 870, 64, "#fff", en(1.25), mo(1.25), 1, 700); if (k > 0) li(x, B.chute[0], 1040, B.fs, JAUNE, o * cl(k / .1), d, pop(k / .35)); }
      const q = u - 1.25; if (!B.trois && q > 0) B.chute.forEach((l, i) => li(x, l, y0 + 160 + i * lh, B.fs, JAUNE, o * cl(q / .1), d, pop(q / .35))); }
    if (t > T2 - .1) { const u = t - T2, en = v => s3((u - v) / .3), mo = v => (1 - eo((u - v) / .4)) * 60; li(x, "Et chez vous ?", 540, 136, "#fff", en(0), mo(0)); bouton(x, 605, 150, "#fff", "#1D1838", "lameteodeleo.fr", 92, cl((u - .35) / .15), pop((u - .35) / .4));
      const k = u - .8, re = 1 + (k > .9 && k < 1.5 ? .035 * Math.sin((k - .9) / .6 * Math.PI) : 0); bouton(x, 865, 180, JAUNE, "#433100", "Abonnez-vous", 108, cl(k / .15), pop(k / .45) * re); li(x, "Votre rendez-vous météo du soir", 1145, 58, "#fff", en(1.05), mo(1.05), 1, 700); }
    etiquette(x, P.date, 276, 96, 58, 700, "#fff", "#1D1838");   // la date ne bouge jamais : c'est le fil du Reel
  }
  const cv = toile();
  return { MANTEAU, duree: T3, plan, legende, controle, decouperBlague, jpeg(t) { image(cv.getContext("2d"), t); return cv.toDataURL("image/jpeg", .94).split(",")[1]; }, polices: () => Promise.all([700, 800].map(w => document.fonts.load(w + ' 60px "Nunito Sans"', "é°3"))) };
})();
