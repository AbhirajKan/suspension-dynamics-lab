# Physics Engine Validation & Reconciliation Audit

**Branch:** `feat/physics-validation` (branched off `feat/suspension-dynamics-lab` @ `ed0ef71`)  
**Scope:** Reconciles the current `src/physics/` engine and `data/` catalogues against:
1. Published OEM and aftermarket coilover specifications (`ZN6/ZC6` and `G87 M2`)
2. Published shock-dyno force–velocity characteristics (asymmetric rebound/compression and digressive knee valving)
3. 4-post and 7-post shaker rig vertical dynamics (unsprung wheel-hop mode, Contact Patch Load Variation, and unilateral tyre contact)

---

## 1. Executive Verdict

The current **static & modal calculations** (`staticModal.ts`) and **progressive MCU bump-stop math** (`bumpStop.ts`) are mathematically sound and match published Milliken & Milliken, Gillespie, OptimumG, and Maurice Olley formulas for low-frequency sprung body motion (`0.5–5 Hz`).

However, quantitative reconciliation against real hardware, shock dynos, and 4-/7-post shaker rig physics exposed **five concrete gaps** where simulated answers diverge materially from real-world coilover and shaker-rig behaviour:

| # | Finding | Impact on Simulated Results | Severity |
| :-: | :--- | :--- | :---: |
| **1** | **Perch-adjusted coilovers inherit OEM strut bump stroke** (`bumpStop.ts` + `data/kits/`) | `ZN6` KW V3 & Clubsport calculate **negative free travel** (`-7.1` to `-11.8 mm`), spending **70–89%** of Great Ocean Road / Circuit Kerbs buried on the bump stops and failing to settle in 2 s — contradicting real-world KW shortened-housing hardware. | **Critical** |
| **2** | **Linear, symmetric damper model vs. asymmetric digressive shock dynos** (`solver2dof.ts`) | Over-predicts high-speed compression force by **2×–3×** on kerbs/bumps (`2,800–4,500 N` at `500 mm/s`, and `>8 kN` on kerb hits) while under-predicting low-speed rebound body control (`0–50 mm/s`). | **High** |
| **3** | **2-DOF massless-wheel model omits 12.8–14.7 Hz wheel-hop mode** (`solver2dof.ts`, `frequency.ts`) | Under-predicts **Contact Patch Load Variation (CPLV % RMS)** by **25–35%** on bumpy roads (`17–19%` vs. `22–25%` in 4-DOF) while over-predicting sharp kerb body acceleration (`0.241 g` vs. `0.110–0.144 g`). Cannot capture the primary 4-/7-post rig damper tuning trade-off (body mode vs. wheel-hop mode). | **High** |
| **4** | **Bilateral linear tyre permits negative contact-patch loads (`-19%` to `-158%`)** (`solver2dof.ts`) | On Tarmac Rally crests and Circuit Kerbs, the road pulls the tyre downward like glue instead of releasing at `0 N`, distorting droop travel and landing impacts. | **Medium–High** |
| **5** | **G87 M2 rear divorced MR uncertainty (`0.64` vs. `0.57`) & minor kit metadata drift** (`data/`) | Changing G87 rear divorced spring MR from `0.64` to `0.57` (implied by Nitron's published divorced vs. true-coilover rates) shifts OEM rear wheel rate by **-21%** and Olley pitch-sync speed from **`68.6` → `127.7 km/h`**. | **Medium** |

---

## 2. Reconciliation Against Published OEM & Aftermarket Coilover Specs

### 2.1 Vehicle Platform Baselines

| Platform & Parameter | Current Data (`data/platforms/`) | Published / Measured Figures | Reconciliation Status |
| :--- | :---: | :---: | :--- |
| **ZN6/ZC6** OEM Springs (F / R) | `23.0 / 35.0 N/mm` | `23 / 35 N/mm` (pre-facelift OEM) | **Matches** |
| **ZN6/ZC6** Motion Ratios (F / R) | `0.95 / 0.76` | Front `~0.95–0.96` (`~15.5°` strut inclination, `MR² ≈ 0.90–0.93`); Rear `0.76–0.78` | **Matches** |
| **G87 M2** OEM Springs (F / R) | `33.0 / 105.0 N/mm` | EMD Auto measured stock G87: **`186 lb/in` (`32.6 N/mm`) F / `608 lb/in` (`106.5 N/mm`) R** | **Matches (<1.5%)** |
| **G87 M2** Front / Rear Coilover MR | `0.96 / 0.76` | Front `0.96`; Rear damper / true coilover `0.76` (community & Bimmerpost verified) | **Matches** |
| **G87 M2** Rear Divorced Spring MR | `0.64` | Community estimates span **`0.57–0.64`**. Nitron G87 published rates (`160 N/mm` divorced vs. `90 N/mm` true rear; `130` vs. `70` Fast Road) imply $\text{MR}_{\text{div}}/\text{MR}_{\text{coil}} = \sqrt{90/160} = 0.750 \Rightarrow \text{MR}_{\text{div}} \approx \mathbf{0.57}$ (matching F/G-chassis `0.563` LCA measurements). | **Needs physical measurement / sensitivity band** |

#### G87 Rear Divorced MR Sensitivity (`0.64` vs. `0.57`)
| Setup (Rear Spring) | At `MR = 0.64` (Current) | At `MR = 0.57` (Nitron-Implied) | Delta |
| :--- | :--- | :--- | :--- |
| **G87 OEM** (`105 N/mm`) | $K_{w,r} = 43.0\text{ N/mm}$, $f_r = 1.62\text{ Hz}$, $f_r/f_f = 1.23$, sync `68.6 km/h` | $K_{w,r} = 34.1\text{ N/mm}$, $f_r = 1.46\text{ Hz}$, $f_r/f_f = 1.11$, sync `127.7 km/h` | **-21% wheel rate, +86% sync speed** |
| **G87 KW V3** (`140 N/mm`) | $K_{w,r} = 57.3\text{ N/mm}$, $f_r = 1.83\text{ Hz}$, $f_r/f_f = 1.13$, sync `136.8 km/h` | $K_{w,r} = 45.5\text{ N/mm}$, $f_r = 1.65\text{ Hz}$, $f_r/f_f = 1.03$, sync `633.8 km/h` | **-21% wheel rate, shifts near neutral** |
| **G87 Öhlins R&T** (`190 N/mm`) | $K_{w,r} = 77.8\text{ N/mm}$, $f_r = 2.07\text{ Hz}$, $f_r/f_f = 0.99$ | $K_{w,r} = 61.7\text{ N/mm}$, $f_r = 1.88\text{ Hz}$, $f_r/f_f = 0.90$ | **-21% wheel rate, pitch-prone** |

### 2.2 Aftermarket Kit Spring Rates & Stroke Bugs

| Platform & Kit | Current Catalogue (`data/kits/`) | Published Manufacturer Spec | Simulator Issue Found |
| :--- | :--- | :--- | :--- |
| **ZN6 Öhlins R&T DFV** (`SUS MP21S2`) | `60 / 60 N/mm` | `60 / 60 N/mm` (Öhlins official) | **Spec matches.** Simulated `1.95 / 1.72 Hz`, `24.2 / 21.1 mm` free travel. |
| **ZN6 MCA Pro Comfort / Pro Street** | `49.0 / 39.2` & `58.8 / 44.1 N/mm` | `5 / 4 kgf/mm` & `6 / 4.5 kgf/mm` (MCA official) | **Spec matches.** Simulated `1.93 / 1.50 Hz` (Pro Street). |
| **ZN6 KW V3** (`35258004`) | `40 / 50 N/mm`, `isFullBodyCoilover: false` | `40 / 50 N/mm` linear, shortened INOX-Line housing | **Stroke bug:** Inherits OEM `65/58 mm` stroke minus `25 mm` drop → **`-7.1 / -11.8 mm` static free travel** (`70–82%` run spent on stops!). |
| **ZN6 KW V3 Clubsport** (`35258804`) | `59.5 / 70 N/mm`, `isFullBodyCoilover: false` | `~60 / 70 N/mm` linear, shortened Clubsport housing | **Stroke bug:** Inherits OEM stroke → **`-3.9 / -1.3 mm` static free travel** (`78–89%` on stops!). |
| **G87 Öhlins R&T DFV** (`BMS MW00S1`) | `100 / 190 N/mm` | `100 / 190 N/mm` (Öhlins official) | **Spec matches.** Simulated `2.08 / 2.07 Hz`. |
| **G87 Bilstein EVO SE** (`49-309119`) | `85.5 / 160 N/mm` progressive | `488.2 / 912.67 lb/in` (`85.5 / 159.8 N/mm`) progressive | **Spec matches.** Check `isFullBodyCoilover: false` stroke assumption (Bilstein EVO SE also uses shortened damper bodies). |
| **G87 KW V3** (`352200EB`) | `53 / 140 N/mm`, `linear` | Front **progressive** / Rear `800 lb/in` (`140.1 N/mm`) | **Minor metadata:** Front spring is progressive, not linear; shortened housing stroke should be modelled explicitly. |
| **G87 Nitron NTR R1** | `80 / 160 N/mm` | Published G87 Fast Road: `120 / 130 N/mm` divorced (`120 / 70` true rear) or `120 / 120` (`NTCBM029R1_DFRS`); note community feedback that `140/130` divorced feels under-sprung in back vs. `120/160` (Inertia Lab / MCS). | **Update recommended:** Clearly distinguish factory Nitron default vs. custom/Inertia Lab Fast Road spec. |

> **Root cause of the KW stroke bug:** `freeShock()` (`src/physics/bumpStop.ts#L38-L41`) assumes every non-full-body coilover (`isFullBodyCoilover: false`) has the same `stockShockBumpTravelMm` as the factory OEM damper. In reality, **HAS kits** reuse the factory damper body (losing `dropMm × damperMR` of bump stroke), whereas **perch-adjusted coilovers** (KW V1/V3/Clubsport, Bilstein EVO SE) use **purpose-built shorter damper housings** designed around their recommended lowering range. Kits need optional `shockBumpTravelFrontMm` / `shockBumpTravelRearMm` overrides!

---

## 3. Shock Dyno Reconciliation (Linear Symmetric vs. Real Valving)

### 3.1 Published Shock Dyno Engineering Conventions
Across motorsport and OEM damper literature, real hydraulic dampers share two fundamental properties that differ from a single linear symmetric rate:

1. **Rebound-to-Compression Asymmetry (typically `2:1` to `3:1`):**
   - **Milliken & Milliken** (*RCVD*, p. 800): rebound damping coefficient roughly **2×** bump; optimum average $\zeta \approx 0.45$ for road holding.
   - **Gillespie** (*Fundamentals of Vehicle Dynamics*, p. 157): typical automotive shocks run roughly **3:1** rebound-to-jounce.
   - **Dixon** (*The Shock Absorber Handbook*, p. 126): ride optimum ~**20/80** (4:1) bump/rebound; handling optimum ~**40/60** (1.5:1) bump/rebound.
   - **OptimumG** (Giaraffa & Brisson): low-speed compression **`2/3 × c`**, high-speed compression **`1/3 × c`**, low-speed rebound **`3/2 × c`**, high-speed rebound **`3/4 × c`** (**2.25:1** rebound:compression).
   - **Sugasawa et al. (cited by Dixon):** optimal body roll/pitch control at low speed wants $\zeta \approx 0.71$, while rough-road tyre grip wants $\zeta \approx 0.44$ (and ride comfort $\approx 0.17$).
2. **Digressive Blow-Off Knee (`50–75 mm/s` / `2–3 in/s`):**
   - **Kaz Technologies (Jim Kasprzak)** places the digressive knee around **`50 mm/s` (`2 in/s`)**; **Dennis Grant** uses **`75 mm/s` (`3 in/s`)**, dropping from ~`65%` critical at low speed to ~`30%` critical at high speed.
   - Every performance damper in our catalogue (**Öhlins DFV**, **KW TVC-A / TVR-A**, **MCS blow-off pistons**, **Bilstein**, **MCA**, **Shockworks**) uses digressive high-speed blow-off specifically so kerb and sharp-bump impacts (`250–1,000+ mm/s`) do not spike vertical force and launch the tyre off the road.

### 3.2 Quantitative Comparison: Simulator Shaft Forces vs. Digressive Dyno Targets

Using our actual simulator outputs (`c_shaft = c_wheel / damperMR²`):

| Setup (Current Linear Model) | `c_shaft` F / R (`N·s/m`) | Sim Linear Force @ `50 mm/s` (F / R) | Sim Linear Force @ `500 mm/s` (F / R) | OptimumG Digressive Target @ `50 mm/s` (Bump / Reb, F) | OptimumG Digressive Target @ `500 mm/s` (Bump / Reb, F) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **ZN6 OEM** (`ζ=0.30/0.30`) | `1,568 / 2,269` | `78 / 113 N` | `784 / 1,134 N` | `52 / 118 N` | `286 / 647 N` |
| **ZN6 Öhlins R&T** (`ζ=0.46/0.46`) | `3,648 / 4,429` | `182 / 221 N` | **`1,824 / 2,215 N`** | `122 / 274 N` | **`664 / 1,505 N`** |
| **G87 OEM** (`ζ=0.32/0.34`) | `2,314 / 4,345` | `116 / 217 N` | `1,157 / 2,173 N` | `77 / 174 N` | `421 / 955 N` |
| **G87 KW V3** (`ζ=0.38/0.40`) | `3,384 / 5,779` | `169 / 289 N` | **`1,692 / 2,890 N`** | `113 / 254 N` | **`616 / 1,396 N`** |
| **G87 Öhlins R&T** (`ζ=0.50/0.48`) | `5,749 / 7,851` | `287 / 393 N` | **`2,874 / 3,926 N`** | `192 / 431 N` | **`1,046 / 2,371 N`** |
| **G87 MCS True** (`ζ=0.62/0.58`) | `8,045 / 9,149` | `402 / 457 N` | **`4,023 / 4,575 N`** | `268 / 603 N` | **`1,464 / 3,319 N`** |

**Key Takeaways:**
- At **`500 mm/s` compression**, our linear symmetric model generates **`2.75×` more bump force** than a digressive OptimumG/DFV-style valve of the same average low-speed $\zeta$ — and during `1,200–1,500 mm/s` kerb hits (`Circuit Kerbs`), linear damping force exceeds **`8,000–11,000 N`**, driving artificial `>100%` tyre load swings (`-131%` to `-158%`)!
- Conversely, at **`0–50 mm/s` rebound** (body heave/pitch settling), our symmetric model produces **33% less rebound control** than an asymmetric damper, which is why our model also cannot simulate **damper jacking / packing down** when a user turns rebound too high over repeated bumps.
- **Secondary equation note ($K_r$ vs. $K_w$ in `staticModal.ts#L37`):** Our engine computes critical damping using series ride rate $c_w = 2\zeta\sqrt{K_r m_s}$, whereas shock-dyno calculators (Milliken, Kasprzak, Racecomp Engineering) generally reference wheel rate $2\zeta\sqrt{K_w m_s}$ since the damper acts in parallel with the spring, not across the tyre. The difference is small on OEM springs (`4–7%`) but reaches **`15–21%`** on stiff track kits (`G87 Öhlins` `15.3%`, `G87 MCS True` `20.9%`).

---

## 4. 4-Post & 7-Post Shaker Rig Reconciliation

### 4.1 What Real 4-Post / 7-Post Rigs Measure vs. Our Current 2-DOF Model

On real **4-post** (four wheel pans) and **7-post** (four wheel pans + three chassis aero/inertia actuators) shaker rigs (OptimumG, KW 7-Post Rig, Morse Measurements, Zeta PVT), vertical suspension tuning revolves around two coupled resonant modes across **`0.5–25 Hz`**:
1. **Sprung Body Heave & Pitch Modes (`1.2–2.5 Hz`)** — controlled by spring wheel rate, CG inertia, and low-speed damping. *(Captured well by our current 2-DOF model.)*
2. **Unsprung Wheel-Hop Modes (`10–15 Hz`)** — controlled by unsprung mass ($m_u$), tyre vertical rate ($K_t$), wheel rate ($K_w$), and high-speed damping ($c_w$). *(Currently **absent** in our 2-DOF massless-wheel model.)*
3. **Contact Patch Load Variation (CPLV):** Defined by OptimumG as $\text{CPLV} = \text{RMS}(\Delta F_z) / F_{z,\text{static}}$ (`%`). Lower CPLV improves mechanical grip (especially above `20–30%` where lateral friction drops non-linearly with vertical load swings).
4. **Aero Downforce Actuators (Posts 5–7):** Apply static and speed-varying vertical downforce and pitch moments to measure ride-height stability under aero load. *(Minor on stock-aero `ZN6`/`G87` street cars, relevant for track wings/splitters.)*

### 4.2 Analytical Wheel-Hop Frequencies Missing Today

Using the unsprung masses already defined in `data/platforms/` (`39 / 37 kg` for `ZN6`; `48 / 46 kg` for `G87`):
$$f_{\text{hop},i} = \frac{1}{2\pi}\sqrt{\frac{K_{w,i} + K_{t,i}}{m_{u,i}}}, \qquad \zeta_{\text{hop},i} = \frac{c_{w,i}}{2\sqrt{(K_{w,i} + K_{t,i}) m_{u,i}}}$$

- **ZN6/ZC6:** $f_{\text{hop}} = \mathbf{12.8\text{–}13.6\text{ Hz}}$, $\zeta_{\text{hop}} = \mathbf{0.22\text{–}0.60}$
- **G87 M2:** $f_{\text{hop}} = \mathbf{12.8\text{–}14.7\text{ Hz}}$, $\zeta_{\text{hop}} = \mathbf{0.28\text{–}0.84}$

### 4.3 Side-by-Side Numerical Benchmark: Current 2-DOF vs. 4-DOF (+ Real Damper & Unilateral Tyre)

Running the exact same road profiles and platform parameters through our current 2-DOF solver vs. a 4-DOF half-car solver (adding front/rear unsprung mass DOFs + `150 N·s/m` tyre damping) vs. 4-DOF with OptimumG asymmetric digressive damping (`50 mm/s` knee) and unilateral tyre contact ($F_z \ge 0$):

| Test Case | Metric | Current 2-DOF (Linear Sym) | 4-DOF (Unsprung, Linear Sym) | 4-DOF + Digressive Asym + Unilateral Tyre | Engineering Takeaway |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **ZN6 Öhlins R&T** @ GOR `80 km/h` | CPLV RMS (F/R) | `17.1% / 16.1%` | `22.4% / 21.6%` | `24.2% / 22.8%` | 2-DOF under-predicts bumpy-road CPLV by **~30%** |
| | Min Tyre Load | `9% / 17%` | `-23% / -35%` | `1% / 0%` | Real wheel-hop briefly unloads rear tyre |
| | Heave RMS | `0.135 g` | `0.160 g` | `0.166 g` | Unsprung excitation adds ~19% body RMS |
| **ZN6 KW Clubsport** @ Kerbs `140 km/h` | CPLV RMS (F/R) | `33.8% / 34.6%` | `27.4% / 31.8%` | `26.8% / 29.4%` | Linear 2-DOF **over-spikes** sharp kerbs |
| | Min Tyre Load | **`-131% / -129%`** | `-63% / -90%` | **`0% / 0%`** | Unilateral tyre stops artificial pull-down |
| | Heave RMS | **`0.241 g`** | `0.144 g` | **`0.110 g`** | Digressive blow-off + wheel inertia cuts body shock **>50%** |
| | Peak Shaft Speed | `1,688 / 1,492 mm/s` | `860 / 790 mm/s` | `886 / 705 mm/s` | Massless wheel exaggerates kerb shaft velocity **~2×** |
| **G87 Öhlins R&T** @ GOR `80 km/h` | CPLV RMS (F/R) | `18.6% / 19.0%` | `24.4% / 25.1%` | `27.1% / 28.2%` | 2-DOF misses ~30% of real tyre load variation |
| | Min Tyre Load | `-2% / -2%` | `-16% / -27%` | `10% / 2%` | Digressive bump keeps tyres planted on undulations |
| **G87 Bilstein EVO SE** @ Rally `110 km/h` | CPLV RMS (F/R) | `30.0% / 30.2%` | `37.3% / 38.6%` | `34.3% / 34.8%` | 4-DOF + digressive valve trims peak CPLV vs. linear 4-DOF |
| | Min Tyre Load | **`-72% / -75%`** | `-91% / -128%` | **`0% / 0%`** | Realistic airborne crest unloading (`0%` floor) |

### 4.4 Additional Real-World Nuances Noted by OptimumG / Literature
- **Frequency-dependent tyre stiffness & damping:** OptimumG's SovaMotion tyre tests showed vertical tyre stiffness can shift substantially with excitation frequency (up to ~50% drop at 20 Hz on some compounds) and tyre hysteresis rises between 2 Hz and 6 Hz. Keeping constant `Kt` + small `ct ≈ 150 N·s/m` is standard for 4-DOF engineering sims, with a clear UI disclaimer.
- **No lateral/kinematic coupling:** Just like a physical 7-post shaker rig (per Morse Measurements), a vertical rig model cannot measure anti-dive/anti-squat jacking, roll-centre migration, or camber curves (those require a K&C rig + roll model).

---

## 5. Prioritized Physics Engine Upgrade Plan (`feat/physics-validation`)

Recommended execution order so each upgrade is cleanly testable and keeps the existing `staticModal.ts` Phase 1 golden tests intact:

### Priority 1 — Fix Immediate Data & Geometry Bugs (Quick Wins, Huge Accuracy Gain)
1. **Per-kit damper bump travel (`shockBumpTravelFrontMm` / `shockBumpTravelRearMm`):**
   - Extend `kit-catalogue.schema.json`, `setup.ts`, and `bumpStop.ts` so shortened-housing perch-adjusted coilovers (KW V1/V3/Clubsport, Bilstein EVO SE) use their real damper bump travel instead of OEM strut length minus drop.
   - Eliminates the false `-7` to `-12 mm` static bump-stop burial on `ZN6` KW V3 / Clubsport.
2. **Audit & document G87 kit / MR figures:**
   - Update `g87-m2.json` KW V3 `springRateType` (`progressive-estimated` for front) and clarify Nitron NTR R1 default vs. Inertia Lab rates (`120/130` vs. `120/160`).
   - Expose `rearSpringMR` as an advanced/adjustable verification note (or document the `0.57–0.64` measurement band clearly in `g87-m2.json`).

### Priority 2 — Upgrade Damper Model to Piecewise Digressive Asymmetric (Shock-Dyno Fidelity)
3. **Bi-linear digressive asymmetric damper model (`src/physics/damper.ts`):**
   - Replace single symmetric `c` in `solver2dof.ts` with 4 intuitive, shock-dyno-grounded parameters (with sensible defaults derived automatically from the user's `zeta` slider so casual UX stays simple!):
     - Rebound/compression ratio (default ~`2.0:1`–`2.3:1`, adjustable in advanced/damper settings or preset by kit type: `OEM twin-tube`, `DFV / Digressive monotube`, `Linear motorsport`).
     - Digressive knee velocity (default `50–65 mm/s` at the shaft) and high-speed slope multiplier (`~0.35–0.50` of low-speed slope).
   - Add a **Shock Dyno Force–Velocity curve** (`N` vs. `mm/s`, Bump + Rebound) directly to the `Dampers` instrument panel so users can literally compare simulated damper curves against published Öhlins / KW / MCS dyno sheets!

### Priority 3 — Upgrade Time-Domain & Frequency-Response Solver from 2-DOF to 4-DOF + Unilateral Tyre (4-/7-Post Rig Fidelity)
4. **4-DOF Half-Car Solver (`[z, w, θ, ω, z_uf, v_uf, z_ur, v_ur]`):**
   - Activate the unsprung corner masses (`unsprungMassFrontKg`, `unsprungMassRearKg`) already stored in `data/platforms/*.json` plus realistic tyre vertical damping (`c_t ≈ 150 N·s/m`), using RK4 at `Δt = 0.0005–0.001 s`.
   - Clamp tyre vertical contact force unilaterally ($F_{\text{tyre}} \ge 0$, zero tension when airborne) so crests and kerbs produce realistic wheel lift and landing impacts instead of `-130%` negative loads.
   - Extend the two-post rig sweep & `Frequency` transmissibility plot up to **`20 Hz`** (showing both the `1.2–2.5 Hz` sprung body resonance AND the `12–15 Hz` wheel-hop resonance!) and surface **CPLV (% RMS)** as a primary grip metric alongside body RMS acceleration.
5. **Optional 7-Post Aero Load Extension (Phase 4+):**
   - Add an optional speed-dependent downforce load (`frontDownforceN`, `rearDownforceN` at reference speed `200 km/h`) on the rig/road solver to simulate track wings/splitters compressing ride height and bump-stop margin at circuit speeds.

---

## 6. Reference Sources Used
- **EMD Auto:** Measured BMW G87 M2 OEM spring rates (`186 lb/in` F / `608 lb/in` R) — `emdauto.com`
- **Öhlins Official:** `SUS MP21S2` (`ZN6/ZC6`, `60/60 N/mm`) & `BMS MW00S1` (`G87`, `100/190 N/mm`) — `ohlins.com`, `3dmmotorsport.com`, `coore.com.au`
- **Bilstein EVO SE (`49-309119`):** `488.2 / 912.67 lb/in` progressive — `millaracing.com`
- **Nitron G87 NTR R1/R3:** `120/130 N/mm` divorced vs. `120/70` true rear Fast Road; `140/160` vs. `140/90` Track — `clubsportgarage.co.uk`, `g87.bimmerpost.com`
- **MCA Suspension Official:** `ZN6/ZC6` Pro Comfort (`5/4 kgf/mm`), Pro Street (`6/4.5 kgf/mm`) — `mcasuspension.com`
- **KW Suspensions:** `ZN6` V3 (`40/50 N/mm`), `G87` V3 (progressive F / `800 lb/in` R), TVR-A / TVC-A blow-off valving — `kwsuspensions.com`, `lgcracing.com`
- **OptimumG:** *Of Springs and Dampers*, *Lateral Thinking on Tire Load Variations* (7-post CPLV & SovaMotion tyre testing), Giaraffa & Brisson damper guidelines — `optimumg.com`
- **Damper Literature Survey:** Milliken & Milliken (*RCVD*), Gillespie (*Fundamentals of Vehicle Dynamics*), Dixon (*The Shock Absorber Handbook*), Kaz Technologies (Jim Kasprzak), Racecomp Engineering (*Dampers Part 5: Critical Damping*), Dennis Grant (*Autocross to Win*), Muluka (1998) — `eng-tips.com`, `racecompengineering.com`, `edfishjr.com`
- **Shaker Rig Methodology:** Morse Measurements (*7 Post Shaker Rig vs. K&C Rig*), Zeta PVT (*What is 4-post and 7-post Testing?*), KW 7-Post Rig — `morsemeasurements.com`, `zetapvt.com`
