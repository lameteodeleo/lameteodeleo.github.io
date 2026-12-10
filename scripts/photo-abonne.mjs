// La météo de Léo : publication des photos du ciel envoyées par les abonnés, en mini-Reel (Instagram et Page Facebook).
//
// Léo dépose la photo dans le dossier « photos », nommée prénom-commune (ex. : julie-aubagne.jpg).
// Le robot, entre 12 h et 15 h (heure de Paris), après une mise à jour météo :
//  - prend la photo la plus ancienne du dossier (une seule par jour, dans l'ordre d'arrivée) ;
//  - en fait un mini-Reel de 8 secondes : la photo en entier sur un fond flou, léger zoom lent, musique douce,
//    petit logo en haut et « Julie, Aubagne » en bas ;
//  - la publie avec la légende « Le ciel du 13 vu par Julie, à Aubagne. Merci Julie 😊 » ;
//  - puis la retire du dossier (le nom et la date sont notés dans photos/publiees.txt).
// Jamais un jour de vigilance orange ou rouge, jamais deux photos le même jour.
//
// MODE : "auto" (créneau de 12 h à 15 h), "publier" (maintenant), "test" (préparer l'aperçu sans rien publier).
import { chromium } from "playwright-core";
import { execFileSync, spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir, readdir, appendFile, unlink } from "node:fs/promises";
import { composer, mastering } from "./compose.mjs";

const SITE = process.env.SITE_URL || "https://lameteodeleo.fr/";
const GV = "v27.0", G = `https://graph.facebook.com/${GV}`;
const PAGE_ID = "1389664764238207";
const CLE_SECRET = process.env.META_PAGE_TOKEN || "";
let TOKEN = CLE_SECRET;
const MODE = (process.env.MODE || "auto").trim();
const DOSSIER = "photos", OUT = "publication-photo", SECONDES = 8;
const MARQUE = "📸 Le ciel du 13 vu par ";   // début de la légende : sert aussi à reconnaître ces Reels (ils ne comptent pas comme le Reel météo)
const log = (...a) => console.log(...a);
const masque = s => { let t = String(s); for (const k of [CLE_SECRET, TOKEN]) if (k) t = t.split(k).join("***"); return t; };
const dodo = ms => new Promise(r => setTimeout(r, ms));
const ffmpeg = args => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const paris = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute };
};
const maintenant = paris(), jourParis = d => paris(new Date(d)).jour;
const sansAccents = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const cle = s => sansAccents(s).toLowerCase().replace(/[^a-z]/g, "");
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// « à Aubagne », « au Puy-Sainte-Réparade », « aux Pennes-Mirabeau », « à La Ciotat »
const a = c => /^Le /.test(c) ? "au " + c.slice(3) : /^Les /.test(c) ? "aux " + c.slice(4) : "à " + c;

async function api(chemin, { methode = "GET", params = {}, corps = null, entetes = {}, url = null } = {}) {
  const u = new URL(url || G + chemin);
  if (!url) { for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); u.searchParams.set("access_token", TOKEN); }
  for (let essai = 1; ; essai++) {
    let r, txt;
    try { r = await fetch(u, { method: methode, body: corps, headers: entetes }); txt = await r.text(); }
    catch (e) { if (essai < 3) { await dodo(5000 * essai); continue; } throw new Error(`Réseau : ${e.message}`); }
    let j; try { j = JSON.parse(txt); } catch { j = { brut: txt.slice(0, 300) }; }
    if (r.ok && !j.error) return j;
    const err = j.error || {};
    if ((r.status >= 500 || err.is_transient || [1, 2, 4, 17, 341].includes(err.code)) && essai < 3) { await dodo(8000 * essai); continue; }
    throw new Error(masque(`Meta ${r.status} : ${err.message || txt.slice(0, 300)} (code ${err.code || "?"})`));
  }
}

// ---------- Les photos en attente, dans l'ordre d'arrivée ----------
async function enAttente() {
  let f = [];
  try { f = (await readdir(DOSSIER)).filter(n => /\.(jpe?g|png|webp)$/i.test(n)); } catch { return []; }
  const repo = process.env.GITHUB_REPOSITORY, gh = process.env.GITHUB_TOKEN;
  // Date d'arrivée et message d'envoi (Léo y écrit « Julie, Aubagne » quand il dépose la photo depuis son téléphone)
  const info = async n => {
    if (!repo || !gh) return { t: 0, msg: "" };
    try { const r = await fetch(`https://api.github.com/repos/${repo}/commits?path=${encodeURIComponent(DOSSIER + "/" + n)}&per_page=100`, { headers: { Authorization: `Bearer ${gh}` } }); const j = await r.json(); const c = j.length ? j[j.length - 1].commit : null; return { t: c ? Date.parse(c.committer.date) : 0, msg: c ? c.message.split("\n")[0].trim() : "" }; }
    catch { return { t: 0, msg: "" }; }
  };
  const L = await Promise.all(f.map(async n => ({ n, ...(await info(n)) })));
  for (const x of L) MESSAGES[x.n] = x.msg;
  // Une photo d'essai (message ou nom commençant par « Test ») n'est jamais publiée : seulement préparée en mode test
  const essai = x => /^test\b/i.test(x.msg) || /^test/i.test(x.n);
  return L.filter(x => MODE === "test" || !essai(x)).sort((a, b) => a.t - b.t || a.n.localeCompare(b.n)).map(x => x.n);
}

// ---------- Prénom et commune : d'abord le message d'envoi (« Julie, Aubagne »), sinon le nom du fichier (julie-aubagne.jpg) ----------
const MESSAGES = {};
function lireNom(fichier, communes) {
  const msg = (MESSAGES[fichier] || "").replace(/^(add|upload|ajout)\w*\s+files?\s+via\s+upload$/i, "").trim();
  const mm = msg.includes(",") ? [null, msg.slice(0, msg.indexOf(",")), msg.slice(msg.indexOf(",") + 1)] : msg.match(/^([A-Za-zÀ-ÿ']+)\s+[·–-]\s+(.+)$/);
  if (mm) {
    const prenom = cap(mm[1].trim().toLowerCase().replace(/(^|[ -])\S/g, s => s.toUpperCase())), k = cle(mm[2]);
    const c = communes.find(n => cle(n) === k) || communes.find(n => cle(n.replace(/Saint/g, "St")) === k);
    return { prenom, commune: c || mm[2].trim(), connue: !!c };
  }
  const base = fichier.replace(/\.[a-z]+$/i, "").replace(/_/g, "-").trim();
  const [p, ...reste] = base.split(/[-\s]+/).filter(Boolean);
  const prenom = cap((p || "").toLowerCase());
  const k = cle(reste.join(""));
  const c = communes.find(n => cle(n) === k) || communes.find(n => cle(n.replace(/^Saint/, "St").replace(/-Saint/, "-St")) === k);
  const commune = c || reste.map(w => cap(w.toLowerCase())).join("-");
  return { prenom, commune, connue: !!c };
}

// ---------- Fabrication du mini-Reel ----------
// La photo est toujours vue en entier :
//  - photo en hauteur (le cas courant au téléphone) : plein écran, elle glisse doucement pour être vue en entier ;
//  - plus haute que l'écran (rare) : elle remplit la largeur et glisse doucement de haut en bas ;
//  - photo en largeur : on la montre en entier au milieu, sur un fond flou de la même photo (choix de Léo le 10/12).
// Un léger voile sombre en haut et en bas garde le logo et le prénom bien lisibles sur un ciel clair.
async function fabriquer(photo, prenom, commune, nom = "photo") {
  await mkdir(OUT, { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  // 1. La photo remise à l'endroit (sens du téléphone) et sans ses informations cachées (lieu, appareil) : Chrome la redessine
  const pn = await b.newPage();
  const type = /\.png$/i.test(photo) ? "png" : /\.webp$/i.test(photo) ? "webp" : "jpeg";
  await pn.setContent(`<img id=i src="data:image/${type};base64,${(await readFile(photo)).toString("base64")}">`);
  let lu;
  try { lu = await pn.evaluate(async () => {
    const i = document.getElementById("i"); await i.decode(); const W = i.naturalWidth, H = i.naturalHeight;
    const m = 3000 / Math.max(W, H), k = Math.min(1, m); const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    // Mesures pour la vérification : luminosité moyenne et contraste (une image noire, blanche ou d'une seule couleur est refusée)
    const s = document.createElement("canvas"); s.width = 160; s.height = Math.max(1, Math.round(160 * H / W)); const x = s.getContext("2d"); x.drawImage(i, 0, 0, s.width, s.height);
    const d = x.getImageData(0, 0, s.width, s.height).data; let n = 0, sm = 0, sq = 0;
    for (let j = 0; j < d.length; j += 4) { const y = 0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]; sm += y; sq += y * y; n++; }
    const moy = sm / n; return { W, H, moy, ecart: Math.sqrt(Math.max(0, sq / n - moy * moy)), url: c.toDataURL("image/jpeg", 0.93) };
  }); } catch (e) { await b.close(); throw new Error("REFUS : le fichier n'est pas une image lisible."); }
  // Vérification automatique de la photo, avant toute fabrication
  const refus = [];
  if (Math.min(lu.W, lu.H) < 700) refus.push(`trop petite (${lu.W}×${lu.H}, il faut au moins 700 pixels de côté)`);
  if (lu.moy < 18) refus.push("presque entièrement noire");
  if (lu.moy > 245) refus.push("presque entièrement blanche");
  if (lu.ecart < 6) refus.push("d'une seule couleur, sans détail");
  if (Math.max(lu.W, lu.H) / Math.min(lu.W, lu.H) > 4) refus.push("bien trop allongée");
  log(`Vérification de la photo : ${lu.W}×${lu.H}, luminosité ${Math.round(lu.moy)}, contraste ${Math.round(lu.ecart)} → ${refus.length ? "REFUSÉE" : "bonne"}`);
  if (refus.length) { await b.close(); throw new Error("REFUS : photo " + refus.join(", ") + "."); }
  const dataUrl = lu.url;
  const propre = `${OUT}/${nom}-propre.jpg`; await writeFile(propre, Buffer.from(dataUrl.split(",")[1], "base64")); await pn.close();
  // 2. Le calque : petit logo en haut, « Julie, Aubagne » en bas (vraies polices de l'appli), voiles pour la lisibilité
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const logo = (await readFile("icons/logo.svg")).toString("base64");
  await pg.setContent(`<!doctype html><html><head><meta charset=utf-8>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700&family=Nunito+Sans:opsz,wght@6..12,700&display=swap" rel="stylesheet">
<style>*{margin:0}html,body{background:transparent;width:1080px;height:1920px;position:relative;font-family:"Nunito Sans",sans-serif;color:#fff}
.vh{position:absolute;top:0;left:0;right:0;height:360px;background:linear-gradient(rgba(10,8,25,.55),rgba(10,8,25,0))}
.vb{position:absolute;bottom:0;left:0;right:0;height:520px;background:linear-gradient(rgba(10,8,25,0),rgba(10,8,25,.6))}
.h{position:absolute;top:120px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:16px;font:700 40px "Bricolage Grotesque";text-shadow:0 2px 14px rgba(0,0,0,.5)}
.h img{width:64px;height:64px;border-radius:16px;box-shadow:0 4px 16px rgba(0,0,0,.3)}.h b{color:#FFC21A}
.c{position:absolute;bottom:250px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:16px;background:rgba(29,24,56,.7);padding:20px 38px;border-radius:999px;font-size:44px;white-space:nowrap}
</style></head><body><div class=vh></div><div class=vb></div><div class=h><img src="data:image/svg+xml;base64,${logo}"><span>La météo <b>de Léo</b></span></div>
<div class=c><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#FFC21A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="3.8"/></svg><span>${prenom}, ${commune}</span></div></body></html>`, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(400);
  const calque = `${OUT}/${nom}-calque.png`; await pg.screenshot({ path: calque, omitBackground: true }); await b.close();

  // 3. Le mouvement
  const [w0, h0] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", propre]).toString().trim().split(",").map(Number);
  const T = SECONDES, ease = `(0.5-0.5*cos(PI*t/${T}))`, ratio = w0 / h0, pair = v => 2 * Math.ceil(v / 2);
  let image;
  if (ratio > 1) {            // photo en largeur : en entier au milieu (léger zoom lent), sur un fond flou de la même photo
    const fw = 1080, fh = pair(1080 / ratio), n = T * 30;
    image = `[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:3,eq=brightness=-0.15,setsar=1[fond];[b]scale=${fw * 2}:${fh * 2},zoompan=z='1+0.04*on/${n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${fw}x${fh}:fps=30,setsar=1[img];[fond][img]overlay=(W-w)/2:(H-h)/2[v0]`;
  } else if (ratio >= 1080 / 1920) {   // photo en hauteur : plein écran, glisse doucement de gauche à droite (au moins 6 % de marge pour bouger)
    const H2 = pair(1920 * 1.06), W2 = pair(Math.max(1080 * 1.06, H2 * ratio));
    image = `[0:v]scale=${W2}:${H2},setsar=1,crop=1080:1920:x='(iw-ow)*${ease}':y='(ih-oh)/2'[v0]`;
  } else {                    // plus haute que l'écran : glisse de haut en bas
    const W2 = pair(1080 * 1.06), H2 = pair(W2 / ratio);
    image = `[0:v]scale=${W2}:${H2},setsar=1,crop=1080:1920:x='(iw-ow)/2':y='(ih-oh)*${ease}'[v0]`;
  }
  const video = `${image};[v0][1:v]overlay=0:0,fade=t=in:st=0:d=0.5,fade=t=out:st=${T - 0.6}:d=0.6,format=yuv420p[v]`;
  log(`Photo ${w0}×${h0} (${ratio > 1 ? "en largeur : en entier au milieu" : ratio >= 1080 / 1920 ? "glisse de gauche à droite" : "glisse de haut en bas"})`);

  // Musique douce, différente chaque jour : on alterne trois ambiances calmes de la bibliothèque
  const mid = `${OUT}/${nom}.mid`, wav = `${OUT}/${nom}.wav`, sortie = `${OUT}/${nom}.mp4`;
  let audio = null;
  try {
    const jourN = Math.floor(Date.parse(maintenant.jour) / 864e5), amb = ["douceur", "lumineux", "nuageux"][jourN % 3];
    const m = composer({ ambiance: amb, genre: "biblio", duree: T + 1, date: maintenant.jour + "-photo", intensite: 0.4, numero: Math.floor(jourN / 3) });
    await writeFile(mid, m.midi);
    const SF = ["/usr/share/sounds/sf3/MuseScore_General_Full.sf3", "/usr/share/sounds/sf3/MuseScore_General.sf3", "/usr/share/sounds/sf2/FluidR3_GM.sf2"].find(x => { try { execFileSync("test", ["-f", x]); return true; } catch { return false; } });
    execFileSync("fluidsynth", ["-ni", "-g", "0.7", "-r", "48000", "-F", wav, SF, mid], { stdio: "ignore" });
    audio = wav; log(`Musique : ${m.resume}`);
  } catch (e) { log(`⚠️ Musique impossible (${String(e.message).slice(0, 80)}) : mini-Reel muet.`); }
  const I = ["-loop", "1", "-framerate", "30", "-t", String(T), "-i", propre, "-i", calque];
  const X = ["-c:v", "libx264", "-profile:v", "high", "-preset", "veryfast", "-crf", "18", "-g", "60", "-r", "30", "-t", String(T), "-movflags", "+faststart", "-map_metadata", "-1"];
  if (audio) ffmpeg([...I, "-i", audio, "-filter_complex", `${video};${mastering({ entree: "2:a", debut: 0.3, fin: T - 1.2, fondu: 1.2, I: -20, TP: -3 })}`, "-map", "[v]", "-map", "[a]", ...X, "-c:a", "aac", "-b:a", "160k", "-ar", "48000", sortie]);
  else ffmpeg([...I, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-filter_complex", video, "-map", "[v]", "-map", "2:a", ...X, "-c:a", "aac", "-b:a", "128k", sortie]);
  for (const s of [0.6, 4, 7.3]) ffmpeg(["-ss", String(s), "-i", sortie, "-frames:v", "1", `${OUT}/${nom}-${String(s).replace(".", "_")}.jpg`]);
  verifierVideo(sortie, !!audio);
  return sortie;
}
// Vérification automatique du mini-Reel avant publication : format vertical 1080 × 1920, durée, son, image ni noire ni vide
function verifierVideo(f, son) {
  const info = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", f]).toString();
  const j = JSON.parse(info), v = (j.streams || []).find(s => s.codec_type === "video"), a = (j.streams || []).find(s => s.codec_type === "audio"), d = +((j.format || {}).duration || 0);
  const pb = [];
  if (!v || v.width !== 1080 || v.height !== 1920) pb.push(`format ${v ? v.width + "×" + v.height : "sans image"} au lieu de 1080×1920`);
  if (d < SECONDES - 0.5 || d > SECONDES + 0.5) pb.push(`durée ${d.toFixed(1)} s au lieu de ${SECONDES} s`);
  if (son && !a) pb.push("pas de son");
  // Luminosité de l'image à 2, 4 et 6 secondes (moyenne de 0 à 255)
  for (const t of [2, 4, 6]) {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", String(t), "-i", f, "-frames:v", "1", "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"]), y = String(r.stdout) + String(r.stderr);
    const m = /YAVG=([\d.]+)/.exec(y); const yavg = m ? +m[1] : null;
    if (yavg != null && (yavg < 12 || yavg > 245)) pb.push(`image ${yavg < 12 ? "noire" : "blanche"} à ${t} s`);
  }
  log(`Vérification du mini-Reel : ${v ? v.width + "×" + v.height : "?"}, ${d.toFixed(1)} s, ${a ? "avec son" : "sans son"} → ${pb.length ? "PROBLÈME" : "bon"}`);
  if (pb.length) throw new Error("REFUS : mini-Reel " + pb.join(", ") + ".");
}

// ---------- Publication ----------
async function envoyerIG(IG, fichier, legende) {
  const c = await api(`/${IG}/media`, { methode: "POST", params: { media_type: "REELS", upload_type: "resumable", caption: legende, share_to_feed: "true" } });
  const octets = await readFile(fichier);
  await api(null, { url: c.uri || `https://rupload.facebook.com/ig-api-upload/${GV}/${c.id}`, methode: "POST", corps: octets, entetes: { Authorization: `OAuth ${TOKEN}`, offset: "0", file_size: String(octets.length) } });
  for (let i = 0; i < 60; i++) {
    await dodo(10000);
    const s = await api(`/${c.id}`, { params: { fields: "status_code,status" } });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram a refusé la vidéo : ${s.status || s.status_code}`);
    if (i === 59) throw new Error("Instagram met trop de temps à traiter la vidéo.");
  }
  const p = await api(`/${IG}/media_publish`, { methode: "POST", params: { creation_id: c.id } });
  let lien = ""; try { lien = (await api(`/${p.id}`, { params: { fields: "permalink" } })).permalink || ""; } catch {}
  return lien || p.id;
}
async function envoyerFB(fichier, legende) {
  const d = await api(`/${PAGE_ID}/video_reels`, { methode: "POST", params: { upload_phase: "start" } });
  const octets = await readFile(fichier);
  await api(null, { url: d.upload_url || `https://rupload.facebook.com/video-upload/${GV}/${d.video_id}`, methode: "POST", corps: octets, entetes: { Authorization: `OAuth ${TOKEN}`, offset: "0", file_size: String(octets.length) } });
  await api(`/${PAGE_ID}/video_reels`, { methode: "POST", params: { upload_phase: "finish", video_id: d.video_id, video_state: "PUBLISHED", description: legende } });
  return `https://www.facebook.com/reel/${d.video_id}`;
}
async function dejaPublieeAujourdhui(IG) {
  try {
    const r = await api(`/${IG}/media`, { params: { fields: "caption,timestamp", limit: "10" } });
    return (r.data || []).some(m => (m.caption || "").startsWith(MARQUE) && jourParis(m.timestamp) === maintenant.jour);
  } catch (e) { log(`(vérification impossible : ${e.message})`); return null; }
}
async function vigilanceForte() {
  const r = await fetch(SITE + "data/meteo.json?robot=" + Date.now()); const d = await r.json(); const V = d.vigilance;
  let niveau = 0;
  if (V) for (const k of ["J", "J1"]) {
    const P = V[k]; if (!P || !P.fin || new Date(P.fin) <= new Date()) continue;
    const x = (P.deps || {})["13"] || {};
    for (const p of [...(x.phen || []), ...((x.cote || {}).phen || [])]) if (p.c >= 3 && !(p.a && new Date(p.a) <= new Date())) niveau = Math.max(niveau, p.c);
  }
  return { niveau, communes: (d.communes || []).map(c => c.n) };
}

async function principal() {
  log(`Mode ${MODE}, ${maintenant.jour} ${String(Math.floor(maintenant.min / 60)).padStart(2, "0")} h ${String(maintenant.min % 60).padStart(2, "0")} (Paris)`);
  if (MODE === "auto" && !(maintenant.min >= 12 * 60 && maintenant.min < 15 * 60)) { log("Hors du créneau des photos (12 h – 15 h) : rien à faire."); return; }
  // En mode test, on peut essayer sur une photo d'exemple (PHOTO_TEST), sans toucher au dossier des abonnés
  const A = await enAttente();   // lit aussi les messages d'envoi (prénom, commune)
  const pt = (process.env.PHOTO_TEST || "").split(",")[0].trim();
  const L = MODE === "test" && pt && pt !== "dossier" ? [pt] : A;
  log(`Photos en attente : ${L.length ? L.join(", ") : "aucune"}`);
  if (!L.length) return;
  let niveau = 0, communes = [];
  try { ({ niveau, communes } = await vigilanceForte()); }
  catch (e) { if (MODE !== "test") { log(`Vigilance illisible (${e.message}) : par prudence, pas de photo maintenant.`); return; } }
  if (niveau >= 3 && MODE !== "test") { log("Vigilance orange ou rouge dans le 13 : pas de photo aujourd'hui, elle passera un autre jour."); return; }
  const chemin = L[0].includes("/") ? L[0] : `${DOSSIER}/${L[0]}`, fichier = chemin.split("/").pop(), { prenom, commune, connue } = lireNom(fichier, communes);
  log(`Photo choisie : ${fichier} → ${prenom}, ${commune}${connue ? "" : " (commune non reconnue : nom repris tel quel)"}`);
  // Sécurité : sans prénom ni commune reconnue (message d'envoi oublié, mauvais fichier), on ne publie rien
  if (!/^[A-Za-zÀ-ÿ' -]{2,25}$/.test(prenom) && MODE !== "test") { log(`⚠️ Prénom absent ou invalide pour ${fichier} (« ${prenom} ») : rien n'est publié. Renvoyez la photo en écrivant « Prénom, Commune » dans le message.`); return; }
  if (!connue && MODE !== "test") { log(`⚠️ Commune non reconnue pour ${fichier} : rien n'est publié. Renvoyez la photo en écrivant « Prénom, Commune » dans le message.`); return; }
  const tag = "#" + cle(commune);
  const legende = `${MARQUE}${prenom}, ${a(commune)}. Merci ${prenom} 😊\n\nVous aussi, envoyez-nous votre photo du ciel en message privé.\n\n#meteo #bouchesdurhone #provence #ciel ${tag}`;
  // En mode test, toutes les photos d'essai (séparées par des virgules) sont préparées, pour comparer les formats
  if (MODE === "test" && process.env.PHOTO_TEST && process.env.PHOTO_TEST.includes(",")) for (const [k, f] of process.env.PHOTO_TEST.split(",").slice(1).entries()) await fabriquer(f.trim(), prenom, commune, `essai${k + 2}`);
  let video;
  try { video = await fabriquer(chemin, prenom, commune); }
  catch (e) {
    if (!/^REFUS/.test(e.message) || MODE === "test") throw e;
    // Photo refusée par la vérification : on la met de côté (jamais publiée) et on prévient Léo par e-mail (ticket GitHub)
    await mkdir(`${DOSSIER}/refusees`, { recursive: true });
    execFileSync("git", ["mv", chemin, `${DOSSIER}/refusees/${fichier}`]);
    await appendFile(`${DOSSIER}/refusees/raisons.txt`, `${maintenant.jour} · ${fichier} (${prenom}, ${commune}) : ${e.message.replace(/^REFUS : /, "")}\n`);
    await writeFile(`${OUT}/refus.txt`, `Photo non publiée : ${prenom}, ${commune}\n\nLa photo « ${fichier} » n'a pas été publiée : ${e.message.replace(/^REFUS : /, "")}\nElle a été mise de côté dans photos/refusees. Vous pouvez renvoyer une autre version.\n`);
    log(`✘ ${e.message} Photo mise de côté, rien n'est publié.`); return;
  }
  log(`Mini-Reel prêt : ${video}\nLégende :\n${legende}`);
  if (MODE === "test") {
    await mkdir("demos/photos/apercu", { recursive: true });
    execFileSync("sh", ["-c", `cp ${OUT}/*.mp4 ${OUT}/*-[0-9]*.jpg demos/photos/apercu/`]);
    await writeFile("demos/photos/apercu/legende.txt", legende + "\n");
    log("Mode test : rien n'est publié, la photo reste dans le dossier."); return;
  }
  if (!TOKEN) throw new Error("La clé META_PAGE_TOKEN est absente des secrets GitHub.");
  try { const r = await api(`/${PAGE_ID}`, { params: { fields: "access_token" } }); if (r && r.access_token) TOKEN = r.access_token; } catch {}
  const pg = await api(`/${PAGE_ID}`, { params: { fields: "instagram_business_account{id}" } });
  const IG = pg.instagram_business_account && pg.instagram_business_account.id;
  if (await dejaPublieeAujourdhui(IG) === true) { log("Une photo d'abonné est déjà parue aujourd'hui : la suivante attendra demain."); return; }
  const echecs = [];
  for (const [r, envoi] of [["instagram", () => envoyerIG(IG, video, legende)], ["facebook", () => envoyerFB(video, legende)]]) {
    try { const lien = await envoi(); if (!lien) throw new Error("publication non confirmée"); log(`✔ Publiée sur ${r} : ${lien}`); } catch (e) { echecs.push(`${r} : ${masque(e.message)}`); log(`✘ ${r} : ${masque(e.message)}`); }
  }
  if (echecs.length < 2) {   // publiée au moins sur un réseau : on la retire du dossier pour ne jamais la republier
    await unlink(`${DOSSIER}/${fichier}`);
    await appendFile(`${DOSSIER}/publiees.txt`, `${maintenant.jour} · ${prenom}, ${commune} (${fichier})\n`);
  }
  if (echecs.length) throw new Error(`Publication incomplète. ${echecs.join(" ; ")}`);
}
principal().catch(e => { console.error("ÉCHEC : " + masque(e.message)); process.exit(1); });
