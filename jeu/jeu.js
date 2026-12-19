/* Rebondor : des pièces rebondissent dans une arène, chaque rebond sur un tremplin rapporte.
   Monde logique de 400 × 520 unités, mis à l'échelle du canevas. */
"use strict";
{
const W = 400, H = 520, HAUT = 60;          // HAUT : ligne de la barrière d'entrée
const G = 700, KICK = 560, E_MUR = 0.8, E_PIECE = 0.9, VMAX = 900;
const MAX_PIECES = 36, CLE = "rebondor-v1";

/* ---------- Données ---------- */
const THEMES = [ // finitions de métal : fond, sol, métal, ombre du métal, peinture, panneau
  { nom: "Acier", bg: "#1b2229", fond: "#2c353e", mur: "#9aa6b2", mur2: "#3f4852", acc: "#f2b705", panneau: "#0d1216" },
  { nom: "Cuivre", bg: "#21160f", fond: "#3a2a1e", mur: "#c27a42", mur2: "#5a3218", acc: "#3fd0c9", panneau: "#120b06" },
  { nom: "Acier bleui", bg: "#111b29", fond: "#1d2b3e", mur: "#7d9cc2", mur2: "#2a3f5c", acc: "#ff7a1a", panneau: "#080e17" },
  { nom: "Laiton", bg: "#1e1b11", fond: "#332e1e", mur: "#cfa846", mur2: "#5e4a16", acc: "#e0413a", panneau: "#100e07" },
  { nom: "Kaki", bg: "#161c11", fond: "#27301d", mur: "#8f9c6a", mur2: "#3c4528", acc: "#f2b705", panneau: "#0b0f07" },
  { nom: "Graphite", bg: "#191522", fond: "#2a2338", mur: "#988db5", mur2: "#3e3555", acc: "#3fe0a0", panneau: "#0d0a13" },
];
// Chaque plan commence par l'arête de la barrière (horizontale, y = HAUT)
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
const multGlobal = () => 1 + 0.1 * S.amelio.revenus;
const forceKick = () => KICK * (1 + 0.05 * S.amelio.ressort);
const ATELIER = [
  { id: "revenus", nom: "Revenus", desc: n => `+10 % par niveau (actuel : +${n * 10} %)`, prix: n => 5 * (n + 1), max: 50 },
  { id: "ressort", nom: "Ressorts", desc: n => `Tremplins plus puissants, rebonds plus hauts (+${n * 5} %)`, prix: n => 4 * (n + 1), max: 10 },
  { id: "fonderie", nom: "Fonderie", desc: n => `Les nouvelles pièces arrivent au rang ${n + 1}`, prix: n => 25 * (n + 1) ** 2, max: 5 },
];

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

/* ---------- État ---------- */
let S;          // état sauvegardé
let A;          // arène construite (géométrie)
let pieces = [], textes = [], etincelles = [], ondes = [];
let tLance = 0, horloge = 0, gainFrame = 0, sonOK = null;

function etatNeuf() {
  return {
    v: 1, argent: 0, gemmes: 0, niveau: 1, progres: 0, jalons: [false, false, false],
    tremplins: [1], file: [0], pieces: [], achats: { piece: 0, tremplin: 0, fusion: 0 },
    amelio: { revenus: 0, ressort: 0, fonderie: 0 }, son: true, taux: 0, vu: Date.now(), cadeau: Date.now() + 60e3,
  };
}
function charger() {
  try {
    const s = JSON.parse(localStorage.getItem(CLE));
    if (s && s.v === 1) return Object.assign(etatNeuf(), s);
  } catch (e) { /* stockage indisponible */ }
  return etatNeuf();
}
function serialiser() {
  // une fusion en cours compte comme sa pièce résultante
  const enFusion = pieces.filter(p => p.fusion);
  S.pieces = pieces.filter(p => !p.fusion).map(p => p.rang);
  for (let i = 0; i < enFusion.length; i += 2) S.pieces.push(enFusion[i].rang + 1);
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
  const pts = plan.pts, n = pts.length, segs = [], emplacements = [];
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
      const e = { seg: i, d0: c - demi, d1: c + demi, cx: ax + tx * c, cy: ay + ty * c, sol, flash: 0 };
      emplacements.push(e);
    }
  }
  // ordre d'installation : sols d'abord, puis du bas vers le haut
  emplacements.sort((a, b) => (b.sol - a.sol) || (b.cy - a.cy) || (a.cx - b.cx));
  emplacements.forEach((e, i) => { e.i = i; segs[e.seg].slots.push(e); });
  const bumpers = plan.bumpers.map(([x, y, r]) => ({ x, y, r, flash: 0 }));
  for (let k = 0; k < Math.min(cycle, BUMPERS_EN_PLUS.length); k++) {
    const [x, y, r] = BUMPERS_EN_PLUS[k];
    if (dansPoly(pts, x, y) && bumpers.every(b => Math.hypot(b.x - x, b.y - y) > b.r + r + 40)) bumpers.push({ x, y, r, flash: 0 });
  }
  const entree = (pts[0][0] + pts[1][0]) / 2;
  return { plan, pts, segs, emplacements, bumpers, entree, theme: THEMES[(niveau - 1) % THEMES.length] };
}

/* ---------- Pièces ---------- */
function rayon(rang) { return 10.5 + Math.min(rang, 9) * 0.75; }
function nouvellePiece(rang, x, y, vx, vy) {
  return { rang, r: rayon(rang), x, y, vx, vy, calme: 0, dernier: -1, tDernier: 0, trace: [], fusion: null, pop: 0.25 };
}
function lancer(rang) {
  pieces.push(nouvellePiece(rang, A.entree + (Math.random() - 0.5) * 12, 44, (Math.random() - 0.5) * 80, 260));
}
const nbTotal = () => pieces.length + S.file.length;

/* ---------- Physique ---------- */
function gagner(p, e, x, y) {
  const montant = valeurPiece(p.rang) * multTremplin(S.tremplins[e.i]) * multGlobal();
  S.argent += montant; gainFrame += montant;
  const but = objectif(S.niveau);
  S.progres = Math.min(but, S.progres + montant);
  e.flash = 1;
  if (textes.length < 40) textes.push({ x, y, t: 0, txt: "+" + fmt(montant) });
  for (let k = 0; k < 3 && etincelles.length < 120; k++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 120;
    etincelles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: COUL_TREMPLIN[(S.tremplins[e.i] - 1) % COUL_TREMPLIN.length] });
  }
  bip(330 * 1.06 ** Math.min(p.rang * 2 + S.tremplins[e.i], 30));
}

function pas(dt) {
  const kick = forceKick();
  for (const p of pieces) {
    if (p.fusion) {
      const f = p.fusion; f.t += dt;
      const k = Math.min(1, f.t / 0.35);
      p.x += (f.x - p.x) * k * 0.5; p.y += (f.y - p.y) * k * 0.5;
      continue;
    }
    p.vy += G * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > VMAX) { p.vx *= VMAX / v; p.vy *= VMAX / v; }
    p.x += p.vx * dt; p.y += p.vy * dt;

    for (let si = 0; si < A.segs.length; si++) {
      const s = A.segs[si];
      let d = (p.x - s.ax) * s.tx + (p.y - s.ay) * s.ty;
      const dc = Math.max(0, Math.min(s.len, d));
      const px = s.ax + s.tx * dc, py = s.ay + s.ty * dc;
      let dx = p.x - px, dy = p.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist >= p.r) continue;
      if (s.barriere) {
        // barrière à sens unique : laisse entrer, empêche de sortir
        if (p.y < HAUT || p.vy > 0) continue;
      }
      let nx, ny;
      if (dist > 1e-4) { nx = dx / dist; ny = dy / dist; } else { nx = s.nx; ny = s.ny; }
      if (s.barriere) { nx = 0; ny = 1; }
      const enfonce = p.r - dist;
      p.x += nx * enfonce; p.y += ny * enfonce;
      const vn = p.vx * nx + p.vy * ny;
      if (vn >= 0) continue;
      const e = s.slots.find(e => S.tremplins[e.i] > 0 && d >= e.d0 - p.r * 0.4 && d <= e.d1 + p.r * 0.4);
      if (e && !s.barriere) {
        const cible = Math.max(kick, -vn * 0.9);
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
    const a = pieces[i]; if (a.fusion) continue;
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j]; if (b.fusion) continue;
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
    if (p.fusion) {
      if (p.fusion.t >= 0.35 && p.fusion.chef) {
        const autre = p.fusion.autre;
        pieces.splice(pieces.indexOf(autre), 1);
        const k = pieces.indexOf(p);
        const n = nouvellePiece(p.rang + 1, p.fusion.x, p.fusion.y, 0, -260);
        n.pop = 0.5; pieces[k] = n;
        ondes.push({ x: n.x, y: n.y, t: 0, c: RANGS[Math.min(n.rang, RANGS.length - 1)][1] });
        bip(880); bip(1320, 0.05);
        maj();
      }
      continue;
    }
    // sortie de l'arène (rare) : la pièce repasse par l'entrée
    const sortie = (p.y > HAUT + p.r && !dansPoly(A.pts, p.x, p.y)) || p.y < -40 || p.y > H + 40 || p.x < -40 || p.x > W + 40;
    if (sortie) { pieces.splice(i, 1); S.file.push(p.rang); continue; }
    // pièce immobile : petit saut vers le tremplin le plus proche
    if (Math.hypot(p.vx, p.vy) < 45 && p.y > HAUT) p.calme += dt; else p.calme = 0;
    if (p.calme > 1.2) {
      p.calme = 0;
      let cible = null, best = 1e9;
      for (const e of A.emplacements) if (S.tremplins[e.i] > 0) { const d = Math.hypot(e.cx - p.x, e.cy - p.y); if (d < best) { best = d; cible = e; } }
      p.vx = cible ? Math.max(-220, Math.min(220, (cible.cx - p.x) * 1.4)) : (Math.random() - 0.5) * 200;
      p.vy = -340;
    }
    p.trace.push(p.x, p.y);
    if (p.trace.length > 12) p.trace.splice(0, 2);
    if (p.pop > 0) p.pop -= dt;
  }
  tLance -= dt;
  if (tLance <= 0 && S.file.length) { lancer(S.file.shift()); tLance = 0.22; }
  for (const e of A.emplacements) e.flash = Math.max(0, e.flash - dt * 4);
  for (const b of A.bumpers) b.flash = Math.max(0, b.flash - dt * 4);
  for (const t of textes) t.t += dt;
  textes = textes.filter(t => t.t < 0.8);
  for (const s of etincelles) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; }
  etincelles = etincelles.filter(s => s.t < 0.45);
  for (const o of ondes) o.t += dt;
  ondes = ondes.filter(o => o.t < 0.5);
}

/* ---------- Progression ---------- */
function verifierJalons() {
  const but = objectif(S.niveau), f = S.progres / but;
  [1 / 3, 2 / 3, 1].forEach((seuil, k) => {
    if (!S.jalons[k] && f >= seuil - 1e-9) {
      S.jalons[k] = true;
      const g = gemmesJalon(k);
      S.gemmes += g;
      toast(k === 2 ? `Arène terminée ! +${g} gemmes` : `Palier atteint : +${g} gemmes`);
      bip(990); bip(1480, 0.08);
    }
  });
}
const gemmesJalon = k => (k === 2 ? 3 : 1) + Math.floor(S.niveau / 2);

function areneSuivante() {
  if (S.progres < objectif(S.niveau)) return;
  sauver();
  S.niveau++; S.progres = 0; S.jalons = [false, false, false];
  const niveaux = S.tremplins.filter(n => n > 0).sort((a, b) => b - a);
  A = construireArene(S.niveau); decorSale = true;
  S.tremplins = A.emplacements.map((e, i) => niveaux[i] || 0);
  // les tremplins en trop (arène plus petite) renforcent les premiers
  for (let i = A.emplacements.length; i < niveaux.length; i++) S.tremplins[i % A.emplacements.length] += 1;
  S.file = pieces.map(p => p.rang).concat(S.file);
  pieces = []; textes = []; etincelles = []; ondes = [];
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
  bip(660); maj();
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
  A.emplacements[i].flash = 1;
  bip(520); bip(780, 0.06); maj();
}
function paireFusion() {
  const libres = pieces.filter(p => !p.fusion);
  const parRang = new Map();
  for (const p of libres) { if (!parRang.has(p.rang)) parRang.set(p.rang, []); parRang.get(p.rang).push(p); }
  const rangs = [...parRang.keys()].filter(r => parRang.get(r).length >= 2).sort((a, b) => a - b);
  return rangs.length ? parRang.get(rangs[0]).slice(0, 2) : null;
}
function fusionner() {
  const c = prixFusion(), paire = paireFusion();
  if (!paire || S.argent < c) return;
  S.argent -= c; S.achats.fusion++;
  const [a, b] = paire, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  a.fusion = { x, y, t: 0, chef: true, autre: b };
  b.fusion = { x, y, t: 0, chef: false };
  bip(700); maj();
}
function ouvrirCadeau() {
  if (Date.now() < S.cadeau) return;
  const g = Math.max(30, Math.round(S.taux * 60));
  S.argent += g; S.cadeau = Date.now() + 4 * 60e3;
  toast(`Cadeau : +${fmt(g)} pièces`); bip(990); maj();
}

/* ---------- Son ---------- */
let ctxSon = null, dernierBip = 0;
function bip(freq, delai = 0) {
  if (!S.son || !ctxSon) return;
  const t = ctxSon.currentTime + delai;
  if (!delai && t - dernierBip < 0.045) return;
  if (!delai) dernierBip = t;
  const o = ctxSon.createOscillator(), g = ctxSon.createGain();
  o.type = "triangle"; o.frequency.value = Math.min(freq, 2400);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(ctxSon.destination);
  o.start(t); o.stop(t + 0.13);
}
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
// partie fixe de l'arène (sol, poutres, rivets), dessinée une fois par arène ou par taille d'écran
function dessinerDecor() {
  const c = dctx, T = A.theme, n = A.pts.length;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, decor.width, decor.height);
  c.setTransform(dpr * ech, 0, 0, dpr * ech, dpr * ox, dpr * oy);

  // ombre portée de l'arène puis tôle de sol
  c.save(); c.shadowColor = "rgba(0,0,0,0.7)"; c.shadowBlur = 30; c.shadowOffsetY = 10;
  cheminPoly(c, A.pts); c.fillStyle = T.fond; c.fill(); c.restore();
  cheminPoly(c, A.pts);
  const g = c.createLinearGradient(0, HAUT, 0, 500);
  g.addColorStop(0, mix(T.fond, "#ffffff", 0.1)); g.addColorStop(1, mix(T.fond, "#000000", 0.35));
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  // tôle larmée : petits reliefs en chevrons
  for (let y = HAUT, l = 0; y < 520; y += 16, l++) for (let x = (l % 2) * 8; x < 400; x += 16) {
    const a = ((x / 8 + l) % 2) ? 0.7 : -0.7;
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = "rgba(0,0,0,0.28)"; c.fillRect(-4.5, -0.6, 9, 2.6);
    c.fillStyle = "rgba(255,255,255,0.09)"; c.fillRect(-4.5, -1.4, 9, 1.6);
    c.restore();
  }
  // halo d'éclairage
  const h = c.createRadialGradient(200, 220, 10, 200, 260, 300);
  h.addColorStop(0, "rgba(255,255,255,0.10)"); h.addColorStop(1, "rgba(0,0,0,0.25)");
  c.fillStyle = h; c.fillRect(0, 0, 400, 520);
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
    // filet de peinture
    c.strokeStyle = T.acc; c.lineWidth = 2.2; c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(s.ax - s.nx * 4, s.ay - s.ny * 4); c.lineTo(s.bx - s.nx * 4, s.by - s.ny * 4); c.stroke();
    c.globalAlpha = 1;
    const nb = Math.floor(s.len / 26);
    for (let k = 1; k < nb; k++) { const d = s.len * k / nb; rivet(c, s.ax + s.tx * d - s.nx * 11, s.ay + s.ty * d - s.ny * 11, 1.8); }
  }
  // goussets boulonnés aux angles
  for (let i = 0; i < n; i++) {
    const [x, y] = A.pts[i];
    const gg = c.createLinearGradient(x - 11, y - 11, x + 11, y + 11);
    gg.addColorStop(0, mix(T.mur, "#ffffff", 0.4)); gg.addColorStop(1, T.mur2);
    c.fillStyle = "rgba(0,0,0,0.5)"; c.beginPath(); c.arc(x + 1, y + 2, 11, 0, 7); c.fill();
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, 10.5, 0, 7); c.fill();
    c.strokeStyle = "rgba(0,0,0,0.6)"; c.lineWidth = 1; c.stroke();
    rivet(c, x, y, 3.4);
  }
  // émetteurs de la barrière
  for (const [x, y] of [A.pts[0], A.pts[1]]) {
    c.fillStyle = "#15191d"; c.fillRect(x - 7, y - 7, 14, 14);
    c.fillStyle = "#7fe6ff"; c.fillRect(x - 3, y - 3, 6, 6);
  }
  decorSale = false;
}

function dessiner() {
  const T = A.theme;
  if (decorSale) dessinerDecor();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.drawImage(decor, 0, 0);
  ctx.setTransform(dpr * ech, 0, 0, dpr * ech, dpr * ox, dpr * oy);

  // barrière d'entrée : faisceau d'énergie
  const [bx0, by0] = A.pts[0], [bx1] = A.pts[1];
  ctx.save();
  ctx.shadowColor = "#7fe6ff"; ctx.shadowBlur = 10;
  ctx.strokeStyle = "rgba(127,230,255," + (0.55 + 0.25 * Math.sin(horloge * 6)) + ")"; ctx.lineWidth = 3;
  ctx.setLineDash([10, 4]); ctx.lineDashOffset = -horloge * 40;
  ctx.beginPath(); ctx.moveTo(bx0 + 8, by0); ctx.lineTo(bx1 - 8, by0); ctx.stroke();
  ctx.restore();

  // trémie de lancement
  dessinerTremie(A.entree, T);

  // emplacements et tremplins
  for (const e of A.emplacements) dessinerTremplin(e);

  // turbines rebondissantes
  for (const b of A.bumpers) {
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 4, b.r + 5, 0, 7); ctx.fill();
    const g = ctx.createLinearGradient(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r);
    g.addColorStop(0, mix(T.mur, "#ffffff", 0.5)); g.addColorStop(1, T.mur2);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, 7); ctx.fill();
    ctx.fillStyle = b.flash > 0 ? mix(T.acc, "#ffffff", b.flash) : T.acc;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.fillStyle = "#15191d"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3.5, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(horloge * 3);
    ctx.fillStyle = "#6f7a84";
    for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r - 4, -4); ctx.lineTo(b.r - 4, 3); ctx.fill(); }
    ctx.restore();
    rivet(ctx, b.x, b.y, 3.2);
  }

  // traînées
  ctx.lineCap = "round";
  for (const p of pieces) {
    if (p.trace.length < 4) continue;
    ctx.strokeStyle = RANGS[Math.min(p.rang, RANGS.length - 1)][1]; ctx.globalAlpha = 0.22; ctx.lineWidth = p.r * 0.6;
    ctx.beginPath(); ctx.moveTo(p.trace[0], p.trace[1]);
    for (let k = 2; k < p.trace.length; k += 2) ctx.lineTo(p.trace[k], p.trace[k + 1]);
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const p of pieces) dessinerPiece(p);

  // étincelles, ondes, gains
  for (const s of etincelles) {
    ctx.globalAlpha = 1 - s.t / 0.45; ctx.fillStyle = s.c;
    ctx.fillRect(s.x - 1.2, s.y - 1.2, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  for (const o of ondes) {
    ctx.strokeStyle = o.c; ctx.globalAlpha = 1 - o.t / 0.5; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(o.x, o.y, 10 + o.t * 140, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.font = "12px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const t of textes) {
    const y = t.y - 10 - t.t * 40;
    ctx.globalAlpha = 1 - t.t / 0.8; ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillText(t.txt, t.x + 1, y + 1);
    ctx.fillStyle = "#ffcf3f"; ctx.fillText(t.txt, t.x, y);
  }
  ctx.globalAlpha = 1;
}

function dessinerTremie(cx, T) {
  // conduit
  ctx.fillStyle = "#0a0d10"; ctx.fillRect(cx - 17, 28, 34, 26);
  const gc = ctx.createLinearGradient(cx - 17, 0, cx + 17, 0);
  gc.addColorStop(0, "#5d6873"); gc.addColorStop(0.35, "#cfd6dc"); gc.addColorStop(1, "#4b5560");
  ctx.fillStyle = gc; ctx.fillRect(cx - 19, 30, 6, 22); ctx.fillRect(cx + 13, 30, 6, 22);
  ctx.fillRect(cx - 22, 46, 44, 7);
  // caisson
  const gb = ctx.createLinearGradient(0, 0, 0, 30);
  gb.addColorStop(0, "#e2e7eb"); gb.addColorStop(0.5, "#a9b3bc"); gb.addColorStop(1, "#6f7a84");
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(cx - 54, 2, 110, 32);
  ctx.fillStyle = gb; ctx.fillRect(cx - 56, 0, 112, 30);
  // bande de danger
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 56, 22, 112, 8); ctx.clip();
  ctx.fillStyle = T.acc; ctx.fillRect(cx - 56, 22, 112, 8);
  ctx.fillStyle = "#15191d";
  for (let x = cx - 64; x < cx + 60; x += 12) { ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x + 6, 30); ctx.lineTo(x + 14, 22); ctx.lineTo(x + 8, 22); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = "#2c333a"; ctx.lineWidth = 1; ctx.strokeRect(cx - 56, 0, 112, 30);
  rivet(ctx, cx - 50, 6, 2); rivet(ctx, cx + 50, 6, 2);
  // compteur
  ctx.fillStyle = "#06090c"; ctx.fillRect(cx - 24, 4, 48, 15);
  ctx.fillStyle = S.file.length ? "#ffcf3f" : "#3a434c";
  ctx.font = "11px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(S.file.length ? "×" + S.file.length : "PRÊT", cx, 12);
  // voyant
  ctx.fillStyle = S.file.length ? "#5cff7a" : "#1f4a2a";
  ctx.beginPath(); ctx.arc(cx + 38, 11, 3.5, 0, 7); ctx.fill();
}

function dessinerTremplin(e) {
  const s = A.segs[e.seg], niv = S.tremplins[e.i], ins = 4, long = e.d1 - e.d0;
  ctx.save();
  // repère local : x le long du mur, y vers l'intérieur de l'arène
  ctx.translate(s.ax + s.tx * e.d0 + s.nx * ins, s.ay + s.ty * e.d0 + s.ny * ins);
  ctx.transform(s.tx, s.ty, s.nx, s.ny, 0, 0);
  if (!niv) {
    ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.strokeRect(0, 0, long, 7);
    ctx.restore(); return;
  }
  const c = COUL_TREMPLIN[(niv - 1) % COUL_TREMPLIN.length];
  // supports
  ctx.fillStyle = "#2c333a"; ctx.fillRect(5, -2, 5, 7); ctx.fillRect(long - 10, -2, 5, 7);
  // barre à bandes
  ctx.fillStyle = "#0a0d10"; ctx.fillRect(-1, 2, long + 2, 10);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 3, long, 8); ctx.clip();
  ctx.fillStyle = c; ctx.fillRect(0, 3, long, 8);
  ctx.fillStyle = "#15191d";
  for (let x = -10; x < long + 10; x += 12) { ctx.beginPath(); ctx.moveTo(x, 11); ctx.lineTo(x + 5, 11); ctx.lineTo(x + 13, 3); ctx.lineTo(x + 8, 3); ctx.fill(); }
  ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(0, 10, long, 1.2);
  if (e.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${e.flash * 0.8})`; ctx.fillRect(0, 3, long, 8); }
  ctx.restore();
  ctx.restore();
  // plaque de niveau
  const mx = e.cx + s.nx * 21, my = e.cy + s.ny * 21;
  ctx.fillStyle = "#06090c"; ctx.fillRect(mx - 8, my - 6.5, 16, 13);
  ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.strokeRect(mx - 8, my - 6.5, 16, 13);
  ctx.fillStyle = c; ctx.font = "9px " + POLICE; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(niv, mx, my + 0.5);
}

function dessinerPiece(p) {
  const [bord, face, txt] = RANGS[Math.min(p.rang, RANGS.length - 1)];
  const r = p.r * (p.pop > 0 ? 1 + p.pop * 0.8 : 1), x = p.x, y = p.y;
  ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.arc(x + 1.5, y + 2.5, r, 0, 7); ctx.fill();
  const gb = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  gb.addColorStop(0, face); gb.addColorStop(1, bord);
  ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  const gf = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 0.85);
  gf.addColorStop(0, mix(face, "#ffffff", 0.55)); gf.addColorStop(0.6, face); gf.addColorStop(1, mix(face, bord, 0.6));
  ctx.fillStyle = gf; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fill();
  ctx.strokeStyle = bord; ctx.lineWidth = 1.2; ctx.setLineDash([1.5, 2]);
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  if (p.rang >= RANGS.length - 1) {
    for (let k = 0; k < 6; k++) { const a = horloge * 2 + k * Math.PI / 3; ctx.fillStyle = "#fff"; ctx.fillRect(x + Math.cos(a) * r * 1.15 - 1, y + Math.sin(a) * r * 1.15 - 1, 2, 2); }
  }
  ctx.fillStyle = txt; ctx.font = `${Math.round(r * 0.78)}px ${POLICE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(fmt(valeurPiece(p.rang)), x, y + 0.5);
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

  const reste = S.cadeau - Date.now();
  $("cadeau").disabled = reste > 0;
  $("cadeauTxt").textContent = reste > 0 ? `${Math.floor(reste / 60e3)}:${String(Math.floor(reste / 1e3) % 60).padStart(2, "0")}` : "Cadeau";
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
  carte("Atelier", `<p>Les gemmes s'obtiennent aux paliers de chaque arène. Les améliorations de l'atelier sont permanentes.</p>${lignes}
    <div class="ligne"><div><b>Son</b><small>Petits tintements à chaque rebond</small></div>
      <button class="bouton second" id="btnSon">${S.son ? "Activé" : "Coupé"}</button></div>
    <div class="ligne"><div><b>Recommencer</b><small>Efface toute la partie</small></div>
      <button class="bouton second" id="btnRaz">Effacer</button></div>`,
    [{ txt: "Fermer", action: fermerCarte }]);
  $("carteCorps").querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => {
    const u = ATELIER.find(u => u.id === b.dataset.u), n = S.amelio[u.id], prix = u.prix(n);
    if (S.gemmes < prix || n >= u.max) return;
    S.gemmes -= prix; S.amelio[u.id]++; bip(990); sauver(); maj(); ouvrirAtelier();
  }));
  $("btnSon").addEventListener("click", () => { S.son = !S.son; reveillerSon(); sauver(); ouvrirAtelier(); });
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
  ondes.push({ x, y, t: 0, c: "#ffffff" });
  for (const p of pieces) {
    if (p.fusion) continue;
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
    if (d > 110) continue;
    const f = 380 * (1 - d / 110);
    p.vx += (dx / (d || 1)) * f; p.vy += (dy / (d || 1)) * f - 120;
  }
});
$("btnPiece").addEventListener("click", () => { reveillerSon(); acheterPiece(); });
$("btnTremplin").addEventListener("click", () => { reveillerSon(); acheterTremplin(); });
$("btnFusion").addEventListener("click", () => { reveillerSon(); fusionner(); });
$("cadeau").addEventListener("click", () => { reveillerSon(); ouvrirCadeau(); });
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
  const g = Math.round(S.taux * Math.min(absent, 3 * 3600) * 0.5);
  if (g <= 0) return;
  S.argent += g; S.progres = Math.min(objectif(S.niveau), S.progres + g);
  const h = Math.floor(absent / 3600), m = Math.floor(absent / 60) % 60;
  carte("Bon retour !", `<p>Pendant ton absence (${h ? h + " h " : ""}${m} min), tes pièces ont continué à rebondir et ont rapporté <b>${fmt(g)}</b> pièces.</p>`,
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
  pieces = []; textes = []; etincelles = []; ondes = [];
  S.file = (S.pieces || []).concat(S.file || []);
  if (!S.file.length) S.file = [0];
  S.pieces = [];
  dernierJalons = "";
  appliquerTheme(); maj();
}
function demarrer(donnees) {
  S = donnees && donnees.v === 1 ? Object.assign(etatNeuf(), donnees) : charger();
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
window.__rebondor = { get S() { return S; }, get pieces() { return pieces; }, simuler, acheterPiece, acheterTremplin, fusionner, areneSuivante, paireFusion, prixPiece, prixTremplin, prixFusion, objectif };
}
