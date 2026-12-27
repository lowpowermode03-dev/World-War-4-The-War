// WORLD WAR 4: THE WAR — Babylon.js soldier rig (migrated from the Three.js rig).
// Identical pose mathematics (verified sign conventions by headless probe):
// skeletal hierarchy, two-bone IK weapon grips, fingered hands, facial
// features/expressions, role kit, gait locked to ground speed, hero/full/low
// detail tiers, secondary-motion springs, mud/wet weathering.
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3, Quaternion, Matrix } from "@babylonjs/core/Maths/index";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { ROLE_GEAR, solveTwoBoneIK, gaitAmplitudes, Spring } from "../characters.js";
import { camoMaterial, skinMaterialB, patchMaterial, metalMaterialB, rubberMaterialB, plainMaterial } from "./texturesB.js";

let _seq = 0;
const nm = (p) => p + (_seq++);
function tn(scene, name, parent, x = 0, y = 0, z = 0) {
  const n = new TransformNode(nm(name), scene);
  if (parent) n.parent = parent;
  n.position.set(x, y, z);
  return n;
}
function box(scene, w, h, d, mat, parent, x = 0, y = 0, z = 0, casters) {
  const m = MeshBuilder.CreateBox(nm("bx"), { width: w, height: h, depth: d }, scene);
  m.material = mat; m.parent = parent; m.position.set(x, y, z);
  if (casters) casters.push(m);
  return m;
}
function limb(scene, r, len, mat, parent, casters) {
  const m = MeshBuilder.CreateCapsule(nm("limb"), { radius: r, height: Math.max(0.02, len), tessellation: 10 }, scene);
  m.material = mat; m.parent = parent; m.position.set(0, -len / 2, 0);
  if (casters) casters.push(m);
  return m;
}
function catmull(points, samples) {
  const out = [];
  const P = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const n = Math.max(2, Math.round(samples / (points.length - 1)));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push(new Vector3(
        0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
      ));
    }
  }
  out.push(points[points.length - 1].clone());
  return out;
}

// ---------- weapon view-models ----------
export function buildWeaponModel(scene, kind, mats, casters) {
  const g = new TransformNode(nm("weapon"), scene);
  const dark = mats.dark, glow = mats.glow;
  const add = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.parent = g; m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (casters) casters.push(m); return m; };
  const bx = (w, h, d) => MeshBuilder.CreateBox(nm("wb"), { width: w, height: h, depth: d }, scene);
  const cyl = (r, len) => { const m = MeshBuilder.CreateCylinder(nm("wc"), { diameter: r * 2, height: len, tessellation: 10 }, scene); m.material = dark; return m; };
  const gripR = new TransformNode(nm("gripR"), scene); gripR.parent = g;
  const gripL = new TransformNode(nm("gripL"), scene); gripL.parent = g;
  const muzzle = new TransformNode(nm("muzzle"), scene); muzzle.parent = g;
  if (kind === "pistol") {
    add(bx(0.035, 0.05, 0.19), 0, 0, 0.02).material = dark;
    add(bx(0.03, 0.09, 0.045), 0, -0.06, -0.05, 0.35).material = dark;
    gripR.position.set(0, -0.05, -0.04); muzzle.position.set(0, 0.005, 0.13);
  } else if (kind === "marksman") {
    add(bx(0.045, 0.065, 0.62), 0, 0, 0.05).material = dark;
    add(cyl(0.011, 0.34), 0, 0.01, 0.48, Math.PI / 2);
    add(bx(0.035, 0.05, 0.2), 0, -0.05, -0.3, 0.18).material = dark;
    add(cyl(0.022, 0.16), 0, 0.07, 0.08, Math.PI / 2);
    add(bx(0.03, 0.11, 0.06), 0, -0.085, 0.1, 0.25).material = dark;
    gripR.position.set(0, -0.055, -0.18); gripL.position.set(0, -0.04, 0.34); muzzle.position.set(0, 0.01, 0.66);
  } else if (kind === "mg") {
    add(bx(0.06, 0.09, 0.72), 0, 0, 0.04).material = dark;
    add(cyl(0.016, 0.3), 0, 0.015, 0.52, Math.PI / 2);
    add(bx(0.09, 0.13, 0.16), -0.07, -0.03, 0.12).material = dark;
    add(bx(0.04, 0.07, 0.24), 0, -0.05, -0.32, 0.15).material = dark;
    const ring = MeshBuilder.CreateTorus(nm("wring"), { diameter: 0.09, thickness: 0.016, tessellation: 14 }, scene);
    ring.material = glow; add(ring, 0, 0.015, 0.68);
    gripR.position.set(0, -0.06, -0.2); gripL.position.set(0, -0.05, 0.3); muzzle.position.set(0, 0.015, 0.69);
  } else if (kind === "shotgun") {
    add(bx(0.05, 0.07, 0.66), 0, 0, 0.04).material = dark;
    add(cyl(0.017, 0.3), 0, 0.012, 0.5, Math.PI / 2);
    add(bx(0.045, 0.05, 0.16), 0, -0.02, 0.3).material = dark;
    add(bx(0.035, 0.09, 0.05), 0, -0.06, -0.05, 0.3).material = dark;
    gripR.position.set(0, -0.055, -0.04); gripL.position.set(0, -0.04, 0.3); muzzle.position.set(0, 0.012, 0.66);
  } else if (kind === "antitank") {
    add(cyl(0.048, 0.95), 0, 0, 0.12, Math.PI / 2);
    const collar = MeshBuilder.CreateCylinder(nm("wcollar"), { diameter: 0.116, height: 0.06, tessellation: 12 }, scene);
    collar.material = glow; add(collar, 0, 0, 0.58, Math.PI / 2);
    add(bx(0.035, 0.08, 0.05), 0, -0.07, -0.08, 0.3).material = dark;
    add(bx(0.04, 0.05, 0.12), 0, 0.06, 0.18).material = dark;
    gripR.position.set(0, -0.07, -0.08); gripL.position.set(0, -0.055, 0.34); muzzle.position.set(0, 0, 0.62);
  } else {
    add(bx(0.045, 0.07, 0.56), 0, 0, 0.03).material = dark;
    add(cyl(0.012, 0.24), 0, 0.012, 0.42, Math.PI / 2);
    add(bx(0.035, 0.06, 0.2), 0, -0.045, -0.28, 0.16).material = dark;
    add(bx(0.03, 0.1, 0.055), 0, -0.08, 0.08, 0.28).material = dark;
    add(bx(0.02, 0.035, 0.05), 0, 0.055, 0.2).material = dark;
    gripR.position.set(0, -0.05, -0.14); gripL.position.set(0, -0.045, 0.24); muzzle.position.set(0, 0.012, 0.55);
  }
  const ring = MeshBuilder.CreateTorus(nm("emring"), { diameter: 0.04, thickness: 0.012, tessellation: 14 }, scene);
  ring.material = glow; ring.parent = g; ring.position.copyFrom(muzzle.position);
  return { group: g, gripR, gripL, muzzle };
}

// ---------- fingered hand ----------
function buildHand(scene, side, gloveMat, detail, casters) {
  const hand = new TransformNode(nm("hand"), scene);
  box(scene, 0.048, 0.085, 0.026, gloveMat, hand, 0, -0.045, 0, casters);
  if (detail === "low") {
    box(scene, 0.046, 0.055, 0.024, gloveMat, hand, 0, -0.11, 0.002, casters);
    const th = tn(scene, "thumb", hand, (side === "L" ? -1 : 1) * 0.03, -0.07, 0.008);
    th.rotation.z = (side === "L" ? 1 : -1) * 0.5;
    box(scene, 0.016, 0.04, 0.016, gloveMat, th, 0, -0.018, 0, casters);
    return { group: hand, fingers: [{ j1: th, j2: th, thumb: true }] };
  }
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.0125;
    const len = [0.05, 0.06, 0.055, 0.042][i];
    const f1 = tn(scene, "f1", hand, fx, -0.088, 0.004);
    box(scene, 0.011, len * 0.55, 0.012, gloveMat, f1, 0, -len * 0.27, 0, casters);
    const f2 = tn(scene, "f2", f1, 0, -len * 0.55, 0);
    box(scene, 0.01, len * 0.45, 0.011, gloveMat, f2, 0, -len * 0.22, 0, casters);
    fingers.push({ j1: f1, j2: f2, base: len });
  }
  const sgn = side === "L" ? 1 : -1;
  const thumb = tn(scene, "thumb", hand, sgn * -0.028, -0.045, 0.01);
  thumb.rotation.z = sgn * 0.65;
  box(scene, 0.013, 0.045, 0.013, gloveMat, thumb, 0, -0.022, 0, casters);
  const thumb2 = tn(scene, "thumb2", thumb, 0, -0.045, 0);
  box(scene, 0.012, 0.04, 0.012, gloveMat, thumb2, 0, -0.02, 0, casters);
  fingers.push({ j1: thumb, j2: thumb2, base: 0.085, thumb: true });
  return { group: hand, fingers };
}

// ---------- the soldier rig ----------
export function buildSoldier(scene, spec, shared) {
  const H = spec.height, bulk = spec.bulk;
  const gear = ROLE_GEAR[spec.role] || ROLE_GEAR.infantry;
  const detail = spec.detail || "full";
  const hero = detail === "hero";
  const casters = [];
  const uniMat = hero ? camoMaterial(scene, spec.faction, spec.seed, { size: 512 }) : shared.uniform(spec.faction, spec.seed);
  const darkMat = plainMaterial(scene, "#33382f", 0.9);
  const skinMat = skinMaterialB(scene, spec.skinTone, spec.faceSeed % 1000);
  const gloveMat = plainMaterial(scene, "#3c4034", 0.95);
  const bootMat = rubberMaterialB(scene);
  const hairMat = plainMaterial(scene, spec.hairColor, 0.85);
  const eyeMat = plainMaterial(scene, "#1a1410", 0.35);
  const mats = {
    dark: metalMaterialB(scene, "#2c2f33", 0.5),
    glow: (() => { const m = plainMaterial(scene, "#ffb84d", 0.4); m.emissiveColor = Color3.FromHexString("#ff9a2e"); return m; })(),
  };

  const root = new TransformNode(nm("soldierRoot"), scene);
  const body = tn(scene, "body", root);
  const legLen = 0.49 * H, thighLen = 0.245 * H, shinLen = 0.245 * H;
  const hipY = 0.53 * H;
  const hips = tn(scene, "hips", body, 0, hipY, 0);
  const pelvis = box(scene, 0.19 * H * bulk * 0.62, 0.13 * H, 0.12 * H, uniMat, hips, 0, 0.01 * H, 0, casters);
  pelvis.name = nm("pelvis");
  box(scene, 0.2 * H * bulk * 0.62, 0.045 * H, 0.13 * H, darkMat, hips, 0, 0.075 * H, 0, casters); // belt

  const spine = tn(scene, "spine", hips, 0, 0.05 * H, 0);
  const chest = tn(scene, "chest", spine, 0, 0.14 * H, 0);
  const torso = MeshBuilder.CreateCylinder(nm("torso"), { diameterTop: 0.21 * H * bulk, diameterBottom: 0.17 * H * bulk, height: 0.3 * H, tessellation: 14 }, scene);
  torso.material = uniMat; torso.parent = chest; torso.position.set(0, 0.05 * H, 0); torso.scaling.set(1, 1, 0.72);
  casters.push(torso);
  const chestTopY = 0.2 * H;

  const pouches = [];
  if (gear.vest) {
    box(scene, 0.24 * H * bulk * 0.62, 0.2 * H, 0.17 * H, darkMat, chest, 0, 0.08 * H, 0.005 * H, casters);
    if (detail !== "low") {
      for (let i = 0; i < 3; i++) {
        const pg = tn(scene, "pouch", chest, (i - 1) * 0.055 * H, 0.02 * H, 0.095 * H);
        box(scene, 0.042 * H, 0.07 * H, 0.03 * H, uniMat, pg, 0, -0.035 * H, 0, casters);
        pouches.push(pg);
      }
      const patch = MeshBuilder.CreatePlane(nm("patch"), { width: 0.17 * H, height: 0.085 * H }, scene);
      patch.material = patchMaterial(scene, { faction: spec.faction, rankIndex: spec.rankIndex || 0, name: spec.callsign || "", medic: gear.medic, mp: gear.mp });
      patch.parent = chest; patch.position.set(0, 0.14 * H, 0.088 * H);
    }
    if (hero) {
      for (let row = 0; row < 3; row++) {
        box(scene, 0.15 * H, 0.012 * H, 0.006 * H, darkMat, chest, 0, (0.115 - row * 0.045) * H, 0.096 * H, casters);
        for (let li = 0; li < 6; li++) box(scene, 0.014 * H, 0.032 * H, 0.004 * H, darkMat, chest, (-0.0625 + li * 0.025) * H, (0.115 - row * 0.045) * H, 0.1 * H, casters);
      }
      for (const sx of [-1, 1]) box(scene, 0.03 * H, 0.13 * H, 0.1 * H, uniMat, chest, sx * 0.115 * H * bulk, 0.06 * H, 0, casters);
      const plateTop = box(scene, 0.17 * H, 0.05 * H, 0.02 * H, darkMat, chest, 0, 0.185 * H, 0.082 * H, casters);
      plateTop.rotation.x = 0.3;
    }
  }
  if (hero) {
    const collar = MeshBuilder.CreateTorus(nm("collar"), { diameter: 0.104 * H, thickness: 0.032 * H, tessellation: 18 }, scene);
    collar.material = uniMat; collar.parent = chest; collar.position.set(0, 0.2 * H, 0); collar.rotation.x = Math.PI / 2 - 0.25; casters.push(collar);
    const hem = MeshBuilder.CreateCylinder(nm("hem"), { diameterTop: 0.21 * H * bulk, diameterBottom: 0.25 * H * bulk, height: 0.07 * H, tessellation: 14, openEnded: true }, scene);
    hem.material = uniMat; hem.parent = hips; hem.position.set(0, -0.02 * H, 0); hem.scaling.set(1, 1, 0.74); casters.push(hem);
  }
  let pack = null, antenna = null;
  if (gear.pack) {
    pack = tn(scene, "pack", chest, 0, 0.1 * H, -0.11 * H);
    box(scene, 0.16 * H * bulk * 0.62, 0.22 * H, 0.09 * H, uniMat, pack, 0, -0.04 * H, 0, casters);
    const roll = MeshBuilder.CreateCylinder(nm("roll"), { diameter: 0.064 * H, height: 0.16 * H, tessellation: 8 }, scene);
    roll.material = darkMat; roll.parent = pack; roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.06 * H, 0); casters.push(roll);
  }
  if (gear.radio || gear.pack) {
    antenna = tn(scene, "antenna", chest, 0.08 * H, 0.14 * H, -0.1 * H);
    const rodLen = (gear.radio ? 0.62 : 0.4) * H;
    const rod = MeshBuilder.CreateCylinder(nm("antrod"), { diameterTop: 0.004, diameterBottom: 0.007, height: rodLen, tessellation: 5 }, scene);
    rod.material = darkMat; rod.parent = antenna; rod.position.set(0, rodLen / 2, 0); casters.push(rod);
  }
  const poncho = tn(scene, "poncho", chest, 0, 0.16 * H, -0.06 * H);
  const flapMat = plainMaterial(scene, "#4c5a44", 0.7);
  const flap = box(scene, 0.2 * H, 0.16 * H, 0.012, flapMat, poncho, 0, -0.08 * H, -0.05 * H, casters);
  flap.rotation.x = 0.25; poncho.isEnabled = false;

  if (hero) {
    const sp = MeshBuilder.CreatePlane(nm("sleevepatch"), { width: 0.075 * H, height: 0.04 * H }, scene);
    sp.material = patchMaterial(scene, { faction: spec.faction, rankIndex: -1 });
    sp.parent = chest; sp.position.set(0.118 * H * bulk + 0.052 * H * bulk, 0.17 * H - 0.09 * H, 0); sp.rotation.y = Math.PI / 2;
    if (gear.pack) {
      const curve = catmull([
        new Vector3(0.05 * H, 0.16 * H, -0.13 * H), new Vector3(-0.1 * H, 0.24 * H, -0.1 * H),
        new Vector3(-0.16 * H, 0.2 * H, 0.02 * H), new Vector3(-0.12 * H, 0.13 * H, 0.1 * H),
      ], 24);
      const tube = MeshBuilder.CreateTube(nm("hydro"), { path: curve, radius: 0.008 * H, tessellation: 16, cap: false }, scene);
      tube.material = darkMat; tube.parent = chest; casters.push(tube);
      const valve = MeshBuilder.CreateCylinder(nm("valve"), { diameter: 0.022 * H, height: 0.035 * H, tessellation: 8 }, scene);
      valve.material = darkMat; valve.parent = chest; valve.position.set(-0.12 * H, 0.13 * H, 0.11 * H); valve.rotation.x = 0.8;
    }
    if (gear.radio || gear.pack) {
      const a = new Vector3(0.09 * H, 0.12 * H, -0.04 * H), b = new Vector3(-0.13 * H, 0.185 * H, 0.03 * H);
      const axis = b.subtract(a); const len = axis.length(); axis.normalizeInPlace();
      const perp = Vector3.Cross(axis, Vector3.Up()).normalizeInPlace();
      const perp2 = Vector3.Cross(axis, perp).normalizeInPlace();
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const t = i / 44, ang = t * Math.PI * 2 * 12;
        pts.push(a.add(axis.scale(len * t)).add(perp.scale(Math.cos(ang) * 0.008 * H)).add(perp2.scale(Math.sin(ang) * 0.008 * H)));
      }
      const cord = MeshBuilder.CreateTube(nm("cord"), { path: pts, radius: 0.0032 * H, tessellation: 40, cap: false }, scene);
      cord.material = darkMat; cord.parent = chest;
      const mic = box(scene, 0.035 * H, 0.05 * H, 0.018 * H, darkMat, chest, b.x, b.y, b.z, casters);
      mic.rotation.x = -0.4;
    }
  }

  // neck + head + face
  const neck = tn(scene, "neck", chest, 0, chestTopY, 0);
  const neckM = MeshBuilder.CreateCylinder(nm("neckm"), { diameterTop: 0.064 * H, diameterBottom: 0.08 * H, height: 0.07 * H, tessellation: 10 }, scene);
  neckM.material = skinMat; neckM.parent = neck; neckM.position.set(0, 0.02 * H, 0); casters.push(neckM);
  const headG = tn(scene, "head", neck, 0, 0.085 * H, 0);
  const headR = 0.068 * H;
  const head = MeshBuilder.CreateSphere(nm("headm"), { diameter: headR * 2, segments: 20 }, scene);
  head.material = skinMat; head.parent = headG; head.scaling.set(0.92, 1.12, 0.98); casters.push(head);
  const face = {};
  const faceDetail = detail !== "low";
  for (const s of [-1, 1]) {
    const eye = MeshBuilder.CreateSphere(nm("eye"), { diameter: 0.027 * H, segments: 10 }, scene);
    eye.material = eyeMat; eye.parent = headG; eye.position.set(s * 0.037 * H, 0.008 * H, headR * 0.92); eye.scaling.set(1.25, 0.8, 0.5);
    face[s < 0 ? "eyeL" : "eyeR"] = eye;
    if (faceDetail) {
      const brow = box(scene, 0.032 * H, 0.007 * H, 0.006, hairMat, headG, s * 0.037 * H, 0.028 * H, headR * 0.95);
      face[s < 0 ? "browL" : "browR"] = brow;
      const ear = MeshBuilder.CreateSphere(nm("ear"), { diameter: 0.032 * H, segments: 8 }, scene);
      ear.material = skinMat; ear.parent = headG; ear.position.set(s * headR * 0.9, -0.002 * H, 0); ear.scaling.set(0.4, 0.8, 0.6);
      if (hero) {
        const iris = MeshBuilder.CreateDisc(nm("iris"), { radius: 0.0068 * H, tessellation: 10 }, scene);
        const im = new StandardMaterial(nm("irism"), scene);
        im.diffuseColor = Color3.FromHexString(spec.eyeColorHex || "#4a3220"); im.specularColor = Color3.Black();
        iris.material = im; iris.parent = headG; iris.position.set(s * 0.037 * H, 0.008 * H, headR * 0.985);
      }
    }
  }
  if (faceDetail) {
    const nose = MeshBuilder.CreateCylinder(nm("nose"), { diameterTop: 0.002, diameterBottom: 0.022 * H, height: 0.032 * H, tessellation: 8 }, scene);
    nose.material = skinMat; nose.parent = headG; nose.position.set(0, -0.016 * H, headR * 0.98); nose.rotation.x = Math.PI / 2 + 0.35;
    const mouthMat = plainMaterial(scene, "#7a4a3a", 0.6);
    const mouth = box(scene, 0.034 * H, 0.007 * H, 0.005, mouthMat, headG, 0, -0.052 * H, headR * 0.9);
    face.mouth = mouth;
    if (spec.scar) {
      const scar = box(scene, 0.005 * H, 0.045 * H, 0.003, plainMaterial(scene, "#e8b8a8", 0.7), headG, spec.scar.side * 0.045 * H, -spec.scar.y * H * 0.12, headR * 0.9);
      scar.rotation.z = spec.scar.side * 0.5;
    }
    if (spec.beard && spec.beard !== "none") {
      const beard = MeshBuilder.CreateSphere(nm("beard"), { diameter: headR * 2.08, segments: 14 }, scene);
      beard.material = hairMat; beard.parent = headG;
      beard.scaling.set(0.94, 1.1, 0.98); beard.position.set(0, -0.012 * H, 0.004 * H); beard.rotation.x = 0.32;
      if (spec.beard === "stubble") { beard.scaling.set(0.93, 0.92, 0.97); beard.material = plainMaterial(scene, spec.hairColor, 1); beard.material.alpha = 0.88; }
      if (spec.beard === "goatee") beard.scaling.set(0.6, 0.8, 0.9);
    }
  }
  if (hero && (gear.radio || gear.pack)) {
    const boom = MeshBuilder.CreateCylinder(nm("micboom"), { diameter: 0.007 * H, height: 0.11 * H, tessellation: 6 }, scene);
    boom.material = darkMat; boom.parent = headG; boom.position.set(-headR * 1.05, -0.045 * H, headR * 0.55); boom.rotation.z = 1.15; boom.rotation.x = -0.5;
    box(scene, 0.016 * H, 0.02 * H, 0.012 * H, darkMat, headG, -headR * 0.55, -0.055 * H, headR * 0.85);
  }
  if (gear.helmet) {
    const helm = MeshBuilder.CreateSphere(nm("helm"), { diameter: headR * 2.44, segments: 18, phiStart: 0, phiLength: Math.PI * 2, thetaStart: 0, thetaLength: Math.PI * 0.55 }, scene);
    helm.material = darkMat; helm.parent = headG; helm.scaling.set(0.98, 0.95, 1.08); helm.position.set(0, 0.018 * H, 0); casters.push(helm);
    const brim = MeshBuilder.CreateTorus(nm("brim"), { diameter: headR * 2.32, thickness: 0.016 * H, tessellation: 24 }, scene);
    brim.material = darkMat; brim.parent = headG; brim.rotation.x = Math.PI / 2; brim.position.set(0, 0.012 * H, 0); brim.scaling.set(0.98, 1.08, 1);
    if (hero) {
      box(scene, 0.035 * H, 0.03 * H, 0.03 * H, darkMat, headG, 0, 0.045 * H, headR * 1.18, casters);
      box(scene, 0.02 * H, 0.012 * H, 0.1 * H, darkMat, headG, 0, 0.05 * H, headR * 1.3, casters);
      for (const sx of [-1, 1]) {
        box(scene, 0.008 * H, 0.02 * H, 0.11 * H, darkMat, headG, sx * headR * 1.12, 0.005 * H, 0, casters);
        const strap = box(scene, 0.006 * H, 0.07 * H, 0.014 * H, darkMat, headG, sx * headR * 0.95, -0.055 * H, headR * 0.35, casters);
        strap.rotation.x = 0.25;
      }
      box(scene, 0.07 * H, 0.05 * H, 0.035 * H, darkMat, headG, 0, 0.03 * H, -headR * 1.12, casters);
    }
    if (gear.headset) {
      const band = MeshBuilder.CreateTorus(nm("band"), { diameter: headR * 2.48, thickness: 0.014 * H, tessellation: 20, arc: Math.PI }, scene);
      band.material = darkMat; band.parent = headG; band.position.set(0, 0.02 * H, 0);
      for (const s of [-1, 1]) {
        const cup = MeshBuilder.CreateCylinder(nm("cup"), { diameter: 0.056 * H, height: 0.02 * H, tessellation: 10 }, scene);
        cup.material = darkMat; cup.parent = headG; cup.rotation.z = Math.PI / 2; cup.position.set(s * headR * 1.18, 0.004 * H, 0);
      }
    }
  } else if (gear.cap) {
    const cap = MeshBuilder.CreateCylinder(nm("cap"), { diameterTop: headR * 2.1, diameterBottom: headR * 2.24, height: 0.045 * H, tessellation: 16 }, scene);
    cap.material = uniMat; cap.parent = headG; cap.position.set(0, 0.052 * H, 0); casters.push(cap);
    box(scene, 0.09 * H, 0.006, 0.05 * H, darkMat, headG, 0, 0.035 * H, headR * 1.15, casters);
  } else if (spec.hairStyle !== "bald") {
    const hair = MeshBuilder.CreateSphere(nm("hair"), { diameter: headR * 2.1, segments: 16, phiStart: 0, phiLength: Math.PI * 2, thetaStart: 0, thetaLength: Math.PI * (spec.hairStyle === "buzz" ? 0.42 : 0.55) }, scene);
    hair.material = hairMat; hair.parent = headG; hair.scaling.set(0.95, 1.08, 1.0); hair.position.set(0, 0.01 * H, 0); casters.push(hair);
    if (spec.hairStyle === "bun") { const bun = MeshBuilder.CreateSphere(nm("bun"), { diameter: 0.056 * H, segments: 10 }, scene); bun.material = hairMat; bun.parent = headG; bun.position.set(0, 0.055 * H, -headR * 0.85); }
    if (spec.hairStyle === "long") box(scene, 0.1 * H, 0.16 * H, 0.03 * H, hairMat, headG, 0, -0.07 * H, -headR * 0.92, casters);
  }
  if (gear.hood) {
    const hood = MeshBuilder.CreateSphere(nm("hood"), { diameter: headR * 2.6, segments: 14, phiStart: 0, phiLength: Math.PI * 2, thetaStart: 0, thetaLength: Math.PI * 0.7 }, scene);
    hood.material = uniMat; hood.parent = headG; hood.scaling.set(1, 1.15, 1.1); casters.push(hood);
  }

  const upperLen = 0.185 * H, foreLen = 0.16 * H;
  function buildArm(side) {
    const sgn = side === "L" ? 1 : -1;
    const shoulder = tn(scene, "shoulder" + side, chest, sgn * 0.118 * H * bulk, 0.17 * H, 0);
    const pad = MeshBuilder.CreateSphere(nm("shpad"), { diameter: 0.09 * H * bulk, segments: 12 }, scene);
    pad.material = uniMat; pad.parent = shoulder; casters.push(pad);
    limb(scene, 0.03 * H, upperLen, uniMat, shoulder, casters);
    const elbow = tn(scene, "elbow" + side, shoulder, 0, -upperLen, 0);
    limb(scene, 0.0245 * H, foreLen, uniMat, elbow, casters);
    const cuff = MeshBuilder.CreateCylinder(nm("cuff"), { diameterTop: 0.052 * H, diameterBottom: 0.056 * H, height: 0.03 * H, tessellation: 10 }, scene);
    cuff.material = darkMat; cuff.parent = elbow; cuff.position.set(0, -foreLen + 0.02 * H, 0);
    if (hero) box(scene, 0.05 * H, 0.07 * H, 0.025 * H, darkMat, elbow, 0, 0.01 * H, -0.032 * H, casters);
    const wrist = tn(scene, "wrist" + side, elbow, 0, -foreLen, 0);
    const hand = buildHand(scene, side, gloveMat, detail, casters);
    hand.group.parent = wrist;
    if (hero) {
      box(scene, 0.042, 0.05, 0.012, darkMat, hand.group, 0, -0.05, -0.02, casters);
      if (side === "L") {
        const watch = MeshBuilder.CreateCylinder(nm("watch"), { diameter: 0.052 * H, height: 0.014 * H, tessellation: 12 }, scene);
        watch.material = darkMat; watch.parent = wrist; watch.position.set(0, 0.015 * H, 0);
        const wface = MeshBuilder.CreateDisc(nm("watchface"), { radius: 0.016 * H, tessellation: 12 }, scene);
        const wm = new StandardMaterial(nm("watchm"), scene);
        wm.diffuseColor = Color3.FromHexString("#9fd8e8"); wm.emissiveColor = Color3.FromHexString("#2a5a66"); wm.specularColor = Color3.Black();
        wface.material = wm; wface.parent = wrist; wface.position.set(0, 0.015 * H, 0.027 * H);
      }
    }
    return { shoulder, elbow, wrist, hand, pos: shoulder.position.clone() };
  }
  const armL = buildArm("L"), armR = buildArm("R");

  function buildLeg(side) {
    const sgn = side === "L" ? 1 : -1;
    const hip = tn(scene, "hip" + side, hips, sgn * 0.052 * H * bulk, -0.02 * H, 0);
    limb(scene, 0.047 * H * bulk, thighLen, uniMat, hip, casters);
    const knee = tn(scene, "knee" + side, hip, 0, -thighLen, 0);
    limb(scene, 0.035 * H, shinLen, uniMat, knee, casters);
    if (detail !== "low") box(scene, 0.05 * H, 0.06 * H, 0.03 * H, darkMat, knee, 0, -0.02 * H, 0.035 * H, casters);
    const ankle = tn(scene, "ankle" + side, knee, 0, -shinLen, 0);
    box(scene, 0.055 * H, 0.05 * H, 0.14 * H, bootMat, ankle, 0, -0.028 * H, 0.03 * H, casters);
    box(scene, 0.055 * H, 0.035 * H, 0.05 * H, bootMat, ankle, 0, -0.036 * H, 0.105 * H, casters);
    if (hero) box(scene, 0.06 * H, 0.016 * H, 0.16 * H, plainMaterial(scene, "#14151a", 1), ankle, 0, -0.058 * H, 0.045 * H, casters);
    return { hip, knee, ankle };
  }
  const legL = buildLeg("L"), legR = buildLeg("R");

  const weaponKind = spec.weaponKind || "assault";
  const weapon = buildWeaponModel(scene, weaponKind, mats, casters);
  weapon.group.parent = chest;

  const rig = {
    spec, group: root, body, hips, spine, chest, neck, headG, face, armL, armR, legL, legR,
    sockets: { chest, back: pack || chest, head: headG, handR: armR.wrist, handL: armL.wrist, shoulderL: armL.shoulder, shoulderR: armR.shoulder },
    weapon, uniMat, pouches, pack, antenna, poncho, H, hipY, thighLen, shinLen, upperLen, foreLen,
    casters, mats,
    phase: 0, blinkT: 1 + Math.random() * 3, expr: 0,
    springs: { antennaX: new Spring(55, 5), antennaZ: new Spring(55, 5), pack: new Spring(38, 5.5), bodyPitch: new Spring(60, 7), bodyRoll: new Spring(60, 7) },
    muddy: 0, baseColor: Color3.White(),
  };
  rig.setWeapon = (kind) => {
    if (rig.spec.weaponKind === kind && rig.weapon) return;
    rig.spec.weaponKind = kind;
    rig.weapon.group.dispose();
    rig.weapon = buildWeaponModel(scene, kind, mats, casters);
    rig.weapon.group.parent = chest;
  };
  // arms always quaternion-driven (IK + hang share one representation)
  for (const a of [armL, armR]) {
    a.shoulder.rotationQuaternion = Quaternion.Identity();
    a.elbow.rotationQuaternion = Quaternion.Identity();
  }
  return rig;
}

const _down = new Vector3(0, -1, 0);
function quatFromTo(a, b) {
  const dot = Math.max(-1, Math.min(1, a.dot(b)));
  if (dot > 0.99999) return Quaternion.Identity();
  if (dot < -0.99999) {
    const axis = Math.abs(a.y) < 0.9 ? Vector3.Cross(a, Vector3.Up()).normalizeInPlace() : Vector3.Cross(a, Vector3.Right()).normalizeInPlace();
    return Quaternion.RotationAxis(axis, Math.PI);
  }
  const axis = Vector3.Cross(a, b).normalizeInPlace();
  return Quaternion.RotationAxis(axis, Math.acos(dot));
}
// Solve one arm onto a chest-local target with an elbow pole direction.
function solveArm(arm, shoulderPos, target, poleDir, L1, L2) {
  const toT = target.subtract(shoulderPos);
  let d = toT.length();
  const maxD = (L1 + L2) * 0.995;
  if (d > maxD) { toT.scaleInPlace(maxD / d); d = maxD; }
  if (d < 0.02) d = 0.02;
  const dir = toT.normalizeInPlace();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = poleDir.subtract(dir.scale(poleDir.dot(dir)));
  if (pole.lengthSquared() < 1e-6) pole.copyFromFloats(0, -1, 0);
  pole.normalizeInPlace();
  const elbowPos = shoulderPos.add(dir.scale(a)).add(pole.scale(h));
  const upperDir = elbowPos.subtract(shoulderPos).normalizeInPlace();
  arm.shoulder.rotationQuaternion = quatFromTo(_down, upperDir);
  const tgt = shoulderPos.add(toT.clone());
  const foreDir = tgt.subtract(elbowPos).normalizeInPlace();
  const foreQ = quatFromTo(_down, foreDir);
  arm.elbow.rotationQuaternion = arm.shoulder.rotationQuaternion.clone().invert().multiply(foreQ);
}

export function updateSoldier(rig, dt, m) {
  const H = rig.H;
  const speed = m.speed || 0;
  const mode = m.mode || (speed > 3.4 ? "run" : speed > 0.4 ? "walk" : "stand");
  const fatigue = m.fatigue ?? 0.3, wounded = m.wounded ?? 0;
  const load = 1 - fatigue * 0.18;
  const moving = mode === "walk" || mode === "run" || mode === "crawl";
  if (moving && speed > 0.05) {
    const legLen = rig.shinLen + rig.thighLen;
    const stride = Math.min(1.9, 0.55 + speed * 0.42) * (legLen / 0.85);
    rig.phase += (speed * dt / Math.max(0.3, stride)) * Math.PI * 2;
  }
  const ph = rig.phase;
  const amp = gaitAmplitudes(speed, load);
  const limp = wounded * 0.7;

  let bodyPitch = 0, hipsY = rig.hipY;
  const sink = m.sink || 0;
  if (mode === "crouch" || mode === "work") { hipsY -= 0.30 * H * 0.55; bodyPitch = 0.38; }
  else if (mode === "kneel") { hipsY -= 0.26 * H; bodyPitch = 0.22; }
  else if (mode === "crawl") { bodyPitch = -1.15; hipsY = 0.30 * H; }
  else if (mode === "prone") { bodyPitch = -Math.PI / 2 + 0.06; hipsY = 0.16 * H; }
  else if (mode === "seated") { hipsY -= 0.18 * H; }
  rig.body.rotation.set(bodyPitch, 0, 0);
  if (m.stumbleKick) { rig.springs.bodyPitch.kick(m.stumbleKick); rig.springs.bodyRoll.kick(m.stumbleKick * 0.6); }
  rig.springs.bodyPitch.setTarget(0); rig.springs.bodyRoll.setTarget(m.slip || 0);
  rig.hips.rotation.set(rig.springs.bodyPitch.update(dt) * 0.35, 0, rig.springs.bodyRoll.update(dt) * 0.3 + (moving ? Math.sin(ph) * amp.pelvisRoll : 0));
  hipsY += moving ? Math.abs(Math.sin(ph)) * amp.bob * -1 + amp.bob : 0;
  rig.hips.position.y = hipsY - sink;

  const aimBlend = m.aimBlend ?? 0;
  rig.spine.rotation.set((mode === "walk" || mode === "run" ? amp.lean : 0.03) + fatigue * 0.16 * rig.spec.posture + wounded * 0.22,
    (m.aimYawLocal || 0) * aimBlend * 0.5 + (moving ? Math.sin(ph) * 0.06 : 0), wounded * 0.1);

  const setLeg = (leg, phase, isLeft) => {
    let hipX = 0, kneeX = 0.04, ankleX = -0.02;
    const limpF = isLeft ? (1 - limp * 0.5) : 1;
    if (mode === "walk" || mode === "run") {
      const s = Math.sin(phase);
      hipX = -amp.thigh * s * limpF;
      kneeX = 0.08 + amp.kneeLift * Math.max(0, Math.sin(phase + 0.9)) * limpF;
      ankleX = -hipX * 0.35 - kneeX * 0.25 + 0.1;
    } else if (mode === "crouch" || mode === "work") {
      hipX = -1.05; kneeX = 1.65; ankleX = -0.62;
      if (mode === "work") { hipX = -0.9; kneeX = 1.4; ankleX = -0.5; }
    } else if (mode === "kneel") {
      if (isLeft) { hipX = -1.5; kneeX = 1.55; ankleX = -0.05; }
      else { hipX = -0.25; kneeX = 2.25; ankleX = -0.7; }
    } else if (mode === "crawl") {
      const s = Math.sin(phase);
      hipX = -0.5 + s * 0.35 * (isLeft ? 1 : -1);
      kneeX = 0.9 + Math.max(0, Math.cos(phase)) * 0.5 * (isLeft ? 1 : -1);
      ankleX = -0.4;
    } else if (mode === "prone") {
      hipX = isLeft ? 0.12 : -0.08; kneeX = 0.18; ankleX = -0.5;
    } else if (mode === "seated") {
      hipX = -1.5; kneeX = 1.45; ankleX = 0.05;
    } else {
      hipX = isLeft ? 0.06 : -0.05; kneeX = 0.05; ankleX = -0.02;
    }
    leg.hip.rotation.set(hipX, 0, (isLeft ? 1 : -1) * (0.03 + fatigue * 0.03));
    leg.knee.rotation.set(kneeX, 0, 0);
    leg.ankle.rotation.set(ankleX, 0, 0);
  };
  setLeg(rig.legL, ph, true);
  setLeg(rig.legR, ph + Math.PI, false);

  // weapon placement (carry → aim)
  const wp = rig.weapon.group;
  const chestTopY = 0.2 * H;
  const aimPos = new Vector3(-0.115 * H, chestTopY + 0.055 * H, 0.16 * H);
  const carryPos = new Vector3(-0.16 * H, 0.02 * H, 0.14 * H);
  wp.position.copyFromFloats(
    carryPos.x + (aimPos.x - carryPos.x) * aimBlend,
    carryPos.y + (aimPos.y - carryPos.y) * aimBlend,
    carryPos.z + (aimPos.z - carryPos.z) * aimBlend,
  );
  const pitch = (m.aimPitch || 0) * aimBlend + (1 - aimBlend) * 0.5;
  const yawW = (m.aimYawLocal || 0) * aimBlend * 0.4;
  wp.rotation.set(-pitch, yawW, aimBlend > 0.5 ? 0 : 0.18);

  // grips in chest space
  rig.chest.computeWorldMatrix(true);
  const invChest = Matrix.Invert(rig.chest.getWorldMatrix());
  const gripRc = rig.weapon.gripR.getAbsolutePosition().transformCoordinates(invChest);
  const gripLc = rig.weapon.gripL.getAbsolutePosition().transformCoordinates(invChest);

  const poleR = new Vector3(-0.35, -1, -0.45), poleL = new Vector3(0.5, -1, -0.35);
  const swing = Math.sin(ph) * amp.armSwing;
  const hangQ = (arm, sx, sz, ex) => {
    arm.shoulder.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, sx, sz);
    arm.elbow.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, ex, 0);
  };
  const hang = (arm, s) => {
    const side = arm === rig.armL ? 1 : -1;
    hangQ(arm, -s * 0.85, side * 0.12, 0.25 + s * 0.3);
    arm.wrist.rotation.set(0, 0, 0);
  };
  if (mode === "crawl") {
    const sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
    hangQ(rig.armL, -1.2 + sL * 0.5, 0.15, 0.5 + Math.max(0, -sL) * 0.6);
    hangQ(rig.armR, -1.2 + sR * 0.5, -0.15, 0.5 + Math.max(0, -sR) * 0.6);
  } else {
    solveArm(rig.armR, rig.armR.pos, gripRc, poleR, rig.upperLen, rig.foreLen);
    if (aimBlend > 0.4) solveArm(rig.armL, rig.armL.pos, gripLc, poleL, rig.upperLen, rig.foreLen);
    else hang(rig.armL, swing);
  }
  if (wounded > 0.45 && aimBlend < 0.4 && mode !== "crawl") {
    hangQ(rig.armL, -0.5, 0.55, 1.1);
  }
  if (mode === "work") hangQ(rig.armR, -0.85, -0.1, 0.3);
  if (mode === "seated") {
    hangQ(rig.armR, -0.55, -0.2, 0.7);
    hangQ(rig.armL, -0.55, 0.2, 0.7);
  }
  const curl = m.gripCurl ?? (aimBlend > 0.3 ? 0.85 : 0.55);
  for (const arm of [rig.armL, rig.armR]) {
    for (const f of arm.hand.fingers) {
      const c = f.thumb ? curl * 0.5 : curl;
      f.j1.rotation.x = -c * 0.95;
      f.j2.rotation.x = -c * 1.15;
    }
  }

  const lookYaw = Math.max(-1.1, Math.min(1.1, m.lookYaw ?? 0));
  const lookPitch = Math.max(-0.6, Math.min(0.7, m.lookPitch ?? 0));
  rig.neck.rotation.set(-lookPitch + fatigue * 0.1 + wounded * 0.18, lookYaw, 0);
  rig.blinkT -= dt;
  if (rig.blinkT <= 0) rig.blinkT = 1.8 + Math.random() * 3.4;
  const blink = rig.blinkT < 0.12 ? 0.12 : 1;
  if (rig.face.eyeL) rig.face.eyeL.scaling.set(1.25, 0.8 * blink, 0.5);
  if (rig.face.eyeR) rig.face.eyeR.scaling.set(1.25, 0.8 * blink, 0.5);
  const focus = aimBlend;
  if (rig.face.browL) rig.face.browL.rotation.z = 0.12 + focus * 0.3 + wounded * 0.15;
  if (rig.face.browR) rig.face.browR.rotation.z = -0.12 - focus * 0.3 - wounded * 0.15;
  if (rig.face.mouth) { rig.face.mouth.scaling.set(1 + wounded * 0.2, 1 - wounded * 0.45 - focus * 0.15, 1); }

  const bobV = moving ? Math.cos(ph) * speed * 0.12 : 0;
  rig.springs.antennaX.setTarget(Math.max(-0.5, Math.min(0.5, -bobV * 0.02 - (m.accelX || 0) * 0.004)));
  rig.springs.antennaZ.setTarget(Math.max(-0.5, Math.min(0.5, (m.accelZ || 0) * 0.004 + (m.slip || 0))));
  if (rig.antenna) rig.antenna.rotation.set(rig.springs.antennaX.update(dt), 0, rig.springs.antennaZ.update(dt));
  if (rig.pack) rig.pack.rotation.set(rig.springs.pack.update(dt) * 0.4 + (moving ? Math.abs(Math.sin(ph)) * 0.05 : fatigue * 0.08), 0, 0);
  rig.pouches.forEach((p, i) => { p.rotation.x = Math.sin(ph + i * 1.3) * (moving ? 0.08 : 0.01) + (m.slip || 0) * 0.3; });
  if (rig.poncho) {
    rig.poncho.isEnabled = (m.wet || 0) > 0.35;
    if (rig.poncho.isEnabled) rig.poncho.rotation.x = Math.sin(rig.phase * 2.2) * 0.12 + speed * 0.03 + (m.wind || 0) * 0.01;
  }

  const muddy = m.muddy ?? rig.muddy;
  rig.muddy = muddy;
  const wet = m.wet || 0;
  const mudCol = Color3.FromHexString("#8a7455");
  const shade = 1 - wet * 0.22;
  rig.uniMat.albedoColor = rig.baseColor.scale(mudCol.subtract(rig.baseColor).scale(Math.min(0.55, muddy * 0.55)).add(rig.baseColor)).scale(shade);
  rig.uniMat.roughness = 1 - wet * 0.45;
}
