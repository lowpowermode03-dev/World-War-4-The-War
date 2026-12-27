//! WORLD WAR 4: THE WAR — mud / vehicle / pulse physics core (Rust port).
//!
//! Mirrors `native/cpp/mud_physics.hpp` and `src/physics.js` algorithm for
//! algorithm: wet-earth patches, traction-loss driving with lateral slide,
//! bogging in axle-deep mud (huge walkers bridge it), and fictional
//! pulse-bolt kinematics. Pure `std`, no external crates, no unsafe code.
//! All pulses are invented game projectiles — pure kinematics only.

/// 2D vector used for positions, velocities and throttle input.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Vec2 {
    pub x: f32,
    pub y: f32,
}

impl Vec2 {
    pub const fn new(x: f32, y: f32) -> Self {
        Vec2 { x, y }
    }
    pub fn length(self) -> f32 {
        (self.x * self.x + self.y * self.y).sqrt()
    }
    pub fn normalized(self) -> Vec2 {
        let l = self.length();
        if l > 1e-6 {
            Vec2::new(self.x / l, self.y / l)
        } else {
            Vec2::new(0.0, 0.0)
        }
    }
}

impl std::ops::Add for Vec2 {
    type Output = Vec2;
    fn add(self, rhs: Vec2) -> Vec2 {
        Vec2::new(self.x + rhs.x, self.y + rhs.y)
    }
}
impl std::ops::Sub for Vec2 {
    type Output = Vec2;
    fn sub(self, rhs: Vec2) -> Vec2 {
        Vec2::new(self.x - rhs.x, self.y - rhs.y)
    }
}
impl std::ops::Mul<f32> for Vec2 {
    type Output = Vec2;
    fn mul(self, s: f32) -> Vec2 {
        Vec2::new(self.x * s, self.y * s)
    }
}
impl std::ops::AddAssign for Vec2 {
    fn add_assign(&mut self, rhs: Vec2) {
        self.x += rhs.x;
        self.y += rhs.y;
    }
}

/// One elliptical patch of deep wet earth.
#[derive(Clone, Copy, Debug)]
pub struct MudPatch {
    pub center: Vec2,
    pub rx: f32,
    pub ry: f32,
    pub depth: f32,
}

/// Wet-earth field: base saturation plus elliptical deep patches.
#[derive(Clone, Debug)]
pub struct MudField {
    pub base: f32,
    pub patches: Vec<MudPatch>,
}

impl MudField {
    pub fn new(base: f32, patches: Vec<MudPatch>) -> Self {
        MudField { base, patches }
    }
    /// Returns 0 (dry) .. 1 (axle-deep) at world position `(x, y)`.
    pub fn sample(&self, x: f32, y: f32) -> f32 {
        let mut d = self.base;
        for p in &self.patches {
            let qx = (x - p.center.x) / p.rx;
            let qy = (y - p.center.y) / p.ry;
            let q = qx * qx + qy * qy;
            if q < 1.0 {
                d = d.max(p.depth * (1.0 - q).powf(0.7));
            }
        }
        d.clamp(0.0, 1.0)
    }
}

/// Traction multiplier: road = 1, deep mud bottoms out near 0.24.
pub fn traction(mud_depth: f32, on_road: bool) -> f32 {
    if on_road {
        1.0
    } else {
        (1.0 - mud_depth * 0.78).clamp(0.22, 1.0)
    }
}

/// A ground vehicle (truck) or huge walker (Atlas) integrated on the mud field.
#[derive(Clone, Copy, Debug)]
pub struct Vehicle {
    pub pos: Vec2,
    pub vel: Vec2,
    pub heading: f32,
    /// Seconds spent axle-deep while straining to move.
    pub bogged: f32,
    /// Huge walkers spread their load over legs and bridge the mud.
    pub in_atlas_mode: bool,
}

impl Vehicle {
    pub fn new(pos: Vec2) -> Self {
        Vehicle {
            pos,
            vel: Vec2::new(0.0, 0.0),
            heading: 0.0,
            bogged: 0.0,
            in_atlas_mode: false,
        }
    }

    /// One fixed step. `input` is the throttle stick, magnitude 0..1.
    pub fn step(&mut self, input: Vec2, dt: f32, max_speed: f32, mud_depth: f32, on_road: bool) {
        let in_len = input.length();
        let input = if in_len > 1.0 { input.normalized() } else { input };
        let mut tr = traction(mud_depth, on_road);
        if self.in_atlas_mode {
            tr = (tr * 0.35 + 0.65).clamp(0.0, 1.0);
        }
        let drive_scale = 0.15 + 0.85 * tr * tr;
        let desired = input * (max_speed * drive_scale);
        let grip = 1.2 + tr * 5.5;
        let k = (grip * dt).min(1.0);
        self.vel = self.vel + (desired - self.vel) * k;
        self.pos += self.vel * dt;
        if self.vel.length() > 8.0 {
            self.heading = self.vel.y.atan2(self.vel.x);
        }
        let straining = in_len > 0.25 && self.vel.length() < max_speed * 0.35;
        if !self.in_atlas_mode && mud_depth > 0.62 && straining {
            self.bogged += dt;
        } else if in_len <= 0.25 || mud_depth <= 0.62 {
            self.bogged = (self.bogged - dt * 0.5).max(0.0);
        }
        if self.bogged > 2.5 && in_len > 0.25 {
            let churn = 1.0 - (2.5 * dt).min(1.0);
            self.vel = self.vel * churn;
        }
    }
}

/// Fictional pulse bolt: pure kinematics (gravity arc + drag), no real data.
#[derive(Clone, Copy, Debug)]
pub struct Pulse {
    pub pos: Vec2,
    pub vel: Vec2,
    pub life: f32,
}

impl Pulse {
    pub fn new(pos: Vec2, vel: Vec2) -> Self {
        Pulse { pos, vel, life: 1.2 }
    }
    pub fn step(&mut self, dt: f32, gravity: f32) {
        self.vel.y += gravity * dt;
        self.vel = self.vel * (1.0 - (0.12 * dt).min(1.0));
        self.pos += self.vel * dt;
        self.life -= dt;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn field() -> MudField {
        MudField::new(
            0.1,
            vec![MudPatch {
                center: Vec2::new(200.0, 200.0),
                rx: 90.0,
                ry: 60.0,
                depth: 0.95,
            }],
        )
    }

    #[test]
    fn mud_is_deepest_at_centre() {
        let m = field();
        assert!(m.sample(200.0, 200.0) > 0.9);
        assert!(m.sample(290.0, 200.0) < 0.2);
        assert!((m.sample(900.0, 500.0) - 0.1).abs() < 1e-6);
    }

    #[test]
    fn traction_ordering() {
        assert!(traction(0.0, true) > traction(0.1, false));
        assert!(traction(0.1, false) > traction(0.95, false));
    }

    #[test]
    fn road_beats_mud_and_atlas_bridges_it() {
        let drive = |depth: f32, road: bool, atlas: bool| {
            let mut v = Vehicle::new(Vec2::new(0.0, 0.0));
            v.in_atlas_mode = atlas;
            for _ in 0..240 {
                v.step(Vec2::new(1.0, 0.0), 1.0 / 60.0, 320.0, depth, road);
            }
            v
        };
        let road = drive(0.0, true, false);
        let mire = drive(0.95, false, false);
        assert!(road.pos.x > mire.pos.x * 1.8);
        assert!(mire.bogged > 2.0, "axle-deep truck bogs, got {}", mire.bogged);
        let atlas = drive(0.95, false, true);
        assert_eq!(atlas.bogged, 0.0);
        assert!(atlas.pos.x > mire.pos.x);
    }

    #[test]
    fn pulses_arc_and_expire() {
        let mut p = Pulse::new(Vec2::new(0.0, 0.0), Vec2::new(400.0, -60.0));
        let vy0 = p.vel.y;
        for _ in 0..30 {
            p.step(1.0 / 60.0, 140.0);
        }
        assert!(p.vel.y > vy0);
        assert!(p.pos.x > 150.0);
        assert!(p.life > 0.0);
    }
}
