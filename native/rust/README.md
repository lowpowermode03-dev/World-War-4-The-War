# ww4-mud-physics (Rust)

Dependency-free Rust port of the mud/vehicle/pulse physics core used by the
production WebGPU build. The browser prototype plays the identical maths via
`src/physics.js`; `native/cpp/mud_physics.hpp` is the C++17 original.

```bash
cargo test            # unit tests mirror the C++ assertions
cargo run --release   # road vs mud vs Atlas-walker demo drive
```

No unsafe code, no external crates — drop it into a wasm32/WebGPU engine as-is.
