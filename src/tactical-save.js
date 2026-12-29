// Store local mission progress separately from renderer objects and navigation caches.
const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));

export function captureTacticalSession(tac, squadMode) {
  if (!tac || tac.done) return null;
  const keys = ["assignment", "player", "truck", "atlas", "motor", "points", "holdPos", "time", "commanderOrder", "station"];
  const data = { version: 1, squadMode };
  for (const key of keys) data[key] = copy(tac[key]);
  data.mates = tac.mates.map(({ name, role, x, y, angle, fatigue }) => ({ name, role, x, y, angle, fatigue }));
  return data;
}

export function restoreTacticalSession(tac, saved) {
  if (saved?.version !== 1 || saved.assignment?.id !== tac.assignment.id) return false;
  for (const key of ["player", "truck", "atlas", "motor", "points", "holdPos", "time", "commanderOrder", "station", "mates"]) {
    if (saved[key] != null) tac[key] = copy(saved[key]);
  }
  return true;
}
