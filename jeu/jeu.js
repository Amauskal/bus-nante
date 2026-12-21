/* Rebondor : une petite usine à pièces.
   En haut, deux tapis roulants : à gauche le distributeur dépose les pièces achetées, à droite l'électro-aimant
   sort deux pièces de la cage et la presse hydraulique les fusionne. Les deux tapis versent dans la goulotte,
   au-dessus de la cage où les pièces rebondissent sur les tremplins. Monde logique de 400 × 600 unités. */
"use strict";
{
const W = 400, H = 600, DY = 80, HAUT = 60 + DY;    // HAUT : barrière d'entrée de la cage
const G = 700, KICK = 560, E_MUR = 0.8, E_PIECE = 0.9, VMAX = 900;
const MAX_PIECES = 36, CLE = "rebondor-v1";
// usine
const TAPIS_Y = 100, V_TAPIS = 75, FIN_G = 190, FIN_D = 210, DEBUT_G = 10, DEBUT_D = 390;
const DISTRIB_X = 27, AIMANT_X = 370, AIMANT_Y = 44, PRESSE_X = 300, MANO_X = 200, MANO_Y = 48;

/* ---------- Données ---------- */
const THEMES = [ // finitions de métal : fond, sol, métal, ombre du métal, peinture, panneau
  { nom: "Acier", bg: "#1b2229", fond: "#2c353e", mur: "#9aa6b2", mur2: "#3f4852", acc: "#f2b705", panneau: "#0d1216" },
  { nom: "Cuivre", bg: "#21160f", fond: "#3a2a1e", mur: "#c27a42", mur2: "#5a3218", acc: "#3fd0c9", panneau: "#120b06" },
  { nom: "Acier bleui", bg: "#111b29", fond: "#1d2b3e", mur: "#7d9cc2", mur2: "#2a3f5c", acc: "#ff7a1a", panneau: "#080e17" },
  { nom: "Laiton", bg: "#1e1b11", fond: "#332e1e", mur: "#cfa846", mur2: "#5e4a16", acc: "#e0413a", panneau: "#100e07" },
  { nom: "Kaki", bg: "#161c11", fond: "#27301d", mur: "#8f9c6a", mur2: "#3c4528", acc: "#f2b705", panneau: "#0b0f07" },
  { nom: "Graphite", bg: "#191522", fond: "#2a2338", mur: "#988db5", mur2: "#3e3555", acc: "#3fe0a0", panneau: "#0d0a13" },
];
// Chaque plan commence par l'arête de la barrière (horizontale) ; coordonnées décalées de DY vers le bas
const PLANS = [
  { nom: "Octogone", pts: [[140,60],[260,60],[350,150],[370,270],[350,390],[270,500],[130,500],[50,390],[30,270],[50,150]], bumpers: [] },
  { nom: "Maison", pts: [[150,60],[250,60],[370,170],[370,500],[30,500],[30,170]], bumpers: [[200,300,22]] },
  { nom: "Hexagone", pts: [[160,60],[240,60],[380,260],[300,500],[100,500],[20,260]], bumpers: [[200,290,22]] },
  { nom: "Croix", pts: [[140,60],[260,60],[260,180],[380,180],[380,340],[260,340],[260,500],[140,500],[140,340],[20,340],[20,180],[140,180]], bumpers: [[200,260,16]] },
  { nom: "Coupe", pts: [[130,60],[270,60],[330,110],[370,200],[375,300],[350,390],[290,460],[200,495],[110,460],[50,390],[25,300],[30,200],[70,110]], bumpers: [] },
  { nom: "Losange", pts: [[150,60],[250,60],[250,120],[380,260],[380,420],[300,500],[100,500],[20,420],[20,260],[150,120]], bumpers: [[130,330,18],[270,330,18]] },
];
const BUMPERS_EN_PLUS = [[200,380,16],[120,240,14],[280,240,14],[200,200,14]];
const RANGS = [ // pièces : bord, face, texte
  ["#8a4a1c", "#e39a5a", "#5a2c0c"], ["#7c8794", "#e6edf3", "#3d4650"], ["#b07d0c", "#ffd84d", "#6b4a00"],
  ["#14745a", "#5ee6b8", "#0b4a39"], ["#9c1f37", "#ff7a8f", "#5e0c1c"], ["#1f4aa8", "#7fb2ff", "#0d2a66"],
  ["#5d2a9e", "#c79bff", "#2f1061"], ["#9aa0a8", "#ffffff", "#4a4f57"], ["#1b1b1f", "#5b5b66", "#e8e8ee"],
  ["#b3261e", "#ffcf3f", "#5a1300"],
];
const COUL_TREMPLIN = ["#f2b705", "#5cff7a", "#3fd0ff", "#ff7a1a", "#ff4d6d", "#c79bff", "#ffffff"];
const SUFFIXES = ["", "k", "M", "Md", "T", "Qa", "Qi", "Sx", "Sp", "Oc"];

const valeurPiece = t => 3 ** t;
const multTremplin = n => n * (n + 1) / 2;
const objectif = n => arrondiJoli(300 * 2.4 ** (n - 1));
const prixPiece = () => Math.ceil(8 * 1.22 ** S.achats.piece);
const prixTremplin = () => Math.ceil(20 * 1.55 ** S.achats.tremplin);
const prixFusion = () => Math.ceil(12 * 1.38 ** S.achats.fusion);
const multGlobal = () => (1 + 0.1 * S.amelio.revenus) * (surchauffe > 0 ? 2 : 1);
const forceKick = () => KICK * (1 + 0.05 * S.amelio.ressort);
const dureeSurchauffe = () => 8 + 1.5 * S.amelio.chaudiere;
const ATELIER = [
  { id: "revenus", nom: "Revenus", desc: n => `+10 % par niveau (actuel : +${n * 10} %)`, prix: n => 5 * (n + 1), max: 50 },
  { id: "ressort", nom: "Ressorts", desc: n => `Tremplins plus puissants, rebonds plus hauts (+${n * 5} %)`, prix: n => 4 * (n + 1), max: 10 },
  { id: "chaudiere", nom: "Chaudière", desc: n => `La surchauffe dure ${dureeSurchauffeN(n)} s`, prix: n => 3 * (n + 1), max: 10 },
  { id: "fonderie", nom: "Fonderie", desc: n => `Les nouvelles pièces arrivent au rang ${n + 1}`, prix: n => 25 * (n + 1) ** 2, max: 5 },
];
const dureeSurchauffeN = n => String(8 + 1.5 * n).replace(".", ",");

function arrondiJoli(x) {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}
function fmt(n) {
  if (n < 1000) return String(Math.floor(n));
  let i = 0;
  while (n >= 1000 && i < SUFFIXES.length - 1) { n /= 1000; i++; }
  return (n >= 100 ? Math.floor(n) : n >= 10 ? Math.floor(n * 10) / 10 : Math.floor(n * 100) / 100).toString().replace(".", ",") + SUFFIXES[i];
}
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- État ---------- */
let S;          // état sauvegardé
let A;          // arène construite (géométrie)
let pieces = [], tapis = [], textes = [], etincelles = [], ondes = [], vapeurs = [], debris = [];
let horloge = 0, gainFrame = 0, idPaire = 0, tDistrib = 0, distribVolet = 0, aimantActif = 0;
let pression = 0, surchauffe = 0, secousse = 0, flashEcran = 0;
const presse = { etat: "repos", t: 0, tete: 0, cibles: null };

function etatNeuf() {
  return {
    v: 1, argent: 0, gemmes: 0, niveau: 1, progres: 0, jalons: [false, false, false],
    tremplins: [1], file: [0], pieces: [], achats: { piece: 0, tremplin: 0, fusion: 0 },
    amelio: { revenus: 0, ressort: 0, fonderie: 0, chaudiere: 0 }, son: true, vibre: true, taux: 0, vu: Date.now(), cadeau: Date.now() + 45e3,
  };
}
function completer(s) {
  const e = etatNeuf();
  return Object.assign(e, s, { amelio: Object.assign(e.amelio, s.amelio), achats: Object.assign(e.achats, s.achats) });
}
function charger() {
  try {
    const s = JSON.parse(localStorage.getItem(CLE));
    if (s && s.v === 1) return completer(s);
  } catch (e) { /* stockage indisponible */ }
  return etatNeuf();
}
// une paire en cours de fusion (aimant, tapis ou presse) compte comme sa pièce résultante
function toutesLesPieces() {
  const rangs = [], vues = new Set();
  const ajoute = (rang, paire) => {
    if (paire == null) rangs.push(rang);
    else if (!vues.has(paire)) { vues.add(paire); rangs.push(rang + 1); }
  };
  for (const p of pieces) ajoute(p.rang, p.extrait ? p.extrait.paire : null);
  for (const t of tapis) if (t.type === "piece") ajoute(t.rang, t.paire);
  return rangs;
}
function serialiser() {
  S.pieces = toutesLesPieces();
  S.vu = Date.now();
  return S;
}
function sauver() {
  serialiser();
  try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* tant pis */ }
}

/* ---------- Géométrie de l'arène ---------- */
function dansPoly(pts, x, y) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}
function construireArene(niveau) {
  const plan = PLANS[(niveau - 1) % PLANS.length], cycle = Math.floor((niveau - 1) / PLANS.length);
  const pts = plan.pts.map(([x, y]) => [x, y + DY]), n = pts.length, segs = [], emplacements = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / len, ty = (by - ay) / len;
    let nx = -ty, ny = tx;
    if (!dansPoly(pts, (ax + bx) / 2 + nx * 3, (ay + by) / 2 + ny * 3)) { nx = -nx; ny = -ny; }
    const seg = { ax, ay, bx, by, len, tx, ty, nx, ny, barriere: i === 0, slots: [] };
    segs.push(seg);
    if (seg.barriere) continue;
    const nb = len >= 230 ? 2 : len >= 60 ? 1 : 0, sol = ny < -0.9;
    for (let k = 0; k < nb; k++) {
      const demi = Math.min(sol ? 60 : 33, len / nb * (sol ? 0.4 : 0.3)), c = len * (k + 0.5) / nb;
      emplacements.push({ seg: i, d0: c - demi, d1: c + demi, cx: ax + tx * c, cy: ay + ty * c, sol, flash: 0 });
    }
  }
  // ordre d'installation : sols d'abord, puis du bas vers le haut
  emplacements.sort((a, b) => (b.sol - a.sol) || (b.cy - a.cy) || (a.cx - b.cx));
  emplacements.forEach((e, i) => { e.i = i; segs[e.seg].slots.push(e); });
  const bumpers = plan.bumpers.map(([x, y, r]) => ({ x, y: y + DY, r, flash: 0 }));
  for (let k = 0; k < Math.min(cycle, BUMPERS_EN_PLUS.length); k++) {
    const [x, y0, r] = BUMPERS_EN_PLUS[k], y = y0 + DY;
    if (dansPoly(pts, x, y) && bumpers.every(b => Math.hypot(b.x - x, b.y - y) > b.r + r + 40)) bumpers.push({ x, y, r, flash: 0 });
  }
  return { plan, pts, segs, emplacements, bumpers, theme: THEMES[(niveau - 1) % THEMES.length] };
}

/* ---------- Pièces ---------- */
function rayon(rang) { return 10.5 + Math.min(rang, 9) * 0.75; }
function nouvellePiece(rang, x, y, vx, vy) {
  return { rang, r: rayon(rang), x, y, vx, vy, calme: 0, dernier: -1, tDernier: 0, trace: [], extrait: null, pop: 0.25 };
}
const nbTotal = () => toutesLesPieces().length + S.file.length;

/* ---------- Effets ---------- */
function gerbe(x, y, n, couleur, force = 1, haut = false) {
  for (let k = 0; k < n && etincelles.length < 260; k++) {
    const a = haut ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2;
    const v = (60 + Math.random() * 160) * force;
    etincelles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, vie: 0.35 + Math.random() * 0.3, c: couleur });
  }
}
function fumee(x, y, n, force = 1) {
  for (let k = 0; k < n && vapeurs.length < 80; k++) {
    vapeurs.push({ x, y, vx: (Math.random() - 0.5) * 50 * force, vy: -20 - Math.random() * 40 * force, r: 4 + Math.random() * 4, t: 0, vie: 0.7 + Math.random() * 0.5 });
  }
}
function texte(x, y, txt, taille = 12, couleur = "#ffcf3f") {
  if (textes.length < 45) textes.push({ x, y, t: 0, txt, taille, couleur });
}
function vibrer(ms) { if (S.vibre && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* refusé */ } }

/* ---------- Physique de la cage ---------- */
function gagner(p, e, x, y) {
  const montant = valeurPiece(p.rang) * multTremplin(S.tremplins[e.i]) * multGlobal();
  S.argent += montant; gainFrame += montant;
  S.progres = Math.min(objectif(S.niveau), S.progres + montant);
  e.flash = 1;
  texte(x, y, "+" + fmt(montant), 11 + Math.min(7, Math.log10(montant + 1) * 1.6), surchauffe > 0 ? "#ff9a3c" : "#ffcf3f");
  gerbe(x, y, surchauffe > 0 ? 5 : 3, surchauffe > 0 ? "#ff7a1a" : COUL_TREMPLIN[(S.tremplins[e.i] - 1) % COUL_TREMPLIN.length]);
  if (surchauffe <= 0) monterPression(0.03 / (2 + pieces.length));
  bip(330 * 1.06 ** Math.min(p.rang * 2 + S.tremplins[e.i], 30));
}

function pas(dt) {
  const kick = forceKick();
  for (const p of pieces) {
    if (p.extrait) continue;
    p.vy += G * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > VMAX) { p.vx *= VMAX / v; p.vy *= VMAX / v; }
    p.x += p.vx * dt; p.y += p.vy * dt;

    for (const s of A.segs) {
      const d = (p.x - s.ax) * s.tx + (p.y - s.ay) * s.ty;
      const dc = Math.max(0, Math.min(s.len, d));
      const px = s.ax + s.tx * dc, py = s.ay + s.ty * dc;
      const dx = p.x - px, dy = p.y - py, dist = Math.hypot(dx, dy);
      if (dist >= p.r) continue;
      if (s.barriere && (p.y < HAUT || p.vy > 0)) continue; // barrière à sens unique
      let nx, ny;
      if (dist > 1e-4) { nx = dx / dist; ny = dy / dist; } else { nx = s.nx; ny = s.ny; }
      if (s.barriere) { nx = 0; ny = 1; }
      p.x += nx * (p.r - dist); p.y += ny * (p.r - dist);
      const vn = p.vx * nx + p.vy * ny;
      if (vn >= 0) continue;
      const e = s.barriere ? null : s.slots.find(e => S.tremplins[e.i] > 0 && d >= e.d0 - p.r * 0.4 && d <= e.d1 + p.r * 0.4);
      if (e) {
        const cible = Math.max(kick * (surchauffe > 0 ? 1.12 : 1), -vn * 0.9);
        p.vx += nx * (cible - vn); p.vy += ny * (cible - vn);
        const j = (Math.random() - 0.5) * 120;
        p.vx += s.tx * j; p.vy += s.ty * j;
        if (p.dernier !== e.i || horloge - p.tDernier > 0.15) gagner(p, e, px, py);
        p.dernier = e.i; p.tDernier = horloge;
      } else {
        p.vx -= (1 + E_MUR) * vn * nx; p.vy -= (1 + E_MUR) * vn * ny;
        const vt = p.vx * s.tx + p.vy * s.ty;
        p.vx -= s.tx * vt * 0.02; p.vy -= s.ty * vt * 0.02;
      }
    }
    for (const b of A.bumpers) {
      const dx = p.x - b.x, dy = p.y - b.y, dist = Math.hypot(dx, dy);
      if (dist >= p.r + b.r || dist < 1e-4) continue;
      const nx = dx / dist, ny = dy / dist;
      p.x = b.x + nx * (p.r + b.r); p.y = b.y + ny * (p.r + b.r);
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) { const c = Math.max(420, -vn); p.vx += nx * (c - vn); p.vy += ny * (c - vn); b.flash = 1; }
    }
  }
  // chocs entre pièces
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i]; if (a.extrait) continue;
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j]; if (b.extrait) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
      if (dx * dx + dy * dy >= rr * rr) continue;
      const dist = Math.hypot(dx, dy) || 1e-4, nx = dx / dist, ny = dy / dist, o = (rr - dist) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const vr = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vr < 0) {
        const imp = -(1 + E_PIECE) * vr / 2;
        a.vx -= nx * imp; a.vy -= ny * imp; b.vx += nx * imp; b.vy += ny * imp;
      }
    }
  }
}

function apresPas(dt) {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (p.extrait) { avancerExtraction(p, i, dt); continue; }
    // sortie de la cage (rare) : la pièce repasse par le distributeur
    const sortie = (p.y > HAUT + p.r && !dansPoly(A.pts, p.x, p.y)) || p.y < -40 || p.y > H + 40 || p.x < -40 || p.x > W + 40;
    if (sortie) { pieces.splice(i, 1); S.file.push(p.rang); continue; }
    // pièce immobile : petit saut vers le tremplin le plus proche
    if (Math.hypot(p.vx, p.vy) < 45 && p.y > HAUT) p.calme += dt; else p.calme = 0;
    if (p.calme > 1.2) {
      p.calme = 0;
      let cible = null, best = 1e9;
      for (const e of A.emplacements) if (S.tremplins[e.i] > 0) { const d = Math.hypot(e.cx - p.x, e.cy - p.y); if (d < best) { best = d; cible = e; } }
      p.vx = cible ? borne((cible.cx - p.x) * 1.4, -220, 220) : (Math.random() - 0.5) * 200;
      p.vy = -340;
    }
    p.trace.push(p.x, p.y);
    if (p.trace.length > 12) p.trace.splice(0, 2);
    if (p.pop > 0) p.pop -= dt;
  }
  usine(dt);
  for (const e of A.emplacements) e.flash = Math.max(0, e.flash - dt * 5);
  for (const b of A.bumpers) b.flash = Math.max(0, b.flash - dt * 4);
  for (const t of textes) t.t += dt;
  textes = textes.filter(t => t.t < 0.9);
  for (const s of etincelles) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.vx *= 0.99; }
  etincelles = etincelles.filter(s => s.t < s.vie);
  for (const v of vapeurs) { v.t += dt; v.x += v.vx * dt; v.y += v.vy * dt; v.r += 14 * dt; }
  vapeurs = vapeurs.filter(v => v.t < v.vie);
  for (const d of debris) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 700 * dt; d.a += d.va * dt; }
  debris = debris.filter(d => d.t < 1.2 && d.y < H + 30);
  for (const o of ondes) o.t += dt;
  ondes = ondes.filter(o => o.t < (o.vie || 0.5));
  secousse *= Math.exp(-dt * 9);
  flashEcran = Math.max(0, flashEcran - dt * 3);
}

/* ---------- Usine : distributeur, tapis, aimant, presse, manomètre ---------- */
function monterPression(q) {
  if (surchauffe > 0) return;
  pression = Math.min(1, pression + q);
  if (pression >= 1) declencherSurchauffe();
}
function declencherSurchauffe() {
  surchauffe = dureeSurchauffe();
  secousse = Math.max(secousse, 5); flashEcran = 0.6;
  fumee(MANO_X + 18, MANO_Y - 26, 14, 1.5);
  texte(200, 330, "SURCHAUFFE ×2", 30, "#ff7a1a");
  sirene(); vibrer([40, 60, 40]);
}

function avancerExtraction(p, i, dt) {
  const x = p.extrait;
  x.t += dt;
  const k = borne((x.t - x.delai) / 0.75, 0, 1), e = k * k * (3 - 2 * k);
  const cx = x.x0 * 0.35 + AIMANT_X * 0.65, cy = -30;
  const bx = AIMANT_X, by = AIMANT_Y + 10 + p.r;
  p.x = (1 - e) ** 2 * x.x0 + 2 * (1 - e) * e * cx + e * e * bx;
  p.y = (1 - e) ** 2 * x.y0 + 2 * (1 - e) * e * cy + e * e * by;
  if (k > 0 && k < 1 && Math.random() < 0.5) gerbe(p.x, p.y, 1, "#7fe6ff", 0.4);
  if (k >= 1 && placeLibre(-1, AIMANT_X, p.r)) {
    pieces.splice(i, 1);
    tapis.push({ type: "piece", sens: -1, x: AIMANT_X, z: TAPIS_Y - p.r - by, vz: 0, rang: p.rang, r: p.r, paire: x.paire, pop: 0 });
    son(240, 0.05, "square", 0.03);
  }
}
function placeLibre(sens, x, r) {
  return tapis.every(t => t.sens !== sens || Math.abs(t.x - x) > t.r + r + 2);
}
const ordreTapis = sens => tapis.filter(t => t.sens === sens).sort((a, b) => sens > 0 ? b.x - a.x : a.x - b.x);

function usine(dt) {
  const vitesse = V_TAPIS * (surchauffe > 0 ? 1.6 : 1);
  // distributeur : pièces achetées, caisse bonus
  tDistrib -= dt; distribVolet = Math.max(0, distribVolet - dt * 4);
  if (tDistrib <= 0) {
    const caisseDue = Date.now() >= S.cadeau && !tapis.some(t => t.type === "caisse");
    if (caisseDue && placeLibre(1, DISTRIB_X, 15)) {
      tapis.push({ type: "caisse", sens: 1, x: DISTRIB_X, z: 22, vz: 0, r: 13, rang: 0, paire: null, pop: 0 });
      S.cadeau = Date.now() + (120 + Math.random() * 90) * 1e3;
      distribVolet = 1; tDistrib = 0.4; son(180, 0.08, "square", 0.04);
    } else if (S.file.length && placeLibre(1, DISTRIB_X, rayon(S.file[0]))) {
      const rang = S.file.shift();
      tapis.push({ type: "piece", sens: 1, x: DISTRIB_X, z: 20, vz: 0, rang, r: rayon(rang), paire: null, pop: 0.2 });
      distribVolet = 1; tDistrib = 0.3; son(1300, 0.025, "square", 0.025);
    }
  }
  // tapis : accumulation, arrêt à la presse, chute dans la goulotte
  for (const sens of [1, -1]) {
    let devant = null;
    for (const t of ordreTapis(sens)) {
      if (t.z > 0 || t.vz) {
        t.vz -= 900 * dt; t.z += t.vz * dt;
        if (t.z <= 0) {
          t.z = 0;
          if (t.vz < -90) { t.vz = -t.vz * 0.35; son(900 + Math.random() * 300, 0.02, "square", 0.015); } else t.vz = 0;
        }
      }
      const enPresse = presse.cibles && presse.cibles.includes(t);
      let nx = enPresse ? t.x : t.x + sens * vitesse * dt;
      if (devant) nx = sens > 0 ? Math.min(nx, devant.x - devant.r - t.r - 1) : Math.max(nx, devant.x + devant.r + t.r + 1);
      if (sens < 0 && t.paire != null && t.x >= PRESSE_X) nx = Math.max(nx, PRESSE_X);
      t.x = sens > 0 ? Math.max(t.x, nx) : Math.min(t.x, nx);
      if (t.pop > 0) t.pop -= dt;
      devant = t;
    }
  }
  for (let i = tapis.length - 1; i >= 0; i--) {
    const t = tapis[i];
    if ((t.sens > 0 && t.x >= FIN_G) || (t.sens < 0 && t.x <= FIN_D)) {
      tapis.splice(i, 1);
      if (t.type === "caisse") ouvrirCaisse(t.x, TAPIS_Y + 10);
      else pieces.push(nouvellePiece(t.rang, t.x, TAPIS_Y - t.r, t.sens * 55, -30));
    }
  }
  // presse hydraulique
  presse.t += dt;
  if (presse.etat === "repos") {
    const chef = tapis.find(t => t.sens < 0 && t.paire != null && Math.abs(t.x - PRESSE_X) < 0.5 && t.z === 0);
    const autre = chef && tapis.find(t => t !== chef && t.paire === chef.paire && t.z === 0 && t.x - chef.x <= chef.r + t.r + 2);
    if (autre) { presse.etat = "descente"; presse.t = 0; presse.cibles = [chef, autre]; son(120, 0.12, "sawtooth", 0.03, 0, 60); }
  } else if (presse.etat === "descente") {
    presse.tete = Math.min(1, (presse.t / 0.14) ** 2);
    if (presse.t >= 0.14) impactPresse();
  } else if (presse.etat === "impact") {
    if (presse.t >= 0.12) { presse.etat = "remontee"; presse.t = 0; }
  } else if (presse.etat === "remontee") {
    presse.tete = Math.max(0, 1 - presse.t / 0.45);
    if (presse.t >= 0.45) presse.etat = "repos";
  }
  // aimant
  aimantActif = pieces.some(p => p.extrait) ? 1 : Math.max(0, aimantActif - dt * 3);
  // pression et surchauffe
  if (surchauffe > 0) {
    surchauffe -= dt;
    pression = Math.max(0, surchauffe / dureeSurchauffe());
    if (Math.random() < dt * 8) fumee(MANO_X + 18, MANO_Y - 24, 1);
    if (surchauffe <= 0) { surchauffe = 0; pression = 0; texte(200, 330, "Pression retombée", 14, "#9aa6b2"); }
  } else pression = Math.max(0, pression - dt * 0.008);
}

function impactPresse() {
  const [a, b] = presse.cibles;
  presse.etat = "impact"; presse.t = 0; presse.tete = 1; presse.cibles = null;
  tapis = tapis.filter(t => t !== a && t !== b);
  const rang = a.rang + 1, r = rayon(rang), x = (a.x + b.x) / 2;
  tapis.push({ type: "piece", sens: -1, x: Math.min(x, PRESSE_X), z: 0, vz: 200, rang, r, paire: null, pop: 0.5 });
  const c = RANGS[Math.min(rang, RANGS.length - 1)][1];
  gerbe(PRESSE_X, TAPIS_Y - 4, 34, "#ffd34d", 1.2, true);
  gerbe(PRESSE_X, TAPIS_Y - 4, 14, c, 0.9);
  fumee(PRESSE_X - 22, TAPIS_Y - 6, 5); fumee(PRESSE_X + 22, TAPIS_Y - 6, 5);
  ondes.push({ x: PRESSE_X, y: TAPIS_Y - r, t: 0, c, vie: 0.5 });
  texte(PRESSE_X, TAPIS_Y - 46, fmt(valeurPiece(rang)), 18, c);
  secousse = Math.max(secousse, 7); flashEcran = Math.max(flashEcran, 0.25);
  chunk(); vibrer(35);
  maj();
}

function ouvrirCaisse(x, y) {
  const g = Math.max(40, Math.round(S.taux * 45));
  S.argent += g; S.gemmes += 1;
  gerbe(x, y, 40, "#ffd34d", 1.3, true);
  for (let k = 0; k < 10; k++) debris.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -150 - Math.random() * 250, a: 0, va: (Math.random() - 0.5) * 14, t: 0, rang: Math.floor(Math.random() * 3) });
  ondes.push({ x, y, t: 0, c: "#ffd34d", vie: 0.6 });
  texte(x, y - 20, `+${fmt(g)}`, 20, "#ffd34d"); texte(x, y - 42, "+1 gemme", 13, "#7fe6ff");
  secousse = Math.max(secousse, 6);
  [784, 988, 1175, 1568].forEach((f, k) => son(f, 0.09, "triangle", 0.05, k * 0.06));
  vibrer(30); maj();
}

/* ---------- Progression ---------- */
function verifierJalons() {
  const f = S.progres / objectif(S.niveau);
  [1 / 3, 2 / 3, 1].forEach((seuil, k) => {
    if (!S.jalons[k] && f >= seuil - 1e-9) {
      S.jalons[k] = true;
      const g = gemmesJalon(k);
      S.gemmes += g;
      const gg = `+${g} gemme${g > 1 ? "s" : ""}`;
      toast(k === 2 ? `Arène terminée ! ${gg}` : `Palier atteint : ${gg}`);
      son(990, 0.1); son(1480, 0.12, "triangle", 0.05, 0.08);
    }
  });
}
const gemmesJalon = k => (k === 2 ? 3 : 1) + Math.floor(S.niveau / 2);

function areneSuivante() {
  if (S.progres < objectif(S.niveau)) return;
  S.file = toutesLesPieces().concat(S.file);
  pieces = []; tapis = []; textes = []; etincelles = []; ondes = []; vapeurs = []; debris = [];
  Object.assign(presse, { etat: "repos", t: 0, tete: 0, cibles: null });
  S.niveau++; S.progres = 0; S.jalons = [false, false, false];
  const niveaux = S.tremplins.filter(n => n > 0).sort((a, b) => b - a);
  A = construireArene(S.niveau); decorSale = true;
  S.tremplins = A.emplacements.map((e, i) => niveaux[i] || 0);
  // les tremplins en trop (arène plus petite) renforcent les premiers
  for (let i = A.emplacements.length; i < niveaux.length; i++) S.tremplins[i % A.emplacements.length] += 1;
  appliquerTheme();
  toast(`Arène ${S.niveau} : ${A.plan.nom} · ${A.theme.nom}`);
  sauver(); maj();
}

/* ---------- Actions ---------- */
function acheterPiece() {
  const c = prixPiece();
  if (S.argent < c || nbTotal() >= MAX_PIECES) return;
  S.argent -= c; S.achats.piece++;
  S.file.push(S.amelio.fonderie);
  son(660, 0.06); maj();
}
function prochainTremplin() {
  const vide = S.tremplins.findIndex(n => n === 0);
  if (vide >= 0) return { i: vide, neuf: true };
  let i = 0;
  S.tremplins.forEach((n, k) => { if (n < S.tremplins[i]) i = k; });
  return { i, neuf: false };
}
function acheterTremplin() {
  const c = prixTremplin();
  if (S.argent < c) return;
  S.argent -= c; S.achats.tremplin++;
  const { i } = prochainTremplin();
  S.tremplins[i]++;
  const e = A.emplacements[i], s = A.segs[e.seg];
  e.flash = 1;
  gerbe(e.cx + s.nx * 8, e.cy + s.ny * 8, 18, "#ffffff", 0.8);
  son(520, 0.08); son(780, 0.1, "triangle", 0.05, 0.06); maj();
}
function paireFusion() {
  const libres = pieces.filter(p => !p.extrait && p.y > HAUT);
  const parRang = new Map();
  for (const p of libres) { if (!parRang.has(p.rang)) parRang.set(p.rang, []); parRang.get(p.rang).push(p); }
  const rangs = [...parRang.keys()].filter(r => parRang.get(r).length >= 2).sort((a, b) => a - b);
  return rangs.length ? parRang.get(rangs[0]).slice(0, 2) : null;
}
function fusionner() {
  const c = prixFusion(), paire = paireFusion();
  if (!paire || S.argent < c) return;
  S.argent -= c; S.achats.fusion++;
  const id = ++idPaire;
  paire.forEach((p, k) => { p.extrait = { t: 0, delai: k * 0.18, x0: p.x, y0: p.y, paire: id }; p.trace = []; });
  son(160, 0.35, "sawtooth", 0.025, 0, 420);
  maj();
}

/* ---------- Son ---------- */
let ctxSon = null, dernierBip = 0, bruitBuf = null;
function son(freq, duree = 0.12, type = "triangle", vol = 0.06, delai = 0, glisse = 0) {
  if (!S.son || !ctxSon) return;
  const t = ctxSon.currentTime + delai;
  const o = ctxSon.createOscillator(), g = ctxSon.createGain();
  o.type = type; o.frequency.setValueAtTime(Math.min(freq, 2400), t);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ctxSon.destination);
  o.start(t); o.stop(t + duree + 0.02);
}
function bip(freq) {
  if (!ctxSon) return;
  const t = ctxSon.currentTime;
  if (t - dernierBip < 0.045) return;
  dernierBip = t; son(freq);
}
function chunk() {
  if (!S.son || !ctxSon) return;
  const t = ctxSon.currentTime;
  if (!bruitBuf) {
    bruitBuf = ctxSon.createBuffer(1, ctxSon.sampleRate * 0.3, ctxSon.sampleRate);
    const d = bruitBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  }
  const b = ctxSon.createBufferSource(), f = ctxSon.createBiquadFilter(), g = ctxSon.createGain();
  b.buffer = bruitBuf; f.type = "lowpass"; f.frequency.value = 900;
  g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  b.connect(f).connect(g).connect(ctxSon.destination); b.start(t);
  son(90, 0.25, "sine", 0.25, 0, 40);
  son(2200, 0.06, "square", 0.02, 0.01);
}
function sirene() { for (let k = 0; k < 4; k++) son(k % 2 ? 660 : 880, 0.16, "sawtooth", 0.03, k * 0.17); }
function reveillerSon() {
  if (ctxSon) { if (ctxSon.state === "suspended") ctxSon.resume().catch(() => {}); return; }
  try { ctxSon = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctxSon = null; }
}

/* ---------- Dessin ---------- */
const toile = document.getElementById("toile"), ctx = toile.getContext("2d");
const decor = document.createElement("canvas"), dctx = decor.getContext("2d");
const POLICE = "'Russo One', sans-serif";
let ech = 1, ox = 0, oy = 0, dpr = 1, decorSale = true;
function redimensionner() {
  const r = toile.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  toile.width = decor.width = Math.round(r.width * dpr); toile.height = decor.height = Math.round(r.height * dpr);
  ech = Math.min(r.width / W, r.height / H);
  ox = (r.width - W * ech) / 2; oy = (r.height - H * ech) / 2;
  decorSale = true;
}
const ro = new ResizeObserver(redimensionner);
ro.observe(toile);
document.fonts?.ready.then(() => { decorSale = true; });

function cheminPoly(c, pts) {
  c.beginPath();
  pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
}
function rivet(c, x, y, r = 2.4) {
  c.fillStyle = "rgba(0,0,0,0.55)"; c.beginPath(); c.arc(x + 0.6, y + 0.8, r, 0, 7); c.fill();
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r);
  g.addColorStop(0, "#f4f7f9"); g.addColorStop(0.5, "#9aa4ae"); g.addColorStop(1, "#3b434b");
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function acier(c, x0, y0, x1, y1, clair = "#e2e7eb", fonce = "#5d6873") {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, clair); g.addColorStop(0.45, mix(clair, fonce, 0.45)); g.addColorStop(0.55, mix(clair, fonce, 0.25)); g.addColorStop(1, fonce);
  return g;
}
function bandeDanger(c, x, y, w, h, coul) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = coul; c.fillRect(x, y, w, h);
  c.fillStyle = "#15191d";
  for (let k = x - h - 12; k < x + w + 12; k += 12) { c.beginPath(); c.moveTo(k, y + h); c.lineTo(k + 6, y + h); c.lineTo(k + 6 + h, y); c.lineTo(k + h, y); c.fill(); }
  c.restore();
}

// partie fixe (cage, poutres, bâtis de l'usine), dessinée une fois par arène ou par taille d'écran
function dessinerDecor() {
  const c = dctx, T = A.theme, n = A.pts.length;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, decor.width, decor.height);
  c.setTransform(dpr * ech, 0, 0, dpr * ech, dpr * ox, dpr * oy);

  // --- usine : goulotte, poutres sous les tapis, bâti de presse, tuyauterie, distributeur, potence de l'aimant
  // tuyau hydraulique manomètre → presse
  c.lineCap = "butt";
  c.strokeStyle = "#0a0d10"; c.lineWidth = 9; c.beginPath(); c.moveTo(MANO_X + 20, MANO_Y); c.lineTo(PRESSE_X, MANO_Y); c.lineTo(PRESSE_X, 30); c.stroke();
  c.strokeStyle = acier(c, 0, MANO_Y - 3, 0, MANO_Y + 3, "#c9d1d8", "#4b5560"); c.lineWidth = 6; c.stroke();
  for (const x of [240, 268]) { c.fillStyle = "#4b5560"; c.fillRect(x - 2, MANO_Y - 5, 4, 10); }
  // goulotte
  c.fillStyle = "#06090c";
  cheminPoly(c, [[FIN_G - 12, TAPIS_Y + 6], [FIN_D + 12, TAPIS_Y + 6], [FIN_D + 2, HAUT - 6], [FIN_G - 2, HAUT - 6]]); c.fill();
  for (const s of [-1, 1]) {
    const x0 = 200 + s * 22, x1 = 200 + s * 12;
    c.strokeStyle = acier(c, x0 - 4, 0, x0 + 4, 0, "#d7dde2", "#4b5560"); c.lineWidth = 6;
    c.beginPath(); c.moveTo(x0, TAPIS_Y + 6); c.lineTo(x1, HAUT - 6); c.stroke();
  }
  bandeDanger(c, FIN_G - 14, TAPIS_Y + 14, 6, 10, T.acc); bandeDanger(c, FIN_D + 8, TAPIS_Y + 14, 6, 10, T.acc);
  // poutres treillis sous les tapis
  for (const [x0, x1] of [[DEBUT_G - 6, FIN_G + 6], [FIN_D - 6, DEBUT_D + 6]]) {
    c.fillStyle = acier(c, 0, TAPIS_Y + 12, 0, TAPIS_Y + 26, "#aab3bc", "#3b434b");
    c.fillRect(x0, TAPIS_Y + 13, x1 - x0, 12);
    c.fillStyle = "rgba(0,0,0,0.75)";
    for (let x = x0 + 12; x < x1 - 8; x += 18) { c.beginPath(); c.arc(x, TAPIS_Y + 19, 3.2, 0, 7); c.fill(); }
    c.fillStyle = "#2c333a"; c.fillRect(x0, TAPIS_Y + 24, x1 - x0, 2);
  }
  // bâti de la presse
  for (const x of [PRESSE_X - 30, PRESSE_X + 30]) {
    c.fillStyle = acier(c, x - 5, 0, x + 5, 0, "#cfd6dc", "#3b434b"); c.fillRect(x - 5, 14, 10, TAPIS_Y + 10 - 14);
    rivet(c, x, 40, 1.6); rivet(c, x, 80, 1.6);
  }
  c.fillStyle = acier(c, 0, 6, 0, 24, "#e2e7eb", "#5d6873"); c.fillRect(PRESSE_X - 40, 6, 80, 18);
  bandeDanger(c, PRESSE_X - 40, 18, 80, 6, T.acc);
  c.strokeStyle = "#1d242b"; c.lineWidth = 1; c.strokeRect(PRESSE_X - 40, 6, 80, 18);
  rivet(c, PRESSE_X - 34, 12, 1.8); rivet(c, PRESSE_X + 34, 12, 1.8);
  // vérin
  c.fillStyle = acier(c, PRESSE_X - 11, 0, PRESSE_X + 11, 0, "#e2e7eb", "#4b5560"); c.fillRect(PRESSE_X - 11, 24, 22, 20);
  c.fillStyle = "#1d242b"; c.fillRect(PRESSE_X - 11, 42, 22, 3);
  // distributeur
  c.fillStyle = "rgba(0,0,0,0.45)"; c.fillRect(DISTRIB_X - 22, 10, 48, 68);
  c.fillStyle = acier(c, DISTRIB_X - 24, 0, DISTRIB_X + 24, 0, "#dfe5ea", "#56616c"); c.fillRect(DISTRIB_X - 24, 6, 48, 66);
  bandeDanger(c, DISTRIB_X - 24, 6, 48, 7, T.acc);
  c.strokeStyle = "#1d242b"; c.strokeRect(DISTRIB_X - 24, 6, 48, 66);
  c.fillStyle = "#06090c"; c.fillRect(DISTRIB_X - 16, 20, 32, 14);   // afficheur
  c.fillStyle = "#1d242b"; c.fillRect(DISTRIB_X - 14, 64, 28, 10);   // bouche
  rivet(c, DISTRIB_X - 19, 44, 1.6); rivet(c, DISTRIB_X + 19, 44, 1.6); rivet(c, DISTRIB_X - 19, 60, 1.6); rivet(c, DISTRIB_X + 19, 60, 1.6);
  c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(DISTRIB_X - 12, 40, 24, 18);
  // potence de l'aimant
  c.fillStyle = acier(c, 388, 0, 398, 0, "#cfd6dc", "#3b434b"); c.fillRect(388, 0, 9, TAPIS_Y + 10);
  c.fillStyle = acier(c, 0, 6, 0, 14, "#cfd6dc", "#3b434b"); c.fillRect(AIMANT_X - 8, 6, 30, 8);
  bandeDanger(c, 388, 60, 9, 26, T.acc);
  // manomètre (cadran)
  c.fillStyle = "rgba(0,0,0,0.5)"; c.beginPath(); c.arc(MANO_X + 1.5, MANO_Y + 3, 31, 0, 7); c.fill();
  c.fillStyle = acier(c, MANO_X - 30, MANO_Y - 30, MANO_X + 30, MANO_Y + 30, "#eef2f5", "#4b5560");
  c.beginPath(); c.arc(MANO_X, MANO_Y, 30, 0, 7); c.fill();
  c.fillStyle = "#f3efe2"; c.beginPath(); c.arc(MANO_X, MANO_Y, 24, 0, 7); c.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  c.lineWidth = 5; c.strokeStyle = "#d9342b"; c.beginPath(); c.arc(MANO_X, MANO_Y, 19, a0 + (a1 - a0) * 0.8, a1); c.stroke();
  c.strokeStyle = "#f2b705"; c.beginPath(); c.arc(MANO_X, MANO_Y, 19, a0 + (a1 - a0) * 0.6, a0 + (a1 - a0) * 0.8); c.stroke();
  c.strokeStyle = "#1d242b"; c.lineWidth = 1.2;
  for (let k = 0; k <= 10; k++) {
    const a = a0 + (a1 - a0) * k / 10, l = k % 5 ? 3 : 6;
    c.beginPath(); c.moveTo(MANO_X + Math.cos(a) * 22, MANO_Y + Math.sin(a) * 22); c.lineTo(MANO_X + Math.cos(a) * (22 - l), MANO_Y + Math.sin(a) * (22 - l)); c.stroke();
  }
  c.fillStyle = "#1d242b"; c.font = "6px " + POLICE; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = "7px " + POLICE; c.fillText("BAR", MANO_X, MANO_Y + 14);
  // soupape
  c.fillStyle = acier(c, MANO_X + 14, 0, MANO_X + 22, 0, "#e2e7eb", "#4b5560"); c.fillRect(MANO_X + 14, MANO_Y - 32, 8, 10);

  // --- cage
  c.save(); c.shadowColor = "rgba(0,0,0,0.7)"; c.shadowBlur = 30; c.shadowOffsetY = 10;
  cheminPoly(c, A.pts); c.fillStyle = T.fond; c.fill(); c.restore();
  cheminPoly(c, A.pts);
  const g = c.createLinearGradient(0, HAUT, 0, H);
  g.addColorStop(0, mix(T.fond, "#ffffff", 0.1)); g.addColorStop(1, mix(T.fond, "#000000", 0.35));
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  // tôle larmée
  for (let y = HAUT, l = 0; y < H; y += 16, l++) for (let x = (l % 2) * 8; x < W; x += 16) {
    c.save(); c.translate(x, y); c.rotate(((x / 8 + l) % 2) ? 0.7 : -0.7);
    c.fillStyle = "rgba(0,0,0,0.28)"; c.fillRect(-4.5, -0.6, 9, 2.6);
    c.fillStyle = "rgba(255,255,255,0.09)"; c.fillRect(-4.5, -1.4, 9, 1.6);
    c.restore();
  }
  const h = c.createRadialGradient(200, 300, 10, 200, 340, 300);
  h.addColorStop(0, "rgba(255,255,255,0.10)"); h.addColorStop(1, "rgba(0,0,0,0.25)");
  c.fillStyle = h; c.fillRect(0, HAUT, W, H - HAUT);
  c.restore();
  // poutres d'acier biseautées
  for (let i = 1; i < n; i++) {
    const s = A.segs[i], ep = 17, ins = 2;
    const p = [[s.ax + s.nx * ins, s.ay + s.ny * ins], [s.bx + s.nx * ins, s.by + s.ny * ins],
      [s.bx - s.nx * ep, s.by - s.ny * ep], [s.ax - s.nx * ep, s.ay - s.ny * ep]];
    const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2;
    const gr = c.createLinearGradient(mx + s.nx * ins, my + s.ny * ins, mx - s.nx * ep, my - s.ny * ep);
    gr.addColorStop(0, mix(T.mur, "#ffffff", 0.55)); gr.addColorStop(0.18, T.mur);
    gr.addColorStop(0.55, mix(T.mur, "#000000", 0.15)); gr.addColorStop(0.62, mix(T.mur, "#ffffff", 0.25));
    gr.addColorStop(1, T.mur2);
    cheminPoly(c, p); c.fillStyle = gr; c.fill();
    c.strokeStyle = "rgba(0,0,0,0.6)"; c.lineWidth = 1; c.stroke();
    c.strokeStyle = T.acc; c.lineWidth = 2.2; c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(s.ax - s.nx * 4, s.ay - s.ny * 4); c.lineTo(s.bx - s.nx * 4, s.by - s.ny * 4); c.stroke();
    c.globalAlpha = 1;
    const nb = Math.floor(s.len / 26);
    for (let k = 1; k < nb; k++) { const d = s.len * k / nb; rivet(c, s.ax + s.tx * d - s.nx * 11, s.ay + s.ty * d - s.ny * 11, 1.8); }
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = A.pts[i];
    const gg = c.createLinearGradient(x - 11, y - 11, x + 11, y + 11);
    gg.addColorStop(0, mix(T.mur, "#ffffff", 0.4)); gg.addColorStop(1, T.mur2);
    c.fillStyle = "rgba(0,0,0,0.5)"; c.beginPath(); c.arc(x + 1, y + 2, 11, 0, 7); c.fill();
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, 10.5, 0, 7); c.fill();
    c.strokeStyle = "rgba(0,0,0,0.6)"; c.lineWidth = 1; c.stroke();
    rivet(c, x, y, 3.4);
  }
  for (const [x, y] of [A.pts[0], A.pts[1]]) {
    c.fillStyle = "#15191d"; c.fillRect(x - 7, y - 7, 14, 14);
    c.fillStyle = "#7fe6ff"; c.fillRect(x - 3, y - 3, 6, 6);
  }
  decorSale = false;
}

function dessiner() {
  const T = A.theme;
  if (decorSale) dessinerDecor();
  const sx = (Math.random() - 0.5) * secousse * 2, sy = (Math.random() - 0.5) * secousse * 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.drawImage(decor, sx * dpr * ech, sy * dpr * ech);
  ctx.setTransform(dpr * ech, 0, 0, dpr * ech, dpr * (ox + sx * ech), dpr * (oy + sy * ech));

  // barrière d'entrée : faisceau d'énergie
  const [bx0, by0] = A.pts[0], [bx1] = A.pts[1];
  ctx.save();
  ctx.shadowColor = "#7fe6ff"; ctx.shadowBlur = 10;
  ctx.strokeStyle = "rgba(127,230,255," + (0.55 + 0.25 * Math.sin(horloge * 6)) + ")"; ctx.lineWidth = 3;
  ctx.setLineDash([10, 4]); ctx.lineDashOffset = -horloge * 40;
  ctx.beginPath(); ctx.moveTo(bx0 + 8, by0); ctx.lineTo(bx1 - 8, by0); ctx.stroke();
  ctx.restore();

  dessinerUsine(T);
  for (const e of A.emplacements) dessinerTremplin(e);
  for (const b of A.bumpers) dessinerTurbine(b, T);

  // traînées et pièces de la cage
  ctx.lineCap = "round";
  for (const p of pieces) {
    if (p.trace.length < 4 || p.extrait) continue;
    ctx.strokeStyle = surchauffe > 0 ? "#ff7a1a" : RANGS[Math.min(p.rang, RANGS.length - 1)][1];
    ctx.globalAlpha = surchauffe > 0 ? 0.35 : 0.22; ctx.lineWidth = p.r * 0.6;
    ctx.beginPath(); ctx.moveTo(p.trace[0], p.trace[1]);
    for (let k = 2; k < p.trace.length; k += 2) ctx.lineTo(p.trace[k], p.trace[k + 1]);
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const p of pieces) {
    if (p.extrait && p.extrait.t > p.extrait.delai) arcElectrique(AIMANT_X, AIMANT_Y + 10, p.x, p.y);
    jeton(p.x, p.y, p.r * (p.pop > 0 ? 1 + p.pop * 0.8 : 1), p.rang, 1, 1, !!p.extrait);
  }
  for (const d of debris) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.globalAlpha = 1 - d.t / 1.2;
    jeton(0, 0, 7, d.rang + 1, Math.abs(Math.cos(d.a * 2)) * 0.8 + 0.2, 1);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // étincelles, vapeur, ondes, gains
  ctx.globalCompositeOperation = "lighter";
  for (const s of etincelles) {
    ctx.globalAlpha = 1 - s.t / s.vie; ctx.strokeStyle = s.c; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  for (const v of vapeurs) {
    ctx.globalAlpha = 0.35 * (1 - v.t / v.vie); ctx.fillStyle = "#e9eef2";
    ctx.beginPath(); ctx.arc(v.x, v.y, v.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const o of ondes) {
    const vie = o.vie || 0.5;
    ctx.strokeStyle = o.c; ctx.globalAlpha = 1 - o.t / vie; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(o.x, o.y, 10 + o.t / vie * 70, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const t of textes) {
    const k = t.t / 0.9, echelle = t.t < 0.1 ? 1.5 - t.t * 5 : 1, y = t.y - 10 - t.t * 45;
    ctx.font = `${Math.round(t.taille * echelle)}px ${POLICE}`;
    ctx.globalAlpha = 1 - k * k; ctx.fillStyle = "rgba(0,0,0,0.75)"; ctx.fillText(t.txt, t.x + 1.2, y + 1.5);
    ctx.fillStyle = t.couleur; ctx.fillText(t.txt, t.x, y);
  }
  ctx.globalAlpha = 1;

  // surchauffe : voile orangé et gyrophares
  if (surchauffe > 0) {
    ctx.globalCompositeOperation = "lighter";
    for (const [gx, gy] of [[DISTRIB_X, 2], [PRESSE_X, 3]]) {
      const a = horloge * 5 + gx;
      const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, 420);
      gr.addColorStop(0, "rgba(255,140,30,0.35)"); gr.addColorStop(1, "rgba(255,140,30,0)");
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.arc(gx, gy, 420, a - 0.25, a + 0.25); ctx.closePath(); ctx.fill();
    }
    cheminPoly(ctx, A.pts); ctx.fillStyle = `rgba(255,90,20,${0.07 + 0.05 * Math.sin(horloge * 10)})`; ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  for (const [gx, gy] of [[DISTRIB_X, 3], [PRESSE_X, 4]]) gyrophare(gx, gy);
  if (flashEcran > 0) { ctx.fillStyle = `rgba(255,255,255,${flashEcran * 0.35})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
}

function gyrophare(x, y) {
  const on = surchauffe > 0, puls = on ? 0.6 + 0.4 * Math.sin(horloge * 20) : 0;
  ctx.fillStyle = "#2c333a"; ctx.fillRect(x - 6, y + 2, 12, 4);
  ctx.fillStyle = on ? `rgb(255,${120 + puls * 80},40)` : "#7a3a12";
  ctx.beginPath(); ctx.arc(x, y + 2, 5, Math.PI, 0); ctx.fill();
}

function dessinerUsine(T) {
  const vitesse = V_TAPIS * (surchauffe > 0 ? 1.6 : 1);
  // tapis
  for (const [x0, x1, sens] of [[DEBUT_G, FIN_G, 1], [FIN_D, DEBUT_D, -1]]) {
    ctx.fillStyle = "#0b0e11"; ctx.fillRect(x0, TAPIS_Y, x1 - x0, 12);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, TAPIS_Y, x1 - x0, 12); ctx.clip();
    const dec = ((horloge * vitesse) % 14) * sens;
    ctx.strokeStyle = "#3a434c"; ctx.lineWidth = 2;
    for (let x = x0 - 14 + dec; x < x1 + 14; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, TAPIS_Y + 2); ctx.lineTo(x + 4 * sens, TAPIS_Y + 6); ctx.lineTo(x, TAPIS_Y + 10); ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(x0, TAPIS_Y, x1 - x0, 1.5);
    ctx.restore();
    for (const rx of [x0, x1]) {
      ctx.fillStyle = acier(ctx, rx - 6, TAPIS_Y, rx + 6, TAPIS_Y + 12, "#e2e7eb", "#3b434b");
      ctx.beginPath(); ctx.arc(rx, TAPIS_Y + 6, 6.5, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(rx, TAPIS_Y + 6); ctx.rotate(horloge * vitesse / 6.5 * sens);
      ctx.strokeStyle = "#1d242b"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.lineTo(4.5, 0); ctx.moveTo(0, -4.5); ctx.lineTo(0, 4.5); ctx.stroke();
      ctx.restore();
    }
  }
  // distributeur : compteur et volet
  ctx.fillStyle = S.file.length ? "#ffcf3f" : "#3a434c"; ctx.font = "9px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(S.file.length ? "×" + S.file.length : "—", DISTRIB_X, 27.5);
  ctx.fillStyle = S.file.length ? "#5cff7a" : "#1f4a2a"; ctx.beginPath(); ctx.arc(DISTRIB_X, 50, 3, 0, 7); ctx.fill();
  ctx.fillStyle = acier(ctx, 0, 64, 0, 74, "#cfd6dc", "#4b5560");
  ctx.fillRect(DISTRIB_X - 14, 64 + distribVolet * 8, 28, 3);
  // aimant
  const ax = AIMANT_X, ay = AIMANT_Y;
  ctx.strokeStyle = "#2c333a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, 14); ctx.lineTo(ax, ay - 12); ctx.stroke();
  ctx.save();
  if (aimantActif > 0) { ctx.shadowColor = "#7fe6ff"; ctx.shadowBlur = 14 * aimantActif; }
  ctx.lineWidth = 8; ctx.strokeStyle = "#c62f2f"; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.arc(ax, ay - 2, 9, Math.PI, 0); ctx.lineTo(ax + 9, ay + 6); ctx.moveTo(ax - 9, ay - 2); ctx.lineTo(ax - 9, ay + 6); ctx.stroke();
  ctx.fillStyle = "#d8dee3"; ctx.fillRect(ax - 13, ay + 5, 8, 5); ctx.fillRect(ax + 5, ay + 5, 8, 5);
  ctx.restore();
  // pièces et caisses sur les tapis
  for (const t of tapis) {
    const y = TAPIS_Y - t.r - t.z;
    if (t.type === "caisse") { dessinerCaisse(t.x, y); continue; }
    let sx = 1, sy = 1;
    if (presse.cibles && presse.cibles.includes(t)) {
      const bas = basTete(), haut = TAPIS_Y - 2 * t.r;
      if (bas > haut) { sy = Math.max(0.45, (TAPIS_Y - bas) / (2 * t.r)); sx = 1 + (1 - sy) * 0.7; }
    }
    ctx.save(); ctx.translate(t.x, TAPIS_Y - t.z); ctx.scale(sx, sy);
    jeton(0, -t.r, t.r * (t.pop > 0 ? 1 + t.pop * 0.9 : 1), t.rang, 1, 1);
    ctx.restore();
  }
  // tige et tête de presse
  const bas = basTete();
  ctx.fillStyle = acier(ctx, PRESSE_X - 4, 0, PRESSE_X + 4, 0, "#f4f7f9", "#6f7a84"); ctx.fillRect(PRESSE_X - 4, 44, 8, bas - 12 - 44);
  ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(PRESSE_X - 22, bas - 10, 46, 12);
  ctx.fillStyle = acier(ctx, 0, bas - 13, 0, bas, "#e2e7eb", "#4b5560"); ctx.fillRect(PRESSE_X - 24, bas - 13, 48, 13);
  bandeDanger(ctx, PRESSE_X - 24, bas - 5, 48, 5, T.acc);
  ctx.strokeStyle = "#1d242b"; ctx.lineWidth = 1; ctx.strokeRect(PRESSE_X - 24, bas - 13, 48, 13);
  // aiguille du manomètre
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  const tremble = surchauffe > 0 ? Math.sin(horloge * 45) * 0.06 : pression > 0.8 ? Math.sin(horloge * 30) * 0.03 : 0;
  const a = a0 + (a1 - a0) * borne(pression, 0, 1) + tremble;
  ctx.strokeStyle = "#c62f2f"; ctx.lineWidth = 2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(MANO_X - Math.cos(a) * 4, MANO_Y - Math.sin(a) * 4); ctx.lineTo(MANO_X + Math.cos(a) * 19, MANO_Y + Math.sin(a) * 19); ctx.stroke();
  rivet(ctx, MANO_X, MANO_Y, 3);
  ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.ellipse(MANO_X - 8, MANO_Y - 10, 12, 6, -0.5, 0, 7); ctx.fill();
}
function basTete() {
  const r = presse.cibles ? Math.max(presse.cibles[0].r, presse.cibles[1].r) : 14;
  const repos = 58, impact = TAPIS_Y - 2 * r * 0.5;
  return repos + (impact - repos) * presse.tete;
}

function dessinerCaisse(x, y) {
  const p = 1 + Math.sin(horloge * 8) * 0.05;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  ctx.shadowColor = "#ffd34d"; ctx.shadowBlur = 12;
  ctx.fillStyle = acier(ctx, -13, -13, 13, 13, "#ffe98a", "#9a6a00"); ctx.fillRect(-13, -13, 26, 26);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#5a3d00"; ctx.lineWidth = 2; ctx.strokeRect(-13, -13, 26, 26);
  ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(13, 13); ctx.moveTo(13, -13); ctx.lineTo(-13, 13); ctx.stroke();
  ctx.fillStyle = "#15191d"; ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = "#ffd34d"; ctx.font = "12px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 0, 0.5);
  ctx.restore();
}

function arcElectrique(x0, y0, x1, y1) {
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "rgba(127,230,255,0.8)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x0, y0);
  const n = 8;
  for (let k = 1; k < n; k++) {
    const f = k / n;
    ctx.lineTo(x0 + (x1 - x0) * f + (Math.random() - 0.5) * 12, y0 + (y1 - y0) * f + (Math.random() - 0.5) * 12);
  }
  ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}

function dessinerTurbine(b, T) {
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 4, b.r + 5, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r);
  g.addColorStop(0, mix(T.mur, "#ffffff", 0.5)); g.addColorStop(1, T.mur2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, 7); ctx.fill();
  ctx.fillStyle = b.flash > 0 ? mix(T.acc, "#ffffff", b.flash) : T.acc;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
  ctx.fillStyle = "#15191d"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3.5, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(horloge * (surchauffe > 0 ? 9 : 3));
  ctx.fillStyle = "#6f7a84";
  for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r - 4, -4); ctx.lineTo(b.r - 4, 3); ctx.fill(); }
  ctx.restore();
  rivet(ctx, b.x, b.y, 3.2);
}

function dessinerTremplin(e) {
  const s = A.segs[e.seg], niv = S.tremplins[e.i], ins = 4 - e.flash * 3, long = e.d1 - e.d0;
  ctx.save();
  // repère local : x le long du mur, y vers l'intérieur de la cage
  ctx.translate(s.ax + s.tx * e.d0 + s.nx * ins, s.ay + s.ty * e.d0 + s.ny * ins);
  ctx.transform(s.tx, s.ty, s.nx, s.ny, 0, 0);
  if (!niv) {
    ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.strokeRect(0, 0, long, 7);
    ctx.restore(); return;
  }
  const chaud = surchauffe > 0;
  const c = chaud ? mix("#ff5a1f", "#ffe08a", 0.5 + 0.5 * Math.sin(horloge * 12 + e.i)) : COUL_TREMPLIN[(niv - 1) % COUL_TREMPLIN.length];
  ctx.fillStyle = "#2c333a"; ctx.fillRect(5, -2, 5, 7 + e.flash * 3); ctx.fillRect(long - 10, -2, 5, 7 + e.flash * 3);
  ctx.fillStyle = "#0a0d10"; ctx.fillRect(-1, 2, long + 2, 10);
  if (chaud) { ctx.shadowColor = "#ff5a1f"; ctx.shadowBlur = 12; }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 3, long, 8); ctx.clip();
  ctx.fillStyle = c; ctx.fillRect(0, 3, long, 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = chaud ? "rgba(90,20,0,0.75)" : "#15191d";
  for (let x = -10; x < long + 10; x += 12) { ctx.beginPath(); ctx.moveTo(x, 11); ctx.lineTo(x + 5, 11); ctx.lineTo(x + 13, 3); ctx.lineTo(x + 8, 3); ctx.fill(); }
  ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(0, 10, long, 1.2);
  if (e.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${e.flash * 0.8})`; ctx.fillRect(0, 3, long, 8); }
  ctx.restore();
  ctx.restore();
  const mx = e.cx + s.nx * 21, my = e.cy + s.ny * 21, cn = COUL_TREMPLIN[(niv - 1) % COUL_TREMPLIN.length];
  ctx.fillStyle = "#06090c"; ctx.fillRect(mx - 8, my - 6.5, 16, 13);
  ctx.strokeStyle = cn; ctx.lineWidth = 1; ctx.strokeRect(mx - 8, my - 6.5, 16, 13);
  ctx.fillStyle = cn; ctx.font = "9px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(niv, mx, my + 0.5);
}

function jeton(x, y, r, rang, sx = 1, sy = 1, aimante = false) {
  const [bord, face, txt] = RANGS[Math.min(rang, RANGS.length - 1)];
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
  if (aimante) { ctx.shadowColor = "#7fe6ff"; ctx.shadowBlur = 14; }
  ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.arc(1.5, 2.5, r, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  const gb = ctx.createLinearGradient(-r, -r, r, r);
  gb.addColorStop(0, face); gb.addColorStop(1, bord);
  ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  const gf = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 0.85);
  gf.addColorStop(0, mix(face, "#ffffff", 0.55)); gf.addColorStop(0.6, face); gf.addColorStop(1, mix(face, bord, 0.6));
  ctx.fillStyle = gf; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.fill();
  ctx.strokeStyle = bord; ctx.lineWidth = 1.2; ctx.setLineDash([1.5, 2]);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  if (rang >= RANGS.length - 1) {
    for (let k = 0; k < 6; k++) { const a = horloge * 2 + k * Math.PI / 3; ctx.fillStyle = "#fff"; ctx.fillRect(Math.cos(a) * r * 1.15 - 1, Math.sin(a) * r * 1.15 - 1, 2, 2); }
  }
  if (r > 6) {
    ctx.fillStyle = txt; ctx.font = `${Math.round(r * 0.78)}px ${POLICE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(fmt(valeurPiece(rang)), 0, 0.5);
  }
  ctx.restore();
}
function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = s => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return "#" + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0");
}

/* ---------- Interface ---------- */
const $ = id => document.getElementById(id);
function appliquerTheme() {
  const T = A.theme, r = document.documentElement.style;
  for (const k of ["bg", "fond", "mur", "mur2", "acc", "panneau"]) r.setProperty("--" + k, T[k]);
  document.querySelector('meta[name="theme-color"]').content = T.bg;
}
function construireJalons() {
  $("jalons").innerHTML = [1 / 3, 2 / 3, 1].map((f, k) =>
    `<span class="jalon${S.jalons[k] ? " pris" : ""}" style="left:${f * 100}%" title="${gemmesJalon(k)} gemmes"><svg><use href="#i-gemme"/></svg></span>`).join("");
}
let dernierJalons = "";
function maj() {
  const but = objectif(S.niveau);
  $("niv").textContent = `Arène ${S.niveau} · ${A.plan.nom}`;
  $("rempli").style.width = (100 * S.progres / but) + "%";
  $("barreTxt").textContent = `${fmt(S.progres)} / ${fmt(but)}`;
  const j = S.jalons.join() + S.niveau;
  if (j !== dernierJalons) { dernierJalons = j; construireJalons(); }
  $("argent").textContent = fmt(S.argent);
  $("gemmes").textContent = fmt(S.gemmes);

  const pp = prixPiece(), pt = prixTremplin(), pf = prixFusion(), plein = nbTotal() >= MAX_PIECES;
  $("prixPiece").textContent = plein ? "plein" : fmt(pp);
  $("prixTremplin").textContent = fmt(pt);
  $("prixFusion").textContent = fmt(pf);
  $("nomTremplin").textContent = prochainTremplin().neuf ? "Tremplin" : "Renforcer";
  const okP = !plein && S.argent >= pp, okT = S.argent >= pt, okF = !!paireFusion() && S.argent >= pf;
  $("btnPiece").disabled = !okP; $("btnTremplin").disabled = !okT; $("btnFusion").disabled = !okF;
  $("btnFusion").classList.toggle("pret", okF && plein);
  $("suivant").hidden = S.progres < but;
}

let toastMinuteur = 0;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("vu");
  clearTimeout(toastMinuteur); toastMinuteur = setTimeout(() => t.classList.remove("vu"), 2200);
}

function carte(titre, corpsHTML, boutons) {
  $("carteTitre").textContent = titre;
  $("carteCorps").innerHTML = corpsHTML;
  $("cartePied").innerHTML = "";
  for (const b of boutons) {
    const el = document.createElement("button");
    el.className = "bouton" + (b.second ? "" : " fort"); el.textContent = b.txt;
    el.addEventListener("click", b.action); $("cartePied").append(el);
  }
  $("voile").hidden = false;
  $("cartePied").lastChild?.focus();
}
const fermerCarte = () => { $("voile").hidden = true; };

function ouvrirAtelier() {
  const lignes = ATELIER.map(u => {
    const n = S.amelio[u.id], fini = n >= u.max, prix = u.prix(n);
    return `<div class="ligne"><div><b>${u.nom} · niv. ${n}</b><small>${u.desc(n)}</small></div>
      <button class="bouton fort" data-u="${u.id}" ${fini || S.gemmes < prix ? "disabled" : ""}>${fini ? "Max" : `${prix} <svg><use href="#i-gemme"/></svg>`}</button></div>`;
  }).join("");
  carte("Atelier", `<p>Les gemmes s'obtiennent aux paliers de chaque arène et dans les caisses du tapis. Les améliorations de l'atelier sont permanentes.</p>${lignes}
    <div class="ligne"><div><b>Son</b><small>Rebonds, presse, sirène</small></div>
      <button class="bouton" id="btnSon">${S.son ? "Activé" : "Coupé"}</button></div>
    <div class="ligne"><div><b>Vibrations</b><small>À chaque coup de presse et à la surchauffe</small></div>
      <button class="bouton" id="btnVibre">${S.vibre ? "Activées" : "Coupées"}</button></div>
    <div class="ligne"><div><b>Recommencer</b><small>Efface toute la partie</small></div>
      <button class="bouton" id="btnRaz">Effacer</button></div>`,
    [{ txt: "Fermer", action: fermerCarte }]);
  $("carteCorps").querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => {
    const u = ATELIER.find(u => u.id === b.dataset.u), n = S.amelio[u.id], prix = u.prix(n);
    if (S.gemmes < prix || n >= u.max) return;
    S.gemmes -= prix; S.amelio[u.id]++; son(990, 0.1); sauver(); maj(); ouvrirAtelier();
  }));
  $("btnSon").addEventListener("click", () => { S.son = !S.son; reveillerSon(); sauver(); ouvrirAtelier(); });
  $("btnVibre").addEventListener("click", () => { S.vibre = !S.vibre; vibrer(30); sauver(); ouvrirAtelier(); });
  $("btnRaz").addEventListener("click", () => carte("Tout effacer ?", "<p>La partie en cours, les gemmes et l'atelier seront perdus.</p>", [
    { txt: "Annuler", second: true, action: ouvrirAtelier },
    { txt: "Effacer", action: () => { S = etatNeuf(); demarrerPartie(); sauver(); fermerCarte(); } },
  ]));
}

/* ---------- Boucle ---------- */
let tPrec = 0, tMaj = 0, tSauve = 0;
function boucle(t) {
  const dt = Math.min(0.05, (t - (tPrec || t)) / 1000);
  tPrec = t;
  simuler(dt);
  dessiner();
  tMaj += dt; tSauve += dt;
  if (tMaj > 0.12) { tMaj = 0; maj(); }
  if (tSauve > 5) { tSauve = 0; sauver(); }
  requestAnimationFrame(boucle);
}
function simuler(dt) {
  gainFrame = 0;
  const n = 4, h = dt / n;
  for (let k = 0; k < n; k++) { horloge += h; pas(h); }
  apresPas(dt);
  if (dt > 0) S.taux += (gainFrame / dt - S.taux) * Math.min(1, dt / 10);
  verifierJalons();
}

/* ---------- Entrées ---------- */
toile.addEventListener("pointerdown", ev => {
  reveillerSon();
  const r = toile.getBoundingClientRect();
  const x = (ev.clientX - r.left - ox) / ech, y = (ev.clientY - r.top - oy) / ech;
  // une caisse sur le tapis : on la casse
  const caisse = tapis.find(t => t.type === "caisse" && Math.abs(t.x - x) < 24 && Math.abs(TAPIS_Y - t.r - t.z - y) < 24);
  if (caisse) { tapis.splice(tapis.indexOf(caisse), 1); ouvrirCaisse(caisse.x, TAPIS_Y - caisse.r); return; }
  if (y < HAUT - 20) return;
  ondes.push({ x, y, t: 0, c: "#ffffff" });
  monterPression(0.012);
  for (const p of pieces) {
    if (p.extrait) continue;
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
    if (d > 110) continue;
    const f = 380 * (1 - d / 110);
    p.vx += (dx / (d || 1)) * f; p.vy += (dy / (d || 1)) * f - 120;
  }
});
$("btnPiece").addEventListener("click", () => { reveillerSon(); acheterPiece(); });
$("btnTremplin").addEventListener("click", () => { reveillerSon(); acheterTremplin(); });
$("btnFusion").addEventListener("click", () => { reveillerSon(); fusionner(); });
$("suivant").addEventListener("click", () => { reveillerSon(); areneSuivante(); });
$("btnAtelier").addEventListener("click", () => { reveillerSon(); ouvrirAtelier(); });
$("voile").addEventListener("click", e => { if (e.target.id === "voile") fermerCarte(); });
addEventListener("keydown", e => { if (e.key === "Escape") fermerCarte(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) sauver();
  else { gainsAbsence(); tPrec = 0; }
});
addEventListener("pagehide", sauver);

function gainsAbsence() {
  const absent = (Date.now() - (S.vu || Date.now())) / 1000;
  S.vu = Date.now();
  if (absent < 60 || S.taux <= 0) return;
  const g = Math.round(S.taux / (surchauffe > 0 ? 2 : 1) * Math.min(absent, 3 * 3600) * 0.5);
  if (g <= 0) return;
  S.argent += g; S.progres = Math.min(objectif(S.niveau), S.progres + g);
  const h = Math.floor(absent / 3600), m = Math.floor(absent / 60) % 60;
  carte("Bon retour !", `<p>Pendant ton absence (${h ? h + " h " : ""}${m} min), l'usine a tourné au ralenti et a rapporté <b>${fmt(g)}</b> pièces.</p>`,
    [{ txt: "Encaisser", action: fermerCarte }]);
  maj();
}

/* ---------- Démarrage ---------- */
function demarrerPartie() {
  A = construireArene(S.niveau); decorSale = true;
  const t = A.emplacements.map((e, i) => S.tremplins[i] || 0);
  for (let i = A.emplacements.length; i < S.tremplins.length; i++) t[i % t.length] += S.tremplins[i] || 0;
  if (!t.some(n => n > 0)) t[0] = 1;
  S.tremplins = t;
  pieces = []; tapis = []; textes = []; etincelles = []; ondes = []; vapeurs = []; debris = [];
  Object.assign(presse, { etat: "repos", t: 0, tete: 0, cibles: null });
  pression = 0; surchauffe = 0;
  S.file = (S.pieces || []).concat(S.file || []);
  if (!S.file.length) S.file = [0];
  S.pieces = [];
  dernierJalons = "";
  appliquerTheme(); maj();
}
function demarrer(donnees) {
  S = donnees && donnees.v === 1 ? completer(donnees) : charger();
  demarrerPartie();
  redimensionner();
  gainsAbsence();
  requestAnimationFrame(boucle);
}
window.claude?.hot?.snapshot?.(() => serialiser());
if (window.claude?.hot?.ready) window.claude.hot.ready(demarrer); else demarrer(null);

if ("serviceWorker" in navigator && location.protocol === "https:" && !/RebondorApp/.test(navigator.userAgent)) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// accès pour les tests automatisés
window.__rebondor = {
  get S() { return S; }, get pieces() { return pieces; }, get tapis() { return tapis; }, get presse() { return presse; },
  get pression() { return pression; }, get surchauffe() { return surchauffe; },
  simuler, acheterPiece, acheterTremplin, fusionner, areneSuivante, paireFusion, prixPiece, prixTremplin, prixFusion, objectif, declencherSurchauffe, nbTotal,
};
}
