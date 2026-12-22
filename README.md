# Suspension Dynamics Lab

**Suspension Dynamics Lab** is a generalised, physics-based suspension configurator and 2-DOF (pitch-and-heave) vehicle dynamics simulator for car enthusiasts and track-day drivers.

Instead of hard-coding one car's geometry into a calculator, the app separates **vehicle platform data**, **aftermarket kit catalogues**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**. That makes it straightforward to compare setups across different cars and add new chassis via data files later.

## Run locally

Use Node.js 22.12+ and npm. Run `npm ci` and `npm run dev`, then open the local URL shown by Vite. Use `npm test` for the physics and state tests and `npm run build` for strict TypeScript checks and the static bundle in `dist/`.

## Using the bench

- **Bench:** Pick a car, change the setup sheet, and watch both corners, the car and the data log respond. Each car keeps its own setup. Space plays and pauses, and dragging across the data log scrubs the car.
- **Tests:** Three road loops, plus heave and pitch sweeps from 0.5 to 10 Hz on a two-post rig. The rig view also works with the roads.
- **Compare with:** Every instrument shows a reference setup behind the live one. It starts as OEM. Pin the current setup, or choose a kit or a logged run.
- **Targets:** Pick a driving mode to mark the setup against it. Each miss offers one change that would fix it. Changing mode never changes the setup; **Load the baseline** does.
- **Kits:** Every catalogue kit is run on the current test and marked against the current targets. A kit is fitted to stock parts and keeps your mass, weight split and tyre changes.
- **Run log:** Keeps up to 100 named runs with their results. Load, compare or export them as CSV.

The current setup and the run log are saved in the browser's local storage only. Movement is drawn at three times scale unless **True movement** is selected; the strut cutaways are always at true scale. Results describe the half-car model in [docs/PHYSICS_SPEC.md](docs/PHYSICS_SPEC.md) and are estimates.

## Public preview

The [public simulator](https://sim.ngrok.app) serves only the built files in `dist/`. To restart the tunnel from the repository root, use the ngrok account that owns the domain.

```sh
npm run build
ngrok http "file://$PWD/dist" --url https://sim.ngrok.app --inspect=false
```

Keep the ngrok process running while the preview is in use. Rebuild after changing the app or its data.

---

## Initial Supported Platforms (Phase 1)

| Platform | Chassis Code | Baseline Profile | Suspension Architecture |
| :--- | :--- | :--- | :--- |
| **Toyota 86 / Subaru BRZ** | `ZN6` / `ZC6` | Lightweight RWD coupe (`1,250 kg`, 53/47 split, `2,570 mm` wheelbase) | MacPherson strut front (MR `0.95`) / double-wishbone concentric coilover rear (MR `0.76`) |
| **BMW M2** | `G87` | Modern RWD coupe (`1,725 kg`, 52.5/47.5 split, `2,747 mm` wheelbase) | Double-joint MacPherson strut front (MR `0.96`) / 5-link divorced rear (spring MR `0.64`, damper MR `0.76`) or true rear coilover (MR `0.76`), with adaptive EDC dampers |

---

## Target Driving Modes

1. **Fast Road:** Bumpy B-roads (for example, Great Ocean Road 80 km/h undulations). Prioritises flat-ride pitch control, compliance, and bump-stop travel margin.
2. **Track:** Smooth circuits. Prioritises higher ride frequencies, roll and dive support, and optional packer tuning.
3. **Tarmac Rally:** Broken asphalt, crests, and compression dips. Prioritises usable stroke, energy absorption, and avoiding damping-ratio collapse ("bump-stop kick").

---

## Core Capabilities

- **Published Vehicle Dynamics Calculations:** Wheel rate, series tyre-compensated ride rate, undamped ride frequency (Hz), Maurice Olley flat-ride pitch-sync speed (km/h), and static sag (mm), grounded in Milliken & Milliken, Gillespie, and OptimumG methodology.
- **Setup Sheet:** Typed values, steppers and sliders for spring rates (`N/mm` and `kgf/mm`), rear spring layout (divorced vs. true coilover), damping ratio (`zeta`), tyre vertical rate, vehicle mass/weight split, bump-stop length, hyperelastic MCU stiffness, lowering drop, and packer thickness.
- **2-DOF Pitch-and-Heave Simulation:** Each car drawn to scale from its published dimensions, on the road or a two-post rig, with an X-ray view, live strut cutaways, bump-stop contact lamps and effective damping-ratio collapse.
- **Instruments:** Data log, wheel travel and corner load, damper velocity histograms, and body frequency response.
- **Impulse Bump Phase-Convergence Chart:** OptimumG-style 2.0-second response chart comparing front vs. rear heave convergence.
- **Kit Bench:** Filterable, sortable coilover and HAS (Height-Adjustable Spring) catalogue per platform — tracking EDC retention, reversibility, included bump stops, and AUD pricing — with each kit's simulated result.
- **Metric Units Throughout:** `kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, and `km/h`.

---

## Repository Layout

```text
suspension-dynamics-lab/
├── README.md                          # Project overview and collaboration guide
├── docs/
│   ├── USER_STORIES.md                # Phased epics, user stories, and acceptance criteria
│   ├── ARCHITECTURE.md                # Decoupled data, mode, and physics engine blueprint
│   ├── PHYSICS_SPEC.md                # SI/metric equations, MCU model, RK4 solver, and golden test fixtures
│   └── IMPLEMENTATION_PLAN.md         # Tech stack, src/ layout, and phased milestones (#1-#19)
├── data/
│   ├── schemas/                       # JSON Schema Draft 2020-12 contracts for all data files
│   ├── platforms/                     # Vehicle platform specs (zn6-zc6.json, g87-m2.json)
│   ├── bodies/                        # Side-view drawings, wheels, paints and photo credits
│   ├── kits/                          # Platform-scoped AUD aftermarket catalogues
│   ├── modes/                         # Driving-mode evaluation targets (driving-modes.json)
│   └── road-profiles/                 # Deterministic road surfaces & OptimumG impulse profile
└── src/                               # React interface, typed data loaders and physics engine
```

---

## Vehicle Drawings

The side views in `data/bodies/` were traced from these photographs and scaled to published dimensions. The traced files may count as adaptations, so reuse them under the photographs' own licences.

| Car | Photograph | Licence |
| :--- | :--- | :--- |
| BMW M2 (G87) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_rightside_of_BMW_M2_(G87)_with_M_Performance_Parts.jpg), aftermarket parts left out | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Toyota 86 / Subaru BRZ | [Shadman Samee](https://commons.wikimedia.org/wiki/File:Highway_in_the_sky_%27Blurple%27_Toyota_GT86,_Bangladesh._(34017511565).jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| Toyota 86 / Subaru BRZ (bumpers) | [Norbert Aepli](https://commons.wikimedia.org/wiki/File:2013-03-05_Geneva_Motor_Show_8300.JPG) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) |

The length, height and wheelbase are published figures. The 86's split between front and rear overhang is estimated from the photographs; only the sum is known.

---

## How to Collaborate

1. **Review the Planning Docs First:** Read [docs/USER_STORIES.md](docs/USER_STORIES.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PHYSICS_SPEC.md](docs/PHYSICS_SPEC.md), and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).
2. **Track Work on the GitHub Project Board:** All phased Epics and User Stories are tracked as linked GitHub Issues (`#1`–`#19`) on the repository's Project board.
3. **Branch & Pull Request Workflow:**
   - Create a short-lived feature branch from `main` (e.g., `docs/finalize-planning-and-schemas` or `feat/physics-wheel-rate`).
   - Open a Pull Request referencing the relevant issue number (`Closes #...`) so the other collaborator can review changes before merging.
4. **Conventions:**
   - Keep all measurements in **metric units** (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`) and kit prices in **AUD**.
   - Keep vehicle-specific numbers in `data/`, never hard-coded inside physics calculations.
