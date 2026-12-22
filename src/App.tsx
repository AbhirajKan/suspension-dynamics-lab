import { useMemo, useState } from 'react'
import {
  Activity,
  Boxes,
  ChevronRight,
  Gauge,
  Pause,
  Play,
  Route,
  SlidersHorizontal,
} from 'lucide-react'
import { kitsFor, modes, platforms, roads } from './data'
import { defaults, changeLayout, loadKit, type Setup } from './state/setup'
import { baseline, evaluate } from './physics/modeEvaluator'
import { simulate } from './physics/solver2dof'
import { impulse } from './physics/impulse'
import PlatformBar from './components/PlatformBar'
import TuningControls from './components/TuningControls'
import MetricsPanel from './components/MetricsPanel'
import SimCanvas2DOF from './components/SimCanvas2DOF'
import ImpulseChart from './components/ImpulseChart'
import KitScanner from './components/KitScanner'
import type { Platform } from './types'

const loops = roads.filter((road) => road.category === 'road-loop')
const pulse = roads.find((road) => road.id === 'optimumg-impulse')!
const initialMode = modes.find((mode) => mode.id === 'fast-road')!
const initialRoad = loops.find((road) => road.id === initialMode.defaultRoadProfileId)!

export default function App() {
  const [platform, setPlatform] = useState(platforms[0])
  const [setup, setSetup] = useState(() => defaults(platform))
  const [loaded, setLoaded] = useState<{ name: string; snapshot: Setup } | null>(null)
  const [scanner, setScanner] = useState(false)
  const [mode, setMode] = useState(initialMode)
  const [road, setRoad] = useState(initialRoad)
  const [speed, setSpeed] = useState(() =>
    Math.min(
      initialRoad.speedRangeKmh.max,
      Math.max(initialRoad.speedRangeKmh.min, initialMode.referenceSpeedKmh),
    ),
  )
  const [playing, setPlaying] = useState(true)
  const frames = useMemo(
    () => simulate(setup, road, speed, (road.lengthM * 3.6) / speed, mode.targets.minSafeEffectiveZeta),
    [setup, road, speed, mode],
  )
  const response = useMemo(() => impulse(setup, pulse, speed), [setup, speed])
  const ratings = useMemo(() => evaluate(setup, mode, frames), [setup, mode, frames])
  const status = ratings.some((r) => r.status === 'warning')
    ? 'warning'
    : ratings.some((r) => r.status === 'caution')
      ? 'caution'
      : 'pass'
  const modified = loaded && JSON.stringify(loaded.snapshot) !== JSON.stringify(setup)

  function reset(p: Platform) {
    setPlatform(p)
    setSetup(defaults(p))
    setLoaded(null)
  }

  return (
    <>
      <header className="mast">
        <div className="brand">
          <svg
            viewBox="0 0 36 36"
            width="35"
            height="35"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="18" cy="5" r="2.3" />
            <path d="M18 7.5V15" />
            <rect x="14" y="15" width="8" height="8" rx="1.5" />
            <path d="M11 11l7 3 -7 3 7 3" strokeWidth="1.8" opacity=".85" />
            <path d="M18 23v5" />
            <circle cx="18" cy="31" r="2.3" />
          </svg>
          <h1>
            Suspension Dynamics <span>Lab</span>
          </h1>
        </div>
        <nav>
          <button aria-pressed={!scanner} onClick={() => setScanner(false)}>
            <Activity /> Simulator
          </button>
          <button aria-pressed={scanner} onClick={() => setScanner(true)}>
            <Boxes /> Kit scanner
          </button>
        </nav>
        <span className="system">
          <i /> 2-DOF · 500 Hz
        </span>
      </header>
      <main className="workspace">
        <PlatformBar
          platform={platform}
          setup={setup}
          onPlatform={reset}
          onLayout={(id) => setSetup(changeLayout(platform, setup, id))}
          badge={
            loaded
              ? (modified ? 'Modified from ' : '') + loaded.name
              : JSON.stringify(setup) === JSON.stringify(defaults(platform))
                ? 'OEM defaults'
                : 'Manual setup'
          }
        />
        {scanner ? (
          <KitScanner
            key={platform.id}
            platform={platform}
            kits={kitsFor(platform.id)}
            onLoad={(kit) => {
              const snapshot = loadKit(platform, setup, kit)
              setSetup(snapshot)
              setLoaded({ name: kit.brand + ' ' + kit.kitName, snapshot })
              setScanner(false)
              window.scrollTo(0, 0)
            }}
          />
        ) : (
          <div className="dashboard">
            <aside className="settings">
              <TuningControls platform={platform} setup={setup} onChange={setSetup} />
              <section className="panel mode">
                <h2>
                  <Gauge />
                  Driving mode
                </h2>
                <div className="segments">
                  {modes.map((m) => (
                    <button key={m.id} aria-pressed={mode.id === m.id} onClick={() => setMode(m)}>
                      {m.name}
                    </button>
                  ))}
                </div>
                <p className={status}>
                  <b>{status}</b> {mode.feedbackCopy[`${status}Summary`]}
                </p>
                <button className="action" onClick={() => setSetup(baseline(platform, setup, mode))}>
                  <SlidersHorizontal /> Apply mode baseline
                </button>
                <details>
                  <summary>
                    Target breakdown <ChevronRight />
                  </summary>
                  {ratings.map((r) => (
                    <div className="rating" key={r.label}>
                      <b>{r.label}</b> <span className={r.status}>{r.status}</span>
                      <p>
                        {r.value} · Target {r.target}
                      </p>
                      {r.reason}
                    </div>
                  ))}
                </details>
              </section>
            </aside>
            <div className="simulation">
              <section className="road-panel">
                <div className="transport">
                  <button
                    className="play"
                    aria-label={playing ? 'Pause' : 'Play'}
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </button>
                  <Route />
                  <select
                    aria-label="Road profile"
                    value={road.id}
                    onChange={(e) => {
                      const next = loops.find((r) => r.id === e.target.value)!
                      setRoad(next)
                      setSpeed(next.defaultSpeedKmh)
                    }}
                  >
                    {loops.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <label>
                    <input
                      type="range"
                      style={
                        {
                          '--fill':
                            (100 * (speed - road.speedRangeKmh.min)) /
                              (road.speedRangeKmh.max - road.speedRangeKmh.min) +
                            '%',
                        } as React.CSSProperties
                      }
                      aria-label="Road speed"
                      min={road.speedRangeKmh.min}
                      max={road.speedRangeKmh.max}
                      value={speed}
                      onChange={(e) => setSpeed(e.target.valueAsNumber)}
                    />
                    <strong>{speed} km/h</strong>
                  </label>
                </div>
                <SimCanvas2DOF
                  setup={setup}
                  playing={playing}
                  speedKmh={speed}
                  road={road}
                  frames={frames}
                />
              </section>
              <ImpulseChart response={response} />
            </div>
            <div className="telemetry">
              <MetricsPanel setup={setup} />
            </div>
          </div>
        )}
      </main>
    </>
  )
}
