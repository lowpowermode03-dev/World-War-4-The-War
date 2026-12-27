// WORLD WAR 4: THE WAR — mud / vehicle / pulse physics (JS mirror).
// Algorithm-for-algorithm port of native/cpp/mud_physics.hpp and
// native/rust/src/lib.rs so the browser prototype, the C++ core and the
// Rust core all integrate the identical vehicle model:
//   road grip → responsive; deep mud → low drive, lateral slide, bogging;
//   huge walkers (Atlas mode) bridge mud on spread legs.
// Pulses are fictional game projectiles: pure kinematics (arc + drag).

export const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Sample wet-earth depth (0 dry .. 1 axle-deep) from elliptical patches. */
export function sampleMud(patches, x, y, base = 0.1) {
  let d = base;
  for (const p of patches) {
    const qx = (x - p.x) / p.rx, qy = (y - p.y) / p.ry;
    const q = qx * qx + qy * qy;
    if (q < 1) d = Math.max(d, p.depth * Math.pow(1 - q, 0.7));
  }
  return Math.max(0, Math.min(1, d));
}

/** Traction multiplier: road = 1, deep mud floors at 0.22. */
export function tractionAt(depth, onRoad) {
  if (onRoad) return 1;
  return Math.max(0.22, Math.min(1, 1 - depth * 0.78));
}

/**
 * Advance a vehicle state {x,y,vx,vy,angle,bogged}.
 * input: {x,y} throttle stick, magnitude clamped to 1.
 * opts: {maxSpeed, mudDepth, traction, atlasMode, dt}
 */
export function stepVehicle(v, input, dt, opts = {}) {
  const maxSpeed = opts.maxSpeed ?? 320;
  const depth = opts.mudDepth ?? 0;
  let tr = opts.traction ?? tractionAt(depth, opts.onRoad ?? false);
  if (opts.atlasMode) tr = Math.max(0, Math.min(1, tr * 0.35 + 0.65));
  let ix = input.x, iy = input.y;
  const inLen = Math.hypot(ix, iy);
  if (inLen > 1) { ix /= inLen; iy /= inLen; }
  const driveScale = 0.15 + 0.85 * tr * tr;
  const desiredX = ix * maxSpeed * driveScale;
  const desiredY = iy * maxSpeed * driveScale;
  const grip = 1.2 + tr * 5.5;
  const k = Math.min(1, grip * dt);
  v.vx += (desiredX - v.vx) * k;
  v.vy += (desiredY - v.vy) * k;
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  const speed = Math.hypot(v.vx, v.vy);
  if (speed > 8) v.angle = Math.atan2(v.vy, v.vx);
  const straining = inLen > 0.25 && speed < maxSpeed * 0.35;
  if (!opts.atlasMode && depth > 0.62 && straining) v.bogged = (v.bogged || 0) + dt;
  else if (inLen <= 0.25 || depth <= 0.62) v.bogged = Math.max(0, (v.bogged || 0) - dt * 0.5);
  if ((v.bogged || 0) > 2.5 && inLen > 0.25) {
    const churn = 1 - Math.min(1, 2.5 * dt);
    v.vx *= churn; v.vy *= churn;
  }
  v.speed = speed;
  return v;
}

/** Advance a fictional pulse bolt: gravity arc + light drag. */
export function stepPulse(p, dt, gravity = 140) {
  p.vy += gravity * dt;
  const drag = 1 - Math.min(1, 0.12 * dt);
  p.vx *= drag; p.vy *= drag;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.life -= dt;
  return p;
}
