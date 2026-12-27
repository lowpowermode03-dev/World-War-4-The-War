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

No build step, no dependencies — any static server works:

```bash
npm start          # python3 http.server on 0.0.0.0:8000
# then open http://localhost:8000
```

Or just open `index.html` through any static host (e.g. deploy this repo as-is to Vercel).

- **Move:** `WASD` / arrow keys, or the on-screen joystick (touch works)
- **Work at a marked point:** hold `E` (or the WORK button)
- **Truck:** `F` near the truck — delivery work travels faster than boots
- **Squad:** Follow / Hold / Assist orders; your squad screens opposing patrols that would pause your work
- **Roles:** Transport, Engineering, Medical, Comms, Recon, Frontline, Command — changeable any time; every role can do every task

Time runs compressed in this prototype (1 sim-hour ≈ 12s at 1×; 4× available, pause too),
so a full seven-day operation can be played through in a few sittings. The production
design runs it in real days — the simulation rules don't change, only the clock.

Your campaign saves automatically on this device. Close the tab, come back tomorrow:
the world will have advanced (capped catch-up), and you'll get a "while you were away"
briefing instead of a reset.

## What's inside

| Path | What it is |
|---|---|
| `index.html`, `styles.css` | Operations Room, Operational Map, Tactical view, War Chronicle, Service Record, Access & Settings |
| `src/sim.js` | The persistent campaign simulation: 12 regions × (control, services, supplies, stability, morale, weather), fronts, assignments, outcomes — pure logic, testable in Node |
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

Playable prototype (`v0.1.0`), single-player with AI formations standing in for the
wider war. The production roadmap — 3D vertical slice → persistent-server public test →
full-scale launch — is in [`docs/SPEC_MAP.md`](docs/SPEC_MAP.md#production-roadmap-pages-83-85-implemented-as-process).

Run the tests:

```bash
npm test
```
