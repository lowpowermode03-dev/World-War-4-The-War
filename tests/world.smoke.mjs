// Global-crisis layer tests: every country, the opening scenario beats,
// dynamic alignment, diplomacy actions, near-launch incidents, and the
// (deliberately hard to reach) deterrence-failure end state.
// Run: npm test
import assert from "node:assert/strict";
import {
  createCampaign, tickHours, tickHour, countryById, applyDiplomacyAction,
  resolveIncident, globalPosture, involvedCount, applyTask,
} from "../src/sim.js";

const s = createCampaign();
const w = s.world;
assert.ok(w, "world layer initialised");

// Every represented country: count, uniqueness, continents, nuclear set.
assert.equal(w.countries.length, 197, "197 represented countries");
assert.equal(new Set(w.countries.map((c) => c.id)).size, 197, "country ids unique");
for (const cont of ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"])
  assert.ok(w.countries.some((c) => c.continent === cont), `continent ${cont} represented`);
const nuc = w.countries.filter((c) => c.nuclear).map((c) => c.id).sort();
assert.deepEqual(nuc, ["china", "france", "india", "israel", "north-korea", "pakistan", "russia", "united-kingdom", "united-states"],
  "the nine simulated nuclear-armed states");
for (const c of w.countries) {
  assert.ok(c.name && c.capital && c.government && c.leader && c.decision, `${c.id} fully modelled`);
  assert.ok(c.involvement >= 0 && c.involvement <= 100, `${c.id} involvement sane`);
}

// Major factions and their opening positions.
assert.equal(countryById(s, "india").stance, "india");
assert.equal(countryById(s, "bangladesh").stance, "bangladesh");
assert.equal(countryById(s, "china").stance, "bangladesh");
assert.equal(countryById(s, "israel").stance, "india");
assert.equal(countryById(s, "iran").stance, "iran");
assert.ok(globalPosture(s) <= 4, "deterrence starts above routine due to the invasion");

// Opening scenario beats fire on schedule (invasion → China → Israel → Iran).
tickHours(s, 30, true);
assert.ok(s.flags["beat:2"], "invasion beat fired");
assert.ok(s.flags["beat:6"], "Bangladesh→China appeal fired");
assert.ok(s.flags["beat:12"], "China support package fired");
assert.ok(s.flags["beat:18"], "India–Israel partnership fired");
assert.ok(s.flags["beat:26"], "Iran entry fired");
assert.ok(s.chronicle.some((e) => e.text.includes("FICTIONAL OPENING")), "invasion in chronicle");
assert.ok(countryById(s, "israel").involvement >= 60, "Israel visibly supporting India");
assert.ok(countryById(s, "iran").involvement >= 55, "Iran visibly involved");

// Diplomacy actions work and respect the cabinet cooldown.
const crisisBefore = s.world.crisis;
const d = applyDiplomacyAction(s, "japan", "mediate");
assert.ok(d.ok, "mediation action accepted");
assert.ok(s.world.crisis < crisisBefore, "mediation lowers crisis");
assert.equal(applyDiplomacyAction(s, "japan", "aid").ok, false, "cooldown blocks immediate repeat");
assert.ok(s.player.stats.diplomacy >= 1, "diplomacy counted in service record");

// Field work also pulls the crisis down.
const c2 = s.world.crisis;
applyTask(s, s.assignments.find((a) => a.type === "secure") || s.assignments[0]);
assert.ok(s.world.crisis <= c2, "tactical task does not raise crisis");

// Near-launch incident: resolution with a stand-down calms the crisis...
s.world.crisis = 80;
s.world.pendingIncident = { id: 42, type: "test incident", startedSim: s.simMinutes, expiresSim: s.simMinutes + 600 };
const r = resolveIncident(s, "standdown");
assert.ok(r && s.world.pendingIncident === null, "incident resolved");
assert.ok(s.world.crisis < 80, "stand-down reduces crisis");

// ...while letting one expire makes it worse.
s.world.crisis = 75;
s.world.pendingIncident = { id: 43, type: "test incident 2", startedSim: s.simMinutes - 700, expiresSim: s.simMinutes - 60 };
tickHour(s, true);
assert.ok(s.world.pendingIncident === null, "expired incident cleared");
assert.ok(s.world.crisis >= 75, "unresolved incident worsens crisis");

// A full unattended week does NOT end in catastrophe — but posture worsens.
const s3 = createCampaign();
tickHours(s3, 168, true);
assert.ok(s3.outcome, "week unattended still concludes");
assert.notEqual(s3.outcome, "Global catastrophe — imposed ceasefire", "no automatic nuclear use");
assert.ok(involvedCount(s3) >= 8, `other countries entered dynamically (${involvedCount(s3)} deeply involved)`);
assert.ok(new Set(s3.world.countries.map((c) => c.stance)).size >= 4, "multiple stances emerged");

// Deterrence failure is reachable only when every safeguard is forced down.
const s4 = createCampaign();
s4.world.crisis = 95; s4.world.extremeHours = 7;
for (const id of ["india", "china", "pakistan"]) countryById(s4, id).nuclear.posture = 1;
tickHour(s4, true);
assert.equal(s4.world.usedNuclear, true, "sustained maximum alert + extreme crisis triggers the simulated failure");
assert.match(s4.outcome, /catastrophe/i);
assert.ok(s4.regions.some((r) => r.fallout), "a region carries persistent fallout damage");
assert.ok(s4.world.humanitarian >= 95, "humanitarian emergency registers globally");

console.log("world smoke tests: all passed");
