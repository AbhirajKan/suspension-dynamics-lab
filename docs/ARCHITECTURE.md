# Architecture Blueprint

This document defines how **Suspension Dynamics Lab** strictly separates **vehicle platform data**, **aftermarket kit catalogues**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**.

Keeping these layers decoupled allows us to start with two verified platforms (`zn6-zc6` and `g87-m2`) and add future cars, Australian aftermarket kits, or road profiles solely through validated JSON data files — without modifying physics formulas or rewriting UI components.

See also:
- [docs/PHYSICS_SPEC.md](./PHYSICS_SPEC.md) — Complete SI/metric equations, MCU hyperfoam math, 2-DOF RK4 solver, and golden unit-test fixtures.
- [docs/IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — Agreed frontend tech stack, `src/` layout, and phased milestones mapped to GitHub Issues `#1`–`#19`.
- [docs/USER_STORIES.md](./USER_STORIES.md) — Phased epics, user stories, and acceptance criteria.
- [docs/UX_AUDIT.md](./UX_AUDIT.md) — Persona research, journey maps, and prioritised UX findings.

---

## 1. Core Architectural Principle: Data vs. Physics vs. Presentation

```mermaid
flowchart LR
    subgraph Data["Data Layer (data/)"]
        S0["JSON Schemas\n(data/schemas/)"]
        P["Platform Specs\n(data/platforms/)"]
        K["Aftermarket Kits (AUD)\n(data/kits/)"]
        M["Driving Mode Targets\n(data/modes/)"]
        R["Road & Impulse Profiles\n(data/road-profiles/)"]
        BD["Vehicle Drawings\n(data/bodies/)"]
    end

    subgraph Engine["Physics Engine (src/physics/ — Pure SI Logic)"]
        S["Static & Modal Solver\nWheel/Ride Rate, Hz, Sag, Olley"]
        B["Bump-Stop & Packer Model\nFree Travel, C2 MCU Curve, Effective Zeta"]
        D["2-DOF Time-Domain Solver\nRK4 Pitch & Heave + Tyre Series Coupling"]
        F["Rig Sweep, Frequency Response\n& Run Analysis"]
        E["Mode Evaluator\nTarget Band Scoring & Diagnostics"]
    end

    subgraph UI["Presentation Layer (Vite + React + TS + Tailwind)"]
        C["Controls & Sliders\nMetric Units (N/mm, kgf/mm, mm, kg)"]
        V["Visualisations\nTo-Scale Car, Strut Cutaways & Instruments"]
        SC["Kit Bench\nFilter, Simulate & Fit"]
        RL["Run Log\nLocal Storage & CSV"]
    end

    S0 -. "validates" .-> P
    S0 -. "validates" .-> K
    S0 -. "validates" .-> M
    S0 -. "validates" .-> R
    S0 -. "validates" .-> BD
    BD --> V
    P --> Engine
    R --> D
    M --> E
    C --> Engine
    K --> SC
    SC -- "One-click load" --> C
    Engine --> V
    Engine --> C
    Engine --> RL
```

### Separation Rules
1. **The Physics Engine never knows which car it is simulating.** It receives a normalised parameter snapshot (mass, weight split, wheelbase, separate spring & damper motion ratios, spring rates, tyre rates, damping ratios, bump-stop/packer/drop geometry) and returns metric outputs.
2. **Platform data files never contain calculation logic.** They describe physical chassis constants, valid geometry options, OEM defaults, and UI slider guardrails.
3. **Driving mode configs define goals, not car specs.** Target frequency bands, minimum free bump travel, and $\zeta_{\text{eff}}$ floors live in `data/modes/driving-modes.json` so any car can be evaluated against `fast-road`, `track`, or `tarmac-rally`.
4. **Aftermarket kits live in parallel per-platform catalogues (`data/kits/<platform-id>.json`).** Each kit entry overrides only the tunable parameters it supplies (spring rates, rear layout, damper/bump-stop specs) so one-click loading and `"Modified from [Kit Name]"` dirty tracking work identically across every chassis.

---

## 2. Data Layer Contracts (`data/`)

All JSON files under `data/` conform to JSON Schema Draft 2020-12 definitions in `data/schemas/` and will additionally be validated at runtime/test time via Zod.

### 2.1 Vehicle Platform Schema (`data/schemas/platform.schema.json`)

Implemented in `data/platforms/zn6-zc6.json` and `data/platforms/g87-m2.json`.

| Section | Purpose | Key Fields (Metric) | Contrast (`ZN6/ZC6` vs. `G87 M2`) |
| :--- | :--- | :--- | :--- |
| **Identity** | Display labels & unique key | `id`, `make`, `model`, `chassisCode`, `displayName`, `years`, `drivetrain` | `zn6-zc6` (`2012-2020`) vs. `g87-m2` (`2023-present`) |
| **Mass & Dimensions** | Baseline chassis inertia inputs | `kerbMassKg`, `frontWeightPercent`, `wheelbaseMm`, `unsprungMassFrontKg`, `unsprungMassRearKg`, `pitchInertiaFactor` | `1,250 kg`, `53/47`, `2,570 mm`, `39/37 kg` unsprung vs. `1,725 kg`, `52.5/47.5`, `2,747 mm`, `48/46 kg` unsprung |
| **Front Suspension** | Front geometry & stroke limits | `architecture`, `springMotionRatio`, `damperMotionRatio`, `stockShockBumpTravelMm`, `oemSpringRateNmm`, `oemBumpStopLengthMm`, `oemPackerMm`, `oemMcuPresetId` | Both MacPherson strut (`0.95` vs. `0.96`); OEM bump stops `60 mm` vs. `75 mm` |
| **Rear Suspension Layouts** | Supported rear spring mountings | Array of layouts: `id`, `label`, `springMotionRatio`, `damperMotionRatio`, `stockShockBumpTravelMm`, `oemSpringRateNmm`, `oemBumpStopLengthMm`, `isDefault` | `ZN6/ZC6`: single concentric coilover (`0.76 / 0.76`). `G87 M2`: `divorced` (`springMR 0.64`, `damperMR 0.76`) or `true-coilover` (`0.76 / 0.76`) |
| **Dampers & Electronics** | OEM damper metadata & drop defaults | `hasAdaptiveDampers`, `adaptiveSystemName`, `defaultZetaFront`, `defaultZetaRear`, `defaultLoweringDropFrontMm`, `defaultLoweringDropRearMm`, `defaultIsFullBodyCoilover` | `ZN6/ZC6`: passive (`false`). `G87 M2`: BMW Adaptive M EDC (`true`) |
| **Tyre Defaults** | Baseline vertical tyre stiffness | `referenceTyreSizeFront/Rear`, `defaultTyreRateFrontNmm`, `defaultTyreRateRearNmm`, `referencePressureKpa` | `215/45R17` (`230/230 N/mm`) vs. `275/35R19` & `285/30R20` (`280/290 N/mm`) |
| **Slider Bounds** | Sensible UI min/max/step guardrails | Ranges for mass, split, spring rates, tyre rates, `zeta`, bump stop, packer, lowering drop, MCU stiffness | Prevents unrealistic extremes without hard-coding limits in React components |

### 2.2 Aftermarket Kit Catalogue Schema (`data/schemas/kit-catalogue.schema.json`)

Stored separately in `data/kits/zn6-zc6.json` and `data/kits/g87-m2.json` so Australian pricing (`AUD`) and new kits can be maintained independently of chassis physical constants. Each entry tracks `brand`, `kitName`, `partNumber`, `type` (`coilover`/`has`/`spring-damper`), `rearLayoutId`, `springRateFrontNmm`, `springRateRearNmm`, `springRateType`, bump-stop/packer/drop overrides, `isFullBodyCoilover`, `retainsEdc` (`yes`/`no`/`na`), `reversible`, `includesBumpStops`, `includesCamberTops`, `priceAud`, and `recommendedModes`.

### 2.3 Driving Mode Target Schema (`data/schemas/driving-modes.schema.json`)

Implemented in `data/modes/driving-modes.json` for `fast-road`, `track`, and `tarmac-rally`. Each mode defines:
- Min/ideal/max target bands + caution margins for $f_f$, $f_r$, $f_r/f_f$, and $\zeta$.
- Minimum & caution thresholds for free wheel bump travel (`mm`) and instantaneous effective damping ratio ($\zeta_{\text{eff}}$).
- Default road profile ID and reference evaluation speed (`km/h`).
- Chassis-agnostic `recommendedBaseline` physics targets used when a user optionally clicks **"Apply Mode Baseline"**.

### 2.4 Road Profile Schema (`data/schemas/road-profile.schema.json`)

Implemented in `data/road-profiles/` (`great-ocean-road.json`, `circuit-kerbs.json`, `tarmac-rally.json`, and `optimumg-impulse.json`). Profiles are defined as superimposed analytic elevation features (`haversine-bump`, `haversine-dip`, `sine-wave`, `kerb-ripple`) in `m` / `mm` so the RK4 solver evaluates smooth exact elevation and road velocity at any timestep.

**Fast Road** pairs the **Undulating road** test with 80 km/h. The [original profile](https://github.com/AbhirajKan/suspension-dynamics-lab/blob/2c8032d94009abf7e4e1107e0d05e4affdcec1aa/data/road-profiles/great-ocean-road.json) specifies a synthetic 160 m loop. The repository contains no surveyed elevation trace or calibration reference for a specific route. The legacy ID `great-ocean-road` keeps saved setups, links and runs usable.

Two windowed sine sections (two cycles over 36 m and three over 32 m) mix with two short bumps (+32 mm and +22 mm) and one broad dip (−38 mm). At 80 km/h the first section's 18 m wavelength corresponds to about 1.23 Hz, while the 2.4 m bump passes in 0.108 s. This lets the same run exercise both body motion and response to short inputs. [The solver](../src/physics/solver2dof.ts) evaluates the front at distance `vt`, the rear one wheelbase behind, and vertical road velocity as speed times local slope. Changing speed alters the timing without changing the surface.

### 2.5 Vehicle Body Schema (`data/schemas/vehicle-body.schema.json`)

Implemented in `data/bodies/<platform-id>.json`. Each file holds a side view as SVG path data in millimetres, with the rear axle at `x = 0`, the ground at `y = 0`, up negative and the car facing right. Layers are tagged by role (glass, seam, lamp and so on), and the drawing code decides how each role is painted. Files also carry overall length and height, overhangs, wheel design, factory paints and photo credits. Every platform must have a body file; the app refuses to start without one. The physics engine never reads these files.

---

## 3. Physics Engine Modules (`src/physics/`)

All internal calculations run in SI units (`kg`, `m`, `N/m`, `s`, `rad/s`) and convert to metric units at the UI boundary. Full formulas and verified test fixtures are specified in [docs/PHYSICS_SPEC.md](./PHYSICS_SPEC.md):

1. **Static & Modal Calculator (`staticModal.ts`, Phase 1):** Corner sprung masses, wheel rates ($K_w = K_s \cdot \text{MR}_{\text{spring}}^2$), tyre-compensated ride rates ($K_r$), undamped/damped ride frequencies ($f_f, f_r$), static sag (`mm`), frequency ratio ($f_r/f_f$), and Maurice Olley flat-ride pitch-sync speed (`km/h`).
2. **Non-Linear Bump-Stop & Packer Module (`bumpStop.ts`, Phase 2):** Free shock/wheel travel from damper stroke, lowering drop (`isFullBodyCoilover` aware), bump-stop length, and packer thickness; $C^2$-smooth compressible MCU hyperfoam force/stiffness curve; series tyre-bounded $K_{\text{eff}}$ and instantaneous $\zeta_{\text{eff}}$ collapse detection.
3. **2-DOF Pitch-and-Heave Solver (`solver2dof.ts` + `impulse.ts`, Phase 2):** Fixed-step RK4 (`dt = 2 ms`) coupled heave+pitch solver with 4-iteration Newton-Raphson series tyre force balance. Drives both the 60 fps animated side-profile car visual and the 2.0-second OptimumG impulse phase-convergence chart identically.
4. **Mode Evaluator (`modeEvaluator.ts`, Phase 3):** Compares static and dynamic metrics against `driving-modes.json` target bands and outputs structured pass/caution/warning diagnostics. `advise` proposes one change for a missed target and checks it against the same target before offering it.
5. **Two-Post Rig (`rig.ts`):** Logarithmic heave or pitch sweep fed to the same solver through the shared `Excitation` type.
6. **Frequency Response (`frequency.ts`):** Linear body gain per axle, solved directly from the half-car equations with the bump stops clear.
7. **Run Analysis (`analysis.ts`):** Travel used, time on the stop, tyre load, damper velocity histogram, body acceleration and pitch range for one run.

### Presentation and state

- `src/pages.ts` defines the public paths. Vite emits static directory indexes. `src/lib/navigation.tsx` handles in-page transitions and listens for browser history and fragment changes. See the [page map and reset semantics](GUIDED_LAB.md).
- `src/App.tsx` owns the active car, references, undo stack, shortlist and runs. It loads the bench, comparison, log and learning views separately. `src/Lab.tsx` connects the live simulation to the controls and charts.
- `src/state/session.ts` restores the current car to its defaults and validates per-car shortlists against the current catalogues.

- `src/state/bench.ts` runs tests and keeps the bench and run log in local storage, validated with Zod on load. An unreadable bench resets to stock; an unreadable run is dropped on its own.
- `src/lib/playback.ts` is one clock outside React that drives the scene, both strut cutaways and the data log.
- `src/draw/` holds the canvas drawing for cars and struts.

---

## 4. Resolved Design Decisions

All foundational decisions are now finalized and encoded in `data/` and `docs/`:

1. **Baseline `ZN6/ZC6` & `G87 M2` Specs:** Finalized in `data/platforms/zn6-zc6.json` and `data/platforms/g87-m2.json` with separate `springMotionRatio` and `damperMotionRatio` fields and golden reference fixtures in `docs/PHYSICS_SPEC.md`.
2. **Hyperelastic MCU Curve Model:** Adopted a $C^2$-smooth rational-power compressible hyperfoam model (`soft-street`, `oem-medium`, `firm-track` presets + continuous stiffness slider) solved in series with tyre vertical stiffness ($K_t$).
3. **Kit Catalogue Maintenance:** Separated into `data/kits/<platform-id>.json` with its own JSON schema (`data/schemas/kit-catalogue.schema.json`).
4. **Frontend Stack:** Pure static client-side **Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 + Zod + Vitest**, using HTML5 `<canvas>` for the 4-DOF half-car visual and custom SVG for the 2.0-second OptimumG impulse chart.
