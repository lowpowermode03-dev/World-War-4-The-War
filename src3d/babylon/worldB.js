// WORLD WAR 4: THE WAR — Babylon.js battlefield layer (migrated from Three.js).
// Same public contract the app already drives: new World3D(container, opts?),
// .build(tac, state, roadSegs), .sync(tac, state, dt), .setMode(), 
// .setAuthoredMode(bool), .dispose(). Simulation state in → poses out;
// engine choice is invisible above this line.
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3, Color3, Color4 } from "@babylonjs/core/Maths/index";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { SpriteManager } from "@babylonjs/core/Sprites/spriteManager";
import { Sprite } from "@babylonjs/core/Sprites/sprite";
import { buildSoldier, buildWeaponModel, updateSoldier } from "./soldierB.js";
import { makeSoldierSpec, mulberry32 } from "../characters.js";
import { ASSET_MANIFEST } from "../manifest.js";
import { camoMaterial, vehicleCamoMaterial, metalMaterialB, rubberMaterialB, glassMaterialB, plainMaterial, facadeMaterialB, groundMaterialB, puffCanvas } from "./texturesB.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { clipCamera } from "../camera-collision.js";

const S = 0.055;
const to3 = (x, y) => new Vector3((x - 480) * S, 0, (y - 270) * S);
const yawOf = (a2d) => Math.atan2(Math.cos(a2d), Math.sin(a2d)); // verified by probe: same formula both engines
let _seq = 0;
const nm = (p) => p + (_seq++);

function bx(scene, w, h, d, mat, parent, casters) {
  const m = MeshBuilder.CreateBox(nm("bx"), { width: w, height: h, depth: d }, scene);
  m.material = mat; if (parent) m.parent = parent;
  if (casters) casters.push(m);
  return m;
}
function cyl(scene, rTop, rBot, h, mat, parent, casters, seg = 12) {
  const m = MeshBuilder.CreateCylinder(nm("cy"), { diameterTop: rTop * 2, diameterBottom: rBot * 2, height: h, tessellation: seg }, scene);
  m.material = mat; if (parent) m.parent = parent;
  if (casters) casters.push(m);
  return m;
}
function sph(scene, r, mat, parent, casters, seg = 14) {
  const m = MeshBuilder.CreateSphere(nm("sp"), { diameter: r * 2, segments: seg }, scene);
  m.material = mat; if (parent) m.parent = parent;
  if (casters) casters.push(m);
  return m;
}

// ---------------- vehicle builders ----------------
export function buildVehicle3D(scene, kind, mats) {
  const g = new TransformNode(nm("veh"), scene);
  const wheels = [];
  let rotor = null, turret = null, legs = null;
  const grp = (parent, x = 0, y = 0, z = 0) => { const n = new TransformNode(nm("vg"), scene); n.parent = parent || g; n.position.set(x, y, z); return n; };
  const wheelAt = (r, wdt, x, y, z) => {
    const node = grp(g, x, y, z);
    const wm = MeshBuilder.CreateCylinder(nm("wheel"), { diameter: r * 2, height: wdt, tessellation: 14 }, scene);
    wm.material = mats.rubber; wm.parent = node; wm.rotation.z = Math.PI / 2;
    wheels.push(node);
    return node;
  };
  if (kind === "truck") {
    const body = bx(scene, 1.7, 0.85, 4.4, mats.paint, g); body.position.set(0, 0.95, 0);
    const bed = bx(scene, 1.8, 0.7, 2.3, mats.paintDark, g); bed.position.set(0, 1.7, -0.9);
    const cab = bx(scene, 1.65, 0.75, 1.1, mats.paint, g); cab.position.set(0, 1.25, 1.85);
    const shield = bx(scene, 1.5, 0.5, 0.06, mats.glass, g); shield.position.set(0, 1.45, 2.42); shield.rotation.x = -0.25;
    for (const [x, z] of [[-0.85, 1.7], [0.85, 1.7], [-0.85, -1.4], [0.85, -1.4], [-0.85, -0.5], [0.85, -0.5]]) wheelAt(0.42, 0.3, x, 0.42, z);
    const hl = bx(scene, 0.22, 0.12, 0.05, mats.light, g); hl.position.set(-0.55, 1.05, 2.42);
    const hr = bx(scene, 0.22, 0.12, 0.05, mats.light, g); hr.position.set(0.55, 1.05, 2.42);
  } else if (kind === "apc") {
    const hull = bx(scene, 2.2, 1.0, 4.6, mats.paint, g); hull.position.set(0, 1.05, 0);
    const nose = bx(scene, 2.1, 0.6, 1.0, mats.paint, g); nose.position.set(0, 0.85, 2.6); nose.rotation.x = 0.4;
    const top = bx(scene, 2.0, 0.35, 3.4, mats.paintDark, g); top.position.set(0, 1.7, -0.3);
    turret = grp(g, 0, 1.95, 0.9);
    cyl(scene, 0.55, 0.65, 0.4, mats.paint, turret);
    const barrel = cyl(scene, 0.045, 0.045, 1.5, mats.dark, turret); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, 1.1);
    for (let i = 0; i < 4; i++) for (const sx of [-1.08, 1.08]) wheelAt(0.48, 0.32, sx, 0.48, 1.9 - i * 1.25);
  } else if (kind === "tank") {
    const hull = bx(scene, 2.6, 0.95, 5.6, mats.paint, g); hull.position.set(0, 1.15, 0);
    for (const sx of [-1.35, 1.35]) {
      const track = bx(scene, 0.55, 1.0, 5.9, mats.rubber, g); track.position.set(sx, 0.62, 0);
      for (let i = 0; i < 6; i++) wheelAt(0.34, 0.2, sx * 1.02, 0.38, 2.4 - i * 0.95);
    }
    turret = grp(g, 0, 2.0, 0.3);
    const tm = bx(scene, 1.9, 0.75, 2.6, mats.paint, turret); tm.position.set(0, 0.3, 0);
    const barrel = cyl(scene, 0.07, 0.08, 3.4, mats.dark, turret); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.35, 2.8);
    const hatch = cyl(scene, 0.32, 0.32, 0.12, mats.paintDark, turret); hatch.position.set(-0.45, 0.72, -0.5);
    const sight = bx(scene, 0.3, 0.18, 0.3, mats.glass, turret); sight.position.set(0.5, 0.55, 1.1);
    const skirt = bx(scene, 2.9, 0.25, 5.9, mats.paintDark, g); skirt.position.set(0, 1.28, 0);
  } else if (kind === "heli") {
    const fus = MeshBuilder.CreateCapsule(nm("fus"), { radius: 0.85, height: 4.2, tessellation: 12 }, scene);
    fus.material = mats.paint; fus.parent = g; fus.rotation.x = Math.PI / 2;
    const nose = sph(scene, 0.82, mats.glass, g); nose.scaling.set(0.9, 0.8, 1); nose.position.set(0, -0.05, 1.9);
    const boom = cyl(scene, 0.16, 0.3, 3.6, mats.paint, g); boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.15, -3.4);
    const tail = bx(scene, 0.08, 0.9, 0.5, mats.paint, g); tail.position.set(0, 0.45, -5.1);
    const tr = bx(scene, 0.04, 1.3, 0.08, mats.dark, g); tr.position.set(0.18, 0.45, -5.15);
    rotor = grp(g, 0, 0.95, 0.3);
    for (let i = 0; i < 2; i++) { const b = bx(scene, 9.5, 0.04, 0.32, mats.dark, rotor); b.rotation.y = i * Math.PI / 2; }
    for (const sx of [-0.8, 0.8]) {
      const skid = cyl(scene, 0.05, 0.05, 3.0, mats.dark, g); skid.rotation.x = Math.PI / 2; skid.position.set(sx, -1.25, 0.4);
      const leg1 = cyl(scene, 0.04, 0.04, 0.8, mats.dark, g); leg1.position.set(sx, -0.85, 1.2); leg1.rotation.z = sx > 0 ? 0.4 : -0.4;
      const leg2 = cyl(scene, 0.04, 0.04, 0.8, mats.dark, g); leg2.position.set(sx, -0.85, -0.6); leg2.rotation.z = sx > 0 ? 0.4 : -0.4;
    }
    const stub = bx(scene, 0.5, 0.18, 2.2, mats.paintDark, g); stub.position.set(0, -0.35, 0.6);
    g.userDataTailRotor = tr;
  } else if (kind === "atlas") {
    const bodyM = bx(scene, 3.2, 1.9, 5.2, mats.paint, g); bodyM.position.set(0, 3.1, 0);
    const deck = bx(scene, 2.8, 0.5, 4.4, mats.paintDark, g); deck.position.set(0, 4.25, 0);
    const cab = bx(scene, 2.4, 1.1, 1.4, mats.glass, g); cab.position.set(0, 3.4, 2.7);
    legs = [];
    for (const [sx, sz] of [[-1.7, 1.9], [1.7, 1.9], [-1.7, -1.9], [1.7, -1.9]]) {
      const hip = grp(g, sx, 2.9, sz);
      const upper = bx(scene, 0.42, 2.6, 0.5, mats.paintDark, hip); upper.position.set(sx > 0 ? 0.55 : -0.55, -1.2, 0); upper.rotation.z = sx > 0 ? -0.42 : 0.42;
      const shin = grp(hip, sx > 0 ? 1.05 : -1.05, -2.35, 0);
      const sm = bx(scene, 0.36, 2.5, 0.42, mats.paint, shin); sm.position.set(0, -1.15, 0);
      const foot = bx(scene, 0.8, 0.25, 1.1, mats.dark, shin); foot.position.set(0, -2.42, 0.15);
      legs.push({ hip, shin, phase: (sx < 0 ? 0 : Math.PI) + (sz < 0 ? Math.PI : 0) });
    }
  } else if (kind === "siege") {
    const deck = bx(scene, 7.5, 2.2, 11, mats.paint, g); deck.position.set(0, 7.5, 0);
    const keep = bx(scene, 4.5, 2.6, 5, mats.paintDark, g); keep.position.set(0, 9.8, -1.5);
    for (const [sx, sz] of [[-3.2, 4.2], [3.2, 4.2], [-3.2, -4.2], [3.2, -4.2]]) {
      const leg = cyl(scene, 0.55, 0.75, 7, mats.dark, g); leg.position.set(sx, 3.5, sz);
      const foot = bx(scene, 2.2, 0.8, 2.2, mats.dark, g); foot.position.set(sx, 0.4, sz);
    }
    turret = grp(g, 0, 8.8, 4.5);
    sph(scene, 1.4, mats.paintDark, turret);
    const cannon = cyl(scene, 0.28, 0.34, 4.5, mats.dark, turret); cannon.rotation.x = Math.PI / 2; cannon.position.set(0, 0, 2.6);
    g.userDataNodes = [];
    for (let i = 0; i < 3; i++) {
      const ring = MeshBuilder.CreateTorus(nm("node"), { diameter: 1.9, thickness: 0.36, tessellation: 22 }, scene);
      ring.material = mats.nodeGlow.clone();
      ring.parent = g; ring.position.set((i - 1) * 3.1, 5.2, 5.6);
      g.userDataNodes.push(ring);
    }
  }
  g.getChildMeshes().forEach((m) => { m.receiveShadows = true; });
  return { group: g, wheels, rotor, turret, legs };
}

export class World3D {
  constructor(container, opts = {}) {
    this.container = container;
    this.mode = "third";
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 7.5;
    this.soldiers = new Map();
    this.vehicles = new Map();
    this._soldierDist = new Map();
    this._prevPos = new Map();
    this._muddy = new Map(); this._wet = new Map();
    this.ready = false;
    this._weatherT = 0;
    this._initPromise = this._init(opts);
  }
  async _init(opts) {
    if (opts.engine) {
      this.engine = opts.engine;
    } else {
      const canvas = document.createElement("canvas");
      canvas.style.width = "100%"; canvas.style.height = "100%"; canvas.style.display = "block";
      canvas.style.touchAction = "none";
      this.container.appendChild(canvas);
      this.canvas = canvas;
      if (!Engine.IsSupported) throw new Error("WebGL is unavailable");
      this.engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" }, true);
    }
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.78, 0.85, 0.92, 1);
    this.hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), this.scene);
    this.hemi.intensity = 0.8; this.hemi.groundColor = Color3.FromHexString("#55604a");
    this.sun = new DirectionalLight("sun", new Vector3(-0.55, -1, -0.35), this.scene);
    this.sun.position = new Vector3(28, 42, 16);
    this.sun.intensity = 2.1;
    this.sun.orthoLeft = -34; this.sun.orthoRight = 34; this.sun.orthoTop = 24; this.sun.orthoBottom = -24;
    this.sun.shadowMinZ = 5; this.sun.shadowMaxZ = 130;
    this.shadows = new ShadowGenerator(2048, this.sun);
    this.shadows.useBlurExponentialShadowMap = true;
    this.shadows.setDarkness(0.32);
    this.camera = new FreeCamera("cam", new Vector3(0, 3, -9), this.scene);
    this.camera.maxZ = 400;
    // shared material factory bound to this scene
    const scene = this.scene;
    this._camoCache = new Map();
    this.sharedMats = {
      uniform: (faction, seed) => {
        const k = faction + "|" + (seed % 5);
        if (!this._camoCache.has(k)) this._camoCache.set(k, camoMaterial(scene, faction, seed));
        const src = this._camoCache.get(k);
        const m = src.clone("camoInst" + (_seq++));
        return m;
      },
    };
    if (this.canvas) this._bindPointer();
    if (typeof ResizeObserver !== "undefined" && this.container && this.container.clientWidth !== undefined) {
      try {
        this._ro = new ResizeObserver(() => { if (this.engine && !this._disposed) this.engine.resize(); });
        this._ro.observe(this.container);
      } catch (e) { /* headless containers have no layout */ }
    }
    this.ready = true;
    if (this._pendingBuild) {
      const [tac, state, roadSegs] = this._pendingBuild;
      this._pendingBuild = null;
      this.build(tac, state, roadSegs);
    }
  }
  _bindPointer() {
    const el = this.canvas;
    let drag = false, lx = 0, ly = 0;
    el.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; ly = e.clientY; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
    el.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      this.yaw -= dx * 0.005;
      this.pitch = Math.max(this.mode === "first" ? -1.2 : 0.06, Math.min(this.mode === "first" ? 1.2 : 1.25, this.pitch + dy * 0.004));
      this.lookVel = (this.lookVel || 0) + dx * 0.02;
    });
    const end = () => (drag = false);
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.dist = Math.max(3.5, Math.min(16, this.dist + e.deltaY * 0.01)); }, { passive: false });
  }
  setMode(mode) {
    this.mode = mode;
    if (mode === "first") { if (!this.fp) this.fp = this._buildFirstPerson(); this.fp.group.setEnabled(true); }
    else if (this.fp) this.fp.group.setEnabled(false);
    if (mode === "third") this.pitch = Math.max(0.15, this.pitch);
  }
  _buildFirstPerson() {
    const scene = this.scene;
    const group = new TransformNode(nm("fpGroup"), scene);
    const sleeveMat = camoMaterial(scene, "lantern", 42);
    const gloveMat = plainMaterial(scene, "#3c4034", 0.95);
    const mkArm = (side) => {
      const a = new TransformNode(nm("fpArm"), scene); a.parent = group;
      const fore = cyl(scene, 0.045, 0.055, 0.34, sleeveMat, a); fore.rotation.x = Math.PI / 2 - 0.35; fore.position.set(0, -0.05, 0.1);
      const hand = new TransformNode(nm("fpHand"), scene); hand.parent = a; hand.position.set(0, -0.02, 0.28);
      bx(scene, 0.075, 0.045, 0.11, gloveMat, hand);
      for (let i = 0; i < 4; i++) { const f = bx(scene, 0.016, 0.03, 0.06, gloveMat, hand); f.position.set((i - 1.5) * 0.02, -0.028, 0.04); f.rotation.x = 0.7; }
      a.position.set(side * 0.24, -0.22, 0.1);
      return a;
    };
    const armR = mkArm(-1), armL = mkArm(1);
    const mats = { dark: metalMaterialB(scene, "#2c2f33", 0.5), glow: plainMaterial(scene, "#ffb84d", 0.4) };
    mats.glow.emissiveColor = Color3.FromHexString("#ff9a2e");
    const wepHolder = new TransformNode(nm("fpWep"), scene); wepHolder.parent = group; wepHolder.position.set(-0.13, -0.16, 0.42);
    const wep = buildWeaponModel(scene, "assault", mats, null);
    wep.group.parent = wepHolder;
    group.parent = this.camera;
    group.setEnabled(false);
    return { group, armR, armL, wepHolder, wep, mats, kind: "assault", reloadT: 0, bobPh: 0 };
  }

  build(tac, state, roadSegs = []) {
    if (!this.ready) { this._pendingBuild = [tac, state, roadSegs]; return; }
    const bKey = (tac.assignment?.id || "?") + "|" + tac.region.id;
    if (this._built && this._builtFor === bKey) return;
    this._builtFor = bKey;
    this._clear();
    this.tac = tac; this.state = state;
    const scene = this.scene;
    const r = tac.region;
    const segs = roadSegs.map((sg) => (Array.isArray(sg) ? { x1: sg[0], y1: sg[1], x2: sg[2], y2: sg[3] } : sg));
    this.groundMat = groundMaterialB(scene, { mudPatches: tac.mudPatches, roadSegs: segs, weather: r.weather, seed: 11 });
    const ground = MeshBuilder.CreateGround(nm("ground"), { width: 52.8, height: 29.7, subdivisionsX: 72, subdivisionsY: 40 }, scene);
    ground.material = this.groundMat; ground.receiveShadows = true;
    {
      const pos = ground.getVerticesData("position");
      const rng = mulberry32(99);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], z = pos[i + 2];
        pos[i + 1] = Math.sin(x * 0.22) * Math.cos(z * 0.3) * 0.18 + (rng() - 0.5) * 0.05;
      }
      ground.updateVerticesData("position", pos);
      ground.refreshBoundingInfo();
    }
    this._built = ground;
    // trees (instanced)
    const trunkSrc = MeshBuilder.CreateCylinder(nm("trunkSrc"), { diameterTop: 0.16, diameterBottom: 0.26, height: 1.6, tessellation: 6 }, scene);
    const folSrc = MeshBuilder.CreateCylinder(nm("folSrc"), { diameterTop: 0, diameterBottom: 2.3, height: 3.4, tessellation: 8 }, scene);
    trunkSrc.material = plainMaterial(scene, "#5a4632", 1);
    folSrc.material = plainMaterial(scene, r.weather === "Snow" ? "#9fb4a4" : "#44583a", 1);
    trunkSrc.isVisible = false; folSrc.isVisible = false;
    this._trees = [];
    this._cameraObstacles = [];
    const rr = mulberry32(1234);
    for (let i = 0; i < 130; i++) {
      const x = (rr() - 0.5) * 50, z = (rr() - 0.5) * 28, s = 0.8 + rr() * 0.9, rot = rr() * 6.28;
      const gx = x / S + 480, gy = z / S + 270;
      if (tac.buildings.some(b => gx > b.x-22 && gx < b.x+b.w+22 && gy > b.y-22 && gy < b.y+b.h+22)) continue;
      if (roadSegs.some(([ax, ay, bx, by]) => {
        const dx = bx-ax, dy = by-ay, t = Math.max(0, Math.min(1, ((gx-ax)*dx+(gy-ay)*dy)/(dx*dx+dy*dy || 1)));
        return Math.hypot(gx-ax-t*dx, gy-ay-t*dy) < 35;
      })) continue;
      this._cameraObstacles.push({ min: { x:x-1.15*s, y:0, z:z-1.15*s }, max: { x:x+1.15*s, y:4.9*s, z:z+1.15*s } });
      const tr = new InstancedMesh(nm("tr"), trunkSrc, scene);
      tr.position.set(x, 0.8 * s, z); tr.scaling.setAll(s); tr.rotation.y = rot;
      const fo = new InstancedMesh(nm("fo"), folSrc, scene);
      fo.position.set(x, 3.2 * s, z); fo.scaling.setAll(s); fo.rotation.y = rot;
      tr.receiveShadows = fo.receiveShadows = true;
      this.shadows.addShadowCaster(tr); this.shadows.addShadowCaster(fo);
      this._trees.push(tr, fo);
    }
    // buildings
    this.buildingMeshes = [];
    tac.buildings.forEach((b, i) => {
      const w3 = b.w * S + 0.8, d3 = b.h * S + 0.8, h3 = 4 + ((i * 37) % 5);
      const mesh = bx(scene, w3, h3, d3, facadeMaterialB(scene, i + 1, !!b.dmg), null);
      const p = to3(b.x + b.w / 2, b.y + b.h / 2);
      this._cameraObstacles.push({ min: { x:p.x-w3/2, y:0, z:p.z-d3/2 }, max: { x:p.x+w3/2, y:h3, z:p.z+d3/2 } });
      mesh.position.set(p.x, h3 / 2, p.z);
      mesh.rotation.y = (Math.sin(i) * 0.06);
      mesh.receiveShadows = true;
      this.shadows.addShadowCaster(mesh);
      this.scene.addMesh?.(mesh);
      this.buildingMeshes.push(mesh);
      const roof = bx(scene, w3 * 1.02, 0.18, d3 * 1.02, plainMaterial(scene, "#4a443c", 1), null);
      roof.position.set(p.x, h3 + 0.09, p.z); roof.rotation.y = mesh.rotation.y;
      this.buildingMeshes.push(roof);
    });
    // objective points + HQ
    this.pointMeshes = [];
    const mkRingMat = (hex) => {
      const m = plainMaterial(scene, hex, 0.6);
      const texC = document.createElement("canvas");
      return m;
    };
    const ringTexOf = (color) => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const x = c.getContext("2d");
      x.strokeStyle = color; x.lineWidth = 14; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
      x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
      const t = new DynamicTexture(nm("ring"), { width: 256, height: 256 }, scene, false);
      t.getContext().drawImage(c, 0, 0); t.hasAlpha = true; t.update();
      return t;
    };
    const ringTexA = ringTexOf("#ffd166"), ringTexG = ringTexOf("#7fb069");
    tac.points.forEach((pt) => {
      const grp = new TransformNode(nm("pt"), scene);
      const ringMat = plainMaterial(scene, "#ffd166", 0.6);
      ringMat.opacityTexture = ringTexA; ringMat.albedoColor = Color3.White(); ringMat.backFaceCulling = false;
      const ring = MeshBuilder.CreateDisc(nm("ring"), { radius: 1.85, tessellation: 36 }, scene);
      ring.material = ringMat; ring.parent = grp; ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
      const beamMat = plainMaterial(scene, "#ffd166", 0.4);
      beamMat.alpha = 0.16; beamMat.backFaceCulling = false;
      const beam = MeshBuilder.CreateCylinder(nm("beam"), { diameterTop: 0.32, diameterBottom: 0.6, height: 6, tessellation: 10, openEnded: true }, scene);
      beam.material = beamMat; beam.parent = grp; beam.position.y = 3;
      const p = to3(pt.x, pt.y); grp.position.copyFrom(p);
      grp.userData = { ringMat, beamMat, pt };
      this.pointMeshes.push(grp);
    });
    this.hq = new TransformNode(nm("hq"), scene);
    const hqPos = to3(56, 486); this.hq.position.copyFrom(hqPos);
    {
      const hqMat = plainMaterial(scene, "#7fb069", 0.6);
      hqMat.opacityTexture = ringTexG; hqMat.albedoColor = Color3.White(); hqMat.backFaceCulling = false;
      const hqRing = MeshBuilder.CreateDisc(nm("hqring"), { radius: 3.1, tessellation: 36 }, scene);
      hqRing.material = hqMat; hqRing.parent = this.hq; hqRing.rotation.x = Math.PI / 2; hqRing.position.y = 0.3;
      const crateMat = plainMaterial(scene, "#6d6248", 1);
      for (let i = 0; i < 4; i++) {
        const crate = bx(scene, 1.1, 0.7, 1.1, crateMat, this.hq);
        crate.position.set(-2.4 + (i % 2) * 1.3, 0.35 + Math.floor(i / 2) * 0.72, 1.8); crate.rotation.y = i * 0.4;
        this.shadows.addShadowCaster(crate);
      }
      const pole = cyl(scene, 0.05, 0.05, 5, metalMaterialB(scene, "#888888", 0.4), this.hq);
      pole.position.set(2.2, 2.5, -1.6);
      const flagMat = plainMaterial(scene, "#d7a441", 0.9); flagMat.backFaceCulling = false;
      const flag = MeshBuilder.CreatePlane(nm("flag"), { width: 1.5, height: 0.85 }, scene);
      flag.material = flagMat; flag.parent = this.hq; flag.position.set(2.95, 4.55, -1.6); flag.rotation.y = Math.PI / 2;
      flag.isPickable = false;
      this.hq.userDataFlag = flag;
    }
    // carrier shadow blob
    const blobMat = plainMaterial(scene, "#000000", 1);
    blobMat.alpha = 0.22; blobMat.backFaceCulling = false;
    this.shadowBlob = MeshBuilder.CreateDisc(nm("blob"), { radius: 9, tessellation: 24 }, scene);
    this.shadowBlob.material = blobMat; this.shadowBlob.rotation.x = Math.PI / 2;
    this.shadowBlob.position.set(-20, 0.35, -8); this.shadowBlob.isPickable = false;
    // precipitation particles
    this._makePrecip();
    // pulses pool
    this.pulsePool = [];
    const pulseMat = plainMaterial(scene, "#ffc46b", 0.4);
    pulseMat.emissiveColor = Color3.FromHexString("#ff9a2e");
    for (let i = 0; i < 48; i++) {
      const m = MeshBuilder.CreateBox(nm("pulse"), { width: 0.06, height: 0.06, depth: 0.62 }, scene);
      m.material = pulseMat; m.isVisible = false; m.isPickable = false;
      this.pulsePool.push(m);
    }
    // smoke sprites
    const puffTex = new DynamicTexture(nm("puff"), { width: 128, height: 128 }, scene, false);
    { const c = puffCanvas("rgba(70,66,60,0.55)", "rgba(70,66,60,0)"); puffTex.getContext().drawImage(c, 0, 0); puffTex.update(); }
    this.smokeManager = new SpriteManager(nm("smokeMgr"), "", 60, { width: 128, height: 128 }, scene);
    this.smokeManager.texture = puffTex;
    this.smokePool = [];
    for (let i = 0; i < 60; i++) {
      const sp = new Sprite(nm("smoke"), this.smokeManager);
      sp.isVisible = false; sp.position.set(0, -10, 0);
      sp.userDataLife = Math.random();
      this.smokePool.push(sp);
    }
    this._smokeT = 0; this._smokeAcc = 0;
    // vehicles
    this._vehMats = {
      paint: vehicleCamoMaterial(scene, "lantern", 21),
      paintDark: plainMaterial(scene, "#3d4438", 0.9),
      dark: metalMaterialB(scene, "#2c2f33", 0.45),
      rubber: rubberMaterialB(scene), glass: glassMaterialB(scene),
      light: plainMaterial(scene, "#fff2b0", 0.4),
      nodeGlow: plainMaterial(scene, "#ff8a4d", 0.4),
    };
    this._vehMats.light.emissiveColor = Color3.FromHexString("#ffdf80");
    this._vehMats.nodeGlow.emissiveColor = Color3.FromHexString("#ff6a1e");
    const mk = (key, kind, obj) => {
      const v = buildVehicle3D(scene, kind, this._vehMats);
      v.group.getChildMeshes().forEach((m) => this.shadows.addShadowCaster(m));
      this.vehicles.set(key, { ...v, obj, kind, prevPos: null, wheelA: 0 });
      return v;
    };
    mk("truck", "truck", tac.truck);
    mk("apc", "apc", tac.motor.apc);
    mk("tank", "tank", tac.motor.tank);
    mk("heli", "heli", tac.motor.heli);
    mk("atlas", "atlas", tac.atlas);
    if (tac.region.siege) mk("siege", "siege", null);
    this._soldierDist = new Map(); this._prevPos = new Map();
    this._applyWeather(r);
  }
  _makePrecip() {
    if (this.precip) { this.precip.dispose(); this.precip = null; }
    const ps = new ParticleSystem(nm("precip"), 2400, this.scene);
    const tex = new DynamicTexture(nm("rainTex"), { width: 64, height: 64 }, this.scene, false);
    { const c = puffCanvas("rgba(255,255,255,1)", "rgba(255,255,255,0)"); tex.getContext().drawImage(c, 0, 0); tex.update(); }
    ps.particleTexture = tex;
    ps.emitter = Vector3.Zero();
    ps.minEmitBox = new Vector3(-30, 10, -20);
    ps.maxEmitBox = new Vector3(30, 14, 20);
    ps.color1 = new Color4(0.74, 0.83, 0.9, 0.55);
    ps.color2 = new Color4(0.74, 0.83, 0.9, 0.55);
    ps.colorDead = new Color4(0.74, 0.83, 0.9, 0);
    ps.minSize = 0.05; ps.maxSize = 0.12;
    ps.minLifeTime = 0.8; ps.maxLifeTime = 1.6;
    ps.emitRate = 900;
    ps.direction1 = new Vector3(-0.3, -1, 0);
    ps.direction2 = new Vector3(0.3, -1, 0.2);
    ps.minEmitPower = 16; ps.maxEmitPower = 20;
    ps.gravity = Vector3.Zero();
    ps.isVisible = false;
    this.precip = ps;
  }
  _applyWeather(r) {
    const w = r.weather;
    const fogHex = { Clear: "#cfe0ee", Rain: "#8fa3b5", Storm: "#6d7f92", Snow: "#dfe6ea", Fog: "#c3ccd2", Heat: "#e6d3ae", Wind: "#b8c4c4" }[w] || "#cfe0ee";
    const hour = ((this.state?.simMinutes ?? 480) / 60) % 24;
    const daylight = Math.max(0, Math.min(1, (Math.sin((hour - 6) * Math.PI / 12) + 0.15) / 0.8));
    const sky = Color3.Lerp(Color3.FromHexString("#17243a"), Color3.FromHexString(fogHex), daylight);
    this.scene.clearColor = sky.toColor4(1);
    this.scene.fogMode = 2; // FOGEXP2
    this.scene.fogDensity = { Clear: 0.004, Rain: 0.011, Storm: 0.017, Snow: 0.013, Fog: 0.042, Heat: 0.005, Wind: 0.008 }[w] || 0.006;
    this.scene.fogColor = sky;
    this.sun.intensity = ({ Clear: 2.4, Rain: 1.2, Storm: 0.75, Snow: 1.5, Fog: 0.9, Heat: 2.6, Wind: 1.9 }[w] || 2) * (0.08 + daylight * 0.92);
    this.sun.diffuse = Color3.FromHexString({ Clear: "#fff2d8", Rain: "#cdd9e2", Storm: "#aebdc9", Snow: "#eef2f4", Fog: "#dfe4e6", Heat: "#ffdfae", Wind: "#f2ead8" }[w] || "#fff2d8");
    this.hemi.intensity = (w === "Storm" ? 0.55 : 0.85) * (0.35 + daylight * 0.65);
    if (this.precip) {
      const wet = w === "Rain" || w === "Storm" || w === "Snow";
      this.precip.isVisible = wet;
      if (wet) {
        const snow = w === "Snow";
        this.precip.minEmitPower = snow ? 1.2 : 17;
        this.precip.maxEmitPower = snow ? 2.0 : 21;
        this.precip.direction1 = snow ? new Vector3(-0.4, -1, 0) : new Vector3(-0.3, -1, 0);
        this.precip.direction2 = snow ? new Vector3(0.4, -1, 0.3) : new Vector3(0.3, -1, 0.2);
        this.precip.minSize = snow ? 0.1 : 0.05;
        this.precip.maxSize = snow ? 0.22 : 0.12;
      }
    }
    if (this.groundMat && (w === "Rain" || w === "Storm")) this.groundMat.roughness = 0.7;
  }
  _clear() {
    for (const [, s] of this.soldiers) { s.group.dispose(false, true); this.shadows?.removeAllShadowCasters?.(); }
    this.soldiers.clear();
    for (const [, v] of this.vehicles) v.group.dispose(false, true);
    this.vehicles.clear();
    if (this._built) { this._built.dispose(); this._built = null; }
    (this._trees || []).forEach((t) => t.dispose());
    this._trees = [];
    (this.buildingMeshes || []).forEach((b) => b.dispose());
    this.buildingMeshes = [];
    (this.pointMeshes || []).forEach((p) => p.dispose(false, true));
    this.pointMeshes = [];
    if (this.hq) { this.hq.dispose(false, true); this.hq = null; }
    if (this.shadowBlob) { this.shadowBlob.dispose(); this.shadowBlob = null; }
    (this.pulsePool || []).forEach((p) => p.dispose());
    (this.smokePool || []).forEach((p) => p.dispose());
    if (this.smokeManager) { this.smokeManager.dispose(); this.smokeManager = null; }
    this._builtFor = null;
  }
  _mudAt(tac, x, y) {
    let depth = 0;
    for (const m of tac.mudPatches || []) {
      const dx = (x - m.x) / (m.rx || 60), dy = (y - m.y) / (m.ry || 40);
      const q = dx * dx + dy * dy;
      if (q < 1) depth = Math.max(depth, (m.depth || 0.7) * (1 - q * 0.4));
    }
    return depth;
  }
  _rigFor(key, spec) {
    if (!this.soldiers.has(key)) {
      const full = { ...makeSoldierSpec(spec.seed, spec), rankIndex: spec.rankIndex || 0, callsign: spec.callsign || "", weaponKind: spec.weaponKind || "assault", detail: spec.detail || "full", eyeColorHex: spec.eyeColorHex };
      const rig = buildSoldier(this.scene, full, this.sharedMats);
      rig.casters.forEach((m) => this.shadows.addShadowCaster(m));
      this.soldiers.set(key, rig);
    }
    return this.soldiers.get(key);
  }
  _syncSoldier(key, spec, pos2d, heading2d, pose, dt) {
    const rig = this._rigFor(key, spec);
    const p3 = to3(pos2d.x, pos2d.y);
    const prev = this._prevPos.get(key);
    if (prev) {
      const dd = Math.hypot(p3.x - prev.x, p3.z - prev.z);
      this._soldierDist.set(key, (this._soldierDist.get(key) || 0) + dd);
      if (pose.speed === undefined) pose.speed = dt > 0 ? dd / dt : 0;
    }
    this._prevPos.set(key, p3.clone());
    pose.dist = this._soldierDist.get(key) || 0;
    rig.group.position.set(p3.x, pose.yOff || 0, p3.z);
    rig.group.rotation.y = yawOf(heading2d);
    rig.group.setEnabled(pose.visible !== false);
    updateSoldier(rig, dt, pose);
    return rig;
  }
  // ---- authored GLB player (Babylon native animation) ----
  setAuthoredMode(enabled) {
    this.authoredEnabled = !!enabled;
    if (enabled && this.ready && !this.authored?.ready && !this.authored?.failed) this._loadAuthored();
    else if (enabled && !this.ready) { this._authoredWanted = true; }
  }
  async _loadAuthored() {
    if (this._authoredLoading) return;
    this._authoredLoading = true;
    try {
      const url = ASSET_MANIFEST.characters.soldier.url;
      const rootUrl = url.slice(0, url.lastIndexOf("/") + 1);
      const file = url.slice(url.lastIndexOf("/") + 1);
      const result = await SceneLoader.ImportMeshAsync("", rootUrl, file, this.scene);
      const group = new TransformNode(nm("authoredRoot"), this.scene);
      result.meshes.forEach((m) => { m.parent = group; m.receiveShadows = false; this.shadows.addShadowCaster(m); });
      // normalize scale to ~1.78 m using hierarchy bounds
      let mn = new Vector3(1e9, 1e9, 1e9), mx = new Vector3(-1e9, -1e9, -1e9);
      result.meshes.forEach((m) => {
        if (m.getHierarchyBoundingVectors) {
          const bb = m.getHierarchyBoundingVectors();
          mn = Vector3.Minimize(mn, bb.min); mx = Vector3.Maximize(mx, bb.max);
        }
      });
      const hgt = Math.max(0.01, mx.y - mn.y);
      const s = 1.78 / hgt;
      group.scaling.setAll(s);
      const baseY = -mn.y * s;
      const bones = {};
      if (result.skeletons?.[0]) {
        for (const bn of ["mixamorig:RightHand", "mixamorig:LeftHand", "mixamorig:Spine2", "mixamorig:Head"]) {
          const b = result.skeletons[0].getBoneByName(bn);
          if (b) bones[bn] = b;
        }
      }
      const actions = {};
      for (const g of this.scene.animationGroups) actions[g.name.toLowerCase()] = g;
      if (actions.idle) actions.idle.start(true);
      const mats = { dark: metalMaterialB(this.scene, "#2c2f33", 0.5), glow: plainMaterial(this.scene, "#ffb84d", 0.4) };
      mats.glow.emissiveColor = Color3.FromHexString("#ff9a2e");
      const wep = buildWeaponModel(this.scene, "assault", mats, null);
      group.setEnabled(false);
      this.authored = { ready: true, group, actions, bones, wep, mats, cur: "idle", kind: "assault", baseY };
    } catch (err) {
      this.authored = { failed: true, error: err };
      if (typeof console !== "undefined") console.warn("[ww4] authored soldier unavailable, procedural fallback:", err);
    }
    this._authoredLoading = false;
  }
  _syncAuthored(tac, dt, p3, heading2d, gaitSpeed) {
    const A = this.authored;
    if (!A?.ready) return false;
    if (this.mode === "first") { A.group.setEnabled(false); A.wep.group.setEnabled(false); return true; }
    A.group.setEnabled(true);
    A.group.position.set(p3.x, A.baseY, p3.z);
    A.group.rotation.y = yawOf(heading2d);
    const want = gaitSpeed > 3.4 ? "run" : gaitSpeed > 0.35 ? "walk" : "idle";
    if (want !== A.cur && A.actions[want]) {
      const prev = A.actions[A.cur];
      A.actions[want].setWeightForAllAnimatables(1);
      A.actions[want].start(true, 1.0);
      if (prev && prev !== A.actions[want]) prev.stop();
      A.cur = want;
    }
    const kind = tac.weaponId || "assault";
    if (kind !== A.kind) {
      A.kind = kind;
      A.wep.group.dispose();
      A.wep = buildWeaponModel(this.scene, kind, A.mats, null);
    }
    const hand = A.bones["mixamorig:RightHand"];
    if (hand && tac.weapon === "pulse") {
      A.wep.group.setEnabled(true);
      const hp = hand.getAbsolutePosition();
      const yaw = A.group.rotation.y;
      A.wep.group.position.set(hp.x + Math.sin(yaw) * 0.06, hp.y, hp.z + Math.cos(yaw) * 0.06);
      A.wep.group.rotation.set(0, yaw, 0);
    } else A.wep.group.setEnabled(false);
    return true;
  }
  sync(tac, state, dt) {
    if (!this.ready) return;
    if (this._authoredWanted && !this.authored?.ready && !this.authored?.failed) { this._authoredWanted = false; this._loadAuthored(); }
    if (!this._built) return;
    const r = tac.region;
    this._weatherT++;
    if (this._weatherT % 30 === 0) this._applyWeather(r);
    const p = tac.player;
    const career = state.player.career || {};
    const attacking = tac.weapon === "pulse";
    const inVeh = tac.atlas.piloted ? "atlas" : p.inVehicle ? p.inVehicle : p.inTruck ? "truck" : null;
    if (this.mode === "first") {
      tac._aim3d = Math.atan2(Math.cos(this.yaw + Math.PI), Math.sin(this.yaw + Math.PI));
    } else if (this.mode === "third" && attacking) {
      tac._aim3d = Math.atan2(Math.cos(this.yaw + Math.PI), Math.sin(this.yaw + Math.PI));
    } else tac._aim3d = undefined;

    const fatigue = (state.player.fatigue || 0) / 100;
    const wounded = Math.max(0, 1 - (state.player.health ?? 100) / 100);
    const mud = this._mudAt(tac, p.x, p.y);
    const keyP = "player";
    this._muddy.set(keyP, Math.min(1, (this._muddy.get(keyP) || 0) + (mud > 0.3 ? dt * 0.05 : -dt * 0.004)));
    const wetT = (r.weather === "Rain" || r.weather === "Storm") ? 1 : r.weather === "Snow" ? 0.35 : 0;
    this._wet.set(keyP, (this._wet.get(keyP) || 0) + (wetT - (this._wet.get(keyP) || 0)) * dt * 0.3);
    const nearPoint = tac.points.some((pt) => !pt.done && Math.hypot(pt.x - p.x, pt.y - p.y) < 70);
    const srcSpd = Math.hypot(p.vx || 0, p.vy || 0);
    const gaitSpd = Math.min(7.5, srcSpd * 0.028);
    let pMode = gaitSpd > 3.6 ? "run" : gaitSpd > 0.35 ? "walk" : "stand";
    if (inVeh) pMode = "seated";
    else if (tac.weapon === "tool" && nearPoint && gaitSpd < 0.4) pMode = "kneel";
    const playerSpeedForGait = inVeh ? 0 : gaitSpd;
    const specP = { seed: "pl-" + state.player.callsign, faction: "lantern", role: career.specialization || "infantry", rankIndex: career.rankIndex || 0, callsign: state.player.callsign, weaponKind: tac.weaponId || "assault", detail: "hero" };
    const rigP = this._rigFor(keyP, specP);
    if (rigP.spec.weaponKind !== specP.weaponKind) rigP.setWeapon(specP.weaponKind);
    const poseP = {
      speed: playerSpeedForGait, mode: pMode, fatigue, wounded,
      aimBlend: attacking && !inVeh ? 0.92 : inVeh ? 0.1 : 0.22,
      aimPitch: this.mode === "first" ? -this.pitch * 0.4 : 0.02,
      aimYawLocal: 0, lookYaw: 0, lookPitch: this.mode === "first" ? -this.pitch * 0.35 : 0.05,
      muddy: Math.max(0, this._muddy.get(keyP) || 0), wet: this._wet.get(keyP) || 0,
      sink: mud > 0.62 && !inVeh ? 0.07 : mud > 0.35 && !inVeh ? 0.03 : 0,
      slip: mud > 0.6 && !inVeh ? Math.sin(performance.now() * 0.002) * 0.14 : 0,
      wind: r.wind || 0,
      stumbleKick: tac._stumbleKick || 0,
    };
    tac._stumbleKick = 0;
    const pHeading = attacking && !inVeh && this.mode !== "cinematic" ? tac._aim3d ?? p.angle : (srcSpd > 12 ? Math.atan2(p.vy || 0, p.vx || 0) : p.angle);
    const authoredLive = this.authoredEnabled && this.authored?.ready;
    this._syncSoldier(keyP, specP, { x: p.x, y: p.y }, pHeading, { ...poseP, speed: playerSpeedForGait }, dt);
    if (authoredLive && !inVeh) {
      this._syncAuthored(tac, dt, to3(p.x, p.y), pHeading, playerSpeedForGait);
    } else if (this.authored?.group) { this.authored.group.setEnabled(false); this.authored.wep?.group.setEnabled(false); }
    rigP.group.setEnabled(!authoredLive && this.mode !== "first" && (!inVeh || (inVeh === "tank" && tac.station === "commander")));
    if (!authoredLive && inVeh === "tank" && tac.station === "commander") {
      const tv = this.vehicles.get("tank");
      if (tv) {
        rigP.group.setEnabled(true);
        const tp = tv.group.getAbsolutePosition();
        rigP.group.position.set(tp.x, 1.15, tp.z);
        rigP.group.rotation.y = tv.group.rotation.y;
      }
    }

    tac.mates.forEach((mt, i) => {
      const key = "mate" + i;
      const sp = { seed: "mate-" + mt.name, faction: "lantern", role: mt.role || "infantry", weaponKind: "assault", detail: "full" };
      const spd = Math.min(7, Math.hypot(mt.vx || 0, mt.vy || 0) * 0.028);
      this._syncSoldier(key, sp, mt, mt.angle ?? 0, {
        speed: spd > 0 ? spd : undefined, mode: spd > 3.6 ? "run" : spd > 0.35 ? "walk" : "stand",
        aimBlend: attacking ? 0.7 : 0.15, fatigue: 0.3, wounded: 0,
        visible: !inVeh, muddy: 0.2, wet: this._wet.get(keyP) || 0, wind: r.wind || 0,
      }, dt);
    });

    tac.patrols.slice(0, 10).forEach((pa, i) => {
      const key = "patrol" + i;
      const sp = { seed: "patrol-" + i + "-" + (pa.home?.x || i), faction: "hostile", role: "infantry", weaponKind: "assault", detail: "low" };
      const disabled = tac.time < (pa.disabledUntil || 0);
      const near = Math.hypot(pa.x - p.x, pa.y - p.y) < 300;
      const heading = disabled ? (pa.angle ?? 0) : near ? Math.atan2(p.y - pa.y, p.x - pa.x) : (pa.angle ?? (pa.dir > 0 ? 0.3 : Math.PI - 0.3));
      this._syncSoldier(key, sp, pa, heading, {
        mode: disabled ? "prone" : "walk", speed: disabled ? 0 : undefined,
        aimBlend: near && !disabled ? 0.9 : 0.15, fatigue: 0.25, wounded: disabled ? 0.7 : 0,
        lookYaw: 0, muddy: 0.25, wet: this._wet.get(keyP) || 0,
      }, dt);
    });

    const syncVeh = (key, obj, yOff = 0, pitchTilt = 0) => {
      const v = this.vehicles.get(key); if (!v || !obj) return;
      const p3 = to3(obj.x, obj.y);
      v.group.position.set(p3.x, yOff, p3.z);
      v.group.rotation.set(pitchTilt, yawOf(obj.angle || 0), 0);
      const spd = Math.hypot(obj.vx || 0, obj.vy || 0) * S;
      v.wheelA = (v.wheelA || 0) + spd * dt * 1.4;
      v.wheels.forEach((w) => { w.rotation.x = v.wheelA; });
      if (v.rotor) v.rotor.rotation.y += dt * (obj.disabled ? 0.4 : 22);
      if (v.group.userDataTailRotor) v.group.userDataTailRotor.rotation.x += dt * 30;
      if (v.turret && key !== "siege") v.turret.rotation.y = yawOf(tac._aim3d ?? obj.angle) - v.group.rotation.y;
      if (v.legs) {
        const ph = (this._soldierDist.get("player") || 0) * 1.4 + tac.time * (spd > 0.2 ? 2.6 : 0.4);
        v.legs.forEach((L) => {
          const s = Math.sin(ph + L.phase);
          L.hip.rotation.x = s * 0.22;
          L.shin.rotation.x = Math.max(0, Math.sin(ph + L.phase + 0.8)) * 0.35;
        });
      }
      if (obj.disabled) this._emitSmoke(p3, dt, 2.4);
    };
    const heliBob = Math.sin(tac.time * 2.1) * 0.18;
    syncVeh("truck", tac.truck);
    syncVeh("apc", tac.motor.apc, 0, this._mudAt(tac, tac.motor.apc.x, tac.motor.apc.y) > 0.5 ? 0.03 : 0);
    syncVeh("tank", tac.motor.tank, 0, this._mudAt(tac, tac.motor.tank.x, tac.motor.tank.y) > 0.45 ? 0.025 : 0);
    syncVeh("heli", tac.motor.heli, tac.motor.heli.disabled ? 0 : 2.7 + heliBob);
    syncVeh("atlas", tac.atlas);
    const sv = this.vehicles.get("siege");
    if (sv && tac.region.siege) {
      const sp3 = to3(tac.region.siege.x, tac.region.siege.y);
      sv.group.position.copyFrom(sp3);
      sv.group.rotation.y = yawOf(Math.atan2(p.y - tac.region.siege.y, p.x - tac.region.siege.x));
      (sv.group.userDataNodes || []).forEach((n, i) => {
        const alive = (tac.siegeNodes?.[i] ?? 1) > 0;
        const mat = n.material;
        if (mat) {
          mat.emissiveColor = Color3.FromHexString(alive ? "#ff6a1e" : "#14100c");
          if ("emissiveIntensity" in mat) mat.emissiveIntensity = alive ? 2 + Math.sin(tac.time * 5 + i) * 0.6 : 0.05;
        }
        if (!alive && Math.random() < 0.01) this._emitSmoke(sp3.add(new Vector3((i - 1) * 3, 5.5, 5)), dt, 1);
      });
      if (tac.siegeNodes && tac.siegeNodes.some((n) => n <= 0)) this._emitSmoke(sp3.add(new Vector3(0, 8, 0)), dt, 1);
    }

    this.pulsePool.forEach((m, i) => {
      const pu = tac.pulses[i];
      if (!pu) { m.isVisible = false; return; }
      m.isVisible = true;
      const p3 = to3(pu.x, pu.y);
      const heliAlt = p.inVehicle === "heli" ? 3.4 : 1.25;
      m.position.set(p3.x, heliAlt + (pu.hostile ? 0.1 : 0), p3.z);
      m.rotation.set(0, yawOf(Math.atan2(pu.vy, pu.vx)), 0);
    });

    this.pointMeshes.forEach((g) => {
      const { ringMat, beamMat, pt } = g.userData;
      const done = !!pt.done;
      const isOrderPt = !done && tac.commanderOrder?.pointId != null && tac.commanderOrder.pointId === pt.id;
      beamMat.alpha = done ? 0.04 : isOrderPt ? 0.3 + Math.sin(tac.time * 5) * 0.09 : 0.13 + Math.sin(tac.time * 3) * 0.04;
      beamMat.albedoColor = Color3.FromHexString(done ? "#7fb069" : isOrderPt ? "#6db3ff" : "#ffd166");
      if (ringMat) ringMat.alpha = done ? 0.5 : 0.95;
      g.position.y = Math.sin(tac.time * 2 + pt.x) * 0.03;
    });
    if (this.hq?.userDataFlag) this.hq.userDataFlag.rotation.x = Math.sin(tac.time * 6) * 0.08;
    if (this.shadowBlob) {
      this.shadowBlob.position.x += dt * 1.1; this.shadowBlob.position.z += dt * 0.45;
      if (this.shadowBlob.position.x > 30) { this.shadowBlob.position.x = -30; this.shadowBlob.position.z = -12 + Math.random() * 8; }
    }
    if (this.precip && this.precip.isVisible) {
      const pp = to3(p.x, p.y);
      this.precip.emitter = pp;
    }
    this._updateSmoke(dt);
    this._updateCamera(tac, dt);
    this.scene.render();
  }
  _emitSmoke(at, dt, height = 1) {
    this._smokeAcc = (this._smokeAcc || 0) + dt * 7;
    while (this._smokeAcc > 1) {
      this._smokeAcc -= 1;
      const sp = this.smokePool.find((s) => !s.isVisible);
      if (!sp) return;
      sp.isVisible = true;
      sp.position.set(at.x + (Math.random() - 0.5) * 0.8, height + Math.random() * 0.4, at.z + (Math.random() - 0.5) * 0.8);
      sp.userDataLife = 0;
      if ("width" in sp) { sp.width = 0.8; sp.height = 0.8; }
    }
  }
  _updateSmoke(dt) {
    const wind = this.tac?.region.wind || 8;
    for (const sp of this.smokePool) {
      if (!sp.isVisible) continue;
      sp.userDataLife += dt * 0.35;
      const L = sp.userDataLife;
      if (L >= 1) { sp.isVisible = false; continue; }
      sp.position.y += dt * 1.6;
      sp.position.x += dt * wind * 0.06;
      const s = 0.8 + L * 3.4;
      if ("width" in sp) { sp.width = s; sp.height = s; }
    }
  }
  _updateCamera(tac, dt) {
    const p = tac.player;
    const pp = to3(p.x, p.y);
    const speed = Math.hypot(p.vx || 0, p.vy || 0);
    if (this.mode === "first") {
      const headY = p.inVehicle === "heli" ? 3.6 : 1.62;
      const aimYawW = this.yaw + Math.PI; // character-facing yaw (world)
      const fwd = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); // camera-forward on ground plane
      const camPos = new Vector3(pp.x + fwd.x * 0.1, headY, pp.z + fwd.z * 0.1);
      this.camera.position.copyFrom(camPos);
      const pitchA = this.pitch;
      const lookDir = new Vector3(Math.sin(this.yaw) * Math.cos(pitchA), -Math.sin(pitchA), Math.cos(this.yaw) * Math.cos(pitchA));
      this.camera.setTarget(camPos.add(lookDir.scale(10)));
      if (this.fp) {
        const fp = this.fp;
        if (fp.kind !== (tac.weaponId || "assault") || fp.modeTool !== (tac.weapon !== "pulse")) {
          fp.kind = tac.weaponId || "assault"; fp.modeTool = tac.weapon !== "pulse"; fp.reloadT = 0.55;
          fp.wep.group.dispose();
          fp.wep = buildWeaponModel(this.scene, fp.kind, fp.mats, null);
          fp.wep.group.parent = fp.wepHolder;
        }
        fp.reloadT = Math.max(0, fp.reloadT - dt);
        const dip = fp.reloadT > 0 ? Math.sin((0.55 - fp.reloadT) / 0.55 * Math.PI) : 0;
        const moving = speed > 20;
        fp.bobPh += dt * (moving ? speed * 0.045 : 2);
        const bob = moving ? Math.sin(fp.bobPh * 2) * 0.012 : Math.sin(fp.bobPh) * 0.002;
        fp.wepHolder.position.set(-0.13, -0.16 + bob - dip * 0.14, 0.42 - dip * 0.06);
        fp.wepHolder.rotation.set(dip * 0.7, (this.lookVel || 0) * -0.02, 0);
        fp.armL.position.set(0.24, -0.22 + bob * 0.7, 0.1);
        fp.armR.position.set(-0.24, -0.22 - bob * 0.7, 0.1);
        fp.wep.group.setEnabled(tac.weapon === "pulse");
      }
      this.lookVel = (this.lookVel || 0) * 0.82;
      return;
    }
    if (this.mode === "cinematic") {
      const pt = tac.points.find((q) => !q.done) || tac.points[0];
      const tp = pt ? to3(pt.x, pt.y) : pp;
      const mid = pp.add(tp.subtract(pp).scale(0.35));
      const a = performance.now() * 0.00006;
      this.camera.position.set(mid.x + Math.sin(a) * 10, 3.4 + Math.sin(a * 0.7) * 1.2, mid.z + Math.cos(a) * 10);
      this.camera.setTarget(new Vector3(mid.x, 1.1, mid.z));
      return;
    }
    const target = new Vector3(pp.x, 1.45, pp.z);
    const dist = this.dist;
    const cx = target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
    const cy = Math.max(0.7, target.y + Math.sin(this.pitch) * dist);
    const cz = target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
    if (!this._camPos) this._camPos = new Vector3(cx, cy, cz);
    const k = 1 - Math.pow(0.0001, dt);
    this._camPos.x += (cx - this._camPos.x) * k;
    this._camPos.y += (cy - this._camPos.y) * k;
    this._camPos.z += (cz - this._camPos.z) * k;
    const safe = clipCamera(target, this._camPos, this._cameraObstacles || []);
    this.camera.position.set(safe.x, safe.y, safe.z);
    this.camera.setTarget(target);
    this.sun.position.set(pp.x + 28, 42, pp.z + 16);
    this.sun.setTargetToMesh?.(undefined);
  }
  dispose() {
    this._disposed = true;
    try { this._ro?.disconnect?.(); } catch (_) {}
    this._clear();
    try {
      this.fp?.group.dispose(false, true);
      this.authored?.wep?.group.dispose(false, true);
      this.authored?.group.dispose(false, true);
    } catch (_) {}
    try { this.engine?.dispose?.(); } catch (_) {}
    if (this.canvas && this.canvas.parentElement === this.container) this.container.removeChild(this.canvas);
  }
}
