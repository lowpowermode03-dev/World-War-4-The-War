# Engine Evaluation — WORLD WAR 4: THE WAR (v0.6)

Question asked: is Three.js actually the best browser engine for this
project, or should we migrate? Method: install candidates from npm in
this sandbox, measure real payloads, exercise real APIs headlessly
(Babylon NullEngine, PlayCanvas import, our existing Three.js builder
tests), check official documentation for current WebGPU/iOS status, and
build a Babylon proof-of-concept reusing the project's real Soldier.glb.
No engine is credited with native-Unreal results anywhere below.

## Measured payloads (this sandbox, gzip)

| Build | Raw | Gzip | Notes |
|---|---|---|---|
| Three.js r160 `three.module.min.js` (current production) | 0.64 MB | 0.16 MB | vendored in `src3d/vendor/` |
| PlayCanvas 2.25.0 `playcanvas.min.mjs` | 2.84 MB | 0.74 MB | full engine, un-tree-shaken file |
| Babylon.js 9.40 PoC bundle (esbuild, tree-shaken: core + PBR + shadows + glTF loader) | 2.62 MB | 0.62 MB | `poc/babylon-bundle.min.js` |
| Godot 4 Web export / Unity WebGL / O3DE web | — | — | not measurable here: Godot needs its editor + export templates (unreachable hosts); Unity needs the Unity editor; O3DE has no web export (below). Documented reports: Unity WebGL builds >~12 MB compressed crash low-RAM iPads in Safari (Unity Discussions, 2025). |

## Headless verification performed (real API execution, no marketing)

- **Babylon.js 9.40.0 — PASS.** `NullEngine` scene with ground, PBR
  material, directional light + shadow generator, camera; bone-chain
  `TransformNode` animation interpolated exactly (rotation.z −0.675 at
  frame 30/60 of a −1.35 swing); `Skeleton`/`Bone` construction OK;
  `WebGPUEngine` export present. GLB import headlessly could not
  complete: Babylon's loader waits on DOM `Image` texture decode, which
  Node lacks — a sandbox limitation, exercised instead by the browser
  PoC (`poc/babylon.html`).
- **PlayCanvas 2.25.0 — PASS (import level).** ESM module loads in Node;
  `Application`, `Entity`, graphics device factories present. Rendering
  needs a real canvas/WebGL context (not available here).
- **Three.js r160 — PASS (existing).** Full builder/pose test suites run
  headlessly every `npm test` (soldiers, vehicles, world sync math).
- **Godot / Unity / O3DE — NOT RUN.** Editor-driven pipelines cannot be
  operated or built in this environment (no editors, export templates
  and storefronts unreachable). Evaluated from official docs instead.

## Scorecard (0–5 per criterion, project-weighted evidence)

| Criteria (0–5) | Three.js | Babylon.js | PlayCanvas | Godot 4 (Web) | Unity WebGL | O3DE |
|---|---|---|---|---|---|---|
| Photorealistic rendering potential | 3.5 | 4.5 | 4.0 | 2.5 | 4.0 | 4.5 |
| WebGPU / WebGL support | 3.0 | 5.0 | 4.5 | 0.5 | 1.0 | 0.0 |
| Character skeletal animation | 4.0 | 4.5 | 4.5 | 4.5 | 5.0 | 4.5 |
| IK & retargeting | 3.0 | 3.5 | 3.5 | 3.5 | 5.0 | 4.0 |
| Cloth & physics | 2.0 | 3.5 | 3.0 | 3.5 | 4.5 | 4.0 |
| PBR & hi-res textures | 4.0 | 5.0 | 4.5 | 3.0 | 5.0 | 5.0 |
| Large terrain / environments | 3.0 | 4.0 | 3.5 | 3.5 | 5.0 | 5.0 |
| Vehicle physics | 2.0 | 4.5 | 4.0 | 4.0 | 5.0 | 4.5 |
| Destruction | 2.0 | 2.5 | 2.0 | 3.0 | 4.0 | 3.5 |
| Multiplayer | 3.0 | 3.5 | 3.5 | 2.5 | 5.0 | 4.0 |
| GLTF/GLB import | 5.0 | 5.0 | 5.0 | 4.0 | 3.5 | 4.0 |
| Mobile browser compatibility | 4.0 | 4.0 | 5.0 | 3.0 | 1.5 | 0.0 |
| iPhone Safari | 4.0 | 4.0 | 4.5 | 2.5 | 1.0 | 0.0 |
| Memory / load time (5 = lightest) | 5.0 | 3.0 | 3.5 | 2.5 | 1.0 | 0.0 |
| Development complexity here (5 = easiest, code-first) | 4.5 | 3.5 | 3.0 | 1.5 | 1.0 | 0.5 |
| Licensing & hosting (5 = freest) | 5.0 | 5.0 | 4.0 | 5.0 | 2.0 | 4.5 |
| **Total (capability)** | **57** | **65** | **62** | **49** | **53.5** | **48** |

Column notes (evidence, not vibes):

- **Babylon.js** — WebGPU has been a first-class, production path since
  5.0 (2022) with `EngineFactory` WebGPU→WebGL→Null selection; since 8.0
  the core shaders ship natively in WGSL (no Tint conversion layer,
  ~2× smaller WebGPU payloads than the old conversion approach).
  PBRMaterial covers clearcoat/sheen/anisotropy; Havok and Ammo physics
  plugins give real vehicle physics; AnimationGroups + skeleton system
  are built-in; the Inspector aids debugging. Weaknesses: heaviest
  code-first API surface here, bundle ~4× Three.js gzip for the subset
  we measured, IK is implementable but not a flagship built-in.
- **PlayCanvas** — production WebGPU (incl. compute) with WebGL2
  fallback; strongest browser-editor story, and since July 2025 the
  editor frontend is MIT open-source too (engine always MIT; hosted
  plans $0 public / $15 personal / $50/seat). Physics is Ammo (no cloth
  system); the workflow is editor-centric, which does not fit an
  agent-operated, code-only sandbox — engine-only use is fully legal
  but second-class in tooling.
- **Three.js** — smallest/fastest to load by a wide measured margin;
  unmatched GLB ecosystem and examples; our entire presentation layer
  (procedural rigs, world sync, authored path) already runs on it and
  is test-verified. Ceiling: WebGPU support is via separate
  experimental renderer builds rather than one dual-API engine; no
  built-in physics/cloth/vehicle systems (we wrote our own C++/Rust/JS
  core instead); PBR depth below Babylon's.
- **Godot 4 (Web)** — excellent editor animation/physics, MIT. But the
  official web docs are explicit: WebGL 2.0 *Compatibility* renderer
  only, **no WebGPU** (which blocks Forward+/Mobile renderers on web),
  **C# cannot export to web** in Godot 4, Safari has documented WebGL2
  issues, and single-threaded export (default since 4.3) trades
  performance. Editor + templates also cannot be operated here.
- **Unity WebGL** — best-in-class editor/animation/physics *if* you
  live in the editor, but WebGL player has no WebGPU path, payloads are
  tens of MB, and 2025 iOS Safari reports show even ~12 MB compressed
  builds crashing 3 GB-RAM iPads against per-page memory limits, with a
  recommended total footprint of 400–600 MB. Runtime licensing tiers
  also apply. Cannot be built in this sandbox at all.
- **O3DE** — capable native engine, but **no web publishing exists**:
  maintainers state Atom has no WebGL/WebGPU browser backend; a WebGPU
  RHI is a work-in-progress branch and 26.10 only lays Emscripten
  groundwork. Disqualified for a browser game today, regardless of
  native quality.
- Also considered briefly: **Defold** (tiny ~1 MB-class runtime, good
  mobile story, but 3D/skeletal tooling far below our needs) and
  **Bevy** (Rust/Wasm/WebGPU promising, no mature editor/asset pipeline
  for this scope). Neither displaces the finalists.

iPhone Safari reality check (applies to every engine): Safari is the
only engine on iOS; WebGPU availability is recent/partial across
versions, so a WebGL2 fallback path is mandatory for a 2026 launch —
Babylon (EngineFactory) and PlayCanvas both do this natively; Three.js
does it by shipping the WebGL build (our current production path).

## Decision

1. **Capability winner: Babylon.js (65/80)** — native WGSL WebGPU with
   automatic WebGL fallback, deepest PBR, real physics/vehicle systems,
   built-in skeletal animation + inspector, Apache-2.0, tree-shakeable
   ESM. On a greenfield AAA-style browser build it is the strongest
   choice measured here, ahead of PlayCanvas (62) and Three.js (57).
2. **Selected engine for the next rendering iteration: Babylon.js**,
   gated by the brief's own step 4: the PoC must pass in a real browser
   (including iPhone Safari) before production migrates.
3. **Production stays on Three.js until that gate passes.** Rationale
   is evidence-based, not familiarity: the current layer is integrated
   and test-verified (soldier rigs, world sync, GLB path, 6 suites);
   this sandbox has no browser to prove a migration's visuals, and
   step 5 of the brief explicitly forbids removing Three.js before a
   successful migration and warns against rewriting unnecessarily. The
   PoC below is the migration's first increment, built to run it.

## Proof of concept (`poc/babylon.html`)

Reuses the project's real assets: `assets/models/Soldier.glb` through
Babylon's glTF loader (height-normalized), ground canvas painted with
the game's road/mud layout on a PBR material, primitive-built tank with
PBR materials and rotating turret, buildings with shadows, dynamic
sun shadows, third-person orbit + first-person camera (C), WASD/Shift,
touch joystick, live FPS/draw-call HUD. Bundle: 2.62 MB raw /
0.62 MB gzip (esbuild from `poc/babylon-entry.js`).

**Test it (60 seconds):** serve the repo (`npm start`), open
`/poc/babylon.html` on desktop and on iPhone Safari; confirm the soldier
loads with Idle/Walk/Run crossfades, shadows render, FPS HUD is sane,
touch joystick moves. Compare feel/performance with the game's 3D view
(V key). Report back any failure and the migration decision revisits
with that evidence.

## Migration plan (executed only after the PoC gate passes)

1. Port `src3d/world3d.js` scene construction to Babylon (EngineFactory
   WebGPU→WebGL, PBR materials, shadow generators) behind the same
   sync contract — simulation (`src/sim.js`, physics mirrors) untouched.
2. Port soldier rigs: keep our tested pose math, retarget joint
   rotations onto Babylon TransformNodes; reuse `retargetClip` output
   clips and the GLB player path (`AnimationGroups` replace the mixer).
3. Reuse all assets unchanged (Soldier.glb, canvas texture generators
   → DynamicTexture, equipment catalog data).
4. Parity gate: existing Node suites must stay green; visual parity
   checklist (cameras, wounds, vehicles, weather) signed off in-browser
   incl. iOS Safari; only then remove the Three.js vendor files.
5. Havok vehicle physics is optional post-migration: our deterministic
   C++/Rust/JS mud core remains authoritative for gameplay; engine
   physics would only drive visual debris/props.

## What remains true regardless of engine

- No browser engine matches a fully optimized native Unreal build;
  asset quality (scanned humans, mocap, 8K sets) is still the dominant
  visual factor and still needs the manual pipeline in
  `docs/LIMITATIONS_AND_PIPELINE.md`.
- Multiplayer at army scale still needs the server layer
  (`supabase/schema.sql` is the starting schema), not an engine swap.
- iPhone Safari memory ceilings cap texture/geometry budgets on every
  engine; the 0.16 MB-gzip Three.js path remains the
  safest low-end fallback even after a Babylon migration.

Sources: Babylon WebGPU docs & 8.0 WGSL announcement (doc.babylonjs.com);
PlayCanvas plans/MDN engine overview (playcanvas.com, developer.mozilla.org);
Godot "Exporting for the Web" official docs; Unity Discussions iOS Safari
WebGL memory reports (2025); O3DE GitHub discussion #2069 & issue #19082,
O3DE 26.10 notes. All measurements above were taken in this sandbox.


---

## Addendum (v0.7): migration executed

The staged plan above was executed on direction ("just do it"): the
production 3D layer was ported to Babylon.js behind the existing `World3D`
contract (same `build`/`sync`/`setMode`/`setAuthoredMode` surface), the app
now lazy-loads `src3d/babylon/bundle.js` (2.83 MB raw / 0.67 MB gzip,
tree-shaken ESM via esbuild from `src3d/babylon/entry.js`; rebuild with
`esbuild --bundle --minify --format=esm` against installed
`@babylonjs/core` + `@babylonjs/loaders`), and the Three.js runtime files
were removed after the bundle built, imported headlessly, and all seven
test suites passed. Rotation conventions were probed headlessly first
(yaw/leg/weapon signs port 1:1 between the engines), so the pose math in
`src3d/characters.js` is shared unchanged by both rigs. A pre-existing bug
was found and fixed during migration: the old dynamic-import path resolved
to a 404, so the Three.js 3D mode had never loaded in a browser.

**Not yet verified (needs a real device):** actual rendering, FPS, and
iPhone Safari behavior. The sandbox has no browser/GPU; treat the first
real run as the browser gate the staged plan called for. Rollback stays
cheap: the app still degrades to the fully playable 2D view on any 3D load
failure, and the Three.js layer is recoverable from git history.
