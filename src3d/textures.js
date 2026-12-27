// WORLD WAR 4: THE WAR — procedural PBR-style textures (canvas-generated).
// Albedo + roughness + bump maps per material family: camouflage fabric
// (blotch/digital per faction), skin with pores, unit patches with rank
// insignia/flags/name tapes, vehicle paint + grime, building facades,
// and the battlefield ground (roads + mud from the live tactical state).
import * as THREE from "./vendor/three.module.min.js";
import { mulberry32, camoFor, insigniaFor } from "./characters.js";

function cnv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function toTex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function dataTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// --- Camouflage fabric: albedo + roughness + weave bump ---
export function camoMaps(faction, seed = 7, size = 256) {
  const pal = camoFor(faction);
  const rng = mulberry32(seed * 7919 + 13);
  const alb = cnv(size, size), rgh = cnv(size, size), bmp = cnv(size, size);
  const a = alb.getContext("2d"), r = rgh.getContext("2d"), b = bmp.getContext("2d");
  a.fillStyle = pal.base; a.fillRect(0, 0, size, size);
  r.fillStyle = "#c8c8c8"; r.fillRect(0, 0, size, size);       // fabric: mostly rough
  b.fillStyle = "#808080"; b.fillRect(0, 0, size, size);
  const blob = (ctx, color) => {
    ctx.fillStyle = color;
    const base = (rng() - 0.5) * 10;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const rad = (14 + rng() * 30) * (1 + Math.sin(ang * 3 + base) * 0.35);
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  };
  if (pal.style === "digital") {
    const cell = 8;
    for (let i = 0; i < 900; i++) {
      const x = Math.floor(rng() * (size / cell)) * cell, y = Math.floor(rng() * (size / cell)) * cell;
      a.fillStyle = pal.blobs[Math.floor(rng() * pal.blobs.length)];
      a.fillRect(x, y, cell, cell);
      if (rng() < 0.4) { a.fillRect(x + cell, y, cell, cell); }
      if (rng() < 0.25) { a.fillRect(x, y + cell, cell, cell); }
    }
  } else {
    for (let i = 0; i < 130; i++) {
      const col = pal.blobs[Math.floor(rng() * pal.blobs.length)];
      a.save(); a.translate(rng() * size, rng() * size); a.rotate(rng() * 6.28);
      blob(a, col);
      a.fillStyle = col; a.globalAlpha = 0.85; a.fillRect(-14, -3, 28, 6); // torn streaks
      a.restore();
    }
  }
  // fabric weave into bump + slight roughness variation + worn patches
  b.globalAlpha = 0.5;
  for (let y = 0; y < size; y += 2) { b.fillStyle = (y / 2) % 2 ? "#6a6a6a" : "#969696"; b.fillRect(0, y, size, 1); }
  for (let x = 0; x < size; x += 2) { b.fillStyle = (x / 2) % 2 ? "rgba(90,90,90,0.5)" : "rgba(170,170,170,0.5)"; b.fillRect(x, 0, 1, size); }
  b.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { // sun-fade / scuff
    a.fillStyle = "rgba(255,255,255,0.05)"; a.beginPath(); a.arc(rng() * size, rng() * size, 6 + rng() * 22, 0, 7); a.fill();
    r.fillStyle = "rgba(90,90,90,0.25)"; r.beginPath(); r.arc(rng() * size, rng() * size, 6 + rng() * 18, 0, 7); r.fill();
  }
  for (let i = 0; i < 500; i++) { // fibre noise
    a.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.05)";
    a.fillRect(rng() * size, rng() * size, 2, 1);
  }
  const map = toTex(alb, [2, 2]), roughnessMap = dataTex(rgh), bumpMap = dataTex(bmp);
  roughnessMap.repeat.set(2, 2); bumpMap.repeat.set(2, 2);
  return { map, roughnessMap, bumpMap };
}

export function fabricMaterial(faction, seed, opts = {}) {
  const m = camoMaps(faction, seed, opts.size || 256);
  return new THREE.MeshStandardMaterial({
    map: m.map, roughnessMap: m.roughnessMap, bumpMap: m.bumpMap, bumpScale: 0.6,
    roughness: 1, metalness: 0, color: opts.tint || 0xffffff,
  });
}

// --- Skin: pore noise albedo (tint via material color multiplies) ---
export function skinMaterial(toneHex, seed = 3) {
  const c = cnv(256, 256); const x = c.getContext("2d"); const rng = mulberry32(seed * 31 + 7);
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { // pores
    x.fillStyle = rng() < 0.5 ? "rgba(120,70,50,0.10)" : "rgba(255,230,210,0.10)";
    x.fillRect(rng() * 256, rng() * 256, 1 + rng() * 1.6, 1 + rng() * 1.6);
  }
  for (let i = 0; i < 40; i++) { // fine wrinkles / variation blotches
    x.fillStyle = "rgba(140,85,60,0.05)"; x.beginPath(); x.arc(rng() * 256, rng() * 256, 4 + rng() * 14, 0, 7); x.fill();
  }
  const t = toTex(c, [1, 1]);
  const col = new THREE.Color(toneHex);
  return new THREE.MeshStandardMaterial({ map: t, color: col, roughness: 0.62, metalness: 0 });
}

// --- Chest patch cluster: flag, unit chevron, name tape, rank insignia ---
export function patchTexture({ faction = "lantern", rankIndex = 0, name = "", medic = false, mp = false } = {}) {
  const pal = camoFor(faction);
  const c = cnv(256, 128); const x = c.getContext("2d");
  x.fillStyle = "#2e3236"; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = "rgba(255,255,255,0.25)"; x.strokeRect(3, 3, 250, 122);
  // flag block (fictionalised faction colours, three bands)
  x.fillStyle = pal.accent; x.fillRect(12, 14, 44, 12);
  x.fillStyle = "#e8e4d8"; x.fillRect(12, 26, 44, 12);
  x.fillStyle = pal.blobs[2]; x.fillRect(12, 38, 44, 12);
  // unit chevron
  x.fillStyle = pal.accent;
  x.beginPath(); x.moveTo(70, 44); x.lineTo(92, 14); x.lineTo(114, 44); x.lineTo(104, 44); x.lineTo(92, 26); x.lineTo(80, 44); x.closePath(); x.fill();
  // name tape
  x.fillStyle = "#c9cdd2"; x.fillRect(130, 18, 114, 26);
  x.fillStyle = "#22252a"; x.font = "700 17px system-ui"; x.textAlign = "center";
  x.fillText((name || "—").slice(0, 12).toUpperCase(), 187, 37);
  // rank insignia
  const ins = insigniaFor(rankIndex);
  x.fillStyle = "#e8c85a"; x.strokeStyle = "#8a6d1f";
  if (ins.kind === "star") {
    for (let i = 0; i < ins.count; i++) drawStar(x, 130 + i * 34, 84, 13);
  } else if (ins.kind === "bar") {
    for (let i = 0; i < ins.count; i++) { x.save(); x.translate(140 + i * 26, 86); x.rotate(Math.PI / 4); x.fillRect(-8, -8, 16, 16); x.strokeRect(-8, -8, 16, 16); x.restore(); }
  } else if (ins.kind === "chevron") {
    x.strokeStyle = "#e8c85a"; x.lineWidth = 7;
    for (let i = 0; i < ins.count; i++) { x.beginPath(); x.moveTo(126, 76 + i * 14); x.lineTo(150, 92 + i * 14); x.lineTo(174, 76 + i * 14); x.stroke(); }
  }
  // role band
  x.fillStyle = medic ? "#e8e8e8" : mp ? "#20304a" : pal.accent;
  x.fillRect(12, 104, 232, 14);
  x.fillStyle = medic ? "#c22e2e" : "#ffffff"; x.font = "700 11px system-ui"; x.textAlign = "left";
  x.fillText(medic ? "+  MEDICAL" : mp ? "MP  MILITARY POLICE" : "", 18, 115);
  // stitching
  x.strokeStyle = "rgba(255,255,255,0.35)"; x.setLineDash([5, 4]); x.lineWidth = 2; x.strokeRect(7, 7, 242, 114);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function drawStar(x, cx, cy, r) {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
    const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
    i === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
  }
  x.closePath(); x.fill(); x.stroke();
}

// --- Vehicle paint with grime streaks ---
export function vehicleMaterial(faction, seed = 5) {
  const m = camoMaps(faction, seed, 256);
  const mat = new THREE.MeshStandardMaterial({ map: m.map, roughnessMap: m.roughnessMap, bumpMap: m.bumpMap, bumpScale: 0.3, roughness: 0.85, metalness: 0.25 });
  return mat;
}
export function metalMaterial(color = 0x4a4d4f, rough = 0.45) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.75 });
}
export function rubberMaterial() { return new THREE.MeshStandardMaterial({ color: 0x1d1f20, roughness: 0.95, metalness: 0 }); }
export function glassMaterial() { return new THREE.MeshStandardMaterial({ color: 0x8fb6c9, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.55 }); }

// --- Building facade (windows + grime; damaged variant with scorch/cracks) ---
export function facadeMaterial(seed = 1, damaged = false) {
  const rng = mulberry32(seed * 1013 + 5);
  const c = cnv(256, 256); const x = c.getContext("2d");
  const tones = ["#9a8f7d", "#8b8172", "#a59a88", "#7d7466"];
  x.fillStyle = tones[Math.floor(rng() * tones.length)]; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)"; x.fillRect(rng() * 256, rng() * 256, 3, 3); }
  const cols = 4, rows = 3;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = 18 + i * 60, wy = 24 + j * 76;
    x.fillStyle = "#262a2e"; x.fillRect(wx, wy, 36, 48);
    x.fillStyle = "#7d8b94"; x.fillRect(wx + 3, wy + 3, 30, 20);
    x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(wx + 3, wy + 3, 12, 20);
    x.strokeStyle = "rgba(0,0,0,0.4)"; x.strokeRect(wx, wy, 36, 48);
  }
  if (damaged) {
    const g = x.createRadialGradient(128, 150, 10, 128, 150, 120);
    g.addColorStop(0, "rgba(20,16,12,0.85)"); g.addColorStop(1, "rgba(20,16,12,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = "rgba(30,26,22,0.8)"; x.lineWidth = 2;
    for (let i = 0; i < 7; i++) { x.beginPath(); let px = 40 + rng() * 180, py = 30 + rng() * 60; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (rng() - 0.5) * 40; py += 18 + rng() * 26; x.lineTo(px, py); } x.stroke(); }
  }
  const t = toTex(c, [1, 1]);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0 });
}

// --- Battlefield ground: grass/dirt fields, roads, and the live mud patches ---
export function groundTexture({ mudPatches = [], roadSegs = [], weather = "Clear", seed = 11 } = {}) {
  const W = 1024, H = 1024;
  const c = cnv(W, H); const x = c.getContext("2d");
  const rng = mulberry32(seed * 57 + 3);
  // base: patchwork fields
  const fieldTones = weather === "Snow" ? ["#cfd4cc", "#bcc2b6", "#d8dcd2", "#aeb6a8"] : ["#6d7a52", "#7a8458", "#5f6d49", "#837653", "#6b7050"];
  for (let fy = 0; fy < 6; fy++) for (let fx = 0; fx < 6; fx++) {
    x.fillStyle = fieldTones[Math.floor(rng() * fieldTones.length)];
    x.fillRect((fx * W) / 6 - 4, (fy * H) / 6 - 4, W / 6 + 8, H / 6 + 8);
  }
  for (let i = 0; i < 9000; i++) { // grain
    x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,240,0.05)";
    x.fillRect(rng() * W, rng() * H, 2, 2);
  }
  const toU = (wx) => ((wx + 26.4) / 52.8) * W;   // world x -26.4..26.4 → u
  const toV = (wz) => ((wz + 14.85) / 29.7) * H;  // world z -14.85..14.85 → v
  // roads (2D coords 960x540 → world scale 0.055)
  x.strokeStyle = "#8d8578"; x.lineCap = "round";
  for (const sgt of roadSegs) {
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(toU((sgt.x1 - 480) * 0.055), toV((sgt.y1 - 270) * 0.055));
    x.lineTo(toU((sgt.x2 - 480) * 0.055), toV((sgt.y2 - 270) * 0.055));
    x.stroke();
    x.strokeStyle = "#7d7668"; x.lineWidth = 9; x.stroke();
    x.strokeStyle = "#8d8578"; x.lineWidth = 13;
  }
  // mud: dark, wet ellipses matching the physics patches exactly
  for (const m of mudPatches) {
    const cx = toU((m.x - 480) * 0.055), cy = toV((m.y - 270) * 0.055);
    const rx = (m.rx || 60) * 0.055 * (W / 52.8), ry = (m.ry || 40) * 0.055 * (H / 29.7);
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, "rgba(52,40,28,0.96)");
    g.addColorStop(0.7, "rgba(66,52,36,0.9)");
    g.addColorStop(1, "rgba(80,64,44,0.0)");
    x.fillStyle = g;
    x.save(); x.translate(cx, cy); x.scale(1, ry / Math.max(1, rx)); x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore();
    // churned tracks
    x.strokeStyle = "rgba(38,28,18,0.5)"; x.lineWidth = 3;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(cx + (rng() - 0.5) * rx, cy + (rng() - 0.5) * ry, 4 + rng() * 12, rng() * 3, rng() * 3 + 2); x.stroke(); }
  }
  if (weather === "Rain" || weather === "Storm") { // wet sheen darkening
    x.fillStyle = "rgba(30,34,30,0.18)"; x.fillRect(0, 0, W, H);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// --- Soft round sprite (smoke / dust / muzzle glow) ---
export function puffTexture(inner = "rgba(255,255,255,0.9)", outer = "rgba(255,255,255,0)") {
  const c = cnv(128, 128); const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- Ring marker texture for objective points ---
export function ringTexture(color = "#ffd166") {
  const c = cnv(256, 256); const x = c.getContext("2d");
  x.strokeStyle = color; x.lineWidth = 14;
  x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
  x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 5;
  x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
