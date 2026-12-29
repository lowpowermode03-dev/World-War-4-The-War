// Combined-arms simulation layer for WORLD WAR 4: THE WAR.
// Original implementation informed by public projects listed in docs/COMBINED_ARMS_INTEGRATION.md.
// This is an abstract game simulation, not a real-world weapons or vehicle operating model.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (v, target, amount) => v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);
const norm = (x, z) => Math.hypot(x, z) || 1;

export const SURFACES = Object.freeze({
  road: { grip: 1, drag: 0.12, rolling: 0.08, dust: 0.08 },
  field: { grip: 0.82, drag: 0.2, rolling: 0.18, dust: 0.42 },
  mud: { grip: 0.42, drag: 0.62, rolling: 0.48, dust: 0.02 },
  rubble: { grip: 0.66, drag: 0.38, rolling: 0.34, dust: 0.58 },
  sand: { grip: 0.58, drag: 0.48, rolling: 0.42, dust: 0.72 },
  snow: { grip: 0.54, drag: 0.44, rolling: 0.38, dust: 0.16 },
});

export function createTrackedVehicle(overrides = {}) {
  return {
    x: 0, z: 0, heading: 0, speed: 0, yawRate: 0,
    health: 100, mobility: 100, crewCondition: 100,
    fuel: 100, trackLeft: 100, trackRight: 100,
    surface: "field", boggedSeconds: 0, engineTemperature: 0,
    ...overrides,
  };
}

// Differential-track ground model: grip, soil resistance, inertia and track damage
// all influence movement. Values are game-scale and deliberately non-operational.
export function stepTrackedVehicle(v, controls, dt, config = {}) {
  const step = clamp(dt, 0, 0.05);
  const surface = SURFACES[v.surface] || SURFACES.field;
  const throttle = clamp(controls.throttle || 0, -1, 1);
  const steering = clamp(controls.steering || 0, -1, 1);
  const trackHealth = Math.min(v.trackLeft, v.trackRight) / 100;
  const grip = surface.grip * (0.45 + 0.55 * trackHealth);
  const maxSpeed = (config.maxSpeed ?? 18) * (0.5 + v.mobility / 200);
  const drive = throttle * maxSpeed * grip;
  const targetYaw = steering * (0.45 + Math.abs(v.speed) / 22) * grip;
  v.yawRate = approach(v.yawRate, targetYaw, step * (1.8 + grip * 2.2));
  v.heading += v.yawRate * step;
  const rolling = surface.rolling + surface.drag + (100 - v.mobility) / 180;
  v.speed = approach(v.speed, drive, step * (4.2 + grip * 2.4));
  v.speed *= Math.max(0, 1 - rolling * step);
  v.x += Math.sin(v.heading) * v.speed * step;
  v.z += Math.cos(v.heading) * v.speed * step;
  if (Math.abs(throttle) > 0.65 && surface.grip < 0.5 && Math.abs(v.speed) < 2) v.boggedSeconds += step;
  else v.boggedSeconds = Math.max(0, v.boggedSeconds - step * 0.7);
  v.engineTemperature = clamp(v.engineTemperature + (Math.abs(throttle) * 0.9 - 0.35) * step, 0, 100);
  return v;
}

export function armorFacing(attackerX, attackerZ, target) {
  const angle = Math.atan2(attackerX - target.x, attackerZ - target.z) - target.heading;
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  const degrees = Math.abs(a) * 180 / Math.PI;
  if (degrees < 42) return "front";
  if (degrees > 138) return "rear";
  return "side";
}

// Abstract hit resolution for game balance. It does not model real ammunition,
// penetration tables, weak points, or actionable targeting information.
export function resolveVehicleHit(target, impact = {}) {
  const zone = impact.zone || "side";
  const protection = ({ front: 0.78, side: 0.48, rear: 0.32, top: 0.28 })[zone] ?? 0.45;
  const force = clamp(impact.gameForce ?? 35, 0, 100);
  const damage = Math.max(0, force * (1 - protection) * (0.65 + (impact.randomFactor ?? 0.5) * 0.35));
  target.health = clamp(target.health - damage, 0, 100);
  if (zone === "side" || zone === "rear") target.mobility = clamp(target.mobility - damage * 0.28, 0, 100);
  if (target.health < 35) target.crewCondition = clamp(target.crewCondition - damage * 0.12, 0, 100);
  return { zone, damage, destroyed: target.health <= 0, mobilityDisabled: target.mobility < 12 };
}

export function createAircraft(overrides = {}) {
  return {
    x: 0, y: 1200, z: 0, heading: 0, pitch: 0, bank: 0,
    forwardSpeed: 85, verticalSpeed: 0, rollRate: 0, pitchRate: 0,
    health: 100, fuel: 100, engine: 100, gearDown: true,
    ...overrides,
  };
}

// Stable game-scale 6-axis-inspired flight response. It includes lift, drag,
// thrust, pitch/bank response and gravity without claiming certified flight fidelity.
export function stepAircraft(a, controls, dt, config = {}) {
  const step = clamp(dt, 0, 0.05);
  const throttle = clamp(controls.throttle ?? 0.55, 0, 1);
  const pitchInput = clamp(controls.pitch ?? 0, -1, 1);
  const rollInput = clamp(controls.roll ?? 0, -1, 1);
  const yawInput = clamp(controls.yaw ?? 0, -1, 1);
  const mass = config.mass ?? 1;
  const lift = (a.forwardSpeed * a.forwardSpeed) * 0.00011 * (config.liftFactor ?? 1);
  const drag = 0.0008 * a.forwardSpeed * Math.abs(a.forwardSpeed);
  const thrust = throttle * (config.maxThrust ?? 115);
  const acceleration = (thrust - drag) / mass;
  a.forwardSpeed = clamp(a.forwardSpeed + acceleration * step, 0, config.maxSpeed ?? 420);
  a.pitchRate = approach(a.pitchRate, pitchInput * 0.62, step * 1.8);
  a.rollRate = approach(a.rollRate, rollInput * 1.15, step * 2.4);
  a.pitch = clamp(a.pitch + a.pitchRate * step, -1.25, 1.25);
  a.bank = clamp(a.bank + a.rollRate * step, -1.35, 1.35);
  a.heading += (Math.sin(a.bank) * 0.55 + yawInput * 0.25) * step;
  const verticalAcceleration = lift * Math.cos(a.pitch) - 9.81 * 0.12;
  a.verticalSpeed += (verticalAcceleration + Math.sin(a.pitch) * a.forwardSpeed * 0.08) * step;
  a.y = Math.max(0, a.y + a.verticalSpeed * step);
  a.x += Math.sin(a.heading) * a.forwardSpeed * step;
  a.z += Math.cos(a.heading) * a.forwardSpeed * step;
  a.fuel = Math.max(0, a.fuel - throttle * step * 0.012);
  if (a.y === 0 && a.verticalSpeed < 0) a.verticalSpeed = 0;
  return a;
}

export function createHelicopter(overrides = {}) {
  return { x: 0, y: 0, z: 0, heading: 0, speed: 0, verticalSpeed: 0, rotorLift: 0, health: 100, fuel: 100, ...overrides };
}

export function stepHelicopter(h, controls, dt) {
  const step = clamp(dt, 0, 0.05);
  h.rotorLift = approach(h.rotorLift, clamp(controls.collective ?? 0.55, 0, 1), step * 0.7);
  h.verticalSpeed += (h.rotorLift * 19.62 - 9.81 - h.verticalSpeed * 0.9) * step;
  h.speed = approach(h.speed, clamp(controls.cyclicForward ?? 0, -1, 1) * 42, step * 5);
  h.heading += clamp(controls.yaw ?? 0, -1, 1) * step * 0.8;
  h.y = Math.max(0, h.y + h.verticalSpeed * step);
  h.x += Math.sin(h.heading) * h.speed * step;
  h.z += Math.cos(h.heading) * h.speed * step;
  if (h.y === 0 && h.verticalSpeed < 0) h.verticalSpeed = 0;
  h.fuel = Math.max(0, h.fuel - (0.004 + h.rotorLift * 0.008) * step);
  return h;
}

export function createNavalUnit(overrides = {}) {
  return { x: 0, z: 0, heading: 0, speed: 0, health: 100, fuel: 100, ...overrides };
}

export function stepNavalUnit(n, controls, dt) {
  const step = clamp(dt, 0, 0.05);
  n.speed = approach(n.speed, clamp(controls.throttle ?? 0, -1, 1) * 14, step * 1.4);
  n.heading += clamp(controls.rudder ?? 0, -1, 1) * (0.12 + Math.abs(n.speed) * 0.018) * step;
  n.x += Math.sin(n.heading) * n.speed * step;
  n.z += Math.cos(n.heading) * n.speed * step;
  n.fuel = Math.max(0, n.fuel - Math.abs(n.speed) * step * 0.0003);
  return n;
}

export function createCombinedArmsWorld() {
  return {
    version: 1,
    vehicles: [],
    aircraft: [],
    helicopters: [],
    naval: [],
    effects: [],
    logistics: { fuel: 100, parts: 100, ammunition: 100, medical: 100 },
    weather: { visibility: 1, wind: 0, rain: 0, fog: 0 },
    lastStep: 0,
  };
}

export function stepCombinedArmsWorld(world, dt) {
  const step = clamp(dt, 0, 0.25);
  world.lastStep += step;
  for (const vehicle of world.vehicles) stepTrackedVehicle(vehicle, vehicle.controls || {}, step);
  for (const aircraft of world.aircraft) stepAircraft(aircraft, aircraft.controls || {}, step);
  for (const helicopter of world.helicopters) stepHelicopter(helicopter, helicopter.controls || {}, step);
  for (const ship of world.naval) stepNavalUnit(ship, ship.controls || {}, step);
  return world;
}

export function assessCombinedArmsReadiness(world) {
  const alive = list => list.filter(unit => unit.health > 0).length;
  return {
    groundReady: alive(world.vehicles),
    airReady: alive(world.aircraft),
    rotaryReady: alive(world.helicopters),
    navalReady: alive(world.naval),
    fuel: world.logistics.fuel,
    parts: world.logistics.parts,
    medical: world.logistics.medical,
  };
}
