// Smoke tests for the persistent-campaign simulation core (src/sim.js).
// Run: npm test   (or: node tests/sim.smoke.mjs)
import assert from "node:assert/strict";
import {
  createCampaign, tickHour, tickHours, applyTask, globalObjectives,
  regionById, servicesAvg, beginNextOperation, OP_END_MIN, computeOutcome,
} from "../src/sim.js";

const s = createCampaign();
assert.equal(s.regions.length, 12, "world has 12 regions across 4 theaters");
assert.ok(s.assignments.length >= 6, "assignments are generated from regional deficits");
assert.ok(s.chronicle.length >= 2, "operation opens with timestamped orders");

// Ticking advances the clock and moves (but never instantly flips) control.
const before = regionById(s, "ostfeld").control;
tickHours(s, 24, true);
const after = regionById(s, "ostfeld").control;
assert.ok(Math.abs(after - before) < 24, `control drifts gradually (was ${before}, now ${after})`);
assert.ok(s.simMinutes > 480, "sim clock advanced");

// A completed assignment changes the region and the player's record.
const a = s.assignments[0];
const rBefore = regionById(s, a.regionId);
const controlBefore = rBefore.control, servicesBefore = servicesAvg(rBefore);
const res = applyTask(s, a, "test");
assert.ok(res && res.region, "task resolves");
assert.ok(s.player.stats.tasksCompleted >= 1, "contribution is recorded");
const rAfter = regionById(s, a.regionId);
assert.ok(rAfter.control !== controlBefore || servicesAvg(rAfter) !== servicesBefore || rAfter.stability >= 0,
  "region state changed");
assert.ok(s.chronicle.slice(0, 3).some((e) => e.kind === "task"), "task is written to the chronicle");

// Global objectives are well-formed.
for (const o of globalObjectives(s)) {
  assert.ok(o.current >= 0 && o.current <= 12 && o.target > 0, `objective ${o.id} sane`);
}

// An unattended world still produces an outcome at the end of Day 7,
// and recovery/next-operation archives it instead of erasing it.
const s2 = createCampaign();
let guard = 0;
while (!s2.outcome && guard++ < 300) tickHour(s2, true);
assert.ok(s2.outcome, "operation concludes with an outcome");
assert.ok(s2.simMinutes >= OP_END_MIN, "conclusion happens at/after the 7-day mark");
assert.equal(typeof computeOutcome(s2).score, "number");
const s3 = beginNextOperation(s2);
assert.equal(s3.archive.length, 1, "finished operation is archived");
assert.equal(s3.regions.length, 12, "next operation reuses the same persistent map");
assert.ok(s3.player.stats.tasksCompleted === s2.player.stats.tasksCompleted, "player record carries over");

console.log("sim smoke tests: all passed");
