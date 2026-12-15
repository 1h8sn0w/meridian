import { test } from 'node:test'
import assert from 'node:assert/strict'

import { capReference, inkBox } from './ink-center.ts'

const row = (...alphas: Array<number>) =>
  alphas.flatMap((alpha) => [0, 0, 0, alpha])

test('рамка чорнила — пікселі з покриттям від половини', () => {
  const rgba = [
    ...row(0, 127, 0, 0, 0),
    ...row(0, 40, 200, 0, 0),
    ...row(0, 0, 255, 255, 128),
  ]
  assert.deepEqual(inkBox(rgba, 5), { left: 2, right: 5, top: 1 })
})

test('без чорнила рамки немає', () => {
  assert.equal(inkBox(row(0, 127, 0), 3), null)
})

test('висоту великої літери міряє літера тієї ж писемності', () => {
  assert.equal(capReference('Ї2'), 'Н')
  assert.equal(capReference('🍓Я'), 'Н')
  assert.equal(capReference('Ł3'), 'H')
  assert.equal(capReference('Ωμ'), 'Ω')
  assert.equal(capReference('Άρης'), 'Α')
  assert.equal(capReference('?'), '?')
})
