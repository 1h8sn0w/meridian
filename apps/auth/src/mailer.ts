import nodemailer from 'nodemailer'
import { letterLocale, LOGO, renderLetter } from './letters/letters.ts'
import type { Letter, LetterKind } from './letters/letters.ts'

export const LETTERS_PER_HOUR = 3
const HOUR_MS = 60 * 60 * 1000

export type OutgoingLetter = Letter & { from: string; to: string }

export type Deliver = (letter: OutgoingLetter) => Promise<unknown>

export function smtpDelivery(smtpUrl: string): Deliver {
  const transport = nodemailer.createTransport(smtpUrl)
  return (letter) =>
    transport.sendMail({
      ...letter,
      attachments: [LOGO],
      headers: { 'Auto-Submitted': 'auto-generated' },
      disableFileAccess: true,
      disableUrlAccess: true,
    })
}

function reasonOf(error: unknown): string {
  const { code, responseCode } = (error ?? {}) as Record<string, unknown>
  return [code, responseCode].filter(Boolean).join(' ') || 'невідома помилка'
}

export function createMailer(from: string, deliver: Deliver) {
  const recent = new Map<string, { count: number; until: number }>()

  const withinLimit = (key: string): boolean => {
    const now = Date.now()
    for (const [sentKey, { until }] of recent) {
      if (until <= now) recent.delete(sentKey)
    }
    const entry = recent.get(key) ?? { count: 0, until: now + HOUR_MS }
    entry.count += 1
    recent.set(key, entry)
    return entry.count <= LETTERS_PER_HOUR
  }

  return {
    send(
      kind: LetterKind,
      to: string,
      url: string,
      request: Request | undefined,
    ): void {
      if (!withinLimit(`${kind} ${to.toLowerCase()}`)) {
        console.warn(`лист ${kind} не надіслано: ліміт на адресу`)
        return
      }
      const locale = letterLocale(
        request?.headers.get('accept-language') ?? null,
      )
      deliver({ from, to, ...renderLetter(kind, locale, url) }).catch(
        (error: unknown) => {
          console.error(`лист ${kind} не надіслано: ${reasonOf(error)}`)
        },
      )
    },
  }
}

export type Mailer = ReturnType<typeof createMailer>
