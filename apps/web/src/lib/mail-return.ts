const KINDS = ['confirmed', 'approved', 'changed', 'reset'] as const

export type MailReturn = { kind: (typeof KINDS)[number]; failed: boolean }

export function readMailReturn(href: string): MailReturn | null {
  const { searchParams } = new URL(href)
  const kind = KINDS.find((it) => it === searchParams.get('mail'))
  return kind ? { kind, failed: searchParams.has('error') } : null
}
