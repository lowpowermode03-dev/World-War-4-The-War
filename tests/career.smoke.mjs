// Career, chain-of-command, wounds and world equipment — smoke tests.
import assert from "node:assert/strict";
import {
  createCampaign, rankOf, promotionPreview, requestPromotion, applyTraining,
  setSpecialization, transferUnit, acceptAssignment, commandAction, authorityFor,
  grantMedals, woundPlayer, refuseEvacuation, checkRecovery, ensureCareer,
} from "../src/sim.js";
import { VEHICLES, VEHICLE_BY_ID, equipmentProfileFor, WEAPONS, GEAR } from "../src/equipment.js";

// --- Equipment catalog shape ---
assert.ok(VEHICLES.length >= 50, "catalog has 50+ vehicle archetypes");
assert.equal(new Set(VEHICLES.map((v) => v.id)).size, VEHICLES.length, "vehicle ids unique");
for (const k of ["Main Battle Tank", "Infantry Fighting Vehicle", "Armoured Personnel Carrier", "Fighter Aircraft", "Strategic Bomber", "Attack Helicopter", "Transport Helicopter", "Recon / Strike Drone", "Destroyer", "Attack Submarine", "Self-Propelled Artillery", "Air-Defence System", "Transport Aircraft", "Logistics Vehicle", "Engineer Vehicle"]) {
  assert.ok(VEHICLES.some((v) => v.kind === k), `catalog covers ${k}`);
}
for (const v of VEHICLES) {
  for (const f of ["armor", "mobility", "firepower", "sensors"]) assert.ok(v[f] >= 0 && v[f] <= 100, `${v.id} ${f} is an abstract 0-100 index`);
}
const majors = ["United States", "Russia", "China", "India", "Israel", "Iran", "United Kingdom", "France", "Pakistan", "North Korea"];
for (const name of majors) {
  const prof = equipmentProfileFor({ id: name.toLowerCase().replace(/[^a-z]+/g, "-"), name, nuclear: false, population: 50000000 });
  assert.ok(prof.length >= 4, `${name} has a real inventory profile`);
  for (const id of prof) assert.ok(VEHICLE_BY_ID[id], `${name} inventory id ${id} resolves`);
}
const det = equipmentProfileFor({ id: "france", name: "France", nuclear: true, population: 68000000 });
assert.deepEqual(det, equipmentProfileFor({ id: "france", name: "France", nuclear: true, population: 68000000 }), "profiles are deterministic");
assert.equal(WEAPONS.length, 6, "six infantry pulse weapons");
assert.deepEqual(WEAPONS.map((w) => w.id), ["pistol", "assault", "marksman", "mg", "shotgun", "antitank"]);
assert.ok(WEAPONS.every((w) => w.pellets >= 1 && w.rate > 0 && w.speed > 0), "weapon stats sane");
assert.ok(GEAR.some((g) => g.id === "night-vision") && GEAR.some((g) => g.id === "thermal-sight"), "optics in gear list");

// --- Career starts at the bottom, properly ---
const s = createCampaign();
assert.equal(rankOf(s), "Recruit", "everyone starts as a Recruit");
const c0 = ensureCareer(s);
assert.ok(c0.qualifications.includes("infantry"), "basic infantry qualification on entry");
assert.equal(c0.specialization, "infantry");
assert.ok(s.player.health > 0 && s.player.status === "active", "spawned healthy and active");
for (const country of s.world.countries) {
  assert.ok(Array.isArray(country.equipment) && country.equipment.length >= 1, `${country.id} has equipment`);
  for (const id of country.equipment) assert.ok(VEHICLE_BY_ID[id], `${country.id} equipment ${id} valid`);
}
assert.ok(s.world.countries.find((x) => x.id === "india").equipment.length >= 5, "India fields a full-spectrum inventory");

// --- Promotion: gated by service, not grind ---
const prev0 = promotionPreview(s);
assert.equal(prev0.next, "Private");
assert.equal(prev0.eligible, false, "a fresh recruit is not eligible for anything");
assert.ok(prev0.missing.length >= 1, "preview explains what's missing");
assert.equal(requestPromotion(s).ok, false, "board refuses an unqualified recruit");

// Earn it the way the game intends: finished assignments + teamwork.
s.player.stats.tasksCompleted = 3;
s.player.stats.teamwork = 20;
c0.totalMissions = 3; c0.ordersAccepted = 3; c0.ordersCompleted = 3;
const fresh = grantMedals(s);
assert.ok(fresh.some((m) => m.id === "service"), "first assignment earns the Campaign Service Medal");
const promo1 = requestPromotion(s);
assert.equal(promo1.ok, true, `first promotion approved (${promo1.error || ""})`);
assert.equal(rankOf(s), "Private");
assert.equal(authorityFor(s).canLeadSquad, false, "Private cannot lead a squad yet");

// --- Vacancies and reliability gate senior ranks ---
const s2 = createCampaign();
const c2 = ensureCareer(s2);
c2.rankIndex = 3; // Corporal
s2.player.stats.tasksCompleted = 20;
s2.player.stats.teamwork = 60;
c2.totalMissions = 20; c2.ordersAccepted = 10; c2.ordersCompleted = 10; c2.leadership = 5;
s2.careerSlots[4] = 0; // no Sergeant vacancy
const blocked = requestPromotion(s2);
assert.equal(blocked.ok, false, "no vacancy, no promotion");
assert.match(blocked.error, /vacancy/i);
s2.careerSlots[4] = 1;
c2.ordersCompleted = 2; // 20% reliability
const deferred = requestPromotion(s2);
assert.equal(deferred.ok, false, "unreliable candidate deferred by the board");
assert.match(deferred.error, /reliability/i);
c2.ordersCompleted = 9;
const sergeant = requestPromotion(s2);
assert.equal(sergeant.ok, true, `Sergeant promotion approved (${sergeant.error || ""})`);
assert.equal(rankOf(s2), "Sergeant");
assert.equal(authorityFor(s2).canLeadSquad, true, "Sergeant may lead a squad");

// --- Training & specialization ---
assert.equal(applyTraining(s2, "recon").ok, false, "recon course needs recon work first");
s2.player.stats.recon = 2;
assert.equal(applyTraining(s2, "recon").ok, true, "recon qualification earned");
assert.equal(applyTraining(s2, "recon").ok, false, "duplicate course refused");
assert.equal(setSpecialization(s2, "armor").ok, true, "primary specialization can change");
const unitBefore = c2.unit;
const tr = transferUnit(s2);
assert.equal(tr.ok, true);
assert.notEqual(c2.unit, unitBefore, "transfer moves the soldier to a new unit");

// --- Orders accounting ---
const s3 = createCampaign();
const c3 = ensureCareer(s3);
acceptAssignment(s3, s3.assignments[0].id);
assert.equal(c3.ordersAccepted, 1, "accepting an order is recorded against reliability");

// --- Command authority gating ---
const deny = commandAction(s3, "priority", s3.regions[0].id);
assert.equal(deny.ok, false, "a Recruit cannot issue officer priorities");
assert.match(deny.error, /commissioned officer/i);
const denyIsr = commandAction(s3, "isr");
assert.equal(denyIsr.ok, false, "ISR needs Communications/Recon qualification");
s3.player.stats.recon = 2;
applyTraining(s3, "recon");
const isr = commandAction(s3, "isr");
assert.equal(isr.ok, true, "recon-qualified soldier can request an ISR pass");
assert.equal(commandAction(s3, "isr").ok, false, "ISR pass has a cooldown");
c3.rankIndex = 8; // Second Lieutenant
const prio = commandAction(s3, "priority", s3.regions[0].id);
assert.equal(prio.ok, true, "officer can issue support priorities");
assert.equal(authorityFor(s3).label, "Commissioned Officer");

// --- Wounds, recovery, death without erasure ---
const s4 = createCampaign();
ensureCareer(s4);
s4.player.health = 30;
const w = woundPlayer(s4, 10, s4.regions[0].id);
assert.ok(w.outcome === "wounded" || w.outcome === "pow", `serious wounds evacuate (${w.outcome})`);
assert.notEqual(s4.player.status, "active", "wounded soldier leaves the line");
s4.simMinutes = ensureCareer(s4).recoveringUntil + 1;
assert.equal(checkRecovery(s4), true, "recovery completes in time");
assert.equal(s4.player.status, "active");
assert.equal(s4.player.health, 100, "returns to duty fit");

const s5 = createCampaign();
const c5 = ensureCareer(s5);
refuseEvacuation(s5);
const kia = woundPlayer(s5, 999, s5.regions[0].id);
assert.equal(kia.outcome, "kia", "refusing evacuation then taking fatal wounds is death");
assert.equal(c5.deaths, 1);
assert.equal(c5.memorials.length, 1, "the death is memorialised, not erased");
assert.equal(rankOf(s5), "Recruit", "a replacement soldier starts over at Recruit");
assert.equal(s5.player.status, "active", "the unit fights on with the replacement");

console.log("career smoke tests: all passed");
