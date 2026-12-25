import { useLayoutEffect, useSyncExternalStore, type ComponentProps } from 'react'
import { pageAt, pages, pageTitle, type Page } from '../pages'

function subscribe(update: () => void) {
  const events = ['popstate', 'hashchange', 'lab:navigate']
  for (const event of events) addEventListener(event, update)
  return () => {
    for (const event of events) removeEventListener(event, update)
  }
}

const url = () => location.pathname + location.hash

export function go(page: Page, hash = '', replace = false) {
  const target = pages[page].path + hash
  if (target !== url()) {
    if (replace) history.replaceState(null, '', target)
    else history.pushState(null, '', target)
    dispatchEvent(new Event('lab:navigate'))
  }
  if (!hash) window.scrollTo(0, 0)
}

export function usePage() {
  const current = useSyncExternalStore(subscribe, url)
  const [path, hash = ''] = current.split('#', 2)
  const page = pageAt(path)
  useLayoutEffect(() => {
    document.title = page ? pageTitle(page) : 'Page not found · Suspension Dynamics Lab'
    document.querySelector('main')?.focus({ preventScroll: true })
  }, [page])
  return { page, hash }
}

type LinkProps = Omit<ComponentProps<'a'>, 'href'> & { to: Page; hash?: string }
/** Regular links support copy, middle click and new tabs. In-place navigation keeps unsaved work. */
export function PageLink({ to, hash = '', onClick, ...props }: LinkProps) {
  return (
    <a
      {...props}
      href={pages[to].path + hash}
      onClick={(e) => {
        if (
          e.defaultPrevented ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          e.button !== 0 ||
          props.target
        )
          return
        onClick?.(e)
        if (!e.defaultPrevented) {
          e.preventDefault()
          go(to, hash)
        }
      }}
    />
  )
}
