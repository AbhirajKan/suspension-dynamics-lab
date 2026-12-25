# Decisions

## 2026-12-22 — Decoupled Phases 1–3 data contracts & pure physics core

- Separate vehicle platform specs (`data/platforms/`), aftermarket kit catalogues (`data/kits/`), driving-mode targets (`data/modes/`), and road profiles (`data/road-profiles/`) behind JSON Schema Draft 2020-12 contracts and runtime Zod validation (`src/types/`, `src/data/`).
- Keep all vehicle dynamics math (`src/physics/`) in pure, UI-independent TypeScript operating in SI units internally and presenting metric units (`kg`, `mm`, `N/mm`, `kgf/mm`, `Hz`, `km/h`) at the UI boundary.
- Mode switches evaluate setups without overwriting user sliders; explicit baseline and per-target fix actions guard against physically unreachable targets.

## 2026-12-22 — Test-bench redesign and to-scale cars

- Draw each car from its own data file (`data/bodies/`), traced from openly licensed photographs and scaled to published dimensions. A generic silhouette could not tell the two cars apart.
- Replace the dashboard with a bench layout: car between its two strut cutaways, setup sheet, instruments, targets. The old components were removed.
- Add a two-post sweep, frequency response, damper histogram, reference comparison, run log and one-step fixes for missed targets.
- Fit kits to stock parts, keeping mass, weight split and tyre changes, so the result listed for a kit is the result on the bench.
- Save the bench and run log in local storage. There is still no server.

## UX audit follow-up

- Use one simulation with a guided stock comparison and a detailed bench. Keep the stock headline independent of pinned instrument references.
- Pair modes with their configured roads and speeds. Preserve overrides, setup and test provenance in new runs and validated share snapshots.
- Preserve shaft damping by default and solve for the preloaded resting position. Keep measured roll and camber worksheets separate from the vertical simulation.
- Run catalogue comparisons in a worker. Label assumed inputs and treat target counts as tuning aids. See [audit follow-up](docs/UX_IMPLEMENTATION.md) for evidence and validation.
