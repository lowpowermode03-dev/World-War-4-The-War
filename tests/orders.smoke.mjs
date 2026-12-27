// Commander-order state machine (pure): advance -> secure -> exfiltrate,
// overdue/reminder cadence, and inertness after completion.
import assert from "node:assert/strict";
import { makeCommanderOrder, stepCommanderOrder } from "../src/sim.js";

const at = (o, px, py, dt, objectiveDone = false) => stepCommanderOrder(o, { px, py, dt, objectiveDone });

// Advance: no events far away; arrival + hold completes.
let o = makeCommanderOrder({ id: 1, kind: "advance", pointId: 0, x: 500, y: 300, label: "Point Alpha", radius: 75, timeLimit: 80 });
assert.deepEqual(at(o, 0, 0, 1), [], "advance: silent while en route");
assert.ok(Math.abs(o.dist - Math.hypot(500, 300)) < 1e-9, "distance tracked");
let ev = at(o, 480, 290, 0.5);
assert.ok(ev.includes("arrived") && o.phase === "hold", "advance: arrived inside radius");
assert.ok(!ev.includes("complete"), "advance: not complete before hold");
ev = at(o, 480, 290, 1.5);
assert.ok(ev.includes("complete") && o.done, "advance: complete after hold");
assert.deepEqual(at(o, 480, 290, 1), [], "done order is inert");

// Secure: arrival alone never completes; only the objective does.
o = makeCommanderOrder({ id: 2, kind: "secure", pointId: 1, x: 200, y: 200, label: "Point Bravo", radius: 60, timeLimit: 110 });
ev = at(o, 200, 200, 2);
assert.ok(ev.includes("arrived") && !ev.includes("complete"), "secure: arrived, awaiting work");
ev = at(o, 200, 200, 5);
assert.ok(!ev.includes("complete"), "secure: standing there gains nothing");
ev = at(o, 200, 200, 0.1, true);
assert.ok(ev.includes("complete"), "secure: completes when the objective is done");

// Overdue fires once, then reminders every ~35s.
o = makeCommanderOrder({ id: 3, kind: "advance", pointId: 2, x: 900, y: 500, label: "Point Charlie", radius: 75, timeLimit: 10 });
assert.deepEqual(at(o, 0, 0, 5), []);
ev = at(o, 0, 0, 6);
assert.ok(ev.includes("overdue") && o.penalized, "overdue fires past the limit");
assert.ok(!at(o, 0, 0, 10).includes("overdue"), "overdue fires only once per order");
assert.ok(at(o, 0, 0, 25).includes("reminder"), "reminder repeats after ~35s");
ev = at(o, 900, 500, 1.3);
assert.ok(ev.includes("arrived") && ev.includes("complete"), "overdue order can still complete");

// Exfiltrate: arrival + short hold completes (RTB).
o = makeCommanderOrder({ id: 4, kind: "exfiltrate", x: 150, y: 440, label: "the truck", radius: 85, timeLimit: 150, holdNeeded: 0.6 });
ev = at(o, 150, 440, 0.3);
assert.ok(ev.includes("arrived") && !ev.includes("complete"), "exfiltrate: needs the brief hold");
ev = at(o, 150, 440, 0.4);
assert.ok(ev.includes("complete"), "exfiltrate: complete at the truck");

// Guards: null order, negative dt.
assert.deepEqual(stepCommanderOrder(null, { px: 0, py: 0, dt: 1 }), []);
o = makeCommanderOrder({ kind: "advance", x: 0, y: 0, label: "X" });
at(o, 0, 0, -5);
assert.equal(o.elapsed, 0, "negative dt clamped");

console.log("orders smoke tests: all passed");
