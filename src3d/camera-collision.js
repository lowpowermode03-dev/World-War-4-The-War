// Clip a camera boom against world-space boxes, leaving a small clearance.
export function clipCamera(target, desired, boxes, clearance = 0.3) {
  let fraction = 1;
  const axes = ["x", "y", "z"];
  const length = Math.hypot(desired.x-target.x, desired.y-target.y, desired.z-target.z);
  for (const box of boxes) {
    let enter = 0, exit = 1;
    for (const axis of axes) {
      const d = desired[axis] - target[axis], lo = box.min[axis], hi = box.max[axis];
      if (Math.abs(d) < 1e-8) { if (target[axis] < lo || target[axis] > hi) { exit = -1; break; } }
      else {
        const a = (lo-target[axis])/d, b = (hi-target[axis])/d;
        enter = Math.max(enter, Math.min(a,b)); exit = Math.min(exit, Math.max(a,b));
      }
      if (enter > exit) break;
    }
    if (enter <= exit && exit >= 0 && enter > 0.02) fraction = Math.min(fraction, Math.max(0.05, enter - clearance / Math.max(length, 1)));
  }
  return Object.fromEntries(axes.map(a => [a, target[a] + (desired[a]-target[a])*fraction]));
}
