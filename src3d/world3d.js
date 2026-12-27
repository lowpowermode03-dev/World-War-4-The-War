// WORLD WAR 4: THE WAR — real-time 3D battlefield layer (Three.js).
// Presentation layer over the authoritative 2D tactical simulation: same
// mud patches, roads, buildings, vehicles, pulses and squad; rendered as
// modelled 3D with shadows, weather, smoke and damage. Camera modes:
// third-person orbit, first-person (animated view-model arms + weapon),
// and cinematic. Swapping in authored GLTF assets later only needs new
// builders behind buildVehicle3D()/buildSoldier() — the sync contract
// (tac state in, poses out) stays the same.
import * as THREE from "./vendor/three.module.min.js";
import { buildSoldier, buildWeaponModel, updateSoldier } from "./soldier3d.js";
import { fabricMaterial, vehicleMaterial, metalMaterial, rubberMaterial, glassMaterial, facadeMaterial, groundTexture, puffTexture, ringTexture, skinMaterial } from "./textures.js";
import { mulberry32, makeSoldierSpec } from "./characters.js";

const S = 0.055; // 2D px → metres
const to3 = (x, y) => new THREE.Vector3((x - 480) * S, 0, (y - 270) * S);
const yawOf = (a2d) => Math.atan2(Math.cos(a2d), Math.sin(a2d)); // 2D angle → three yaw (forward +Z)

function bx(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; }
function cyl(rt, rb, h, mat, seg = 12) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = true; return m; }

// ---------------- vehicle builders ----------------
function wheel(r, w, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), mat);
  m.rotation.z = Math.PI / 2; m.castShadow = true; return m;
}
export function buildVehicle3D(kind, mats) {
  const g = new THREE.Group();
  const wheels = [];
  let rotor = null, turret = null, legs = null;
  if (kind === "truck") {
    const body = bx(1.7, 0.85, 4.4, mats.paint); body.position.y = 0.95; g.add(body);
    const bed = bx(1.8, 0.7, 2.3, mats.paintDark); bed.position.set(0, 1.7, -0.9); g.add(bed);
    const cab = bx(1.65, 0.75, 1.1, mats.paint); cab.position.set(0, 1.25, 1.85); g.add(cab);
    const shield = bx(1.5, 0.5, 0.06, mats.glass); shield.position.set(0, 1.45, 2.42); shield.rotation.x = -0.25; g.add(shield);
    for (const [x, z] of [[-0.85, 1.7], [0.85, 1.7], [-0.85, -1.4], [0.85, -1.4], [-0.85, -0.5], [0.85, -0.5]]) {
      const w = wheel(0.42, 0.3, mats.rubber); w.position.set(x, 0.42, z); g.add(w); wheels.push(w);
    }
    const hl = bx(0.22, 0.12, 0.05, mats.light); hl.position.set(-0.55, 1.05, 2.42); g.add(hl);
    const hr = hl.clone(); hr.position.x = 0.55; g.add(hr);
  } else if (kind === "apc") {
    const hull = bx(2.2, 1.0, 4.6, mats.paint); hull.position.y = 1.05; g.add(hull);
    const nose = bx(2.1, 0.6, 1.0, mats.paint); nose.position.set(0, 0.85, 2.6); nose.rotation.x = 0.4; g.add(nose);
    const top = bx(2.0, 0.35, 3.4, mats.paintDark); top.position.set(0, 1.7, -0.3); g.add(top);
    turret = new THREE.Group(); turret.position.set(0, 1.95, 0.9);
    const tm = cyl(0.55, 0.65, 0.4, mats.paint); turret.add(tm);
    const barrel = cyl(0.045, 0.045, 1.5, mats.dark); barrel.rotation.x = Math.PI / 2; barrel.position.z = 1.1; turret.add(barrel);
    g.add(turret);
    for (let i = 0; i < 4; i++) for (const sx of [-1.08, 1.08]) {
      const w = wheel(0.48, 0.32, mats.rubber); w.position.set(sx, 0.48, 1.9 - i * 1.25); g.add(w); wheels.push(w);
    }
  } else if (kind === "tank") {
    const hull = bx(2.6, 0.95, 5.6, mats.paint); hull.position.y = 1.15; g.add(hull);
    for (const sx of [-1.35, 1.35]) {
      const track = bx(0.55, 1.0, 5.9, mats.rubber); track.position.set(sx, 0.62, 0); g.add(track);
      for (let i = 0; i < 6; i++) { const w = wheel(0.34, 0.2, mats.dark); w.position.set(sx * 1.02, 0.38, 2.4 - i * 0.95); g.add(w); wheels.push(w); }
    }
    turret = new THREE.Group(); turret.position.set(0, 2.0, 0.3);
    const tm = bx(1.9, 0.75, 2.6, mats.paint); tm.position.y = 0.3; turret.add(tm);
    const barrel = cyl(0.07, 0.08, 3.4, mats.dark); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.35, 2.8); turret.add(barrel);
    const hatch = cyl(0.32, 0.32, 0.12, mats.paintDark); hatch.position.set(-0.45, 0.72, -0.5); turret.add(hatch);
    const sight = bx(0.3, 0.18, 0.3, mats.glass); sight.position.set(0.5, 0.55, 1.1); turret.add(sight);
    g.add(turret);
    const skirt = bx(2.9, 0.25, 5.9, mats.paintDark); skirt.position.y = 1.28; g.add(skirt);
  } else if (kind === "heli") {
    const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.6, 4, 12), mats.paint);
    fus.rotation.x = Math.PI / 2; fus.castShadow = true; g.add(fus);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 10), mats.glass);
    nose.scale.set(0.9, 0.8, 1); nose.position.set(0, -0.05, 1.9); g.add(nose);
    const boom = cyl(0.16, 0.3, 3.6, mats.paint); boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.15, -3.4); g.add(boom);
    const tail = bx(0.08, 0.9, 0.5, mats.paint); tail.position.set(0, 0.45, -5.1); g.add(tail);
    const tr = bx(0.04, 1.3, 0.08, mats.dark); tr.position.set(0.18, 0.45, -5.15); g.add(tr);
    rotor = new THREE.Group(); rotor.position.set(0, 0.95, 0.3);
    for (let i = 0; i < 2; i++) { const b = bx(9.5, 0.04, 0.32, mats.dark); b.rotation.y = i * Math.PI / 2; rotor.add(b); }
    g.add(rotor);
    for (const sx of [-0.8, 0.8]) {
      const skid = cyl(0.05, 0.05, 3.0, mats.dark); skid.rotation.x = Math.PI / 2; skid.position.set(sx, -1.25, 0.4); g.add(skid);
      const leg1 = cyl(0.04, 0.04, 0.8, mats.dark); leg1.position.set(sx, -0.85, 1.2); leg1.rotation.z = sx > 0 ? 0.4 : -0.4; g.add(leg1);
      const leg2 = leg1.clone(); leg2.position.z = -0.6; g.add(leg2);
    }
    const stub = bx(0.5, 0.18, 2.2, mats.paintDark); stub.position.set(0, -0.35, 0.6); g.add(stub);
    g.userData.tailRotor = tr;
  } else if (kind === "atlas") {
    const bodyM = bx(3.2, 1.9, 5.2, mats.paint); bodyM.position.y = 3.1; g.add(bodyM);
    const deck = bx(2.8, 0.5, 4.4, mats.paintDark); deck.position.y = 4.25; g.add(deck);
    const cab = bx(2.4, 1.1, 1.4, mats.glass); cab.position.set(0, 3.4, 2.7); g.add(cab);
    legs = [];
    for (const [sx, sz] of [[-1.7, 1.9], [1.7, 1.9], [-1.7, -1.9], [1.7, -1.9]]) {
      const hip = new THREE.Group(); hip.position.set(sx, 2.9, sz);
      const upper = bx(0.42, 2.6, 0.5, mats.paintDark); upper.position.set(sx > 0 ? 0.55 : -0.55, -1.2, 0); upper.rotation.z = sx > 0 ? -0.42 : 0.42; hip.add(upper);
      const shin = new THREE.Group(); shin.position.set(sx > 0 ? 1.05 : -1.05, -2.35, 0);
      const sm = bx(0.36, 2.5, 0.42, mats.paint); sm.position.y = -1.15; shin.add(sm);
      const foot = bx(0.8, 0.25, 1.1, mats.dark); foot.position.set(0, -2.42, 0.15); shin.add(foot);
      hip.add(shin); g.add(hip);
      legs.push({ hip, shin, phase: (sx < 0 ? 0 : Math.PI) + (sz < 0 ? Math.PI : 0) });
    }
  } else if (kind === "siege") {
    const deck = bx(7.5, 2.2, 11, mats.paint); deck.position.y = 7.5; g.add(deck);
    const keep = bx(4.5, 2.6, 5, mats.paintDark); keep.position.set(0, 9.8, -1.5); g.add(keep);
    for (const [sx, sz] of [[-3.2, 4.2], [3.2, 4.2], [-3.2, -4.2], [3.2, -4.2]]) {
      const leg = cyl(0.55, 0.75, 7, mats.dark); leg.position.set(sx, 3.5, sz); g.add(leg);
      const foot = bx(2.2, 0.8, 2.2, mats.dark); foot.position.set(sx, 0.4, sz); g.add(foot);
    }
    turret = new THREE.Group(); turret.position.set(0, 8.8, 4.5);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), mats.paintDark));
    const cannon = cyl(0.28, 0.34, 4.5, mats.dark); cannon.rotation.x = Math.PI / 2; cannon.position.z = 2.6; turret.add(cannon);
    turret.children.forEach((c) => (c.castShadow = true));
    g.add(turret);
    g.userData.nodes = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 22), mats.nodeGlow.clone());
      ring.position.set((i - 1) * 3.1, 5.2, 5.6); ring.castShadow = true;
      g.add(ring); g.userData.nodes.push(ring);
    }
  }
  return { group: g, wheels, rotor, turret, legs };
}

export class World3D {
  constructor(container, opts = {}) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 400);
    this.hemi = new THREE.HemisphereLight(0xbdd3e8, 0x55604a, 0.85);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 24; sc.bottom = -24; sc.near = 5; sc.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.position.set(28, 42, 16);
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.mode = "third";
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 7.5;
    this.soldiers = new Map();
    this.vehicles = new Map();
    this.sharedMats = {
      _cache: new Map(),
      uniform(faction, seed) {
        const k = faction + "|" + (seed % 5);
        if (!this._cache.has(k)) {
          const m = fabricMaterial(faction, seed);
          this._cache.set(k, m);
        }
        return this._cache.get(k).clone();
      },
    };
    this._bindPointer();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);
    this.resize();
  }
  resize() {
    const w = this.container.clientWidth || 960, h = this.container.clientHeight || 540;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  _bindPointer() {
    const el = this.renderer.domElement;
    let drag = false, lx = 0, ly = 0;
    el.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      this.yaw -= dx * 0.005;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, this.mode === "first" ? -1.2 : 0.06, this.mode === "first" ? 1.2 : 1.25);
      this.lookVel = (this.lookVel || 0) + dx * 0.02;
    });
    const end = () => (drag = false);
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.01, 3.5, 16); }, { passive: false });
    el.style.touchAction = "none";
  }
  setMode(mode) {
    this.mode = mode;
    if (mode === "first") { this.fp = this.fp || this._buildFirstPerson(); this.fp.group.visible = true; }
    else if (this.fp) this.fp.group.visible = false;
    if (mode === "third") { this.pitch = Math.max(0.15, this.pitch); }
  }
  _buildFirstPerson() {
    const group = new THREE.Group();
    const sleeve = fabricMaterial("lantern", 42);
    const glove = new THREE.MeshStandardMaterial({ color: 0x3c4034, roughness: 0.95 });
    const mkArm = (side) => {
      const a = new THREE.Group();
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 12), sleeve);
      fore.rotation.x = Math.PI / 2 - 0.35; fore.position.set(0, -0.05, 0.1); fore.castShadow = false; a.add(fore);
      const hand = new THREE.Group(); hand.position.set(0, -0.02, 0.28);
      const palm = bx(0.075, 0.045, 0.11, glove); palm.castShadow = false; hand.add(palm);
      for (let i = 0; i < 4; i++) { const f = bx(0.016, 0.03, 0.06, glove); f.position.set((i - 1.5) * 0.02, -0.028, 0.04); f.rotation.x = 0.7; hand.add(f); }
      a.add(hand);
      a.position.set(side * 0.24, -0.22, 0.1);
      return a;
    };
    const armR = mkArm(-1), armL = mkArm(1);
    const mats = { dark: metalMaterial(0x2c2f33, 0.5), glow: new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9a2e, emissiveIntensity: 1.6 }) };
    const wep = buildWeaponModel("assault", mats);
    const wepHolder = new THREE.Group(); wepHolder.add(wep.group); wepHolder.position.set(-0.13, -0.16, 0.42);
    group.add(armR, armL, wepHolder);
    this.camera.add(group);
    this.scene.add(this.camera);
    return { group, armR, armL, wepHolder, wep, kind: "assault", reloadT: 0, bobPh: 0 };
  }

  build(tac, state, roadSegs = []) {
    const bKey = (tac.assignment?.id || "?") + "|" + tac.region.id;
    if (this._built && this._builtFor === bKey) return;
    this._builtFor = bKey;
    this._clear();
    this.tac = tac; this.state = state;
    const r = tac.region;
    // terrain
    const groundTex = groundTexture({ mudPatches: tac.mudPatches, roadSegs: roadSegs.map((sg) => (Array.isArray(sg) ? { x1: sg[0], y1: sg[1], x2: sg[2], y2: sg[3] } : sg)), weather: r.weather, seed: 11 });
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0 });
    this.groundMat = groundMat;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(52.8, 29.7, 72, 40), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const pos = ground.geometry.attributes.position;
    const rng = mulberry32(99);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const d = Math.hypot(x, y);
      pos.setZ(i, Math.sin(x * 0.22) * Math.cos(y * 0.3) * 0.18 + (rng() - 0.5) * 0.05 * Math.min(1, d / 10));
    }
    ground.geometry.computeVertexNormals();
    this.scene.add(ground); this._built = ground;
    // roads ribbon slightly above ground where terrain jitters
    // trees
    const trunkG = new THREE.CylinderGeometry(0.09, 0.14, 1.6, 6);
    const folG = new THREE.ConeGeometry(1.15, 3.4, 8);
    const trunkM = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
    const folM = new THREE.MeshStandardMaterial({ color: r.weather === "Snow" ? 0x9fb4a4 : 0x44583a, roughness: 1 });
    const N = 130;
    const trunks = new THREE.InstancedMesh(trunkG, trunkM, N);
    const fols = new THREE.InstancedMesh(folG, folM, N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const rr = mulberry32(1234);
    for (let i = 0; i < N; i++) {
      const x = (rr() - 0.5) * 50, z = (rr() - 0.5) * 28;
      const s = 0.8 + rr() * 0.9;
      e.set(0, rr() * 6.28, 0); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, 0.8 * s, z), q, new THREE.Vector3(s, s, s)); trunks.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, (1.6 + 1.6) * s, z), q, new THREE.Vector3(s, s, s)); fols.setMatrixAt(i, m4);
    }
    this.scene.add(trunks, fols); this._trees = [trunks, fols];
    // buildings
    this.buildingMeshes = [];
    tac.buildings.forEach((b, i) => {
      const w3 = b.w * S + 0.8, d3 = b.h * S + 0.8, h3 = 4 + ((i * 37) % 5);
      const mat = facadeMaterial(i + 1, !!b.dmg);
      const mesh = bx(w3, h3, d3, mat);
      const p = to3(b.x + b.w / 2, b.y + b.h / 2);
      mesh.position.set(p.x, h3 / 2, p.z);
      mesh.rotation.y = yawOf(Math.atan2(Math.sin(i), Math.cos(i * 1.7))) * 0.06;
      this.scene.add(mesh); this.buildingMeshes.push(mesh);
      const roof = bx(w3 * 1.02, 0.18, d3 * 1.02, new THREE.MeshStandardMaterial({ color: 0x4a443c, roughness: 1 }));
      roof.position.set(p.x, h3 + 0.09, p.z); roof.rotation.y = mesh.rotation.y; this.scene.add(roof);
    });
    // objective points + HQ
    this.pointMeshes = [];
    const ringTexA = ringTexture("#ffd166"), ringTexG = ringTexture("#7fb069");
    tac.points.forEach((pt) => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 32), new THREE.MeshBasicMaterial({ map: ringTexA, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 6, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = 3; grp.add(beam);
      const p = to3(pt.x, pt.y); grp.position.copy(p);
      grp.userData = { ring, beam, pt };
      this.scene.add(grp); this.pointMeshes.push(grp);
    });
    const hq = new THREE.Group();
    const hqRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.1, 36), new THREE.MeshBasicMaterial({ map: ringTexG, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    hqRing.rotation.x = -Math.PI / 2; hqRing.position.y = 0.05; hq.add(hqRing);
    const hqPos = to3(56, 486); hq.position.copy(hqPos);
    for (let i = 0; i < 4; i++) { const crate = bx(1.1, 0.7, 1.1, new THREE.MeshStandardMaterial({ color: 0x6d6248, roughness: 1 })); crate.position.set(-2.4 + (i % 2) * 1.3, 0.35 + Math.floor(i / 2) * 0.72, 1.8); crate.rotation.y = i * 0.4; hq.add(crate); }
    const pole = cyl(0.05, 0.05, 5, metalMaterial(0x888888, 0.4)); pole.position.set(2.2, 2.5, -1.6); hq.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85, 8, 3), new THREE.MeshStandardMaterial({ color: 0xd7a441, side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(2.95, 4.55, -1.6); hq.add(flag); hq.userData.flag = flag;
    this.scene.add(hq); this.hq = hq;
    // carrier shadow
    this.shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    this.shadowBlob.rotation.x = -Math.PI / 2; this.shadowBlob.position.set(-20, 0.04, -8);
    this.scene.add(this.shadowBlob);
    // rain/snow
    this._makePrecip();
    // pulses pool
    this.pulsePool = [];
    const pulseGeo = new THREE.CapsuleGeometry(0.035, 0.5, 2, 6);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: 0xffc46b }));
      m.visible = false; this.scene.add(m); this.pulsePool.push(m);
    }
    // smoke pool
    this.smokePool = [];
    const smokeTex = puffTexture("rgba(70,66,60,0.55)", "rgba(70,66,60,0)");
    for (let i = 0; i < 60; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false }));
      sp.visible = false; sp.userData = { life: Math.random() };
      this.scene.add(sp); this.smokePool.push(sp);
    }
    this._smokeT = 0;
    // vehicles
    this._vehMats = {
      paint: vehicleMaterial("lantern", 21),
      paintDark: new THREE.MeshStandardMaterial({ color: 0x3d4438, roughness: 0.9 }),
      dark: metalMaterial(0x2c2f33, 0.45),
      rubber: rubberMaterial(), glass: glassMaterial(),
      light: new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffdf80, emissiveIntensity: 1.2 }),
      nodeGlow: new THREE.MeshStandardMaterial({ color: 0xff8a4d, emissive: 0xff6a1e, emissiveIntensity: 2 }),
    };
    const mk = (key, kind, obj) => {
      const v = buildVehicle3D(kind, this._vehMats);
      this.scene.add(v.group);
      this.vehicles.set(key, { ...v, obj, kind, prevPos: null, wheelA: 0 });
      return v;
    };
    mk("truck", "truck", tac.truck);
    mk("apc", "apc", tac.motor.apc);
    mk("tank", "tank", tac.motor.tank);
    mk("heli", "heli", tac.motor.heli);
    mk("atlas", "atlas", tac.atlas);
    if (tac.region.siege) mk("siege", "siege", null);
    // soldiers: player + mates + patrols (lazy by key)
    this._soldierDist = new Map();
    this._prevPos = new Map();
    this._muddy = new Map(); this._wet = new Map();
    this._applyWeather(r);
    this.resize();
  }
  _makePrecip() {
    const N = 2400;
    const posArr = new Float32Array(N * 3);
    const rr = mulberry32(7);
    for (let i = 0; i < N; i++) { posArr[i * 3] = (rr() - 0.5) * 64; posArr[i * 3 + 1] = rr() * 22; posArr[i * 3 + 2] = (rr() - 0.5) * 44; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    this.precip = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbdd3e6, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false }));
    this.precip.visible = false;
    this.scene.add(this.precip);
  }
  _applyWeather(r) {
    const w = r.weather;
    const fogCol = { Clear: 0xcfe0ee, Rain: 0x8fa3b5, Storm: 0x6d7f92, Snow: 0xdfe6ea, Fog: 0xc3ccd2, Heat: 0xe6d3ae, Wind: 0xb8c4c4 }[w] || 0xcfe0ee;
    this.scene.background = new THREE.Color(fogCol);
    this.scene.fog = new THREE.FogExp2(fogCol, { Clear: 0.004, Rain: 0.011, Storm: 0.017, Snow: 0.013, Fog: 0.042, Heat: 0.005, Wind: 0.008 }[w] || 0.006);
    this.sun.intensity = { Clear: 2.4, Rain: 1.2, Storm: 0.75, Snow: 1.5, Fog: 0.9, Heat: 2.6, Wind: 1.9 }[w] || 2;
    this.sun.color.set({ Clear: 0xfff2d8, Rain: 0xcdd9e2, Storm: 0xaebdc9, Snow: 0xeef2f4, Fog: 0xdfe4e6, Heat: 0xffdfae, Wind: 0xf2ead8 }[w] || 0xfff2d8);
    this.hemi.intensity = w === "Storm" ? 0.55 : 0.85;
    if (this.precip) this.precip.visible = (w === "Rain" || w === "Storm" || w === "Snow");
    if (this.precip) this.precip.material.size = w === "Snow" ? 0.14 : 0.08;
    if (this.groundMat && (w === "Rain" || w === "Storm")) this.groundMat.roughness = 0.7;
  }
  _clear() {
    if (this._built) { this.scene.remove(this._built); this._built = null; }
    if (this._trees) { this._trees.forEach((t) => this.scene.remove(t)); this._trees = null; }
    (this.buildingMeshes || []).forEach((b) => this.scene.remove(b));
    (this.pointMeshes || []).forEach((p) => this.scene.remove(p));
    if (this.hq) this.scene.remove(this.hq);
    if (this.shadowBlob) this.scene.remove(this.shadowBlob);
    for (const [k, s] of this.soldiers) { this.scene.remove(s.group); this.soldiers.delete(k); }
    for (const [k, v] of this.vehicles) { this.scene.remove(v.group); this.vehicles.delete(k); }
    (this.pulsePool || []).forEach((p) => this.scene.remove(p));
    (this.smokePool || []).forEach((p) => this.scene.remove(p));
    this.buildingMeshes = []; this.pointMeshes = [];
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
  _syncSoldier(key, seedFn, pos2d, heading2d, pose, dt) {
    const rig = this._rigFor(key, seedFn());
    if (!rig) return null;
    const p3 = to3(pos2d.x, pos2d.y);
    const prev = this._prevPos.get(key);
    if (prev) {
      const dd = Math.hypot(p3.x - prev.x, p3.z - prev.z);
      this._soldierDist.set(key, (this._soldierDist.get(key) || 0) + dd);
      pose.speed = pose.speed ?? (dt > 0 ? dd / dt : 0);
      pose.accelX = pose.accelX ?? 0;
    }
    this._prevPos.set(key, p3.clone());
    pose.dist = this._soldierDist.get(key) || 0;
    rig.group.position.set(p3.x, pose.yOff || 0, p3.z);
    rig.group.rotation.y = yawOf(heading2d);
    rig.group.visible = pose.visible !== false;
    updateSoldier(rig, dt, pose);
    return rig;
  }
  _rigFor(key, spec) {
    if (!this.soldiers.has(key)) {
      const full = { ...makeSoldierSpec(spec.seed, spec), rankIndex: spec.rankIndex || 0, callsign: spec.callsign || "", weaponKind: spec.weaponKind || "assault", detail: spec.detail || "full", eyeColor: spec.eyeColor };
      const rig = buildSoldier(full, this.sharedMats);
      this.scene.add(rig.group);
      this.soldiers.set(key, rig);
    }
    return this.soldiers.get(key);
  }

  // ---- Authored GLB player (pipeline path; procedural rig is the fallback) ----
  setAuthoredMode(enabled) {
    this.authoredEnabled = !!enabled;
    if (enabled && !this._authoredLoading && !this.authored?.ready && !this.authored?.failed) this._loadAuthored();
  }
  async _loadAuthored() {
    this._authoredLoading = true;
    try {
      const A = await import("./assets.js");
      const gltf = await A.loadGLB("assets/models/Soldier.glb");
      const THREE_M = THREE;
      const group = gltf.scene;
      group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      A.fitToHeight(group, 1.78, THREE_M);
      const bones = A.findBones(group, ["mixamorig:RightHand", "mixamorig:LeftHand", "mixamorig:Spine2", "mixamorig:Head"]);
      const mixer = new THREE_M.AnimationMixer(group);
      const actions = {};
      for (const clip of gltf.animations) {
        const act = mixer.clipAction(clip);
        act.enabled = true;
        actions[clip.name.toLowerCase()] = act;
      }
      if (actions.idle) actions.idle.play();
      // world-placed weapon + chest patch (orientation-safe: follows hand bone position, faces character forward)
      const mats = { dark: metalMaterial(0x2c2f33, 0.5), glow: new THREE_M.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9a2e, emissiveIntensity: 1.6 }) };
      const wep = buildWeaponModel("assault", mats);
      this.scene.add(wep.group);
      group.visible = false;
      this.scene.add(group);
      this.authored = { ready: true, group, mixer, actions, bones, wep, mats, cur: "idle", kind: "assault" };
    } catch (err) {
      this.authored = { failed: true, error: err };
      console.warn("[ww4] authored soldier unavailable, procedural fallback:", err);
    }
    this._authoredLoading = false;
  }
  _syncAuthored(tac, state, dt, p3, heading2d, gaitSpeed) {
    const A = this.authored;
    if (!A?.ready) return false;
    if (this.mode === "first") { A.group.visible = false; A.wep.group.visible = false; return true; }
    A.group.visible = true;
    A.group.position.set(p3.x, 0, p3.z);
    A.group.rotation.y = yawOf(heading2d);
    const want = gaitSpeed > 3.4 ? "run" : gaitSpeed > 0.35 ? "walk" : "idle";
    if (want !== A.cur && A.actions[want]) {
      const prev = A.actions[A.cur];
      A.actions[want].reset().fadeIn(0.16).play();
      if (prev) prev.fadeOut(0.16);
      A.cur = want;
    }
    A.mixer.update(dt);
    // weapon kind follow
    const kind = tac.weaponId || "assault";
    if (kind !== A.kind) {
      A.kind = kind;
      if (A.wep) { this.scene.remove(A.wep.group); }
      A.wep = buildWeaponModel(kind, A.mats);
      this.scene.add(A.wep.group);
    }
    // weapon follows the right-hand bone, pointed along character facing
    const hand = A.bones["mixamorig:RightHand"];
    if (hand && tac.weapon === "pulse") {
      A.wep.group.visible = true;
      const hp = new THREE.Vector3(); hand.getWorldPosition(hp);
      const fwd = new THREE.Vector3(Math.sin(A.group.rotation.y), 0, Math.cos(A.group.rotation.y));
      A.wep.group.position.copy(hp).addScaledVector(fwd, 0.06);
      A.wep.group.rotation.set(0, A.group.rotation.y, 0);
    } else if (A.wep) A.wep.group.visible = false;
    return true;
  }

  sync(tac, state, dt) {
    if (!this._built) return;
    const r = tac.region;
    this._applyWeatherThrottled(r);
    const p = tac.player;
    const career = state.player.career || {};
    const attacking = tac.weapon === "pulse";
    const inVeh = tac.atlas.piloted ? "atlas" : p.inVehicle ? p.inVehicle : p.inTruck ? "truck" : null;
    // camera yaw → aim (2D) fed back into the sim's aim solver
    if (this.mode === "first") {
      tac._aim3d = Math.atan2(Math.cos(this.yaw + Math.PI), Math.sin(this.yaw + Math.PI));
    } else if (this.mode === "third" && attacking) {
      tac._aim3d = Math.atan2(Math.cos(this.yaw + Math.PI), Math.sin(this.yaw + Math.PI));
    } else tac._aim3d = undefined;

    // --- player soldier ---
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
    else if ((tac._boggedT || 0) > 0) pMode = "stand";
    const playerSpeedForGait = inVeh ? 0 : gaitSpd;
    const specP = { seed: "pl-" + state.player.callsign, faction: "lantern", role: career.specialization || "infantry", rankIndex: career.rankIndex || 0, callsign: state.player.callsign, weaponKind: tac.weaponId || "assault", detail: "hero" };
    const rigP = this._rigFor(keyP, specP);
    if (rigP.spec.weaponKind !== specP.weaponKind) rigP.setWeapon(specP.weaponKind);
    const aimYawW = this.mode === "first" || this.mode === "third" ? (this.yaw + Math.PI) : null;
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
    this._syncSoldier(keyP, () => specP, { x: p.x, y: p.y }, pHeading, { ...poseP, speed: playerSpeedForGait }, dt);
    if (authoredLive && !inVeh) {
      const pp3 = to3(p.x, p.y);
      this._syncAuthored(tac, state, dt, pp3, pHeading, playerSpeedForGait);
    } else if (this.authored?.group) { this.authored.group.visible = false; this.authored.wep?.group && (this.authored.wep.group.visible = false); }
    // visibility by camera mode / vehicle
    rigP.group.visible = !authoredLive && this.mode !== "first" && (!inVeh || (inVeh === "tank" && tac.station === "commander"));
    if (!authoredLive && inVeh === "tank" && tac.station === "commander") {
      // commander torso above hatch
      const tv = this.vehicles.get("tank");
      if (tv) {
        rigP.group.visible = true;
        const tp = tv.group.getWorldPosition(new THREE.Vector3());
        rigP.group.position.set(tp.x - Math.sin(tv.group.rotation.y) * -0.4, 1.15, tp.z - Math.cos(tv.group.rotation.y) * -0.4);
        rigP.group.rotation.y = tv.group.rotation.y;
      }
    }

    // --- mates ---
    tac.mates.forEach((mt, i) => {
      const key = "mate" + i;
      const sp = { seed: "mate-" + mt.name, faction: "lantern", role: mt.role || "infantry", weaponKind: "assault", detail: "full" };
      const spd = Math.min(7, Math.hypot(mt.vx || 0, mt.vy || 0) * 0.028);
      this._syncSoldier(key, () => sp, mt, mt.angle ?? 0, {
        speed: spd > 0 ? spd : undefined, mode: spd > 3.6 ? "run" : spd > 0.35 ? "walk" : "stand",
        aimBlend: attacking ? 0.7 : 0.15, fatigue: 0.3, wounded: 0,
        visible: !inVeh, muddy: 0.2, wet: this._wet.get(keyP) || 0, wind: r.wind || 0,
      }, dt);
    });

    // --- patrols (hostiles) ---
    tac.patrols.slice(0, 10).forEach((pa, i) => {
      const key = "patrol" + i;
      const sp = { seed: "patrol-" + i + "-" + (pa.home?.x || i), faction: "hostile", role: "infantry", weaponKind: "assault", detail: "low" };
      const disabled = tac.time < (pa.disabledUntil || 0);
      const near = Math.hypot(pa.x - p.x, pa.y - p.y) < 300;
      const heading = disabled ? (pa.angle ?? 0) : near ? Math.atan2(p.y - pa.y, p.x - pa.x) : (pa.angle ?? (pa.dir > 0 ? 0.3 : Math.PI - 0.3));
      this._syncSoldier(key, () => sp, pa, heading, {
        mode: disabled ? "prone" : "walk", speed: disabled ? 0 : undefined,
        aimBlend: near && !disabled ? 0.9 : 0.15, fatigue: 0.25, wounded: disabled ? 0.7 : 0,
        lookYaw: 0, muddy: 0.25, wet: this._wet.get(keyP) || 0,
      }, dt);
    });

    // --- vehicles ---
    const syncVeh = (key, obj, yOff = 0, pitchTilt = 0) => {
      const v = this.vehicles.get(key); if (!v || !obj) return;
      const p3 = to3(obj.x, obj.y);
      v.group.position.set(p3.x, yOff, p3.z);
      v.group.rotation.y = yawOf(obj.angle || 0);
      v.group.rotation.x = pitchTilt;
      const spd = Math.hypot(obj.vx || 0, obj.vy || 0) * S;
      v.wheelA = (v.wheelA || 0) + spd * dt * 1.4;
      v.wheels.forEach((w) => { w.rotation.x = v.wheelA; });
      if (v.rotor) v.rotor.rotation.y += dt * (obj.disabled ? 0.4 : 22);
      if (v.group.userData.tailRotor) v.group.userData.tailRotor.rotation.x += dt * 30;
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
      sv.group.position.copy(sp3);
      sv.group.rotation.y = yawOf(Math.atan2(p.y - tac.region.siege.y, p.x - tac.region.siege.x));
      (sv.group.userData.nodes || []).forEach((n, i) => {
        const alive = (tac.siegeNodes?.[i] ?? 1) > 0;
        n.material.emissiveIntensity = alive ? 2 + Math.sin(tac.time * 5 + i) * 0.6 : 0.05;
        n.material.color.set(alive ? 0xff8a4d : 0x3a332c);
        if (!alive && Math.random() < 0.01) this._emitSmoke(sp3.clone().add(new THREE.Vector3((i - 1) * 3, 5.5, 5)), dt, 1);
      });
      if (tac.siegeNodes && tac.siegeNodes.some((n) => n <= 0)) this._emitSmoke(sp3.clone().add(new THREE.Vector3(0, 8, 0)), dt, 1);
    }

    // --- pulses ---
    this.pulsePool.forEach((m, i) => {
      const pu = tac.pulses[i];
      if (!pu) { m.visible = false; return; }
      m.visible = true;
      const p3 = to3(pu.x, pu.y);
      const heliAlt = p.inVehicle === "heli" ? 3.4 : 1.25;
      m.position.set(p3.x, heliAlt + (pu.hostile ? 0.1 : 0), p3.z);
      m.rotation.set(0, 0, 0);
      m.rotateY(yawOf(Math.atan2(pu.vy, pu.vx)));
      m.rotateX(Math.PI / 2);
      m.material.color.set(pu.hostile ? 0xff8a6b : 0xffc46b);
    });

    // --- points, HQ flag, carrier shadow ---
    this.pointMeshes.forEach((g) => {
      const { ring, beam, pt } = g.userData;
      const done = !!pt.done;
      beam.material.opacity = done ? 0.04 : 0.13 + Math.sin(tac.time * 3) * 0.04;
      beam.material.color.set(done ? 0x7fb069 : 0xffd166);
      ring.material.opacity = done ? 0.5 : 0.95;
      g.position.y = Math.sin(tac.time * 2 + pt.x) * 0.03;
    });
    if (this.hq?.userData.flag) {
      const f = this.hq.userData.flag;
      const posA = f.geometry.attributes.position;
      for (let i = 0; i < posA.count; i++) {
        const x = posA.getX(i);
        posA.setZ(i, Math.sin(tac.time * 6 + x * 4) * 0.06 * (x + 0.75));
      }
      posA.needsUpdate = true;
    }
    if (this.shadowBlob) {
      this.shadowBlob.position.x += dt * 1.1; this.shadowBlob.position.z += dt * 0.45;
      if (this.shadowBlob.position.x > 30) { this.shadowBlob.position.x = -30; this.shadowBlob.position.z = -12 + Math.random() * 8; }
    }
    // precipfall
    if (this.precip?.visible) {
      const arr = this.precip.geometry.attributes.position;
      const isSnow = r.weather === "Snow";
      const fall = isSnow ? 1.4 : 17;
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - fall * dt;
        if (isSnow) arr.setX(i, arr.getX(i) + Math.sin(tac.time + i) * dt * 0.4);
        if (y < 0) y = 20;
        arr.setY(i, y);
      }
      arr.needsUpdate = true;
      this.precip.position.set(p3Ref(this, tac).x, 0, p3Ref(this, tac).z);
    }
    this._updateSmoke(dt);
    this._updateCamera(tac, state, dt);
    this.renderer.render(this.scene, this.camera);
  }
  _weatherT = 0;
  _applyWeatherThrottled(r) {
    this._weatherT = (this._weatherT || 0) + 1;
    if (this._weatherT % 30 === 0) this._applyWeather(r);
  }
  _emitSmoke(at, dt, height = 1) {
    this._smokeAcc = (this._smokeAcc || 0) + dt * 7;
    while (this._smokeAcc > 1) {
      this._smokeAcc -= 1;
      const sp = this.smokePool.find((s) => !s.visible);
      if (!sp) return;
      sp.visible = true;
      sp.position.set(at.x + (Math.random() - 0.5) * 0.8, height + Math.random() * 0.4, at.z + (Math.random() - 0.5) * 0.8);
      sp.userData.life = 0;
      sp.material.opacity = 0.5;
      sp.scale.set(0.8, 0.8, 1);
    }
  }
  _updateSmoke(dt) {
    const wind = this.tac?.region.wind || 8;
    for (const sp of this.smokePool) {
      if (!sp.visible) continue;
      sp.userData.life += dt * 0.35;
      const L = sp.userData.life;
      if (L >= 1) { sp.visible = false; continue; }
      sp.position.y += dt * 1.6;
      sp.position.x += dt * wind * 0.06;
      const s = 0.8 + L * 3.4;
      sp.scale.set(s, s, 1);
      sp.material.opacity = 0.5 * (1 - L);
    }
  }
  _updateCamera(tac, state, dt) {
    const p = tac.player;
    const pp = to3(p.x, p.y);
    const speed = Math.hypot(p.vx || 0, p.vy || 0);
    if (this.mode === "first") {
      const headY = p.inVehicle === "heli" ? 3.6 : 1.62;
      const fwd = new THREE.Vector3(Math.sin(this.yaw + Math.PI), 0, Math.cos(this.yaw + Math.PI));
      this.camera.position.set(pp.x + fwd.x * 0.25, headY, pp.z + fwd.z * 0.25);
      const look = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      this.camera.lookAt(this.camera.position.clone().add(look));
      // view-model: bob/sway + reload dip on weapon change
      if (this.fp) {
        const fp = this.fp;
        if (fp.kind !== (tac.weaponId || "assault") || fp.modeTool !== (tac.weapon !== "pulse")) {
          fp.kind = tac.weaponId || "assault"; fp.modeTool = tac.weapon !== "pulse"; fp.reloadT = 0.55;
          const mats = { dark: metalMaterial(0x2c2f33, 0.5), glow: new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff9a2e, emissiveIntensity: 1.6 }) };
          fp.wepHolder.clear();
          fp.wep = buildWeaponModel(fp.kind, mats);
          fp.wepHolder.add(fp.wep.group);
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
        fp.wepHolder.visible = tac.weapon === "pulse";
        fp.armL.visible = fp.armR.visible = true;
      }
      this.lookVel = (this.lookVel || 0) * 0.82;
      return;
    }
    if (this.mode === "cinematic") {
      const pt = tac.points.find((q) => !q.done) || tac.points[0];
      const tp = pt ? to3(pt.x, pt.y) : pp;
      const mid = pp.clone().lerp(tp, 0.35);
      const a = performance.now() * 0.00006;
      this.camera.position.set(mid.x + Math.sin(a) * 10, 3.4 + Math.sin(a * 0.7) * 1.2, mid.z + Math.cos(a) * 10);
      this.camera.lookAt(mid.x, 1.1, mid.z);
      return;
    }
    // third person orbit-follow
    const target = new THREE.Vector3(pp.x, 1.45, pp.z);
    const dist = this.dist;
    const cx = target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
    const cy = target.y + Math.sin(this.pitch) * dist;
    const cz = target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
    if (!this._camPos) this._camPos = new THREE.Vector3(cx, cy, cz);
    this._camPos.lerp(new THREE.Vector3(cx, Math.max(0.7, cy), cz), 1 - Math.pow(0.0001, dt));
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(target);
    // keep the sun shadow frustum centred on the action
    this.sun.target.position.set(pp.x, 0, pp.z);
  }
  dispose() {
    if (this._ro) this._ro.disconnect();
    this._clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) this.container.removeChild(this.renderer.domElement);
  }
}
function p3Ref(self, tac) { return to3(tac.player.x, tac.player.y); }
