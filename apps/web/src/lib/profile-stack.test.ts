import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  STACK_NARROW,
  STACK_WIDE,
  activeFirst,
  findProfiles,
  hiddenCount,
  profileInitials,
} from './profile-stack.ts'

const family = ['Анна', 'Богдан', 'Віра', 'Гліб'].map((name, index) => ({
  id: 'p' + index,
  name,
}))

test('активний профіль іде першим, решта — у своєму порядку', () => {
  assert.deepEqual(
    activeFirst(family, 'p2').map((p) => p.name),
    ['Віра', 'Анна', 'Богдан', 'Гліб'],
  )
})

test('«+N» рахує лише те, що не влізло в стек, і не буває від’ємним', () => {
  assert.equal(hiddenCount(10, STACK_NARROW), 8)
  assert.equal(hiddenCount(10, STACK_WIDE), 7)
  assert.equal(hiddenCount(3, STACK_WIDE), 0)
  assert.equal(hiddenCount(1, STACK_NARROW), 0)
})

test('пошук профілю — за частиною імені без регістру, порожній запит — усі', () => {
  assert.deepEqual(
    findProfiles(family, '  ві ').map((p) => p.name),
    ['Віра'],
  )
  assert.equal(findProfiles(family, '').length, family.length)
  assert.equal(findProfiles(family, 'хтось').length, 0)
})

const initialsOf = (...names: Array<string>) => {
  const profiles = names.map((name) => ({ name }))
  return profiles.map(profileInitials(profiles))
}

test('різні перші літери — одна літера', () => {
  assert.deepEqual(initialsOf('анна', 'Богдан', ' віра '), ['А', 'Б', 'В'])
})

test('однакова перша літера — перші літери двох слів або дві літери слова', () => {
  assert.deepEqual(initialsOf('Користувач 1', 'Користувач 2', 'Анна'), [
    'К1',
    'К2',
    'А',
  ])
  assert.deepEqual(initialsOf('Мама Оля', 'марко', 'Мирон'), ['МО', 'Ма', 'Ми'])
})

test('порожнє ім’я — «?», емодзі не ріжеться навпіл', () => {
  assert.deepEqual(initialsOf('', '   '), ['?', '?'])
  assert.deepEqual(initialsOf('🍓 Ягідка', '🍓 Торт'), ['🍓Я', '🍓Т'])
  assert.deepEqual(initialsOf('🍓'), ['🍓'])
})
