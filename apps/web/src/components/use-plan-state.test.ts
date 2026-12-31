import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Row } from '@meridian/core'

const device: {
  profileId: string
  tables: Record<string, Array<Row>>
  loading: string
} = { profileId: '', tables: {}, loading: '' }

const boundary = {
  useQuery: (sql: string) => {
    const table = / FROM (\w+)/.exec(sql)?.[1] ?? ''
    return {
      data: device.tables[table] ?? [],
      isLoading: device.loading === table,
    }
  },
  useStoredChoice: () => [device.profileId, () => {}],
  useRegenerateWeek: (input: unknown) => input,
}
Object.assign(globalThis, { boundary })

const STUBS: Partial<Record<string, keyof typeof boundary>> = {
  '@powersync/react': 'useQuery',
  './device-choice': 'useStoredChoice',
  './RegenerateWeek': 'useRegenerateWeek',
}

registerHooks({
  resolve(specifier, context, next) {
    const name = STUBS[specifier]
    if (name) {
      return {
        url: `data:text/javascript,export const { ${name} } = globalThis.boundary`,
        shortCircuit: true,
      }
    }
    const extensionless = /^\..*\/[^./]+$/.test(specifier)
    return next(extensionless ? specifier + '.ts' : specifier, context)
  },
})

const { usePlanState } = await import('./use-plan-state.ts')

const TODAY = '2026-09-02'

const meal = (id: string): Row => ({
  id,
  name: id,
  type: 'lunch',
  calories: 500,
  calories_w: 400,
})

const profile = (id: string, more: Row = {}): Row => ({
  id,
  name: id,
  target_calories: 2000,
  corridor: 100,
  ...more,
})

function planState() {
  let state: ReturnType<typeof usePlanState> | undefined
  renderToStaticMarkup(
    createElement(() => {
      state = usePlanState({ familyId: 'f', todayKey: TODAY })
      return null
    }),
  )
  assert.ok(state)
  return state
}

const swapIds = () => planState().swapInput?.pool.map(({ id }) => id)

beforeEach(() => {
  device.profileId = 'owner'
  device.loading = ''
  device.tables = {
    meal: [meal('on'), meal('off')],
    profile: [profile('owner', { meal_ids: '["on"]' })],
    week_plan: [{ id: 'w', profile_id: 'owner', start_date: TODAY }],
  }
})

test('заміна не пропонує страви, вимкненої для профілю', () => {
  assert.deepEqual(swapIds(), ['on'])
})

test('профіль без обмежень замінює з усього пулу', () => {
  device.tables.profile = [profile('owner')]
  assert.deepEqual(swapIds(), ['on', 'off'])
})

test('у спільному плані заміна бере список страв і порцію власника, а не глядача', () => {
  device.profileId = 'viewer'
  device.tables.profile = [
    profile('owner', { meal_ids: '["on"]', portion: 'Ж' }),
    profile('viewer', {
      meal_ids: '["off"]',
      portion: 'Ч',
      shared_plan_with: 'owner',
    }),
  ]
  assert.deepEqual(swapIds(), ['on'])
  assert.equal(planState().swapInput?.ownerPortion, 'Ж')
})

test('план не готовий, доки не прочитано антиповтор', () => {
  assert.equal(planState().isLoading, false)
  device.loading = 'family_settings'
  assert.equal(planState().isLoading, true)
})

test('кожен екран бере вхід вікна заміни з usePlanState і не рахує пул сам', () => {
  const dir = new URL('./', import.meta.url)
  const screens = readdirSync(dir)
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => ({ file, source: readFileSync(new URL(file, dir), 'utf8') }))
    .filter(({ source }) => source.includes('<SwapDialog'))
  assert.deepEqual(
    screens.map(({ file }) => file),
    ['TodayScreen.tsx', 'WeekScreen.tsx'],
  )
  for (const { file, source } of screens) {
    assert.match(source, /<SwapDialog\s+\{\.\.\.plan\.swapInput\}/, file)
    assert.doesNotMatch(source, /\bpool=/, file)
  }
})
