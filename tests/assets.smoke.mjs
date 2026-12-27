// Asset pipeline: manifest integrity, real GLB verification, retarget math.
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import * as THREE from "../src3d/vendor/three.module.min.js";
import { ASSET_MANIFEST, BONE_ALIASES, retargetClip, attachEquipment, makeLOD, fitToHeight } from "../src3d/assets.js";

// --- Manifest points at a real, verified file ---
const entry = ASSET_MANIFEST.characters.soldier;
assert.ok(entry, "soldier character registered");
assert.ok(existsSync(entry.url), `GLB exists at ${entry.url}`);
assert.equal(statSync(entry.url).size, entry.sizeBytes, "recorded size matches the file on disk");
assert.ok(entry.license && entry.license.length > 40, "license recorded honestly");

const buf = readFileSync(entry.url);
assert.equal(buf.toString("ascii", 0, 4), "glTF", "GLB magic verified");
assert.equal(buf.readUInt32LE(4), 2, "GLB version 2");
const jsonLen = buf.readUInt32LE(12);
const gltfJson = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
const animNames = gltfJson.animations.map((a) => a.name);
for (const need of ["Idle", "Walk", "Run"]) assert.ok(animNames.includes(need), `animation ${need} present`);
const bones = gltfJson.skins.reduce((n, s) => Math.max(n, s.joints.length), 0);
assert.ok(bones >= 40, `rig has ${bones} bones (full body + fingers)`);
const nodeNames = new Set((gltfJson.nodes || []).map((n) => n.name));
assert.ok(nodeNames.has("mixamorig:RightHand"), "right-hand bone present for weapon socket");
for (const need of entry.animations) assert.ok(animNames.includes(need), `manifest animation ${need} exists in file`);

// --- Vendored loader has no unresolved bare imports ---
for (const f of ["src3d/vendor/addons/GLTFLoader.js", "src3d/vendor/addons/BufferGeometryUtils.js"]) {
  const src = readFileSync(f, "utf8");
  assert.ok(!/from\s+['"]three['"]/.test(src), `${f} import rewritten to vendored path`);
  assert.ok(existsSync(f), `${f} present`);
}

// --- Retargeting: world-delta method moves the target like the source ---
function buildSource() {
  const root = new THREE.Group(); root.name = "srcRoot";
  const hips = new THREE.Bone(); hips.name = "mixamorig:Hips";
  const arm = new THREE.Bone(); arm.name = "mixamorig:RightArm"; arm.position.set(0.2, 0.5, 0);
  const fore = new THREE.Bone(); fore.name = "mixamorig:RightForeArm"; fore.position.set(0, -0.3, 0);
  hips.add(arm); arm.add(fore); root.add(hips);
  return { root, bones: { "mixamorig:Hips": hips, "mixamorig:RightArm": arm } };
}
function buildTarget() {
  const root = new THREE.Group(); root.name = "tgtRoot";
  const hips = new THREE.Group(); hips.name = "hips";
  const upper = new THREE.Group(); upper.name = "upperArmR"; upper.position.set(0.2, 0.5, 0); upper.rotation.x = 0.35; // different rest pose
  const fore = new THREE.Group(); fore.name = "forearmR"; fore.position.set(0, -0.3, 0);
  hips.add(upper); upper.add(fore); root.add(hips);
  return { root, joints: { hips, upperArmR: upper, forearmR: fore } };
}
{
  const src = buildSource();
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.35);
  const track = new THREE.QuaternionKeyframeTrack("mixamorig:RightArm.quaternion", [0, 1], [q0.x, q0.y, q0.z, q0.w, q1.x, q1.y, q1.z, q1.w]);
  const clip = new THREE.AnimationClip("raise", 1, [track]);
  const tgt = buildTarget();
  const boneMap = { "mixamorig:Hips": "hips", "mixamorig:RightArm": "upperArmR" };
  const retargeted = retargetClip({ sourceRoot: src.root, sourceClip: clip, targetRoot: tgt.root, sourceBones: src.bones, targetJoints: tgt.joints, boneMap, THREE });
  assert.ok(retargeted.tracks.length >= 1, "retarget produced tracks");
  // play retargeted clip on a fresh target clone and measure world swing
  const tgt2 = buildTarget();
  const mixer = new THREE.AnimationMixer(tgt2.root);
  mixer.clipAction(retargeted).play();
  const dirAt = (t) => {
    mixer.setTime(t);
    tgt2.root.updateMatrixWorld(true);
    return new THREE.Vector3(0, -1, 0).applyQuaternion(tgt2.joints.upperArmR.getWorldQuaternion(new THREE.Quaternion()));
  };
  const d0 = dirAt(0), d1 = dirAt(0.999); // t=1 wraps on a looping clip
  const angle = THREE.MathUtils.radToDeg(d0.angleTo(d1));
  assert.ok(Math.abs(angle - 77) < 6, `arm retargeted swing ≈ source swing (got ${angle.toFixed(1)}°, source 77°)`);
}

// --- Sockets ---
{
  const host = new THREE.Group();
  const item = new THREE.Group();
  assert.equal(attachEquipment({ back: host }, "back", item), true, "equipment attaches to socket");
  assert.equal(host.children[0], item);
  assert.equal(attachEquipment({ back: host }, "nonexistent", item), false, "unknown socket refused");
}

// --- LOD + fit ---
{
  const lod = makeLOD(THREE, [{ distance: 0, object: new THREE.Group() }, { distance: 30, object: new THREE.Group() }]);
  assert.equal(lod.levels.length, 2, "LOD levels registered");
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 3.6, 1));
  const wrap = new THREE.Group(); wrap.add(m); m.position.y = 1.8;
  fitToHeight(wrap, 1.8, THREE);
  const box = new THREE.Box3().setFromObject(wrap);
  const size = new THREE.Vector3(); box.getSize(size);
  assert.ok(Math.abs(size.y - 1.8) < 0.02, `fitToHeight normalises to target (got ${size.y.toFixed(2)})`);
  assert.ok(Math.abs(box.min.y) < 0.02, "feet rest at y=0 after fit");
}

console.log("assets smoke tests: all passed");
