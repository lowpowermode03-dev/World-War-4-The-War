import assert from "node:assert/strict";
import { createCampaign, tickHour, beginNextOperation, ROUTES, OP_END_MIN } from "../src/sim.js";
import { ensureFieldNetwork, stepSupplyNetwork, stepFieldOperations, COMMODITIES } from "../src/field-network.js";
import { advanceCampaignClock, HOUR_MS, MAX_CATCHUP_HOURS } from "../src/campaign-clock.js";
import { captureTacticalSession, restoreTacticalSession } from "../src/tactical-save.js";

const state = createCampaign();
const totals = () => COMMODITIES.map(k => state.regions.reduce((s, r) => s + r.supplies[k], 0));
const before = totals();
stepSupplyNetwork(state, ROUTES);
totals().forEach((n, i) => assert.ok(Math.abs(n - before[i]) < 1e-8, "transfers conserve stock"));
stepFieldOperations(state, ROUTES);
assert.equal(state.fieldNetwork.operations.length, state.regions.length);
assert.ok(state.fieldNetwork.operations.every(o => o.durationHours >= 48 && o.durationHours <= 168));
const op = state.fieldNetwork.operations[0], region = state.regions.find(r => r.id === op.regionId);
region.supplies[op.kind === "medical" ? "med" : op.kind === "engineering" ? "parts" : "food"] = 0;
for (let i = 0; i < 24; i++) stepFieldOperations(state, ROUTES);
assert.ok(state.fieldNetwork.history.some(o => o.id === op.id && o.status === "interrupted"));

let ticks = 0;
const clock = { lastSeenAt: 1000 };
const tick = () => { ticks++; return []; };
assert.equal(advanceCampaignClock(clock, 1000 + HOUR_MS / 2, 1, tick).hours, 0);
const restoredClock = JSON.parse(JSON.stringify(clock));
assert.equal(advanceCampaignClock(restoredClock, 1000 + HOUR_MS, 1, tick).hours, 1);
assert.equal(advanceCampaignClock(restoredClock, 1000 + HOUR_MS * 10, 0, tick).hours, 0);
assert.equal(advanceCampaignClock(restoredClock, 1000 + HOUR_MS * 11, 4, tick).hours, 4);
const capped = advanceCampaignClock(restoredClock, 1000 + HOUR_MS * 2000, 1, tick);
assert.equal(capped.hours, MAX_CATCHUP_HOURS); assert.ok(capped.capped);

state.simMinutes = OP_END_MIN - 60;
tickHour(state, true);
const next = beginNextOperation(state);
assert.equal(next.simMinutes, state.simMinutes);
assert.deepEqual(next.regions, state.regions);
assert.deepEqual(next.fieldNetwork, state.fieldNetwork);
assert.equal(next.outcome, null);

const local = { assignment: { id: "a" }, player: { x: 4 }, points: [{ done: true }], mates: [{ name: "A", x: 3 }], time: 20 };
const snapshot = captureTacticalSession(local, "hold");
const target = { assignment: { id: "a" }, mates: [] };
assert.ok(restoreTacticalSession(target, snapshot));
assert.equal(target.player.x, 4); assert.equal(target.points[0].done, true);
assert.equal(restoreTacticalSession(target, { ...snapshot, assignment: { id: "b" } }), false);
console.log("persistence smoke tests: all passed");
