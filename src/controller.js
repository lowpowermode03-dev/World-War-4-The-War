// Standard Gamepad mapping. Button edges prevent repeated order changes.
export function deadZone(value, threshold = 0.18) {
  if (!Number.isFinite(value) || Math.abs(value) <= threshold) return 0;
  return Math.sign(value) * Math.min(1, (Math.abs(value) - threshold) / (1 - threshold));
}

export function readController(pads, previous = []) {
  const pad = Array.from(pads || []).find(p => p?.connected && p.mapping === "standard");
  if (!pad) return { x: 0, y: 0, lookX: 0, lookY: 0, work: false, buttons: [], pressed: [] };
  const buttons = pad.buttons.map(b => !!b.pressed);
  return { x: deadZone(pad.axes[0]), y: deadZone(pad.axes[1]),
    lookX: deadZone(pad.axes[2]), lookY: deadZone(pad.axes[3]), work: !!buttons[0],
    buttons, pressed: buttons.map((v, i) => v && !previous[i]) };
}
