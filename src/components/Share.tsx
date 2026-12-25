import { useEffect, useState } from 'react'
import { download } from '../lib/download'
import type { Bench } from '../state/bench'
import { parseSnapshot, serialize, type Snapshot } from '../state/share'
import { modes, platforms } from '../data'
import { TESTS } from '../state/bench'

export function FromLink({ load }: { load: (data: Snapshot) => void }) {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => setHash(location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  if (!hash.startsWith('#setup=')) return null
  let data: Snapshot | null = null
  try {
    data = parseSnapshot(decodeURIComponent(hash.slice(7)))
  } catch {
    /* malformed fragment */
  }
  function close() {
    history.replaceState(null, '', location.pathname + location.search)
    setHash('')
  }
  const test = TESTS.find((t) => t.id === data?.testId)
  return (
    <div className="panel tools" role="status">
      {data ? (
        <>
          <b>Shared setup · {platforms.find((p) => p.id === data.platformId)?.displayName}</b>
          {modes.find((m) => m.id === data.modeId)?.name} · {test?.name} ·{' '}
          {test?.kind === 'road' ? data.speedKmh + ' km/h' : '±' + data.amplitudeMm + ' mm'}
          <button
            className="primary"
            onClick={() => {
              load(data)
              close()
            }}
          >
            Load shared setup
          </button>
        </>
      ) : (
        'This setup link is invalid or unsupported.'
      )}
      <button onClick={close}>Dismiss</button>
    </div>
  )
}

export default function Share({
  bench,
  load,
  notify,
}: {
  bench: Bench
  load: (data: Snapshot) => void
  notify: (text: string) => void
}) {
  const [manual, setManual] = useState(false)
  const raw = serialize(bench)
  const link = location.href.split('#')[0] + '#setup=' + encodeURIComponent(raw)
  return (
    <details className="share">
      <summary>Share or import</summary>
      <div className="tools">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              notify('Setup link copied.')
            } catch {
              setManual(true)
            }
          }}
        >
          Copy setup link
        </button>
        {manual && (
          <input aria-label="Setup link" readOnly value={link} onFocus={(e) => e.target.select()} />
        )}
        <button onClick={() => download(bench.platformId + '.json', 'application/json', raw)}>
          Save JSON
        </button>
        <label>
          Import setup{' '}
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const data = file.size <= 12000 ? parseSnapshot(await file.text().catch(() => '')) : null
              if (data) load(data)
              else notify('Unsupported setup file. Your car is unchanged.')
            }}
          />
        </label>
      </div>
      <small>Includes this car’s setup, mode and test settings. Your run log stays here.</small>
    </details>
  )
}
