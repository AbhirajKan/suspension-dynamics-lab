# User Experience Audit: Three Personas

- **Date:** 23 December 2026
- **Build audited:** `main` at `849ed49` (after PRs #20 and #21)
- **Scope:** Bench, Kits and Run log, on phone (390 × 844) and desktop (1440 × 900), for both cars
- **Method:** persona walkthroughs in a real browser, simulation of every kit in every mode, an automated accessibility scan, and owner-forum research

## 1. Summary

The app is a strong instrument for someone who already speaks suspension. It is not yet a good adviser for someone choosing parts.

| Persona | Their question | Does the app answer it today? |
| --- | --- | --- |
| **Jess**, new owner | "What should I buy so my car looks and feels better, without ruining it?" | **No.** Nothing explains where to start, the 86 has no lowering springs to choose, and a stock car is marked as failing. |
| **Marcus**, street and track | "Which kit is the best compromise for my road and my track days?" | **Partly.** The data is there, but only one mode shows at a time and kits can't be put side by side. |
| **Priya**, track-day veteran | "If I change this one thing, what happens to everything else?" | **Mostly.** The instruments are excellent, but a spring change silently changes the damper too, and roll is missing. |

**The five things to fix first**

1. **Lowering the 86 by 25 mm leaves the headline unchanged.** It stays "2 of 9 met" with the same sentence, while time on the front bump stop goes from 31% to 70%. (UX-01)
2. **The app's own advice can end in red.** In four of six car and mode combinations, pressing every suggested fix never reaches a pass. (UX-02)
3. **Changing springs also changes the damper, without saying so.** (UX-03)
4. **Selecting Track still tests the car on Great Ocean Road.** A kit can score 9 of 9 for Track without touching a circuit. (UX-04)
5. **There is no beginner route in:** no explanation, no plain-language result, no lowering springs for the 86. (UX-05, UX-06, UX-07)

## 2. How far to trust this

**The personas are provisional.** They are built from forum threads and expert walkthroughs, not interviews. Their thoughts and feelings in the journey maps are informed hypotheses. Section 9 sets out how to test them with real owners.

| Label | Meaning |
| --- | --- |
| **Measured** | Observed in the running app, or calculated by its own engine |
| **Read** | A forum thread or article read in full; quotes are exact |
| **Search summary** | Known only from a search engine's summary, because the site refused automated access. Used for themes, never quoted |

FT86Club, Bimmerpost, S2KI, Rennlist and GR86.org all refused access. The richest 86 and G87 communities are therefore represented only by search summaries. The threads read in full come mostly from Grassroots Motorsports and HP Academy; they lean North American, several are over five years old, and some concern other cars. Forum posters are also more engaged than typical owners, so Jess is the least well evidenced persona.

## 3. What owners say

### 3.1 Themes

| # | Theme | Evidence | What it means for the app |
| --- | --- | --- | --- |
| T1 | **First-timers ask in goals, not numbers.** | An FR-S daily driver wants "a bit stiffer and a little lower than stock" and "I don't want something too low or stiff" [R1]. Another asks to be educated because "I know precisely squat about performance tuning a suspension system" [R5]. | Start from goals. Rates and Hz come second. |
| T2 | **Springs with matched dampers are the usual advice for a daily.** | Replies to the FR-S owner favour springs with Bilstein, Koni or Sachs dampers [R1]. FT86Club summaries say the same [S1, S2]. | An 86 catalogue with only coilovers misses the most common recommendation. |
| T3 | **Regret is about ride quality.** | "Coilovers for street cars are a mistake. I've done it twice and regretted it, twice." [R2] Another owner disagrees and blames entry-level kits, solid mounts and very stiff springs [R2]. | Show the comfort cost before purchase, and show that kits differ. |
| T4 | **Running out of travel is felt, but not understood.** | A KW V3 owner on another car: "I feel like I'm running out of travel and hitting the bumpstops hard", despite trying height and damper settings [R6]. FT86Club summaries describe springs too low for stock struts [S3]. | This is the app's best feature. It should be the headline, in plain words. |
| T5 | **Some experts say leave it stock at first.** | On a daily BRZ: "sticking with the stock suspension set-up may not be a bad idea" [R3]. A track beginner is told "let your driving experience be your guide" [R4]. | "Keep it stock" must be a valid result, not a red cross. |
| T6 | **Dual-use buyers weigh money against daily life.** | "not sure I can justify $3000 on suspension for a daily driver" [R3]. G87 summaries weigh ride comfort, camber, and keeping or losing EDC [S5–S8]. | Compare on comfort, track ability, EDC and total cost together. |
| T7 | **Motion ratio confuses even racers.** | An HP Academy tutor says the two conventions are "commonly misunderstood" when helping a BRZ racer [R8]. Another owner got 1.378 Hz and 1.7 Hz from two calculators [R9]. FT86Club summaries show similar confusion [S4]. | Show the convention and the working. |
| T8 | **Experienced drivers test around a baseline.** | The tutor's advice to an Australian 86 racer: start at the current 7/6 kg/mm, then "test a softer and a stiffer setup (I'd move in 1 kg increments)" [R7]. | Make that sweep one action. |
| T9 | **Frequency alone doesn't persuade everyone.** | "Beware of anybody telling you that there is a magic number or perfect frequency for your car." [R9] | Present targets as ranges with reasons, not as a pass mark. |

### 3.2 Australian rules

CarExpert's guide quotes the national code (VSB 14) as allowing lowering without certification when total height change is no more than 50 mm **and** suspension travel changes by no more than one third. It also reports a common 100 mm minimum running clearance [R10]. State rules differ, and I could not open the official document, so **check the wording with the state authority before putting any of this in the app**.

The app allows lowering but never mentions the rules.

## 4. The personas

### 4.1 Jess, the new owner

> "I just want it to sit a bit lower and feel sharper. I don't want to wreck it."
> *(Illustrative, not a real quote.)*

| | |
| --- | --- |
| **Car and use** | First Toyota 86. Commuting, weekend drives, no track plans |
| **Device** | Phone, often while reading a forum or shop page |
| **Knows** | "Coilovers", "lowered", "stiff". Not N/mm, Hz, ζ or MCU |
| **Goals** | Better stance and feel, a sensible budget, no regret |
| **Fears** | Harsh ride, scraping, a defect notice, wasting money, looking foolish |
| **Decides by** | Looks, price, reviews, what others with the same car did |
| **Success is** | Two or three sensible options in five minutes, with the downsides in plain words |
| **Evidence** | T1–T5 |

### 4.2 Marcus, the street-and-track driver

> "I drive it to the track, and I have to drive it home."
> *(Illustrative, not a real quote.)*

| | |
| --- | --- |
| **Car and use** | BMW M2 (G87). Daily or weekend car with a few track days a year; has modified earlier cars |
| **Device** | Laptop for research, phone for checking |
| **Knows** | Spring rates, damper brands, camber, EDC. Has heard of ride frequency |
| **Goals** | One kit for both uses; understand *why* it suits the car |
| **Fears** | Spending $6,000–$13,000 on a kit that is miserable on the road; losing EDC; clashing forum opinions |
| **Decides by** | Side-by-side comparison, EDC, reversibility, price, trusted reasoning |
| **Success is** | A shortlist of three with the road and track trade-off visible, which they can defend to a friend |
| **Evidence** | T3, T4, T6, T9 |

### 4.3 Priya, the track-day veteran

> "Don't tell me it's good. Show me what moved, and what it cost me."
> *(Illustrative, not a real quote.)*

| | |
| --- | --- |
| **Car and use** | Track-focused Toyota 86 with adjustable coilovers and spare springs |
| **Device** | Desktop at home; laptop or tablet in the garage |
| **Knows** | Motion ratio, frequency, damper curves, tyre temperatures, data logging |
| **Goals** | Isolate one change, see its side effects, arrive at the track with a test plan |
| **Fears** | A black box, hidden assumptions, false precision |
| **Decides by** | Traceable equations, sensitivity, agreement with their own logged data |
| **Success is** | A ranked list of what to try next, with exportable evidence |
| **Evidence** | T7–T9 |

NN/g describes three kinds of complex-app user: Learner, Legend and Legacy [R11]. Priya starts as a **Learner** (expert in the subject, new to the tool) and could become a **Legend**. Jess fits none of them, being new to both subject and tool, so needs more help than that model assumes.

## 5. Journey maps

Mood: 🙂 good, 😐 unsure, 🙁 frustrated.

### 5.1 Jess: "Should I lower my 86?" (phone)

| Stage | Does | Meets in the app | Likely thinking | Mood | Opportunity |
| --- | --- | --- | --- | --- | --- |
| **Arrive** | Opens a shared link | A BMW M2, then "Compare with", "Pin as reference", "Log this run". No introduction | "Is this for me?" | 😐 | Ask for car and goal first |
| **Orient** | Picks the 86 | A handsome drawing of their car, and a rear strut marked "On the stop" | "Nice. Is something broken?" | 😐 | Say what normal looks like |
| **Judge the stock car** | Scrolls about 2,250 px to Targets | A red "2 of 9 met" | "My new car is bad?" | 🙁 | Treat stock as the reference |
| **Try it** | Lowers it 25 mm | Still "2 of 9 met", same sentence | "So lowering is fine?" | 🙁 | Lead with what got worse |
| **Shop** | Opens Kits | 11 coilovers from $1,860 to $6,849, no springs, none passing | "Which one do I buy?" | 🙁 | Springs, plain summaries, total cost |
| **Leave** | Wants to ask a friend or shop | No share link, no product link | "I'll ask the forum." | 🙁 | Shareable summary |

**Moment that matters: Try it.** Jess can draw a dangerous conclusion from a correct simulation.

| 86, Fast Road | Stock | Lowered 25 mm |
| --- | --- | --- |
| Headline | 2 of 9 met | **2 of 9 met** |
| Front / rear free travel | 5.3 / 0.0 mm | −19.7 / −25.0 mm |
| Time on the stop, front / rear | 31 / 42% | 70 / 67% |
| Body acceleration | 0.269 g | 0.341 g |
| Pitch range | 2.68° | 4.13° |

<p>
  <img src="ux/beginner-first-screen.png" width="300" alt="Phone view of the 86 bench: compare, pin and log buttons above the car, and the rear strut marked On the stop">
  <img src="ux/beginner-lowered-25mm.png" width="300" alt="Targets for the 86 lowered 25 mm, still showing 2 of 9 met">
</p>

### 5.2 Marcus: "One kit for road and track" (desktop)

| Stage | Does | Meets in the app | Likely thinking | Mood | Opportunity |
| --- | --- | --- | --- | --- | --- |
| **Frame** | Sets a budget and EDC preference | Useful filters: EDC, reversible, rear layout, budget | "Someone gets it." | 🙂 | Keep these |
| **Shortlist** | Sorts nine M2 options | Results for one mode only; mode is changed on Bench | "What about the track?" | 😐 | Show road and track together |
| **Compare** | Presses Compare on two kits | Each press replaces the single reference | "Where's the comparison?" | 🙁 | Side-by-side table for up to three |
| **Understand** | Fits Öhlins Road & Track | Good traces against the KW; advice to swap the 100 N/mm front spring for 45, and also for 69 | "That isn't the kit I'm buying." | 😐 | Separate buying advice from tuning advice |
| **Check track** | Switches to Track | 4 of 9 becomes 9 of 9, still on Great Ocean Road | "Perfect on track!" | 🙂 (falsely) | Match the road to the mode |
| **Decide** | Opens Run log | Two rows with identical physics and opposite verdicts | "Which do I believe?" | 🙁 | Decision summary with reasons |

**Moment that matters: Check track.** The confidence is unearned, because the circuit was never run.

![Run log showing the same Öhlins kit on the same road at the same speed, scoring 9 of 9 for Track and 4 of 9 for Fast Road](ux/intermediate-run-log.png)

The app already holds the comparison Marcus needs. No screen shows it:

| M2 kit | Price | EDC | Fast Road | Track |
| --- | --- | --- | --- | --- |
| KW Variant 3 | $5,690 | Lost | **9/9** | 5/9 |
| Bilstein EVO SE | $9,350 | Kept | 7/9 | 7/9 |
| Öhlins Road & Track | $6,699, plus EDC canceller | Lost | 4/9 | **9/9** |
| MCS 2WNR (divorced rear) | $9,500 | Lost | 5/9 | **9/9** |

*Kit scores in this audit come from the app's kit evaluation. They are model results, not product reviews.*

### 5.3 Priya: "Softer or stiffer for the next track day?" (desktop)

Priya follows the HP Academy advice in T8: 7/6 kg/mm, then 1 kg softer and stiffer.

| Stage | Does | Meets in the app | Likely thinking | Mood | Opportunity |
| --- | --- | --- | --- | --- | --- |
| **Set up** | Fits a kit, picks Track, then the circuit | Fast updates; the circuit must be chosen separately | "Quick." | 🙂 | Pair mode and road |
| **Check the model** | Looks for motion ratios and equations | Ratios shown but fixed; equations only in the repository | "Can I use my measured ratio?" | 😐 | Editable, with the working shown |
| **Sweep** | Enters three spring pairs, logs each | 15 actions including set-up, one reference at a time | "I could script this." | 😐 | One-action sweep |
| **Interpret** | Reads the run log | ζ is the same in all three rows | "Did it re-valve my dampers?" | 🙁 | Hold the damper constant |
| **Go deeper** | Opens Frequency, then hub | Clear curves, but "wheel-hop peak 7.06 Hz" beside text saying 12–15 Hz | "Now I doubt the rest." | 🙁 | Fix the label |
| **Take it away** | Exports CSV | Good export, but no import or share link | "Useful, but one-way." | 😐 | Setup file and link |

**Moment that matters: Interpret.** Experts forgive missing features sooner than hidden assumptions.

| 86, Track, circuit at 140 km/h | 59 / 49 N/mm | 69 / 59 N/mm | 78 / 69 N/mm |
| --- | --- | --- | --- |
| Ride frequency, Hz | 1.94 / 1.58 | 2.06 / 1.71 | 2.16 / 1.83 |
| Damping ratio ζ | 0.56 / 0.54 | **0.56 / 0.54** | **0.56 / 0.54** |
| Tyre load variation, % | 26.9 / 30.2 | 26.6 / 29.9 | 26.5 / 29.6 |
| Lowest tyre load | 0% | 0% | 0% |
| Targets | 7 of 9 | 7 of 9 | 8 of 9 |

The app works out damping force from ζ and ride rate (`staticModal.ts:37`), so holding ζ means a stiffer spring gets a stronger damper. With real, unchanged dampers, moving from 69 to 78 N/mm would lower front ζ from 0.56 to about 0.53, and moving to 59 N/mm would raise it to about 0.59. The run used the TEIN Mono Racing kit as its starting point.

![Frequency response with wheel-hop peaks reported at 7.06 Hz while the text says 12 to 15 Hz](ux/advanced-frequency.png)

## 6. What already works

Keep these through any redesign.

- **Bump-stop and travel modelling** answers a real, badly understood problem (T4).
- **The cars are recognisable and to scale**, which gives even Jess a reason to stay.
- **Kit filters match how M2 owners talk:** EDC, reversibility, rear layout and budget.
- **Undo, before-and-after figures and the reference overlay** make experimenting safe.
- **It is fast:** an edit showed on screen in about 140 ms.
- **It is candid about limits:** the footer says roll and lateral grip are not modelled.

## 7. Findings

Severity: **4** can mislead a buying or safety decision · **3** blocks a persona's main goal · **2** slows or confuses · **1** minor.

| ID | Finding | Who | Sev. | Evidence (measured unless stated) | Where |
| --- | --- | --- | --- | --- | --- |
| UX-01 | **The headline hides harm.** Counting passes ignores how badly a target is missed. | Jess | 4 | 86 lowered 25 mm: same score and sentence, far more bump-stop contact (5.1) | `TargetSheet.tsx`, `modeEvaluator.ts` |
| UX-02 | **Advice dead-ends in red.** Fixes and baselines don't reliably reach a pass. | All | 4 | From stock, applying every fix passes only in Track. "Load baseline" passes in none of the six combinations; 86 Fast Road reaches 5 of 9 | `modeEvaluator.ts` |
| UX-03 | **Spring changes silently re-valve the damper.** | Priya, Marcus | 4 | ζ constant across the sweep (5.3) | `staticModal.ts:37`, `state/setup.ts` |
| UX-04 | **Mode and test road can disagree.** | Marcus, Priya | 4 | Track selected, Great Ocean Road still running; 9 of 9 awarded | `App.tsx` (`onMode`) |
| UX-05 | **No way in for a beginner.** No introduction, goal choice or glossary. | Jess | 3 | ζ appears six times on the first page, unexplained | `App.tsx` |
| UX-06 | **The 86 has no lowering springs.** | Jess | 3 | 11 of 11 kits are coilovers; owners' usual advice is springs and dampers (T2) | `data/kits/zn6-zc6.json` |
| UX-07 | **Results aren't in plain language.** Nothing states comfort, or that stock is a sound choice. | Jess, Marcus | 3 | Stock 86 scores 2 of 9 in red; kit cards list N/mm, Hz and ζ | `TargetSheet.tsx`, `KitBench.tsx` |
| UX-08 | **Kits can't be compared side by side**, or across modes. | Marcus | 3 | Compare sets one reference; no mode control on Kits | `KitBench.tsx` |
| UX-09 | **Roll, anti-roll bars and camber are missing**, though owners discuss them alongside springs. | Priya, Marcus | 3 | Stated in the app footer; themes from R8 and S5–S8 | Physics scope |
| UX-10 | **Wheel-hop peak is mislabelled.** The figure is the edge of the search range, not a peak. | Priya | 3 | 7.06 Hz on the Body and hub channels; 16.8–17.1 Hz on tyre load. "Body peak" has the same fault on tyre load (4.95 Hz) | `Instruments.tsx:230-236` |
| UX-11 | **Suggested fixes contradict each other.** | All | 3 | Stock 86: rear spring to 58 and to 42 N/mm. Öhlins M2: front spring to 45 and to 69 N/mm | `modeEvaluator.ts` |
| UX-12 | **Uncertain data looks exact.** | Marcus, Priya | 3 | Kit files mark some spring rates as estimated or typical; the cards show plain numbers | `KitBench.tsx`, `types/index.ts:124` |
| UX-13 | **The phone layout buries the answer.** | Jess | 2 | Page is 4,940 px tall; Targets start at 2,247 px. 104 of 114 controls are under 44 px in one dimension, 6 under 24 px | Layout |
| UX-14 | **No sweep, and one reference only.** | Priya | 2 | Three-spring test took 15 actions including set-up | `App.tsx`, `RunLog.tsx` |
| UX-15 | **Dampers can't be set the way owners set them.** No bump and rebound clicks; one valving choice covers both axles. | Priya | 2 | Setup sheet | `SetupSheet.tsx:159` |
| UX-16 | **Setups can't be shared or imported.** | All | 2 | URL never changes; CSV is export only | `state/bench.ts` |
| UX-17 | **Total cost and legality are absent.** | Jess, Marcus | 2 | No fitting, alignment or certification notes, and no product links | `KitBench.tsx` |
| UX-18 | **The run log omits tyre load variation.** It shows lowest tyre load, which was 0% in all three sweep runs. | Priya | 2 | Variation is in the CSV only | `RunLog.tsx` |
| UX-19 | **A car resting on its bump stops starts out of balance**, so it rises on a flat road and "One bump" never settles. | Priya | 2 | 86 lowered 20 mm rises 7.5 / 9.2 mm | Solver start state |
| UX-20 | **Definition lists are marked up incorrectly** for screen readers. | All | 1 | axe-core: 1 on Bench, 9 on Kits, rated serious by the tool. No other automated WCAG A or AA failures; manual checks not done | `Numbers.tsx:142`, `KitBench.tsx:205` |

## 8. Recommendations

Effort is relative: S, M or L.

### Now: make the answers trustworthy

| # | Change | Fixes | Effort | Done when |
| --- | --- | --- | --- | --- |
| 1 | Lead with the worst consequence and the change from stock | UX-01 | M | Lowering the 86 by 25 mm visibly worsens the headline and names the bump stops as the reason |
| 2 | Pair each mode with its road, and warn when they differ | UX-04 | S | Selecting Track runs the circuit; a manual override is labelled on the result and in the run log |
| 3 | Add "Keep my dampers" and make it the default for spring edits | UX-03 | M | Changing a spring holds damping force and moves ζ; the user can opt to re-valve |
| 4 | Make baselines and fixes consistent | UX-02, UX-11 | L | A test covers all six combinations: each ends in a pass, or says plainly that the target can't be reached and why. No two fixes set the same part to different values |
| 5 | Only report a peak that is a real local maximum | UX-10 | S | "No distinct peak" is shown when the highest value sits at the edge of the range |

### Next: answer the buying question

| # | Change | Fixes | Effort | Done when |
| --- | --- | --- | --- | --- |
| 6 | Opening choice of car and goal: *Looks and feel*, *Road and track*, *Tune in detail* | UX-05, UX-13 | M | Jess reaches a plain result without meeting ζ; Priya can skip it and isn't asked again |
| 7 | Plain-language result: comfort, control, travel left, compared with stock | UX-07 | M | Each line has one sentence and a "Show the numbers" link |
| 8 | Add lowering springs and spring-and-damper packages for the 86 | UX-06 | M | At least three sourced options, with estimated values marked |
| 9 | Compare up to three kits, with road and track scores together | UX-08 | M | Marcus gets the table in 5.2 without leaving Kits |
| 10 | Mark estimated data, and add cost and legal notes | UX-12, UX-17 | S | Estimates are labelled; the legal note links to the state authority and is checked first |

### Later: deepen the lab

| # | Change | Fixes | Effort | Done when |
| --- | --- | --- | --- | --- |
| 11 | One-variable sweep with a sensitivity chart | UX-14, UX-18 | M | The sweep in 5.3 takes one action and shows tyre load variation |
| 12 | Share link and setup import | UX-16 | S | A link reproduces the setup, road, speed and mode |
| 13 | Separate bump and rebound, valving per axle, editable motion ratio | UX-15 | L | A measured damper curve or ratio can be entered |
| 14 | Roll stiffness and anti-roll bars | UX-09 | L | Specified and validated in `PHYSICS_SPEC.md` first |
| 15 | Start from a balanced ride height; fix list markup | UX-19, UX-20 | S | No drift on a flat road; axe-core reports no failures |

**Design principle: one engine, two depths.** NN/g finds that showing a few important options first and the rest on request improves learnability, efficiency and error rate, and warns that more than two levels usually hurts [R12]. So use a plain result with the full bench one step behind it, not three separate apps.

### Proposed user stories

These are proposals and have not been added to `USER_STORIES.md` or GitHub.

- **Start from a goal.** As a new owner, I want to choose my car and what I want from it, so that I see options I can understand.
- **See what lowering costs.** As a new owner, I want to see in plain words what gets worse when I lower my car, so that I don't buy something I'll regret.
- **Compare road and track together.** As a dual-use driver, I want up to three kits side by side with both scores, so that I can choose my compromise.
- **Change one thing.** As an experienced tuner, I want spring changes to leave my dampers alone, so that I can trust what caused the result.
- **Sweep a variable.** As an experienced tuner, I want to run a range of spring rates in one action, so that I can plan a test day.

## 9. Test it with real people

Recruit about five people per persona and adjust these personas to what you learn. Ask them to think aloud, and don't explain any terms.

| Persona | Task | Target |
| --- | --- | --- |
| Jess | "You want your 86 lower. Decide what to do." | 4 of 5 can name a downside of lowering, unprompted, within 5 minutes |
| Marcus | "Pick one kit for commuting and three track days a year." | 4 of 5 explain their choice using both road and track results |
| Priya | "Find out whether 1 kg/mm stiffer helps." | 4 of 5 correctly say what changed and what stayed fixed |

**Questions only owners can answer**

- Would Jess use a simulator at all, or only arrive by a shared link?
- Do 86 owners in Australia choose springs first, as the mostly overseas threads suggest?
- Does Marcus trust a score, or want the reasoning first?
- What logged data could Priya share to check the model?

## 10. Sources

**Read in full**

| ID | Source | Date |
| --- | --- | --- |
| R1 | [FRS/BRZ daily suspension?](https://grassrootsmotorsports.com/forum/grm/frsbrz-daily-suspension/184410/page1/), Grassroots Motorsports (GRM) | Jun 2021 |
| R2 | [I'll never put coilovers on a daily driver again](https://grassrootsmotorsports.com/forum/grm/ill-never-put-coilovers-on-a-daily-driver-again-de/142884/page1/), GRM, page 1 (other cars) | Sep 2018 |
| R3 | [What to do first? (BRZ content)](https://grassrootsmotorsports.com/forum/grm/what-to-do-first-brz-content/96411/page1/), GRM, page 1 | Dec 2014 |
| R4 | [New (to me) FT-86 Track Prep Help!](https://grassrootsmotorsports.com/forum/grm/new-to-me-ft-86-track-prep-help/130237/page1/), GRM, page 1 | Jun 2017 |
| R5 | [Coil-overs vs upgraded struts/springs?](https://grassrootsmotorsports.com/forum/grm/coil-overs-vs-upgraded-strutssprings/136821/page1/), GRM, page 1 (Mazda) | Feb 2018 |
| R6 | [KW suspension help](https://grassrootsmotorsports.com/forum/grm/kw-suspension-help/185100/page1/), GRM (Mazda MX-5) | Jul 2021 |
| R7 | [Toyota 86 set up](https://www.hpacademy.com/forum/suspension-tuning-and-optimization/show/toyota-86-set-up/), HP Academy | Undated |
| R8 | [More contact patch grip = More spring rate?](https://www.hpacademy.com/forum/suspension-tuning-and-optimization/show/more-contact-patch-grip-more-spring-rate/), HP Academy (BRZ) | About Mar 2023 |
| R9 | [Spring Frequency](https://grassrootsmotorsports.com/forum/grm/spring-frequency/151356/page1/), GRM, page 1 | Feb 2019 |
| R10 | [Is it legal to lower your car in Australia?](https://www.carexpert.com.au/car-news/is-it-legal-to-lower-your-car-in-australia), CarExpert | Jul 2023 |
| R11 | [3 Complex-App User Types](https://www.nngroup.com/articles/complex-apps-users/), Nielsen Norman Group (NN/g) | Jun 2025 |
| R12 | [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/), NN/g | Dec 2006 |

**Search summary only** (open these by hand before relying on them)

| ID | Thread | Theme |
| --- | --- | --- |
| S1 | [FT86Club 16660](https://www.ft86club.com/forums/showthread.php?t=16660) | Newcomer: springs or coilovers |
| S2 | [FT86Club 149185](https://www.ft86club.com/forums/showthread.php?t=149185) | Springs or coilovers for a 1-inch drop |
| S3 | [FT86Club 128689](https://www.ft86club.com/forums/showthread.php?t=128689) | Springs too low for stock struts |
| S4 | [FT86Club 137076](https://www.ft86club.com/forums/showthread.php?t=137076) | Confusion over coilover spring rates |
| S5 | [G87 Bimmerpost 2174012](https://g87.bimmerpost.com/forums/showthread.php?t=2174012) | Street and track coilover options |
| S6 | [G87 Bimmerpost 2202566](https://g87.bimmerpost.com/forums/showthread.php?t=2202566) | Height-adjustable springs or stay stock |
| S7 | [G87 Bimmerpost 2207611](https://g87.bimmerpost.com/forums/showthread.php?t=2207611) | Suspension upgrade advice |
| S8 | [G87 Bimmerpost 2155566](https://g87.bimmerpost.com/forums/showthread.php?t=2155566) | Track drivers and spring rates |
