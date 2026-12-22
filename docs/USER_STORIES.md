# User Stories & Phased Roadmap

This document breaks the **Suspension Dynamics Lab** vision into three delivery phases. Each user story includes concrete acceptance criteria so both collaborators can review, refine, and verify work before moving to the next phase.

All user-facing inputs, outputs, and charts use **metric units** (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`) and **AUD** for aftermarket kit pricing.

---

## Phase 1: Core Physics & Platform Schema

**Goal:** Establish a clean, data-driven vehicle platform schema (`zn6-zc6` and `g87-m2`) and a verified baseline vehicle dynamics calculation engine decoupled from any single car.

### Epic 1.1: Multi-Platform Vehicle Configuration

#### US-1.1.1 — Select a Vehicle Platform
> **As a** car enthusiast, **I want to** switch between supported vehicle platforms (Toyota 86 / Subaru BRZ `ZN6/ZC6` and BMW M2 `G87`) **so that** the simulator loads that car's baseline weight, wheelbase, suspension geometry, and OEM spring defaults automatically.

**Acceptance Criteria:**
- A platform selector lists at least `Toyota 86 / Subaru BRZ (ZN6 / ZC6)` and `BMW M2 (G87)` loaded from external platform data files (not hard-coded in UI components).
- Selecting a platform populates baseline kerb/test mass (`kg`), front/rear weight split (`%`), wheelbase (`mm`), front/rear motion ratios, available rear spring layouts, and OEM baseline spring/tyre defaults.
- Adding a new platform data file following the agreed schema requires no changes to the physics engine.

#### US-1.1.2 — Switch Rear Suspension Layout (Divorced vs. True Coilover)
> **As a** G87 M2 tuner, **I want to** toggle between a divorced rear spring layout (MR ~0.64) and a true rear coilover layout (MR ~0.76) **so that** I can accurately compare how the change in motion ratio alters rear wheel rate and ride frequency.

**Acceptance Criteria:**
- Platforms that support multiple rear spring mounting locations expose a rear layout selector (for example, `Divorced Spring` vs. `True Coilover` on `G87 M2`).
- Platforms with a single rear mounting geometry (such as `ZN6/ZC6` double-wishbone coilover) display their single layout clearly without misleading toggle options.
- Switching rear layout immediately updates the effective rear motion ratio (`MR`), recalculates rear wheel rate, ride rate, ride frequency, sag, and flat-ride pitch-sync speed, and preserves or clearly indicates the current spring rate.

#### US-1.1.3 — Adjust Mass, Weight Distribution, and Tyre Vertical Rate
> **As a** driver preparing for street or track use, **I want to** adjust total vehicle mass (`kg`), front/rear weight split (`%`), and tyre vertical spring rate (`N/mm`) **so that** calculations reflect driver/passenger load, fuel, weight reduction, or different tyre sidewalls and pressures.

**Acceptance Criteria:**
- Interactive sliders (with numeric readouts) allow adjusting vehicle mass (`kg`), front weight percentage (`%`, automatically balancing rear `%`), and front/rear tyre vertical rate (`N/mm`).
- Resetting to platform defaults restores the car's baseline mass, split, and tyre rates.
- Corner sprung weights (`kg`) update live and feed directly into static sag and ride frequency calculations.

---

### Epic 1.2: Published Vehicle Dynamics Physics Engine

#### US-1.2.1 — Core Vertical Suspension Calculations
> **As a** suspension tuner, **I want to** see live front and rear wheel rate, tyre-compensated ride rate, undamped ride frequency (`Hz`), and static sag (`mm`) **so that** I can evaluate a spring setup using standard published vehicle dynamics equations.

**Acceptance Criteria:**
- Calculations follow published Milliken & Milliken, Gillespie, and OptimumG formulas:
  - Wheel rate: $K_w = K_s \cdot \text{MR}^2$ (`N/mm`)
  - Series tyre-compensated ride rate: $K_r = (K_w \cdot K_t) / (K_w + K_t)$ (`N/mm`)
  - Undamped ride frequency: $f = \frac{1}{2\pi}\sqrt{K_r / m_s}$ (`Hz`, using consistent SI units)
  - Static sag under corner sprung mass (`mm`)
- Physics calculations live in pure, UI-independent modules that can be verified against known hand-calculated reference cases for both `ZN6/ZC6` and `G87 M2`.
- Front and rear outputs are displayed side by side in metric units.

#### US-1.2.2 — Maurice Olley Flat-Ride Pitch-Sync Speed
> **As a** fast-road driver, **I want to** see the rear-to-front ride frequency ratio and the Maurice Olley flat-ride pitch-sync speed (`km/h`) **so that** I know at what road speed the front and rear axles settle in phase rather than porpoising.

**Acceptance Criteria:**
- The engine computes the rear-to-front ride frequency ratio ($f_r / f_f$) and highlights whether the setup is in a flat-ride regime ($f_r > f_f$) or pitch-prone regime ($f_r \le f_f$).
- Using the platform's wheelbase (`mm`) and axle ride frequencies (`Hz`), the engine calculates the flat-ride pitch-sync speed (`km/h`) where the wheelbase transit time aligns rear and front oscillation phases.
- When $f_r \le f_f$ (no flat-ride convergence), the output clearly states that flat-ride sync does not occur instead of showing a misleading or negative speed.

#### US-1.2.3 — Spring Rate (Dual Metric Units) and Damping Ratio Controls
> **As an** enthusiast comparing Japanese, European, and Australian spring specs, **I want to** adjust front and rear spring rates with live `N/mm` and `kgf/mm` readouts and tune the damping ratio (`zeta`) **so that** I can work natively with either spring-rate convention and see how damping shapes body control.

**Acceptance Criteria:**
- Front and rear spring rate sliders display both `N/mm` and `kgf/mm` simultaneously (using $1\text{ kgf/mm} = 9.80665\text{ N/mm}$).
- Damping ratio (`zeta`) sliders allow independent front and rear adjustment across realistic street-to-track ranges (e.g., `0.20` to `0.85`).
- Changing spring rate or `zeta` recalculates all dependent physics metrics in real time without page reloads.

---

## Phase 2: Interactive Sim & Bump-Stop/Packer Modelling

**Goal:** Bring the static numbers to life with non-linear bump-stop/packer behaviour, an animated 2-DOF pitch-and-heave car visual over real road profiles, and an OptimumG-style impulse response chart.

### Epic 2.1: Bump-Stop, MCU Stiffness & Packer Modelling

#### US-2.1.1 — Configure Bump-Stop Geometry, MCU Stiffness, and Packers
> **As a** tuner working with lowered cars or limited-travel struts, **I want to** adjust bump-stop length (`mm`), hyperelastic MCU stiffness profile, and packer thickness (`mm`) **so that** I can model how progressive secondary springs engage during compression.

**Acceptance Criteria:**
- Controls are provided for bump-stop free length (`mm`), MCU material stiffness/progressive rate parameter, and packer thickness (`mm`) per axle (or front/rear independently).
- The model calculates free bump travel (`mm`) before bump-stop engagement based on available shock stroke, static sag, bump-stop length, and packer thickness.
- When compression exceeds free travel, the combined vertical rate transitions smoothly from the main spring rate to the progressive hyperelastic MCU curve rather than a hard step wall.

#### US-2.1.2 — Bump-Stop Contact & Damping-Ratio Collapse ("Bump-Stop Kick") Warnings
> **As a** fast-road or tarmac-rally driver, **I want to** be warned when the suspension hits the bump stops and suffers damping-ratio collapse **so that** I can avoid harsh mid-corner kicks and loss of tyre grip over big compressions.

**Acceptance Criteria:**
- During bump-stop compression, the engine calculates the **effective instantaneous damping ratio** ($\zeta_{\text{eff}}$) as total stiffness spikes while damper force stays tuned to the main spring.
- Clear visual indicators flag:
  1. Active bump-stop contact (and remaining free travel in `mm`).
  2. A **"Bump-Stop Kick" / Damping-Ratio Collapse warning** whenever $\zeta_{\text{eff}}$ drops below a safe threshold during compression.
- Adjusting packer thickness, spring rate, or bump-stop length updates free travel and warning thresholds immediately.

---

### Epic 2.2: 2-DOF Road Simulation & Phase-Convergence Visualisation

#### US-2.2.1 — Real-Time Animated 2-DOF Pitch-and-Heave Visual Over Road Profiles
> **As a** driver, **I want to** watch a real-time animated side-profile car pitch and heave over selectable road profiles at a chosen road speed (`km/h`) **so that** I can intuitively feel how spring rates, damping, and bump stops behave on real roads.

**Acceptance Criteria:**
- A 2-DOF time-domain solver simulates coupled front/rear heave and chassis pitch over selectable road profiles stored in `data/road-profiles/` (e.g., Great Ocean Road 80 km/h undulations, smooth circuit kerbs, tarmac rally crest/compression dip).
- Users can play/pause the animation, select the road profile, and adjust road speed (`km/h`).
- The visual reflects real-time front/rear compression, pitch angle, live bump-stop contact highlighting, and effective `zeta` kick warnings when triggered.

#### US-2.2.2 — OptimumG-Style 2.0-Second Impulse Bump Phase-Convergence Chart
> **As a** suspension enthusiast, **I want to** inspect an OptimumG-style 2.0-second time-history chart comparing front and rear vertical displacement after a single impulse bump **so that** I can visually verify flat-ride phase convergence and settling time.

**Acceptance Criteria:**
- A 2.0-second response chart plots front heave and rear heave (`mm`) over time (`s`) following a standardised impulse bump delayed by the wheelbase transit time ($t_{\text{delay}} = \text{wheelbase} / v$).
- The chart updates dynamically as spring rates, `zeta`, speed (`km/h`), or rear layout change.
- Key cues (such as first peak, phase alignment/convergence point, and settling envelope) are clearly legible for comparing two setups.

---

## Phase 3: Aftermarket Kit Scanner & Mode Recommendations

**Goal:** Connect physics outputs to real-world driving goals and real aftermarket hardware so users can compare kits and load them straight into the simulator.

### Epic 3.1: Driving Mode Target Bands & Setup Guidance

#### US-3.1.1 — Evaluate Setup Against Fast Road, Track, and Tarmac Rally Modes
> **As a** car owner tuning for a specific use case, **I want to** select **Fast Road**, **Track**, or **Tarmac Rally** mode **so that** the app shows target ranges for ride frequency, flat-ride balance, damping ratio, and bump-stop travel margin tailored to that driving style.

**Acceptance Criteria:**
- Selecting a driving mode loads its target bands and priorities from decoupled mode configuration data:
  - **Fast Road:** Flat-ride pitch control, compliance, generous bump-stop travel margin.
  - **Track:** Higher ride frequencies, roll/dive support, optional packer engagement.
  - **Tarmac Rally:** Usable stroke, energy absorption, strict protection against bump-stop kick.
- Each key metric shows clear status feedback (e.g., within target, borderline, outside target) with a concise plain-English explanation of why.
- Switching modes never overwrites the user's current slider values unexpectedly; it re-evaluates the setup against the chosen mode's targets (with an optional action to apply a mode's recommended baseline).

---

### Epic 3.2: Platform-Specific Aftermarket Kit Scanner

#### US-3.2.1 — Browse and Filter Aftermarket Suspension Kits per Platform
> **As a** buyer researching coilovers or HAS kits in Australia, **I want to** filter aftermarket kits available for my selected platform by type, EDC retention, reversibility, included bump stops, and AUD price **so that** I can shortlist options that fit my budget and daily-driver requirements.

**Acceptance Criteria:**
- The scanner automatically scopes displayed kits to the currently selected vehicle platform (`ZN6/ZC6` or `G87 M2`).
- Each kit entry displays key metadata: brand/model, kit type (e.g., coilover, HAS, spring/damper), spring rates (`N/mm` and `kgf/mm`), rear spring layout (`divorced` vs. `true coilover`), EDC retention (`yes`/`no`/`n/a`), reversibility, included bump stops, and estimated price in `AUD`.
- Filter controls allow narrowing kits by EDC retention, reversibility, included bump stops, rear layout, and maximum `AUD` budget.

#### US-3.2.2 — One-Click Load Aftermarket Kit Into the Simulator
> **As a** shopper comparing kits, **I want to** click once on any aftermarket kit to load its spring rates, rear layout, and bump-stop specs into the simulator **so that** I can immediately test how it behaves against my chosen driving mode and road profiles.

**Acceptance Criteria:**
- Every kit card/row includes a **"Load into Simulator"** action.
- Clicking it updates the simulator's front/rear spring rates, rear spring layout (if applicable), and known bump-stop/packer parameters in a single step, recalculating all charts and metrics immediately.
- The UI displays which kit is currently loaded and indicates if the user later tweaks sliders away from the kit's out-of-the-box specs (e.g., "Modified from [Kit Name]").
