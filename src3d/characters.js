// WORLD WAR 4: THE WAR — soldier character data + pose math (pure, node-testable).
// Deterministic procedural identities: heights, builds, skin tones, hair,
// beards, scars, ages; per-faction camouflage palettes; two-bone IK; stride
// phasing so feet never skate; damped springs for equipment secondary motion.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

// --- Camouflage palettes per faction / climate (base + blobs + accent) ---
export const CAMO = {
  lantern:   { name: "Lantern Task Force urban", base: "#5b6672", blobs: ["#6d7a88", "#47525e", "#8b98a5", "#39424c"], accent: "#d7a441", style: "blotch" },
  india:     { name: "Indian Army woodland", base: "#6b6a45", blobs: ["#57573a", "#7d7a55", "#4a4d33", "#8a7a52"], accent: "#e07a2f", style: "blotch" },
  bangladesh:{ name: "Bangladesh jungle", base: "#4f6142", blobs: ["#3f5236", "#607354", "#55663f", "#77683f"], accent: "#1f8a4c", style: "blotch" },
  china:     { name: "PLA digital", base: "#77806a", blobs: ["#5f6a55", "#8d967f", "#4f5c48", "#9aa48c"], accent: "#b03227", style: "digital" },
  israel:    { name: "IDF desert", base: "#b39b72", blobs: ["#a08a5e", "#c6b184", "#8f7a58", "#bfae8c"], accent: "#3a6ea5", style: "blotch" },
  iran:      { name: "Iranian desert/woodland", base: "#8a7d5c", blobs: ["#74684c", "#9c8e6c", "#62563f", "#a79a76"], accent: "#2b7a3d", style: "blotch" },
  hostile:   { name: "Opposing force", base: "#5c5c4c", blobs: ["#4c4c40", "#6d6d5b", "#3f3f34", "#77694e"], accent: "#8a3324", style: "blotch" },
  woodland:  { name: "Woodland", base: "#60684a", blobs: ["#4c543c", "#727c58", "#3f4634", "#7a6c4c"], accent: "#d7a441", style: "blotch" },
  desert:    { name: "Desert", base: "#b49c73", blobs: ["#a38a60", "#c8b389", "#8f7a58", "#bfae8c"], accent: "#d7a441", style: "blotch" },
  urban:     { name: "Urban grey", base: "#6a6f72", blobs: ["#565b5e", "#7d8285", "#45494c", "#8b9089"], accent: "#d7a441", style: "blotch" },
  arctic:    { name: "Arctic white", base: "#d8dcd6", blobs: ["#c2c8c0", "#e8ece6", "#aeb6ae", "#cfd4c4"], accent: "#c23b2e", style: "blotch" },
  jungle:    { name: "Jungle", base: "#46583a", blobs: ["#37482e", "#55684a", "#2f3f28", "#6d6240"], accent: "#d7a441", style: "blotch" },
};
export function camoFor(factionOrClimate) {
  return CAMO[factionOrClimate] || CAMO.woodland;
}

// --- Human variation: one seeded identity per soldier ---
export const SKIN_TONES = ["#f2c9a4", "#e8b48c", "#d99e6c", "#c07c4e", "#9c5f37", "#7a4630", "#5b3423", "#3f2a1c"];
export const HAIR_COLORS = ["#181512", "#2a211a", "#3d2c1c", "#5a4230", "#7a5c3e", "#9c9c9c", "#6e6e6e", "#a06a3a"];
export const HAIR_STYLES = ["short", "buzz", "bun", "long", "receding", "bald"];
export const BEARDS = ["none", "stubble", "full", "goatee"];

export function makeSoldierSpec(seed, opts = {}) {
  const rng = mulberry32(hashStr(seed));
  const age = 19 + Math.floor(rng() * 34); // 19..52
  return {
    seed,
    faction: opts.faction || "woodland",
    role: opts.role || "infantry",
    height: +(1.58 + rng() * 0.34).toFixed(3),          // metres
    bulk: +(0.85 + rng() * 0.4).toFixed(2),              // shoulder/hip width factor
    skinTone: pick(rng, SKIN_TONES),
    hairStyle: pick(rng, HAIR_STYLES),
    hairColor: age > 42 && rng() < 0.6 ? "#9c9c9c" : pick(rng, HAIR_COLORS),
    beard: rng() < 0.45 ? pick(rng, BEARDS.slice(1)) : "none",
    scar: rng() < 0.28 ? { side: rng() < 0.5 ? -1 : 1, y: +(0.42 + rng() * 0.2).toFixed(2) } : null,
    age,
    posture: +(rng() * 0.6 + (age > 40 ? 0.4 : 0)).toFixed(2), // 0 erect .. 1 slouched
    faceSeed: Math.floor(rng() * 1e9),
  };
}

// --- Two-bone IK (law of cosines; returns elbow bend in radians) ---
export function solveTwoBoneIK(lenA, lenB, targetDist) {
  const d = Math.max(0.01, Math.min(targetDist, (lenA + lenB) * 0.999));
  const cosElbow = (lenA * lenA + lenB * lenB - d * d) / (2 * lenA * lenB);
  const elbowAngle = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosElbow))); // interior bend from straight
  const cosShoulder = (lenA * lenA + d * d - lenB * lenB) / (2 * lenA * d);
  const shoulderOffset = Math.acos(Math.max(-1, Math.min(1, cosShoulder)));
  return { dist: d, elbowBend: elbowAngle, shoulderOffset };
}

// --- Stride phasing: phase advances with distance so feet match ground speed ---
export function strideLengthForSpeed(speed, legLen) {
  // stride (same-foot) length grows with speed; step freq stays believable.
  const base = Math.min(1.9, 0.55 + speed * 0.42) * (legLen / 0.85);
  return Math.max(0.35, base);
}
export function phaseFromDistance(dist, strideLen) {
  return (dist / strideLen) * Math.PI * 2;
}

// --- Damped spring for secondary motion (antennae, packs, pouches) ---
export class Spring {
  constructor(stiffness = 40, damping = 6) { this.k = stiffness; this.c = damping; this.x = 0; this.v = 0; this.target = 0; }
  setTarget(t) { this.target = t; }
  kick(v) { this.v += v; }
  update(dt) {
    dt = Math.min(dt, 0.05);
    const a = this.k * (this.target - this.x) - this.c * this.v;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
}

// --- Pose magnitudes by gait (radians), scaled by speed & load ---
export function gaitAmplitudes(speed, loadFactor = 1) {
  const s = Math.min(1, speed / 7);
  return {
    thigh: (0.25 + 0.55 * s) * loadFactor,
    kneeLift: 0.35 + 0.75 * s,
    armSwing: (0.18 + 0.5 * s) * loadFactor,
    pelvisRoll: 0.05 + 0.05 * s,
    bob: 0.02 + 0.035 * s,
    lean: 0.04 + 0.16 * s, // forward torso lean at run
  };
}

// --- Rank insignia drawing data (stars/bars) for chest patches ---
export function insigniaFor(rankIndex) {
  if (rankIndex >= 14) return { kind: "star", count: Math.min(3, rankIndex - 12) }; // generals: 2-3 stars... 14->2, 17->3 capped
  if (rankIndex >= 8) return { kind: "bar", count: rankIndex - 7 };                  // lieutenant..colonel bars→diamond at 13
  if (rankIndex >= 4) return { kind: "chevron", count: rankIndex - 2 };             // NCO chevrons
  return { kind: "none", count: 0 };
}
export const ROLE_GEAR = {
  infantry:     { helmet: true, vest: true, pack: true, longGun: true },
  recon:        { helmet: true, vest: true, pack: true, longGun: true, hood: true },
  armor:        { helmet: false, cap: true, vest: false, pack: false, longGun: false },
  aviation:     { helmet: true, headset: true, vest: false, pack: false, longGun: false },
  medical:      { helmet: true, vest: false, pack: true, longGun: false, medic: true },
  engineering:  { helmet: true, vest: true, pack: false, longGun: true },
  logistics:    { helmet: false, cap: true, vest: false, pack: false, longGun: true },
  communications:{ helmet: true, vest: true, pack: true, longGun: true, radio: true },
  militarypolice:{ helmet: true, vest: true, pack: false, longGun: true, mp: true },
  officer:      { helmet: false, cap: true, vest: true, pack: false, longGun: false },
};
