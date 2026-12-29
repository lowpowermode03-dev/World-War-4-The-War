# Field campaign systems

The Babylon battlefield remains the default view for an active campaign. A new
campaign begins with an emergency-aid assignment in the Bangladesh sector.
The named local sectors are fictional map abstractions associated with country
contexts. They do not represent surveyed real-world terrain or borders.

## Running and building

Use Node.js 20 or newer. Run `npm start` and open `http://127.0.0.1:8000`.
The checked-in Babylon bundle works without installing dependencies. To rebuild
it, run `npm ci` followed by `npm run build:babylon`. Run `npm test` for the
simulation and navigation checks.

## Campaign time and persistence

At 1×, an hour of campaign time takes one real hour. The 4× and 120× settings
accelerate the clock, and pause stops local progression. The saved clock retains
partial hours across sessions. A return processes up to 720 simulation hours of
elapsed time. Excess time is discarded to bound catch-up work. Campaigns are
stored in browser local storage on the current device. They are independent
between browsers and devices. A server-authoritative shared world is not deployed.

Starting another operation retains regional conditions, supply routes, active
operations, the country simulation and the service record. Local assignment
progress is saved along with the player's position and squad. The regional
network moves five kinds of supplies over roads, rail, rivers and sea routes.
Weather and infrastructure affect route reliability. Relief, medical and
engineering operations take 48–168 progress hours and can be delayed or suspended
by shortages. The map inspector shows the current operation and route reliability.

## Controls and presentation

Move with WASD, arrows, the touch stick or the left stick of a standard gamepad.
Hold E, the touch work button or gamepad A to work at a marked site. Gamepad B
boards or leaves a vehicle and X cycles squad orders. The right stick controls
the 3D camera. V cycles the existing views. The settings screen offers graphics
quality and optional spatial ambience, footsteps and radio tones. Audio starts
after a user gesture. The 3D scene uses WebGL for compatibility, with a 2D fallback.
The separate optional particle layer can use WebGPU when available.

Squad movement uses a bounded grid search and obstacle checks. Characters keep
their movement state and fatigue across local saves. Camera clipping limits the
third-person boom against buildings and trees. Graphics quality adjusts render
resolution and shadows.

## Scope and remaining production work

This is a browser simulation with a local campaign and a small playable sector.
The existing combined-arms prototype and vehicle systems remain in the project.
Large streaming terrain, a shared server, persistent physical destruction,
fully playable air and naval crew stations, extensive authored animation and
AAA-quality art and audio remain production work. The regional operations are
abstract simulations of support activity. They do not provide real-world
operational planning.

## Reference review

The following projects were reviewed for architecture and licensing. No source
or assets were copied into this change.

| Project | License and relevant observations |
| --- | --- |
| [Iron Ridge / OpenTop](https://github.com/dhb118/opentop) | MIT. Separate world model and presentation. |
| [Claude of Tanks](https://github.com/wangzy/claude-of-tanks) | MIT with reserved content. Its [license policy](https://github.com/wangzy/claude-of-tanks/blob/main/LICENSE-POLICY.md) excludes specified vehicle, map and asset content. None was reused. |
| [İrtifa / Gökyüzü](https://github.com/erendikmenn/gokyuzu) | Apache-2.0. Reviewed its synthesized audio lifecycle. |
| [WebGL Flight Sim](https://github.com/webgl-games/flight-sim) | MIT. Browser simulation and HUD separation. |
| [Arcade 3D](https://github.com/webgl-games/arcade-3d) | MIT. Reviewed audio engine lifecycle and volume controls. |
| [FlightCraft](https://github.com/flightcraft-sim/flightcraft) | Apache-2.0. Reviewed recorded weather targets and fixed-tick transitions. |

The existing implementation is original project code. Review each upstream
license and any asset-specific notices before future reuse.
