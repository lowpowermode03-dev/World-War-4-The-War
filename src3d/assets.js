// WORLD WAR 4: THE WAR — asset pipeline shim (post-Babylon migration).
// The manifest is the single source of truth (manifest.js, engine-neutral).
// Babylon's native glTF loader (SceneLoader.ImportMeshAsync, used in
// src3d/babylon/worldB.js) replaced the former Three.js retarget pipeline:
// the authored Soldier.glb keeps its own Mixamo skeleton + AnimationGroups
// and is driven directly; the procedural rig in soldierB.js remains the
// fallback and the always-available player model in first person.
// This module re-exports the manifest for any legacy imports.
export { ASSET_MANIFEST, CANONICAL_JOINTS, BONE_ALIASES } from "./manifest.js";
