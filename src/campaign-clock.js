// One simulation hour equals one wall-clock hour at 1×. Fractional time is saved.
export const HOUR_MS = 3600000;
export const MAX_CATCHUP_HOURS = 720;

export function advanceCampaignClock(state, now, speed, tick) {
  if (!state.clock) state.clock = { wallAt: state.lastSeenAt ?? now, creditMs: 0 };
  const clock = state.clock;
  const elapsed = Math.max(0, now - clock.wallAt);
  clock.wallAt = now;
  if (!(speed > 0)) return { hours: 0, events: [], capped: false };
  const credit = (clock.creditMs || 0) + elapsed * speed;
  const due = Math.floor(credit / HOUR_MS);
  clock.creditMs = credit % HOUR_MS;
  const hours = Math.min(due, MAX_CATCHUP_HOURS), events = [];
  for (let i = 0; i < hours; i++) events.push(...tick(state, true));
  return { hours, events: events.slice(-24), capped: due > hours };
}
