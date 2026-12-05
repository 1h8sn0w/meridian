import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import { AuthProvider } from './lib/auth'
import { SyncProvider } from './lib/powersync/provider'
import { Sky, applySky, markClassicScrollbar } from './components/Sky'
import { ClickSpark } from './components/ClickSpark'
import { DEFAULT_MEAL_WINDOWS } from './lib/day-clock'
import { MealWindowsProvider } from './lib/meal-windows'
import { minutesOf } from './lib/use-now'
import { applyLocale } from './lib/i18n/locale'
import { applyStoredAccent } from './lib/active-profile'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles.css'

const router = createRouter({
  routeTree,
  scrollRestoration: true,
  defaultPreload: 'intent',
  defaultViewTransition: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

applySky(minutesOf(new Date()), DEFAULT_MEAL_WINDOWS)
markClassicScrollbar()
applyLocale()
applyStoredAccent()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.warn('Service worker registration failed:', error)
  })
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <AuthProvider>
    <SyncProvider>
      <MealWindowsProvider>
        <Sky />
        <ClickSpark />
        <RouterProvider router={router} />
      </MealWindowsProvider>
    </SyncProvider>
  </AuthProvider>,
)
