import { kitsFor, platforms } from '../data'
import { freshBench, type Bench } from './bench'

/** A fresh journey restores just this car, plus the shared test and viewing controls. */
export function resetCurrent(bench: Bench): Bench {
  const fresh = freshBench()
  return {
    ...fresh,
    platformId: bench.platformId,
    paints: bench.paints,
    cars: { ...bench.cars, [bench.platformId]: fresh.cars[bench.platformId] },
  }
}

type Lists = Record<string, string[]>
const key = 'suspension-lab.shortlists.v1'

export function readLists(): Lists {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(
      platforms.map(({ id }) => {
        const known = new Set(kitsFor(id).map((k) => k.id))
        const ids = Array.isArray(saved?.[id]) ? saved[id] : []
        return [id, [...new Set<string>(ids.filter((value: string) => known.has(value)))].slice(0, 3)]
      }),
    )
  } catch {
    return {}
  }
}

export function saveLists(lists: Lists) {
  try {
    localStorage.setItem(key, JSON.stringify(lists))
  } catch {
    // Selections still work in memory when browser storage is blocked.
  }
}
