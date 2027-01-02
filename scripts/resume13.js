/* Habitants de chaque commune du 13 (Insee, population municipale 2023) */
const HAB13={"Aix-en-Provence": 149695, "Allauch": 21443, "Alleins": 2852, "Arles": 51811, "Aubagne": 47529, "Aureille": 1533, "Auriol": 13037, "Aurons": 555, "La Barben": 868, "Barbentane": 4266, "Les Baux-de-Provence": 264, "Beaurecueil": 585, "Belcodène": 2009, "Berre-l'Étang": 13832, "Bouc-Bel-Air": 15381, "La Bouilladisse": 6547, "Boulbon": 1543, "Cabannes": 4595, "Cabriès": 10240, "Cadolive": 2236, "Carnoux-en-Provence": 6873, "Carry-le-Rouet": 5702, "Cassis": 6661, "Ceyreste": 4863, "Charleval": 2640, "Châteauneuf-le-Rouge": 2376, "Châteauneuf-les-Martigues": 18455, "Châteaurenard": 16545, "La Ciotat": 38477, "Cornillon-Confoux": 1667, "Coudoux": 3825, "Cuges-les-Pins": 6236, "La Destrousse": 4133, "Éguilles": 8479, "Ensuès-la-Redonne": 5757, "Eygalières": 1773, "Eyguières": 7119, "Eyragues": 4298, "La Fare-les-Oliviers": 9039, "Fontvieille": 3571, "Fos-sur-Mer": 15862, "Fuveau": 10337, "Gardanne": 21597, "Gémenos": 6579, "Gignac-la-Nerthe": 10343, "Grans": 5489, "Graveson": 4698, "Gréasque": 4554, "Istres": 44292, "Jouques": 4547, "Lamanon": 2097, "Lambesc": 10024, "Lançon-Provence": 9915, "Maillane": 2775, "Mallemort": 6166, "Marignane": 33692, "Marseille": 886040, "Martigues": 48298, "Mas-Blanc-des-Alpilles": 564, "Maussane-les-Alpilles": 2347, "Meyrargues": 3847, "Meyreuil": 6747, "Mimet": 4241, "Miramas": 26203, "Mollégès": 2647, "Mouriès": 3527, "Noves": 6080, "Orgon": 2762, "Paradou": 2159, "Pélissanne": 11085, "La Penne-sur-Huveaune": 6605, "Les Pennes-Mirabeau": 22537, "Peynier": 3739, "Peypin": 5771, "Peyrolles-en-Provence": 5409, "Plan-d'Orgon": 3573, "Plan-de-Cuques": 11632, "Port-de-Bouc": 15802, "Port-Saint-Louis-du-Rhône": 8573, "Le Puy-Sainte-Réparade": 5935, "Puyloubier": 1768, "Rognac": 12576, "Rognes": 4693, "Rognonas": 4261, "La Roque-d'Anthéron": 5459, "Roquefort-la-Bédoule": 5798, "Roquevaire": 8915, "Rousset": 5425, "Le Rove": 5246, "Saint-Andiol": 3353, "Saint-Antonin-sur-Bayon": 126, "Saint-Cannat": 6097, "Saint-Chamas": 8676, "Saint-Estève-Janson": 357, "Saint-Étienne-du-Grès": 2489, "Saint-Marc-Jaumegarde": 1273, "Saint-Martin-de-Crau": 14145, "Saint-Mitre-les-Remparts": 6175, "Saint-Paul-lès-Durance": 885, "Saint-Pierre-de-Mézoargues": 229, "Saint-Rémy-de-Provence": 9599, "Saint-Savournin": 3397, "Saint-Victoret": 6730, "Saintes-Maries-de-la-Mer": 2433, "Salon-de-Provence": 44194, "Sausset-les-Pins": 7574, "Sénas": 6925, "Septèmes-les-Vallons": 11995, "Simiane-Collongue": 5780, "Tarascon": 15396, "Le Tholonet": 2391, "Trets": 10946, "Vauvenargues": 1058, "Velaux": 8941, "Venelles": 8418, "Ventabren": 5839, "Vernègues": 2166, "Verquières": 772, "Vitrolles": 36758};
/* Résumé du 13 pour le Reel : on n'écrit que ce que vit la majorité (plus de la moitié des communes ET plus de la moitié des habitants).
   Habitants : Insee, population municipale 2023. Mêmes prévisions et mêmes règles de pluie que l'appli. */
const mediane13=(L,f)=>{const a=L.map(o=>[f(o),o.p]).filter(x=>x[0]!=null&&isFinite(x[0])).sort((x,y)=>x[0]-y[0]),t=a.reduce((s,x)=>s+x[1],0);let c=0;for(const x of a){c+=x[1];if(c>=t/2)return x[0]}return null};
function resume13(J){
  const PR=k=>(k>=51&&k<=67)||(k>=71&&k<=77)||(k>=80&&k<=86)||k>=95,nb=c=>c<=1?0:c===2?.5:1,moy=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const L=[];let prevus=0;
  for(const c of COMMUNES){if(c.dep!=="13")continue;prevus++;const r=DATA.par[c.n],m=reel(c,J),h=r&&r.h&&r.h[J],p=HAB13[c.n];
    if(!m||!h||!p||h.length<8||h.some(e=>!e||e[0]==null||e[1]==null))continue;
    const H=h.map(e=>({t:e[0],k:codeFiable(e[1],e[2],e[5]),pr:e[2],mm:e[5]||0,raf:e[3]||0,dir:e[4]})),S=(a,b)=>H.slice(a,b),eau=l=>l.some(e=>PR(e.k));
    L.push({n:c.n,s:c.s,cote:c.cote,p,m,H,mat:eau(S(0,3)),apm:eau(S(3,6)),soi:eau(S(6,8)),
      sur:H.filter(e=>PR(e.k)).some(e=>e.pr!=null&&e.pr>=70)&&m.pl>=1,
      tm:(H[0].t+H[1].t)/2,ta:Math.max(H[3].t,H[4].t,H[5].t),ts:(H[6].t+H[7].t)/2,
      ciel:moy(S(0,6).map(e=>nb(e.k))),brume:S(0,2).every(e=>e.k===45||e.k===48)})}
  // Sécurité : au moins 95 % des communes et des habitants doivent avoir une prévision complète
  const hab=L.reduce((s,o)=>s+o.p,0),tot=Object.values(HAB13).reduce((s,v)=>s+v,0);
  if(L.length<prevus*.95||L.length<100||hab<tot*.95)return {erreur:"prévisions incomplètes : "+L.length+" communes, "+Math.round(hab/tot*100)+" % des habitants"};
  const part=f=>{const a=L.filter(f);return Math.min(a.length/L.length,a.reduce((s,o)=>s+o.p,0)/hab)},maj=f=>part(f)>.5;
  const ico=(cle,a,b,nuit)=>{const E=o=>o.H.slice(a,b);
    if(maj(o=>o[cle])){const T=k=>maj(o=>E(o).some(e=>k(e.k)));return T(k=>(k>=71&&k<=77)||k===85||k===86)?"neige":T(k=>k>=95)?"orage":T(k=>k===63||k===65||k===82)?"pluieForte":part(o=>o[cle]&&E(o).filter(e=>PR(e.k)).every(e=>e.k>=51&&e.k<=57))>.5?"bruine":"pluie"}
    if(maj(o=>E(o).filter(e=>e.k===45||e.k===48).length>=Math.min(2,b-a)))return "brouillard";
    const v=o=>moy(E(o).map(e=>nb(e.k)));return maj(o=>v(o)<=.3)?(nuit?"lune":"soleil"):maj(o=>v(o)>=.8)?"couvert":(nuit?"nuitNuageux":"nuageux")};
  const A=v=>Math.round(v),blocs=[["Matin",ico("mat",0,3),A(mediane13(L,o=>o.tm))],["Après-midi",ico("apm",3,6),A(mediane13(L,o=>o.ta))],["Soir",ico("soi",6,8,true),A(mediane13(L,o=>o.ts))]];
  const raf=mediane13(L,o=>o.m.raf),r5=v=>Math.round(v/5)*5,NO=o=>o.m.deg!=null&&(o.m.deg>=290||o.m.deg<=20);
  const M={m:maj(o=>o.mat),a:maj(o=>o.apm),s:maj(o=>o.soi)},quand=M.m&&M.a&&M.s?"toute la journée":M.m&&M.a?"matin et après-midi":M.a&&M.s?"après-midi et soir":M.m&&M.s?"matin et soir":M.m?"le matin":M.a?"l'après-midi":"";
  // Où : les secteurs où au moins 6 communes sur 10 sont concernées (jamais une commune isolée)
  const NOM={mc:"Marseille",aix:"Aix",berre:"Berre",salon:"Salon",arles:"Arles"};
  const ou=(f,mot,seuil=.6)=>{const z=Object.keys(NOM).filter(k=>{const a=L.filter(o=>o.s===k);return a.length&&a.filter(f).length>=a.length*seuil}),autres=L.filter(o=>f(o)&&!z.includes(o.s)).length;
    const gens=L.filter(f).reduce((s,o)=>s+o.p,0)/hab,G=["Marseille","Aix-en-Provence"].filter(n=>{const o=L.find(o=>o.n===n);return o&&f(o)});
    if(!z.length&&gens>=.3&&G.length)return mot+" à "+G.map(n=>n.replace("-en-Provence","")).join(" et ");
    if(!z.length||autres>L.length*.08)return null;const e=z.map(k=>NOM[k]);
    return z.length===1?mot+" vers "+e[0]:z.length===2?mot+" vers "+e[0]+" et "+e[1]:z.length===3&&["berre","salon","arles"].every(k=>z.includes(k))?mot+" à l'ouest":null};
  let titre,det,ty,cas;
  const PLUIE=M.m||M.a,mm=mediane13(L.filter(o=>o.mat||o.apm),o=>o.m.pl)||0;
  if(PLUIE){const T=blocs.slice(0,2).map(b=>b[1]);cas="pluie";ty="pluie";titre=T.includes("neige")?"Neige":T.includes("orage")?"Orages":mm>=15?"Forte pluie":mm<2?"Pluie faible":"Pluie";det=quand;if(!L.find(o=>o.n==="Marseille")[M.a?"apm":"mat"])det="sauf à Marseille";else if(raf>=60&&maj(o=>o.m.raf>=60))det="rafales "+r5(raf)+" km/h"}
  else if(maj(o=>o.m.raf>=60)){cas="vent";ty="vent";titre=maj(o=>o.m.raf>=60&&NO(o))?"Mistral":"Vent fort";det=L.find(o=>o.n==="Marseille").m.raf<50?"sauf à Marseille":"rafales "+r5(raf)+" km/h"}
  else if(maj(o=>o.ta>=34)){cas="chaud";ty="chaud";titre="Forte chaleur"}
  else if(maj(o=>o.ta<=5)){cas="froid";ty="froid";titre="Grand froid"}
  else if(maj(o=>o.brume)){cas="brouillard";ty="gris";titre="Brouillard";det="le matin"}
  else if(maj(o=>o.ciel<=.3)){cas="soleil";ty=blocs[0][2]<=3?"froid":"temp";titre="Grand soleil"}
  else if(maj(o=>o.ciel>=.8)){cas="gris";ty="gris";titre="Ciel gris"}
  else{cas="nuages";ty="temp";titre="Soleil et nuages"}
  let exc=null;
  if(!PLUIE){
    const eauS=o=>(o.mat||o.apm||o.soi)&&o.sur;
    if(M.s)exc="pluie le soir";
    else if(part(eauS)>0)exc=ou(eauS,"averses");
    if(!exc&&cas!=="vent"){
      // Le vent : d'abord un côté du 13 où il souffle bien plus fort, sinon le mistral quand il concerne la majorité (dès 40 km/h, comme dans l'appli)
      const W=L.filter(o=>["berre","salon","arles"].includes(o.s)),E=L.filter(o=>["mc","aix"].includes(o.s)),md=l=>mediane13(l,o=>o.m.raf),fo=o=>o.m.raf>=65,mist=l=>l.filter(NO).length>=l.length*.6?"mistral":"vent fort";
      const mc=l=>mediane(l.map(o=>o.m.raf)),net=(A,B)=>md(A)>=65&&mc(A)>=65&&md(A)-md(B)>=12&&mc(A)-mc(B)>=12;   // vrai pour les habitants ET pour les communes
      if(net(W,E))exc=mist(W)+" à l'ouest";else if(net(E,W))exc=mist(E)+" à l'est";
      else{const z=ou(fo,"x");if(z&&!/ à /.test(z))exc=ou(fo,mist(L.filter(fo)))}
      if(!exc&&maj(o=>o.m.raf>=40&&NO(o)))exc="mistral à "+r5(raf)+" km/h"}
    if(!exc&&cas!=="froid"){if(maj(o=>o.m.min<=0))exc="gel le matin";else{const T=L.filter(o=>!o.cote&&(o.s==="aix"||o.s==="salon"));if(T.filter(o=>o.m.min<=-1).length>=T.length*.6&&L.find(o=>o.n==="Marseille").m.min>0)exc="gel dans les terres"}}
    if(!exc&&cas!=="chaud"){const T=L.filter(o=>!o.cote&&o.s!=="mc");if(T.filter(o=>o.ta>=35).length>=T.length*.6)exc="forte chaleur dans les terres"}
    if(cas==="vent"&&exc&&/averses|pluie/.test(exc)===false)exc=null;
    if(exc&&cas!=="vent")det=exc;}
  if(!det)det=raf<30?"vent faible":raf<50?"vent modéré":"vent soutenu";
  const sec=Math.max(...L.map(o=>Math.max(...o.H.map(e=>e.pr||0))))<30;
  return {titre,ligne:"dans le 13, "+det,ty,cas,exc,blocs,sec,controle:{communes:L.length,habitants:Math.round(hab/tot*100),raf:Math.round(raf),eau:Math.round(part(o=>o.mat||o.apm)*100),eauCommunes:Math.round(L.filter(o=>o.mat||o.apm).length/L.length*100),eauHab:Math.round(L.filter(o=>o.mat||o.apm).reduce((s,o)=>s+o.p,0)/hab*100)}}}
