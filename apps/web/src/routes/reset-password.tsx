import { createFileRoute } from '@tanstack/react-router'
import { NewPasswordScreen } from '../components/NewPasswordScreen'

export const Route = createFileRoute('/reset-password')({
  component: NewPassword,
})

function NewPassword() {
  return <NewPasswordScreen />
}
