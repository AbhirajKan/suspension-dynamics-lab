# Vehicle Dynamics & Physics Specification

This document defines the exact mathematical models, unit conventions, numerical integration rules, and golden reference test cases for the pure TypeScript physics core (`src/physics/`).

All equations are grounded in published vehicle dynamics references (**Milliken & Milliken**, *Race Car Vehicle Dynamics*; **Gillespie**, *Fundamentals of Vehicle Dynamics*; **OptimumG**, *Springs & Dampers Tech Tips*; **Maurice Olley** flat-ride theory; and **SAE 1999-01-0035** MCU jounce bumper studies).

---

## 1. Unit Conventions & Constants

The physics engine operates **strictly in SI units internally** (`kg`, `m`, `N`, `N/m`, `N·s/m`, `s`, `rad/s`) and converts cleanly at the UI/data boundary to user-facing metric units (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`).

| Constant / Conversion | Exact Value |
| :--- | :--- |
| Standard gravity ($g$) | `9.80665 m/s²` |
| `kgf/mm` to `N/mm` | `1 kgf/mm = 9.80665 N/mm` |
| `N/mm` to `N/m` | `1 N/mm = 1,000 N/m` |
| `km/h` to `m/s` | `v_ms = v_kmh / 3.6` |
| `mm` to `m` | `x_m = x_mm / 1,000` |

---

## 2. Motion Ratio Convention (Spring vs. Damper)

Motion ratio ($\text{MR}$) is defined consistently as **component travel divided by wheel travel**:

$$\text{MR} = \frac{\Delta x_{\text{component}}}{\Delta x_{\text{wheel}}}$$

The engine separates **`springMotionRatio`** and **`damperMotionRatio`** per axle:
- On concentric MacPherson struts or true coilovers, $\text{MR}_{\text{spring}} = \text{MR}_{\text{damper}}$.
- On divorced rear architectures (such as the BMW `G87 M2` 5-link rear), the spring sits inboard on the lower control arm ($\text{MR}_{\text{spring}} \approx 0.64$) while the damper — along with the **bump stop and packers** — sits further outboard ($\text{MR}_{\text{damper}} \approx 0.76$).

Separating the two ratios guarantees accurate wheel rates, bump-stop free travel, MCU forces at the wheel, and effective damping ratio ($\zeta_{\text{eff}}$) when toggling rear layouts.

---

## 3. Phase 1: Static & Modal Calculations (`src/physics/staticModal.ts`)

For each axle $i \in \{f, r\}$:

### 3.1 Corner Sprung Mass
$$w_f = \frac{\text{frontWeightPercent}}{100}, \qquad w_r = 1 - w_f$$
$$m_{\text{corner},i} = \frac{M_{\text{total}} \cdot w_i}{2}, \qquad m_{s,i} = m_{\text{corner},i} - m_{u,i}$$

*(Guard: reject or clamp inputs if $m_{s,i} \le 0$.)*

### 3.2 Wheel Rate & Tyre-Compensated Ride Rate
$$K_{w,i} = K_{s,i} \cdot \text{MR}_{\text{spring},i}^2$$
$$K_{r,i} = \frac{K_{w,i} \cdot K_{t,i}}{K_{w,i} + K_{t,i}}$$

### 3.3 Undamped & Damped Ride Frequency
With $K_{r,i}$ in `N/m` and $m_{s,i}$ in `kg`:

$$f_i = \frac{1}{2\pi} \sqrt{\frac{K_{r,i}}{m_{s,i}}} \quad [\text{Hz}]$$
$$f_{d,i} = f_i \sqrt{\max(0,\; 1 - \zeta_i^2)} \quad [\text{Hz}]$$

### 3.4 Static Spring Sag (Wheel Deflection)
With $K_{w,i}$ in `N/mm`:

$$\delta_{\text{st},i} = \frac{m_{s,i} \cdot g}{K_{w,i}} \quad [\text{mm}]$$

### 3.5 Baseline Wheel-Referred Linear Damping Coefficient
With $K_{r,i}$ in `N/m`:

$$c_{w,i} = 2 \cdot \zeta_i \cdot \sqrt{K_{r,i} \cdot m_{s,i}} \quad [\text{N}\cdot\text{s/m}]$$

### 3.6 Frequency Ratio & Maurice Olley Flat-Ride Pitch-Sync Speed
$$R_f = \frac{f_r}{f_f}$$

When $f_r > f_f$ (flat-ride regime), the wheelbase transit time $t_d = L / v$ equals the period difference $T_f - T_r = 1/f_f - 1/f_r$:

$$v_{\text{sync}} = 3.6 \cdot \frac{L_{\text{m}}}{\frac{1}{f_f} - \frac{1}{f_r}} = 3.6 \cdot \frac{L_{\text{m}} \cdot f_f \cdot f_r}{f_r - f_f} \quad [\text{km/h}]$$

Regime classification:
- `flat-ride`: $R_f > 1.02$ (`pitchSyncSpeedKmh` reported in `km/h`)
- `neutral`: $0.98 \le R_f \le 1.02$ (`pitchSyncSpeedKmh` reported only if $f_r > f_f$, flagged as near-equal frequencies / very high sync speed)
- `pitch-prone`: $R_f < 0.98$ (`pitchSyncSpeedKmh = null`, UI explicitly explains flat-ride sync does not occur because $f_r \le f_f$)

---

## 4. Phase 2: Hyperelastic MCU Bump-Stop & Packer Model (`src/physics/bumpStop.ts`)

### 4.1 Free Bump Travel Geometry
Bump stops and packers act on the damper shaft ($\text{MR}_{\text{damper},i}$).

- **Available damper compression stroke from static ride height:**
  - Kits with shortened perch-adjusted damper housings (e.g., KW V1/V3/Clubsport, Bilstein EVO SE) may specify `shockBumpTravelFrontMm` / `shockBumpTravelRearMm` to override the OEM `stockShockBumpTravelMm` ($S_{\text{base},i}$), whereas HAS kits reusing OEM dampers inherit the OEM strut travel.
  - If `isFullBodyCoilover === true` (ride height adjusted via separate lower body mount):
    $$S_{\text{avail},i} = S_{\text{base},i}$$
  - If `isFullBodyCoilover === false` (OEM damper / HAS kit / spring-perch drop):
    $$S_{\text{avail},i} = \max\left(0,\; S_{\text{base},i} - \Delta h_{\text{drop},i} \cdot \text{MR}_{\text{damper},i}\right)$$
- **Free shaft travel before bump-stop engagement:**
  $$x_{\text{free,shock},i} = S_{\text{avail},i} - L_{\text{bs},i} - t_{\text{packer},i}$$
  *(Negative $x_{\text{free,shock},i}$ indicates static bump-stop engagement at static ride height by $|x_{\text{free,shock},i}|$ mm.)*
- **Free wheel bump travel before contact:**
  $$x_{\text{free,wheel},i} = \frac{x_{\text{free,shock},i}}{\text{MR}_{\text{damper},i}}$$

### 4.2 $C^2$-Smooth Compressible MCU Hyperfoam Curve
Let shock bump-stop compression be:

$$x_{\text{bs}} = \max(0,\; x_{\text{shock}} - x_{\text{free,shock}})$$

Microcellular polyurethane (MCU) compresses volumetrically to ~70–80% nominal strain before solid densification. Define maximum compressible MCU stroke $x_{\max} = \alpha_{\text{comp}} \cdot L_{\text{bs}}$ with $\alpha_{\text{comp}} = 0.75$ (clamped to $\ge 5\text{ mm}$ if $L_{\text{bs}} > 0$), and normalised strain $u = x_{\text{bs}} / x_{\max}$.

For $u \le u_{\text{cap}}$ ($u_{\text{cap}} = 0.85$):

$$F_{\text{bs}}(x_{\text{bs}}) = k_{\text{tip}} \cdot x_{\text{bs}} + \frac{k_{\text{prog}} \cdot x_{\max}}{n} \left(\frac{1}{(1 - u)^n} - 1 - n u\right)$$

$$K_{\text{bs}}(x_{\text{bs}}) = \frac{dF_{\text{bs}}}{dx_{\text{bs}}} = k_{\text{tip}} + k_{\text{prog}} \left(\frac{1}{(1 - u)^{n+1}} - 1\right)$$

For $u > u_{\text{cap}}$ (hard-stop linear tangent continuation for numerical stability):

$$F_{\text{bs}}(x_{\text{bs}}) = F_{\text{bs}}(u_{\text{cap}} x_{\max}) + K_{\text{bs}}(u_{\text{cap}} x_{\max}) \cdot (x_{\text{bs}} - u_{\text{cap}} x_{\max})$$

#### MCU Material Presets

| Preset ID | Typical Material / Density | $k_{\text{tip}}$ (`N/mm`) | $k_{\text{prog}}$ (`N/mm`) | Exponent $n$ |
| :--- | :--- | :---: | :---: | :---: |
| `soft-street` | Soft Cellasto (~0.35 g/cm³) | `10` | `25` | `2.0` |
| `oem-medium` | OEM Sport MCU (~0.50 g/cm³) | `15` | `45` | `2.0` |
| `firm-track` | Firm Track MCU (~0.65 g/cm³) | `25` | `85` | `2.2` |

*(Users can pick a preset or adjust $k_{\text{prog}}$ continuously via the MCU stiffness slider; $k_{\text{tip}}$ scales proportionally as $\max(8,\; 0.33 \cdot k_{\text{prog}})$.)*

### 4.3 Effective Instantaneous Stiffness & Damping-Ratio Collapse ($\zeta_{\text{eff}}$)
Refer bump-stop tangent rate to the wheel:

$$K_{\text{bs,wheel}}(x) = K_{\text{bs}}(x_{\text{bs}}) \cdot \text{MR}_{\text{damper}}^2$$

In series with the tyre vertical spring rate $K_t$:

$$K_{\text{eff}}(x) = \frac{\left(K_w + K_{\text{bs,wheel}}(x)\right) \cdot K_t}{K_w + K_{\text{bs,wheel}}(x) + K_t}$$

Instantaneous effective damping ratio:

$$\zeta_{\text{eff}}(x) = \frac{c_w}{2\sqrt{K_{\text{eff}}(x) \cdot m_s}} = \zeta_0 \sqrt{\frac{K_{r,0}}{K_{\text{eff}}(x)}}$$

Warning classification:
- **Bump-Stop Contact:** $x_{\text{bs}} > 0$
- **Damping Caution:** $\zeta_{\text{eff}} < 0.22$ (or $> 35\%$ drop relative to $\zeta_0$)
- **Bump-Stop Kick / Collapse Warning:** $\zeta_{\text{eff}} < 0.16$ (or below active driving mode's `minSafeEffectiveZeta`)

### 4.4 Piecewise Digressive Asymmetric Damper Valving (`src/physics/damper.ts`)
From the nominal wheel-referred damping coefficient $c_{w,i}$, the symmetric shaft rate is $c_{\text{shaft},i} = c_{w,i} / \text{MR}_{\text{damper},i}^2$. For shaft velocity $v_s = \dot{\Delta}_{w,i} \cdot \text{MR}_{\text{damper},i}$ (positive = bump compression, negative = rebound extension) and blow-off knee $v_k$:

$$F_{\text{shaft}}(v_s) = \begin{cases} c_{\text{shaft}} \cdot \alpha_{b,\text{lo}} v_s & 0 \le v_s \le v_k \\ c_{\text{shaft}} \cdot \left(\alpha_{b,\text{lo}} v_k + \alpha_{b,\text{hi}}(v_s - v_k)\right) & v_s > v_k \\ -c_{\text{shaft}} \cdot \alpha_{r,\text{lo}} |v_s| & -v_k \le v_s < 0 \\ -c_{\text{shaft}} \cdot \left(\alpha_{r,\text{lo}} v_k + \alpha_{r,\text{hi}}(|v_s| - v_k)\right) & v_s < -v_k \end{cases}$$

| Profile ID | Label | $\alpha_{b,\text{lo}}$ / $\alpha_{b,\text{hi}}$ | $\alpha_{r,\text{lo}}$ / $\alpha_{r,\text{hi}}$ | Knee $v_k$ (`mm/s`) |
| :--- | :--- | :---: | :---: | :---: |
| `oem-twin-tube` | OEM twin-tube (2.1:1) | `0.65 / 0.40` | `1.35 / 0.70` | `60` |
| `digressive-monotube` | Digressive monotube / DFV (2.3:1) | `0.67 / 0.33` | `1.50 / 0.75` | `50` |
| `linear` | Linear symmetric (1:1) | `1.00 / 1.00` | `1.00 / 1.00` | — |

Wheel-referred damper force is $F_{\text{damp},i} = F_{\text{shaft}}(v_s) \cdot \text{MR}_{\text{damper},i}$.

---

## 5. Phase 2+: Coupled 4-DOF Pitch, Heave & Wheel-Hop Solver (`src/physics/solver2dof.ts`)

### 5.1 Half-Car 4-DOF State & Inertia
State vector $\mathbf{y} = [z,\; \dot{z},\; \theta,\; \dot{\theta},\; z_{u,f},\; \dot{z}_{u,f},\; z_{u,r},\; \dot{z}_{u,r}]^T$ (sprung CG heave $z$ upward positive, pitch $\theta$ nose-up positive, front/rear unsprung wheel hub displacements $z_{u,f}, z_{u,r}$ upward positive from static equilibrium):

- Half-car sprung mass: $M_s = m_{s,f} + m_{s,r}$
- CG distance to front & rear axles:
  $$a = L \cdot \frac{m_{s,r}}{M_s}, \qquad b = L \cdot \frac{m_{s,f}}{M_s}$$
- Half-car pitch moment of inertia:
  $$I_y = M_s \cdot D \cdot a \cdot b$$
  *(where $D = \text{pitchInertiaFactor}$ is Maurice Olley's dynamic index)*
- Unsprung wheel-hop natural frequency per corner:
  $$f_{\text{hop},i} = \frac{1}{2\pi}\sqrt{\frac{K_{w,i} + K_{t,i}}{m_{u,i}}} \quad [\text{Hz}]$$

### 5.2 Corner Forces & Unilateral Tyre Contact
At time $t$ and longitudinal speed $v$:
- Axle sprung heights & velocities:
  $$z_{s,f} = z + a\theta, \qquad \dot{z}_{s,f} = \dot{z} + a\dot{\theta}$$
  $$z_{s,r} = z - b\theta, \qquad \dot{z}_{s,r} = \dot{z} - b\dot{\theta}$$
- Wheel compression & compression velocity relative to body (bump positive):
  $$\Delta_{w,i} = z_{u,i} - z_{s,i}, \qquad \dot{\Delta}_{w,i} = \dot{z}_{u,i} - \dot{z}_{s,i}$$
- Upward suspension force on the sprung body (and equal downward force on the unsprung mass):
  $$F_{\text{susp},i} = K_{w,i}\Delta_{w,i} + \text{MR}_{\text{damper},i} \cdot F_{\text{bs},i}(\Delta_{w,i}) + F_{\text{damp},i}(\dot{\Delta}_{w,i})$$
- Dynamic vertical contact-patch tyre force (with tyre vertical hysteresis damping $c_t = 150\text{ N}\cdot\text{s/m}$ and **unilateral contact clamping** so an airborne wheel exerts $0\text{ N}$ rather than pulling the chassis down):
  $$F_{z0,i} = (m_{s,i} + m_{u,i}) g$$
  $$F_{\text{tyre,dyn},i} = \max\left(-F_{z0,i},\; K_{t,i}(z_{g,i} - z_{u,i}) + c_t(\dot{z}_{g,i} - \dot{z}_{u,i})\right)$$
- Equations of motion:
  $$\ddot{z} = \frac{F_{\text{susp},f} + F_{\text{susp},r}}{M_s}, \qquad \ddot{\theta} = \frac{a F_{\text{susp},f} - b F_{\text{susp},r}}{I_y}$$
  $$\ddot{z}_{u,f} = \frac{F_{\text{tyre,dyn},f} - F_{\text{susp},f}}{m_{u,f}}, \qquad \ddot{z}_{u,r} = \frac{F_{\text{tyre,dyn},r} - F_{\text{susp},r}}{m_{u,r}}$$
- **Contact Patch Load Variation (CPLV):** Following OptimumG 4-/7-post rig methodology, reported per axle in `src/physics/analysis.ts`:
  $$\text{CPLV}_i = \frac{\text{RMS}\!\left(F_{\text{tyre,dyn},i}\right)}{F_{z0,i}} \times 100\%$$

### 5.3 Numerical Integration & Road Evaluation
- **Integrator:** Fixed-step **4th-order Runge-Kutta (RK4)** with internal sub-step $\Delta t_{\text{sub}} = 0.0005\text{ s}$ (`2,000 Hz`, maintaining $>5\times$ RK4 stability margin even at hard MCU saturation and 15 Hz wheel-hop) sampled to output frames every $\Delta t = 0.002\text{ s}$ (`500 Hz`).
- **Road feature functions** (`data/road-profiles/*.json`, evaluated at local coordinate $s = (x - \text{startM}) / \text{lengthM} \in [0, 1]$):
  - `haversine-bump` / `haversine-dip`: $A \cdot \frac{1 - \cos(2\pi s)}{2}$
  - `sine-wave`: $A \cdot \sin(2\pi \cdot \text{cycles} \cdot s) \cdot \sin(\pi s)$ *(Hann-windowed endpoints for $C^1$ smooth entry/exit)*
  - `kerb-ripple`: $A \cdot \frac{1 - \cos(2\pi \cdot \text{cycles} \cdot s)}{2} \cdot \sin(\pi s)$
- **OptimumG 2.0s Impulse Chart (`src/physics/impulse.ts`):** Runs the exact same 4-DOF RK4 solver over `optimumg-impulse.json` for `t ∈ [0.0, 2.0] s` at the active road speed $v$, sampling every `5 ms` (401 points) and extracting front/rear peaks, phase-convergence time, and `±5%` settling time.

### 5.4 Looped Roads
Road loops run the same road for 4 s before recording starts, so a lap ends in the state it began and repeats without a step.

### 5.5 Two-Post Sweep (`src/physics/rig.ts`)
A 24 s logarithmic sine sweep from **0.5 to 20 Hz** (covering both sprung body and unsprung wheel-hop modes): $f(t) = f_0 (f_1/f_0)^{t/T}$. Amplitude is constant up to 1.5 Hz, then falls with $1/f$ to hold peak post velocity constant. The first and last 0.5 s are faded. Heave moves both posts together; pitch moves them in opposition.

### 5.6 Analytical 4-DOF Frequency Response (`src/physics/frequency.ts`)
Exact steady-state complex-impedance solution of the linearised 4-DOF half-car (with preloaded stops linearised at rest, clear or just-touching stops omitted, low-speed mean damping, and $c_t = 150\text{ N}\cdot\text{s/m}$) across `0.4–20 Hz`, reporting sprung body gain, unsprung wheel-hub gain, and dimensionless contact-patch tyre load gain (`ΔFz / (Kt·zg)`). Unit tests verify agreement with the 4-DOF RK4 solver across both body (`0.8–3 Hz`) and wheel-hop (`13 Hz`) bands.

**Model boundaries:** Roll, anti-dive/anti-squat kinematics, frequency-dependent tyre carcass stiffness, and lateral grip are not modelled (similar to a physical vertical 4-post shaker rig). See [docs/PHYSICS_AUDIT.md](PHYSICS_AUDIT.md) for full coilover, shock-dyno, and shaker-rig reconciliation details.

---

## 6. Golden Reference Unit-Test Fixtures (Phase 1 Verification)

Every release of `src/physics/staticModal.ts` MUST match these hand-verified values within `±0.01` (`Hz`, `N/mm`, `kg`) and `±0.1` (`mm`, `km/h`):

| Fixture Name | Inputs ($M$, $w_f$, $L$, $m_u$, $K_s$, $\text{MR}_s$, $K_t$) | $m_{s,f} / m_{s,r}$ (`kg`) | $K_{w,f} / K_{w,r}$ (`N/mm`) | $K_{r,f} / K_{r,r}$ (`N/mm`) | $f_f / f_r$ (`Hz`) | $f_r / f_f$ | Static Sag F/R (`mm`) | Olley Sync Speed |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **ZN6/ZC6 OEM** | `1250`, `53%`, `2570`, `39/37`, `23/35`, `0.95/0.76`, `230/230` | `292.25 / 256.75` | `20.76 / 20.22` | `19.04 / 18.58` | `1.285 / 1.354` | `1.054` | `138.1 / 124.5` | `231.9 km/h` |
| **ZN6/ZC6 KW V3** | `1250`, `53%`, `2570`, `39/37`, `40/50`, `0.95/0.76`, `230/230` | `292.25 / 256.75` | `36.10 / 28.88` | `31.20 / 25.66` | `1.645 / 1.591` | `0.967` | `79.4 / 87.2` | `null` |
| **ZN6/ZC6 Öhlins R&T** | `1250`, `53%`, `2570`, `39/37`, `60/60`, `0.95/0.76`, `230/230` | `292.25 / 256.75` | `54.15 / 34.66` | `43.83 / 30.12` | `1.949 / 1.724` | `0.884` | `52.9 / 72.7` | `null` |
| **G87 M2 OEM Divorced** | `1725`, `52.5%`, `2747`, `48/46`, `33/105`, `0.96/0.64`, `280/290` | `404.81 / 363.69` | `30.41 / 43.01` | `27.43 / 37.45` | `1.310 / 1.615` | `1.233` | `130.5 / 82.9` | `68.6 km/h` |
| **G87 M2 KW V3 Divorced** | `1725`, `52.5%`, `2747`, `48/46`, `53/140`, `0.96/0.64`, `280/290` | `404.81 / 363.69` | `48.84 / 57.34` | `41.59 / 47.88` | `1.613 / 1.826` | `1.132` | `81.3 / 62.2` | `136.8 km/h` |
| **G87 M2 Öhlins R&T Divorced** | `1725`, `52.5%`, `2747`, `48/46`, `100/190`, `0.96/0.64`, `280/290` | `404.81 / 363.69` | `92.16 / 77.82` | `69.34 / 61.36` | `2.083 / 2.067` | `0.992` | `43.1 / 45.8` | `null` |
| **G87 M2 MCS True Coilover** | `1725`, `52.5%`, `2747`, `48/46`, `140/123`, `0.96/0.76`, `280/290` | `404.81 / 363.69` | `129.02 / 71.04` | `88.32 / 57.06` | `2.351 / 1.994` | `0.848` | `30.8 / 50.2` | `null` |

## 7. Static equilibrium and changes of setup

A drop input sets the nominal spring-only position. With negative clearance, the
stop carries part of the load. Solve for upward body displacement h at each
axle by bisection between zero and the wheel overlap, using wheel units in SI:

    Kw h = Fstop(−h)
    Fdynamic(x) = Kw x + Fstop(x − h) − Fstop(−h) + Fdamper(dx/dt)

Here Fstop includes the damper motion ratio and x is wheel compression from
balanced ride height. This replaces the unbalanced stop term in §5.2. On flat
ground both force increments and pitch moment must vanish. Static wheel
clearance increases by h and net drop decreases by h. The linear frequencies
and spring-only sag remain main-spring references. Extreme overlap can demand
a tensile main spring, outside the model. Flag this case rather than relying
on its results.

Holding hardware fixes nominal shaft damping c_s = 2 ζ sqrt(Kr m) / MRd²
and the entire force curve. Recover ζ after an edit by inverting this
relation, without clipping derived values to the manual slider limits.
Independent bump and rebound multipliers scale both slopes of the respective
branch in §4.4. Use the mean of the adjusted low-speed slopes for small-signal
frequency response. Nominal ζ and the effective stiffness diagnostic in §4.3
remain reference quantities, not measured damping at a particular velocity.

## 8. Independent quasi-static roll stiffness worksheet

For a symmetric axle with track t (m), a small body roll φ (rad) about the
longitudinal axis gives opposite wheel displacements ±tφ/2. The two spring
forces each act through lever arm t/2. Consequently the axle spring stiffness
is Kw t²/2 in N·m/rad, where Kw is one wheel rate in N/m. Multiply by π/180
to obtain N·m/degree, then add **installed axle** anti-roll bar stiffness
in N·m/degree. Front elastic share is Kfront/(Kfront + Krear).
Use measured track and bar inputs. No further bar motion ratio is applied.

Validation by virtual work: for Kw = 40,000 N/m and t = 1.5 m, the two
springs store 2 × ½ × 40,000 × (0.75φ)² = 22,500φ² J. Thus K = 45,000
N·m/rad or 785.398 N·m/degree. Equal axles give 50% front. Adding an equal
bar to the front alone gives 2/3 front. Equal left/right heave gives no bar
twist. Check these limits and square-law track dependence in the test suite.

This worksheet assumes rigid tyres, constant motion ratios, clear stops and
no compliance. It excludes geometric load transfer, camber gain, tyre
behaviour, transient roll and lateral acceleration. It cannot predict grip,
understeer or lap time. It does not enter the vertical solver or target scores.

### 8.1 Measured camber sensitivity

As an independent first-order kinematic estimate, enter measured static camber
γ₀ (negative at the top inwards) and signed slope g in degrees per 10 mm of
wheel bump relative to the body. Evaluate γ(x) = γ₀ + gx/10 at the simulated
wheel travel extrema x in mm. For γ₀ = −1°, g = −0.2° per 10 mm, +20 mm
gives −1.4° and −10 mm gives −0.8°. A zero slope preserves static camber.
This is body-relative and only valid within the travel interval over which
the slope was measured. There is no steering, toe, tyre force, road-relative
camber or roll coupling. Leave values blank without measurements.
