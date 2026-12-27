// WORLD WAR 4: THE WAR — GPU particle update (WebGPU compute shader).
// Buffer layout (4096 particles × 32B):
//   [0..3072)  weather: rain (kind 0) / snow (kind 1), kind set by uniform
//   [3072..4096) spray: mud kicked up by vehicles & pulses (kind 2)
// Uniforms (40B): dt, time, kind, windX, windY, count, burstX, burstY, burst, pad

struct Particle {
    pos: vec2<f32>,
    vel: vec2<f32>,
    life: f32,
    kind: f32,
    seed: f32,
    pad: f32,
};

struct Uniforms {
    dt: f32,
    time: f32,
    kind: f32,
    windX: f32,
    windY: f32,
    count: f32,
    burstX: f32,
    burstY: f32,
    burst: f32,
    pad: f32,
};

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> u: Uniforms;

fn hash(n: f32) -> f32 {
    return fract(sin(n) * 43758.5453123);
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u32(u.count)) { return; }
    var p = particles[i];
    let weatherCount = 3072u;

    if (i < weatherCount) {
        if (u.kind > 2.5) { p.life = 0.0; particles[i] = p; return; } // fog/clear: no precipitation
        // Weather precipitation: falls, drifts with wind, snow sways.
        p.life -= u.dt;
        var sway = 0.0;
        if (u.kind > 0.5 && u.kind < 1.5) {
            sway = sin(u.time * 1.7 + p.seed * 40.0) * 18.0;
        }
        p.pos = vec2<f32>(
            p.pos.x + (p.vel.x + u.windX + sway) * u.dt,
            p.pos.y + (p.vel.y + u.windY) * u.dt);
        if (p.life <= 0.0 || p.pos.y > 545.0 || p.pos.x < -20.0 || p.pos.x > 980.0) {
            let r1 = hash(p.seed * 12.9898 + u.time * 0.137);
            let r2 = hash(p.seed * 78.233 + u.time * 0.291);
            p.pos = vec2<f32>(r1 * 960.0, -10.0 - r2 * 80.0);
            if (u.kind < 0.5) {
                p.vel = vec2<f32>(-90.0, 850.0);
                p.kind = 0.0;
            } else if (u.kind < 1.5) {
                p.vel = vec2<f32>(-8.0, 70.0);
                p.kind = 1.0;
            } else {
                p.vel = vec2<f32>(-160.0, 1050.0);
                p.kind = 0.0;
            }
            p.life = 1.4 + r2 * 1.2;
        }
    } else {
        // Mud spray / impact bursts around the player's vehicle & pulses.
        if (u.burst > 0.5) {
            p.life -= u.dt * 1.6;
            p.pos = p.pos + p.vel * u.dt;
            p.vel.y += 520.0 * u.dt;
            if (p.life <= 0.0) {
                let r1 = hash(p.seed * 91.17 + u.time * 7.31);
                let r2 = hash(p.seed * 17.73 + u.time * 5.97);
                p.pos = vec2<f32>(u.burstX + (r1 - 0.5) * 16.0, u.burstY + (r2 - 0.5) * 10.0);
                p.vel = vec2<f32>((r1 - 0.5) * 260.0, -60.0 - r2 * 180.0);
                p.life = 0.35 + r2 * 0.5;
                p.kind = 2.0;
            }
        } else {
            p.life = 0.0;
        }
    }
    particles[i] = p;
}
