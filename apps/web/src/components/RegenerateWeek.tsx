import { useState } from 'react'
import { usePowerSync } from '@powersync/react'
import { generateWeek } from '@meridian/core'
import type { Meal, TastePrefs } from '@meridian/core'
import { manualSwapsAhead } from '../lib/data/model'
import type { AppProfile, WeekView } from '../lib/data/model'
import { saveWeek } from '../lib/data/mutations'
import { useMessages } from '../lib/i18n/use-messages'
import { ArrowsClockwise } from '@phosphor-icons/react'
import { Button, Sheet } from './ui'

export type RegenerateWeek = {
  busy: boolean
  error: string | null
  confirming: boolean
  swapsAhead: number
  start: () => void
  regenerate: () => Promise<void>
  cancel: () => void
}

export function useRegenerateWeek({
  familyId,
  ownerId,
  owner,
  meals,
  prefs,
  antiRepeatDays,
  precedingDays,
  view,
  todayKey,
  onStart,
}: {
  familyId: string
  ownerId: string | null
  owner: AppProfile | null
  meals: ReadonlyArray<Meal>
  prefs: TastePrefs
  antiRepeatDays: number
  precedingDays: Array<Array<string>>
  view: WeekView | null
  todayKey: string
  onStart?: () => void
}): RegenerateWeek {
  const db = usePowerSync()
  const t = useMessages().week
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  const regenerate = async () => {
    if (!owner || !ownerId) return
    setBusy(true)
    setError(null)
    onStart?.()
    try {
      const result = generateWeek(meals, {
        profile: owner,
        prefs,
        antiRepeatDays,
        days: view?.params.days,
        precedingDays,
      })
      if (!result.ok) {
        setError(t.failure(result.error))
        return
      }
      await saveWeek(db, familyId, {
        ownerId,
        startDate: todayKey,
        plan: result,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  const swapsAhead = view ? manualSwapsAhead(view) : 0

  return {
    busy,
    error,
    confirming,
    swapsAhead,
    start: () => (swapsAhead > 0 ? setConfirming(true) : void regenerate()),
    regenerate,
    cancel: () => setConfirming(false),
  }
}

export function RegenerateConfirm({ week }: { week: RegenerateWeek }) {
  const messages = useMessages()
  const t = messages.week
  if (!week.confirming) return null
  return (
    <Sheet title={t.confirmTitle} onClose={week.cancel}>
      {(close) => (
        <>
          <p className="mb-4 mt-0 text-sm leading-relaxed text-muted">
            {t.confirmText(week.swapsAhead)}
          </p>
          <div className="flex flex-col gap-2">
            <Button
              block
              variant="primary"
              onClick={() => {
                close()
                void week.regenerate()
              }}
            >
              <ArrowsClockwise aria-hidden size={18} weight="bold" />
              {t.confirm}
            </Button>
            <Button block onClick={close}>
              {messages.common.cancel}
            </Button>
          </div>
        </>
      )}
    </Sheet>
  )
}

export function RegenerateButton({
  week,
  label,
  disabled = false,
}: {
  week: RegenerateWeek
  label: string
  disabled?: boolean
}) {
  const t = useMessages().week
  return (
    <Button
      block
      variant="primary"
      disabled={week.busy || disabled}
      onClick={week.start}
    >
      <ArrowsClockwise
        aria-hidden
        size={18}
        weight="bold"
        className={week.busy ? 'motion-safe:animate-spin' : ''}
      />
      {week.busy ? t.generating : label}
    </Button>
  )
}
