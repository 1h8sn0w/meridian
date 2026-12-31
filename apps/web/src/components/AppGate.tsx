import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from '@tanstack/react-router'
import { useAuth } from '../lib/auth'
import { isLegalPath } from '../lib/legal-path'
import { AuthScreen } from './AuthScreen'
import { FamilySetupScreen } from './FamilySetupScreen'
import { MealReminders } from './Reminders'
import { ReleaseGate } from './ReleaseGate'
import { StarterSeed } from './StarterSet'
import { AuthShell } from './ui'
import { useMessages } from '../lib/i18n/use-messages'

export function AppGate() {
  const { status, dismissReturnNotices } = useAuth()
  const t = useMessages()
  const path = useLocation({ select: (location) => location.pathname })
  const shownPath = useRef(path)

  useEffect(() => {
    if (shownPath.current === path) return
    shownPath.current = path
    dismissReturnNotices()
  }, [path, dismissReturnNotices])

  if (isLegalPath(path) || path === '/reset-password') return <Outlet />

  switch (status) {
    case 'loading':
      return <AuthShell title="Meridian" subtitle={t.gate.loading} brand />
    case 'signed-out':
      return (
        <ReleaseGate>
          <AuthScreen />
        </ReleaseGate>
      )
    case 'no-family':
      return <FamilySetupScreen />
    case 'ready':
      return (
        <>
          <MealReminders />
          <StarterSeed />
          <Outlet />
        </>
      )
  }
}
