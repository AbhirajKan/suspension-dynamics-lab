import { afterEach, describe, expect, it, vi } from 'vitest'
import { kitsFor, platforms } from '../data'
import { pageAt, pages } from '../pages'
import { freshBench, paired, TESTS } from './bench'
import { trackMode } from './catalogue'
import { readLists, resetCurrent, saveLists } from './session'

describe('page entries', () => {
  it('maps each link, directory and static index to the same distinct page', () => {
    for (const [page, { path }] of Object.entries(pages)) {
      expect(pageAt(path)).toBe(page)
      expect(pageAt(path.slice(0, -1))).toBe(page)
      expect(pageAt(path + 'index.html')).toBe(page)
    }
    expect(pageAt('/unknown/')).toBeUndefined()
  })
})

describe('starting a new journey', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('restores the selected car and default test while keeping other cars and paint', () => {
    const [other, selected] = platforms
    const original = freshBench()
    const session = freshBench()
    session.platformId = selected.id
    session.paints[selected.id] = '#abcabc'
    session.cars[other.id].setup.front.dropMm = 22
    session.cars[selected.id].setup.front.dropMm = 25
    session.cars[selected.id].reference = null
    session.cars[selected.id].loaded = { name: 'Example', setup: session.cars[selected.id].setup }
    Object.assign(session, paired(trackMode), {
      goal: 'simple',
      view: 'rig',
      motion: 1,
      hold: false,
      xray: true,
    })
    const next = resetCurrent(session)
    expect(next).toEqual({
      ...original,
      platformId: selected.id,
      paints: session.paints,
      cars: { ...session.cars, [selected.id]: original.cars[selected.id] },
    })
    expect(TESTS.find((t) => t.id === next.testId)?.name).toBe('Undulating road')
    expect(session.cars[selected.id].setup.front.dropMm).toBe(25)
  })

  it('persists separate shortlists and filters removed or duplicate parts', () => {
    let storage = ''
    vi.stubGlobal('localStorage', {
      getItem: () => storage,
      setItem: (_key: string, value: string) => {
        storage = value
      },
    })
    const [a, b] = platforms
    const ids = kitsFor(a.id).map((k) => k.id)
    const other = kitsFor(b.id)[0].id
    saveLists({ [a.id]: ['removed-part', ids[0], ...ids], [b.id]: [other] })
    expect(readLists()).toEqual({ [a.id]: ids.slice(0, 3), [b.id]: [other] })
    storage = 'malformed'
    expect(readLists()).toEqual({})
  })

  it('works without persistent storage', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(readLists()).toEqual({})
    expect(() => saveLists({})).not.toThrow()
  })
})
