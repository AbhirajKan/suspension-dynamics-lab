# Decisions

Resumed existing STANDARD / fast run for Phases 1-3. classify found zero existing changes and zero risk signals, two untracked run documents (3949 bytes), trivial before proposed scope. Greenfield multi-module app warrants STANDARD. Explicit fast tier, one plan round, on-box workers requested, integrated tests and local commit only.
## 2026-12-22T05:46:37Z - Plan exit: 5 issue(s) accepted as known (tier fast)

- Run: `20261222-162126-f4f4c95c`
- Decided by: claude
- Rationale: fast tier: one review round (1/1); recorded in KNOWN_ISSUES.md: B1 (blocker) — Fixed in shell acceptance, dedicated impulse and mode floor., B2 (blocker) — Fixed in mode contract, preset stiffness and impossible target guard., B3 (blocker) — Fixed in state and metrics contracts, nullable overrides and rear geometry., A1 (advisory) — Added mode feedback, speed and kit lifecycle to shell., A2 (advisory) — Specified full telemetry and schema key.; PLAN.md was revised after the last review (cheap agreed fixes, not re-reviewed)
- Alternatives: another review round (outside the tier budget)

## 2026-12-22 — Public simulator preview

Serve the production bundle in `dist/` at https://sim.ngrok.app through the local ngrok agent. The tunnel is independent of the development server. The README includes the restart command.

## 2026-12-22 — Test-bench redesign and to-scale cars

- Draw each car from its own data file (`data/bodies/`), traced from openly licensed photographs and scaled to published dimensions. A generic silhouette could not tell the two cars apart.
- Replace the dashboard with a bench layout: car between its two strut cutaways, setup sheet, instruments, targets. The old components were removed.
- Add a two-post sweep, frequency response, damper histogram, reference comparison, run log and one-step fixes for missed targets.
- Fit kits to stock parts, keeping mass, weight split and tyre changes, so the result listed for a kit is the result on the bench.
- Save the bench and run log in local storage. There is still no server.
