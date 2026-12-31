import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware, requestPasswordReset } from 'better-auth/api'
import type { Mailer } from './mailer.ts'

const HOUR_SECONDS = 60 * 60
export const RESET_LINK_SECONDS = HOUR_SECONDS
export const CONFIRM_LINK_SECONDS = 24 * HOUR_SECONDS
export const MAIL_REQUESTS_PER_HOUR = 10

const MAIL_PATHS = [
  '/sign-up/email',
  '/send-verification-email',
  '/request-password-reset',
  '/change-email',
]

function changesEmail(token: string): boolean {
  const payload = token.split('.')[1]!
  return 'updateTo' in JSON.parse(Buffer.from(payload, 'base64url').toString())
}

function answerResetFirst() {
  return {
    id: 'answer-reset-first',
    hooks: {
      before: [
        {
          matcher: ({ path }) => path === '/request-password-reset',
          handler: createAuthMiddleware(async (ctx) => {
            const { body, headers, request, context } = ctx
            requestPasswordReset({ body, headers, request, context }).catch(
              () => {
                console.error('запит на новий пароль не виконано')
              },
            )
            return ctx.json({ status: true })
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
    plugins: [answerResetFirst(), resetConfirmsEmail()],
  } satisfies {
    emailAndPassword: Partial<BetterAuthOptions['emailAndPassword']>
    emailVerification: BetterAuthOptions['emailVerification']
    changeEmail: NonNullable<BetterAuthOptions['user']>['changeEmail']
    rateLimitRules: NonNullable<BetterAuthOptions['rateLimit']>['customRules']
    plugins: BetterAuthPlugin[]
  }
}
