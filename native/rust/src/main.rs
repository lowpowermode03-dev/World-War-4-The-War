//! Demo: drive the same throttle on road vs. axle-deep mud and compare.
//! Run with: cargo run --release   (tests: cargo test)

use ww4_mud_physics::{traction, MudField, MudPatch, Vec2, Vehicle};

fn main() {
    let mud = MudField::new(
        0.1,
        vec![MudPatch {
            center: Vec2::new(200.0, 200.0),
            rx: 90.0,
            ry: 60.0,
            depth: 0.95,
        }],
    );
    println!("mud depth at patch centre: {:.2}", mud.sample(200.0, 200.0));
    println!("traction road/dry/deep: {:.2} / {:.2} / {:.2}",
        traction(0.0, true), traction(0.1, false), traction(0.95, false));

    for (label, depth, road, atlas) in [
        ("truck on road", 0.0f32, true, false),
        ("truck in deep mud", 0.95, false, false),
        ("ATLAS walker in deep mud", 0.95, false, true),
    ] {
        let mut v = Vehicle::new(Vec2::new(0.0, 0.0));
        v.in_atlas_mode = atlas;
        for _ in 0..180 {
            v.step(Vec2::new(1.0, 0.0), 1.0 / 60.0, 320.0, depth, road);
        }
        println!("{label:26} travelled {:6.0}px  bogged {:.1}s", v.pos.x, v.bogged);
    }
}
