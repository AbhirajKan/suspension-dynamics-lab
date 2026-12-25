# Suspension Dynamics Lab

**Suspension Dynamics Lab** is a generalised, physics-based suspension configurator and 4-DOF (heave, pitch and two unsprung masses) vehicle dynamics simulator for car enthusiasts and track-day drivers.

Instead of hard-coding one car's geometry into a calculator, the app separates **vehicle platform data**, **aftermarket kit catalogues**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**. That makes it straightforward to compare setups across different cars and add new chassis via data files later.

## Run locally

Use Node.js 22.12+ and npm. Run `npm ci` and `npm run dev`, then open the local URL shown by Vite. Use `npm test` for the physics and state tests and `npm run build` for strict TypeScript checks and the static bundle in `dist/`.

The static build contains directory indexes for all six pages. Serve `dist/` at the site root. For browser regressions, install the development dependencies with `npm ci`, run `npx playwright install chromium` once, then run `npm run test:browser`. Set `CHROMIUM_PATH` to use an installed Chromium executable.

## Using the bench

Choose a car on **Start** and follow **Looks and feel**, **Road and track**, or **Tune in detail**. Use **Start** at any time to change goals while keeping your work. **Start over** resets the selected car, comparison and test after confirmation. The other car, saved runs, shortlists and paint remain. [Design review and page map](docs/GUIDED_LAB.md) explains the decisions and links to the earlier audit.

**Learn** has five [interactive lessons](docs/LEARNING_GUIDE.md) based on the current car. Moving a lesson slider leaves the setup unchanged. The help buttons on the setup sheet explain key terms.

- **Bench:** Pick a car, change the setup sheet, and watch both corners, the car and the data log respond. Each car keeps its own setup. Space plays and pauses, and dragging across the data log scrubs the car.
- **Tests:** Three road loops, plus heave and pitch sweeps from 0.5 to 20 Hz on a two-post rig. The rig view also works with the roads.
- **Compare with:** Every instrument shows a reference setup behind the live one. It starts as OEM. Pin the current setup, or choose a kit or a logged run.
- **Targets:** A mode selects a road and speed, leaving the suspension intact. Manual test changes are flagged. **Load the baseline** tries a simulated parts and damping change. Target ranges cannot establish safety or grip.
- **Kits:** Shortlist up to three kits for paired road and track results against stock. Each kit also runs on the current bench test. A kit is fitted to stock parts and keeps your mass, weight split and tyre changes. [Product sources and photo labels](docs/PRODUCT_SOURCES.md) identify listing evidence, examples and fitment limitations.
- **Spring sweep:** Try both axles or one at a time at ±1 kgf/mm. Shaft damping stays fixed by default. Use the setup sheet to change valving, ratios or the damping policy.
- **Share or import:** Copy a setup link or save JSON. A recipient can inspect the test conditions before loading the setup.
- **Run log:** Keeps up to 100 named runs with their results. Load, compare or export them as CSV.

The current setup, shortlists and run log are saved in this browser for this site only. Movement is drawn at three times scale unless **True movement** is selected; the strut cutaways are always at true scale. Results describe the half-car model in [docs/PHYSICS_SPEC.md](docs/PHYSICS_SPEC.md) and are estimates.

---

## Initial Supported Platforms (Phase 1)

| Platform | Chassis Code | Baseline Profile | Suspension Architecture |
| :--- | :--- | :--- | :--- |
| **Toyota 86 / Subaru BRZ** | `ZN6` / `ZC6` | Lightweight RWD coupe (`1,250 kg`, 53/47 split, `2,570 mm` wheelbase) | MacPherson strut front (MR `0.95`) / double-wishbone concentric coilover rear (MR `0.76`) |
| **BMW M2** | `G87` | Modern RWD coupe (`1,725 kg`, 52.5/47.5 split, `2,747 mm` wheelbase) | Double-joint MacPherson strut front (MR `0.96`) / 5-link divorced rear (spring MR `0.64`, damper MR `0.76`) or true rear coilover (MR `0.76`), with adaptive EDC dampers |

---

## Target Driving Modes

1. **Fast Road:** The synthetic **Undulating road** features rolling rises, short bumps and a broad dip over 160 m at 80 km/h. Drag along the profile to pause at any point. Targets favour pitch control, compliance and travel before bump-stop contact.
2. **Track:** Smooth circuits. Prioritises higher ride frequencies, roll and dive support, and optional packer tuning.
3. **Tarmac Rally:** Broken asphalt, crests, and compression dips. Prioritises usable stroke, energy absorption, and avoiding damping-ratio collapse ("bump-stop kick").

---

## Core Capabilities

- **Published Vehicle Dynamics Calculations:** Wheel rate, series tyre-compensated ride rate, undamped ride frequency (Hz), Maurice Olley flat-ride pitch-sync speed (km/h), and static sag (mm), grounded in Milliken & Milliken, Gillespie, and OptimumG methodology.
- **Setup Sheet:** Typed values, steppers and sliders for spring rates (`N/mm` and `kgf/mm`), rear spring layout (divorced vs. true coilover), damping ratio (`zeta`), tyre vertical rate, vehicle mass/weight split, bump-stop length, hyperelastic MCU stiffness, lowering drop, and packer thickness.
- **4-DOF Half-Car Simulation:** Each car drawn to scale from its published dimensions, on the road or a two-post rig, with an X-ray view, live strut cutaways, bump-stop contact lamps and effective damping-ratio collapse.
- **Instruments:** Data log, wheel travel and corner load, damper velocity histograms, and body frequency response.
- **Impulse Bump Phase-Convergence Chart:** OptimumG-style 2.0-second response chart comparing front vs. rear heave convergence.
- **Kit Bench:** Filterable, sortable lowering spring, spring/damper, coilover and HAS (Height-Adjustable Spring) catalogue per platform — tracking EDC retention, reversibility, included bump stops, and AUD pricing — with each kit's simulated result.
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
│   ├── UX_AUDIT.md                    # Persona research, journey maps and prioritised UX findings
│   ├── ux/                            # Screenshots used by the UX audit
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
