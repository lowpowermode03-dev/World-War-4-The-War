// Local navigation for squadmates. Grid paths are refreshed at a bounded rate.
const W = 48, H = 27, CELL = 20;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const index = (x, y) => clamp(Math.floor(y / CELL), 0, H - 1) * W + clamp(Math.floor(x / CELL), 0, W - 1);
const center = i => ({ x: (i % W + 0.5) * CELL, y: (Math.floor(i / W) + 0.5) * CELL });

export function createNavigationGrid(buildings, radius = 10) {
  const blocked = new Uint8Array(W * H);
  for (let i = 0; i < blocked.length; i++) {
    const p = center(i);
    blocked[i] = buildings.some(b => p.x >= b.x - radius && p.x <= b.x + b.w + radius && p.y >= b.y - radius && p.y <= b.y + b.h + radius) ? 1 : 0;
  }
  return blocked;
}

function nearestOpen(grid, start) {
  if (!grid[start]) return start;
  const q = [start], seen = new Uint8Array(W * H); seen[start] = 1;
  for (let n = 0; n < q.length; n++) {
    const i = q[n], x = i % W, y = Math.floor(i / W);
    if (!grid[i]) return i;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen[j]) { seen[j] = 1; q.push(j); }
    }
  }
  return -1;
}

export function openSquadPosition(grid, p) {
  const i = index(p.x, p.y), open = nearestOpen(grid, i);
  return open < 0 || open === i ? { x: p.x, y: p.y } : center(open);
}

export function findSquadPath(grid, from, to) {
  const start = nearestOpen(grid, index(from.x, from.y)), goal = nearestOpen(grid, index(to.x, to.y));
  if (start < 0 || goal < 0) return [];
  const parent = new Int32Array(W * H).fill(-1), cost = new Int32Array(W * H).fill(-1);
  const queue = [start]; cost[start] = 0;
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n];
    if (i === goal) {
      const path = [];
      for (let j = goal; j !== start; j = parent[j]) path.push(center(j));
      path.reverse();
      if (!grid[index(to.x, to.y)]) path.push({ x: clamp(to.x, 10, 950), y: clamp(to.y, 10, 530) });
      return path;
    }
    const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H || grid[j] || cost[j] >= 0) continue;
      cost[j] = cost[i] + 1; parent[j] = i; queue.push(j);
    }
  }
  return [];
}

export function stepSquadmate(m, target, grid, buildings, dt) {
  m.repath = (m.repath || 0) - dt;
  const moved = !m.goal || Math.hypot(target.x - m.goal.x, target.y - m.goal.y) > 35;
  if (m.repath <= 0 && (moved || !m.path?.length)) {
    m.path = findSquadPath(grid, m, target); m.goal = { ...target }; m.repath = 0.7;
  }
  while (m.path?.length && Math.hypot(m.path[0].x - m.x, m.path[0].y - m.y) < 8) m.path.shift();
  const next = m.path?.[0];
  const dx = next ? next.x - m.x : 0, dy = next ? next.y - m.y : 0, d = Math.hypot(dx, dy);
  m.fatigue = clamp((m.fatigue || 0) + (d > 8 ? dt * 0.12 : -dt * 0.08), 0, 100);
  const speed = 145 * (1 - m.fatigue / 180);
  const step = Math.min(d, speed * dt);
  const vx = d ? dx / d * step : 0, vy = d ? dy / d * step : 0;
  const clear = (x, y) => !buildings.some(b => x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 8 && y < b.y + b.h + 8);
  if (clear(m.x + vx, m.y)) m.x = clamp(m.x + vx, 10, 950);
  if (clear(m.x, m.y + vy)) m.y = clamp(m.y + vy, 10, 530);
  m.vx = dt ? vx / dt : 0; m.vy = dt ? vy / dt : 0;
  if (d > 8) m.angle = Math.atan2(dy, dx);
  return m;
}
