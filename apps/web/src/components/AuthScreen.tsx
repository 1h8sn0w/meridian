import { useState } from 'react'
import { useAuth } from '../lib/auth'
import type { OAuthProvider } from '../lib/oauth'
import { minutesOf, useNow } from '../lib/use-now'
import type { Failure } from '../lib/messages'
import { useMessages } from '../lib/i18n/use-messages'
import { DayClock } from './DayClock'
import { LegalFooter } from './LegalFooter'
import {
  AuthShell,
  Button,
  ErrorText,
  Field,
  Hint,
  LinkButton,
  PROVIDER_LOOK,
  Panel,
} from './ui'

type Mode = 'sign-in' | 'sign-up'

const NEW_PASSWORD_MIN_LENGTH = 10

export function AuthScreen() {
  const { signIn, signUp, signInWith, providers, redirectFailure } = useAuth()
  const messages = useMessages()
  const t = messages.auth
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [attempted, setAttempted] = useState(false)
  const minutes = minutesOf(useNow())
  const shownRedirectFailure = attempted ? null : redirectFailure

  const submit = async () => {
    setBusy(true)
    setAttempted(true)
    setFailure(null)
    const address = email.trim()
    const result =
      mode === 'sign-in'
        ? await signIn(address, password)
        : await signUp(address, password)
    if (!result.ok) setFailure(result.failure)
    setBusy(false)
  }

  const continueWith = async (provider: OAuthProvider) => {
    setBusy(true)
    setAttempted(true)
    setFailure(null)
    const result = await signInWith(provider)
    if (!result.ok) setFailure(result.failure)
    setBusy(false)
  }

  const switchMode = () => {
    setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
    setFailure(null)
  }

  return (
    <AuthShell title="Meridian" subtitle={t.tagline} brand>
      <div className="mb-4 mt-2">
        <DayClock minutes={minutes} />
      </div>

      <Panel title={mode === 'sign-in' ? t.signIn : t.signUp}>
        <Hint>{mode === 'sign-in' ? t.signInHint : t.signUpHint}</Hint>
        {shownRedirectFailure ? (
          <div className="mb-3">
            <ErrorText failure={shownRedirectFailure} />
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <Field
            label={t.email}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field
            label={t.password}
            type="password"
            autoComplete={
              mode === 'sign-in' ? 'current-password' : 'new-password'
            }
            required
            minLength={mode === 'sign-up' ? NEW_PASSWORD_MIN_LENGTH : undefined}
            hint={mode === 'sign-up' ? t.passwordHint : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="mt-3.5">
            <Button type="submit" variant="primary" block disabled={busy}>
              {busy
                ? messages.gate.loading
                : mode === 'sign-in'
                  ? t.submitSignIn
                  : t.submitSignUp}
            </Button>
          </div>
        </form>

        {providers.length > 0 ? (
          <div className="mt-4 border-t border-line pt-4">
            <p className="m-0 mb-3 text-center text-sm text-muted">
              {t.orContinueWith}
            </p>
            <div className="grid gap-2">
              {providers.map((provider) => {
                const { name, icon: Logo } = PROVIDER_LOOK[provider]
                return (
                  <Button
                    key={provider}
                    block
                    disabled={busy}
                    onClick={() => void continueWith(provider)}
                  >
                    <Logo aria-hidden size={18} weight="bold" />
                    {t.continueWith(name)}
                  </Button>
                )
              })}
            </div>
          </div>
        ) : null}

        {failure ? <ErrorText failure={failure} /> : null}
      </Panel>

      <p className="m-0 text-center text-sm text-muted">
        {mode === 'sign-in' ? t.noAccount : t.haveAccount}
        <LinkButton onClick={switchMode}>
          {mode === 'sign-in' ? t.submitSignUp : t.submitSignIn}
        </LinkButton>
      </p>
      <LegalFooter />
    </AuthShell>
  )
}
