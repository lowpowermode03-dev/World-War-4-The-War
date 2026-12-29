// Procedural environmental sound. All distances are local game coordinates.
export function segmentOccluded(a, b, buildings) {
  return buildings.some(r => {
    let low = 0, high = 1;
    for (const [origin, direction, min, max] of [[a.x, b.x-a.x, r.x, r.x+r.w], [a.y, b.y-a.y, r.y, r.y+r.h]]) {
      if (Math.abs(direction) < 1e-6) { if (origin < min || origin > max) return false; }
      else {
        const t1 = (min-origin)/direction, t2 = (max-origin)/direction;
        low = Math.max(low, Math.min(t1,t2)); high = Math.min(high, Math.max(t1,t2));
        if (low > high) return false;
      }
    }
    return high > 0.02 && low < 0.98;
  });
}

export function soundPosition(listener, source, buildings = []) {
  const dx = source.x - listener.x, dy = source.y - listener.y;
  const distance = Math.hypot(dx, dy);
  const occluded = segmentOccluded(listener, source, buildings);
  return { gain: (1 / (1 + (distance / 110) ** 2)) * (occluded ? 0.32 : 1),
    pan: Math.max(-1, Math.min(1, dx / 180)), cutoff: occluded ? 650 : 6500 };
}

export class FieldAudio {
  constructor() { this.ctx = null; this.master = null; this.ambient = null; this.engine = null; this.elapsed = 0; this.step = 0; }
  unlock() {
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        const c = this.ctx = new Audio();
        this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = this.noise.getChannelData(0); let last = 0;
        for (let i = 0; i < data.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.08) / 1.08; data[i] = last * 3; }
        const noise = c.createBufferSource(); noise.buffer = this.noise; noise.loop = true;
        const filter = c.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 500;
        const gain = c.createGain(); gain.gain.value = 0; noise.connect(filter).connect(gain).connect(this.master); noise.start();
        this.ambient = { gain, filter };
        const osc = c.createOscillator(); osc.type = "triangle";
        const eg = c.createGain(), pan = c.createStereoPanner(); eg.gain.value = 0;
        osc.connect(eg).connect(pan).connect(this.master); osc.start();
        this.engine = { osc, gain: eg, pan };
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    } catch { /* Audio is optional on devices without Web Audio. */ }
  }
  update(dt, enabled, tac, listener) {
    if (!this.ctx || !this.master) return;
    const c = this.ctx, now = c.currentTime, active = !!(enabled && tac && listener);
    this.master.gain.setTargetAtTime(active ? 0.55 : 0, now, 0.08);
    if (!active) return;
    this.elapsed += dt; this.step += dt;
    if (this.elapsed >= 0.1) {
      this.elapsed = 0;
      const weather = tac.region.weather;
      this.ambient.gain.gain.setTargetAtTime(["Rain", "Storm", "Wind", "Snow"].includes(weather) ? 0.14 : 0.045, now, 0.2);
      this.ambient.filter.frequency.setTargetAtTime(weather === "Rain" || weather === "Storm" ? 1600 : 450, now, 0.2);
      const sources = [tac.player.inTruck && tac.truck, tac.atlas.piloted && tac.atlas,
        tac.player.inVehicle && tac.motor?.[tac.player.inVehicle]].filter(Boolean);
      const nearest = sources.map(s => ({ s, pos: soundPosition(listener, s, tac.buildings) })).sort((a,b) => b.pos.gain-a.pos.gain)[0];
      const running = nearest && (nearest.s === tac.atlas ? nearest.s.piloted : nearest.s === tac.truck ? tac.player.inTruck : tac.player.inVehicle && tac.motor[tac.player.inVehicle] === nearest.s);
      this.engine.gain.gain.setTargetAtTime(running ? nearest.pos.gain * 0.08 : 0, now, 0.12);
      if (nearest) { this.engine.pan.pan.setTargetAtTime(nearest.pos.pan, now, 0.12); this.engine.osc.frequency.setTargetAtTime(42 + Math.hypot(nearest.s.vx || 0, nearest.s.vy || 0) * 0.12, now, 0.12); }
    }
    const speed = Math.hypot(tac.player.vx || 0, tac.player.vy || 0);
    if (!tac.player.inTruck && !tac.player.inVehicle && !tac.atlas.piloted && speed > 30 && this.step > (speed > 120 ? 0.32 : 0.48)) {
      this.step = 0;
      const source = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
      source.buffer = this.noise; f.type = "lowpass"; f.frequency.value = 900;
      g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      source.connect(f).connect(g).connect(this.master); source.start(now, Math.random()); source.stop(now + 0.13);
      source.onended = () => { source.disconnect(); f.disconnect(); g.disconnect(); };
    }
  }
}
