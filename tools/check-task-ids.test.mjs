import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trackerRefLines } from './check-task-ids.mjs'

const id = (n) => ['MER', n].join('-')

test('рядок з ідентифікатором задачі будь-де у файлі падає, з номером рядка', () => {
  assert.deepEqual(
    trackerRefLines(`ok\ntest('${id(1)}: x')\n-- ${id(240)} у SQL`),
    [2, 3],
  )
})

test('посилання на трекер падає навіть без ідентифікатора', () => {
  assert.deepEqual(
    trackerRefLines(`див. https://${['linear', 'app'].join('.')}/team/doc\n`),
    [1],
  )
})

test('схожі слова не плутаються з ідентифікатором', () => {
  assert.deepEqual(
    trackerRefLines('SUMMER-1 і MER- без номера, MERIDIAN-2\n'),
    [],
  )
})
