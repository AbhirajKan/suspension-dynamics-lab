import { describe, expect, it } from 'vitest'
import { kitsFor, platforms } from './index'
import { kitSchema } from '../types'

describe('catalogue references', () => {
  it('identifies a product or clearly flagged fallback for each car and kit', () => {
    for (const car of platforms) {
      for (const kit of kitsFor(car.id)) {
        const label = car.id + '/' + kit.id
        const refs = kit.sources ?? []
        expect(refs.length, label).toBeGreaterThan(0)
        expect(new Set(refs.map((r) => r.url)).size, label).toBe(refs.length)
        const photos = refs.filter((r) => r.photo)
        expect(photos.length, label).toBeLessThanOrEqual(1)
        if (!photos.length) expect(kit.fitmentNote, label).toBeTruthy()
      }
    }
  })

  it('accepts v1 links and rejects insecure destinations or insecure images', () => {
    const kit = kitsFor('zn6-zc6')[0]
    const url = 'https://example.org/part'
    const src = { label: 'Part', url }
    const parse = (source: unknown) => kitSchema.safeParse({ ...kit, sources: [source] })
    expect(parse(url).data?.sources?.[0]?.label).toBe('example.org')
    expect(parse({ ...src, url: 'javascript:void(0)' }).success).toBe(false)
    expect(
      parse({ ...src, photo: { url: 'http://example.org/image', alt: 'Kit', caption: 'Range' } })
        .success,
    ).toBe(false)
  })
})
