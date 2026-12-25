/** Shared by the browser and the static build. Each URL also works as a fresh document. */
export const pages = {
  start: { path: '/', title: 'Start' },
  lowering: { path: '/lowering/', title: 'Looks and feel' },
  bench: { path: '/bench/', title: 'Test bench' },
  kits: { path: '/kits/', title: 'Compare kits' },
  runs: { path: '/runs/', title: 'Run log' },
  learn: { path: '/learn/', title: 'Learn suspension dynamics' },
} as const
export type Page = keyof typeof pages

export function pageAt(path: string): Page | undefined {
  const normal = path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')
  return (Object.keys(pages) as Page[]).find((key) => pages[key].path === normal)
}

export const pageTitle = (page: Page) => pages[page].title + ' · Suspension Dynamics Lab'
