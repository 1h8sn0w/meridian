import { setTimeout as sleep } from 'node:timers/promises'
import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware } from 'better-auth/api'
import type { Mailer } from './mailer.ts'

const HOUR_SECONDS = 60 * 60
export const RESET_LINK_SECONDS = HOUR_SECONDS
export const CONFIRM_LINK_SECONDS = 24 * HOUR_SECONDS
export const MAIL_REQUESTS_PER_HOUR = 10
export const EVEN_ANSWER_MS = 500

const MAIL_PATHS = [
  '/sign-up/email',
  '/send-verification-email',
  '/request-password-reset',
  '/change-email',
]
const EVEN_ANSWER_PATHS = ['/sign-up/email', '/request-password-reset']

function changesEmail(token: string): boolean {
  const payload = token.split('.')[1]!
  return 'updateTo' in JSON.parse(Buffer.from(payload, 'base64url').toString())
}

function evenAnswers() {
  const floors = new WeakMap<Request, Promise<void>>()
  const matcher = ({ path }: { path?: string }) =>
    EVEN_ANSWER_PATHS.includes(path ?? '')
  return {
    id: 'even-answers',
    hooks: {
      before: [
        {
          matcher,
          handler: createAuthMiddleware(async ({ request }) => {
            if (request) floors.set(request, sleep(EVEN_ANSWER_MS))
          }),
        },
      ],
      after: [
        {
          matcher,
          handler: createAuthMiddleware(async ({ request }) => {
            if (request) await floors.get(request)
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin
}

function resetConfirmsEmail() {
  return {
    id: 'reset-confirms-email',
    init: (context) => ({
      options: {
        emailAndPassword: {
          enabled: true,
          onPasswordReset: async ({ user }) => {
            await context.internalAdapter.updateUser(user.id, {
              emailVerified: true,
            })
          },
        },
      },
    }),
  } satisfies BetterAuthPlugin
}

export function mailAuth(appUrl: string, mailer: Mailer) {
  const verifyUrl = (token: string, returnTo: string) =>
    `${appUrl}/auth/verify-email?token=${token}&callbackURL=${encodeURIComponent(appUrl + returnTo)}`

  return {
    emailAndPassword: {
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: RESET_LINK_SECONDS,
      sendResetPassword: async ({ user, token }, request) => {
        const returnTo = encodeURIComponent(`${appUrl}/reset-password`)
        mailer.send(
          'reset',
          user.email,
          `${appUrl}/auth/reset-password/${token}?callbackURL=${returnTo}`,
          request,
        )
      },
      onExistingUserSignUp: async ({ user }, request) => {
        mailer.send('account-exists', user.email, `${appUrl}/login`, request)
      },
    },
    emailVerification: {
      expiresIn: CONFIRM_LINK_SECONDS,
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, token }, request) => {
        if (changesEmail(token)) {
          mailer.send(
            'change-confirm',
            user.email,
            verifyUrl(token, '/family?mail=changed'),
            request,
          )
        } else {
          mailer.send(
            'confirm',
            user.email,
            verifyUrl(token, '/login?mail=confirmed'),
            request,
          )
        }
      },
    },
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, token }, request) => {
        mailer.send(
          'change-approve',
          user.email,
          verifyUrl(token, '/family?mail=approved'),
          request,
        )
      },
    },
    rateLimitRules: Object.fromEntries(
      MAIL_PATHS.map((path) => [
        path,
        { window: HOUR_SECONDS, max: MAIL_REQUESTS_PER_HOUR },
      ]),
    ),
    plugins: [evenAnswers(), resetConfirmsEmail()],
  } satisfies {
    emailAndPassword: Partial<BetterAuthOptions['emailAndPassword']>
    emailVerification: BetterAuthOptions['emailVerification']
    changeEmail: NonNullable<BetterAuthOptions['user']>['changeEmail']
    rateLimitRules: NonNullable<BetterAuthOptions['rateLimit']>['customRules']
    plugins: BetterAuthPlugin[]
  }
}
