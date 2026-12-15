import { createFileRoute } from '@tanstack/react-router'
import { LegalScreen } from '../components/LegalScreen'

export const Route = createFileRoute('/terms')({
  component: Terms,
})

function Terms() {
  return <LegalScreen path="/terms" />
}
