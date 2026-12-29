# Combined-arms integration and source notes

The existing Babylon.js renderer and persistent campaign remain the host project. The new `src/combined-arms.js` module is an engine-independent simulation layer so Babylon can render ground, fixed-wing, rotary-wing and naval entities without importing a second renderer.

## Implemented in this commit

- Tracked-vehicle movement with differential steering response, inertia, surface grip, rolling resistance, mud bogging and track condition.
- Abstract armor-facing and game-balance hit resolution. No real ammunition data, penetration tables, targeting instructions or weapon operating details.
- Fixed-wing game flight response: thrust, drag, lift, pitch, bank, heading, altitude and fuel.
- Helicopter collective/cyclic/yaw response, altitude, movement and fuel.
- Naval-unit movement, rudder response and fuel.
- Shared combined-arms world container, deterministic stepping interface and force-readiness summary.
- Automated smoke tests for every subsystem.

## Open-source projects reviewed

These projects informed subsystem boundaries and feature requirements. The code in `src/combined-arms.js` is an original implementation; it does not copy their source or assets.

- [Iron Ridge](https://github.com/dhb118/opentop) — MIT project; tank movement, terrain interaction, damageable urban environment and asset pipeline were reviewed. Its included asset credits are documented in its own `public/assets/ATTRIBUTION.md`; no external assets were copied here.
- [İrtifa / Gökyüzü](https://github.com/erendikmenn/gokyuzu) — Apache-2.0 project; aircraft/cockpit and browser flight-simulation architecture reviewed. No aircraft geometry or textures copied.
- [WebGL Flight Sim](https://github.com/webgl-games/flight-sim) — MIT project; browser flight/HUD/audio feature structure reviewed. Its Next.js app was not transplanted.
- [Arcade 3D](https://github.com/webgl-games/arcade-3d) — MIT project; multiplayer vehicle and destruction-sandbox architecture reviewed. Its app, backend, assets and code were not transplanted.
- [FlightCraft](https://github.com/flightcraft-sim/flightcraft) — Apache-2.0 project; 6-DOF flight-model concepts, aircraft system separation and failure-state design reviewed. Its Rust simulation is not directly compatible with this browser JS runtime.
- [Claude of Tanks](https://github.com/Kevin-Liu-01/Claude-of-Tanks) — reviewed only as a feature reference. Its `LICENSE-POLICY.md` reserves vehicle geometry, map/world data, generated assets and other listed content; none of those reserved assets or data are reused.

## Important integration boundary

The simulation module is ready for the Babylon scene to instantiate and render. Existing tactical controls and the campaign's persistent strategic layer are not silently replaced. Connecting every vehicle class to a playable cockpit/crew station, multiplayer replication, high-detail GLB models, sound banks and persistent logistics is separate work and requires scene/UI wiring and suitable licensed assets. This commit does not claim those visual/content layers are finished.
