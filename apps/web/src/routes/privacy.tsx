import { createFileRoute } from '@tanstack/react-router'
import { LegalScreen } from '../components/LegalScreen'

export const Route = createFileRoute('/privacy')({
  component: Privacy,
})

function Privacy() {
  return <LegalScreen path="/privacy" />
}
