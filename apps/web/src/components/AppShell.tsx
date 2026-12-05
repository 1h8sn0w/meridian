import { useEffect, useState } from 'react'
import {
  Link,
  useElementScrollRestoration,
  useLocation,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  CalendarDots,
  CookingPot,
  Rows,
  SunHorizon,
  UsersThree,
} from '@phosphor-icons/react'
import { useAuth } from '../lib/auth'
import { catchUpScroll } from '../lib/scroll-catch-up'
import { useSyncState } from '../lib/powersync/provider'
import { useMessages } from '../lib/i18n/use-messages'
import { ProfileMenu } from './ProfileMenu'
import { ScreenHeader } from './ui'

const TABS = [
  { to: '/', title: 'today', icon: SunHorizon },
  { to: '/week', title: 'week', icon: Rows },
  { to: '/calendar', title: 'calendar', icon: CalendarDots },
  { to: '/meals', title: 'meals', icon: CookingPot },
  { to: '/family', title: 'family', icon: UsersThree },
] as const

export function AppShell({
  title,
  subtitle,
  collapsingTitle = false,
  children,
}: {
  title: string
  subtitle?: string
  collapsingTitle?: boolean
  children: ReactNode
}) {
  useScrollCatchUp()
  const t = useMessages()
  const path = useLocation({ select: (location) => location.pathname })
  const { rejected, db } = useSyncState()
  const { familyId } = useAuth()

  return (
    <>
      <ScreenHeader
        title={title}
        subtitle={collapsingTitle ? undefined : subtitle}
        compact={collapsingTitle}
        actions={familyId && db ? <ProfileMenu familyId={familyId} /> : null}
      />

      <main className="stagger mx-auto max-w-screen-sm px-4 pb-app-content pt-4">
        {collapsingTitle ? (
          <div className="mb-4 px-1">
            <h1
              title={title}
              className="m-0 line-clamp-2 text-3xl font-semibold tracking-tight wrap-break-word"
            >
              {title}
            </h1>
            {subtitle ? (
              <p className="mb-0 mt-1 text-sm text-muted">{subtitle}</p>
            ) : null}
          </div>
        ) : null}
        {children}
      </main>

      <nav className="glass fixed inset-x-3 bottom-3 z-20 mx-auto flex h-16 max-w-md rounded-full p-1.5 mb-safe-bottom vt-dock">
        {TABS.map((tab) => {
          const flagged = tab.to === '/family' && rejected.length > 0
          return (
            <Link
              key={tab.to}
              to={tab.to}
              search={tab.to === path ? true : undefined}
              className="relative flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-xs no-underline motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-spring motion-safe:active:scale-90"
              activeProps={{ className: 'font-semibold text-accent' }}
              inactiveProps={{ className: 'font-medium text-muted' }}
              activeOptions={{ exact: tab.to === '/' }}
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-accent-soft vt-tab-pill"
                    />
                  ) : null}
                  <span className="relative">
                    <tab.icon
                      aria-hidden
                      size={22}
                      weight={isActive ? 'fill' : 'regular'}
                    />
                    {flagged ? (
                      <span
                        aria-hidden
                        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-surface"
                      />
                    ) : null}
                  </span>
                  <span className="relative leading-none">
                    {t.titles[tab.title]}
                    {flagged ? (
                      <span className="sr-only">
                        {t.sync.rejectedTab(rejected.length)}
                      </span>
                    ) : null}
                  </span>
                </>
              )}
            </Link>
          )
        })}
      </nav>
    </>
  )
}

function useScrollCatchUp() {
  const restored =
    useElementScrollRestoration({ getElement: () => window })?.scrollY ?? 0
  const [target] = useState(restored)

  useEffect(() => (target > 0 ? catchUpScroll(target) : undefined), [target])
}
