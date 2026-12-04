import { test } from 'node:test'
import assert from 'node:assert/strict'

import { enqueue, enqueueStart } from './db.ts'

const tick = () => new Promise((resolve) => setTimeout(resolve, 5))

test('операції з базою йдуть по черзі: наступна стартує лише після попередньої', async () => {
  const log: Array<string> = []
  const first = enqueue(async () => {
    log.push('connect:start')
    await tick()
    log.push('connect:end')
  })
  const second = enqueue(async () => {
    log.push('disconnect:start')
    await tick()
    log.push('disconnect:end')
  })
  await Promise.all([first, second])
  assert.deepEqual(log, [
    'connect:start',
    'connect:end',
    'disconnect:start',
    'disconnect:end',
  ])
})

test('відмова однієї операції не рве чергу й доходить до того, хто її чекав', async () => {
  const failed = enqueue(() => Promise.reject(new Error('connect failed')))
  const next = enqueue(() => Promise.resolve('opened'))
  await assert.rejects(failed, /connect failed/)
  assert.equal(await next, 'opened')
})

test('відмова операції, результат якої ніхто не чекає, не стає необробленою', async (t) => {
  const unhandled = t.mock.fn()
  process.on('unhandledRejection', unhandled)
  t.after(() => process.off('unhandledRejection', unhandled))
  void enqueue(() => Promise.reject(new Error('disconnect failed')))
  await tick()
  assert.equal(unhandled.mock.callCount(), 0)
})

test(
  'черга тримає лише старт з’єднання: вихід не чекає з’єднання, що ніколи не завершиться',
  { timeout: 1000 },
  async () => {
    const log: Array<string> = []
    void enqueueStart(async () => {
      log.push('connect:start')
      return { running: new Promise<void>(() => {}) }
    })
    await enqueue(async () => {
      log.push('disconnect')
    })
    assert.deepEqual(log, ['connect:start', 'disconnect'])
  },
)

test('відмова з’єднання після старту доходить до того, хто його чекав', async () => {
  const connecting = enqueueStart(async () => ({
    running: Promise.reject(new Error('connect failed')),
  }))
  await assert.rejects(connecting, /connect failed/)
  assert.equal(await enqueue(() => Promise.resolve('next')), 'next')
})
