import { useCallback, useEffect, useRef, useState } from 'react'

const JUST_BOUGHT_MS = 900

const NOTHING_JUST_BOUGHT: ReadonlySet<string> = new Set()

const TO_BUY_ROW = '[data-check-row][aria-pressed="false"]'

export function neighbourIndex(index: number, count: number): number {
  return Math.min(index, count - 1)
}

type FocusedRow = { element: Element; index: number }

export function useJustBought() {
  const [justBought, setJustBought] =
    useState<ReadonlySet<string>>(NOTHING_JUST_BOUGHT)

  const focusedRow = useRef<FocusedRow | null>(null)

  const markBought = useCallback((key: string) => {
    const active = document.activeElement
    if (active?.matches(TO_BUY_ROW)) {
      focusedRow.current = {
        element: active,
        index: [...document.querySelectorAll(TO_BUY_ROW)].indexOf(active),
      }
    }
    setJustBought((keys) => new Set(keys).add(key))
    window.setTimeout(
      () =>
        setJustBought((keys) => {
          const next = new Set(keys)
          next.delete(key)
          return next
        }),
      JUST_BOUGHT_MS,
    )
  }, [])

  useEffect(() => {
    const row = focusedRow.current
    if (!row || row.element.isConnected) return
    focusedRow.current = null
    if (document.activeElement !== document.body) return
    const rows = document.querySelectorAll<HTMLElement>(TO_BUY_ROW)
    if (rows.length) rows[neighbourIndex(row.index, rows.length)].focus()
  }, [justBought])

  return { justBought, markBought }
}

export function splitBought<TItem>(
  items: ReadonlyArray<TItem>,
  isChecked: (item: TItem) => boolean,
  keyOf: (item: TItem) => string,
  justBought: ReadonlySet<string>,
): { toBuy: Array<TItem>; bought: Array<TItem> } {
  const toBuy: Array<TItem> = []
  const bought: Array<TItem> = []
  for (const item of items) {
    if (isChecked(item) && !justBought.has(keyOf(item))) bought.push(item)
    else toBuy.push(item)
  }
  return { toBuy, bought }
}
