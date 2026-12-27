// Engine evaluation artifacts: PoC bundle + report integrity (no engine imports —
// zero-dependency suite; Babylon/Three headless runs are recorded in the doc).
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";

const bundle = "poc/babylon-bundle.min.js";
assert.ok(existsSync(bundle), "Babylon PoC bundle exists");
const size = statSync(bundle).size;
assert.ok(size > 500_000 && size < 6_000_000, `PoC bundle size sane (${size}B)`);
const src = readFileSync(bundle, "utf8");
for (const needle of ["WebGPUEngine", "PBRMaterial", "ShadowGenerator", "AnimationGroup"]) {
  assert.ok(src.includes(needle), `bundle exposes ${needle}`);
}
assert.ok(!src.includes("three.module"), "bundle is Babylon, not Three (no cross-contamination)");

const html = readFileSync("poc/babylon.html", "utf8");
assert.ok(html.includes("babylon-bundle.min.js"), "PoC html loads the bundle");
assert.ok(html.includes("renderCanvas") && html.includes("joy"), "PoC has canvas + touch joystick");

const doc = readFileSync("docs/ENGINE_EVALUATION.md", "utf8");
for (const term of ["Babylon", "PlayCanvas", "Godot", "Unity", "O3DE", "Three.js", "Decision", "Proof of concept", "Measured payloads"]) {
  assert.ok(doc.includes(term), `evaluation doc covers ${term}`);
}
assert.ok(doc.includes("65") && doc.includes("62") && doc.includes("57"), "scorecard totals recorded (Babylon/PlayCanvas/Three)");

console.log("engine smoke tests: all passed");
