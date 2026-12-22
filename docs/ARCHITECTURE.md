# Architecture Blueprint (Foundation)

This document is a high-level, non-code blueprint describing how **Suspension Dynamics Lab** separates **vehicle platform data**, **driving-mode targets**, **road profiles**, and the **vehicle dynamics physics engine**.

Keeping these layers strictly decoupled allows us to start with two platforms (`zn6-zc6` and `g87-m2`) and add future cars, aftermarket kits, or road profiles by editing data files — without touching physics formulas or rewriting UI screens.

---

## 1. Core Architectural Principle: Data vs. Physics vs. Presentation

```mermaid
flowchart LR
    subgraph Data["Data Layer (data/)"]
        P["Platform Schemas\n(zn6-zc6, g87-m2)"]
        K["Aftermarket Kit Catalogues\n(per platform)"]
        M["Driving Mode Targets\n(fast-road, track, tarmac-rally)"]
        R["Road & Impulse Profiles\n(e.g., Great Ocean Road)"]
    end

    subgraph Engine["Physics Engine (Pure Logic)"]
        S["Static & Modal Solver\nWheel/Ride Rate, Hz, Sag, Olley"]
        B["Bump-Stop & Packer Model\nFree Travel, MCU Curve, Effective Zeta"]
        D["2-DOF Time-Domain Solver\nCoupled Pitch & Heave + 2.0s Impulse"]
        E["Mode Evaluator\nTarget Band Scoring & Warnings"]
    end

    subgraph UI["Presentation Layer (Future Web UI)"]
        C["Controls & Sliders\nMetric Units (N/mm, kgf/mm, mm, kg)"]
        V["Visualisations\n2-DOF Car Sim & Impulse Chart"]
        SC["Kit Scanner\nFilter & One-Click Load"]
    end

    P --> Engine
    R --> D
    M --> E
    C --> Engine
    K --> SC
    SC -- "One-click load" --> C
    Engine --> V
    Engine --> C
```

### Separation Rules
1. **The Physics Engine never knows which car it is simulating.** It receives a normalised parameter snapshot (mass, weight split, wheelbase, motion ratios, spring rates, tyre rates, damping ratios, bump-stop/packer geometry) and returns metric outputs.
2. **Platform data files never contain calculation logic.** They describe physical chassis constants, valid geometry options, slider bounds, and OEM defaults.
3. **Driving mode configs define goals, not car specs.** Target frequency bands, minimum bump-stop travel margins, and flat-ride priorities live in mode configs so any car can be evaluated against `fast-road`, `track`, or `tarmac-rally`.
4. **Aftermarket kits map cleanly onto platform parameters.** A kit entry overrides only the tunable fields it supplies (spring rates, rear layout, bump-stop specs) so one-click loading works identically across every platform.

---

## 2. Vehicle Platform JSON Schema (`data/platforms/`)

Each supported chassis will live in its own JSON file — starting with `data/platforms/zn6-zc6.json` and `data/platforms/g87-m2.json`.

### Planned Schema Sections

| Section | Purpose | Key Fields (Metric) | Example Contrast (`ZN6/ZC6` vs. `G87 M2`) |
| :--- | :--- | :--- | :--- |
| **Identity** | Display labels and unique key | `id`, `make`, `model`, `chassisCode`, `drivetrain`, `notes` | `zn6-zc6` (Toyota 86 / Subaru BRZ) vs. `g87-m2` (BMW M2) |
| **Mass & Dimensions** | Baseline chassis inertia inputs | `kerbMassKg`, `frontWeightPercent`, `wheelbaseMm`, `unsprungMassFrontKg`, `unsprungMassRearKg`, `pitchInertiaFactor` | `~1,250 kg` lightweight coupe vs. `~1,725 kg`, `52.5/47.5` split, `2,747 mm` wheelbase |
| **Front Suspension** | Front architecture and travel limits | `architecture`, `motionRatio`, `maxBumpTravelMm`, `oemSpringRateNmm`, `oemBumpStopLengthMm`, `oemPackerMm` | Both MacPherson strut front (`G87` MR ~0.96) |
| **Rear Suspension Layouts** | One or more supported rear spring mountings | Array of layout options: `id`, `label`, `architecture`, `motionRatio`, `maxBumpTravelMm`, `oemSpringRateNmm`, `isDefault` | `ZN6/ZC6`: single double-wishbone coilover layout. `G87 M2`: `divorced` (5-link, MR ~0.64) or `true-coilover` (MR ~0.76) |
| **Dampers & Electronics** | OEM damper metadata | `hasAdaptiveDampers`, `adaptiveSystemName`, `defaultZetaFront`, `defaultZetaRear` | `ZN6/ZC6`: passive (`false`). `G87 M2`: adaptive EDC (`true`) |
| **Tyre Defaults** | Baseline vertical tyre stiffness | `defaultTyreRateFrontNmm`, `defaultTyreRateRearNmm`, `referenceTyreSize` | Platform-appropriate sidewall stiffness defaults |
| **Slider Bounds** | Sensible UI min/max guardrails | Min/max ranges for mass, spring rates (`N/mm`), tyre rates, bump-stop lengths, and packers | Prevents unrealistic slider extremes without hard-coding limits in the UI |
| **Aftermarket Kits** | Platform-linked kit catalogue (inline or companion file) | `brand`, `kitName`, `type` (`coilover`/`has`), `rearLayoutId`, `springRateFrontNmm`, `springRateRearNmm`, `retainsEdc`, `reversible`, `includesBumpStops`, `priceAud`, `notes` | Scoped cleanly per platform for the Phase 3 scanner |

---

## 3. Driving Mode Target Schema (`fast-road`, `track`, `tarmac-rally`)

Driving modes define **evaluation rubrics** and **recommended priorities** independent of chassis code.

| Mode ID | Typical Surface / Scenario | Key Physics Priorities | Target Signals Evaluated |
| :--- | :--- | :--- | :--- |
| **`fast-road`** | Bumpy B-roads (e.g., Great Ocean Road at 80 km/h) | Flat-ride pitch control, vertical compliance, generous bump-stop margin | Moderate ride frequency band (`Hz`), rear-over-front flat-ride ratio ($f_r > f_f$), pitch-sync speed near cruising pace (`km/h`), ample free travel (`mm`) before MCU contact |
| **`track`** | Smooth circuits & kerbs | Higher ride frequencies, roll/dive platform support, controlled packer use | Higher ride frequency band (`Hz`), firmer damping ratio (`zeta`), intentional/predictable bump-stop or packer engagement tolerance |
| **`tarmac-rally`** | Broken asphalt, crests, compression dips | Usable wheel stroke, high-energy absorption, zero harsh bump-stop kick | Compliant frequency band (`Hz`), high free bump travel (`mm`), strict floor on effective damping ratio ($\zeta_{\text{eff}}$) during compression |

Each mode definition will specify:
- Target min/ideal/max ranges for front and rear ride frequency (`Hz`), frequency ratio ($f_r / f_f$), and damping ratio (`zeta`).
- Minimum free bump travel (`mm`) and minimum safe effective damping ratio ($\zeta_{\text{eff}}$) under compression.
- Default road profile ID and reference evaluation speed (`km/h`) when testing that mode in the 2-DOF simulation.
- Plain-English status explanations for pass, caution, and warning states.

---

## 4. Road Profile Schema (`data/road-profiles/`)

Road profiles are stored separately from the solver so new test roads can be added without modifying simulation logic:
- **Deterministic surface profiles** (e.g., Great Ocean Road undulations, tarmac rally crest-and-dip, circuit kerb strip) defined as distance-vs-elevation sequences (`m` / `mm`) plus a default vehicle speed (`km/h`).
- **Standardised impulse profile** used by the OptimumG-style 2.0-second phase-convergence chart, where the rear axle sees the same vertical input delayed by $\Delta t = \text{wheelbase} / v$.

---

## 5. Physics Engine Modules (Pure, Unit-Consistent Core)

All internal physics calculations operate in SI units (`kg`, `m`, `N/m`, `s`, `rad/s`) and convert cleanly at the boundary to user-facing metric units (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`).

1. **Static & Modal Calculator (Phase 1):**
   - Computes corner sprung masses, wheel rates ($K_w = K_s \cdot \text{MR}^2$), tyre-compensated ride rates ($K_r = (K_w \cdot K_t)/(K_w + K_t)$), undamped ride frequencies ($f_f, f_r$), static sag (`mm`), frequency ratio ($f_r / f_f$), and Maurice Olley flat-ride pitch-sync speed (`km/h`).
   - Grounded in Milliken & Milliken, Gillespie, and OptimumG reference equations.
2. **Non-Linear Bump-Stop & Packer Module (Phase 2):**
   - Models free bump travel (`mm`) from shock stroke, static sag, bump-stop length, and packer thickness.
   - Evaluates a progressive hyperelastic MCU stiffness curve once engaged and computes the resulting instantaneous **effective damping ratio** ($\zeta_{\text{eff}}$) to detect damping-ratio collapse ("bump-stop kick").
3. **2-DOF Pitch-and-Heave Time-Domain Solver (Phase 2):**
   - Integrates front and rear vertical motion and chassis pitch over road elevation inputs (using a fixed small timestep for stability when the non-linear bump stop engages).
   - Feeds both the real-time animated car visual and the 2.0-second impulse phase-convergence chart from the exact same solver so visual behaviour and charts always match.
4. **Mode Evaluator (Phase 3):**
   - Compares current static and dynamic outputs against the selected driving mode's target bands and returns structured pass/caution/warning diagnostics.

---

## 6. Open Design Decisions to Confirm Before Phase 1 Code

Before choosing a frontend stack or writing code, collaborators should review and confirm:
1. **Baseline `ZN6/ZC6` and `G87 M2` numbers:** Finalise exact OEM spring rates, motion ratios, unsprung corner masses, and strut stroke limits we want as defaults.
2. **Hyperelastic MCU curve model:** Agree on the exact progressive bump-stop force-displacement approximation (e.g., polynomial/power-law vs. piecewise lookup) for Phase 2.
3. **Kit catalogue maintenance:** Confirm whether aftermarket kits should live inside each platform file or in a parallel `data/kits/<platform-id>.json` file for easier editing.
