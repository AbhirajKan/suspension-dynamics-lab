# UX audit follow-up

This work follows the [three-persona audit](UX_AUDIT.md) at `e541259`. The original screenshots and scores describe that build. These personas remain hypotheses. No owner interviews or instrumented vehicle tests were conducted.

## Evidence and priorities

I rechecked the [daily FR-S thread](https://grassrootsmotorsports.com/forum/grm/frsbrz-daily-suspension/184410/page1/) and the [stock BRZ discussion](https://grassrootsmotorsports.com/forum/grm/what-to-do-first-brz-content/96411/page1/). They support offering modest lowering, separate damper choices and keeping stock. They cannot establish Australian buying patterns. The [HP Academy 86 discussion](https://www.hpacademy.com/forum/suspension-tuning-and-optimization/show/toyota-86-set-up/) supports testing 1 kgf/mm increments around an existing setup and checking driver feedback. FT86Club and G87 Bimmerpost returned HTTP 403. Treat preferences about adaptive damping, budgets and dual-use trade-offs as choices the user makes.

The order of work was to fix the mechanics and test provenance first, put the consequences above the controls, then add comparison and repeatable experiments. All views use the same solver.

| Audit IDs | Behaviour to verify |
| --- | --- |
| 01, 05, 07, 13 | Choose the 86 and Looks and feel. Stock is a valid starting point. Try 25 mm. On Fast Road at 80 km/h front stop contact rises from 31% to 70%, body RMS from 0.269 to 0.341 g and pitch range from 2.68° to 4.13°. Open the readings for numbers. Pinned chart references never replace stock in this summary. |
| 02, 11 | All three frequency targets use one rate pair. The baseline changes virtual parts, checks the actual run and samples shorter stops only for residual effective damping misses. Each of six stock-based paired tests reaches nine bands. On the 86 rally case the model uses 25 / 31 mm stops. A constrained housing test covers remaining limits. These are model experiments, never instructions to shorten a physical stop. No search here proves global feasibility. |
| 03, 15 | Enter 7 / 6 kgf/mm or N/mm equivalents. Keeping dampers preserves the shaft force curve, including on mass, tyre and motion ratio edits. Turning it off holds nominal ζ. Changing ζ directly, changing the valve preset or adjusting a branch explicitly changes damping. Generic click-to-force conversions would require a calibrated dyno map. |
| 04, 08, 18 | Select Track to run the circuit at 140 km/h. Override the test and log a run. Load restores its conditions, and both axle load variations appear in the table and CSV. Legacy runs without structured conditions load setup only. The shortlist always uses paired road and circuit runs independently of the custom bench test. |
| 06, 12, 17 | Filter for lowering springs. Compare up to three parts choices against stock. Prices include only the estimates and any common allowance entered. Verify variant, alignment, EDC cancellation, freight and certification separately. |
| 09, 19 | See [physics specification §§7–8](PHYSICS_SPEC.md#7-static-equilibrium-and-changes-of-setup). Static force balance, roll stiffness and measured camber sensitivity have analytic tests. The worksheets do not simulate lateral handling. A large bump may still need more than two seconds to settle. |
| 10, 20 | Frequency markers require an interior maximum in the selected channel and band. Definition lists group terms with descriptions. Check both keyboard interaction and screen readers in addition to automated scans. |
| 14, 16 | Run a paired or single-axle sweep, log the results and export CSV. A setup link or JSON file includes the selected car, suspension, hold policy, mode, test, speed and rig amplitude. Imports validate before changing the bench. Log, pins, paint, worksheets and shortlist stay local. |

## Catalogue evidence

- [TEIN Japan, Toyota 86 HIGH.TECH](https://www.tein.co.jp/srch/eng_search.php?maker=TOYOTA&carmodel=86&modelyear=default&item=HIGH.TECH&restype=1) lists 27.5 / 47.1 N/mm and 15 / 15 mm drop for SKQ54-G1B00, and 29.4 / 45.1 N/mm and 20 / 15 mm for SKSA0-G1B00. The early Japanese listing excludes automatics on lamp-height grounds. Check the local vehicle. Both simulations use the repository's pre-facelift platform.
- [Eibach Pro-Kit](https://eibach.com/product/82105.140?epsid=1434) and [Sportline](https://eibach.com/product/4.10582?epsid=1434) list first-generation BRZ drops of 25.4 and 35.56 mm respectively. Both models deliberately use the same illustrative rates near 1.25 times stock to isolate height. The sources do not establish actual working rates, stop travel or Australian prices.
- [Racecomp's B6 listing](https://www.racecompengineering.com/products/bilstein-b6-sport-struts-brz-fr-s-86) describes moderate lowering on the first generation. The Pro-Kit/B6 row is a what-if combination of separate parts. The pairing and force curves are unverified. Prices use illustrative conversions stated in each row. Obtain local quotes.
- [Transport Victoria's guide](https://transport.vic.gov.au/road-and-active-transport/registration-and-licensing/registration/standard-and-non-standard-vehicle-information/vehicle-standards-information/guide-to-modification-for-motor-vehicles) discusses reduced travel, VSB 14 section LS and electronic stability control. No national drop threshold or automatic legal verdict is inferred.

## Next validation

1. Measure loaded ride height, stop clearance, shock travel and force–velocity curves on both cars. Replace assumed inputs with versioned data, uncertainties and supplier evidence. Reconcile measured RMS and load variation against comparable surfaces before interpreting product differences.
2. Run the three moderated tasks in audit §9 with Australian owners. Record whether each person can explain the downside, the two-road compromise or the fixed-damper experiment unprompted. Include mobile keyboard and screen-reader checks.
3. Collect measured track, bar rates and alignment curves before extending the independent worksheets into a lateral model. Require validation against logged roll response and tyre forces before making grip claims.
