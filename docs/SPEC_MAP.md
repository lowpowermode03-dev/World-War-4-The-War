# From the 90-page prompt to this build

Source: [`World_War_4_The_War_90_Page_Essay_Prompt.md`](../World_War_4_The_War_90_Page_Essay_Prompt.md)

This repository contains a **playable persistent-world prototype** of *WORLD WAR 4: THE WAR*, built directly from
that prompt, plus the production design decisions needed to take it to a full AAA build. The table below is honest
about the split: a browser prototype cannot be a photorealistic shipped MMO, so each prompt page is marked

- **▶ Playable now** — implemented and working in this repo, or
- **◆ Production** — designed for the AAA build (architecture/schema/roadmap included here), not faked in the prototype.

## The world and the operation (pages 1–12)

| Pages | Prompt requirement | Status |
|---|---|---|
| 1–3 | A persistent world, not a match lobby; state survives sessions (control, infra, population, supplies, stability, damage) | ▶ 12 regions carry full state; saved on-device, restored on return, advances while away (capped catch-up + “while you were away” briefing) |
| 4–5 | Huge fictional map, several theaters, real geography/scale | ▶ 4 theaters (Northmark, Solmere, Kestrel Isles, Highpass), 17 routes (road/rail/river/sea); travel abstracted strategically, represented locally |
| 6 | Frontline as a living system; gradual, caused change; stale/uncertain info | ▶ Control drifts ≤0.55/hr from services/supplies/morale/opposition; map shows report age + forecast confidence |
| 7–8 | Seven-day operation structure; real/sim/player time | ▶ 5 phases over 7 sim-days; prototype compresses time (1 sim-hour ≈ 12s at 1×, 4× available) and says so on screen |
| 9–10 | Player's place; credible chain of command | ▶ 7-choice responsibility system, timestamped orders in the Chronicle, AI command/support keeps the line moving |
| 11–12 | Operational map + tactical view as distinct layers | ▶ Interactive SVG operational map (shape+pattern, not colour alone) → 2D tactical ground per region |

## People, roles and play (pages 13–30, 44–48, 72–76)

| Pages | Prompt requirement | Status |
|---|---|---|
| 13–15 | Weighty infantry feel, squad play, large AI formations | ▶ Acceleration/friction movement, fatigue, persistent 3-person AI squad with Follow/Hold/Assist orders; strategic AI formations apply small, explained pressure |
| 16 | Believable opposing faction, no caricature | ▶ Fictional “opposition” pressure per region; tactical patrols are diamonds that pause work — challenging without impossible knowledge or graphic combat |
| 17–18 | Vehicles; air/maritime scope discipline | ▶ Drivable transport truck (F) with per-paint-scheme colour; sea routes feed the Kestrel Isles. ◆ Aircraft/boats as player vehicles only if scope allows |
| 19–21 | Logistics is gameplay; supply networks; infrastructure & reconstruction | ▶ Core loop: 5 supply + 5 service categories per region, shortages logged, neighbour sharing along working routes, visible repairs that persist |
| 22–23 | Persistent weather; day/night cycle | ▶ Per-theater weather fronts (snow/heat/fog/storm…), imperfect forecasts, particles/fog in tactical view, day/night tint from the shared clock |
| 24 | Destruction that changes the map | ▶ Damaged buildings/services persist until repaired; bounded for navigation fairness |
| 25–27 | Animation & character presence; injury/fatigue; morale/cohesion | ▶ Fatigue system with rest/medical relief (never hour-long lockouts); unit morale/cohesion modelled and shown. ◆ Motion-matching AAA animation is a production-engine item |
| 28–30 | Civilians, cities, rural regions as real places | ▶ Named places with distinct purposes; civilian routines (home↔work), displaced-population % that responds to stability; reopening-need drives civilian-support tasks |

## Presentation (pages 31–39, 77–79)

| Pages | Prompt requirement | Status |
|---|---|---|
| 31–32 | Sound of a living war; emotional pacing of music | ▶ Radio net with channel filters + optional clicks/tones; no constant loudness. ◆ Full adaptive score/spatial audio is production |
| 33–35 | Visual identity, readability over photorealism, cinematic camera | ▶ Restrained ops-room art direction, original UI, generated key art (`assets/cover.jpg`); readable tactical layering. ◆ Photoreal engine rendering is production |
| 36–38 | Interface as a professional tool; operations room; briefings | ▶ Every button works; ops room is the hub (map, chronicle, squad, record, settings); briefings explain knowns, unknowns and why objectives changed |
| 39 | Objectives that evolve | ▶ Global objectives recomputed from world state every tick; changes explained in the Chronicle |
| 77–79 | Living radio; localization; fictional military identity | ▶ Radio log with text alternatives; all factions/places/uniforms invented; string-driven UI ready to localize. ◆ Voice/localized builds are production |

## Persistence, multiplayer and fairness (pages 40–43, 60–65, 69–71)

| Pages | Prompt requirement | Status |
|---|---|---|
| 40–42 | Multiplayer at scale; persistent servers; joining mid-operation | ◆ Production: regional servers + shared campaign backend. Prototype: single-player persistent world with AI formations standing in for other participants, catch-up briefing for late joiners |
| 43 | Leaving and returning fairly | ▶ Save/restore, away catch-up capped at 72 sim-hours, squad/role duties never strand the player |
| 60–62 | Server-authoritative architecture; performance budgets; network fairness/anti-cheat | ◆ `supabase/schema.sql` + notes: server-owned state, idempotency keys, RLS, admin audit log. Prototype mirrors the same state shape locally and validates task effects server-side-by-construction (all rules in `src/sim.js`) |
| 63–64 | Accessibility; mobile/cross-platform | ▶ Remappable-feel controls (keys + touch joystick + hold-to-work), text-size/contrast/reduced-motion/shake/subtitle/channel settings, colour-independent markers, responsive layout |
| 65 | QA for a persistent world | ▶ `npm test` smoke suite for the sim core; ◆ long-duration soak/restart/recovery testing is the production QA plan (listed in the roadmap below) |
| 69–71 | Community, monetization trust, security/privacy/moderation | ▶ No pay-to-win anywhere in the design (cosmetics only, page 45); reporting-ready schema (admin audit, action log). ◆ Live moderation tooling is production |

## Campaign shape (pages 49–58, 80–82, 86–90)

| Pages | Prompt requirement | Status |
|---|---|---|
| 49–50 | Dynamic events & news; the War Chronicle | ▶ Threshold-driven news with confidence %, permanent chronicle, exportable (.txt) |
| 51–53 | Victory/defeat without a reset scoreboard; multiple outcomes | ▶ Outcome = hopeful settlement / fragile settlement / prolonged crisis from world condition; archived, never erased |
| 54–55 | Narrative across days; mature tone | ▶ Named officers with state-reactive dialogue, recorded briefings, no forced live attendance, no cartoon villains |
| 56–58 | Mission variety; environmental storytelling; set pieces | ▶ 7 task types across cities/ports/farms/mountains/islands; damaged/repaired places tell the story. ◆ authored set-pieces are production content |
| 80–82 | Moral weight; recovery phase; post-campaign continuity | ▶ Trade-offs recorded as trust/services/stability (no morality meter); after Day 7 the world continues in Recovery, or a new operation starts on the same map with the archive intact |
| 86–90 | Balancing long ops; anti-burnout; measuring success; character & level standards | ▶ Short useful sessions, quiet/support tasks, no attendance penalties; service record counts deliveries/repairs/medical/recon/teamwork — prominently, not eliminations |

## Production roadmap (pages 83–85 implemented as process)

1. **Vertical slice (next):** one theater (Northmark) in a 3D engine — movement, squad AI, one full 7-day operation, day/night + weather, truck driving, persistent save via the schema in `supabase/schema.sql`. Prove leave/return continuity before adding theaters.
2. **First public test:** controlled population against the persistent backend; measure reconnection, pacing and comprehension — not raw counts (page 85).
3. **Scale-out:** remaining theaters, maritime/air systems only where they serve the simulation, localization, anti-cheat/privacy review, long-duration QA (page 65).
4. **Live ops:** coherent expansions on the same map and chronicle (page 68); new players always get a late-join briefing, never a homework assignment.


---

## Addendum — the global scenario brief (India/Bangladesh → World War 4, nuclear escalation)

The second brief re-themes the campaign: a fictional Indian invasion of Bangladesh opens it; China,
Israel and Iran become major factions; every country is represented and can dynamically align,
mediate or stay neutral; operations remain multi-day and persistent; and nuclear weapons enter as a
**strategic deterrence simulation** (postures, warnings, authorisation chains in the abstract,
near-launch incidents, fallout/humanitarian consequences) with no technical weapons detail.

| Brief requirement | Implementation |
|---|---|
| Opening invasion of Bangladesh starts the campaign | Scripted-but-simulated beats at sim-hours 2/6/12/18/26/38/54/78/120 (`SCENARIO_BEATS` in `src/sim.js`): invasion confirmed → Bangladesh appeals to China → China support package → India–Israel partnership → Iran enters → UN session → sanctions shock → mediation track |
| India, Bangladesh, China, Israel, Iran as major factions | `MAJORS` with fictional stand-in leadership, traits and objectives; their mutual relations, involvement and (where applicable) alert postures drive the crisis level |
| Every country represented; independent decisions | 197 actors in `src/countries.js`, each initialised with government, leader, trait, economy/stability/military indices, relations to all five majors, stance and a rotating current decision; hourly decision loop moves involvement/stance reversibly, plus continent alignment waves |
| Other countries enter dynamically / change positions | Involvement targets respond to crisis level and continent proximity; states cross into blocs (▲/●/◆), become mediators (✚) or fall back to neutral (○); player diplomacy actions (mediate/aid/statement, 12h cabinet cooldown) shift individual states |
| Nuclear arsenals, deterrence, escalation, near-launch events | Nine deterrent states with abstract deterrent index + 5-step posture (Routine → Maximum alert) tracking crisis; at crisis ≥ 66, near-launch incidents spawn with a 10 sim-hour decision window (stand-down backchannel / joint statement / readiness+hotline / emergency mediation) — resolving lowers crisis, expiry raises it |
| Consequences if deterrence fails | Only reachable after sustained crisis ≥ 90 at maximum alert for the India/China/Pakistan postures: a fictional strategic strike leaves a persistent fallout region (collapsed services/supplies, mass displacement), global economic/humanitarian shocks, and an imposed-ceasefire catastrophe ending that is archived — never a reset |
| Economies, evacuations, news, diplomacy while offline | Economy indices drift with involvement and an economy-shock term; market-panic and humanitarian indicators derive from the world state; all of it ticks (with capped catch-up) while the player is away and lands in the War Chronicle with confidence levels |
| Persistent week-long global war | Unchanged core: 7 sim-days, saved state, away catch-up, recovery phase / next operation on the same map — now with the full country layer carried in the same save (and a matching `world` table in the production schema roadmap) |

Balance intent (verified by `tests/world.smoke.mjs`): an unattended week ends in a *prolonged
crisis*, not catastrophe; player field work and diplomacy measurably pull the crisis level down;
deterrence failure requires forcing every safeguard down. Restraint is the optimal strategy.


---

## Addendum 2 — native engines, WebGPU, guns and mud (brief: "C, C++, Rust, WebGPU shaders, guns, huge things, mud physics")

| Brief item | Implementation |
|---|---|
| C / C++ | `native/cpp/mud_physics.hpp` (C++17, header-only, zero deps) + assertion harness in `main.cpp` + `Makefile`. Built and run here: `g++ -std=c++17 -O2` — road 918px vs deep mud 165px in 3s, bogging, lateral slide, Atlas bridging, pulse arc all asserted. The production build links this core directly. |
| Rust | `native/rust/` — dependency-free crate (`cargo test`, `cargo run --release`) mirroring the C++ algorithm-for-algorithm with unit tests, ready for wasm32/WebGPU embedding. (No Rust toolchain exists in the sandbox used to prepare this build, so the crate is verified by inspection + the passing C++/JS twins rather than a local `cargo test` run — run it anywhere with `cargo`.) |
| WebGPU shaders | `src/shaders/particles_compute.wgsl` (fall/sway/burst ballistics for 4,096 particles) + `particles_render.wgsl` (instanced, velocity-aligned quads; snow billboards; mud clods), driven by `src/webgpu.js` on an overlay canvas with premultiplied-alpha blending and silent Canvas2D fallback. Weather type/intensity/wind uniforms sync from the simulation clock. |
| Guns | Fictional **PC-7 Lantern pulse carbine** (`Q`, mouse aim, click/Space/button fire): glowing pulse bolts with gravity arc + drag, emitter heat/overheat, non-lethal shutdown of patrol units (6s reboot) and of the siege platform's shield nodes. No gore, no real-weapon data — pure game kinematics (`stepPulse` in all three cores). |
| Huge things | **Atlas-class walker**: a pilotable four-leg hauler (legs animate, mud-bridging traction, 105px work radius, mounted emitter). **Siege platform**: a huge hovering platform with a suppression aura that pauses work and three pulse-targetable nodes. Plus a drifting atlas-class carrier shadow for scale. |
| Mud physics | Elliptical deep-mud patches drive surface sampling everywhere: traction curves, grip-weighted acceleration (slide), drive-scale loss, axle-deep **bogging** (recover by reversing to firm ground, squad push, or Atlas), tracked splats, GPU mud spray, and per-surface HUD readouts. Identical maths in C++, Rust and JS. |


## Addendum 3 (v0.3) — equipment, chain of command, soldier career

| Requirement | Implementation |
| --- | --- |
| Modern vehicles of the world (tanks, IFVs, APCs, jets, bombers, helis, drones, ships, submarines, artillery, air defence, transports, support) | `src/equipment.js` — 53 archetypes, abstract indices, no real specs |
| Per-country fictional inventories | `equipmentProfileFor()` — hand-authored majors + deterministic tiered profiles for all 197 countries; shown in country inspector |
| Modern infantry kit | 6 fictional pulse weapons (pistol/assault/marksman/MG/shotgun/anti-armour), armour, NVG (N), thermal (T), radio, medic kit (gear list) |
| Player is an ordinary soldier | Rank starts at Recruit; orders arrive timestamped with source; execution is the player's tactical freedom |
| Player commanders + AI takeover | Command card names your commander; duty-staff (AI) coverage explicit in Chronicle when away; rank-gated command actions (priority/ISR/lift/summit) |
| Real vehicle interiors, damage, repair, ammo | Enterable truck/Atlas/APC/tank/helicopter; driver/gunner/commander stations; hull + cell tracking; HQ reload; hold-E repair; kind-specific mud/speed behaviour in the shared physics core |
| Persistent career & ranks Recruit→General | `src/sim.js` career block: score/missions/teamwork/reliability/leadership/medals/qualifications/vacancies; board decisions; kill count does not exist |
| Specializations with qualifications | 10 specializations gate weapons, vehicles, optics, repairs, lifts, ISR |
| Service record | Rank timeline, unit, missions, medals, qualifications, leadership, disciplinary standing, memorial record — in Service Record tab |
| Wounds / POW / death with consequences | `woundPlayer()`: evacuate at ≤35% health (or POW exchange in contested ground), timed recovery via `checkRecovery()` in the hourly tick; refuse-evac → death memorialises the career, replacement starts at Recruit |


## Addendum 4 (v0.4) — 3D presentation layer

| Requirement | Implementation |
| --- | --- |
| Detailed 3D human characters (identity, faces, hair, beards, scars, body variety) | `src3d/soldier3d.js` + `characters.js`: seeded per-soldier specs (height/bulk/skin/hair/beard/scar/age), modelled faces with expressions/blinking |
| Authentic faction uniforms & role kit | `src3d/textures.js` camo sets per faction (incl. PLA digital), vests/helmets/caps/headsets/packs/pouches/knee pads/boots/gloves, chest patches with flag/unit/name/rank insignia (`patchTexture`) |
| Skeletal rigging, IK, fingers | Hierarchical rig; two-bone IK arms to weapon grips (`solveTwoBoneIK`); 4 fingers × 2 joints + thumb per hand, grip curl |
| Animation adapted to terrain/injury/load | Gait phase from distance/stride (no skating); crouch/kneel-work/crawl/prone/seated; wounded limp+clutch; fatigue slouch; mud sink/slip/stumble from live physics state |
| Clothing/equipment secondary motion & weathering | Sprung antenna/pack/pouches, poncho flap; mud tint accumulation + wet roughness/darkening driven by weather & mud exposure |
| First/third/cinematic cameras | Orbit-follow third-person, first-person view-model arms+weapon with sway/reload dip, slow cinematic orbit (key V / button) |
| PBR-style materials | Procedural albedo + roughness + bump (fabric weave, skin pores, vehicle grime, facades) on `MeshStandardMaterial`, ACES tone mapping, soft shadows |
| 3D environment & assets | Terrain from live mud/road data, damaged buildings, modelled vehicles (truck/APC/tank/heli/Atlas/siege), weather fog/light/precipitation, smoke, carrier shadow |


## Addendum 5 (v0.5) — limitations honesty + asset pipeline

| Requirement | Implementation |
| --- | --- |
| Per-feature limitation evaluation | `docs/LIMITATIONS_AND_PIPELINE.md` capability matrix (direct / procedural / external assets / different engine / not reasonable) |
| Best practical alternatives, implemented | Procedural PBR canvas sets, IK + spring secondary motion, authored GLB path, socket equipment, LOD tiers |
| Real asset research with licensing | Verified downloads via GitHub (sandbox egress limits documented); Soldier.glb inspected (magic/size/rig/clips) and integrated with recorded license; Kenney/Quaternius/PolyHaven/Sketchfab/Mixamo documented as manual-drop paths with reasons |
| Modular pipeline (GLB, rigs, retargeting, PBR sets, sockets, LOD, fallbacks) | `src3d/assets.js` + vendored GLTFLoader; Settings toggle authored/procedural; manifest with provenance |
| Priority: one exceptionally detailed soldier | Hero tier in `src3d/soldier3d.js` (layered carrier/MOLLE, helmet furniture, comms/hydration kit, face detail) |


## Addendum 6 (v0.6) — engine research & Babylon PoC

| Requirement | Implementation |
| --- | --- |
| Research Babylon/PlayCanvas/Godot/Unity/O3DE + others | `docs/ENGINE_EVALUATION.md` with official-doc evidence; Defold/Bevy considered briefly |
| Objective comparison (16 criteria) + measured payloads/API tests | Scorecard in the evaluation doc; npm size measurements; NullEngine/import headless tests recorded with exact results |
| Select best engine on evidence | Babylon.js wins capability (65/80); Three.js retained for production until PoC browser gate passes — rationale + migration triggers/plan in doc |
| Proof of concept | `poc/babylon.html` + `poc/babylon-entry.js` → tree-shaken bundle: GLB soldier w/ Idle/Walk/Run crossfade, PBR ground (game roads/mud), tank, shadows, third/first-person, touch joystick, FPS HUD |
| Honest final evaluation | Decision section + remaining limitations (iOS Safari ceilings, asset quality dominance, multiplayer needs server layer) |
