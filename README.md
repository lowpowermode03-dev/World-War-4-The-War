# WORLD WAR 4: THE WAR

A persistent, seven-day fictional war — built from the
[90-page production prompt](World_War_4_The_War_90_Page_Essay_Prompt.md) in this repository.

**You don't play matches. You play an operation.** Seven simulated days, four theaters,
twelve regions, one shared map that keeps moving while you're away. Deliver supplies,
repair power and water, run aid points, restore relays, survey the truth, support
civilians, hold routes open. When you leave, the world carries on through weather,
logistics and AI formations; when you return, the War Chronicle tells you what changed —
and everything you repaired is still repaired.

## Play it

The checked-in build runs on any static server. With Node.js installed:

```bash
npm start          # python3 http.server on 0.0.0.0:8000
# then open http://localhost:8000
```

Or just open `index.html` through any static host (e.g. deploy this repo as-is to Vercel).

- **Move:** `WASD` / arrow keys, or the on-screen joystick (touch works)
- **Work at a marked point:** hold `E` (or the WORK button)
- **Truck:** `F` near the truck — delivery work travels faster than boots
- **Pulse carbine:** `Q` toggles the fictional PC-7 Lantern (non-lethal: it *shuts down* patrol units and the siege platform's shield nodes — mouse aims, click/Space fires, watch the heat bar)
- **Atlas hauler:** `G` near the huge walker (top-right) pilots it. Four legs bridge deep mud that bogs truck wheels
- **Mud:** dark patches are physics, not decoration — grip, slide and bogging follow the shared mud model below; roads are fast and sure
- **Squad:** Follow / Hold / Assist orders; your squad screens opposing patrols that would pause your work
- **Roles:** Transport, Engineering, Medical, Comms, Recon, Frontline, Command — changeable any time; every role can do every task

Time runs compressed in this prototype (1 sim-hour ≈ 12s at 1×; 4× available, pause too),
so a full seven-day operation can be played through in a few sittings. The production
design runs it in real days — the simulation rules don't change, only the clock.

Your campaign saves automatically on this device. Close the tab, come back tomorrow:
the world will have advanced (capped catch-up), and you'll get a "while you were away"
briefing instead of a reset.

## Opening scenario — a global crisis, every country in play

The campaign opens with a **fictional Indian invasion of Bangladesh**. Dhaka appeals to China; India
deepens an intelligence/technology/diplomatic partnership with Israel; Iran enters on its own track.
From there the crisis is genuinely global: **all 197 represented countries** (see `src/countries.js`)
have governments, fictional leadership, economies, stances and decision-making, and they join blocs,
mediate, sanction, evacuate or stay neutral *dynamically* as the week develops. Open the **Global
Crisis** tab to watch alignment waves, support mediation/aid/statement initiatives country by country,
and manage the strategic layer:

- **Crisis level, market panic and humanitarian need** move with world events and your field work.
- **Nuclear deterrence is simulated at the strategic level only** — nine nuclear-armed states with
  abstract deterrent indices and alert postures (Routine → Maximum alert) driven by the crisis.
  Near-launch incidents (false alarms, misread alerts) give you hours to choose stand-downs,
  statements, hotlines or emergency mediation. Let postures sit at maximum through an extreme crisis
  and deterrence can fail catastrophically — fallout zones, worldwide economic shock, a forced
  ceasefire. The system is built so restraint wins.
- **Persistence extends worldwide:** governments keep deciding while you're offline, and the Chronicle
  records every intervention, summit and stand-down.

## Tech stack — C++, Rust, WebGPU shaders, and the browser mirror

- **`native/cpp/`** — C++17 mud/vehicle/pulse physics core (`mud_physics.hpp`, zero dependencies) with a test harness: `make -C native/cpp test` (verified: road 918px vs deep mud 165px in 3s).
- **`native/rust/`** — the same core ported to dependency-free Rust (`cargo test` / `cargo run --release`): identical mud sampling, traction, bogging, Atlas-leg bridging and pulse kinematics, ready to drop into a wasm32/WebGPU engine.
- **`src/shaders/*.wgsl` + `src/webgpu.js`** — real WebGPU compute + render shaders: 4,096 GPU particles (rain streaks aligned to velocity, swaying snow, mud-clod bursts from vehicles and pulses) on an overlay canvas, with graceful Canvas2D fallback when WebGPU is unavailable.
- **`src/physics.js`** — the browser-playable mirror of the native cores (algorithm-identical, covered by `tests/physics.smoke.mjs`), so the prototype you can play today and the native build evolve together.

## What's inside

| Path | What it is |
|---|---|
| `index.html`, `styles.css` | Operations Room, Operational Map, Tactical view, War Chronicle, Service Record, Access & Settings |
| `src/sim.js` | The persistent campaign simulation: 12 regions × (control, services, supplies, stability, morale, weather), fronts, assignments, outcomes — pure logic, testable in Node |
| `src/countries.js` | All 197 represented countries (continent, population, capital, nuclear-armed flags) feeding the global crisis layer |
| `src/physics.js` + `src/webgpu.js` + `src/shaders/` | Mud/vehicle/pulse physics mirror + WebGPU particle shaders (compute & render WGSL) |
| `native/cpp/`, `native/rust/` | C++17 and Rust physics cores with tests — the production engine's simulation heart |
| `src/app.js` | UI + tactical layer (squad AI, civilians, patrols, truck, weather/day-night rendering, radio net, accessibility settings) |
| `supabase/schema.sql` | Server-authoritative persistence schema for the production build (campaigns, regions, player records, idempotent action log, chronicle) |
| `docs/SPEC_MAP.md` | Page-by-page map from the 90-page prompt to what's playable now vs. the AAA production roadmap |
| `assets/cover.jpg` | Key art for the title/hero band |
| `tests/sim.smoke.mjs` | Simulation smoke tests (`npm test`) |

## Design commitments (from the prompt)

- **Logistics is gameplay.** Shortages are readable, routes matter, repairs persist.
- **Success is measured beyond combat** — deliveries, repairs, medical aid, recon, relay work and teamwork fill your Service Record. Cosmetic unlocks only; nothing is pay-to-win.
- **No attendance traps.** Operations last days; leaving is safe, returning is briefed, and quiet/support work is real work.
- **A fictional world, respectfully built.** All factions, places and equipment are invented; combat is non-graphic (patrols pause work — they don't gore); civilians are people with routines, not props.
- **Multiple endings.** Hopeful settlement, fragile settlement, or prolonged crisis — decided by the condition of the world you all built, then archived permanently in the Chronicle.

## Status

Playable prototype (`v0.2.0`), single-player with AI formations and 197 simulated
countries standing in for the wider war. The production roadmap — 3D vertical slice → persistent-server public test →
full-scale launch — is in [`docs/SPEC_MAP.md`](docs/SPEC_MAP.md#production-roadmap-pages-83-85-implemented-as-process).

Run the tests:

```bash
npm test
```


## v0.3 — Soldier-first service: equipment, chain of command, career

You are one soldier in a world-spanning war, not the general staff. Other
players (and AI stand-ins) hold command above you; when they log off, the
duty staff covers their desk and the Chronicle says so.

- **World equipment catalog** (`src/equipment.js`): 53 vehicle-family
  archetypes — MBTs, IFVs, APCs, fighters, strategic bomber, attack and
  transport helicopters, drones, destroyers, submarines, artillery,
  air-defence, transport aircraft, logistics/engineer vehicles — with
  abstract 0–100 simulation indices only (no real specifications). Every one
  of the 197 countries gets a deterministic fictional inventory profile;
  the ten majors have hand-authored fleets. Inspect any country in the
  Global Crisis tab to see its inventory.
- **Chain of command**: timestamped orders with their source, an
  "Accept top order" flow, and rank/qualification-gated command actions —
  officer support priorities, ISR passes (Recon/Communications), transport
  lifts (Logistics), general-staff summits. Commanders above you are
  named; AI coverage is explicit when they are away.
- **Persistent career**: Recruit → General (18 ranks). Promotion boards
  weigh career score, lifetime missions, teamwork, reliability on accepted
  orders, leadership, medals, qualifications and *available vacancies* —
  there is no kill stat anywhere in the game, so rank cannot be ground.
  Ten specializations (Infantry → Military Police) gate equipment and
  duties: marksman rifle & optics (Recon), APC/tank operation and the
  anti-armour launcher (Armour/Engineering), helicopter seat (Aviation),
  fast repairs (Engineering), transport lifts (Logistics)…
- **Vehicles with interiors**: APC, tank and helicopter join the truck and
  Atlas walker as enterable vehicles (F). Driver/gunner/commander stations
  do different things; hull, pulse-cell ammunition and launcher loads are
  tracked; knocked-out vehicles are repaired on foot (hold E), ammo reloads
  at HQ, storms slow helicopters, tanks shrug off mud that bogs wheels.
- **Infantry loadout**: six fictional pulse weapons (keys 1–6) — sidearm,
  assault rifle, marksman rifle, suppressive gun, scatter gun, anti-armour
  launcher — plus night vision (N) and thermal sight (T) rendering.
- **Wounds, evacuation, death**: hostile pulse fire and siege platforms can
  wound you. Below critical health you are evacuated (or captured and
  exchanged — POW flow), recovering over sim-hours while the world moves on.
  Refuse evacuation and keep fighting if you dare: if you die, the rank
  resets for your replacement but your memorial record, decorations and
  lifetime missions stay in the Service Record forever.
- **Service Record** shows rank, unit, time served, missions, reliability,
  leadership, difficult-condition service, wounds/deaths, clean-or-not
  disciplinary standing, promotion history, medals, qualifications, and
  your memorial record.


## v0.4 — 3D battlefield: modelled soldiers, uniforms, cameras (key V)

Press **V** in the tactical view to cycle **2D → third-person → first-person
→ cinematic**. The simulation never changes — this is a presentation layer
over the same ground truth (same mud patches, roads, buildings, vehicles,
pulses, wounds, fatigue).

- **Procedural 3D soldiers** (`src3d/`): full skeletal hierarchies with
  two-bone IK weapon grips, individually articulated fingers, and gait
  phase locked to ground speed (no foot-skating). Every soldier is a
  distinct seeded identity — height, build, skin tone, hair style/colour,
  beard, scar, age/posture — with eyes, brows, nose, mouth, ears and
  expressions (focus when aiming, grimace when wounded, blinking).
- **Faction uniforms**: canvas-generated camouflage (albedo + roughness +
  weave bump) per faction — Lantern urban, Indian woodland, Bangladeshi
  jungle, PLA digital pixel pattern, IDF desert, Iranian mix, plus
  woodland/desert/urban/arctic/jungle for the rest of the world. Role kit:
  helmets, caps, pilot headsets, vests with pouches, packs with sprung
  radio antennae, knee pads, boots, gloves, ghillie hood for recon,
  medic/MP bands — and chest patches carrying flag colours, unit chevron,
  name tape and your actual rank insignia.
- **Animation adapts to state**: walk/run/crouch/kneel-to-work/crawl/prone/
  seated-in-vehicle poses; wounded limp and clutch; fatigue slouch; mud
  sink and slip with a stumble when you bog a vehicle; uniforms darken
  with mud exposure and go glossy-wet in rain (poncho appears, flapping).
- **First-person**: animated sleeve/glove view-model arms holding your
  selected weapon, with sway, bob and a reload dip on weapon switches.
  Third-person shows the full rig; cinematic slowly orbits the action.
- **3D battlefield**: terrain textured with the live road network and the
  exact mud patches from the physics model; buildings with damage states;
  modelled truck/APC/tank/helicopter/Atlas (walking legs) /siege platform
  with spinning rotors, rolling wheels, damage smoke; rain/snow particles,
  weather fog and lighting, soft shadows, drifting carrier shadow, waving
  HQ flag. Disabled patrols slump where they shut down.

Honest scope note: these are real-time procedural models rendered by
Three.js (vendored in `src3d/vendor/`), not scanned/mocap AAA assets —
photoreal human assets require an engine art pipeline (sculpting, mocap,
8K PBR sets) that a browser prototype can't include. The layer is built
so authored GLTF soldiers/vehicles can replace the procedural builders
behind the same interfaces without touching the simulation.


## v0.5 — Honest limitations, real licensed assets, modular pipeline

- **`docs/LIMITATIONS_AND_PIPELINE.md`** — the specific capability matrix:
  direct vs procedural approximation vs external-asset vs engine-required
  vs not-reasonable-here, feature by feature, plus a verified asset
  research log (what was downloaded, inspected, and licensed).
- **Real asset integrated**: the three.js `Soldier.glb` (2.06 MB verified,
  49-bone Mixamo rig, full finger bones, Idle/Walk/Run clips) now lives in
  `assets/models/` and loads through the pipeline — toggle it in
  Settings → "Authored GLB soldier". License recorded in the manifest
  (three.js MIT umbrella; verify Mixamo upstream terms commercially).
- **Asset pipeline** (`src3d/assets.js`): GLB loading + height fitting,
  bone alias maps, world-delta animation retargeting (unit-tested),
  equipment sockets, PBR texture-set loading, LOD registration —
  procedural builders remain automatic fallbacks everywhere.
- **Hero soldier tier**: the playable soldier now carries layered kit —
  plate carrier with MOLLE geometry, helmet NVG mount/rails/straps,
  hydration tube, coiled radio cord + mic boom, wrist watch, elbow pads,
  boot soles, sleeve patch, iris/stubble face detail, 512px camo.
  Detail tiers: hero 122 meshes / full ~67 / low ~55 (patrols run low).


## v0.6 — Engine evaluation: Babylon.js measured best; PoC built, migration gated on browser test

`docs/ENGINE_EVALUATION.md` — full research with measured payloads (Three.js
0.16 MB gzip vs PlayCanvas 0.74 vs Babylon tree-shaken PoC bundle 0.62),
headless API verification (Babylon NullEngine animation exactness,
PlayCanvas 2.25 import), official-doc evidence (Godot web = WebGL2-only,
no WebGPU/C#; O3DE has no web publishing; Unity WebGL iOS memory reports),
and a 16-criterion scorecard: **Babylon 65 > PlayCanvas 62 > Three.js 57**
> Unity 53.5 > Godot 49 > O3DE 48 (of 80). Babylon.js is selected for the
next rendering iteration; production stays on the verified Three.js layer
until the PoC passes in a real browser per the staged plan.
**Try the PoC:** open `/poc/babylon.html` — same Soldier.glb, PBR ground
with our roads/mud, tank, shadows, WASD + touch joystick, C for first-person.

## v0.7 — Babylon.js migration executed; Three.js removed

Per the v0.6 decision (directed: "just do it"), the 3D presentation layer is
now Babylon.js: `src3d/babylon/worldB.js` (scene, vehicles, weather, authored
GLB via native `SceneLoader`), `soldierB.js` (same gait/IK/weathering math,
quaternion two-bone IK arms, fingered hands, face/expressions),
`texturesB.js` (same canvas painters as DynamicTexture + PBRMaterial).
The app lazy-loads the built bundle `src3d/babylon/bundle.js`
(2.83 MB raw / 0.67 MB gzip, tree-shaken ESM) with WebGPU→WebGL fallback via
`EngineFactory`. Simulation (`src/sim.js`, `src/physics.js`), progression,
factions, equipment and saves are untouched — the engine is invisible above
`World3D`. Also fixed: the old Three.js loader path (`./src3d/world3d.js`
from `src/app.js`) resolved to a 404 — the 3D mode had never actually
loaded in a browser. Three.js files are removed (recoverable from git
history); `tests/assets.smoke.mjs` now verifies manifest/GLB/bundle
integrity and that no Three.js reference remains in the runtime path.
**Honest caveat:** no browser/GPU or iPhone Safari run was possible in the
build sandbox — verification is build + headless module import + full test
suite + HTTP serving. First real-device run should watch console errors
and frame times; if Babylon misbehaves on a given device, the 2D tactical
view remains fully playable and the PoC at `/poc/babylon.html` exercises
the same engine paths standalone.

## v0.8 — 3D soldier under command: missions start in third-person 3D, commander issues orders

The game is now played as the soldier: deploying on an assignment drops you
into third-person 3D (Settings → "Start missions in third-person 3D",
default on; V still cycles first-person/cinematic/2D). Movement is
camera-relative in 3D (W = away from camera), touch joystick + drag-camera
work on mobile. **Command Actual** tasks you by radio through a real order
loop (`makeCommanderOrder`/`stepCommanderOrder` in `src/sim.js`, wired in
`src/app.js`): ADVANCE to the waypoint → SECURE the site (work it with E,
squad screens) → next point → RTB to the truck to finish. The current order,
distance and overdue state show in the order HUD; the ordered point is
marked CMD in 2D and glows commander-blue in 3D. On-time orders build
teamwork standing; going overdue costs confidence and brings reminder
traffic. Covered by `tests/orders.smoke.mjs` (8 suites total, all passing).

## v0.9 — Game-first boot: straight into the 3D mission, no text walls

The landing experience is now the game itself: on load you deploy directly
into the recommended assignment in third-person 3D (no welcome/away modal
walls — away summaries arrive as one radio line). In 3D the battlefield is
fullscreen and all surrounding text chrome (hero, header, tabs, brief
paragraph, radio-log card, footnotes) is hidden; what remains is in-game
HUD only — order banner, radio subtitles, status pills, weapon/loadout
buttons, touch controls. The Operations Room and all campaign text live
behind the HUD buttons (Return to Operations Room / ⚙ Settings); pressing
V back to 2D restores the command layout.
