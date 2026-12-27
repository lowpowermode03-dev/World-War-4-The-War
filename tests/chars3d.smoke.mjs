// 3D soldier system: identities, camo palettes, IK/stride/spring pose math.
import assert from "node:assert/strict";
import {
  makeSoldierSpec, camoFor, CAMO, ROLE_GEAR, solveTwoBoneIK,
  strideLengthForSpeed, phaseFromDistance, Spring, gaitAmplitudes, insigniaFor, SKIN_TONES,
} from "../src3d/characters.js";

// --- Deterministic identities with real variation ---
const a = makeSoldierSpec("alpha-1", { faction: "india", role: "infantry" });
const b = makeSoldierSpec("alpha-1", { faction: "india", role: "infantry" });
assert.deepEqual(a, b, "same seed → same soldier (repeatable casting)");
const heights = new Set(), skins = new Set(), hairs = new Set();
for (let i = 0; i < 240; i++) {
  const sp = makeSoldierSpec("soldier-" + i, { faction: "woodland" });
  assert.ok(sp.height >= 1.55 && sp.height <= 1.95, `height ${sp.height} human`);
  assert.ok(sp.bulk >= 0.8 && sp.bulk <= 1.3, "bulk sane");
  assert.ok(SKIN_TONES.includes(sp.skinTone), "skin tone from the human range");
  assert.ok(sp.age >= 19 && sp.age <= 52, "serviceable age");
  heights.add(sp.height); skins.add(sp.skinTone); hairs.add(sp.hairStyle);
}
assert.ok(heights.size > 120, "no two-height army: heights genuinely vary");
assert.ok(skins.size >= 6, "full skin-tone range represented");
assert.ok(hairs.size >= 4, "multiple hairstyles in the ranks");

// --- Faction camouflage ---
for (const f of ["lantern", "india", "bangladesh", "china", "israel", "iran", "hostile", "woodland", "desert", "urban", "arctic", "jungle"]) {
  const c = camoFor(f);
  assert.ok(c.base && c.blobs.length >= 4 && c.accent && c.style, `${f} palette complete`);
}
assert.equal(camoFor("china").style, "digital", "PLA digital pattern is pixel-style");
assert.equal(camoFor("atlantis"), CAMO.woodland, "unknown faction falls back to woodland");
assert.equal(new Set(Object.values(CAMO).map((c) => c.base)).size, Object.keys(CAMO).length, "every faction camo is distinct");

// --- Role kit coverage (every sim specialization maps to gear) ---
for (const role of ["infantry", "recon", "armor", "aviation", "engineering", "medical", "logistics", "communications", "militarypolice", "officer"]) {
  assert.ok(ROLE_GEAR[role], `${role} has a kit definition`);
}
assert.ok(ROLE_GEAR.aviation.headset && ROLE_GEAR.medical.medic && ROLE_GEAR.militarypolice.mp, "role signatures exist");

// --- IK math ---
const near = solveTwoBoneIK(0.32, 0.28, 0.25);
const far = solveTwoBoneIK(0.32, 0.28, 0.58);
assert.ok(near.elbowBend > far.elbowBend, "closer target → more elbow bend");
assert.ok(solveTwoBoneIK(0.32, 0.28, 99).dist <= 0.6, "target clamps to arm reach");
assert.ok(solveTwoBoneIK(0.32, 0.28, 0.4).shoulderOffset >= 0, "shoulder offset sane");

// --- Stride phasing (anti-skating) ---
assert.ok(strideLengthForSpeed(6, 0.85) > strideLengthForSpeed(1.5, 0.85), "stride lengthens with speed");
assert.ok(Math.abs(phaseFromDistance(2 * strideLengthForSpeed(3, 0.85), strideLengthForSpeed(3, 0.85)) - 4 * Math.PI) < 1e-9, "two strides = 4π phase");

// --- Springs settle and stay bounded ---
const spr = new Spring(40, 6);
spr.kick(3);
let peak = 0;
for (let i = 0; i < 600; i++) { spr.update(1 / 60); peak = Math.max(peak, Math.abs(spr.x)); assert.ok(Number.isFinite(spr.x), "spring finite"); }
assert.ok(peak > 0.2 && peak < 3, "spring kicked and bounded");
assert.ok(Math.abs(spr.x) < 0.05, "spring settles to rest");
spr.setTarget(0.8);
for (let i = 0; i < 600; i++) spr.update(1 / 60);
assert.ok(Math.abs(spr.x - 0.8) < 0.05, "spring reaches target");

// --- Gait & insignia ---
assert.ok(gaitAmplitudes(6).thigh > gaitAmplitudes(1.5).thigh, "run swings wider than walk");
assert.equal(insigniaFor(0).kind, "none");
assert.equal(insigniaFor(5).kind, "chevron");
assert.equal(insigniaFor(9).kind, "bar");
assert.equal(insigniaFor(15).kind, "star");

console.log("chars3d smoke tests: all passed");
