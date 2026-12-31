import { useEffect, useState } from 'react'
import { AuthApiError, authApi } from '../lib/auth-api'
import { authFailure } from '../lib/messages'
import type { Failure } from '../lib/messages'
import { useMessages } from '../lib/i18n/use-messages'
import { NEW_PASSWORD_MIN_LENGTH } from './AuthScreen'
import { LegalFooter } from './LegalFooter'
import {
  AuthShell,
  Button,
  ButtonLink,
  ErrorText,
  Field,
  Hint,
  Panel,
} from './ui'

export function NewPasswordScreen() {
  const messages = useMessages()
  const t = messages.mail
  const [token, setToken] = useState(() =>
    new URLSearchParams(window.location.search).get('token'),
  )
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  useEffect(() => {
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname,
    )
  }, [])

  const save = async (resetToken: string) => {
    setBusy(true)
    setFailure(null)
    try {
      await authApi.resetPassword(resetToken, password)
      window.location.assign('/login?mail=reset')
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'INVALID_TOKEN') {
        setToken(null)
      } else {
        setFailure(authFailure(error as Error))
      }
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Meridian" subtitle={messages.auth.tagline} brand>
      <Panel title={t.newPassword}>
        {token === null ? (
          <>
            <ErrorText failure={{ text: t.failed.reset }} />
            <div className="mt-3.5">
              <ButtonLink to="/login" block>
                {t.backToSignIn}
              </ButtonLink>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save(token)
            }}
          >
            <Hint>{t.newPasswordHint}</Hint>
            <Field
              label={t.newPassword}
              type="password"
              autoComplete="new-password"
              required
              minLength={NEW_PASSWORD_MIN_LENGTH}
              hint={messages.auth.passwordHint}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" variant="primary" block disabled={busy}>
              {busy ? messages.gate.loading : t.savePassword}
            </Button>
            {failure ? <ErrorText failure={failure} /> : null}
          </form>
        )}
      </Panel>
      <LegalFooter />
    </AuthShell>
  )
}
