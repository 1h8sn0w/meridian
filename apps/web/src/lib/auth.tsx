import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { AuthApiError, authApi } from './auth-api'
import { mailReturn as readMailReturn } from './mail-return'
import type { MailReturn } from './mail-return'
import { getRest } from './rest'
import type { Rest } from './rest'
import { tokens } from './token'
import { forgetIdentity, rememberIdentity, restoreIdentity } from './identity'
import type { Identity } from './identity'
import { authFailure, familyLoadFailure, rpcFailure } from './messages'
import type { Failure, Outcome } from './messages'
import {
  redirectErrorCode,
  startLink,
  startOAuth,
  takePendingLink,
  withoutRedirectError,
} from './oauth'
import type { OAuthProvider } from './oauth'

type Status = 'loading' | 'signed-out' | 'no-family' | 'ready'

type FamilyMember = { id: string; userId: string; email: string | null }
type Family = { id: string; name: string }
type Invite = { code: string; expiresAt: string }

type FamilyRow = { id: string; name: string }
type MemberRow = { id: string; user_id: string; email: string | null }
type InviteRow = { code: string; expires_at: string }
type LinkReturn = { provider: OAuthProvider; failure: Failure | null }
type SignInResult = 'signed-in' | 'confirm-email'

type AuthValue = {
  status: Status
  email: string | null
  userId: string | null
  familyId: string | null
  family: Family | null
  members: Array<FamilyMember>
  invite: Invite | null
  familyLoadError: Failure | null
  retryFamilyLoad: () => void
  providers: Array<OAuthProvider>
  mailEnabled: boolean
  redirectFailure: Failure | null
  linkReturn: LinkReturn | null
  mailReturn: MailReturn | null
  dismissReturnNotices: () => void
  signIn: (email: string, password: string) => Promise<Outcome<SignInResult>>
  signUp: (email: string, password: string) => Promise<Outcome<SignInResult>>
  signInWith: (provider: OAuthProvider) => Promise<Outcome<null>>
  linkWith: (provider: OAuthProvider) => Promise<Outcome<null>>
  signOut: () => Promise<void>
  createFamily: (name: string) => Promise<Outcome<null>>
  joinFamily: (code: string) => Promise<Outcome<null>>
  createInvite: () => Promise<Outcome<Invite>>
  rest: Rest
}

const AuthContext = createContext<AuthValue | null>(null)

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth outside AuthProvider')
  return value
}

function failureOf(error: unknown): Failure {
  return authFailure(
    error instanceof Error ? error : { message: String(error) },
  )
}

function navigate(url: string) {
  window.location.assign(url)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [resolved, setResolved] = useState(false)
  const [family, setFamily] = useState<Family | null>(null)
  const [members, setMembers] = useState<Array<FamilyMember>>([])
  const [invite, setInvite] = useState<Invite | null>(null)
  const [familyLoadError, setFamilyLoadError] = useState<Failure | null>(null)
  const [familyReload, setFamilyReload] = useState(0)
  const [providers, setProviders] = useState<Array<OAuthProvider>>([])
  const [redirectFailure, setRedirectFailure] = useState<Failure | null>(null)
  const [linkReturn, setLinkReturn] = useState<LinkReturn | null>(null)
  const [mailEnabled, setMailEnabled] = useState(false)
  const [mailReturn, setMailReturn] = useState<MailReturn | null>(null)
  const dismissReturnNotices = useCallback(() => {
    setRedirectFailure(null)
    setLinkReturn(null)
    setMailReturn(null)
  }, [])
  const retryFamilyLoad = useCallback(() => {
    setFamilyReload((n) => n + 1)
  }, [])

  const familyId = identity?.familyId ?? null
  const [shownFamilyId, setShownFamilyId] = useState(familyId)
  if (shownFamilyId !== familyId) {
    setShownFamilyId(familyId)
    setFamily(null)
    setMembers([])
    setInvite(null)
    setFamilyLoadError(null)
  }

  const refreshIdentity = useCallback(async () => {
    tokens.invalidate()
    const { claims } = await tokens.get()
    const next = rememberIdentity(window.localStorage, claims)
    setIdentity(next)
    if (next) setRedirectFailure(null)
  }, [])

  useEffect(() => {
    const href = window.location.href
    const code = redirectErrorCode(href)
    const cleaned = withoutRedirectError(href)
    if (cleaned) window.history.replaceState(window.history.state, '', cleaned)
    const failure = code ? authFailure({ code, message: code }) : null
    const provider = takePendingLink(window.sessionStorage)
    const fromLetter = readMailReturn(href)

    const stale = new AbortController()
    void restoreIdentity(tokens, window.localStorage).then((restored) => {
      if (stale.signal.aborted) return
      if (fromLetter) setMailReturn(fromLetter)
      else if (provider) setLinkReturn({ provider, failure })
      else if (failure && !restored) setRedirectFailure(failure)
      setIdentity(restored)
      setResolved(true)
    })
    return () => stale.abort()
  }, [])

  useEffect(() => {
    const stale = new AbortController()
    void authApi.providers().then((enabled) => {
      if (!stale.signal.aborted) setProviders(enabled)
    })
    void authApi.mailEnabled().then((enabled) => {
      if (!stale.signal.aborted) setMailEnabled(enabled)
    })
    return () => stale.abort()
  }, [])

  useEffect(() => {
    if (!familyId) return
    const stale = new AbortController()
    const rest = getRest()
    let attempt = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const load = async (): Promise<boolean> => {
      try {
        const [familyRows, memberRows, inviteRows] = await Promise.all([
          rest
            .from('family')
            .select('id,name')
            .is('deleted_at', null)
            .limit(1)
            .returns<Array<FamilyRow>>(),
          rest
            .from('family_member')
            .select('id,user_id,email')
            .is('deleted_at', null)
            .order('created_at')
            .returns<Array<MemberRow>>(),
          rest
            .from('family_invite')
            .select('code,expires_at')
            .is('deleted_at', null)
            .is('accepted_at', null)
            .gt('expires_at', new Date().toISOString())
            .order('created_at', { ascending: false })
            .limit(1)
            .returns<Array<InviteRow>>(),
        ])
        if (stale.signal.aborted) return true

        const firstError =
          familyRows.error ?? memberRows.error ?? inviteRows.error
        if (firstError) {
          setFamilyLoadError(familyLoadFailure(firstError))
          return false
        }

        const row = familyRows.data?.[0]
        setFamily(row ? { id: row.id, name: row.name } : null)
        setMembers(
          (memberRows.data ?? []).map((m) => ({
            id: m.id,
            userId: m.user_id,
            email: m.email || null,
          })),
        )
        const pending = inviteRows.data?.[0]
        setInvite(
          pending
            ? { code: pending.code, expiresAt: pending.expires_at }
            : null,
        )
        setFamilyLoadError(null)
        return true
      } catch (error) {
        if (stale.signal.aborted) return true
        setFamilyLoadError(familyLoadFailure(error))
        return false
      }
    }

    const schedule = () => {
      void load().then((ok) => {
        if (ok || stale.signal.aborted) return
        attempt += 1
        const delay = Math.min(1000 * 2 ** (attempt - 1), 8000)
        timer = setTimeout(() => {
          if (!stale.signal.aborted) schedule()
        }, delay)
      })
    }

    const onOnline = () => {
      if (stale.signal.aborted) return
      clearTimeout(timer)
      attempt = 0
      schedule()
    }

    window.addEventListener('online', onOnline)
    schedule()

    return () => {
      stale.abort()
      clearTimeout(timer)
      window.removeEventListener('online', onOnline)
    }
  }, [familyId, familyReload])

  const value = useMemo<AuthValue>(() => {
    const status: Status = !resolved
      ? 'loading'
      : !identity
        ? 'signed-out'
        : familyId
          ? 'ready'
          : 'no-family'

    const signInThen = async (
      request: () => Promise<{ token: string | null }>,
    ): Promise<Outcome<SignInResult>> => {
      try {
        const { token } = await request()
        if (token === null) return { ok: true, value: 'confirm-email' }
        await refreshIdentity()
        return { ok: true, value: 'signed-in' }
      } catch (error) {
        if (
          error instanceof AuthApiError &&
          error.code === 'EMAIL_NOT_VERIFIED'
        ) {
          return { ok: true, value: 'confirm-email' }
        }
        return { ok: false, failure: failureOf(error) }
      }
    }

    const familyRpc = async (
      fn: string,
      args: Record<string, string>,
    ): Promise<Outcome<null>> => {
      const { error } = await getRest().rpc(fn, args)
      if (error) return { ok: false, failure: rpcFailure(error) }
      try {
        await refreshIdentity()
        return { ok: true, value: null }
      } catch (refreshError) {
        return { ok: false, failure: failureOf(refreshError) }
      }
    }

    const redirectTo = async (
      start: () => Promise<void>,
    ): Promise<Outcome<null>> => {
      try {
        await start()
        return { ok: true, value: null }
      } catch (error) {
        return { ok: false, failure: failureOf(error) }
      }
    }

    return {
      status,
      email: identity?.email ?? null,
      userId: identity?.userId ?? null,
      familyId,
      family,
      members,
      invite,
      familyLoadError,
      retryFamilyLoad,
      providers,
      mailEnabled,
      redirectFailure,
      linkReturn,
      mailReturn,
      dismissReturnNotices,
      rest: getRest(),

      signIn: (email, password) =>
        signInThen(() => authApi.signInEmail(email, password)),

      signUp: (email, password) =>
        signInThen(() => authApi.signUpEmail(email, password)),

      signInWith: (provider) =>
        redirectTo(() =>
          startOAuth(authApi, provider, window.location.origin, navigate),
        ),

      linkWith: (provider) =>
        redirectTo(() =>
          startLink(
            authApi,
            provider,
            window.location.origin,
            window.sessionStorage,
            navigate,
          ),
        ),

      signOut: async () => {
        tokens.invalidate()
        forgetIdentity(window.localStorage)
        setIdentity(null)
        dismissReturnNotices()
        await authApi
          .signOut()
          .catch((error: unknown) => {
            console.warn('[meridian] sign-out request failed:', error)
          })
          .finally(() => tokens.invalidate())
      },

      createFamily: (name) => familyRpc('create_family', { family_name: name }),

      joinFamily: (code) =>
        familyRpc('accept_family_invite', { invite_code: code }),

      createInvite: async () => {
        const rest = getRest()
        const { data, error } = await rest.rpc('create_family_invite')
        if (error) return { ok: false, failure: rpcFailure(error) }
        const code = String(data)
        const row = await rest
          .from('family_invite')
          .select('code,expires_at')
          .eq('code', code)
          .single()
          .returns<InviteRow>()
        if (row.error) return { ok: false, failure: rpcFailure(row.error) }
        const fresh = { code: row.data.code, expiresAt: row.data.expires_at }
        setInvite(fresh)
        return { ok: true, value: fresh }
      },
    }
  }, [
    dismissReturnNotices,
    family,
    familyId,
    familyLoadError,
    identity,
    invite,
    linkReturn,
    mailEnabled,
    mailReturn,
    members,
    providers,
    redirectFailure,
    refreshIdentity,
    resolved,
    retryFamilyLoad,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
