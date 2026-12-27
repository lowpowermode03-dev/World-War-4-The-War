# WORLD WAR 4 — Realistic Limitations & Asset Pipeline

Written honestly, per the v0.5 brief: what this browser prototype can do
directly, what is approximated procedurally, what needs external assets,
what needs a different engine/pipeline, and what cannot reasonably be
achieved here. Approximations are implementations, not excuses — every
row below names the concrete alternative that is actually in the code.

## Environment facts (why the columns differ)

- Runtime: HTML5 Canvas 2D + WebGL (Three.js) in the browser; a
  deterministic JavaScript simulation core mirrored by C++17 and Rust.
  No game engine (Unreal/Unity), no GPU compute authoring tools, no
  motion-capture stage, no sculpting/texturing team, no asset store
  accounts in this sandbox.
- Sandbox network egress is restricted to `github.com`,
  `codeload.github.com`, `api.github.com`, `registry.npmjs.org`,
  `pypi.org`, `files.pythonhosted.org`. Sketchfab, Poly Haven, Mixamo,
  Kenney and Quaternius storefronts are **not reachable from here**, so
  those paths are documented with exact integration steps but cannot be
  auto-downloaded in this environment. Anything marked "integrated" was
  downloaded, inspected (GLB magic/version/JSON chunk), and size-checked
  against its manifest entry — see Asset Research Log.

## Capability matrix

| Feature | Directly achievable here | Procedural approximation (implemented) | Needs external assets | Needs different engine/pipeline | Not reasonable here |
|---|---|---|---|---|---|
| Photoreal scanned humans | — | Seeded procedural humans: varied height/build/skin/hair/beard/scar/age, modelled faces (eyes/iris/brows/nose/mouth/ears), expressions + blinking | **Soldier.glb integrated** (49-bone Mixamo rig, Idle/Walk/Run); MetaHuman-grade heads need `.blend`/USD pipelines | MetaHuman/M mocap actors | Pore-level skin, individual finger anatomy at scan fidelity |
| Mocap animation | Procedural gait locked to ground speed (no skating) | IK arms, crouch/crawl/prone/work/seated, wounded limp, fatigue slouch, stumble springs | Mixamo/asset-store clips via retargeter (`src3d/assets.js`, world-delta method, unit-tested) | Full mocap retarget to authored skeletons at scale | Hand-keyed cinematic acting per scene |
| Facial animation | — | Procedural: brow focus, wounded grimace, blink cycle, head look | Blendshape/facial-rig models (ARKit-style) via same GLB path | LiveFace/actor capture | Lip-sync performance capture |
| Uniforms & clothing geometry | Layered geometry: jacket collar/hem, plate carrier + MOLLE rows, pouches, helmet rails/NVG mount, knee/elbow pads, boots with soles, hydration tube, coiled radio cord, mic boom, watch | Canvas camo per faction (blotch + PLA digital), name/rank/flag patches | 8K scanned PBR sets (Poly Haven CC0, manual drop-in via `loadTextureSet`) | Marvelous Designer cloth patterns | True garment pattern drafting |
| Cloth simulation | — | Secondary-motion springs (antenna, pack, pouches), poncho flap, mud/wet weathering of fabric (roughness + tint) | — | V-Hair/Cloth (UE Chaos Cloth) per-garment sim | Full-body cloth at 60 Hz for hundreds of soldiers in browser |
| PBR materials | Albedo + roughness + bump canvas maps, ACES tonemapping, soft shadows | Skin pore canvas, fabric weave bump, facade/vehicle grime | Normal/AO/metalness maps via texture sets (loader ready) | Substance painter sets, 8K UDIMs | 8K texture streaming budgets of AAA engines |
| First-person arms | View-model sleeves/gloves + weapon, sway/bob/reload dip | — | Authored FPS arms (GLB path) | Engine IK weapon systems | — |
| Vehicles & interiors | Modelled truck/APC/tank/helicopter/Atlas/siege with stations, hull/ammo/repair, damage smoke | Procedural mesh kits per kind | GLB vehicles via same registry | Full cockpit dashboards, destructible component models | Million-poly hero vehicles with working switches |
| Destructible environments | Building damage states, rubble, scorch textures, localized debris/smoke | — | Modular destruction kits | Fracture/physics destruction (Chaos) | Whole-city structural collapse sim in browser |
| Weather/light | Fog, precipitation particles, weather-driven light/roughness, wet ground | GPU particle weather layer (WebGPU shaders, Canvas2D fallback) | HDRI skies (Poly Haven CC0) | Volumetric clouds on engine scale | Full atmospheric scattering stacks |
| Massive multiplayer | — | AI command + named stand-ins; server-authoritative design documented in `supabase/schema.sql` | — | Interest-managed authoritative server with cell streaming + instancing (Supabase/edge functions or dedicated servers) | Thousands of simultaneous rigged players in this prototype |
| Cinematics | Cinematic orbit camera, tone mapping | — | Authored camera paths | Sequencer/lens systems | — |

## Pipeline (how professional assets replace procedural ones)

All visual builders feed one registry (`src3d/assets.js`). Swapping an
asset never touches simulation code (`src/sim.js`, `src/physics.js`).

1. **Characters** — GLB with a humanoid skeleton → `loadGLB()` +
   `fitToHeight()` + bone alias map (`BONE_ALIASES`, Mixamo convention;
   add rows for other rigs) + native clips via `AnimationMixer`, or
   retargeted clips for the procedural rig (`retargetClip`, world-delta
   method). Currently integrated: `assets/models/Soldier.glb`
   (Settings → "Authored GLB soldier"), procedural fallback automatic.
2. **Clothing/equipment** — attach via rig sockets
   (`rig.sockets.{chest,back,head,handL,handR}` +
   `attachEquipment()`); procedural kit is generated in `soldier3d.js`
   behind the same sockets.
3. **PBR sets** — drop `albedo/normal/roughness/metalness/ao` files in
   `assets/textures/` and register in `ASSET_MANIFEST.textures`;
   `loadTextureSet()` applies them. Procedural canvas maps remain the
   fallback.
4. **Vehicles/weapons** — register GLB builds in the manifest; the world
   layer consumes `{group, wheels, rotor, turret}`-shaped results from
   `buildVehicle3D()` — same contract for authored and procedural.
5. **LOD** — detail tiers exist procedurally (`hero` 122 meshes /
   `full` ~67 / `low` ~55, headless-verified) and `makeLOD()` registers
   authored distance levels; patrols run `low`, mates `full`, player
   `hero` or GLB.
6. **Fallbacks** — every load failure degrades to the procedural build;
   the game remains fully playable offline.

To add an asset: download it where its license allows (see log),
inspect the GLB (magic/version/animations/skeleton), record provenance
in `ASSET_MANIFEST`, and wire its loader — no sim changes.

## Asset Research Log (verified this session)

Method: candidates were downloaded from GitHub in this sandbox and
inspected programmatically (GLB header/JSON chunk: meshes, skins,
animations, bone names, file size). Nothing below was integrated on
trust.

| Asset | Source | Verified facts | License status | Decision |
|---|---|---|---|---|
| **Soldier.glb** (Vanguard) | mrdoob/three.js `examples/models/gltf/` | 2,160,468 B; glTF v2; 49-bone Mixamo rig (`vanguard_Mesh`), 42 hand/finger bones; clips Idle 2.0 s, Walk 1.0 s, Run 0.7 s; 2 embedded textures | three.js repo is MIT; file carries no separate restriction in-repo. Originates from Mixamo sample content — **verify upstream Mixamo terms before commercial production use** | **Integrated** (`assets/models/Soldier.glb`, Settings toggle, pipeline proof) |
| Xbot.glb | same | 67 bones; idle/walk/run/sneak clips; no embedded images | same repo umbrella | Not integrated (casual clothes, off-theme; kept as documented alternative) |
| Michelle.glb | same | 65 bones; only SambaDance/TPose clips | same | Rejected (no locomotion clips) |
| CesiumMan / Khronos samples | KhronosGroup/glTF-Sample-Models | Rigged mascot, walk anim | CC BY 4.0 (per-model) | Not needed; Soldier covers the use case |
| Kenney packs | kenney.nl (CC0) | Official GitHub presence is fan mirrors with `NOASSERTION`/missing licenses (verified via GitHub API search) | CC0 at source site | Documented manual path: download from kenney.nl, drop into `assets/models/`; sandbox cannot reach the site |
| Quaternius | quaternius.com (CC0) | No official asset repo found via GitHub API; third-party showcases only | CC0 at source | Same manual path as Kenney |
| Poly Haven | polyhaven.com (CC0 HDRIs/textures) | Site unreachable from sandbox | CC0 | Manual path for HDRI skies + PBR sets via `loadTextureSet` |
| Sketchfab | sketchfab.com | Site unreachable; store terms vary per model (CC-BY/CC0 downloads) | Per-model | Manual path; check each model's license page before use |
| Mixamo | mixamo.com (account required) | Site unreachable; clips are the upstream source of the integrated Soldier rig | Free for commercial game/film use with Adobe account | Manual path for new clips → retargeter/min native playback |

Honest limitations of the integrated Soldier: stylized low-poly model
(2 embedded textures), generic walk/run/idle only — no aim/crouch/prone/
wounded poses. That is why the default player visual remains the
procedural hero rig (which reacts to aim, wounds, fatigue and mud) and
the GLB is an opt-in showcase through Settings. Both paths share the
same weapon models, patches and world sync.

## Priorities now (per brief)

1. ✅ One exceptionally detailed playable soldier — hero tier: layered
   carrier + MOLLE, helmet furniture, hydration/radio kit, iris/stubble
   face detail, 512px faction camo, rank/name patches.
2. ✅ Proper skeletal rigging/animation — IK grips, fingered hands,
   speed-locked gait, state-adaptive poses; authored clips via pipeline.
3. ✅ Realistic uniforms/equipment — per-faction camo sets, role kit by
   specialization, procedural PBR maps with authored-set drop-in ready.

Next production steps (outside this prototype): license-clean character
kit from a storefront drop (Kenney CC0 soldier packs / Quaternius
ultimate packs are the fastest legal route), Poly Haven texture/HDRI
drop-in, Mixamo clip library through the retargeter, then an engine port
(UE5) reusing the same manifest/pipeline contracts.
