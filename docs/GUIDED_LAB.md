# Guided lab design review

The [original audit](UX_AUDIT.md) and [first iteration](UX_IMPLEMENTATION.md) describe three owner journeys. The next iteration addresses a concrete problem reported after that work. Once a goal had been chosen, the app hid the way back. Page selection, changing a car's setup and choosing a test need different controls.

## Changes and rationale

| Observation | Design decision | Check |
| --- | --- | --- |
| The first screen was conditional on stored settings. A bookmark could not express a task. | Give each task a real link. **Start** always opens the car and goal picker. Preserve the setup on navigation. | Open all six paths directly. Follow a lesson and use Back. Refresh the lowering page. |
| Reset was ambiguous. A user could restore stock parts and still be testing a different surface or comparing against a custom reference. | **Back to stock** changes the parts. **Start over** names the car, asks for confirmation and restores stock, OEM comparison, Fast Road and default viewing controls. Keep the other car, paints, shortlists and saved runs. | Cancel with Escape. Confirm on a modified car and check the saved run still loads with its original conditions. |
| The cars and primary navigation shared a dark strip with two competing yellow underlines. Most controls looked equally important. | Separate global navigation from car selection. Use dark green for orientation, light surfaces for reading, amber for primary actions and selected controls. Retain consistent blue front and orange rear traces, text and symbols. | Test at 320 to 1440 pixels, with keyboard focus, reduced motion and high zoom. Check paint swatches clear the roof line. |
| Technical labels are useful to experienced users and hard to interpret for a first-time owner. | Keep the headline and three plain-language readings. Put short explanations next to spring rate, damping and stops. Expand with a tap or keyboard. Link to one interactive example at a time. | Try the 86 at 25 mm. Open the travel lesson, move the wheel, then go back. Check the applied drop stays at 25 mm. |
| Prices and simulated results could look like a parts recommendation. | Place the source, part number when known and image scope together. Flag uncertain fitment and discrepancies. Keep the comparison usable when a photo is unavailable. | Compare stock and three kits on paired tests. Refresh the shortlist. Check the fitment and price assumptions at the supplier. |
| Run actions sat beyond the edge of the mobile table. | Keep the table for wide comparisons. Stack each run's measurements and actions on a phone. | Load, compare and export without scrolling sideways across the whole table. |

## Navigation and data

| Address | Purpose |
| --- | --- |
| `/` | Choose a car and a goal. Preview the current setup and test. |
| `/lowering/` | Try ride heights and compare with stock. |
| `/bench/` | Edit the full setup, inspect traces, run sweeps and save results. |
| `/kits/` | Check fitment, compare road and track results and shortlist up to three kits per car. |
| `/runs/` | Restore and export saved runs. |
| `/learn/` | Explore travel, springs, dampers, road inputs and geometry. Each topic has a fragment link. |

Serve the contents of `dist/` at the host root. The Vite build emits a directory index for each page, and the shared navigation uses the History API for same-tab links. Browser storage holds setups, shortlists and runs per origin. A new preview hostname has its own storage. Use a setup link or JSON export to transfer a setup. The share payload excludes the run log, paint and shortlist. Individual worksheet inputs and open panels are temporary. Old `#setup=` links still prompt before loading.

## Engineering basis

**Fast Road** describes the driving objective. **Undulating road** describes the input independently of local road classifications or driving style. The [synthetic loop](../data/road-profiles/great-ocean-road.json) keeps all five features and speeds. At 80 km/h the front covers 160 m in 7.2 seconds. On a 2.57 m wheelbase the rear follows about 116 ms later. The new slider samples the same vertical profile as the solver, with height exaggerated to fit. Scrubbing moves the playback clock and leaves the computed run intact.

The [guide notes](LEARNING_GUIDE.md) trace the examples to the actual simulator, Suspension Secrets, OptimumG and MIT. The [product notes](PRODUCT_SOURCES.md) separate listing evidence from simulated assumptions. Neither catalogue scores nor these examples establish lateral grip, legality or a safe setup.

## Recommended next checks

1. Ask a new owner on a phone to change goals and explain what the 25 mm setting changes. Check whether they can get back to their previous work, then start a fresh test without losing a saved run.
2. Have a dual-use owner identify the listed part, determine whether the photo shows their variant, and explain a trade-off on both roads before using the price.
3. Have a track driver reproduce the fixed-damper sweep from a shared setup. Check units, speed and test against the run log.
4. Collect measured stroke, static clearance and damper curves before drawing product-specific conclusions. If using a measured road in future, keep it as a separately named, versioned profile with distance, sampling resolution, filtering and measurement provenance.

Automated Chromium checks cover interactions and layout. They cannot substitute for observed owner sessions, VoiceOver testing or instrumented vehicle validation.
