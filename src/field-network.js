// Persistent, abstract regional support simulation. Quantities are game units.
const bound = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const COMMODITIES = ["food", "med", "fuel", "parts", "mater"];

export function ensureFieldNetwork(state, routes) {
  if (state.fieldNetwork?.version === 1) return state.fieldNetwork;
  const network = {
    version: 1, sequence: 0, operations: [], history: [],
    routes: routes.map(([from, to, mode]) => ({ from, to, mode, reliability: 85, delivered: 0 })),
  };
  state.fieldNetwork = network;
  return network;
}

const capacity = { road: 1.2, rail: 2.1, river: 1.4, sea: 1.8 };

// Read from a snapshot so route iteration order cannot move stock repeatedly in one hour.
export function stepSupplyNetwork(state, routes) {
  const net = ensureFieldNetwork(state, routes);
  const regions = new Map(state.regions.map(r => [r.id, r]));
  const delta = new Map(state.regions.map(r => [r.id, Object.fromEntries(COMMODITIES.map(k => [k, 0]))]));
  const outgoing = new Map();
  const proposals = [];
  for (const route of net.routes) {
    const a = regions.get(route.from), b = regions.get(route.to);
    if (!a || !b) continue;
    const weatherPenalty = [a.weather, b.weather].some(w => w === "Storm" || w === "Snow") ? 0.72 : 1;
    const access = route.mode === "sea" ? 0.85 : Math.min(a.infra.roads, b.infra.roads) / 100;
    const target = bound(access * 100 * weatherPenalty);
    route.reliability = bound(route.reliability + (target - route.reliability) * 0.08);
    const budget = (capacity[route.mode] || 1) * route.reliability / 100;
    for (const k of COMMODITIES) {
      const diff = a.supplies[k] - b.supplies[k];
      if (Math.abs(diff) < 12) continue;
      const from = diff > 0 ? a : b, to = diff > 0 ? b : a;
      const amount = Math.min(Math.abs(diff) * 0.025, budget / COMMODITIES.length);
      const key = `${from.id}:${k}`;
      outgoing.set(key, (outgoing.get(key) || 0) + amount);
      proposals.push({ from, to, k, amount, route, key });
    }
  }
  for (const p of proposals) {
    const scale = Math.min(1, p.from.supplies[p.k] / (outgoing.get(p.key) || 1));
    const n = p.amount * scale;
    delta.get(p.from.id)[p.k] -= n;
    delta.get(p.to.id)[p.k] += n;
    p.route.delivered += n;
  }
  for (const r of state.regions) for (const k of COMMODITIES) r.supplies[k] = bound(r.supplies[k] + delta.get(r.id)[k]);
  return net;
}

// Multi-day relief operations consume supplies as they progress. A shortage delays
// completion, and sustained interruption closes the operation with consequences.
export function stepFieldOperations(state, routes) {
  const net = ensureFieldNetwork(state, routes);
  const events = [];
  for (const op of net.operations) {
    const r = state.regions.find(x => x.id === op.regionId);
    if (!r || op.status !== "active") continue;
    op.ageHours++;
    const stock = op.kind === "medical" ? "med" : op.kind === "engineering" ? "parts" : "food";
    const access = bound((r.infra.roads + r.infra.comms) / 2);
    const demand = 0.25 + (100 - r.stability) / 200;
    if (r.supplies[stock] >= demand && access >= 20) {
      r.supplies[stock] = bound(r.supplies[stock] - demand);
      op.progressHours += 0.55 + access / 200;
      op.interruptedHours = 0;
    } else op.interruptedHours++;
    if (op.progressHours >= op.durationHours) {
      op.status = "complete";
      r.stability = bound(r.stability + 4);
      r.displaced = bound(r.displaced - 3);
      if (op.kind === "medical") r.infra.medical = bound(r.infra.medical + 5);
      if (op.kind === "engineering") r.infra.roads = bound(r.infra.roads + 5);
      if (op.kind === "relief") r.morale = bound(r.morale + 5);
      events.push({ regionId: r.id, text: `${r.name}: ${op.kind} operation completed after ${op.ageHours} hours.` });
    } else if (op.interruptedHours >= 24) {
      op.status = "interrupted";
      r.stability = bound(r.stability - 2);
      events.push({ regionId: r.id, text: `${r.name}: ${op.kind} operation suspended after a day without access or supplies.` });
    }
  }
  for (const r of state.regions) {
    if (net.operations.some(op => op.regionId === r.id && op.status === "active")) continue;
    const kind = r.supplies.med < 38 ? "medical" : r.infra.roads < 48 ? "engineering" : "relief";
    const durationHours = 48 + ((state.tickCount + r.id.length * 13 + net.sequence * 7) % 121);
    net.operations.push({ id: ++net.sequence, regionId: r.id, kind, status: "active", durationHours, ageHours: 0, progressHours: 0, interruptedHours: 0 });
  }
  const closed = net.operations.filter(op => op.status !== "active");
  net.history = [...net.history, ...closed].slice(-120);
  net.operations = net.operations.filter(op => op.status === "active");
  return events;
}

export function fieldSummary(state, regionId) {
  const net = state.fieldNetwork;
  const op = net?.operations.find(x => x.regionId === regionId);
  if (!op) return null;
  const routes = net.routes.filter(x => x.from === regionId || x.to === regionId);
  const reliability = routes.length ? routes.reduce((n, x) => n + x.reliability, 0) / routes.length : 0;
  return { ...op, reliability, progress: bound(op.progressHours / op.durationHours * 100) };
}
