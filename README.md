# Suspension Dynamics Lab

**Suspension Dynamics Lab** is a generalised, physics-based suspension configurator and 2-DOF (pitch-and-heave) vehicle dynamics simulator for car enthusiasts and track-day drivers.

Instead of hard-coding one car's geometry into a calculator, the app separates **vehicle platform data**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**. That makes it straightforward to compare setups across different cars and add new chassis via data files later.

> **Project Status:** Foundation & planning phase. No application code or frontend framework has been scaffolded yet — we are aligning on user stories, platform schemas, and architecture first.

---

## Initial Supported Platforms (Phase 1)

| Platform | Chassis Code | Baseline Profile | Suspension Architecture |
| :--- | :--- | :--- | :--- |
| **Toyota 86 / Subaru BRZ** | `ZN6` / `ZC6` | Lightweight RWD coupe (~1,250 kg) | MacPherson strut front / double-wishbone rear |
| **BMW M2** | `G87` | Modern RWD coupe (~1,725 kg, 52.5/47.5 weight split, 2,747 mm wheelbase) | MacPherson strut front (MR ~0.96) / 5-link divorced rear (MR ~0.64) or true rear coilover (MR ~0.76), with adaptive EDC dampers |

---

## Target Driving Modes

1. **Fast Road:** Bumpy B-roads (for example, Great Ocean Road 80 km/h undulations). Prioritises flat-ride pitch control, compliance, and bump-stop travel margin.
2. **Track:** Smooth circuits. Prioritises higher ride frequencies, roll and dive support, and optional packer tuning.
3. **Tarmac Rally:** Broken asphalt, crests, and compression dips. Prioritises usable stroke, energy absorption, and avoiding damping-ratio collapse ("bump-stop kick").

---

## Planned Core Capabilities

- **Published Vehicle Dynamics Calculations:** Wheel rate, series tyre-compensated ride rate, undamped ride frequency (Hz), Maurice Olley flat-ride pitch-sync speed (km/h), and static sag (mm), grounded in Milliken & Milliken, Gillespie, and OptimumG methodology.
- **Interactive Tuning Controls:** Sliders for spring rates (`N/mm` and `kgf/mm`), rear spring layout (divorced vs. true coilover), damping ratio (`zeta`), tyre vertical rate, vehicle mass/weight split, bump-stop length, hyperelastic MCU stiffness, and packer thickness.
- **2-DOF Pitch-and-Heave Simulation:** Real-time animated car visual driving over selectable road profiles with live bump-stop contact indicators and effective damping-ratio collapse warnings.
- **Impulse Bump Phase-Convergence Chart:** OptimumG-style 2.0-second response chart comparing front vs. rear heave convergence.
- **Aftermarket Kit Scanner:** Filterable coilover and HAS (Height-Adjustable Spring) catalogue per platform — tracking EDC retention, reversibility, included bump stops, and AUD pricing — with one-click loading into the simulator.
- **Metric Units Throughout:** `kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, and `km/h`.

---

## Repository Layout

```text
suspension-dynamics-lab/
├── README.md                  # Project overview and collaboration guide
├── docs/
│   ├── USER_STORIES.md        # Phased epics, user stories, and acceptance criteria
│   └── ARCHITECTURE.md        # Decoupled data, mode, and physics engine blueprint
├── data/
│   ├── platforms/             # Future vehicle platform JSON files (e.g., zn6-zc6, g87-m2)
│   └── road-profiles/         # Future road-surface and impulse profile JSON files
└── src/                       # Application source placeholder (empty during planning)
```

---

## How to Collaborate

1. **Review the Planning Docs First:** Read [docs/USER_STORIES.md](docs/USER_STORIES.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
2. **Track Work on the GitHub Project Board:** All phased Epics and User Stories are tracked as linked GitHub Issues on the repository's Project board. Use issue comments to refine acceptance criteria, verify platform measurements (motion ratios, weights, stroke limits), or propose adjustments before coding starts.
3. **Branch & Pull Request Workflow:**
   - Create a short-lived feature branch from `main` (e.g., `docs/refine-g87-specs` or `feat/physics-wheel-rate`).
   - Open a Pull Request referencing the relevant issue number (`Closes #...`) so the other collaborator can review changes before merging.
4. **Conventions:**
   - Keep all measurements in **metric units** (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`) and kit prices in **AUD**.
   - Keep vehicle-specific numbers in `data/`, never hard-coded inside physics calculations.
