// WORLD WAR 4: THE WAR — Babylon.js texture layer.
// Same procedural painters as the former Three.js layer (canvas-generated
// camo/skin/patches/facades/ground), wrapped as Babylon DynamicTextures
// feeding PBR materials. Authored PBR sets drop in via loadTextureSet-style
// files registered in src3d/manifest.js.
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { mulberry32, camoFor, insigniaFor } from "../characters.js";

function cnv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function dyn(scene, canvas, opts = {}) {
  const t = new DynamicTexture(opts.name || "dyn" + Math.floor(Math.random() * 1e9), { width: canvas.width, height: canvas.height }, scene, false);
  const ctx = t.getContext();
  ctx.drawImage(canvas, 0, 0);
  t.update();
  t.wrapU = t.wrapV = 1; // WRAP_ADDRESSING
  if (opts.srgb) t.colorSpace = 0; // see below: Babylon uses texture.isRGB? keep default sRGB handling in materials
  if (opts.repeat) { t.uScale = opts.repeat[0]; t.vScale = opts.repeat[1]; }
  return t;
}

// ---- canvas painters (engine-neutral) ----
export function camoCanvas(faction, seed = 7, size = 256) {
  const pal = camoFor(faction);
  const rng = mulberry32(seed * 7919 + 13);
  const alb = cnv(size, size), rgh = cnv(size, size), bmp = cnv(size, size);
  const a = alb.getContext("2d"), r = rgh.getContext("2d"), b = bmp.getContext("2d");
  a.fillStyle = pal.base; a.fillRect(0, 0, size, size);
  r.fillStyle = "#c8c8c8"; r.fillRect(0, 0, size, size);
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
      const gx = Math.floor(rng() * (size / cell)) * cell, gy = Math.floor(rng() * (size / cell)) * cell;
      a.fillStyle = pal.blobs[Math.floor(rng() * pal.blobs.length)];
      a.fillRect(gx, gy, cell, cell);
      if (rng() < 0.4) a.fillRect(gx + cell, gy, cell, cell);
      if (rng() < 0.25) a.fillRect(gx, gy + cell, cell, cell);
    }
  } else {
    for (let i = 0; i < 130; i++) {
      const col = pal.blobs[Math.floor(rng() * pal.blobs.length)];
      a.save(); a.translate(rng() * size, rng() * size); a.rotate(rng() * 6.28);
      blob(a, col);
      a.fillStyle = col; a.globalAlpha = 0.85; a.fillRect(-14, -3, 28, 6);
      a.restore();
    }
  }
  b.globalAlpha = 0.5;
  for (let y = 0; y < size; y += 2) { b.fillStyle = (y / 2) % 2 ? "#6a6a6a" : "#969696"; b.fillRect(0, y, size, 1); }
  for (let x = 0; x < size; x += 2) { b.fillStyle = (x / 2) % 2 ? "rgba(90,90,90,0.5)" : "rgba(170,170,170,0.5)"; b.fillRect(x, 0, 1, size); }
  b.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    a.fillStyle = "rgba(255,255,255,0.05)"; a.beginPath(); a.arc(rng() * size, rng() * size, 6 + rng() * 22, 0, 7); a.fill();
    r.fillStyle = "rgba(90,90,90,0.25)"; r.beginPath(); r.arc(rng() * size, rng() * size, 6 + rng() * 18, 0, 7); r.fill();
  }
  for (let i = 0; i < 500; i++) {
    a.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.05)";
    a.fillRect(rng() * size, rng() * size, 2, 1);
  }
  return { albedo: alb, roughness: rgh, bump: bmp };
}

export function skinCanvas(seed = 3) {
  const c = cnv(256, 256); const x = c.getContext("2d"); const rng = mulberry32(seed * 31 + 7);
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = rng() < 0.5 ? "rgba(120,70,50,0.10)" : "rgba(255,230,210,0.10)";
    x.fillRect(rng() * 256, rng() * 256, 1 + rng() * 1.6, 1 + rng() * 1.6);
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = "rgba(140,85,60,0.05)"; x.beginPath(); x.arc(rng() * 256, rng() * 256, 4 + rng() * 14, 0, 7); x.fill();
  }
  return c;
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
export function patchCanvas({ faction = "lantern", rankIndex = 0, name = "", medic = false, mp = false } = {}) {
  const pal = camoFor(faction);
  const c = cnv(256, 128); const x = c.getContext("2d");
  x.fillStyle = "#2e3236"; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = "rgba(255,255,255,0.25)"; x.strokeRect(3, 3, 250, 122);
  x.fillStyle = pal.accent; x.fillRect(12, 14, 44, 12);
  x.fillStyle = "#e8e4d8"; x.fillRect(12, 26, 44, 12);
  x.fillStyle = pal.blobs[2]; x.fillRect(12, 38, 44, 12);
  x.fillStyle = pal.accent;
  x.beginPath(); x.moveTo(70, 44); x.lineTo(92, 14); x.lineTo(114, 44); x.lineTo(104, 44); x.lineTo(92, 26); x.lineTo(80, 44); x.closePath(); x.fill();
  x.fillStyle = "#c9cdd2"; x.fillRect(130, 18, 114, 26);
  x.fillStyle = "#22252a"; x.font = "700 17px system-ui"; x.textAlign = "center";
  x.fillText((name || "—").slice(0, 12).toUpperCase(), 187, 37);
  const ins = insigniaFor(rankIndex);
  x.fillStyle = "#e8c85a"; x.strokeStyle = "#8a6d1f";
  if (ins.kind === "star") for (let i = 0; i < ins.count; i++) drawStar(x, 130 + i * 34, 84, 13);
  else if (ins.kind === "bar") for (let i = 0; i < ins.count; i++) { x.save(); x.translate(140 + i * 26, 86); x.rotate(Math.PI / 4); x.fillRect(-8, -8, 16, 16); x.strokeRect(-8, -8, 16, 16); x.restore(); }
  else if (ins.kind === "chevron") {
    x.strokeStyle = "#e8c85a"; x.lineWidth = 7;
    for (let i = 0; i < ins.count; i++) { x.beginPath(); x.moveTo(126, 76 + i * 14); x.lineTo(150, 92 + i * 14); x.lineTo(174, 76 + i * 14); x.stroke(); }
  }
  x.fillStyle = medic ? "#e8e8e8" : mp ? "#20304a" : pal.accent;
  x.fillRect(12, 104, 232, 14);
  x.fillStyle = medic ? "#c22e2e" : "#ffffff"; x.font = "700 11px system-ui"; x.textAlign = "left";
  x.fillText(medic ? "+  MEDICAL" : mp ? "MP  MILITARY POLICE" : "", 18, 115);
  x.strokeStyle = "rgba(255,255,255,0.35)"; x.setLineDash([5, 4]); x.lineWidth = 2; x.strokeRect(7, 7, 242, 114);
  return c;
}

export function facadeCanvas(seed = 1, damaged = false) {
  const rng = mulberry32(seed * 1013 + 5);
  const c = cnv(256, 256); const x = c.getContext("2d");
  const tones = ["#9a8f7d", "#8b8172", "#a59a88", "#7d7466"];
  x.fillStyle = tones[Math.floor(rng() * tones.length)]; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)"; x.fillRect(rng() * 256, rng() * 256, 3, 3); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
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
  return c;
}

export function groundCanvas({ mudPatches = [], roadSegs = [], weather = "Clear", seed = 11 } = {}) {
  const W = 1024, H = 1024;
  const c = cnv(W, H); const x = c.getContext("2d");
  const rng = mulberry32(seed * 57 + 3);
  const fieldTones = weather === "Snow" ? ["#cfd4cc", "#bcc2b6", "#d8dcd2", "#aeb6a8"] : ["#6d7a52", "#7a8458", "#5f6d49", "#837653", "#6b7050"];
  for (let fy = 0; fy < 6; fy++) for (let fx = 0; fx < 6; fx++) {
    x.fillStyle = fieldTones[Math.floor(rng() * fieldTones.length)];
    x.fillRect((fx * W) / 6 - 4, (fy * H) / 6 - 4, W / 6 + 8, H / 6 + 8);
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,240,0.05)";
    x.fillRect(rng() * W, rng() * H, 2, 2);
  }
  const toU = (wx) => ((wx + 26.4) / 52.8) * W;
  const toV = (wz) => ((wz + 14.85) / 29.7) * H;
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
  for (const m of mudPatches) {
    const cx = toU((m.x - 480) * 0.055), cy = toV((m.y - 270) * 0.055);
    const rx = (m.rx || 60) * 0.055 * (W / 52.8), ry = (m.ry || 40) * 0.055 * (H / 29.7);
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, "rgba(52,40,28,0.96)");
    g.addColorStop(0.7, "rgba(66,52,36,0.9)");
    g.addColorStop(1, "rgba(80,64,44,0.0)");
    x.fillStyle = g;
    x.save(); x.translate(cx, cy); x.scale(1, ry / Math.max(1, rx)); x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore();
    x.strokeStyle = "rgba(38,28,18,0.5)"; x.lineWidth = 3;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(cx + (rng() - 0.5) * rx, cy + (rng() - 0.5) * ry, 4 + rng() * 12, rng() * 3, rng() * 3 + 2); x.stroke(); }
  }
  if (weather === "Rain" || weather === "Storm") { x.fillStyle = "rgba(30,34,30,0.18)"; x.fillRect(0, 0, W, H); }
  return c;
}

export function puffCanvas(inner = "rgba(255,255,255,0.9)", outer = "rgba(255,255,255,0)") {
  const c = cnv(128, 128); const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}
export function ringCanvas(color = "#ffd166") {
  const c = cnv(256, 256); const x = c.getContext("2d");
  x.strokeStyle = color; x.lineWidth = 14;
  x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
  x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 5;
  x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
  return c;
}

// ---- Babylon material factories ----
let _matSeq = 0;
export function camoMaterial(scene, faction, seed = 7, opts = {}) {
  const maps = camoCanvas(faction, seed, opts.size || 256);
  const mat = new PBRMaterial("camo" + (_matSeq++), scene);
  mat.albedoTexture = dyn(scene, maps.albedo, { repeat: [2, 2] });
  mat.roughnessTexture = dyn(scene, maps.roughness, { repeat: [2, 2] });
  mat.bumpTexture = dyn(scene, maps.bump, { repeat: [2, 2] });
  mat.bumpTexture.level = 0.6;
  mat.roughness = 1; mat.metallic = 0;
  mat.albedoColor = opts.tint ? Color3.FromHexString(opts.tint) : Color3.White();
  return mat;
}
export function sharedCamoMaps(scene, faction, seed, size = 256) {
  const maps = camoCanvas(faction, seed, size);
  return {
    albedo: dyn(scene, maps.albedo, { repeat: [2, 2] }),
    roughness: dyn(scene, maps.roughness, { repeat: [2, 2] }),
    bump: dyn(scene, maps.bump, { repeat: [2, 2] }),
  };
}
export function clonedCamoMaterial(scene, sharedMaps) {
  const mat = new PBRMaterial("camoInst" + (_matSeq++), scene);
  mat.albedoTexture = sharedMaps.albedo;
  mat.roughnessTexture = sharedMaps.roughness;
  mat.bumpTexture = sharedMaps.bump;
  mat.bumpTexture.level = 0.6;
  mat.roughness = 1; mat.metallic = 0;
  return mat;
}
export function skinMaterialB(scene, toneHex, seed = 3) {
  const mat = new PBRMaterial("skin" + (_matSeq++), scene);
  mat.albedoTexture = dyn(scene, skinCanvas(seed));
  mat.albedoColor = Color3.FromHexString(toneHex);
  mat.roughness = 0.62; mat.metallic = 0;
  return mat;
}
export function patchMaterial(scene, opts) {
  const mat = new StandardMaterial("patch" + (_matSeq++), scene);
  mat.diffuseTexture = dyn(scene, patchCanvas(opts));
  mat.specularColor = Color3.Black();
  mat.roughness = 0.9;
  return mat;
}
export function facadeMaterialB(scene, seed = 1, damaged = false) {
  const mat = new PBRMaterial("facade" + (_matSeq++), scene);
  mat.albedoTexture = dyn(scene, facadeCanvas(seed, damaged));
  mat.roughness = 0.92; mat.metallic = 0;
  return mat;
}
export function groundMaterialB(scene, opts) {
  const mat = new PBRMaterial("ground" + (_matSeq++), scene);
  mat.albedoTexture = dyn(scene, groundCanvas(opts));
  mat.roughness = 0.94; mat.metallic = 0;
  return mat;
}
export function vehicleCamoMaterial(scene, faction, seed = 5) {
  const m = camoMaterial(scene, faction, seed);
  m.roughness = 0.85; m.metallic = 0.25; m.bumpTexture.level = 0.3;
  return m;
}
export function metalMaterialB(scene, hex = "#7a7d7f", rough = 0.45) {
  const mat = new PBRMaterial("metal" + (_matSeq++), scene);
  mat.albedoColor = Color3.FromHexString(hex); mat.roughness = rough; mat.metallic = 0.75;
  return mat;
}
export function rubberMaterialB(scene) {
  const mat = new PBRMaterial("rubber" + (_matSeq++), scene);
  mat.albedoColor = Color3.FromHexString("#1d1f20"); mat.roughness = 0.95; mat.metallic = 0;
  return mat;
}
export function glassMaterialB(scene) {
  const mat = new PBRMaterial("glass" + (_matSeq++), scene);
  mat.albedoColor = Color3.FromHexString("#8fb6c9"); mat.roughness = 0.12; mat.metallic = 0.1;
  mat.alpha = 0.55;
  return mat;
}
export function plainMaterial(scene, hex, rough = 0.9, metallic = 0) {
  const mat = new PBRMaterial("plain" + (_matSeq++), scene);
  mat.albedoColor = Color3.FromHexString(hex); mat.roughness = rough; mat.metallic = metallic;
  return mat;
}
