import { createFileRoute } from '@tanstack/react-router'
import { LegalScreen } from '../components/LegalScreen'

export const Route = createFileRoute('/license')({
  component: LicensePage,
})

function LicensePage() {
  return <LegalScreen path="/license" />
}
