// WORLD WAR 4: THE WAR — modular asset pipeline.
// Professional assets (GLB characters/vehicles, PBR texture sets, animation
// clips) plug in through this registry; procedural builders remain the
// fallback everywhere. Nothing in the simulation/sim state knows or cares
// which visual a soldier/vehicle/weapons is: builders register results
// here, the world layer just consumes Object3D + rig adapters.

// ---- Asset manifest: provenance is recorded, never assumed. ----
export const ASSET_MANIFEST = {
  characters: {
    soldier: {
      id: "soldier",
      label: "Vanguard Soldier (three.js example asset)",
      url: "assets/models/Soldier.glb",
      sizeBytes: 2160468,
      rig: "mixamo-humanoid",
      animations: ["Idle", "Walk", "Run"],
      license: "three.js repository (MIT, see repo LICENSE); model originates from Mixamo sample content redistributed in the three.js repo — verify upstream Mixamo terms before any commercial production use.",
      source: "https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/Soldier.glb (verified download, glTF magic + JSON chunk inspected)",
    },
  },
  vehicles: {},
  weapons: {},
  textures: {},
  // Paths checked into this repo that a future art drop would fill.
  // e.g. textures: { fabricWoodland: { albedo: "assets/textures/woodland_albedo.png",
  //   normal: "assets/textures/woodland_normal.png", roughness: ".../woodland_roughness.png",
  //   license: "Poly Haven CC0 (manual download, see docs/LIMITATIONS_AND_PIPELINE.md)" } }
};

// Canonical joint names used across the game (procedural rig + retargeting).
export const CANONICAL_JOINTS = [
  "hips", "spine", "chest", "neck", "head",
  "shoulderL", "upperArmL", "forearmL", "handL",
  "shoulderR", "upperArmR", "forearmR", "handR",
  "thighL", "shinL", "footL", "thighR", "shinR", "footR",
];
// Authored-rig bone name → canonical joint (Mixamo convention shown).
export const BONE_ALIASES = {
  mixamo: {
    "mixamorig:Hips": "hips", "mixamorig:Spine": "spine", "mixamorig:Spine1": "spine",
    "mixamorig:Spine2": "chest", "mixamorig:Neck": "neck", "mixamorig:Head": "head",
    "mixamorig:LeftShoulder": "shoulderL", "mixamorig:LeftArm": "upperArmL",
    "mixamorig:LeftForeArm": "forearmL", "mixamorig:LeftHand": "handL",
    "mixamorig:RightShoulder": "shoulderR", "mixamorig:RightArm": "upperArmR",
    "mixamorig:RightForeArm": "forearmR", "mixamorig:RightHand": "handR",
    "mixamorig:LeftUpLeg": "thighL", "mixamorig:LeftLeg": "shinL", "mixamorig:LeftFoot": "footL",
    "mixamorig:RightUpLeg": "thighR", "mixamorig:RightLeg": "shinR", "mixamorig:RightFoot": "footR",
  },
};

// ---- GLB loading (lazy; failures degrade to procedural) ----
let _GLTFLoader = null;
async function gltfLoaderClass() {
  if (!_GLTFLoader) {
    const mod = await import("./vendor/addons/GLTFLoader.js");
    _GLTFLoader = mod.GLTFLoader;
  }
  return _GLTFLoader;
}
const _cache = new Map();
export async function loadGLB(url) {
  if (_cache.has(url)) return _cache.get(url);
  const Loader = await gltfLoaderClass();
  const loader = new Loader();
  const gltf = await loader.loadAsync(url);
  _cache.set(url, gltf);
  return gltf;
}
/** Fit an authored model to a target height in metres (bind-pose agnostic). */
export function fitToHeight(object3d, targetHeight, THREE) {
  const box = new THREE.Box3().setFromObject(object3d);
  const size = new THREE.Vector3(); box.getSize(size);
  const current = size.y > 0.01 ? size.y : 1.8;
  const s = targetHeight / current;
  object3d.scale.setScalar(s);
  // recentre so feet sit at y=0
  const box2 = new THREE.Box3().setFromObject(object3d);
  object3d.position.y -= box2.min.y;
  return object3d;
}
/** Find bones/nodes by name under a scene (authored rigs). */
export function findBones(root, names) {
  const out = {};
  root.traverse((o) => { if (names.includes(o.name)) out[o.name] = o; });
  return out;
}

// ---- Animation retargeting (world-space delta method) ----
// Bake a source clip onto a target hierarchy: for each keyframe,
/// worldDelta = sourceWorld(t) * restSourceWorld^-1 applied to the target's
// rest world orientation, processed top-down so parents carry children.
// Works for authored→authored and authored→procedural rigs alike.
export function retargetClip({ sourceRoot, sourceClip, targetRoot, sourceBones, targetJoints, boneMap, THREE }) {
  if (sourceBones instanceof Map) sourceBones = Object.fromEntries(sourceBones);
  if (targetJoints instanceof Map) targetJoints = Object.fromEntries(targetJoints);
  const Q = THREE.Quaternion, V = THREE.Vector3;
  // rest world quaternions
  sourceRoot.updateMatrixWorld(true);
  targetRoot.updateMatrixWorld(true);
  const srcRest = new Map(), tgtRest = new Map();
  for (const [name, bone] of Object.entries(sourceBones)) {
    const q = new THREE.Quaternion(); bone.getWorldQuaternion(q); srcRest.set(name, q);
  }
  for (const [canon, joint] of Object.entries(targetJoints)) {
    const q = new THREE.Quaternion(); joint.getWorldQuaternion(q); tgtRest.set(canon, q);
  }
  // collect (track, boneName, canonical)
  const trackByCanon = new Map();
  for (const track of sourceClip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot < 0) continue;
    const boneName = track.name.slice(0, dot);
    const canon = boneMap[boneName];
    if (!canon || !targetJoints[canon] || !sourceBones[boneName]) continue;
    if (!trackByCanon.has(canon)) trackByCanon.set(canon, { boneName, track });
  }
  // Sample source tracks MANUALLY (Mixamo bone names contain ':' which
  // breaks PropertyBinding's track-name parser; direct sampling is robust).
  const quatTracks = new Map(); // boneName → {times, values}
  for (const track of sourceClip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot < 0 || track.name.slice(dot + 1) !== "quaternion") continue;
    quatTracks.set(track.name.slice(0, dot), track);
  }
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  const sampleBone = (boneName, t) => {
    const track = quatTracks.get(boneName); const bone = sourceBones[boneName];
    if (!track || !bone) return;
    const times = track.times, vals = track.values;
    let i = 0;
    while (i < times.length - 2 && t > times[i + 1]) i++;
    const t0 = times[i], t1 = times[Math.min(i + 1, times.length - 1)];
    const f = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    _qa.set(vals[i * 4], vals[i * 4 + 1], vals[i * 4 + 2], vals[i * 4 + 3]);
    const j = Math.min(i + 1, times.length - 1);
    _qb.set(vals[j * 4], vals[j * 4 + 1], vals[j * 4 + 2], vals[j * 4 + 3]);
    bone.quaternion.slerpQuaternions(_qa, _qb, f);
  };
  const savedQuats = new Map(Object.entries(sourceBones).map(([n, b]) => [n, b.quaternion.clone()]));
  const times = new Set([0, sourceClip.duration]);
  for (const { track } of trackByCanon.values()) for (const t of track.times) times.add(+t.toFixed(4));
  const sorted = [...times].sort((x, y) => x - y);
  // hierarchy order: parents before children
  const joints = [...Object.entries(targetJoints)].sort((a, b) => depthOf(a[1]) - depthOf(b[1]));
  const frames = new Map(joints.map(([c]) => [c, []])); // canon → [{t, qLocal}]
  const tmpQ = new Q(), tmpQ2 = new Q(), tmpQ3 = new Q();
  for (const t of sorted) {
    for (const boneName of Object.keys(sourceBones)) sampleBone(boneName, t);
    sourceRoot.updateMatrixWorld(true);
    const worldTgt = new Map();
    for (const [canon, joint] of joints) {
      const src = trackByCanon.get(canon);
      let desiredWorld;
      if (src) {
        const bone = sourceBones[src.boneName];
        bone.getWorldQuaternion(tmpQ);
        const invRest = srcRest.get(src.boneName).clone().invert();
        desiredWorld = tmpQ.clone().multiply(invRest).multiply(tgtRest.get(canon));
      } else {
        desiredWorld = tgtRest.get(canon).clone();
      }
      worldTgt.set(canon, desiredWorld);
      // convert to local vs parent's desired world (or actual parent if unmapped)
      const parent = joint.parent;
      let parentWorldQ;
      if (parent) {
        parent.getWorldQuaternion(tmpQ2);
        // if parent is a mapped joint, use its DESIRED world from this frame
        const pCanon = canonOf(parent, targetJoints);
        if (pCanon && worldTgt.has(pCanon)) parentWorldQ = worldTgt.get(pCanon);
        else parentWorldQ = tmpQ2;
      } else parentWorldQ = new Q();
      const local = parentWorldQ.clone().invert().multiply(desiredWorld);
      frames.get(canon).push({ t, q: local });
    }
  }
  for (const [n, b] of Object.entries(sourceBones)) if (savedQuats.has(n)) b.quaternion.copy(savedQuats.get(n));
  sourceRoot.updateMatrixWorld(true);
  const tracks = [];
  for (const [canon, joint] of joints) {
    if (!joint.name) joint.name = canon;
    const list = frames.get(canon);
    if (!list.length) continue;
    const timesArr = new Float32Array(list.map((f) => f.t));
    const vals = new Float32Array(list.length * 4);
    list.forEach((f, i) => { vals.set([f.q.x, f.q.y, f.q.z, f.q.w], i * 4); });
    tracks.push(new THREE.QuaternionKeyframeTrack(joint.name + ".quaternion", timesArr, vals));
  }
  return new THREE.AnimationClip(sourceClip.name + " (retargeted)", sourceClip.duration, tracks);
}
function depthOf(obj) { let d = 0, o = obj; while (o.parent) { d++; o = o.parent; } return d; }
function canonOf(obj, targetJoints) {
  for (const [c, j] of Object.entries(targetJoints)) if (j === obj) return c;
  return null;
}

// ---- Equipment sockets (modular clothing/weapons attach points) ----
export function attachEquipment(rigSockets, slot, object3d, offset = null) {
  const host = rigSockets[slot];
  if (!host) return false;
  if (offset) { object3d.position.copy(offset.position || object3d.position); if (offset.rotation) object3d.rotation.set(offset.rotation.x || 0, offset.rotation.y || 0, offset.rotation.z || 0); }
  host.add(object3d);
  return true;
}

// ---- PBR texture sets (authored sets override procedural maps) ----
export async function loadTextureSet(THREE, set) {
  const loader = new THREE.TextureLoader();
  const load = (url) => new Promise((res, rej) => loader.load(url, res, undefined, rej));
  const maps = {};
  if (set.albedo) maps.map = await load(set.albedo);
  if (set.normal) maps.normalMap = await load(set.normal);
  if (set.roughness) maps.roughnessMap = await load(set.roughness);
  if (set.metalness) maps.metalnessMap = await load(set.metalness);
  if (set.ao) maps.aoMap = await load(set.ao);
  for (const t of Object.values(maps)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  if (maps.map) maps.map.colorSpace = THREE.SRGBColorSpace;
  return maps;
}

// ---- LOD helper: register distance levels for any builder result ----
export function makeLOD(THREE, levels) {
  const lod = new THREE.LOD();
  for (const { distance, object } of levels) lod.addLevel(object, distance);
  return lod;
}
