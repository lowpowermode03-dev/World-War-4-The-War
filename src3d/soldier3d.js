// WORLD WAR 4: THE WAR — procedural 3D soldier rig.
// Full skeletal hierarchy (pelvis/spine/chest/neck/head, shoulders/elbows/
// wrists, hips/knees/ankles) with two-bone IK weapon grips, individually
// articulated fingers, facial features + expressions, per-role kit
// (helmet/cap/headset, vest + pouches, pack + sprung antenna, medic/MP
// bands), gait synced to ground speed (no foot-skating), crouch/crawl/
// prone/work/seated poses, wounded limp, and mud/wet uniform weathering.
import * as THREE from "./vendor/three.module.min.js";
import { makeSoldierSpec, ROLE_GEAR, solveTwoBoneIK, gaitAmplitudes, Spring } from "./characters.js";
import { fabricMaterial, skinMaterial, patchTexture, metalMaterial, rubberMaterial, glassMaterial } from "./textures.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GEO = {};
function geo(key, make) { return GEO[key] || (GEO[key] = make()); }
const capsule = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 3, 10);
function limb(r1, r2, len, mat) {
  const m = new THREE.Mesh(capsule((r1 + r2) / 2, len), mat);
  m.position.y = -len / 2; m.castShadow = true;
  return m;
}
function cyl2(rt, rb, h, mat, seg = 10) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = true; return m; }
function box(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; return m; }

// ---------- weapon view-models (structured low-poly, pulse-era fiction) ----------
export function buildWeaponModel(kind, mats) {
  const g = new THREE.Group();
  const dark = mats.dark, glow = mats.glow;
  const add = (geoM, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = geoM; m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const gripR = new THREE.Object3D(), gripL = new THREE.Object3D(), muzzle = new THREE.Object3D();
  if (kind === "pistol") {
    add(box(0.035, 0.05, 0.19, dark), 0, 0, 0.02);
    add(box(0.03, 0.09, 0.045, dark), 0, -0.06, -0.05, 0.35);
    gripR.position.set(0, -0.05, -0.04); gripL.position.set(0, -0.05, -0.05); muzzle.position.set(0, 0.005, 0.13);
  } else if (kind === "marksman") {
    add(box(0.045, 0.065, 0.62, dark), 0, 0, 0.05);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 8), dark), 0, 0.01, 0.48, Math.PI / 2);
    add(box(0.035, 0.05, 0.2, dark), 0, -0.05, -0.3, 0.18);
    const scope = add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), dark), 0, 0.07, 0.08, Math.PI / 2);
    scope.castShadow = true;
    add(box(0.03, 0.11, 0.06, dark), 0, -0.085, 0.1, 0.25);
    gripR.position.set(0, -0.055, -0.18); gripL.position.set(0, -0.04, 0.34); muzzle.position.set(0, 0.01, 0.66);
  } else if (kind === "mg") {
    add(box(0.06, 0.09, 0.72, dark), 0, 0, 0.04);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8), dark), 0, 0.015, 0.52, Math.PI / 2);
    add(box(0.09, 0.13, 0.16, dark), -0.07, -0.03, 0.12);
    add(box(0.04, 0.07, 0.24, dark), 0, -0.05, -0.32, 0.15);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14), glow), 0, 0.015, 0.68);
    gripR.position.set(0, -0.06, -0.2); gripL.position.set(0, -0.05, 0.3); muzzle.position.set(0, 0.015, 0.69);
  } else if (kind === "shotgun") {
    add(box(0.05, 0.07, 0.66, dark), 0, 0, 0.04);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.3, 8), dark), 0, 0.012, 0.5, Math.PI / 2);
    add(box(0.045, 0.05, 0.16, dark), 0, -0.02, 0.3);
    add(box(0.035, 0.09, 0.05, dark), 0, -0.06, -0.05, 0.3);
    gripR.position.set(0, -0.055, -0.04); gripL.position.set(0, -0.04, 0.3); muzzle.position.set(0, 0.012, 0.66);
  } else if (kind === "antitank") {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.95, 12), dark), 0, 0, 0.12, Math.PI / 2);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.06, 12), glow), 0, 0, 0.58, Math.PI / 2);
    add(box(0.035, 0.08, 0.05, dark), 0, -0.07, -0.08, 0.3);
    add(box(0.04, 0.05, 0.12, dark), 0, 0.06, 0.18);
    gripR.position.set(0, -0.07, -0.08); gripL.position.set(0, -0.055, 0.34); muzzle.position.set(0, 0, 0.62);
  } else { // assault (default)
    add(box(0.045, 0.07, 0.56, dark), 0, 0, 0.03);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), dark), 0, 0.012, 0.42, Math.PI / 2);
    add(box(0.035, 0.06, 0.2, dark), 0, -0.045, -0.28, 0.16);
    add(box(0.03, 0.1, 0.055, dark), 0, -0.08, 0.08, 0.28);
    add(box(0.02, 0.035, 0.05, dark), 0, 0.055, 0.2);
    gripR.position.set(0, -0.05, -0.14); gripL.position.set(0, -0.045, 0.24); muzzle.position.set(0, 0.012, 0.55);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), glow);
  ring.position.copy(muzzle.position); ring.rotation.x = 0; g.add(ring);
  g.add(gripR, gripL, muzzle);
  g.traverse((o) => { o.castShadow = true; });
  return { group: g, gripR, gripL, muzzle };
}

// ---------- fingered hand ----------
function buildHand(side, gloveMat, skinMat, detail = "full") {
  const hand = new THREE.Group();
  const palm = box(0.048, 0.085, 0.026, gloveMat); palm.position.y = -0.045; hand.add(palm);
  if (detail === "low") { // LOD mitten: palm + thumb lump + finger block
    const block = box(0.046, 0.055, 0.024, gloveMat); block.position.set(0, -0.11, 0.002); hand.add(block);
    const th = box(0.016, 0.04, 0.016, gloveMat); th.position.set((side === "L" ? -1 : 1) * 0.03, -0.07, 0.008); th.rotation.z = (side === "L" ? 1 : -1) * 0.5; hand.add(th);
    return { group: hand, fingers: [{ j1: th, j2: th, thumb: true }] };
  }
  const fingers = [];
  const sgn = side === "L" ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.0125 * (side === "L" ? 1 : 1);
    const len = [0.05, 0.06, 0.055, 0.042][i];
    const f1 = new THREE.Group(); f1.position.set(fx, -0.088, 0.004);
    const m1 = box(0.011, len * 0.55, 0.012, gloveMat); m1.position.y = -len * 0.27; f1.add(m1);
    const f2 = new THREE.Group(); f2.position.y = -len * 0.55;
    const m2 = box(0.01, len * 0.45, 0.011, gloveMat); m2.position.y = -len * 0.22; f2.add(m2);
    f1.add(f2); hand.add(f1);
    fingers.push({ j1: f1, j2: f2, base: len });
  }
  const thumb = new THREE.Group(); thumb.position.set(sgn * -0.028, -0.045, 0.01); thumb.rotation.z = sgn * 0.65;
  const tm = box(0.013, 0.045, 0.013, gloveMat); tm.position.y = -0.022; thumb.add(tm);
  const thumb2 = new THREE.Group(); thumb2.position.y = -0.045;
  const tm2 = box(0.012, 0.04, 0.012, gloveMat); tm2.position.y = -0.02; thumb2.add(tm2);
  thumb.add(thumb2); hand.add(thumb);
  fingers.push({ j1: thumb, j2: thumb2, base: 0.085, thumb: true });
  return { group: hand, fingers };
}

// ---------- the soldier rig ----------
export function buildSoldier(spec, sharedMats) {
  const H = spec.height, bulk = spec.bulk;
  const gear = ROLE_GEAR[spec.role] || ROLE_GEAR.infantry;
  const detail = spec.detail || "full";
  const hero = detail === "hero";
  const uniMat = hero ? fabricMaterial(spec.faction, spec.seed, { size: 512 }) : sharedMats.uniform(spec.faction, spec.seed);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x33382f, roughness: 0.9 });
  const skinMat = skinMaterial(spec.skinTone, spec.faceSeed % 1000);
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x3c4034, roughness: 0.95 });
  const bootMat = rubberMaterial();
  const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.hairColor), roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.35 });

  const mats = { dark: metalMaterial(0x2c2f33, 0.5), glow: new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9a2e, emissiveIntensity: 1.6, roughness: 0.4 }) };

  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legLen = 0.49 * H, thighLen = 0.245 * H, shinLen = 0.245 * H;
  const hipY = 0.53 * H;
  const hips = new THREE.Group(); hips.position.y = hipY; body.add(hips);
  const pelvis = box(0.19 * H * bulk * 0.62, 0.13 * H, 0.12 * H, uniMat); pelvis.position.y = 0.01 * H; hips.add(pelvis);
  // belt + pouches
  const belt = box(0.2 * H * bulk * 0.62, 0.045 * H, 0.13 * H, darkMat); belt.position.y = 0.075 * H; hips.add(belt);

  const spine = new THREE.Group(); spine.position.y = 0.05 * H; hips.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.14 * H; spine.add(chest);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * H * bulk, 0.085 * H * bulk, 0.3 * H, 14), uniMat);
  torso.scale.z = 0.72; torso.position.y = 0.05 * H; torso.castShadow = true; chest.add(torso);
  const chestTopY = 0.2 * H;

  // vest with pouches (spring-lagged secondary motion)
  const pouches = [];
  if (gear.vest) {
    const vest = box(0.24 * H * bulk * 0.62, 0.2 * H, 0.17 * H, darkMat);
    vest.position.set(0, 0.08 * H, 0.005 * H); chest.add(vest);
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.Group(); pg.position.set((i - 1) * 0.055 * H, 0.02 * H, 0.095 * H);
      const pm = box(0.042 * H, 0.07 * H, 0.03 * H, uniMat); pm.position.y = -0.035 * H; pg.add(pm);
      chest.add(pg); pouches.push(pg);
    }
    // chest patch cluster (flag/unit/name/rank)
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.17 * H, 0.085 * H),
      new THREE.MeshStandardMaterial({ map: patchTexture({ faction: spec.faction, rankIndex: spec.rankIndex || 0, name: spec.callsign || "", medic: gear.medic, mp: gear.mp }), roughness: 0.9 }));
    patch.position.set(0, 0.14 * H, 0.088 * H); chest.add(patch);
    if (hero) { // MOLLE webbing rows + cummerbund + plate bevel: layered carrier geometry
      for (let row = 0; row < 3; row++) {
        const rail = box(0.15 * H, 0.012 * H, 0.006 * H, darkMat);
        rail.position.set(0, (0.115 - row * 0.045) * H, 0.096 * H); chest.add(rail);
        for (let li = 0; li < 6; li++) {
          const loop = box(0.014 * H, 0.032 * H, 0.004 * H, darkMat);
          loop.position.set((-0.0625 + li * 0.025) * H, (0.115 - row * 0.045) * H, 0.1 * H); chest.add(loop);
        }
      }
      for (const sx of [-1, 1]) {
        const cumb = box(0.03 * H, 0.13 * H, 0.1 * H, uniMat);
        cumb.position.set(sx * 0.115 * H * bulk, 0.06 * H, 0); chest.add(cumb);
      }
      const plateTop = box(0.17 * H, 0.05 * H, 0.02 * H, darkMat);
      plateTop.position.set(0, 0.185 * H, 0.082 * H); plateTop.rotation.x = 0.3; chest.add(plateTop);
    }
  }
  if (hero) { // jacket collar + hem flare
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052 * H, 0.016 * H, 8, 18), uniMat);
    collar.rotation.x = Math.PI / 2 - 0.25; collar.position.y = 0.2 * H; collar.castShadow = true; chest.add(collar);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * H * bulk, 0.125 * H * bulk, 0.07 * H, 14, 1, true), uniMat);
    hem.scale.z = 0.74; hem.position.y = -0.02 * H; hem.castShadow = true; hips.add(hem);
  }
  // backpack + antenna (spring secondary motion)
  let pack = null, antenna = null;
  if (gear.pack) {
    pack = new THREE.Group(); pack.position.set(0, 0.1 * H, -0.11 * H);
    const pm = box(0.16 * H * bulk * 0.62, 0.22 * H, 0.09 * H, uniMat); pm.position.y = -0.04 * H; pack.add(pm);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * H, 0.032 * H, 0.16 * H, 8), darkMat);
    roll.rotation.z = Math.PI / 2; roll.position.y = 0.06 * H; roll.castShadow = true; pack.add(roll);
    chest.add(pack);
  }
  if (gear.radio || gear.pack) {
    antenna = new THREE.Group(); antenna.position.set(0.08 * H, 0.14 * H, -0.1 * H);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.002, (gear.radio ? 0.62 : 0.4) * H, 5), darkMat);
    rod.position.y = (gear.radio ? 0.31 : 0.2) * H; rod.castShadow = true; antenna.add(rod);
    chest.add(antenna);
  }
  // poncho flap (rain garment, flaps with wind/motion)
  const poncho = new THREE.Group(); poncho.position.set(0, 0.16 * H, -0.06 * H);
  const flap = box(0.2 * H, 0.16 * H, 0.012, new THREE.MeshStandardMaterial({ color: 0x4c5a44, roughness: 0.7, side: THREE.DoubleSide }));
  flap.position.set(0, -0.08 * H, -0.05 * H); flap.rotation.x = 0.25; poncho.add(flap); poncho.visible = false; chest.add(poncho);

  if (hero) {
    // subdued sleeve flag patch on the left upper arm
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.075 * H, 0.04 * H),
      new THREE.MeshStandardMaterial({ map: patchTexture({ faction: spec.faction, rankIndex: -1 }), roughness: 0.95 }));
    sp.position.set(0.052 * H * bulk, -0.09 * H, 0); sp.rotation.y = Math.PI / 2; chest.add(sp); sp.position.x += 0.118 * H * bulk; sp.position.y += 0.17 * H;
    // hydration tube: pack → over shoulder → chest clip
    if (gear.pack) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.05 * H, 0.16 * H, -0.13 * H), new THREE.Vector3(-0.1 * H, 0.24 * H, -0.1 * H),
        new THREE.Vector3(-0.16 * H, 0.2 * H, 0.02 * H), new THREE.Vector3(-0.12 * H, 0.13 * H, 0.1 * H),
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.008 * H, 6), darkMat);
      tube.castShadow = true; chest.add(tube);
      const valve = cyl2(0.011 * H, 0.011 * H, 0.035 * H, darkMat); valve.position.set(-0.12 * H, 0.13 * H, 0.11 * H); valve.rotation.x = 0.8; chest.add(valve);
    }
    // coiled radio cord + shoulder mic
    if (gear.radio || gear.pack) {
      const a = new THREE.Vector3(0.09 * H, 0.12 * H, -0.04 * H), b = new THREE.Vector3(-0.13 * H, 0.185 * H, 0.03 * H);
      const pts = []; const axis = b.clone().sub(a), len = axis.length(); axis.normalize();
      const perp = new THREE.Vector3(0, 1, 0).cross(axis).normalize(), perp2 = axis.clone().cross(perp).normalize();
      for (let i = 0; i <= 44; i++) {
        const t = i / 44, ang = t * Math.PI * 2 * 12;
        pts.push(a.clone().addScaledVector(axis, len * t).addScaledVector(perp, Math.cos(ang) * 0.008 * H).addScaledVector(perp2, Math.sin(ang) * 0.008 * H));
      }
      const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0032 * H, 5), darkMat);
      chest.add(cord);
      const mic = box(0.035 * H, 0.05 * H, 0.018 * H, darkMat); mic.position.copy(b); mic.rotation.x = -0.4; chest.add(mic);
    }
  }
  // neck + head + face
  const neck = new THREE.Group(); neck.position.y = chestTopY; chest.add(neck);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * H, 0.04 * H, 0.07 * H, 10), skinMat);
  neckM.position.y = 0.02 * H; neckM.castShadow = true; neck.add(neckM);
  const headG = new THREE.Group(); headG.position.y = 0.085 * H; neck.add(headG);
  const headR = 0.068 * H;
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 24, 18), skinMat);
  head.scale.set(0.92, 1.12, 0.98); head.castShadow = true; headG.add(head);
  const face = {};
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * H * 1.6, 10, 8), eyeMat);
    eye.position.set(s * 0.037 * H, 0.008 * H, headR * 0.92); eye.scale.set(1.25, 0.8, 0.5); headG.add(eye);
    if (hero) { // iris disc in front of the eye sphere
      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0068 * H, 10), new THREE.MeshStandardMaterial({ color: spec.eyeColor || 0x4a3220, roughness: 0.25 }));
      iris.position.set(s * 0.037 * H, 0.008 * H, headR * 0.985); headG.add(iris);
    }
    const brow = box(0.032 * H, 0.007 * H, 0.006, hairMat);
    brow.position.set(s * 0.037 * H, 0.028 * H, headR * 0.95); headG.add(brow);
    face[s < 0 ? "browL" : "browR"] = brow;
    face[s < 0 ? "eyeL" : "eyeR"] = eye;
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.016 * H, 8, 6), skinMat);
    ear.position.set(s * headR * 0.9, -0.002 * H, 0); ear.scale.set(0.4, 0.8, 0.6); headG.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.011 * H, 0.032 * H, 8), skinMat);
  nose.position.set(0, -0.016 * H, headR * 0.98); nose.rotation.x = Math.PI / 2 + 0.35; headG.add(nose);
  const mouth = box(0.034 * H, 0.007 * H, 0.005, new THREE.MeshStandardMaterial({ color: 0x7a4a3a, roughness: 0.6 }));
  mouth.position.set(0, -0.052 * H, headR * 0.9); headG.add(mouth);
  face.mouth = mouth;
  if (spec.scar) {
    const scar = box(0.005 * H, 0.045 * H, 0.003, new THREE.MeshStandardMaterial({ color: 0xe8b8a8, roughness: 0.7 }));
    scar.position.set(spec.scar.side * 0.045 * H, -spec.scar.y * H * 0.12, headR * 0.9);
    scar.rotation.z = spec.scar.side * 0.5; headG.add(scar);
  }
  if (spec.beard && spec.beard !== "none") {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.04, 16, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), hairMat);
    beard.scale.set(0.94, 1.1, 0.98); beard.position.set(0, -0.012 * H, 0.004 * H); beard.rotation.x = 0.32;
    if (spec.beard === "stubble") { beard.scale.set(0.93, 0.92, 0.97); beard.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.hairColor).multiplyScalar(0.85), roughness: 1, transparent: true, opacity: 0.88 }); }
    beard.material = hairMat; beard.castShadow = true; headG.add(beard);
    if (spec.beard === "goatee") beard.scale.set(0.6, 0.8, 0.9);
  }
  if (hero && (gear.radio || gear.pack)) { // mic boom to the mouth corner
    const boom = cyl2(0.0035 * H, 0.0035 * H, 0.11 * H, darkMat);
    boom.position.set(-headR * 1.05, -0.045 * H, headR * 0.55); boom.rotation.z = 1.15; boom.rotation.x = -0.5; headG.add(boom);
    const tip = box(0.016 * H, 0.02 * H, 0.012 * H, darkMat); tip.position.set(-headR * 0.55, -0.055 * H, headR * 0.85); headG.add(tip);
  }
  // headgear by role
  if (gear.helmet) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.22, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), darkMat);
    helm.scale.set(0.98, 0.95, 1.08); helm.position.y = 0.018 * H; helm.castShadow = true; headG.add(helm);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.16, 0.008 * H, 6, 24), darkMat);
    brim.rotation.x = Math.PI / 2; brim.position.y = 0.012 * H; brim.scale.set(0.98, 1.08, 1); headG.add(brim);
    if (hero) { // NVG mount, side rails, rear counterweight, chin strap
      const mount = box(0.035 * H, 0.03 * H, 0.03 * H, darkMat); mount.position.set(0, 0.045 * H, headR * 1.18); headG.add(mount);
      const nvgArm = box(0.02 * H, 0.012 * H, 0.1 * H, darkMat); nvgArm.position.set(0, 0.05 * H, headR * 1.3); headG.add(nvgArm);
      for (const sx of [-1, 1]) {
        const rail = box(0.008 * H, 0.02 * H, 0.11 * H, darkMat); rail.position.set(sx * headR * 1.12, 0.005 * H, 0); headG.add(rail);
        const strap = box(0.006 * H, 0.07 * H, 0.014 * H, darkMat); strap.position.set(sx * headR * 0.95, -0.055 * H, headR * 0.35); strap.rotation.x = 0.25; headG.add(strap);
      }
      const cw = box(0.07 * H, 0.05 * H, 0.035 * H, darkMat); cw.position.set(0, 0.03 * H, -headR * 1.12); headG.add(cw);
    }
    if (gear.headset) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.24, 0.007 * H, 6, 20, Math.PI), darkMat);
      band.position.y = 0.02 * H; headG.add(band);
      for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * H, 0.028 * H, 0.02 * H, 10), darkMat); cup.rotation.z = Math.PI / 2; cup.position.set(s * headR * 1.18, 0.004 * H, 0); headG.add(cup); }
    }
  } else if (gear.cap) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.05, headR * 1.12, 0.045 * H, 16), uniMat);
    cap.position.y = 0.052 * H; cap.castShadow = true; headG.add(cap);
    const peak = box(0.09 * H, 0.006, 0.05 * H, darkMat); peak.position.set(0, 0.035 * H, headR * 1.15); headG.add(peak);
  } else if (spec.hairStyle !== "bald") {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.05, 18, 12, 0, Math.PI * 2, 0, Math.PI * (spec.hairStyle === "buzz" ? 0.42 : 0.55)), hairMat);
    hair.scale.set(0.95, 1.08, 1.0); hair.position.y = 0.01 * H; hair.castShadow = true; headG.add(hair);
    if (spec.hairStyle === "bun") { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.028 * H, 10, 8), hairMat); bun.position.set(0, 0.055 * H, -headR * 0.85); headG.add(bun); }
    if (spec.hairStyle === "long") { const back = box(0.1 * H, 0.16 * H, 0.03 * H, hairMat); back.position.set(0, -0.07 * H, -headR * 0.92); headG.add(back); }
  }
  if (gear.hood) { // recon ghillie hood
    const hood = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), uniMat);
    hood.scale.set(1, 1.15, 1.1); hood.castShadow = true; headG.add(hood);
  }

  // arms
  const upperLen = 0.185 * H, foreLen = 0.16 * H;
  function buildArm(side) {
    const sgn = side === "L" ? 1 : -1;
    const shoulder = new THREE.Group(); shoulder.position.set(sgn * 0.118 * H * bulk, 0.17 * H, 0); chest.add(shoulder);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.045 * H * bulk, 12, 10), uniMat); pad.castShadow = true; shoulder.add(pad);
    shoulder.add(limb(0.032 * H, 0.028 * H, upperLen, uniMat));
    const elbow = new THREE.Group(); elbow.position.y = -upperLen; shoulder.add(elbow);
    elbow.add(limb(0.027 * H, 0.022 * H, foreLen, uniMat));
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * H, 0.028 * H, 0.03 * H, 10), darkMat); cuff.position.y = -foreLen + 0.02 * H; elbow.add(cuff);
    if (hero) { const ep = box(0.05 * H, 0.07 * H, 0.025 * H, darkMat); ep.position.set(0, 0.01 * H, -0.032 * H); elbow.add(ep); }
    const wrist = new THREE.Group(); wrist.position.y = -foreLen; elbow.add(wrist);
    const hand = buildHand(side, gloveMat, skinMat, detail); wrist.add(hand.group);
    if (hero) {
      const knuckle = box(0.042, 0.05, 0.012, darkMat); knuckle.position.set(0, -0.05, -0.02); hand.group.add(knuckle);
      if (side === "L") {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * H, 0.026 * H, 0.014 * H, 12), darkMat);
        watch.position.y = 0.015 * H; watch.castShadow = true; wrist.add(watch);
        const wface = new THREE.Mesh(new THREE.CircleGeometry(0.016 * H, 12), new THREE.MeshStandardMaterial({ color: 0x9fd8e8, emissive: 0x2a5a66, emissiveIntensity: 0.7 }));
        wface.position.set(0, 0.015 * H, 0.027 * H); wrist.add(wface);
      }
    }
    return { shoulder, elbow, wrist, hand, pos: shoulder.position.clone() };
  }
  const armL = buildArm("L"), armR = buildArm("R");

  // legs
  function buildLeg(side) {
    const sgn = side === "L" ? 1 : -1;
    const hip = new THREE.Group(); hip.position.set(sgn * 0.052 * H * bulk, -0.02 * H, 0); hips.add(hip);
    hip.add(limb(0.052 * H * bulk, 0.042 * H, thighLen, uniMat));
    const knee = new THREE.Group(); knee.position.y = -thighLen; hip.add(knee);
    knee.add(limb(0.04 * H, 0.03 * H, shinLen, uniMat));
    const pad = box(0.05 * H, 0.06 * H, 0.03 * H, darkMat); pad.position.set(0, -0.02 * H, 0.035 * H); knee.add(pad);
    const ankle = new THREE.Group(); ankle.position.y = -shinLen; knee.add(ankle);
    const boot = box(0.055 * H, 0.05 * H, 0.14 * H, bootMat); boot.position.set(0, -0.028 * H, 0.03 * H); ankle.add(boot);
    const toe = box(0.055 * H, 0.035 * H, 0.05 * H, bootMat); toe.position.set(0, -0.036 * H, 0.105 * H); ankle.add(toe);
    if (hero) { const sole = box(0.06 * H, 0.016 * H, 0.16 * H, new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: 1 })); sole.position.set(0, -0.058 * H, 0.045 * H); ankle.add(sole); }
    return { hip, knee, ankle };
  }
  const legL = buildLeg("L"), legR = buildLeg("R");

  // weapon (chest-space; raised/lowered by aimBlend)
  const weaponKind = spec.weaponKind || "assault";
  const weapon = buildWeaponModel(weaponKind, mats);
  chest.add(weapon.group);

  const rig = {
    spec, group: root, body, hips, spine, chest, neck, headG, face, armL, armR, legL, legR,
    sockets: { chest, back: pack || chest, head: headG, handR: armR.wrist, handL: armL.wrist, shoulderL: armL.shoulder, shoulderR: armR.shoulder },
    weapon, uniMat, pouches, pack, antenna, poncho, H, hipY, thighLen, shinLen, upperLen, foreLen,
    phase: 0, blinkT: 1 + Math.random() * 3, expr: 0,
    springs: { antennaX: new Spring(55, 5), antennaZ: new Spring(55, 5), pack: new Spring(38, 5.5), bodyPitch: new Spring(60, 7), bodyRoll: new Spring(60, 7) },
    muddy: 0, baseColor: new THREE.Color(0xffffff),
  };
  rig.setWeapon = (kind) => {
    if (rig.spec.weaponKind === kind && rig.weapon) return;
    rig.spec.weaponKind = kind;
    chest.remove(rig.weapon.group);
    rig.weapon = buildWeaponModel(kind, mats);
    chest.add(rig.weapon.group);
  };
  return rig;
}

// Solve one arm onto a chest-local target with an elbow pole direction.
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _q1 = new THREE.Quaternion();
function solveArm(arm, shoulderPos, target, poleDir, L1, L2) {
  _v1.copy(target).sub(shoulderPos);
  let d = _v1.length();
  const maxD = (L1 + L2) * 0.995;
  if (d > maxD) { _v1.multiplyScalar(maxD / d); d = maxD; }
  if (d < 0.02) d = 0.02;
  const dir = _v1.clone().normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = poleDir.clone().addScaledVector(dir, -poleDir.dot(dir));
  if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0);
  pole.normalize();
  const elbowPos = shoulderPos.clone().addScaledVector(dir, a).addScaledVector(pole, h);
  const upperDir = elbowPos.clone().sub(shoulderPos).normalize();
  arm.shoulder.quaternion.setFromUnitVectors(_down, upperDir);
  const tgt = shoulderPos.clone().add(_v1);
  const foreDir = tgt.sub(elbowPos).normalize();
  _q1.setFromUnitVectors(_down, foreDir);
  const inv = arm.shoulder.quaternion.clone().invert();
  arm.elbow.quaternion.copy(inv.multiply(_q1));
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

  // --- root/body height & pitch by mode ---
  let bodyPitch = 0, hipsY = rig.hipY;
  const sink = m.sink || 0;
  if (mode === "crouch" || mode === "work") { hipsY -= 0.30 * H * 0.55; bodyPitch = 0.38; }
  else if (mode === "kneel") { hipsY -= 0.26 * H; bodyPitch = 0.22; }
  else if (mode === "crawl") { bodyPitch = -1.15; hipsY = 0.30 * H; }
  else if (mode === "prone") { bodyPitch = -Math.PI / 2 + 0.06; hipsY = 0.16 * H; }
  else if (mode === "seated") { hipsY -= 0.18 * H; }
  rig.body.rotation.x = bodyPitch;
  rig.hips.position.y = hipsY - sink;
  // stumble springs (mud entry, hits)
  if (m.stumbleKick) { rig.springs.bodyPitch.kick(m.stumbleKick); rig.springs.bodyRoll.kick(m.stumbleKick * 0.6); }
  rig.springs.bodyPitch.setTarget(0); rig.springs.bodyRoll.setTarget(m.slip || 0);
  rig.hips.rotation.x = rig.springs.bodyPitch.update(dt) * 0.35;
  rig.hips.rotation.z = rig.springs.bodyRoll.update(dt) * 0.3 + (moving ? Math.sin(ph) * amp.pelvisRoll : 0);
  // bob while walking
  rig.hips.position.y += moving ? Math.abs(Math.sin(ph)) * amp.bob * -1 + amp.bob : 0;

  // --- spine/chest posture: lean, fatigue slouch, wounded hunch, aim twist ---
  const aimBlend = m.aimBlend ?? 0;
  rig.spine.rotation.x = (mode === "walk" || mode === "run" ? amp.lean : 0.03) + fatigue * 0.16 * rig.spec.posture + wounded * 0.22;
  rig.spine.rotation.y = (m.aimYawLocal || 0) * aimBlend * 0.5 + (moving ? Math.sin(ph) * 0.06 : 0);
  rig.spine.rotation.z = wounded * 0.1;

  // --- legs ---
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
    } else { // stand: slight stagger, wider when tired
      hipX = isLeft ? 0.06 : -0.05; kneeX = 0.05; ankleX = -0.02;
    }
    leg.hip.rotation.set(hipX, 0, (isLeft ? 1 : -1) * (0.03 + fatigue * 0.03));
    leg.knee.rotation.x = kneeX;
    leg.ankle.rotation.x = ankleX;
  };
  setLeg(rig.legL, ph, true);
  setLeg(rig.legR, ph + Math.PI, false);

  // --- weapon placement (carry → aim) ---
  const wp = rig.weapon.group;
  const chestTopY = 0.2 * H;
  const aimPos = _v3.set(-0.115 * H, chestTopY + 0.055 * H, 0.16 * H).clone();
  const carryPos = new THREE.Vector3(-0.16 * H, 0.02 * H, 0.14 * H);
  wp.position.lerpVectors(carryPos, aimPos, aimBlend);
  const pitch = (m.aimPitch || 0) * aimBlend + (1 - aimBlend) * 0.5; // carry muzzle-down-forward
  const yawW = (m.aimYawLocal || 0) * aimBlend * 0.4;
  wp.rotation.set(-pitch, yawW, aimBlend > 0.5 ? 0 : 0.18);
  wp.updateMatrix();
  const gripR = rig.weapon.gripR.getWorldPosition(new THREE.Vector3());
  const gripL = rig.weapon.gripL.getWorldPosition(new THREE.Vector3());
  rig.chest.updateWorldMatrix(true, false);
  const invChest = rig.chest.matrixWorld.clone().invert();
  const gripRc = gripR.applyMatrix4(invChest);
  const gripLc = gripL.applyMatrix4(invChest);

  // --- arms ---
  const poleR = new THREE.Vector3(-0.35, -1, -0.45), poleL = new THREE.Vector3(0.5, -1, -0.35);
  const swing = Math.sin(ph) * amp.armSwing;
  const hang = (arm, s) => {
    arm.shoulder.rotation.set(-s * 0.85, 0, (arm === rig.armL ? 1 : -1) * 0.12);
    arm.elbow.rotation.set(0.25 + (arm === rig.armL ? s : -s) * 0.3, 0, 0);
    arm.wrist.rotation.set(0, 0, 0);
  };
  if (mode === "prone" || mode === "crawl") {
    // crawl: arms reach plant alternately; prone aiming uses IK below
    if (mode === "crawl") {
      const sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
      rig.armL.shoulder.rotation.set(-1.2 + sL * 0.5, 0, 0.15); rig.armL.elbow.rotation.set(0.5 + Math.max(0, -sL) * 0.6, 0, 0);
      rig.armR.shoulder.rotation.set(-1.2 + sR * 0.5, 0, -0.15); rig.armR.elbow.rotation.set(0.5 + Math.max(0, -sR) * 0.6, 0, 0);
    }
  }
  const useIK_L = aimBlend > 0.55 || gripLc.lengthSq() > 0;
  // Right arm: weapon grip whenever weapon present; left arm: grip when aiming, swing otherwise.
  solveArm(rig.armR, rig.armR.pos, gripRc, poleR, rig.upperLen, rig.foreLen);
  if (aimBlend > 0.4 && mode !== "crawl") {
    solveArm(rig.armL, rig.armL.pos, gripLc, poleL, rig.upperLen, rig.foreLen);
  } else if (mode !== "crawl" && mode !== "prone") {
    hang(rig.armL, swing);
  }
  if (wounded > 0.45 && aimBlend < 0.4) { // clutching a wound
    rig.armL.shoulder.rotation.set(-0.5, 0, 0.55); rig.armL.elbow.rotation.set(1.1, 0, 0.3);
  }
  if (mode === "work") { // right hand works forward-down
    rig.armR.shoulder.rotation.set(-0.85 + Math.sin(rig.phase * 0) * 0, 0, -0.1);
  }
  if (mode === "seated") {
    rig.armR.shoulder.rotation.set(-0.55, 0, -0.2); rig.armR.elbow.rotation.set(0.7, 0, 0);
    rig.armL.shoulder.rotation.set(-0.55, 0, 0.2); rig.armL.elbow.rotation.set(0.7, 0, 0);
  }
  // finger curl: grip when holding weapon, relaxed otherwise
  const curl = (m.gripCurl ?? (aimBlend > 0.3 ? 0.85 : 0.55));
  for (const arm of [rig.armL, rig.armR]) {
    for (const f of arm.hand.fingers) {
      const c = f.thumb ? curl * 0.5 : curl;
      f.j1.rotation.x = -c * 0.95;
      f.j2.rotation.x = -c * 1.15;
    }
  }

  // --- head: look, expression, blink ---
  const lookYaw = THREE.MathUtils.clamp(m.lookYaw ?? 0, -1.1, 1.1);
  const lookPitch = THREE.MathUtils.clamp(m.lookPitch ?? 0, -0.6, 0.7);
  rig.neck.rotation.y = lookYaw;
  rig.neck.rotation.x = -lookPitch + fatigue * 0.1 + wounded * 0.18;
  rig.blinkT -= dt;
  if (rig.blinkT <= 0) rig.blinkT = 1.8 + Math.random() * 3.4;
  const blink = rig.blinkT < 0.12 ? 0.12 : 1;
  rig.face.eyeL.scale.y = 0.8 * blink; rig.face.eyeR.scale.y = 0.8 * blink;
  const focus = aimBlend; // brows drop when aiming; grimace when wounded
  rig.face.browL.rotation.z = 0.12 + focus * 0.3 + wounded * 0.15;
  rig.face.browR.rotation.z = -0.12 - focus * 0.3 - wounded * 0.15;
  rig.face.mouth.scale.y = 1 - wounded * 0.45 - focus * 0.15;
  rig.face.mouth.scale.x = 1 + wounded * 0.2;

  // --- secondary motion: antenna, pack, pouches, poncho ---
  const bobV = moving ? Math.cos(ph) * speed * 0.12 : 0;
  rig.springs.antennaX.setTarget(THREE.MathUtils.clamp(-bobV * 0.02 - (m.accelX || 0) * 0.004, -0.5, 0.5));
  rig.springs.antennaZ.setTarget(THREE.MathUtils.clamp((m.accelZ || 0) * 0.004 + (m.slip || 0), -0.5, 0.5));
  if (rig.antenna) { rig.antenna.rotation.x = rig.springs.antennaX.update(dt); rig.antenna.rotation.z = rig.springs.antennaZ.update(dt); }
  if (rig.pack) { rig.pack.rotation.x = rig.springs.pack.update(dt) * 0.4 + (moving ? Math.abs(Math.sin(ph)) * 0.05 : fatigue * 0.08); }
  rig.pouches.forEach((p, i) => { p.rotation.x = Math.sin(ph * 1.0 + i * 1.3) * (moving ? 0.08 : 0.01) + (m.slip || 0) * 0.3; });
  if (rig.poncho) {
    rig.poncho.visible = (m.wet || 0) > 0.35;
    if (rig.poncho.visible) rig.poncho.rotation.x = Math.sin(rig.phase * 2.2) * 0.12 + speed * 0.03 + (m.wind || 0) * 0.01;
  }

  // --- weathering: mud darkens, rain wets (roughness drops, colour darkens) ---
  const muddy = m.muddy ?? rig.muddy;
  rig.muddy = muddy;
  const wet = m.wet || 0;
  rig.uniMat.color.copy(rig.baseColor).lerp(new THREE.Color(0x8a7455), Math.min(0.55, muddy * 0.55)).multiplyScalar(1 - wet * 0.22);
  rig.uniMat.roughness = 1 - wet * 0.45;
}

export function makeSoldier(seed, opts, sharedMats) {
  const spec = makeSoldierSpec(seed, opts);
  spec.rankIndex = opts.rankIndex || 0;
  spec.callsign = opts.callsign || "";
  spec.weaponKind = opts.weaponKind || "assault";
  return buildSoldier(spec, sharedMats);
}
