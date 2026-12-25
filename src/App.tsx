import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { ClipboardPlus, Crosshair, Pause, Play, RotateCcw, Undo2 } from 'lucide-react'
import { Start, Drop, Outcome } from './components/Guide'
import Share, { FromLink } from './components/Share'
import type { Snapshot } from './state/share'
import SpringSweep from './components/SpringSweep'
import RollSheet, { CamberSheet } from './components/RollSheet'
import BenchScene from './components/BenchScene'
import CarPicker from './components/CarPicker'
import CornerRig from './components/CornerRig'
import DataLog from './components/DataLog'
import { DamperPanel, FrequencyPanel, ImpulsePanel, TravelPanel } from './components/Instruments'
import Numbers from './components/Numbers'
import TargetSheet from './components/TargetSheet'
import { bodyFor, kitsFor, modes, platforms, roads } from './data'
import { Playback } from './lib/playback'
import { summarise } from './physics/analysis'
import { impulse } from './physics/impulse'
import { advise, baseline, evaluate, type Fix, type Rating } from './physics/modeEvaluator'
import { SWEEP, sweepHz } from './physics/rig'
import {
  loadBench,
  setupSchema,
  paired,
  overridden,
  testedBaseline,
  loadRuns,
  oem,
  resultOf,
  runTest,
  saveBench,
  saveRuns,
  TESTS,
  type Bench,
  type Car,
  type Run,
} from './state/bench'
import { changeLayout, defaults, keepDampers, fitKit, kitTitle, type Setup } from './state/setup'
import type { Platform } from './types'

const KitBench = lazy(() => import('./components/KitBench'))
const RunLog = lazy(() => import('./components/RunLog'))
const SetupSheet = lazy(() => import('./components/SetupSheet'))
const pulse = roads.find((road) => road.id === 'optimumg-impulse')!
const PAGES = [
  ['bench', 'Bench'],
  ['kits', 'Kits'],
  ['runs', 'Run log'],
] as const
const TABS = [
  ['log', 'Data log'],
  ['travel', 'Travel'],
  ['damper', 'Dampers'],
  ['frequency', 'Frequency'],
  ['impulse', 'One bump'],
] as const
type Page = (typeof PAGES)[number][0]
type Tab = (typeof TABS)[number][0]
type Undo = Pick<Bench, 'platformId' | 'cars'> & Partial<Bench>

// Parse into schema order so persisted objects compare like fresh setups.
const same = (a: Setup, b: Setup) =>
  a === b || JSON.stringify(setupSchema.parse(a)) === JSON.stringify(setupSchema.parse(b))

function Segments<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: T
  options: (readonly [T, string])[]
  disabled?: boolean
  onChange: (value: T) => void
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export default function App() {
  const [bench, setBench] = useState(loadBench)
  const [lists, setLists] = useState<Record<string, string[]>>({})
  const [runs, setRuns] = useState(loadRuns)
  const [page, setPage] = useState<Page>(bench.goal === 'compare' ? 'kits' : 'bench')
  const [tab, setTab] = useState<Tab>('log')
  const [undo, setUndo] = useState<Undo[]>([])
  const [notice, setNote] = useState<{ text: string; undo?: () => void } | null>(null)
  const setNotice = (text: string, undo?: () => void) => setNote({ text, undo })
  const [playback] = useState(() => new Playback())
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [slow, setSlow] = useState(false)
  const lastEdit = useRef(0)

  const start = page === 'bench' && !bench.goal
  const simple = bench.goal === 'simple'
  const hold = bench.hold ?? true
  const platform = platforms.find((p) => p.id === bench.platformId)!
  const kits = useMemo(() => kitsFor(platform.id), [platform.id])
  const body = bodyFor(platform.id)
  const car = bench.cars[platform.id]!
  const mode = modes.find((m) => m.id === bench.modeId)!
  const test = TESTS.find((t) => t.id === bench.testId)!
  const paint = bench.paints[platform.id] ?? body.paints[0]!.hex
  const patch = useCallback((change: Partial<Bench>) => setBench((b) => ({ ...b, ...change })), [])

  useEffect(() => {
    const id = window.setTimeout(() => saveBench(bench), 300)
    return () => window.clearTimeout(id)
  }, [bench])
  useEffect(() => saveRuns(runs), [runs])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNote(null), notice.undo ? 9000 : 4500)
    return () => window.clearTimeout(id)
  }, [notice])

  /** Every change to a car goes through here, so undo covers all of them. A slider drag is one step. */
  function edit(
    change: Partial<Car>,
    on: Platform = platform,
    drag = false,
    conditions?: Partial<Bench>,
  ) {
    const now = performance.now()
    if (!drag || !lastEdit.current || now - lastEdit.current > 700) {
      const step: Undo = {
        ...(conditions
          ? {
              testId: bench.testId,
              modeId: bench.modeId,
              speedKmh: bench.speedKmh,
              amplitudeMm: bench.amplitudeMm,
              hold,
            }
          : {}),
        platformId: bench.platformId,
        cars: bench.cars,
      }
      setUndo((steps) => [...steps.slice(-49), step])
    }
    lastEdit.current = drag ? now : 0
    patch({
      ...conditions,
      platformId: on.id,
      cars: { ...bench.cars, [on.id]: { ...bench.cars[on.id]!, ...change } },
    })
  }
  const tune = (setup: Setup) =>
    edit({ setup: hold ? keepDampers(car.setup, setup) : setup }, platform, true)
  function loadSnapshot({ platformId, setup, modeId, testId, speedKmh, amplitudeMm, hold }: Snapshot) {
    edit(
      { setup, loaded: null },
      platforms.find((p) => p.id === platformId),
      false,
      { modeId, testId, speedKmh, amplitudeMm, hold, goal: 'detail' },
    )
    go('bench')
    setNotice('Setup and test loaded. Use Undo to restore the previous car.')
  }
  const refer = (name: string, setup: Setup, on?: Platform) => {
    edit({ reference: { name, setup } }, on)
    setNotice(`${name} is now the reference.`)
  }

  // Heavy work follows the controls at lower priority so the sliders never stick.
  const input = useMemo(
    () => ({
      platform,
      setup: car.setup,
      reference: car.reference,
      test,
      speed: bench.speedKmh,
      amplitude: bench.amplitudeMm,
      mode,
    }),
    [platform, car.setup, car.reference, test, bench.speedKmh, bench.amplitudeMm, mode],
  )
  const shown = useDeferredValue(input)
  const floor = shown.mode.targets.minSafeEffectiveZeta
  const frames = useMemo(
    () => runTest(shown.setup, shown.test, shown.speed, shown.amplitude, floor),
    [shown.setup, shown.test, shown.speed, shown.amplitude, floor],
  )
  const summary = useMemo(() => summarise(shown.setup, frames), [shown.setup, frames])
  // Run separately from the live setup, so tuning the car doesn't repeat the reference run.
  const refRun = useMemo(() => {
    const ref = shown.reference
    if (!ref) return null
    const refFrames = runTest(ref.setup, shown.test, shown.speed, shown.amplitude, floor)
    return { ...ref, frames: refFrames, summary: summarise(ref.setup, refFrames) }
  }, [shown.reference, shown.test, shown.speed, shown.amplitude, floor])
  const reference = refRun && !same(refRun.setup, shown.setup) ? refRun : null
  const factory = useMemo(() => defaults(shown.platform), [shown.platform])
  const stockRun = useMemo(() => {
    if (refRun && same(refRun.setup, factory)) return refRun.summary
    return summarise(factory, runTest(factory, shown.test, shown.speed, shown.amplitude, floor))
  }, [factory, refRun, shown.test, shown.speed, shown.amplitude, floor])
  const override = overridden(shown.mode, shown.test, shown.speed)
  const context =
    shown.mode.name +
    ' · ' +
    shown.test.name +
    ' · ' +
    (shown.test.kind === 'road' ? shown.speed + ' km/h' : '±' + shown.amplitude + ' mm')
  const ratings = useMemo(
    () => evaluate(shown.setup, shown.mode, frames),
    [shown.setup, shown.mode, frames],
  )
  const fixes = useMemo(() => {
    const found = new Map<Rating['id'], Fix>()
    for (const rating of ratings) {
      if (rating.status === 'pass') continue
      const fix = advise(shown.platform, shown.setup, shown.mode, rating, hold)
      if (fix) found.set(rating.id, fix)
    }
    return found
  }, [ratings, shown.platform, shown.setup, shown.mode, hold])
  const response = useMemo(
    () => (tab === 'impulse' ? impulse(shown.setup, pulse, shown.speed) : null),
    [tab, shown.setup, shown.speed],
  )
  const refResponse = useMemo(
    () =>
      tab === 'impulse' && reference
        ? { name: reference.name, value: impulse(reference.setup, pulse, shown.speed) }
        : null,
    [tab, reference, shown.speed],
  )
  const refSetup = useMemo(
    () => reference && { name: reference.name, value: reference.setup },
    [reference],
  )

  useEffect(
    () => playback.load(frames, `${shown.platform.id} ${shown.test.id}`),
    [playback, frames, shown.platform, shown.test],
  )
  useEffect(() => {
    playback.rate = slow ? 0.25 : 1
  }, [playback, slow])
  useEffect(() => {
    playback.setPlaying(playing && page === 'bench')
    return () => playback.setPlaying(false)
  }, [playback, playing, page])
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement
      if (
        event.code !== 'Space' ||
        page !== 'bench' ||
        at.closest('input, select, button, summary, textarea')
      )
        return
      event.preventDefault()
      setPlaying((p) => !p)
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [page])

  const road = shown.test.kind === 'road' ? shown.test.road : null
  const duration = frames[frames.length - 1]!.t
  const xAt = useCallback(
    (t: number) => (road ? `${((shown.speed / 3.6) * t).toFixed(1)} m` : `${sweepHz(t).toFixed(2)} Hz`),
    [road, shown.speed],
  )
  const xTicks = useMemo(() => {
    if (road) {
      const step = road.lengthM > 90 ? 20 : 10
      return Array.from({ length: Math.floor(road.lengthM / step) + 1 }, (_, i) => ({
        t: Math.min(duration, (i * step * 3.6) / shown.speed),
        label: `${i * step}`,
      }))
    }
    return [0.5, 1, 2, 3, 5, 10, 20].map((hz) => ({
      t: (SWEEP.seconds * Math.log(hz / SWEEP.fromHz)) / Math.log(SWEEP.toHz / SWEEP.fromHz),
      label: `${hz}`,
    }))
  }, [road, shown.speed, duration])

  const { setup, loaded } = car
  const stock = useMemo(() => defaults(platform), [platform])
  const badge = loaded
    ? `${same(loaded.setup, setup) ? '' : 'Modified from '}${loaded.name}`
    : same(setup, stock)
      ? 'Stock setup'
      : 'Your own setup'
  const refKind = !car.reference
    ? 'none'
    : car.reference.name === 'OEM' && same(car.reference.setup, stock)
      ? 'oem'
      : 'custom'

  function logRun(sweep?: Pick<Run, 'setup' | 'result'>[]) {
    const number =
      runs.reduce((top, r) => Math.max(top, Number(/^Run (\d+)/.exec(r.name)?.[1] ?? 0)), 0) + 1
    const at =
      shown.test.kind === 'road'
        ? `${shown.test.name}, ${shown.speed} km/h`
        : `${shown.test.name}, ±${shown.amplitude} mm`
    const batch = sweep ?? [
      { setup: shown.setup, result: resultOf(shown.setup, shown.mode, frames, summary) },
    ]
    const added: Run[] = batch.map(({ setup, result }, i) => ({
      id: crypto.randomUUID?.() ?? `${Date.now()}-${number + i}`,
      at: new Date().toISOString(),
      name: `Run ${number + i}: ${sweep ? `Sweep ${setup.front.spring.toFixed(1)} / ${setup.rear.spring.toFixed(1)} N/mm · ${hold ? 'fixed damper' : 'fixed ζ'}` : badge}`.slice(
        0,
        80,
      ),
      platformId: shown.platform.id,
      setup,
      test: at,
      override,
      hold,
      conditions: {
        modeId: shown.mode.id,
        testId: shown.test.id,
        speedKmh: shown.speed,
        amplitudeMm: shown.amplitude,
      },
      mode: shown.mode.name,
      result,
    }))
    setRuns([...added, ...runs].slice(0, 100))
    setNotice(sweep ? `Logged ${added.length} spring tests.` : `Logged ${added[0].name}.`)
  }

  function tabKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = TABS[(TABS.findIndex(([id]) => id === tab) + step + TABS.length) % TABS.length]![0]
    setTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  function go(next: Page) {
    if (!bench.goal && next !== 'bench') patch({ goal: 'detail' })
    if (next === 'bench' && bench.goal === 'compare') patch({ goal: 'detail' })
    setPage(next)
    window.scrollTo(0, 0)
  }

  const speedRange = test.kind === 'road' ? test.road.speedRangeKmh : null
  const slider = speedRange
    ? {
        label: 'Speed',
        unit: 'km/h',
        value: bench.speedKmh,
        min: speedRange.min,
        max: speedRange.max,
        set: (speedKmh: number) => patch({ speedKmh }),
      }
    : {
        label: 'Post travel',
        unit: 'mm',
        value: bench.amplitudeMm,
        min: 2,
        max: 40,
        set: (amplitudeMm: number) => patch({ amplitudeMm }),
      }
  const view = road ? bench.view : 'rig'
  const rearLayout =
    platform.rearSuspensionLayouts.find((l) => l.id === shown.setup.layout) ??
    platform.rearSuspensionLayouts[0]!

  return (
    <>
      <header className="mast">
        <h1>Suspension Dynamics Lab</h1>
        <CarPicker
          platform={platform}
          paints={bench.paints}
          onPick={(p) => patch({ platformId: p.id })}
        />
        <nav aria-label="Pages">
          {PAGES.map(([id, text]) => (
            <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
              {text}
              {id === 'runs' && runs.length > 0 && <small>{runs.length}</small>}
            </button>
          ))}
        </nav>
      </header>

      <main>
        <Suspense fallback={<p role="status">Loading lab…</p>}>
          <FromLink load={loadSnapshot} />
          {page === 'bench' && (
            <>
              {!start && (
                <>
                  <div className="bench-tools tools">
                    <Segments
                      label="Bench depth"
                      value={simple ? 'simple' : 'detail'}
                      options={[
                        ['simple', 'Looks and feel'],
                        ['detail', 'Tune in detail'],
                      ]}
                      onChange={(goal) => patch({ goal })}
                    />
                    <Segments
                      label="Driving mode"
                      value={mode.id}
                      options={modes.map((m) => [m.id, m.name])}
                      onChange={(id) => patch(paired(modes.find((m) => m.id === id)!))}
                    />
                    {override && (
                      <button onClick={() => patch(paired(mode))}>Restore {mode.name} test</button>
                    )}
                    <Share bench={bench} load={loadSnapshot} notify={setNotice} />
                  </div>
                </>
              )}
              {!start && !simple && (
                <nav className="jump-nav" aria-label="Bench sections">
                  <a href="#result">Result</a>
                  <a href="#sheet-title">Setup</a>
                  <a href="#plots">Plots</a>
                  <a href="#sweep">Sweep</a>
                  <a href="#targets-title">Targets</a>
                </nav>
              )}
              <section
                id="result"
                className={start ? 'welcome bay' : simple ? 'simple bay' : 'bay'}
                aria-label="Test bay"
              >
                {start ? (
                  <Start
                    choose={(goal) => {
                      patch({
                        goal,
                        ...(goal === 'simple' ? paired(modes.find((m) => m.id === 'fast-road')!) : {}),
                      })
                      setPage(goal === 'compare' ? 'kits' : 'bench')
                    }}
                  />
                ) : (
                  <div className="answers">
                    {simple && (
                      <Drop setup={setup} max={platform.sliderBounds.loweringDropMm.max} change={tune} />
                    )}
                    <Outcome
                      estimated={!!loaded && kits.some((k) => kitTitle(k) === loaded.name)}
                      run={summary}
                      setup={shown.setup}
                      stock={stockRun}
                      original={same(shown.setup, factory)}
                      context={context}
                      override={override}
                    />
                  </div>
                )}
                {!start && (
                  <div className="job">
                    <p className="badge">{badge}</p>
                    {!simple && (
                      <>
                        {platform.rearSuspensionLayouts.length > 1 && (
                          <label>
                            <span>Rear layout</span>
                            <select
                              value={setup.layout}
                              onChange={(e) => tune(changeLayout(platform, setup, e.target.value))}
                            >
                              {platform.rearSuspensionLayouts.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label>
                          <span>Compare with</span>
                          <select
                            value={refKind}
                            onChange={(e) =>
                              edit({ reference: e.target.value === 'oem' ? oem(platform) : null })
                            }
                          >
                            <option value="oem">OEM</option>
                            {refKind === 'custom' && (
                              <option value="custom">{car.reference!.name}</option>
                            )}
                            <option value="none">Nothing</option>
                          </select>
                        </label>
                        <button onClick={() => refer(badge, setup)}>
                          <Crosshair /> Pin as reference
                        </button>
                      </>
                    )}
                    <div className="end">
                      <button
                        disabled={!undo.length}
                        onClick={() => {
                          patch(undo[undo.length - 1]!)
                          setUndo(undo.slice(0, -1))
                        }}
                      >
                        <Undo2 /> Undo
                      </button>
                      <button
                        disabled={same(setup, stock)}
                        onClick={() => edit({ setup: stock, loaded: null })}
                      >
                        <RotateCcw /> Back to stock
                      </button>
                      {simple ? (
                        <>
                          <button onClick={() => patch({ goal: 'detail' })}>Show the numbers</button>
                          <button className="primary" onClick={() => go('kits')}>
                            Compare kits
                          </button>
                        </>
                      ) : (
                        <button className="primary" disabled={input !== shown} onClick={() => logRun()}>
                          <ClipboardPlus /> Log this run
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="stage">
                  {!start && !simple && (
                    <CornerRig
                      side="rear"
                      setup={shown.setup}
                      playback={playback}
                      run={summary.rear}
                      architecture={rearLayout.architecture}
                    />
                  )}
                  <div className="window">
                    <BenchScene
                      platform={shown.platform}
                      body={bodyFor(shown.platform.id)}
                      setup={shown.setup}
                      playback={playback}
                      paint={paint}
                      road={road}
                      speedKmh={shown.speed}
                      view={view}
                      xray={bench.xray}
                      motion={bench.motion}
                    />
                    <div className="paints" role="group" aria-label="Paint">
                      {body.paints.map((p) => (
                        <button
                          key={p.hex}
                          aria-label={p.name}
                          title={p.name}
                          aria-pressed={paint === p.hex}
                          style={{ '--paint': p.hex } as CSSProperties}
                          onClick={() => patch({ paints: { ...bench.paints, [platform.id]: p.hex } })}
                        />
                      ))}
                    </div>
                  </div>
                  {!start && !simple && (
                    <CornerRig
                      side="front"
                      setup={shown.setup}
                      playback={playback}
                      run={summary.front}
                      architecture={shown.platform.frontSuspension.architecture}
                    />
                  )}
                </div>

                <div className="transport">
                  <button
                    className="play"
                    aria-label={playing ? 'Pause' : 'Play'}
                    title="Space"
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </button>
                  {!start && (
                    <>
                      <label className="test">
                        <span>Test</span>
                        <select
                          aria-label="Test"
                          value={test.id}
                          onChange={(e) => {
                            const next = TESTS.find((t) => t.id === e.target.value)!
                            patch({
                              testId: next.id,
                              ...(next.kind === 'road' ? { speedKmh: next.road.defaultSpeedKmh } : {}),
                            })
                          }}
                        >
                          <optgroup label="Road">
                            {TESTS.filter((t) => t.kind === 'road').map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Rig">
                            {TESTS.filter((t) => t.kind === 'sweep').map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>
                      <label className="throttle">
                        <span>{slider.label}</span>
                        <input
                          type="range"
                          min={slider.min}
                          max={slider.max}
                          value={slider.value}
                          style={
                            {
                              '--at': `${(100 * (slider.value - slider.min)) / (slider.max - slider.min)}%`,
                            } as CSSProperties
                          }
                          onChange={(e) => slider.set(e.target.valueAsNumber)}
                        />
                        <b>
                          {slider.value} <small>{slider.unit}</small>
                        </b>
                      </label>
                      <Segments
                        label="View"
                        value={view}
                        disabled={!road}
                        options={[
                          ['road', 'Road'],
                          ['rig', 'Rig'],
                        ]}
                        onChange={(next) => patch({ view: next })}
                      />
                      <Segments
                        label="Body panels"
                        value={bench.xray ? 'x' : 'body'}
                        options={[
                          ['body', 'Panels on'],
                          ['x', 'X-ray'],
                        ]}
                        onChange={(next) => patch({ xray: next === 'x' })}
                      />
                      <Segments
                        label="Drawn movement"
                        value={bench.motion}
                        options={[
                          [1, 'True movement'],
                          [3, '×3'],
                        ]}
                        onChange={(motion) => patch({ motion })}
                      />
                      <Segments
                        label="Playback speed"
                        value={slow ? 'slow' : 'real'}
                        options={[
                          ['real', 'Real time'],
                          ['slow', '¼ speed'],
                        ]}
                        onChange={(next) => setSlow(next === 'slow')}
                      />
                    </>
                  )}
                  {start && (
                    <span>
                      {platform.model} · {test.name}
                    </span>
                  )}
                </div>
              </section>

              {!start && !simple && (
                <div className="desk">
                  <SetupSheet
                    platform={platform}
                    setup={setup}
                    reference={car.reference?.setup ?? null}
                    hold={hold}
                    onHold={(hold) => patch({ hold })}
                    onChange={tune}
                  />
                  <div className="middle">
                    <section id="plots" className="panel instruments" aria-label="Instruments">
                      <div className="tabs" role="tablist" aria-label="Instruments" onKeyDown={tabKey}>
                        {TABS.map(([id, text]) => (
                          <button
                            key={id}
                            id={`tab-${id}`}
                            role="tab"
                            aria-selected={tab === id}
                            aria-controls="instrument"
                            tabIndex={tab === id ? 0 : -1}
                            onClick={() => setTab(id)}
                          >
                            {text}
                          </button>
                        ))}
                      </div>
                      <div id="instrument" role="tabpanel" aria-labelledby={`tab-${tab}`}>
                        {tab === 'log' && (
                          <DataLog
                            frames={frames}
                            setup={shown.setup}
                            reference={reference}
                            playback={playback}
                            xLabel={road ? 'Distance, m' : 'Sweep, Hz'}
                            xTicks={xTicks}
                            xAt={xAt}
                            zetaFloor={floor}
                            fileName={`${shown.platform.id}-${shown.test.id}`}
                          />
                        )}
                        {tab === 'travel' && (
                          <TravelPanel
                            setup={shown.setup}
                            summary={summary}
                            playback={playback}
                            reference={refSetup}
                          />
                        )}
                        {tab === 'damper' && (
                          <DamperPanel setup={shown.setup} summary={summary} reference={refSetup} />
                        )}
                        {tab === 'frequency' && (
                          <FrequencyPanel setup={shown.setup} reference={refSetup} />
                        )}
                        {tab === 'impulse' && response && (
                          <ImpulsePanel
                            response={response}
                            reference={refResponse}
                            speedKmh={shown.speed}
                          />
                        )}
                      </div>
                    </section>
                    <SpringSweep
                      key={JSON.stringify([shown.setup, context, hold])}
                      platform={shown.platform}
                      setup={shown.setup}
                      test={shown.test}
                      mode={shown.mode}
                      speed={shown.speed}
                      amplitude={shown.amplitude}
                      hold={hold}
                      log={logRun}
                      apply={(setup) => edit({ setup })}
                    />
                    <RollSheet key={'roll-' + shown.platform.id} setup={shown.setup} />
                    <CamberSheet key={'camber-' + shown.platform.id} summary={summary} />
                    <Numbers setup={shown.setup} summary={summary} reference={reference} />
                  </div>
                  <TargetSheet
                    mode={shown.mode}
                    ratings={ratings}
                    fixes={fixes}
                    override={override}
                    fitted={!!loaded}
                    setup={shown.setup}
                    atBaseline={same(shown.setup, baseline(shown.platform, shown.setup, shown.mode))}
                    onFix={(fix) => edit({ setup: fix.next })}
                    onBaseline={() => {
                      const next = testedBaseline(
                        platform,
                        setup,
                        mode,
                        test,
                        bench.speedKmh,
                        bench.amplitudeMm,
                      )
                      edit({ setup: next })
                      setNotice(`${mode.name} baseline loaded.`)
                    }}
                  />
                </div>
              )}
            </>
          )}

          {page === 'kits' && (
            <KitBench
              key={platform.id}
              platform={platform}
              setup={setup}
              kits={kits}
              simple={simple}
              selected={lists[platform.id] ?? []}
              select={(ids) => setLists({ ...lists, [platform.id]: ids })}
              changeMode={(m) => patch(paired(m))}
              mode={mode}
              test={test}
              speedKmh={bench.speedKmh}
              amplitudeMm={bench.amplitudeMm}
              onLoad={(kit) => {
                const name = kitTitle(kit)
                const next = fitKit(platform, setup, kit)
                edit({ setup: next, loaded: { name, setup: next } })
                setNotice(`${name} fitted.`)
                go('bench')
              }}
              onReference={(kit) => refer(kitTitle(kit), fitKit(platform, setup, kit))}
            />
          )}

          {page === 'runs' && (
            <RunLog
              runs={runs}
              onLoad={(run) => {
                edit(
                  { setup: run.setup, loaded: { name: run.name, setup: run.setup } },
                  platforms.find((p) => p.id === run.platformId),
                  false,
                  run.conditions && { ...run.conditions, hold: run.hold ?? true },
                )
                setNotice(`${run.name} is on the car.`)
                go('bench')
              }}
              onReference={(run) => {
                refer(
                  run.name,
                  run.setup,
                  platforms.find((p) => p.id === run.platformId),
                )
                go('bench')
              }}
              onRename={(id, name) => setRuns(runs.map((r) => (r.id === id ? { ...r, name } : r)))}
              onDelete={(id) => {
                const gone = runs.find((r) => r.id === id)!
                setRuns(runs.filter((r) => r.id !== id))
                setNotice(`Deleted ${gone.name}.`, () =>
                  setRuns((now) => [...now, gone].sort((a, b) => b.at.localeCompare(a.at))),
                )
              }}
            />
          )}
        </Suspense>
      </main>
      <footer>
        <details className="glossary">
          <summary>How to read the lab</summary>
          <p>
            <b>Stock / OEM</b> means the factory setup. The headline compares it on the same test, even
            if you pin another reference for the charts.
          </p>
          <p>
            <b>Ride frequency</b> is how quickly the body oscillates on each axle in cycles per second
            (Hz). <b>Pitch</b> is nose-up or nose-down motion.
          </p>
          <p>
            <b>Damping ratio (ζ)</b> measures resistance to bouncing relative to critical damping.
            Stiffer springs lower ζ for unchanged dampers. <b>EDC</b> is electronic damper control.
          </p>
          <p>
            <b>Free travel</b> is the wheel movement available before the stop engages. Packers fill part
            of the gap. <b>Tyre load variation</b> compares changing wheel loads with static weight.
          </p>
        </details>
        <p>
          A 4-DOF half-car model (sprung heave/pitch plus front and rear unsprung masses, unilateral tyre
          contact, and digressive damper valving). Roll stiffness and camber are separate worksheet
          estimates. The simulation excludes roll, camber and lateral grip, so confirm changes on the
          real car.
        </p>
        <p>
          {platform.displayName} drawn to scale from photos by{' '}
          {body.credits.map((c, i) => (
            <span key={c.photoUrl}>
              {i > 0 && ' and '}
              <a href={c.photoUrl}>{c.author}</a> (<a href={c.licenceUrl}>{c.licence}</a>)
            </span>
          ))}
          .
        </p>
      </footer>
      <div className="notice" role="status">
        {notice && (
          <p>
            {notice.text}
            {notice.undo && (
              <button
                onClick={() => {
                  notice.undo?.()
                  setNote(null)
                }}
              >
                Undo
              </button>
            )}
          </p>
        )}
      </div>
    </>
  )
}
