# Suspension Dynamics Lab

**Suspension Dynamics Lab** is a generalised, physics-based suspension configurator and 2-DOF (pitch-and-heave) vehicle dynamics simulator for car enthusiasts and track-day drivers.

Instead of hard-coding one car's geometry into a calculator, the app separates **vehicle platform data**, **aftermarket kit catalogues**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**. That makes it straightforward to compare setups across different cars and add new chassis via data files later.

## Run locally

Use Node.js 22.12+ and npm. Run `npm ci` and `npm run dev`, then open the local URL shown by Vite. Use `npm test` for the seven reference cases and `npm run build` for strict TypeScript checks and the static bundle in `dist/`.

Start in **Simulator** to tune the selected car or open **Kit scanner** to load a catalogue entry. Changing driving mode re-evaluates the setup on the current road at the current speed. **Apply mode baseline** changes springs, damping, MCU presets and packers. Refreshing the page clears your changes.

The animation exaggerates vertical motion for visibility. The chart always uses the standard impulse at your selected speed. These results describe the specified half-car model and are estimates.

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
- **Interactive Tuning Controls:** Sliders for spring rates (`N/mm` and `kgf/mm`), rear spring layout (divorced vs. true coilover), damping ratio (`zeta`), tyre vertical rate, vehicle mass/weight split, bump-stop length, hyperelastic MCU stiffness, lowering drop, and packer thickness.
- **2-DOF Pitch-and-Heave Simulation:** Real-time animated car visual driving over selectable road profiles with live bump-stop contact indicators and effective damping-ratio collapse warnings.
- **Impulse Bump Phase-Convergence Chart:** OptimumG-style 2.0-second response chart comparing front vs. rear heave convergence.
- **Aftermarket Kit Scanner:** Filterable coilover and HAS (Height-Adjustable Spring) catalogue per platform — tracking EDC retention, reversibility, included bump stops, and AUD pricing — with one-click loading into the simulator.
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
│   ├── kits/                          # Platform-scoped AUD aftermarket catalogues
│   ├── modes/                         # Driving-mode evaluation targets (driving-modes.json)
│   └── road-profiles/                 # Deterministic road surfaces & OptimumG impulse profile
└── src/                               # React interface, typed data loaders and physics engine
```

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
