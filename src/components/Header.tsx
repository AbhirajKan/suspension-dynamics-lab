import { BookOpen, History, House, SlidersHorizontal, PackageOpen } from 'lucide-react'
import { PageLink } from '../lib/navigation'
import type { Page } from '../pages'

const links = [
  ['start', 'Start', House],
  ['bench', 'Bench', SlidersHorizontal],
  ['kits', 'Kits', PackageOpen],
  ['runs', 'Run log', History],
  ['learn', 'Learn', BookOpen],
] as const

export default function Header({ page, count }: { page?: Page; count: number }) {
  return (
    <header className="mast">
      <PageLink to="start" className="brand">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M6 4h20M23 8 8 12l16 4-16 4 15 4M6 28h20"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Suspension Dynamics Lab
      </PageLink>
      <nav aria-label="Pages">
        {links.map(([id, label, Icon]) => {
          const active = page === id || (page === 'lowering' && id === 'bench')
          return (
            <PageLink key={id} to={id} aria-current={active ? 'page' : undefined}>
              <Icon aria-hidden="true" />
              {label}
              {id === 'runs' && count > 0 && <small aria-hidden="true">{count}</small>}
            </PageLink>
          )
        })}
      </nav>
    </header>
  )
}
