// WORLD WAR 4: THE WAR — persistent campaign simulation core.
// Pure logic, no DOM. Usable in the browser (ES module) and in Node tests.
// All factions, places, units and equipment here are fictional.

export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

// Small deterministic RNG whose state lives inside the saved campaign,
// so a restored world continues the same simulation stream.
export function rand(state) {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (state, arr) => arr[Math.floor(rand(state) * arr.length)];
const chance = (state, p) => rand(state) < p;

export const THEATERS = {
  northmark: { name: "Northmark Theater", climate: "Snow, industrial ports & rail corridors", front: "snow" },
  solmere: { name: "Solmere Theater", climate: "Dense cities, farm valleys & heat", front: "rain" },
  kestrel: { name: "Kestrel Isles Theater", climate: "Island-hopping, sea routes & fog", front: "fog" },
  highpass: { name: "Highpass Theater", climate: "Mountain passes, rivers & forests", front: "wind" },
};

// x/y are 0..100 map coordinates. control: 0 = opposing held, 100 = friendly held.
const R = (id, name, theater, type, x, y, pop, control, infra, supplies, blurb, opposition) => ({
  id, name, theater, type, x, y, pop,
  control, stability: 45 + Math.round(rand0(id) * 20), morale: 45 + Math.round(rand0(id + "m") * 20),
  displaced: Math.round(5 + rand0(id + "d") * 22),
  infra, supplies, opposition,
  temp: 0, weather: "Clear", wind: 10, forecast: "Clear", forecastConfidence: 55,
  reportAgeH: 1, damage: Math.round((100 - control) * 0.5), boost: 0, blurb,
});
function rand0(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

export const REGIONS_SEED = [
  R("calder", "Calder Port", "northmark", "port", 13, 22, 184000, 72,
    { power: 62, water: 70, roads: 66, comms: 74, medical: 58 },
    { food: 64, med: 52, fuel: 70, parts: 48, mater: 55 },
    "Snow-covered industrial port. Cranes still move; the rail yard is the north's lifeline.", 18),
  R("ironford", "Ironford", "northmark", "industrial", 27, 13, 132000, 58,
    { power: 48, water: 55, roads: 52, comms: 50, medical: 44 },
    { food: 46, med: 38, fuel: 34, parts: 66, mater: 62 },
    "Foundry town under a grey sky. Fuel is short, but the workshops never quite stop.", 30),
  R("snowline", "Snowline Depot", "northmark", "rural", 22, 37, 21000, 61,
    { power: 40, water: 46, roads: 38, comms: 34, medical: 36 },
    { food: 52, med: 30, fuel: 44, parts: 40, mater: 36 },
    "A depot village on the snow corridor. One ploughed road decides whether it eats.", 26),
  R("vess", "Vess City", "solmere", "city", 44, 66, 610000, 68,
    { power: 58, water: 64, roads: 72, comms: 70, medical: 62 },
    { food: 58, med: 60, fuel: 52, parts: 44, mater: 50 },
    "The southern capital district: markets, tram lines and hospitals, all running thin.", 24),
  R("aldermere", "Aldermere Valley", "solmere", "agriculture", 58, 80, 88000, 64,
    { power: 52, water: 68, roads: 58, comms: 42, medical: 40 },
    { food: 84, med: 34, fuel: 48, parts: 38, mater: 30 },
    "Granaries and orchards that feed half the south — when the trucks can get through.", 20),
  R("corin", "Corin Market Town", "solmere", "city", 34, 52, 143000, 47,
    { power: 42, water: 50, roads: 54, comms: 46, medical: 48 },
    { food: 50, med: 44, fuel: 36, parts: 34, mater: 42 },
    "A market town arguing with itself in public. Shopkeepers reopen each morning, cautiously.", 38),
  R("sella", "Port Sella", "kestrel", "port", 74, 30, 96000, 66,
    { power: 66, water: 72, roads: 60, comms: 68, medical: 56 },
    { food: 56, med: 54, fuel: 62, parts: 52, mater: 48 },
    "Island port city. Everything arrives by sea, and the sea rarely cooperates.", 22),
  R("tern", "Tern Island Village", "kestrel", "rural", 88, 44, 14000, 43,
    { power: 36, water: 44, roads: 30, comms: 28, medical: 30 },
    { food: 42, med: 26, fuel: 24, parts: 28, mater: 22 },
    "A fishing village at the end of a weather-dependent ferry route. It remembers every delay.", 40),
  R("highpass", "Highpass Junction", "highpass", "mountain", 52, 34, 67000, 55,
    { power: 46, water: 50, roads: 44, comms: 40, medical: 42 },
    { food: 44, med: 40, fuel: 40, parts: 46, mater: 52 },
    "Where the mountain road and the river rail meet. Whoever keeps this open, keeps the inland supplied.", 34),
  R("brine", "Brine River Town", "highpass", "rural", 63, 47, 76000, 60,
    { power: 50, water: 62, roads: 48, comms: 38, medical: 52 },
    { food: 60, med: 48, fuel: 38, parts: 36, mater: 40 },
    "River barges, mills and a small hospital that serves three valleys.", 28),
  R("ostfeld", "Ostfeld Rail Hub", "highpass", "industrial", 41, 27, 118000, 39,
    { power: 44, water: 48, roads: 46, comms: 44, medical: 38 },
    { food: 40, med: 32, fuel: 46, parts: 58, mater: 64 },
    "A rail hub both sides want. Trains run when locals clear the line — and argue about who they work for.", 48),
  R("mirewood", "Mirewood Village", "highpass", "rural", 70, 62, 19000, 52,
    { power: 34, water: 40, roads: 32, comms: 26, medical: 28 },
    { food: 48, med: 24, fuel: 30, parts: 26, mater: 28 },
    "Forest village of sawyers and beekeepers. Remote, proud, and very tired of being a corridor.", 36),
];

export const ROUTES = [
  ["calder", "ironford", "rail"], ["calder", "snowline", "road"], ["ironford", "snowline", "road"],
  ["ironford", "ostfeld", "rail"], ["ostfeld", "highpass", "road"], ["highpass", "brine", "river"],
  ["brine", "mirewood", "road"], ["highpass", "corin", "road"], ["corin", "vess", "road"],
  ["vess", "aldermere", "road"], ["vess", "brine", "road"], ["aldermere", "mirewood", "road"],
  ["sella", "tern", "sea"], ["sella", "brine", "sea"], ["calder", "sella", "sea"],
  ["corin", "ostfeld", "road"], ["snowline", "ostfeld", "road"],
];

export const ROLES = {
  infantry: { name: "Frontline Support", icon: "◆", desc: "Holds routes, screens convoys and secures checkpoints.", tasks: ["secure", "recon"] },
  medical: { name: "Medical Support", icon: "✚", desc: "Runs aid points, treats the injured and tired, keeps people able to carry on.", tasks: ["medical", "civilian"] },
  engineer: { name: "Engineering", icon: "⚙", desc: "Repairs power, water, roads and places people depend on.", tasks: ["repair"] },
  transport: { name: "Transport & Logistics", icon: "➤", desc: "Drives the supplies the whole campaign is short of.", tasks: ["delivery"] },
  recon: { name: "Reconnaissance", icon: "◎", desc: "Surveys regions and turns rumour into verified reports.", tasks: ["recon", "comms"] },
  comms: { name: "Communications", icon: "≋", desc: "Restores relays so orders and news actually arrive.", tasks: ["comms", "recon"] },
  command: { name: "Command Support", icon: "★", desc: "Coordinates units, tracks the picture and unblocks other people's work.", tasks: ["secure", "delivery", "comms"] },
};

export const TASK_TYPES = {
  delivery: { name: "Deliver supplies", verb: "Delivering supplies", stat: "deliveries" },
  repair: { name: "Repair infrastructure", verb: "Repairing infrastructure", stat: "repairs" },
  medical: { name: "Medical aid point", verb: "Running the aid point", stat: "medicalAid" },
  recon: { name: "Survey & verify reports", verb: "Surveying the area", stat: "recon" },
  comms: { name: "Restore communications", verb: "Restoring the relay", stat: "relayWork" },
  civilian: { name: "Civilian support", verb: "Supporting residents", stat: "civilianSupport" },
  secure: { name: "Secure the route", verb: "Holding the route open", stat: "routesSecured" },
};

export const SQUAD = [
  { name: "Sgt. Mara Venn", role: "command", note: "Squad lead. Calm, dry, keeps receipts on every order." },
  { name: "Tomas Rehl", role: "engineer", note: "Engineer. Fixes things while explaining them, twice." },
  { name: "Dr. Ines Kova", role: "medical", note: "Medic. Insists rest is a supply too." },
  { name: "Cpl. Jax Oduya", role: "recon", note: "Recon. Writes reports like dispatches from a nicer war." },
];

export const OP_NAME = "Operation LANTERN BRIDGE";
export const OP_DAYS = 7;
const START_MIN = 8 * 60; // Day 1, 08:00
export const OP_END_MIN = START_MIN + OP_DAYS * 24 * 60;

export function formatClock(state) {
  const m = state.simMinutes;
  const day = Math.min(99, Math.floor(m / 1440) + 1);
  const hh = String(Math.floor((m % 1440) / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `Day ${day} · ${hh}:${mm}`;
}
export function phaseName(state) {
  if (state.outcome) return "Recovery Phase";
  const d = Math.floor((state.simMinutes - START_MIN) / 1440) + 1;
  if (d <= 1) return "Phase 1 — Establish the situation";
  if (d <= 3) return "Phase 2 — Contested routes";
  if (d <= 5) return "Phase 3 — Logistical pressure";
  if (d <= 6) return "Phase 4 — Cumulative decisions";
  return "Phase 5 — Resolution";
}
export const regionById = (state, id) => state.regions.find((r) => r.id === id);
export const servicesAvg = (r) => avg(Object.values(r.infra));
export const suppliesAvg = (r) => avg(Object.values(r.supplies));

export function createCampaign() {
  const seed = (Date.now() % 2147483647) | 0;
  const state = {
    version: 1, seed, rng: seed,
    createdAt: Date.now(), updatedAt: Date.now(), lastSeenAt: Date.now(),
    simMinutes: START_MIN, outcome: null, outcomeScore: null,
    regions: structuredClone(REGIONS_SEED),
    fronts: { northmark: { kind: "Snow", intensity: 45 }, solmere: { kind: "Heat", intensity: 50 }, kestrel: { kind: "Fog", intensity: 55 }, highpass: { kind: "Wind", intensity: 40 } },
    player: {
      callsign: "Lantern-7", role: "transport", fatigue: 12,
      stats: { tasksCompleted: 0, deliveries: 0, repairs: 0, medicalAid: 0, recon: 0, relayWork: 0, civilianSupport: 0, routesSecured: 0, teamwork: 0, sessions: 1 },
      cosmetics: { insignia: "Lantern", paint: "Olive Drab", accent: "#d7a441" },
      lastRegionId: "vess",
    },
    squad: SQUAD.map((s, i) => ({ ...s, cohesion: 62 + i * 3, status: "Ready" })),
    assignments: [], chronicle: [], flags: {}, archive: [], tickCount: 0,
  };
  state.regions.forEach((r) => {
    const t = THEATERS[r.theater];
    r.temp = t.front === "snow" ? -6 : t.front === "rain" ? 21 : t.front === "fog" ? 14 : 9;
    r.weather = state.fronts[r.theater].kind;
    r.forecast = r.weather;
  });
  addEvent(state, "order", `${OP_NAME} begins. Hold the supply picture together for seven days — then help people rebuild.`, null, 96);
  addEvent(state, "order", "Chain of command: Col. Venn (operations) → squad leads → you. Orders are timestamped in the Chronicle.", null, 96);
  refreshAssignments(state, true);
  return state;
}

export function addEvent(state, kind, text, regionId = null, confidence = 88) {
  state.chronicle.unshift({ t: state.simMinutes, kind, text, regionId, confidence, id: `${state.simMinutes}-${state.chronicle.length}-${Math.floor(rand(state) * 1e6)}` });
  if (state.chronicle.length > 400) state.chronicle.length = 400;
}

function neighbours(state, id) {
  const out = new Set();
  for (const [a, b] of ROUTES) { if (a === id) out.add(b); if (b === id) out.add(a); }
  return [...out].map((n) => regionById(state, n)).filter(Boolean);
}

function weakest(obj) { return Object.entries(obj).sort((a, b) => a[1] - b[1])[0]; }

// ---- assignments ---------------------------------------------------------
export function refreshAssignments(state, force = false) {
  if (!force && state.assignments.length >= 6) return;
  const want = [];
  for (const r of state.regions) {
    const [supK, supV] = weakest(r.supplies);
    const [infK, infV] = weakest(r.infra);
    const cands = [];
    if (supK === "med" || r.supplies.med < 38) cands.push({ type: "medical", field: "medical", urgency: 100 - r.supplies.med });
    if (supK === "food") cands.push({ type: "delivery", field: "food", urgency: 100 - r.supplies.food });
    if (supK === "fuel" || supK === "parts") cands.push({ type: "delivery", field: supK, urgency: 92 - r.supplies[supK] });
    if (infK === "power" || infK === "water" || infK === "medical") cands.push({ type: "repair", field: infK, urgency: 95 - r.infra[infK] });
    if (infK === "roads") cands.push({ type: "repair", field: "roads", urgency: 90 - r.infra.roads });
    if (r.infra.comms < 42) cands.push({ type: "comms", field: "comms", urgency: 88 - r.infra.comms });
    if (r.control < 55) cands.push({ type: "secure", field: "control", urgency: 70 + (55 - r.control) });
    if (r.reportAgeH > 18 || r.forecastConfidence < 55) cands.push({ type: "recon", field: "comms", urgency: 60 + r.reportAgeH });
    if (r.morale < 52 && r.supplies.food >= 30) cands.push({ type: "civilian", field: "morale", urgency: 66 - r.morale + 20 });
    if (!cands.length) cands.push({ type: "delivery", field: "food", urgency: 40 });
    cands.sort((a, b) => b.urgency - a.urgency);
    const c = cands[0];
    const preferred = Object.entries(ROLES).filter(([, v]) => v.tasks.includes(c.type)).map(([k]) => k);
    want.push({
      id: `${r.id}-${c.type}-${state.tickCount}`, regionId: r.id, type: c.type, field: c.field,
      urgency: Math.round(c.urgency),
      title: `${TASK_TYPES[c.type].name} — ${r.name}`,
      desc: `${r.name}: ${c.field === "control" ? "control is contested" : c.field === "morale" ? "morale and stability are low — residents need visible support" : `${c.field} is the weakest link at ${Math.round(r.infra[c.field] ?? r.supplies[c.field] ?? 0)}/100`}. Work the local points, then the record updates everywhere.`,
      preferredRoles: preferred, points: 3,
    });
  }
  want.sort((a, b) => b.urgency - a.urgency);
  state.assignments = [...state.assignments.filter((a) => !want.some((w) => w.regionId === a.regionId && w.type === a.type)) , ...want].slice(0, 9);
  state.assignments.sort((a, b) => {
    const score = (x) => x.urgency + (x.preferredRoles.includes(state.player.role) ? 18 : 0);
    return score(b) - score(a);
  });
}

// ---- task resolution -----------------------------------------------------
export function applyTask(state, assignment, via = "tactical", partialPoints = 3) {
  const r = regionById(state, assignment.regionId);
  if (!r) return null;
  const roleMatch = ROLES[state.player.role]?.tasks.includes(assignment.type);
  const mult = (roleMatch ? 1.3 : 0.8) * (partialPoints / Math.max(1, assignment.points || 3));
  const eff = {};
  const bump = (obj, k, v) => { if (obj[k] !== undefined) { obj[k] = clamp(Math.round((obj[k] + v) * 10) / 10); eff[k] = Math.round(v); } };
  switch (assignment.type) {
    case "delivery": bump(r.supplies, "food", 16 * mult); bump(r.supplies, "med", 9 * mult); bump(r.supplies, "fuel", 6 * mult); r.stability = clamp(r.stability + 3 * mult); r.morale = clamp(r.morale + 3 * mult); if (assignment.field && r.supplies[assignment.field] !== undefined) bump(r.supplies, assignment.field, 10 * mult); break;
    case "repair": bump(r.infra, assignment.field === "control" ? "roads" : assignment.field, 20 * mult); bump(r.infra, "power", 4 * mult); r.stability = clamp(r.stability + 4 * mult); r.damage = clamp(r.damage - 9 * mult); break;
    case "medical": bump(r.supplies, "med", 14 * mult); bump(r.infra, "medical", 13 * mult); r.morale = clamp(r.morale + 5 * mult); state.player.fatigue = clamp(state.player.fatigue - 18 * mult); break;
    case "recon": r.reportAgeH = 0; r.forecastConfidence = clamp(92); r.forecast = r.weather; r.stability = clamp(r.stability + 1 * mult); r.control = clamp(r.control + 2 * mult); break;
    case "comms": bump(r.infra, "comms", 21 * mult); r.stability = clamp(r.stability + 3 * mult); break;
    case "civilian": r.stability = clamp(r.stability + 6 * mult); r.morale = clamp(r.morale + 6 * mult); r.displaced = clamp(r.displaced - 6 * mult); break;
    case "secure": r.control = clamp(r.control + 9 * mult); r.stability = clamp(r.stability + 3 * mult); r.morale = clamp(r.morale + 2 * mult); break;
  }
  r.boost = clamp(r.boost + 6 * mult);
  const stat = TASK_TYPES[assignment.type]?.stat;
  if (stat) state.player.stats[stat] = (state.player.stats[stat] || 0) + 1;
  state.player.stats.tasksCompleted += 1;
  state.player.stats.teamwork += 2;
  state.player.lastRegionId = r.id;
  const summary = `${state.player.callsign} completed “${assignment.title}” (${via}). ${r.name}: control ${Math.round(r.control)}, services ${Math.round(servicesAvg(r))}, stability ${Math.round(r.stability)}.`;
  addEvent(state, "task", summary, r.id, 97);
  state.assignments = state.assignments.filter((a) => a.id !== assignment.id);
  refreshAssignments(state, true);
  return { region: r, summary, eff, roleMatch };
}

// ---- simulation tick (1 sim-hour per step) -------------------------------
export function tickHour(state, quiet = false) {
  state.simMinutes += 60; state.tickCount += 1;
  const events = [];
  const ev = (kind, text, regionId = null, conf = 85) => { addEvent(state, kind, text, regionId, conf); events.push(text); };

  // Weather fronts drift coherently per theater.
  for (const [tid, f] of Object.entries(state.fronts)) {
    if (chance(state, 0.045)) {
      const kinds = { northmark: ["Snow", "Clear", "Wind", "Fog"], solmere: ["Heat", "Rain", "Clear", "Storm"], kestrel: ["Fog", "Rain", "Wind", "Clear"], highpass: ["Wind", "Clear", "Rain", "Fog"] }[tid];
      f.kind = pick(state, kinds); f.intensity = 25 + Math.floor(rand(state) * 65);
    } else {
      f.intensity = clamp(f.intensity + (rand(state) - 0.5) * 6, 5, 100);
    }
  }

  for (const r of state.regions) {
    const f = state.fronts[r.theater];
    r.weather = f.kind; r.wind = Math.round(f.intensity * (r.theater === "highpass" ? 1.2 : 0.8));
    const tempTarget = { Snow: -6, Clear: r.theater === "solmere" ? 27 : 14, Rain: 16, Fog: 10, Wind: 9, Heat: 34, Storm: 17 }[r.weather] ?? 12;
    r.temp = Math.round((r.temp + (tempTarget - r.temp) * 0.25) * 10) / 10;
    r.forecastConfidence = clamp(r.forecastConfidence + (rand(state) - 0.55) * 3, 30, 96);
    r.reportAgeH += 1;
    if (r.reportAgeH > 36) r.forecast = pick(state, ["Clear", "Rain", "Snow", "Fog", "Wind"]);

    // Consumption & production, pulled toward what infrastructure supports.
    r.supplies.food = clamp(r.supplies.food - 0.55 + r.infra.roads * 0.004 + rand(state) * 0.3);
    r.supplies.med = clamp(r.supplies.med - 0.35 + (r.infra.medical - 50) * 0.005);
    r.supplies.fuel = clamp(r.supplies.fuel - 0.4 + (r.type === "industrial" || r.type === "port" ? 0.35 : 0.05));
    r.supplies.parts = clamp(r.supplies.parts - 0.2 + (r.infra.power - 50) * 0.004);
    r.supplies.mater = clamp(r.supplies.mater - 0.2 + r.stability * 0.003);

    // Neighbours share along working routes (bounded, logged by exception).
    for (const n of neighbours(state, r.id)) {
      if (Math.abs(n.supplies.food - r.supplies.food) > 35 && r.infra.roads > 45 && n.infra.roads > 45) {
        const flow = Math.sign(n.supplies.food - r.supplies.food) * 0.25;
        r.supplies.food = clamp(r.supplies.food + flow); n.supplies.food = clamp(n.supplies.food - flow);
      }
    }

    // Slow self-repair needs parts + stability; damage events are rare and logged.
    if (r.supplies.parts > 30 && servicesAvg(r) < 78) {
      const k = weakest(r.infra)[0];
      r.infra[k] = clamp(r.infra[k] + 0.06); r.damage = clamp(r.damage - 0.05);
    }
    if (chance(state, 0.006)) {
      const k = pick(state, Object.keys(r.infra));
      r.infra[k] = clamp(r.infra[k] - 14);
      ev("world", `${r.name}: ${k} was damaged. Repairs are queued — route checks will be slower until it is fixed.`, r.id, 82);
    }

    // Control drifts gradually (never flips instantly): services, supplies,
    // morale and player boosts pull one way; opposition the other.
    const pull = (servicesAvg(r) - 50) * 0.02 + (suppliesAvg(r) - 50) * 0.016 + (r.morale - 50) * 0.012 + r.boost * 0.06 - (r.opposition - 30) * 0.02;
    r.control = clamp(r.control + clamp(pull, -0.55, 0.55));
    r.boost *= 0.985;
    r.stability = clamp(r.stability + ((servicesAvg(r) + suppliesAvg(r)) / 2 - 52) * 0.015 + (r.morale - 50) * 0.006);
    r.morale = clamp(r.morale + (r.stability - 55) * 0.008 + (servicesAvg(r) - 52) * 0.006);
    if (r.stability > 62) r.displaced = clamp(r.displaced - 0.08);
    if (r.stability < 38) r.displaced = clamp(r.displaced + 0.06);

    // AI formations: small, bounded, explained contributions.
    if (chance(state, 0.03)) {
      const dir = suppliesAvg(r) > servicesAvg(r) ? 1 : -1;
      r.control = clamp(r.control + dir * 0.3);
      if (!quiet && chance(state, 0.4)) ev("formation", `Support formation activity near ${r.name} eased pressure on the line (control ${Math.round(r.control)}).`, r.id, 74);
    }

    // Threshold news, flagged so it does not spam.
    const flag = (k) => `${r.id}:${k}`;
    if (r.supplies.food < 25 && !state.flags[flag("food")]) { state.flags[flag("food")] = 1; ev("news", `${r.name} reports food stocks critically low. Deliveries are the fastest help.`, r.id, 79); }
    if (r.supplies.food > 45) state.flags[flag("food")] = 0;
    if (r.supplies.med < 22 && !state.flags[flag("med")]) { state.flags[flag("med")] = 1; ev("news", `${r.name} clinic is rationing medical supplies. A medical aid point would matter today.`, r.id, 81); }
    if (r.supplies.med > 42) state.flags[flag("med")] = 0;
    if (r.control > 68 && !state.flags[flag("held")]) { state.flags[flag("held")] = 1; ev("news", `${r.name} is firmly held and services are stabilising.`, r.id, 90); }
    if (r.control < 55) state.flags[flag("held")] = 0;
    if (r.control < 30 && !state.flags[flag("lost")]) { state.flags[flag("lost")] = 1; ev("world", `${r.name} has slipped beyond reliable friendly control. It can still be re-secured — control changes gradually, in both directions.`, r.id, 76); }
    if (r.control > 45) state.flags[flag("lost")] = 0;
  }

  // Fatigue recovers slowly with rest and good supply.
  state.player.fatigue = clamp(state.player.fatigue - 0.25);
  for (const s of state.squad) s.cohesion = clamp(s.cohesion + (avg(state.regions.map((r) => r.morale)) - 50) * 0.01);

  if (state.tickCount % 6 === 0) refreshAssignments(state);
  if (!state.outcome && state.simMinutes >= OP_END_MIN) finishOperation(state, events);
  state.updatedAt = Date.now();
  return events;
}

export function tickHours(state, hours, quiet = false) {
  const all = [];
  for (let i = 0; i < hours; i++) all.push(...tickHour(state, quiet));
  return all;
}

export function globalObjectives(state) {
  const rs = state.regions;
  const count = (fn) => rs.filter(fn).length;
  return [
    { id: "services", title: "Restore essential services", desc: "Regions with average services ≥ 60", current: count((r) => servicesAvg(r) >= 60), target: 8 },
    { id: "supply", title: "Keep regions supplied", desc: "Regions with average supplies ≥ 50", current: count((r) => suppliesAvg(r) >= 50), target: 8 },
    { id: "stable", title: "Stabilise communities", desc: "Regions with stability ≥ 60", current: count((r) => r.stability >= 60), target: 7 },
    { id: "held", title: "Hold contested ground", desc: "Regions at friendly control ≥ 60", current: count((r) => r.control >= 60), target: 8 },
  ];
}

export function computeOutcome(state) {
  const rs = state.regions;
  const score = Math.round(avg(rs.map(servicesAvg)) * 0.35 + avg(rs.map((r) => r.stability)) * 0.3 + avg(rs.map((r) => r.control)) * 0.2 + avg(rs.map(suppliesAvg)) * 0.15);
  if (score >= 62) return { score, name: "A hopeful settlement", text: "Trust, reconstruction and diplomacy held well enough to build on. Unresolved problems remain — they always do — but communities are choosing to stay and rebuild." };
  if (score >= 45) return { score, name: "A fragile settlement", text: "The immediate crisis has eased, but several regions remain fragile. The next phase is recovery, and it will be uneven because the choices that led here were uneven." };
  return { score, name: "A prolonged crisis", text: "Cooperation broke down in too many places. This is not an ending and nothing achieved is erased: the chronicle preserves it, and the recovery phase starts from the world as it actually is." };
}

export function finishOperation(state, events = []) {
  const out = computeOutcome(state);
  state.outcome = out.name; state.outcomeScore = out.score;
  const text = `${OP_NAME} concludes: ${out.name} (world condition ${out.score}/100). ${out.text}`;
  addEvent(state, "operation", text, null, 99);
  events.push(text);
  return out;
}

// Archive the finished operation and start a fresh seven-day one on the same
// persistent world (used by the "Begin next operation" recovery action).
export function beginNextOperation(state) {
  state.archive.unshift({
    name: OP_NAME, endedAt: Date.now(), outcome: state.outcome, score: state.outcomeScore,
    tasks: state.player.stats.tasksCompleted,
    regionsHeld: state.regions.filter((r) => r.control >= 60).length,
  });
  const keepArch = state.archive.slice(0, 5);
  const fresh = createCampaign();
  fresh.archive = keepArch;
  fresh.player = state.player;
  fresh.squad = state.squad;
  fresh.chronicle = state.chronicle.slice(0, 60);
  addEvent(fresh, "operation", `Previous operation archived: ${state.outcome ?? "—"} (${state.outcomeScore ?? "—"}/100). A new seven-day operation begins on the same map.`, null, 99);
  return fresh;
}

export const RANK_LADDER = [
  [0, "Junior Participant"], [3, "Reliable Contributor"], [8, "Section Member"],
  [16, "Trusted Specialist"], [28, "Unit Coordinator"], [45, "Operations Lead"],
];
export function rankFor(tasks) { let r = RANK_LADDER[0][1]; for (const [n, t] of RANK_LADDER) if (tasks >= n) r = t; return r; }
export const COSMETICS = {
  insignia: ["Lantern", "Bridge", "Harbour", "Summit", "Fieldpost"],
  paint: ["Olive Drab", "Harbour Grey", "Snowline White", "Solmere Tan", "Night Slate"],
  accent: ["#d7a441", "#7fb069", "#5bc0de", "#e07a5f", "#b8a9e8"],
};
export function unlockedCosmetics(state) {
  const t = state.player.stats.tasksCompleted;
  return {
    insignia: COSMETICS.insignia.filter((_, i) => t >= i * 4),
    paint: COSMETICS.paint.filter((_, i) => t >= i * 6),
    accent: COSMETICS.accent.filter((_, i) => t >= i * 8),
  };
}
