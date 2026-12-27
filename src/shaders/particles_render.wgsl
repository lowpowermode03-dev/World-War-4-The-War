// WORLD WAR 4: THE WAR — GPU particle instanced quads (WebGPU render shader).
// Rain streaks align to velocity; snow and mud spray are soft billboards.
// The canvas backing store is premultiplied-alpha, so colours are pre-multiplied.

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

@group(0) @binding(0) var<storage, read> particles: array<Particle>;
@group(0) @binding(1) var<uniform> u: Uniforms;

struct VSOut {
    @builtin(position) pos: vec4<f32>,
    @location(0) alpha: f32,
    @location(1) kind: f32,
};

@vertex
fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VSOut {
    let p = particles[ii];
    var out: VSOut;
    if (p.life <= 0.0) {
        out.pos = vec4<f32>(0.0, 0.0, 0.0, 0.0);
        out.alpha = 0.0;
        out.kind = p.kind;
        return out;
    }
    var size = vec2<f32>(3.2, 3.2);
    var dir = vec2<f32>(0.0, 1.0);
    if (p.kind < 0.5) {
        // Rain / storm streak, stretched along velocity.
        size = vec2<f32>(1.4, 11.0);
        if (length(p.vel) > 0.001) { dir = normalize(p.vel); }
    } else if (p.kind < 1.5) {
        size = vec2<f32>(3.4, 3.4); // snowflake billboard
    } else {
        size = vec2<f32>(3.8, 3.8); // mud clod billboard
    }
    let corners = array<vec2<f32>, 6>(
        vec2<f32>(-0.5, -0.5), vec2<f32>(0.5, -0.5), vec2<f32>(-0.5, 0.5),
        vec2<f32>(-0.5, 0.5), vec2<f32>(0.5, -0.5), vec2<f32>(0.5, 0.5));
    let c = corners[vi % 6u];
    let perp = vec2<f32>(-dir.y, dir.x);
    let world = p.pos + perp * c.x * size.x + dir * c.y * size.y;
    out.pos = vec4<f32>(world.x / 960.0 * 2.0 - 1.0, 1.0 - world.y / 540.0 * 2.0, 0.0, 1.0);
    out.alpha = 0.6;
    out.kind = p.kind;
    return out;
}

@fragment
fn fs(in: VSOut) -> @location(0) vec4<f32> {
    var rgb = vec3<f32>(0.45, 0.32, 0.18);
    var a = in.alpha * 0.85;
    if (in.kind < 0.5) {
        rgb = vec3<f32>(0.62, 0.82, 1.0);
        a = in.alpha * 0.5;
    } else if (in.kind < 1.5) {
        rgb = vec3<f32>(1.0, 1.0, 1.0);
        a = in.alpha * 0.8;
    }
    // Canvas is premultiplied-alpha: emit rgb * a.
    return vec4<f32>(rgb * a, a);
}
