import { useState } from 'react'
import { authApi } from '../lib/auth-api'
import { useAuth } from '../lib/auth'
import { authFailure } from '../lib/messages'
import type { Failure } from '../lib/messages'
import { useMessages } from '../lib/i18n/use-messages'
import {
  Button,
  ErrorText,
  Field,
  Hint,
  InfoText,
  LinkButton,
  Panel,
} from './ui'

export function useLetter(send: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  const request = async () => {
    setBusy(true)
    setSent(false)
    setFailure(null)
    try {
      await send()
      setSent(true)
    } catch (error) {
      setFailure(authFailure(error as Error))
    }
    setBusy(false)
  }

  return { busy, sent, failure, request }
}

export function MailReturnNotice() {
  const { mailReturn } = useAuth()
  const t = useMessages().mail
  if (!mailReturn) return null
  return mailReturn.failed ? (
    <ErrorText failure={{ text: t.failed[mailReturn.kind] }} />
  ) : (
    <InfoText>{t.done[mailReturn.kind]}</InfoText>
  )
}

export function ConfirmEmailPanel({
  email,
  onBack,
}: {
  email: string
  onBack: () => void
}) {
  const messages = useMessages()
  const t = messages.mail
  const letter = useLetter(() => authApi.resendConfirmation(email))

  return (
    <Panel title={t.confirmTitle}>
      <Hint>{t.confirmHint(email)}</Hint>
      <Hint>{t.confirmNoLetter}</Hint>
      <Button
        block
        disabled={letter.busy}
        onClick={() => void letter.request()}
      >
        {letter.busy ? messages.gate.loading : t.resend}
      </Button>
      {letter.sent ? <InfoText>{t.resent}</InfoText> : null}
      {letter.failure ? <ErrorText failure={letter.failure} /> : null}
      <BackToSignIn onBack={onBack} />
    </Panel>
  )
}

export function ForgotPasswordPanel({
  initialEmail,
  onBack,
}: {
  initialEmail: string
  onBack: () => void
}) {
  const messages = useMessages()
  const t = messages.mail
  const [email, setEmail] = useState(initialEmail)
  const letter = useLetter(() => authApi.requestPasswordReset(email.trim()))

  return (
    <Panel title={t.forgot}>
      <Hint>{t.forgotHint}</Hint>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void letter.request()
        }}
      >
        <Field
          label={messages.auth.email}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" variant="primary" block disabled={letter.busy}>
          {letter.busy ? messages.gate.loading : t.sendLetter}
        </Button>
      </form>
      {letter.sent ? <InfoText>{t.forgotSent}</InfoText> : null}
      {letter.failure ? <ErrorText failure={letter.failure} /> : null}
      <BackToSignIn onBack={onBack} />
    </Panel>
  )
}

function BackToSignIn({ onBack }: { onBack: () => void }) {
  const t = useMessages().mail
  return (
    <p className="mb-0 mt-4 text-center">
      <LinkButton onClick={onBack}>{t.backToSignIn}</LinkButton>
    </p>
  )
}
