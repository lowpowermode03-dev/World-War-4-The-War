// Asset pipeline integrity (post-Babylon migration, engine-neutral):
// manifest ↔ Soldier.glb on disk, GLB structure, Babylon bundle presence,
// and proof the Three.js runtime is fully out of the app path.
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { ASSET_MANIFEST, CANONICAL_JOINTS, BONE_ALIASES } from "../src3d/manifest.js";

// --- Manifest ↔ disk ---
const soldier = ASSET_MANIFEST.characters.soldier;
assert.ok(soldier, "manifest has characters.soldier");
assert.equal(soldier.url, "assets/models/Soldier.glb");
assert.ok(existsSync(soldier.url), "Soldier.glb exists at manifest URL");
assert.equal(statSync(soldier.url).size, soldier.sizeBytes, "manifest sizeBytes matches file");
assert.deepEqual([...soldier.animations].sort(), ["Idle", "Run", "Walk"]);
assert.ok(soldier.license.length > 40, "license/provenance recorded");

// --- Soldier.glb structure (parse glTF JSON chunk directly) ---
const glb = readFileSync(soldier.url);
assert.equal(glb.toString("ascii", 0, 4), "glTF", "GLB magic");
assert.equal(glb.readUInt32LE(4), 2, "GLB version 2");
const jsonLen = glb.readUInt32LE(12);
assert.equal(glb.toString("ascii", 16, 20), "JSON", "first chunk is JSON");
const gltf = JSON.parse(glb.toString("utf8", 20, 20 + jsonLen));
assert.equal(gltf.asset.version, "2.0");
assert.ok(gltf.meshes.length >= 1, "GLB has meshes");
const joints = gltf.skins?.[0]?.joints || [];
assert.ok(joints.length >= 49, `rigged skeleton present (${joints.length} joints)`);
const animNames = (gltf.animations || []).map((a) => a.name);
for (const need of ["Idle", "Walk", "Run"]) assert.ok(animNames.includes(need), `${need} animation embedded`);

// --- Joint vocabulary ---
for (const j of ["hips", "head", "handL", "handR"]) assert.ok(CANONICAL_JOINTS.includes(j), `canonical joint ${j}`);
assert.equal(BONE_ALIASES.mixamo["mixamorig:RightHand"], "handR", "Mixamo bone aliases map to canonical joints");
assert.ok(Object.keys(BONE_ALIASES.mixamo).length >= 15, "alias table covers the body chain");

// --- Babylon bundle built and wired ---
const bundlePath = "src3d/babylon/bundle.js";
assert.ok(existsSync(bundlePath), "Babylon bundle exists");
const bundle = readFileSync(bundlePath, "utf8");
assert.ok(statSync(bundlePath).size > 1_000_000, "bundle is a real engine build (>1 MB)");
assert.ok(bundle.includes("World3D"), "bundle exports World3D");
const app = readFileSync("src/app.js", "utf8");
assert.ok(app.includes('import("../src3d/babylon/bundle.js")'), "app lazy-loads the Babylon bundle");

// --- Three.js fully out of the runtime path ---
for (const gone of ["src3d/vendor", "src3d/world3d.js", "src3d/soldier3d.js", "src3d/textures.js"]) {
  assert.ok(!existsSync(gone), `${gone} removed`);
}
const scan = (file) => readFileSync(file, "utf8");
for (const f of ["src/app.js", ...readdirSync("src3d/babylon").filter((f) => f.endsWith(".js")).map((f) => "src3d/babylon/" + f)]) {
  const src = scan(f);
  assert.ok(!/vendor\/three|three\.module|world3d\.js|soldier3d\.js/.test(src), `${f} has no Three.js references`);
}

console.log("assets smoke tests: all passed");
