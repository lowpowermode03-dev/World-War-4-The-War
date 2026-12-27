// Mud / vehicle / pulse physics tests — JS mirror of the C++ assertions in
// native/cpp/main.cpp and the Rust unit tests in native/rust/src/lib.rs.
import assert from "node:assert/strict";
import { sampleMud, tractionAt, stepVehicle, stepPulse } from "../src/physics.js";

const patches = [{ x: 200, y: 200, rx: 90, ry: 60, depth: 0.95 }];
assert.ok(sampleMud(patches, 200, 200, 0.1) > 0.9, "centre deepest");
assert.ok(sampleMud(patches, 290, 200, 0.1) < 0.2, "edge dry");
assert.equal(sampleMud(patches, 900, 500, 0.1), 0.1, "far away = base");
assert.ok(tractionAt(0, true) > tractionAt(0.1, false) && tractionAt(0.1, false) > tractionAt(0.95, false), "traction ordering");

function drive(depth, onRoad, atlasMode = false, maxSpeed = 320) {
  const v = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, bogged: 0 };
  for (let i = 0; i < 180; i++) stepVehicle(v, { x: 1, y: 0 }, 1 / 60, { maxSpeed, mudDepth: depth, onRoad, atlasMode });
  return v;
}
const road = drive(0, true), mire = drive(0.95, false);
assert.ok(road.x > mire.x * 1.8, `road ${road.x.toFixed(0)}px >> mud ${mire.x.toFixed(0)}px`);
assert.ok(mire.x > 60, "mud slows but does not freeze");
const stuck = drive(0.97, false);
assert.ok(stuck.bogged > 2.0, `deep-mud truck bogs (${stuck.bogged.toFixed(1)}s)`);
const atlas = drive(0.97, false, true, 130);
assert.equal(atlas.bogged, 0, "Atlas walker never bogs");
assert.ok(atlas.x > stuck.x, "walker out-walks the bogged truck");

// Lateral slide persists far longer in mud.
function slide(depth) {
  const v = { x: 0, y: 0, vx: 0, vy: 200, angle: 0, bogged: 0 };
  for (let i = 0; i < 60; i++) stepVehicle(v, { x: 0, y: 0 }, 1 / 60, { maxSpeed: 320, mudDepth: depth });
  return Math.hypot(v.vx, v.vy);
}
assert.ok(slide(0.95) > slide(0.05) * 1.5, "mud = slide");

// Pulse bolts arc and expire.
const p = { x: 0, y: 0, vx: 400, vy: -60, life: 1.2 };
const vy0 = p.vy;
for (let i = 0; i < 30; i++) stepPulse(p, 1 / 60);
assert.ok(p.vy > vy0 && p.x > 150 && p.life > 0, "pulse arcs");

console.log("physics smoke tests: all passed");
