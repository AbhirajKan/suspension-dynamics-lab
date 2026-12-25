import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pageTitle } from './pages'
import ResetCar from './components/ResetCar'
import Header from './components/Header'
import CarPicker from './components/CarPicker'
import { FromLink } from './components/Share'
import { go, PageLink, usePage } from './lib/navigation'
import { bodyFor, kitsFor, modes, platforms } from './data'
import {
  loadBench,
  loadRuns,
  saveBench,
  saveRuns,
  paired,
  TESTS,
  type Car,
  type Bench,
} from './state/bench'
import { readLists, saveLists, resetCurrent } from './state/session'
import type { Snapshot } from './state/share'
import { fitKit, kitTitle, type Setup } from './state/setup'
import type { Platform } from './types'

const Lab = lazy(() => import('./Lab'))
const Learn = lazy(() => import('./components/Learn'))
const KitBench = lazy(() => import('./components/KitBench'))
const RunLog = lazy(() => import('./components/RunLog'))
type Undo = Pick<Bench, 'platformId' | 'cars'> & Partial<Bench>

export default function App() {
  const { page, hash } = usePage()
  const [lists, setLists] = useState(readLists)
  useEffect(() => saveLists(lists), [lists])
  const [session, setSession] = useState(0)
  const [bench, setBench] = useState(loadBench)
  const [runs, setRuns] = useState(loadRuns)
  const [undo, setUndo] = useState<Undo[]>([])
  const [notice, setNote] = useState<{ text: string; undo?: () => void } | null>(null)
  const setNotice = (text: string, undo?: () => void) => setNote({ text, undo })
  const lastEdit = useRef(0)
  const hold = bench.hold ?? true
  const platform = platforms.find((p) => p.id === bench.platformId)!
  const kits = useMemo(() => kitsFor(platform.id), [platform.id])
  const body = bodyFor(platform.id)
  const car = bench.cars[platform.id]!
  const mode = modes.find((m) => m.id === bench.modeId)!
  const test = TESTS.find((t) => t.id === bench.testId)!
  const patch = useCallback((change: Partial<Bench>) => setBench((b) => ({ ...b, ...change })), [])

  // Avoid a debounce window where a refresh could discard a just-committed edit.
  useEffect(() => saveBench(bench), [bench])
  useEffect(() => {
    if (page === 'lowering' || page === 'bench')
      patch({ goal: page === 'lowering' ? 'simple' : 'detail' })
  }, [page, patch])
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
  function loadSnapshot({
    platformId,
    setup,
    modeId,
    testId,
    speedKmh,
    amplitudeMm,
    hold,
  }: Snapshot) {
    edit(
      { setup, loaded: null },
      platforms.find((p) => p.id === platformId),
      false,
      { modeId, testId, speedKmh, amplitudeMm, hold, goal: 'detail' },
    )
    go('bench', '', hash.startsWith('setup='))
    setNotice('Setup and test loaded. Use Undo to restore the previous car.')
  }
  const refer = (name: string, setup: Setup, on?: Platform) => {
    edit({ reference: { name, setup } }, on)
    setNotice(`${name} is now the reference.`)
  }

  function reset() {
    lastEdit.current = 0
    const { goal, paints, ...snapshot } = bench
    setUndo((steps) => [...steps.slice(-49), snapshot])
    setBench(resetCurrent(bench))
    setSession((s) => s + 1)
    setNote(null)
    go('start')
  }

  return (
    <>
      <Header page={page} count={runs.length} />
      <main tabIndex={-1} className={'page-' + page}>
        <h1 className="sr">{page ? pageTitle(page) : 'Page not found'}</h1>
        {page && page !== 'start' && page !== 'runs' && (
          <div className="vehicle-row">
            <CarPicker
              platform={platform}
              paints={bench.paints}
              onPick={(p) => patch({ platformId: p.id })}
            />
            <ResetCar name={platform.displayName} reset={reset} />
          </div>
        )}
        {hash.startsWith('setup=') && (
          <FromLink hash={hash} load={loadSnapshot} dismiss={() => go(page ?? 'start', '', true)} />
        )}
        <Suspense fallback={<p role="status">Loading lab…</p>}>
          {(page === 'start' || page === 'lowering' || page === 'bench') && (
            <Lab
              key={session}
              page={page}
              bench={bench}
              patch={patch}
              edit={edit}
              refer={refer}
              runs={runs}
              setRuns={setRuns}
              setNotice={setNotice}
              loadSnapshot={loadSnapshot}
              reset={reset}
              undo={
                undo.length
                  ? () => {
                      patch(undo[undo.length - 1]!)
                      lastEdit.current = 0
                      setUndo(undo.slice(0, -1))
                    }
                  : undefined
              }
            />
          )}
          {page === 'learn' && <Learn setup={car.setup} topic={hash} onBench={() => go('bench')} />}
          {!page && (
            <p className="page">
              Page not found. <PageLink to="start">Choose a goal</PageLink>
            </p>
          )}
          {page === 'kits' && (
            <KitBench
              key={platform.id}
              platform={platform}
              setup={car.setup}
              kits={kits}
              simple={bench.goal === 'simple'}
              selected={lists[platform.id] ?? []}
              select={(ids) => setLists({ ...lists, [platform.id]: ids })}
              changeMode={(m) => patch(paired(m))}
              mode={mode}
              test={test}
              speedKmh={bench.speedKmh}
              amplitudeMm={bench.amplitudeMm}
              onLoad={(kit) => {
                const name = kitTitle(kit)
                const next = fitKit(platform, car.setup, kit)
                edit({ setup: next, loaded: { name, setup: next } })
                setNotice(`${name} fitted.`)
                go(bench.goal === 'simple' ? 'lowering' : 'bench')
              }}
              onReference={(kit) => refer(kitTitle(kit), fitKit(platform, car.setup, kit))}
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
        <PageLink to="learn">Suspension fundamentals</PageLink>
        <details className="glossary">
          <summary>Model limits and credits</summary>
          <p>
            A 4-DOF half-car model (sprung heave/pitch plus front and rear unsprung masses, unilateral
            tyre contact, and digressive damper valving). Roll stiffness and camber are separate
            worksheet estimates. The simulation excludes roll, camber and lateral grip, so confirm
            changes on the real car.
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
        </details>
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
