# Implementation Plan & Engineering Roadmap

This document translates [USER_STORIES.md](./USER_STORIES.md), [ARCHITECTURE.md](./ARCHITECTURE.md), and [PHYSICS_SPEC.md](./PHYSICS_SPEC.md) into concrete engineering milestones mapped to GitHub Issues `#1`–`#19`.

---

## 1. Agreed Tech Stack

| Layer | Choice | Purpose |
| :--- | :--- | :--- |
| **Build & Framework** | Vite + React 19 + TypeScript (strict) | Fast local dev, static single-page build, strict unit-safe types |
| **Styling** | Tailwind CSS v4 | Clean, high-density motorsport telemetry UI with responsive F/R panels |
| **Runtime Validation** | Zod | Validates all JSON files in `data/` against the agreed contracts |
| **2-DOF Car Animation** | HTML5 `<canvas>` + `requestAnimationFrame` | Smooth 60 fps side-profile car visual with live bump-stop & kick HUD |
| **2.0s Impulse Chart** | Custom responsive SVG chart | Exact OptimumG styling, zero-crossing markers, settling envelope, hover crosshair |
| **Testing** | Vitest + React Testing Library | Unit tests for physics fixtures, RK4 stability, Zod data checks, and UI flows |

---

## 2. Target `src/` Directory Layout

```text
src/
├── types/                  # TypeScript types + Zod schemas mirroring data/schemas/*.schema.json
├── data/                   # Typed loaders importing JSON from ../../data/
├── physics/                # 100% pure, UI-free vehicle dynamics modules
│   ├── units.ts            # Explicit SI <-> metric conversion helpers
│   ├── staticModal.ts      # Phase 1: wheel rate, ride rate, Hz, static sag, Olley pitch-sync speed
│   ├── bumpStop.ts         # Phase 2: free travel, C2 MCU curve, effective zeta collapse
│   ├── roadProfile.ts      # Phase 2: deterministic road elevation & slope evaluator
│   ├── solver2dof.ts       # Phase 2: fixed-step RK4 coupled pitch+heave + Newton-Raphson tyre series
│   ├── impulse.ts          # Phase 2: OptimumG 2.0s impulse response & convergence metrics
│   └── modeEvaluator.ts    # Phase 3: Fast Road / Track / Tarmac Rally rubric evaluation
├── state/                  # Simulator React store/context (platform, setup sliders, loaded kit + dirty tracking)
├── components/
│   ├── PlatformBar.tsx     # Platform selector, rear layout toggle, reset defaults, loaded kit status badge
│   ├── TuningControls.tsx  # Dual-unit spring sliders, zeta, mass/split, tyre rate, bump-stop/packer sliders
│   ├── MetricsPanel.tsx    # Side-by-side F/R outputs, Olley flat-ride readout, mode badges
│   ├── SimCanvas2DOF.tsx   # Real-time animated side-profile car over road profiles + kick warning HUD
│   ├── ImpulseChart.tsx    # OptimumG 2.0s front vs. rear phase-convergence chart
│   └── KitScanner.tsx      # Platform-scoped filterable AUD kit scanner with one-click load
├── App.tsx
└── main.tsx
```

---

## 3. Phased Delivery Milestones

### Phase 1: Core Physics & Multi-Platform Configurator
**Issues:** Epic `#14` (`#1`, `#2`, `#3`), Epic `#15` (`#4`, `#5`, `#6`)

1. **Project Scaffold & Data Validation**
   - Initialise Vite + React + TypeScript + Tailwind + Vitest + Zod.
   - Implement `src/types/` Zod schemas matching `data/schemas/*.schema.json`.
   - Write automated schema-validation tests covering every JSON file in `data/`.
2. **Pure Static & Modal Physics Core (`#4`, `#5`)**
   - Implement `src/physics/units.ts` and `src/physics/staticModal.ts`.
   - Add golden unit tests verifying all 7 reference cases in `docs/PHYSICS_SPEC.md` Section 6, plus edge cases (`f_r <= f_f`, extreme mass splits, dual `N/mm` / `kgf/mm` rounding).
3. **Phase 1 Interactive UI (`#1`, `#2`, `#3`, `#6`)**
   - Build `PlatformBar` with platform switcher (`zn6-zc6`, `g87-m2`), conditional rear layout toggle (shown for multi-layout platforms like `G87 M2`, clean read-only label for single-layout `ZN6/ZC6`), and "Reset to OEM Defaults".
   - Build `TuningControls` with mass (`kg`), front/rear weight split (`%`), front/rear tyre vertical rate (`N/mm`), dual-unit spring rate sliders (`N/mm` + `kgf/mm`), and independent front/rear damping ratio (`zeta`) sliders.
   - Build `MetricsPanel` displaying side-by-side front/rear corner sprung weight, wheel rate, ride rate, ride frequency (`Hz`), static sag (`mm`), frequency ratio ($f_r/f_f$), and Maurice Olley flat-ride pitch-sync speed (`km/h`).

**Phase 1 Exit Criteria:** All Phase 1 unit & component tests pass; adding a third platform JSON file works with zero changes to `src/physics/` or UI components.

---

### Phase 2: Bump-Stop/Packer Modelling, 2-DOF Sim & Impulse Chart
**Issues:** Epic `#16` (`#7`, `#8`), Epic `#17` (`#9`, `#10`)

1. **Hyperelastic MCU Bump-Stop & Packer Engine (`#7`, `#8`)**
   - Implement `src/physics/bumpStop.ts` (available bump travel, lowering drop coupling, $C^2$ MCU force/stiffness curve, series tyre-bounded $K_{\text{eff}}$, and $\zeta_{\text{eff}}$ collapse detection).
   - Add unit tests verifying static bump-stop engagement on lowered OEM struts (e.g., G87 lowered 20 mm on OEM dampers), smooth engagement continuity, and $\zeta_{\text{eff}}$ drop below `0.16` under heavy compression.
2. **2-DOF Time-Domain Solver & OptimumG Impulse Module (`#9`, `#10`)**
   - Implement `src/physics/roadProfile.ts`, `src/physics/solver2dof.ts` (fixed-step RK4 @ 500 Hz + 4-iteration Newton-Raphson series tyre balance), and `src/physics/impulse.ts`.
   - Add numerical stability tests (energy dissipation under free decay, zero drift on flat road, stability under steep MCU densification on `tarmac-rally.json`).
3. **Phase 2 Interactive Visualisations (`#7`, `#8`, `#9`, `#10`)**
   - Extend `TuningControls` with bump-stop length (`mm`), MCU preset/stiffness (`N/mm`), packer thickness (`mm`), lowering drop (`mm`), and full-body coilover toggle, plus a live force-deflection & $\zeta_{\text{eff}}$ mini-curve.
   - Build `SimCanvas2DOF` (60 fps animated side-profile car driving over selectable road profiles with play/pause, speed slider in `km/h`, glowing bump-stop contact markers, and live **"Bump-Stop Kick / Damping-Ratio Collapse"** warning HUD).
   - Build `ImpulseChart` plotting 2.0-second front vs. rear heave (`mm`) with wheelbase delay cue, phase-convergence marker, and `±5%` settling envelope.

**Phase 2 Exit Criteria:** Real-time car visual and 2.0s impulse chart share the exact same solver, run smoothly at 60 fps during live slider adjustments, and pass all solver stability & collapse tests.

---

### Phase 3: Driving Modes & Australian Aftermarket Kit Scanner
**Issues:** Epic `#18` (`#11`), Epic `#19` (`#12`, `#13`)

1. **Mode Evaluator Engine (`#11`)**
   - Implement `src/physics/modeEvaluator.ts` evaluating static and dynamic outputs against `data/modes/driving-modes.json` (`fast-road`, `track`, `tarmac-rally`).
   - Implement inverse target solver for the optional **"Apply Mode Baseline"** button (computing matching spring rates for the active platform and rear layout without ever overwriting sliders automatically on mode switch).
2. **Driving Mode UI (`#11`)**
   - Add mode switcher with pass/caution/warning badges and plain-English metric explanations.
3. **Aftermarket Kit Scanner & One-Click Load (`#12`, `#13`)**
   - Build `KitScanner` reading `data/kits/<platform-id>.json` with filters for kit type (`coilover`/`has`), EDC retention (`yes`/`no`/`na`), reversibility, included bump stops, rear layout, and max `AUD` budget.
   - Implement one-click **"Load into Simulator"** applying spring rates, rear layout, damping defaults, bump-stop lengths, packers, and drop settings, plus active kit badge and `"Modified from [Kit Name]"` dirty-state detection when any slider changes.

**Phase 3 Exit Criteria:** All 13 user stories (`#1`–`#13`) meet acceptance criteria; production static build (`npm run build`) and full Vitest suite pass cleanly.
