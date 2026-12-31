import { useEffect, useId, useState } from 'react'
import { EnvelopeSimple } from '@phosphor-icons/react'
import { authApi } from '../lib/auth-api'
import type { AuthAccount } from '../lib/auth-api'
import { useAuth } from '../lib/auth'
import { authFailure } from '../lib/messages'
import type { Failure } from '../lib/messages'
import { signInMethods } from '../lib/oauth'
import type { OAuthProvider, SignInMethod } from '../lib/oauth'
import { useMessages } from '../lib/i18n/use-messages'
import { MailReturnNotice, useLetter } from './MailPanels'
import {
  Button,
  ErrorText,
  Field,
  Hint,
  InfoText,
  Meta,
  PROVIDER_LOOK,
  Panel,
} from './ui'

export function SignInMethodsPanel() {
  const {
    email,
    providers,
    mailEnabled,
    linkReturn,
    linkWith,
    dismissReturnNotices,
  } = useAuth()
  const messages = useMessages()
  const t = messages.family
  const [accounts, setAccounts] = useState<Array<AuthAccount> | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [changingEmail, setChangingEmail] = useState(false)
  const lastMethodId = useId()
  const anyEnabled = providers.length > 0 || mailEnabled

  useEffect(() => {
    if (!anyEnabled) return
    const stale = new AbortController()
    authApi.listAccounts().then(
      (list) => {
        if (!stale.signal.aborted) setAccounts(list)
      },
      (error: Error) => {
        if (!stale.signal.aborted) setFailure(authFailure(error))
      },
    )
    return () => stale.abort()
  }, [anyEnabled])

  if (!anyEnabled) return null

  const methods = accounts ? signInMethods(accounts, providers, email) : []
  const lastMethodLocked = methods.some(
    (method) => method.kind === 'linked' && method.unlink === 'last-method',
  )

  const link = async (provider: OAuthProvider) => {
    setBusy(true)
    setFailure(null)
    const result = await linkWith(provider)
    if (!result.ok) setFailure(result.failure)
    setBusy(false)
  }

  const unlink = async (account: AuthAccount) => {
    setBusy(true)
    setFailure(null)
    try {
      await authApi.unlinkAccount(account)
      setAccounts(
        (current) => current?.filter((a) => a.id !== account.id) ?? null,
      )
    } catch (error) {
      setFailure(authFailure(error as Error))
    }
    setBusy(false)
  }

  return (
    <Panel title={t.signInMethods}>
      <Hint>{t.signInMethodsHint}</Hint>
      {accounts ? (
        <ul className="m-0 list-none p-0">
          {methods.map((method) => (
            <MethodRow
              key={
                method.kind === 'linked' ? method.account.id : method.provider
              }
              method={method}
              busy={busy}
              lastMethodId={lastMethodId}
              onLink={(provider) => void link(provider)}
              onUnlink={(account) => void unlink(account)}
              onChangeEmail={
                mailEnabled
                  ? () => {
                      dismissReturnNotices()
                      setChangingEmail(!changingEmail)
                    }
                  : undefined
              }
              changingEmail={changingEmail}
            />
          ))}
        </ul>
      ) : failure ? null : (
        <Meta>{t.signInMethodsLoading}</Meta>
      )}
      {changingEmail && email ? <ChangeEmailForm current={email} /> : null}
      <MailReturnNotice />
      {lastMethodLocked ? <Meta id={lastMethodId}>{t.lastMethod}</Meta> : null}
      {linkReturn?.failure ? <ErrorText failure={linkReturn.failure} /> : null}
      {linkReturn && !linkReturn.failure ? (
        <InfoText>{t.linked(PROVIDER_LOOK[linkReturn.provider].name)}</InfoText>
      ) : null}
      {failure ? <ErrorText failure={failure} /> : null}
    </Panel>
  )
}

function ChangeEmailForm({ current }: { current: string }) {
  const messages = useMessages()
  const t = messages.family
  const [next, setNext] = useState('')
  const address = next.trim()
  const same = address.toLowerCase() === current.toLowerCase()
  const letter = useLetter(() => authApi.changeEmail(address))

  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault()
        void letter.request()
      }}
    >
      <Field
        label={t.newEmail}
        hint={same ? t.sameEmail : t.changeEmailHint}
        type="email"
        autoComplete="email"
        required
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
      <Button type="submit" block disabled={letter.busy || same}>
        {letter.busy ? messages.gate.loading : messages.mail.sendLetter}
      </Button>
      {letter.sent ? <InfoText>{t.changeEmailSent(current)}</InfoText> : null}
      {letter.failure ? <ErrorText failure={letter.failure} /> : null}
    </form>
  )
}

function MethodRow({
  method,
  busy,
  lastMethodId,
  onLink,
  onUnlink,
  onChangeEmail,
  changingEmail,
}: {
  method: SignInMethod
  busy: boolean
  lastMethodId: string
  onLink: (provider: OAuthProvider) => void
  onUnlink: (account: AuthAccount) => void
  onChangeEmail: (() => void) | undefined
  changingEmail: boolean
}) {
  const t = useMessages().family
  const { name, icon: Logo } =
    method.provider === 'email'
      ? { name: t.emailMethod, icon: EnvelopeSimple }
      : PROVIDER_LOOK[method.provider]

  return (
    <li className="flex items-center gap-2.5 border-b border-line py-2.5 last:border-b-0 last:pb-0">
      <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-accent-soft text-accent">
        <Logo aria-hidden size={18} weight="bold" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{name}</span>
        <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted">
          {method.kind === 'available'
            ? t.notLinked
            : (method.address ?? t.linkedNoEmail)}
        </span>
      </span>
      {method.kind === 'available' ? (
        <Button
          disabled={busy}
          aria-label={t.linkLabel(name)}
          onClick={() => onLink(method.provider)}
        >
          {t.link}
        </Button>
      ) : method.provider === 'email' ? (
        onChangeEmail ? (
          <Button
            aria-label={t.changeEmailLabel}
            aria-expanded={changingEmail}
            onClick={onChangeEmail}
          >
            {t.changeEmail}
          </Button>
        ) : null
      ) : (
        <Button
          disabled={busy || method.unlink === 'last-method'}
          aria-label={t.unlinkLabel(name)}
          aria-describedby={
            method.unlink === 'last-method' ? lastMethodId : undefined
          }
          onClick={() => onUnlink(method.account)}
        >
          {t.unlink}
        </Button>
      )}
    </li>
  )
}
