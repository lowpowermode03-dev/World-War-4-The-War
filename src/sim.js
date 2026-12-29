// WORLD WAR 4: THE WAR — persistent campaign simulation core.
// Pure logic, no DOM. Usable in the browser (ES module) and in Node tests.
// All factions, places, units and equipment here are fictional.

import { COUNTRIES_SEED } from "./countries.js";
import { equipmentProfileFor } from "./equipment.js";
import { ensureFieldNetwork, stepSupplyNetwork, stepFieldOperations } from "./field-network.js";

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

// Fictional sector names are local campaign map labels for these country contexts.
export const SECTOR_COUNTRIES = Object.freeze({
  vess: "bangladesh", corin: "india", aldermere: "bangladesh", calder: "china",
  ironford: "china", snowline: "china", sella: "israel", tern: "israel",
  highpass: "iran", brine: "iran", ostfeld: "india", mirewood: "iran",
});
export const openingAssignment = () => ({
  id: "opening-relief", regionId: "vess", type: "medical", field: "medical", urgency: 100,
  title: "Emergency aid — Bangladesh relief sector", points: 3, preferredRoles: ["medical"],
  desc: "India's fictional invasion has displaced families. Your squad is supporting emergency aid in the Vess sector.",
});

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
  const d = Math.floor((state.simMinutes - (state.operationStartMin ?? START_MIN)) / 1440) + 1;
  if (d <= 1) return "Phase 1 — Establish the situation";
  if (d <= 3) return "Phase 2 — Contested routes";
  if (d <= 5) return "Phase 3 — Logistical pressure";
  if (d <= 6) return "Phase 4 — Cumulative decisions";
  return "Phase 5 — Resolution";
}
export const regionById = (state, id) => state.regions.find((r) => r.id === id);
export const servicesAvg = (r) => avg(Object.values(r.infra));
export const suppliesAvg = (r) => avg(Object.values(r.supplies));


// ---- Global crisis layer: every country, diplomacy, nuclear deterrence ---
// Strategic-level simulation only. Arsenals are abstract deterrent indices;
// there is no technical weapons information anywhere in this layer, and the
// systems are designed so restraint and diplomacy are the winning moves.

export const MAJORS = [
  { id: "india", name: "India", leader: "Prime Minister Asha Menon (fictional stand-in)", trait: "Security-focused",
    objective: "Achieve its stated aims in Bangladesh while preventing a wider crisis; deepen the Israel partnership." },
  { id: "bangladesh", name: "Bangladesh", leader: "Prime Minister Farhana Rahman (fictional stand-in)", trait: "Determined, civilian-first",
    objective: "Defend sovereignty, protect civilians, and sustain international military, economic and diplomatic support." },
  { id: "china", name: "China", leader: "Premier Chen Wei (fictional stand-in)", trait: "Deliberate, deterrence-minded",
    objective: "Support Bangladesh, deter escalation on its periphery, and shape a stable regional order." },
  { id: "israel", name: "Israel", leader: "Prime Minister Noa Bar-On (fictional stand-in)", trait: "Partnership-driven",
    objective: "Provide intelligence, technology and diplomatic support to India while guarding its own security priorities." },
  { id: "iran", name: "Iran", leader: "President Reza Karimi (fictional stand-in)", trait: "Strategic opportunist",
    objective: "Expand strategic partnerships, counter rival blocs, and avoid a direct clash with the great powers." },
];

export const STANCES = {
  india: { label: "India-aligned bloc", glyph: "▲", color: "#5bc0de" },
  bangladesh: { label: "Bangladesh–China support bloc", glyph: "●", color: "#7fb069" },
  iran: { label: "Iran-aligned", glyph: "◆", color: "#b8a9e8" },
  mediator: { label: "Mediator", glyph: "✚", color: "#d7a441" },
  neutral: { label: "Neutral / nonaligned", glyph: "○", color: "#9aa7ba" },
};

export const POSTURES = { 5: "Routine", 4: "Elevated readiness", 3: "Heightened alert", 2: "Severe crisis posture", 1: "Maximum alert" };
export const postureName = (l) => POSTURES[l] || "Routine";

export const SCENARIO_BEATS = [
  { h: 2, conf: 84, text: "FICTIONAL OPENING: a large-scale Indian invasion of Bangladesh is confirmed. Dhaka declares a national emergency and border communities begin evacuating." },
  { h: 6, conf: 90, text: "Bangladesh's government formally requests urgent military, economic and diplomatic support from China. Beijing says it is 'gravely concerned' and reviewing its response." },
  { h: 12, conf: 86, text: "China announces a support package for Bangladesh (logistics, medical and economic assistance in this simulation). New Delhi protests, calling it interference." },
  { h: 18, conf: 88, text: "India and Israel announce an expanded partnership covering intelligence sharing, technology and diplomatic backing. Tehran calls it a destabilising alignment." },
  { h: 26, conf: 85, text: "Iran enters the crisis: it announces strategic partnerships and a support track of its own, warning against 'unilateral border changes' and widening the crisis beyond South Asia." },
  { h: 38, conf: 92, text: "The UN Security Council holds an emergency session. Aid corridors into Bangladesh are demanded; dozens of governments declare positions within hours." },
  { h: 54, conf: 89, text: "Sanctions and export-control warnings spread. Energy and grain markets whipsaw as governments link trade to the crisis." },
  { h: 78, conf: 80, text: "A backchannel mediation track opens. Several governments quietly offer to host talks; public positions remain hard." },
  { h: 120, conf: 82, text: "Crisis diplomats push for a monitored ceasefire framework as humanitarian corridors expand — the war's future now turns on choices, not momentum." },
];

const INCIDENT_TYPES = [
  "A warning-system false alarm in the crisis zone is misread for several minutes as a possible incoming strike. (Simulated near-launch incident — channels are checking.)",
  "A border air-defence alert is briefly mistaken for a wider escalation by the other side.",
  "A naval exercise crosses an agreed notification line during a night of heightened alerts.",
  "An intrusion into a warning network is detected and contained; attribution is unclear and tempers are short.",
];
const LEADER_FIRST = ["Amara","Lukas","Priya","Mateo","Elin","Yusuf","Ingrid","Carlos","Mei","Tomasz","Aisha","Bjorn","Sofia","Omar","Nadia","Henrik","Lucia","Emeka","Anke","Rodrigo"];
const LEADER_LAST = ["Silva","Haddad","Novak","Mensah","Kowalski","Rahman","Bergstrom","Okafor","Tanaka","Nowak","Ferrara","Azizi","Lindqvist","Moreau","Petrov","Hassan","Varga","Elmi","Santos","Kaur"];
const GOVTS = ["Parliamentary republic","Presidential republic","Constitutional monarchy","Federal republic","Parliamentary monarchy","Unitary republic","Multi-party democracy","Coalition government"];
const TRAITS = ["Cautious","Pragmatic","Reformist","Security-focused","Economic-first","Humanitarian-minded","Non-interventionist","Mediation-minded"];
const DECISIONS = {
  india: ["Coordinating support for the India-aligned track","Debating further measures","Seeking international backing for its position"],
  bangladesh: ["Sending assistance to Bangladesh and hosting refugees","Pressing for a monitored ceasefire","Supplying the relief corridor effort"],
  iran: ["Building its own partnership track","Mediating where it helps its position","Warning rivals against escalation"],
  mediator: ["Hosting quiet talks","Drafting a de-escalation framework","Coordinating humanitarian pledges"],
  neutral: ["Staying neutral in public, trading carefully with all sides","Watching borders and markets","Debating sanctions vs. engagement"],
};
const MAJOR_REL = {
  india:      { india: 100, bangladesh: -55, china: -30, israel: 55, iran: -25 },
  bangladesh: { india: -55, bangladesh: 100, china: 45, israel: -20, iran: 10 },
  china:      { india: -30, bangladesh: 45, china: 100, israel: -5, iran: 30 },
  israel:     { india: 55, bangladesh: -20, china: -5, israel: 100, iran: -60 },
  iran:       { india: -25, bangladesh: 10, china: 30, israel: -60, iran: 100 },
};
export function bumpMajorRel(state, a, b, d) {
  const w = state.world; if (!w) return;
  w.majorRelations[a][b] = clamp(w.majorRelations[a][b] + d, -100, 100);
  w.majorRelations[b][a] = clamp(w.majorRelations[b][a] + d, -100, 100);
}
export const countryById = (state, id) => state.world?.countries.find((c) => c.id === id);
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); }

const INITIAL_STANCE = {
  india: ["india", 98], bangladesh: ["bangladesh", 96], china: ["bangladesh", 74],
  israel: ["india", 66], iran: ["iran", 62], pakistan: ["bangladesh", 38],
  "united-states": ["mediator", 44], "united-kingdom": ["mediator", 36], france: ["mediator", 34],
  russia: ["neutral", 40], "north-korea": ["neutral", 30], japan: ["neutral", 32],
  singapore: ["mediator", 36], qatar: ["mediator", 44], turkey: ["mediator", 38],
  "saudi-arabia": ["mediator", 36], maldives: ["bangladesh", 34], nepal: ["neutral", 28],
  "sri-lanka": ["neutral", 24], australia: ["neutral", 30], germany: ["neutral", 28],
};
const MAJOR_LEADERS = Object.fromEntries(MAJORS.map((m) => [m.id, m.leader]));

export function initWorld(state) {
  if (state.world) return state.world;
  const countries = COUNTRIES_SEED.map((c) => {
    const h = hashStr(c.id);
    const [stance, inv] = INITIAL_STANCE[c.id] || ["neutral",
      Math.round((c.continent === "Asia" ? 12 : c.continent === "Europe" ? 7 : c.continent === "Africa" ? 5 : 6) + (h % 13))];
    const rel = { india: (h % 61) - 25, bangladesh: ((h >>> 3) % 61) - 25, china: ((h >>> 5) % 61) - 25, israel: ((h >>> 7) % 61) - 25, iran: ((h >>> 9) % 61) - 25 };
    if (stance === "india") { rel.india += 35; rel.israel += 25; rel.china -= 15; rel.bangladesh -= 20; }
    if (stance === "bangladesh") { rel.bangladesh += 35; rel.china += 25; rel.india -= 15; }
    if (stance === "iran") { rel.iran += 40; rel.china += 10; }
    if (stance === "mediator") { for (const k of Object.keys(rel)) rel[k] += 8; }
    const mil = c.nuclear ? 72 + (h % 24) : clamp(Math.round(Math.log10(c.pop * 1000 + 10) * 12 + (h % 18)), 4, 78);
    return {
      ...c, stance, involvement: inv,
      government: GOVTS[h % GOVTS.length],
      leader: MAJOR_LEADERS[c.id] || `${LEADER_FIRST[h % LEADER_FIRST.length]} ${LEADER_LAST[(h >>> 4) % LEADER_LAST.length]}`,
      trait: TRAITS[(h >>> 6) % TRAITS.length],
      economy: 48 + (h % 42), stability: 42 + ((h >>> 2) % 48), military: mil,
      relations: rel, equipment: equipmentProfileFor(c),
      nuclear: c.nuclear ? { deterrent: 52 + (h % 45), posture: (c.id === "india" || c.id === "china") ? 3 : 4,
        doctrine: "Strategic deterrence (abstract simulation)", authority: "National command authority — fictional chain" } : null,
      lastActionSim: -(10 ** 9),
      decision: DECISIONS[stance][h % DECISIONS[stance].length],
    };
  });
  state.world = {
    countries, crisis: 38, marketPanic: 18, economyShock: 8, humanitarian: 22,
    extremeHours: 0, usedNuclear: false, pendingIncident: null, incidentSeq: 0, summits: 0,
    majorRelations: structuredClone(MAJOR_REL),
  };
  addEvent(state, "world", `Global crisis world initialised: ${countries.length} countries represented, each with its own government, leadership, economy, stance and decision-making. Deterrence postures are being watched.`, null, 90);
  return state.world;
}

export function globalPosture(state) {
  if (!state.world) return 5;
  const posts = state.world.countries.filter((c) => c.nuclear).map((c) => c.nuclear.posture);
  return posts.length ? Math.min(...posts) : 5;
}
export function involvedCount(state) {
  return state.world ? state.world.countries.filter((c) => c.involvement >= 55).length : 0;
}

export function applyDiplomacyAction(state, countryId, action) {
  const w = state.world; if (!w) return { ok: false, error: "World layer not initialised." };
  const c = countryById(state, countryId);
  if (!c) return { ok: false, error: "Unknown country." };
  if (state.simMinutes - c.lastActionSim < 12 * 60) return { ok: false, error: `${c.name}'s cabinet needs time before another initiative (about ${(12 * 60 - (state.simMinutes - c.lastActionSim)) / 60} sim-hours).` };
  const bonus = (state.player.role === "command" || state.player.role === "comms") ? 1.3 : 1;
  let summary = "";
  if (action === "mediate") {
    w.crisis = clamp(w.crisis - 2 * bonus); c.stance = "mediator";
    c.involvement = Math.max(10, c.involvement - 8 * bonus);
    for (const m of ["india", "bangladesh", "china", "israel", "iran"]) c.relations[m] = clamp(c.relations[m] + 3);
    w.summits += 1;
    summary = `${state.player.callsign} backed a mediation track with ${c.name}. Talks channels opened; crisis pressure eased.`;
  } else if (action === "aid") {
    c.economy = clamp(c.economy + 6 * bonus); c.stability = clamp(c.stability + 5 * bonus);
    w.humanitarian = clamp(w.humanitarian - 2 * bonus); w.crisis = clamp(w.crisis - 0.8 * bonus);
    if (c.stance === "neutral" && c.involvement < 40) c.stance = "mediator";
    summary = `${state.player.callsign} coordinated a humanitarian support package for ${c.name} — food, medical and shelter aid in simulation terms.`;
  } else if (action === "statement") {
    c.involvement = Math.max(5, c.involvement - 10 * bonus); w.crisis = clamp(w.crisis - 1 * bonus);
    c.stability = clamp(c.stability + 2);
    summary = `${c.name} issued a public de-escalation statement after your liaison work. Its direct involvement cools.`;
  } else return { ok: false, error: "Unknown diplomatic action." };
  c.lastActionSim = state.simMinutes;
  c.decision = DECISIONS[c.stance][state.tickCount % DECISIONS[c.stance].length];
  ensureCareer(state).leadership += 1; grantMedals(state);
  state.player.stats.diplomacy = (state.player.stats.diplomacy || 0) + 1;
  state.player.stats.teamwork += 2;
  addEvent(state, "diplomacy", summary, null, 88);
  return { ok: true, summary, country: c };
}

export function resolveIncident(state, choice) {
  const w = state.world; if (!w || !w.pendingIncident) return null;
  const inc = w.pendingIncident; w.pendingIncident = null;
  let summary = "";
  if (choice === "standdown") {
    w.crisis = clamp(w.crisis - 8); bumpMajorRel(state, "india", "china", 6); 
    bumpMajorRel(state, "china", "iran", 2);
    summary = "Stand-down backchannel used: both capitals confirmed 'no launch, no first move in this incident'. The false alarm is stood down and the crisis level falls.";
  } else if (choice === "statement") {
    w.crisis = clamp(w.crisis - 4); w.marketPanic = clamp(w.marketPanic - 10); w.economyShock = clamp(w.economyShock - 4);
    bumpMajorRel(state, "india", "china", 3); bumpMajorRel(state, "bangladesh", "india", 2);
    for (const c of w.countries) if (c.involvement > 60 && c.stance !== "neutral" && rand(state) < 0.12) c.stance = "mediator";
    summary = "A joint de-escalation statement landed. Several governments shifted toward mediation and markets steadied a little.";
  } else if (choice === "hotline") {
    w.crisis = clamp(w.crisis - 2); w.marketPanic = clamp(w.marketPanic + 4);
    for (const c of w.countries) if (c.nuclear && (c.id === "india" || c.id === "china" || c.id === "pakistan" || c.id === "united-states" || c.id === "russia")) c.nuclear.posture = clamp(c.nuclear.posture + 1, 1, 5);
    summary = "Readiness was raised privately while a crisis hotline was opened and tested. The alert itself is clarified — postures ease one step, though markets dislike the optics.";
  } else if (choice === "mediate") {
    const ok = rand(state) < 0.68;
    w.crisis = clamp(w.crisis - (ok ? 8 : 3)); w.summits += 1;
    bumpMajorRel(state, "india", "china", ok ? 5 : 1); bumpMajorRel(state, "india", "bangladesh", ok ? 3 : 1);
    summary = ok ? "Emergency mediation convened within hours. Envoys agreed to stand down the incident and reconvene — the most dangerous moment passes."
      : "Emergency mediation was attempted but parties arrived guarded. The incident is contained, with less trust to show for it.";
  } else return null;
  state.player.stats.diplomacy = (state.player.stats.diplomacy || 0) + 1;
  state.player.stats.teamwork += 2;
  addEvent(state, "nuclear", `Near-launch incident resolved — ${summary}`, null, 93);
  return { summary, incident: inc };
}

function triggerNuclearUse(state, ev) {
  const w = state.world;
  w.usedNuclear = true; w.crisis = 100; w.humanitarian = 100; w.marketPanic = 100; w.economyShock = 100;
  const target = [...state.regions].sort((a, b) => a.control - b.control)[0];
  target.fallout = true; target.damage = 100; target.displaced = 92; target.control = 35; target.stability = 4; target.morale = 5;
  for (const k of Object.keys(target.infra)) target.infra[k] = clamp(target.infra[k] * 0.15, 2, 20);
  for (const k of Object.keys(target.supplies)) target.supplies[k] = clamp(target.supplies[k] * 0.2, 0, 20);
  for (const c of w.countries) { c.economy = clamp(c.economy - 14); c.stability = clamp(c.stability - 9); if (["india","china","bangladesh","israel","iran"].includes(c.id)) c.involvement = 100; }
  state.outcome = "Global catastrophe — imposed ceasefire";
  state.outcomeScore = 0;
  ev("nuclear", `CATASTROPHE (simulated): deterrence failed and a fictional strategic strike devastated the area around ${target.name}. Fallout, mass displacement and a worldwide humanitarian emergency follow. A ceasefire is imposed by horrified governments. The chronicle records this failure so the next world does better.`, target.id, 99);
}

function tickWorld(state, events, quiet) {
  const w = state.world;
  const ev = (kind, text, regionId = null, conf = 85) => { addEvent(state, kind, text, regionId, conf); events.push(text); };
  const C = (id) => countryById(state, id);

  // Scripted opening beats (the invasion and the first diplomatic shockwave).
  for (const beat of SCENARIO_BEATS) {
    const key = `beat:${beat.h}`;
    if (state.tickCount < beat.h || state.flags[key]) continue;
    state.flags[key] = 1;
    if (beat.h === 2) { w.crisis = clamp(w.crisis + 8); w.humanitarian = clamp(w.humanitarian + 6); if (C("bangladesh")) C("bangladesh").involvement = 97; }
    if (beat.h === 6) { w.crisis = clamp(w.crisis + 4); if (C("china")) { C("china").involvement = 74; C("china").stance = "bangladesh"; } bumpMajorRel(state, "bangladesh", "china", 8); }
    if (beat.h === 12) { w.crisis = clamp(w.crisis + 3); bumpMajorRel(state, "india", "china", -6); }
    if (beat.h === 18) { w.crisis = clamp(w.crisis + 4); if (C("israel")) { C("israel").involvement = 68; C("israel").stance = "india"; } bumpMajorRel(state, "india", "israel", 8); bumpMajorRel(state, "israel", "iran", -6); }
    if (beat.h === 26) { w.crisis = clamp(w.crisis + 5); if (C("iran")) { C("iran").involvement = 64; C("iran").stance = "iran"; } bumpMajorRel(state, "china", "iran", 5); }
    if (beat.h === 38) { w.crisis = clamp(w.crisis + 2); for (const c of w.countries) { if (c.continent === "Asia") c.involvement = clamp(c.involvement + 10); else if (c.continent === "Europe" || c.continent === "Africa") c.involvement = clamp(c.involvement + 4); } }
    if (beat.h === 54) { w.economyShock = clamp(w.economyShock + 12); w.marketPanic = clamp(w.marketPanic + 12); for (const c of w.countries) if (chance(state, 0.3)) c.economy = clamp(c.economy - 5); }
    if (beat.h === 78) { w.crisis = clamp(w.crisis - 3); w.summits += 1; bumpMajorRel(state, "india", "china", 3); }
    if (beat.h === 120) { w.crisis = clamp(w.crisis - 2); }
    ev("world", beat.text, null, beat.conf);
  }

  // Crisis level drifts toward a target set by major-power involvement and
  // contested regions; summits and player crisis work pull it back down.
  const majorInv = ["india", "bangladesh", "china", "israel", "iran"].reduce((a, id) => a + (C(id)?.involvement || 0), 0) / 5;
  const contested = state.regions.filter((r) => r.control < 60).length;
  const crisisTarget = clamp(26 + majorInv * 0.42 + contested * 1.4 - (w.summits > 0 ? 3 : 0), 5, 96);
  w.crisis = clamp(w.crisis + clamp((crisisTarget - w.crisis) * 0.02, -0.3, 0.3));
  w.economyShock = clamp(w.economyShock + (w.crisis * 0.22 - w.economyShock) * 0.01);
  const marketTarget = clamp(w.economyShock * 0.55 + w.crisis * 0.3 + majorInv * 0.12, 0, 100);
  w.marketPanic = clamp(w.marketPanic + (marketTarget - w.marketPanic) * 0.03);
  const humTarget = clamp(avg(state.regions.map((r) => r.displaced)) * 0.65 + (C("bangladesh")?.involvement || 0) * 0.22, 0, 100);
  w.humanitarian = clamp(w.humanitarian + (humTarget - w.humanitarian) * 0.02);
  if (chance(state, w.crisis > 50 ? 0.03 : 0.008)) {
    w.crisis = clamp(w.crisis - 4); w.summits += 1;
    bumpMajorRel(state, "india", "china", 2); bumpMajorRel(state, "india", "bangladesh", 2);
    ev("diplomacy", "A crisis summit concludes with an agreement to keep talking and protect aid corridors. Not peace — but not drift, either.", null, 80);
  }

  // Every country decides, every hour — slowly, and reversibly.
  const baseByContinent = { Asia: 30, Europe: 20, Africa: 13, "North America": 18, "South America": 11, Oceania: 16 };
  for (const c of w.countries) {
    const isMajor = ["india", "bangladesh", "china", "israel", "iran"].includes(c.id);
    let target = (baseByContinent[c.continent] ?? 15) + w.crisis * 0.3 + (c.stance === "mediator" ? 8 : 0) + (c.stance === "neutral" ? -4 : 6);
    if (isMajor) target = c.id === "bangladesh" || c.id === "india" ? 97 : c.id === "china" ? 78 : 68;
    c.involvement = clamp(c.involvement + clamp((target - c.involvement) * 0.03, -0.18, 0.22));
    const econTarget = 72 - c.involvement * 0.22 - w.economyShock * 0.22;
    c.economy = clamp(c.economy + (econTarget - c.economy) * 0.012);
    c.stability = clamp(c.stability + (c.economy - 55) * 0.008 + (rand(state) - 0.5) * 0.04, 5, 96);
    if (!isMajor) {
      if (c.involvement > 58 && (c.stance === "neutral" || c.stance === "mediator") && chance(state, 0.02)) {
        const top = Object.entries(c.relations).sort((x, y) => y[1] - x[1])[0][0];
        c.stance = top === "india" || top === "israel" ? "india" : top === "iran" ? "iran" : "bangladesh";
        c.decision = DECISIONS[c.stance][state.tickCount % DECISIONS[c.stance].length];
      } else if (c.involvement < 30 && c.stance !== "mediator" && chance(state, 0.012)) {
        c.stance = chance(state, 0.5) ? "mediator" : "neutral";
        c.decision = DECISIONS[c.stance][state.tickCount % DECISIONS[c.stance].length];
      }
    }
    if (state.tickCount % 24 === hashStr(c.id) % 24) c.decision = DECISIONS[c.stance][state.tickCount % DECISIONS[c.stance].length];
    if (c.nuclear) {
      const ct = w.crisis < 40 ? 5 : w.crisis < 55 ? 4 : w.crisis < 70 ? 3 : w.crisis < 85 ? 2 : 1;
      const rate = ["india", "china", "pakistan"].includes(c.id) ? 0.12 : 0.07;
      if (chance(state, rate) && c.nuclear.posture !== ct) c.nuclear.posture += Math.sign(ct - c.nuclear.posture);
    }
  }

  // Alignment waves: clusters of states publicly enter the crisis together.
  if (state.tickCount % 36 === 0 && w.crisis > 45) {
    const conts = ["Asia", "Asia", "Europe", "Africa", "North America", "Oceania", "South America"];
    const cont = pick(state, conts);
    const pool = w.countries.filter((c) => c.continent === cont && !["india", "bangladesh", "china", "israel", "iran"].includes(c.id));
    const moved = [];
    for (let i = 0; i < Math.min(6, pool.length); i++) {
      const c = pick(state, pool);
      c.involvement = clamp(c.involvement + 9);
      if (c.involvement > 48 && c.stance !== "mediator") {
        const top = Object.entries(c.relations).sort((x, y) => y[1] - x[1])[0][0];
        c.stance = top === "india" || top === "israel" ? "india" : top === "iran" ? "iran" : "bangladesh";
        c.decision = DECISIONS[c.stance][state.tickCount % DECISIONS[c.stance].length];
      }
      if (!moved.includes(c.name)) moved.push(c.name);
    }
    if (moved.length) ev("diplomacy", `Alignment wave in ${cont}: ${moved.slice(0, 4).join(", ")}${moved.length > 4 ? " and others" : ""} move into the crisis publicly.`, null, 76);
  }

  // Near-launch incidents: deterrence under stress, resolved by choices.
  if (w.pendingIncident) {
    if (state.simMinutes >= w.pendingIncident.expiresSim) {
      const inc = w.pendingIncident; w.pendingIncident = null;
      w.crisis = clamp(w.crisis + 4); bumpMajorRel(state, "india", "china", -4);
      ev("nuclear", `The incident window closed unresolved: “${inc.type}” — alerts were stood down late and trust is thinner. Crisis level rises.`, null, 88);
    }
  } else if (w.crisis >= 66 && state.tickCount > 30 && chance(state, 0.02)) {
    w.incidentSeq += 1;
    w.pendingIncident = { id: w.incidentSeq, type: pick(state, INCIDENT_TYPES), startedSim: state.simMinutes, expiresSim: state.simMinutes + 10 * 60 };
    ev("nuclear", `NEAR-LAUNCH INCIDENT (simulated): ${w.pendingIncident.type} Leaders have hours, not days, to choose a stand-down path. Open the Global Crisis view.`, null, 95);
  }

  // The unthinkable is only reachable through sustained maximum alert plus
  // repeated failure to use diplomacy — and it ends the operation at once.
  if (!w.usedNuclear) {
    const hot = ["india", "china", "pakistan"].filter((id) => C(id)?.nuclear?.posture === 1).length;
    if (w.crisis >= 90 && hot >= 2) w.extremeHours += 1; else w.extremeHours = Math.max(0, w.extremeHours - 0.5);
    if (w.extremeHours >= 8) triggerNuclearUse(state, ev);
  }
}


// ---- Soldier career: ranks, promotions, qualifications, medals, wounds ---
// You are one soldier. Rank comes from service, missions, teamwork,
// reliability, leadership, difficult conditions and board approval against
// available positions — never from elimination counts (there are none here).

export const RANKS = ["Recruit","Private","Private First Class","Corporal","Sergeant","Staff Sergeant","First Sergeant","Sergeant Major","Second Lieutenant","First Lieutenant","Captain","Major","Lieutenant Colonel","Colonel","Brigadier General","Major General","Lieutenant General","General"];
const SCORE_REQ = [0,5,15,30,50,80,110,150,190,240,300,370,460,570,700,860,1050,1300];
const MISSION_REQ = [0,1,3,6,10,15,22,30,38,48,60,75,90,110,135,165,200,240];
const SLOT_REQ = { 4:3, 5:2, 6:2, 7:1, 8:2, 9:2, 10:1, 11:1, 12:1, 13:1, 14:1, 15:1, 16:1, 17:1 };

export const SPECIALIZATIONS = [
  { id: "infantry", name: "Infantry", desc: "Ground combat soldier: rifles, machine guns, shotguns, close quarters in the fiction.", unlocks: "Scatter gun, suppressive gun", requires: { stat: "tasksCompleted", min: 1, label: "1 completed assignment" } },
  { id: "recon", name: "Reconnaissance", desc: "Eyes of the unit: survey, drone control, night vision and thermal sights.", unlocks: "Marksman rifle, drone, night vision, thermal", requires: { stat: "recon", min: 2, label: "2 recon surveys" } },
  { id: "armor", name: "Armoured Warfare", desc: "Tank and APC crew: drive, maintain and fight from armoured vehicles.", unlocks: "APC & tank operation, anti-armour launcher", requires: { stat: "routesSecured", min: 2, label: "2 routes secured" } },
  { id: "aviation", name: "Aviation", desc: "Pilots: helicopters and liaison aircraft, air support and medevac.", unlocks: "Helicopter pilot seat", requires: { stat: "recon", min: 2, label: "2 recon surveys" } },
  { id: "naval", name: "Naval Operations", desc: "Ship and submarine crews; coastal supply and maritime liaison.", unlocks: "Naval support requests, coastal logistics", requires: { stat: "relayWork", min: 2, label: "2 relay restorations" } },
  { id: "engineering", name: "Military Engineering", desc: "Repair infrastructure, construct positions, recover damaged vehicles.", unlocks: "Fast vehicle repair, anti-armour launcher", requires: { stat: "repairs", min: 3, label: "3 infrastructure repairs" } },
  { id: "medical", name: "Medical Services", desc: "Treat and evacuate wounded soldiers; run aid points.", unlocks: "Aid-point mastery, casualty care", requires: { stat: "medicalAid", min: 3, label: "3 medical aid points" } },
  { id: "logistics", name: "Logistics", desc: "Move fuel, food, parts and people — the army's bloodstream.", unlocks: "Transport lifts, heavy haulers, resupply", requires: { stat: "deliveries", min: 3, label: "3 supply deliveries" } },
  { id: "communications", name: "Communications", desc: "Relays, nets and information: command's nervous system.", unlocks: "ISR passes, priority traffic", requires: { stat: "relayWork", min: 3, label: "3 relay restorations" } },
  { id: "militarypolice", name: "Military Police", desc: "Route security, convoy escort, discipline and civilian protection.", unlocks: "Route priority, checkpoint authority", requires: { stat: "civilianSupport", min: 2, label: "2 civilian support tasks" } },
];
export const UNITS = ["Lantern Bridge Task Force","Harbour Relief Group","Northern Engineer Group","Medical Evacuation Group","Armoured Reserve Group","Riverine Support Group"];

export const MEDALS = [
  { id: "service", name: "Campaign Service Medal", desc: "Complete your first assignment.", check: (s) => s.player.stats.tasksCompleted >= 1 },
  { id: "reliable", name: "Reliable Soldier Medal", desc: "Complete 5 orders as assigned.", check: (s) => (s.player.career?.ordersCompleted || 0) >= 5 },
  { id: "teamwork", name: "Team Player Medal", desc: "Reach 20 teamwork.", check: (s) => s.player.stats.teamwork >= 20 },
  { id: "guardian", name: "Guardian Medal", desc: "Support civilians 3 times.", check: (s) => s.player.stats.civilianSupport >= 3 },
  { id: "lifeline", name: "Lifeline Medal", desc: "Run 3 medical aid points.", check: (s) => s.player.stats.medicalAid >= 3 },
  { id: "builder", name: "Builder Medal", desc: "Complete 4 infrastructure repairs.", check: (s) => s.player.stats.repairs >= 4 },
  { id: "pathfinder", name: "Pathfinder Medal", desc: "Complete 4 recon surveys.", check: (s) => s.player.stats.recon >= 4 },
  { id: "diplomat", name: "Diplomat Medal", desc: "Take 3 diplomacy actions.", check: (s) => (s.player.stats.diplomacy || 0) >= 3 },
  { id: "storm", name: "Storm Service Medal", desc: "Finish an assignment in severe weather or contested ground.", check: (s) => (s.player.career?.difficult || 0) >= 1 },
  { id: "steady", name: "Steady Hand Medal", desc: "Disable a patrol unit with pulse fire.", check: (s) => (s.player.stats.patrolsDisabled || 0) >= 1 },
  { id: "siegebreaker", name: "Siegebreaker Medal", desc: "Shut down a siege platform's nodes.", check: (s) => (s.player.stats.siegeShutdowns || 0) >= 1 },
  { id: "scars", name: "Wound Badge", desc: "Wounded in service — and returned to duty.", check: (s) => (s.player.career?.wounds || 0) >= 1 },
];

export function ensureCareer(state) {
  if (!state.player.career) {
    state.player.health = state.player.health ?? 100;
    state.player.status = state.player.status || "active";
    state.player.career = {
      rankIndex: 0, enlistedSim: START_MIN, specialization: "infantry",
      unit: "Lantern Bridge Task Force", ordersAccepted: 0, ordersCompleted: 0,
      partials: 0, leadership: 0, difficult: 0, trainings: [],
      qualifications: ["infantry"], promotions: [], medals: [],
      totalMissions: 0, recoveringUntil: 0, wounds: 0, deaths: 0,
      memorials: [], transfers: 0, refusedEvac: false,
      lastPrioritySim: -(10 ** 9), lastSummitSim: -(10 ** 9), lastLiftSim: -(10 ** 9), lastIsrSim: -(10 ** 9),
    };
  }
  state.careerSlots = state.careerSlots || { ...SLOT_REQ };
  return state.player.career;
}
export const rankOf = (state) => RANKS[ensureCareer(state).rankIndex] || RANKS[0];
export function careerScore(state) {
  ensureCareer(state);
  const p = state.player, c = p.career;
  const serviceH = Math.max(0, (state.simMinutes - c.enlistedSim) / 60);
  return Math.round(
    (p.stats.tasksCompleted || 0) * 10 + (p.stats.teamwork || 0) * 2 +
    c.leadership * 8 + c.difficult * 5 + c.medals.length * 6 +
    (p.stats.diplomacy || 0) * 4 + Math.min(20, serviceH * 0.5) +
    c.ordersCompleted * 3,
  );
}
export function authorityFor(state) {
  const r = ensureCareer(state).rankIndex;
  return {
    rankIndex: r, rank: RANKS[r],
    label: r >= 14 ? "General Staff" : r >= 8 ? "Commissioned Officer" : r >= 4 ? "Squad Leader" : r >= 3 ? "Assistant Team Leader" : "Soldier",
    canLeadSquad: r >= 4, canCommandPlatoon: r >= 8, canCommandFront: r >= 14,
  };
}
export function promotionPreview(state) {
  const c = ensureCareer(state), target = c.rankIndex + 1;
  if (target >= RANKS.length) return { current: RANKS[c.rankIndex], next: null, requirements: [], eligible: false, missing: ["Maximum rank reached"] };
  const teamworkReq = target < 3 ? 0 : Math.min(10 + target * 2, 60);
  const leadershipReq = target >= 4 ? (target - 2) * 2 : 0;
  const medalReq = target >= 7 ? Math.floor((target - 4) / 2) : 0;
  const qualReq = target >= 11 ? 2 : target >= 5 ? 1 : 0;
  const reqs = [
    { label: "Career score", have: careerScore(state), need: SCORE_REQ[target] },
    { label: "Missions completed (lifetime)", have: c.totalMissions, need: MISSION_REQ[target] },
    { label: "Teamwork", have: state.player.stats.teamwork || 0, need: teamworkReq },
    { label: "Leadership actions", have: c.leadership, need: leadershipReq },
    { label: "Medals", have: c.medals.length, need: medalReq },
    { label: "Qualifications", have: c.qualifications.length, need: qualReq },
  ].map((x) => ({ ...x, met: x.have >= x.need }));
  return { current: RANKS[c.rankIndex], next: RANKS[target], target, requirements: reqs, eligible: reqs.every((x) => x.met), missing: reqs.filter((x) => !x.met).map((x) => `${x.label} ${x.have}/${x.need}`) };
}
export function requestPromotion(state) {
  const c = ensureCareer(state);
  const prev = promotionPreview(state);
  if (!prev.next) return { ok: false, error: "Maximum rank reached — the career is complete, the responsibility is not." };
  if (!prev.eligible) return { ok: false, error: `Not yet eligible for ${prev.next}: ${prev.missing.join("; ")}.` };
  const target = prev.target;
  if (SLOT_REQ[target] !== undefined && (state.careerSlots[target] || 0) <= 0)
    return { ok: false, error: `No vacancy for ${prev.next} in this formation. A slot must open — keep serving visibly.` };
  const accepted = Math.max(1, c.ordersAccepted);
  const reliability = c.ordersCompleted / accepted;
  if (target >= 4 && reliability < 0.45 && c.ordersAccepted >= 4)
    return { ok: false, error: `The board deferred ${prev.next}: reliability ${(reliability * 100).toFixed(0)}% on accepted orders. Finish what you accept, then reapply.` };
  if (SLOT_REQ[target] !== undefined) state.careerSlots[target] -= 1;
  c.rankIndex = target;
  const summary = `${state.player.callsign} promoted to ${RANKS[target]} by board decision (career score ${careerScore(state)}). ${authorityFor(state).canLeadSquad && target === 4 ? "Now qualified to lead a squad." : target >= 8 ? "Now qualified for platoon/company command tasks." : target >= 14 ? "Now qualified for front-level coordination." : ""}`;
  c.promotions.push({ rank: RANKS[target], sim: state.simMinutes, reason: summary });
  addEvent(state, "order", summary, null, 96);
  grantMedals(state);
  return { ok: true, summary, rank: RANKS[target] };
}
export function applyTraining(state, specId) {
  const c = ensureCareer(state);
  const spec = SPECIALIZATIONS.find((x) => x.id === specId);
  if (!spec) return { ok: false, error: "Unknown specialization." };
  if (c.qualifications.includes(specId)) return { ok: false, error: `${spec.name} qualification already held.` };
  const have = state.player.stats[spec.requires.stat] || 0;
  if (have < spec.requires.min) return { ok: false, error: `${spec.name} course needs ${spec.requires.label} — you have ${have}.` };
  c.qualifications.push(specId);
  c.trainings.push({ spec: specId, sim: state.simMinutes });
  const summary = `${state.player.callsign} qualified as ${spec.name}. Unlocks: ${spec.unlocks}.`;
  addEvent(state, "order", summary, null, 92);
  return { ok: true, summary };
}
export function setSpecialization(state, specId) {
  const c = ensureCareer(state);
  const spec = SPECIALIZATIONS.find((x) => x.id === specId);
  if (!spec) return { ok: false, error: "Unknown specialization." };
  c.specialization = specId;
  return { ok: true, summary: `Primary specialization set to ${spec.name}.` };
}
export function transferUnit(state) {
  const c = ensureCareer(state);
  const i = UNITS.indexOf(c.unit);
  c.unit = UNITS[(i + 1) % UNITS.length];
  c.transfers += 1;
  refreshAssignments(state, true);
  const summary = `${state.player.callsign} transferred to ${c.unit}. Assignments reprioritised.`;
  addEvent(state, "order", summary, null, 88);
  return { ok: true, summary, unit: c.unit };
}
export function acceptAssignment(state, assignmentId) {
  const c = ensureCareer(state);
  const a = state.assignments.find((x) => x.id === assignmentId);
  if (!a) return null;
  c.ordersAccepted += 1;
  c.currentAssignmentId = assignmentId;
  return a;
}
export function recordAction(state, kind) {
  const c = ensureCareer(state);
  if (kind === "leadership" || kind === "squadOrder") c.leadership += 1;
  grantMedals(state);
}
export function grantMedals(state) {
  const c = ensureCareer(state);
  const fresh = [];
  for (const m of MEDALS) {
    if (!c.medals.includes(m.id) && m.check(state)) {
      c.medals.push(m.id); fresh.push(m);
      addEvent(state, "order", `Decoration: ${state.player.callsign} awarded the ${m.name} — ${m.desc}`, null, 94);
    }
  }
  return fresh;
}
// ---------------- commander orders (pure tactical order state machine) ----------------
// The commander (Command Actual) issues orders; the player-soldier executes
// them. Kinds: "advance" (move to a waypoint, brief hold), "secure" (reach a
// work point and complete its objective), "exfiltrate" (RTB to the truck).
// stepCommanderOrder is pure: app.js feeds positions/dt and acts on events
// ("arrived", "complete", "overdue", "reminder").
export function makeCommanderOrder(spec) {
  return {
    id: spec.id ?? 0,
    kind: spec.kind,
    pointId: spec.pointId ?? null,
    x: spec.x, y: spec.y, label: spec.label,
    radius: spec.radius ?? 75,
    timeLimit: spec.timeLimit ?? 80,
    holdNeeded: spec.holdNeeded ?? (spec.kind === "advance" ? 1.2 : 0.6),
    elapsed: 0, phase: "move", holdTime: 0, dist: Infinity,
    remindedAt: -1e9, penalized: false, done: false,
  };
}

export function stepCommanderOrder(order, ctx) {
  const events = [];
  if (!order || order.done) return events;
  const dt = Math.max(0, ctx.dt || 0);
  order.elapsed += dt;
  order.dist = Math.hypot(ctx.px - order.x, ctx.py - order.y);
  if (order.phase === "move" && order.dist <= order.radius) {
    order.phase = "hold"; order.holdTime = 0;
    events.push("arrived");
  }
  if (order.phase === "hold") {
    if (order.kind === "secure") {
      if (ctx.objectiveDone) { order.done = true; events.push("complete"); }
    } else {
      order.holdTime += dt;
      if (order.holdTime >= order.holdNeeded) { order.done = true; events.push("complete"); }
    }
  }
  if (!order.done) {
    if (order.elapsed > order.timeLimit && !order.penalized) {
      order.penalized = true; order.remindedAt = order.elapsed;
      events.push("overdue");
    } else if (order.penalized && order.elapsed - order.remindedAt >= 35) {
      order.remindedAt = order.elapsed;
      events.push("reminder");
    }
  }
  return events;
}

export function commandAction(state, action, regionId) {
  const c = ensureCareer(state);
  const auth = authorityFor(state);
  const ready = (key, hours) => state.simMinutes - c[key] >= hours * 60;
  if (action === "priority") {
    if (!auth.canCommandPlatoon) return { ok: false, error: "Issuing support priorities requires a commissioned officer (Second Lieutenant+). Earn the rank first." };
    if (!ready("lastPrioritySim", 24)) return { ok: false, error: "Priority already issued recently — staff need a day to re-task formations." };
    const r = regionById(state, regionId); if (!r) return { ok: false, error: "Select a region first." };
    c.lastPrioritySim = state.simMinutes; c.leadership += 2;
    r.boost = clamp(r.boost + 9); r.control = clamp(r.control + 1.5);
    if (state.world) state.world.crisis = clamp(state.world.crisis - 1);
    const summary = `Officer priority: ${state.player.callsign} directed supporting formations to ${r.name}. Local pressure eases.`;
    addEvent(state, "order", summary, r.id, 90);
    return { ok: true, summary };
  }
  if (action === "summit") {
    if (!auth.canCommandFront) return { ok: false, error: "Convening front-level summits requires a general officer." };
    if (!ready("lastSummitSim", 48)) return { ok: false, error: "A summit was convened within the last 48 sim-hours." };
    c.lastSummitSim = state.simMinutes; c.leadership += 3;
    if (state.world) { state.world.crisis = clamp(state.world.crisis - 5); state.world.summits += 1; bumpMajorRel(state, "india", "china", 3); }
    const summary = "General staff convened an emergency summit: ceasefire contacts emphasised, crisis level down.";
    addEvent(state, "diplomacy", summary, null, 90);
    return { ok: true, summary };
  }
  if (action === "isr") {
    if (!(c.qualifications.includes("communications") || c.qualifications.includes("recon") || auth.canCommandPlatoon))
      return { ok: false, error: "ISR passes need Communications or Recon qualification (or officer rank)." };
    if (!ready("lastIsrSim", 12)) return { ok: false, error: "An ISR pass ran within the last 12 sim-hours." };
    c.lastIsrSim = state.simMinutes;
    for (const r of state.regions) { r.reportAgeH = 0; r.forecastConfidence = 92; r.forecast = r.weather; }
    const summary = "ISR pass complete: every region's picture is verified fresh. The whole force is looking at the same war.";
    addEvent(state, "order", summary, null, 93);
    return { ok: true, summary };
  }
  if (action === "lift") {
    if (!(c.qualifications.includes("logistics") || auth.canCommandPlatoon))
      return { ok: false, error: "Transport lifts need Logistics qualification (or officer rank)." };
    if (!ready("lastLiftSim", 12)) return { ok: false, error: "A lift landed within the last 12 sim-hours." };
    c.lastLiftSim = state.simMinutes;
    const r = [...state.regions].sort((a, b) => suppliesAvg(a) - suppliesAvg(b))[0];
    r.supplies.food = clamp(r.supplies.food + 16); r.supplies.fuel = clamp(r.supplies.fuel + 10); r.boost = clamp(r.boost + 4);
    const summary = `Transport aircraft lift arrived at ${r.name}: food and fuel restored. Airlift beats roads when roads are gone.`;
    addEvent(state, "world", summary, r.id, 90);
    return { ok: true, summary, region: r };
  }
  return { ok: false, error: "Unknown command action." };
}
export function woundPlayer(state, amount, regionId, opts = {}) {
  const c = ensureCareer(state);
  state.player.health = clamp(state.player.health - amount, 0, 100);
  if (amount >= 7) c.wounds += 1;
  if (state.player.health <= 0) {
    if (c.refusedEvac) {
      c.deaths += 1;
      c.memorials.push({ name: state.player.callsign, rank: RANKS[c.rankIndex], sim: state.simMinutes, missions: c.totalMissions });
      const summary = `${state.player.callsign} (${RANKS[c.rankIndex]}) was killed in service. The career is archived in the memorial record — not erased. A replacement soldier joins ${c.unit} as a Recruit.`;
      c.rankIndex = 0; c.refusedEvac = false; c.recoveringUntil = 0;
      state.player.status = "active"; state.player.health = 100; state.player.fatigue = 85;
      addEvent(state, "world", summary, regionId, 99);
      grantMedals(state);
      return { outcome: "kia", summary };
    }
    state.player.health = 1;
  }
  if (state.player.health <= 35 && state.player.status === "active" && !c.refusedEvac) {
    const r = regionId ? regionById(state, regionId) : null;
    if (r && r.control < 35 && rand(state) < 0.3) {
      state.player.status = "pow";
      c.recoveringUntil = state.simMinutes + 12 * 60;
      const summary = `Wounded and captured near ${r.name}. Held under the simulated prisoner-exchange process — release expected in about 12 sim-hours. Rank and record are intact.`;
      addEvent(state, "world", summary, r.id, 88);
      return { outcome: "pow", summary };
    }
    state.player.status = "wounded";
    c.recoveringUntil = state.simMinutes + 6 * 60;
    const summary = `Medically evacuated from ${r ? r.name : "the field"}. Recovery in about 6 sim-hours; the career continues.`;
    addEvent(state, "world", summary, regionId, 90);
    grantMedals(state);
    return { outcome: "wounded", summary };
  }
  return { outcome: "hurt", health: state.player.health };
}
export function refuseEvacuation(state) {
  const c = ensureCareer(state);
  c.refusedEvac = true;
  state.player.health = Math.max(state.player.health, 35);
  state.player.status = "active";
  return { ok: true };
}
export function checkRecovery(state) {
  const c = ensureCareer(state);
  if ((state.player.status === "wounded" || state.player.status === "pow") && state.simMinutes >= c.recoveringUntil) {
    const was = state.player.status;
    state.player.status = "active"; state.player.health = 100;
    state.player.fatigue = clamp(state.player.fatigue - 30);
    addEvent(state, "world", was === "pow"
      ? `${state.player.callsign} exchanged and returned to duty. The record notes the captivity; the career resumes.`
      : `${state.player.callsign} discharged from the field hospital and returned to duty.`, null, 92);
    grantMedals(state);
    return true;
  }
  return false;
}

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
      stats: { tasksCompleted: 0, deliveries: 0, repairs: 0, medicalAid: 0, recon: 0, relayWork: 0, civilianSupport: 0, routesSecured: 0, teamwork: 0, patrolsDisabled: 0, sessions: 1 },
      cosmetics: { insignia: "Lantern", paint: "Olive Drab", accent: "#d7a441" },
      lastRegionId: "vess",
    },
    squad: SQUAD.map((s, i) => ({ ...s, cohesion: 62 + i * 3, status: "Ready" })),
    assignments: [], chronicle: [], flags: {}, archive: [], tickCount: 0, world: null,
  };
  state.regions.forEach((r) => {
    const t = THEATERS[r.theater];
    r.temp = t.front === "snow" ? -6 : t.front === "rain" ? 21 : t.front === "fog" ? 14 : 9;
    r.weather = state.fronts[r.theater].kind;
    r.forecast = r.weather;
  });
  ensureCareer(state);
  initWorld(state);
  ensureFieldNetwork(state, ROUTES);
  addEvent(state, "world", "FICTIONAL OPENING: India invades Bangladesh. Emergency aid is requested for displaced communities.", "vess", 84);
  addEvent(state, "order", `${OP_NAME} begins. Hold the supply picture together for seven days — then help people rebuild.`, null, 96);
  addEvent(state, "order", "Chain of command: Col. Venn (operations) → squad leads → you. Orders are timestamped in the Chronicle.", null, 96);
  refreshAssignments(state, true);
  state.assignments.unshift(openingAssignment());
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
  if (state.world && !state.outcome) { const cr = { secure: 2, civilian: 1.6, comms: 1.4, medical: 1.2, repair: 0.8, delivery: 0.5, recon: 0.7 }[assignment.type] || 0; state.world.crisis = clamp(state.world.crisis - cr * mult); }
  r.boost = clamp(r.boost + 6 * mult);
  const stat = TASK_TYPES[assignment.type]?.stat;
  if (stat) state.player.stats[stat] = (state.player.stats[stat] || 0) + 1;
  state.player.stats.tasksCompleted += 1;
  state.player.stats.teamwork += 2;
  { const c = ensureCareer(state); const full = partialPoints >= (assignment.points || 3);
    if (full) c.ordersCompleted += 1; else c.partials += 1;
    c.totalMissions += 1;
    if (r.weather === "Storm" || r.weather === "Snow" || r.control < 45) c.difficult += 1; }
  state.player.lastRegionId = r.id;
  const summary = `${state.player.callsign} completed “${assignment.title}” (${via}). ${r.name}: control ${Math.round(r.control)}, services ${Math.round(servicesAvg(r))}, stability ${Math.round(r.stability)}.`;
  addEvent(state, "task", summary, r.id, 97);
  grantMedals(state);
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

  stepSupplyNetwork(state, ROUTES);
  for (const e of stepFieldOperations(state, ROUTES)) ev("formation", e.text, e.regionId, 86);
  if (state.world) tickWorld(state, events, quiet);
  // Economic disruption feeds the regional support picture over time.
  if (state.world) {
    const countries = new Map(state.world.countries.map(c => [c.id, c]));
    for (const r of state.regions) {
      const c = countries.get(SECTOR_COUNTRIES[r.id]);
      if (c) r.supplies.food = clamp(r.supplies.food - Math.max(0, 60 - c.economy) * 0.002);
    }
  }
  checkRecovery(state);

  // Fatigue recovers slowly with rest and good supply.
  state.player.fatigue = clamp(state.player.fatigue - 0.25);
  for (const s of state.squad) s.cohesion = clamp(s.cohesion + (avg(state.regions.map((r) => r.morale)) - 50) * 0.01);

  if (state.tickCount % 6 === 0) refreshAssignments(state);
  if (!state.outcome && state.simMinutes >= (state.operationStartMin ?? START_MIN) + OP_DAYS * 1440) finishOperation(state, events);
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
  const fresh = structuredClone(state);
  fresh.archive.unshift({
    name: OP_NAME, endedAt: Date.now(), outcome: state.outcome, score: state.outcomeScore,
    tasks: state.player.stats.tasksCompleted,
    regionsHeld: state.regions.filter((r) => r.control >= 60).length,
    rank: RANKS[state.player.career?.rankIndex || 0],
  });
  fresh.archive = fresh.archive.slice(0, 5);
  fresh.operationStartMin = fresh.simMinutes;
  fresh.outcome = null; fresh.outcomeScore = null;
  refreshAssignments(fresh, true);
  addEvent(fresh, "operation", `Previous operation archived: ${state.outcome ?? "—"} (${state.outcomeScore ?? "—"}/100). A new seven-day operation begins in the continuing world.`, null, 99);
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
