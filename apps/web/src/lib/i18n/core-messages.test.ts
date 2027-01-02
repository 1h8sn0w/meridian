import { test } from 'node:test'
import assert from 'node:assert/strict'
import type {
  GenerateFailure,
  PlanFlag,
  SlotFailure,
  SwapReason,
  WeekWarning,
} from '@meridian/core'
import { de } from './de.ts'
import { en } from './en.ts'
import { pl } from './pl.ts'
import { uk } from './uk.ts'

const WARNINGS: ReadonlyArray<[WeekWarning, string]> = [
  [
    { code: 'caloriesUnknown', portion: 'Ч', count: 1 },
    'Страв без калорійності для порції Ч: 1. Застосунок не взяв їх у план, бо рахує калорійність дня лише за відомими цифрами. Щоб вони потрапляли в план, впишіть їхню калорійність на екрані «Страви».',
  ],
  [
    { code: 'corridorWidened', corridor: 0, used: 50 },
    'Не вдалося втримати калорійність у межах ±0 ккал від цілі. Допустиме відхилення збільшено до ±50 ккал.',
  ],
  [
    { code: 'mixBlockedByDislikes' },
    'Без страв із позначкою «не подобається» лишилися страви лише одного плану дієтолога. Тому поєднати різні плани не вдалося.',
  ],
  [
    { code: 'mixImpossible' },
    'Усі ваші страви є в одному плані дієтолога, тому поєднати різні плани не вийде.',
  ],
  [
    { code: 'mixFailed' },
    'Не вдалося поєднати різні плани дієтолога. Тиждень складено зі страв одного плану.',
  ],
  [
    { code: 'mixFailedCorridorWidened', used: 150 },
    'Допустиме відхилення від цілі збільшено до ±150 ккал.',
  ],
  [
    { code: 'dislikedKept' },
    'Без страв із позначкою «не подобається» скласти тиждень не вдалося, тому вони лишилися в плані. Приберіть позначку або додайте інші страви.',
  ],
]

const GENERATE_FAILURES: ReadonlyArray<[GenerateFailure, string]> = [
  [
    { code: 'invalidTarget' },
    'Ціль калорійності на день має бути більшою за 0. Виправте її в профілі.',
  ],
  [
    {
      code: 'poolShortage',
      antiRepeatDays: 3,
      shortage: [
        { type: 'dinner', have: 1, need: 3 },
        { type: 'snack', have: 0, need: 3 },
      ],
    },
    'Страв замало, щоб скласти тиждень. Одна страва може бути в плані не частіше ніж раз на 3 дні, тому на кожен прийом їжі потрібно щонайменше 3 страви з калорійністю. Зараз є: Вечеря — 1 із 3; Перекус — 0 із 3. Додайте страви на екрані «Страви» або зменшіть кількість днів у розділі «Повтори страв» на екрані «Сьогодні».',
  ],
  [
    { code: 'noFit', target: 5000, corridor: 500 },
    'Не вдалося скласти тиждень на 5000 ккал/день, навіть із відхиленням ±500 ккал. Змініть ціль у профілі або додайте страви.',
  ],
  [{ code: 'emptyPool' }, 'Страв ще немає. Додайте їх на екрані «Страви».'],
]

const SLOT_FAILURES: ReadonlyArray<[SlotFailure, string]> = [
  [
    { code: 'noDay', day: 43 },
    'У плані немає дня № 43. Складіть тиждень заново.',
  ],
  [
    { code: 'unknownSlot', slot: 'brunch' },
    'Застосунок не знає прийому їжі «brunch». Складіть тиждень заново.',
  ],
  [
    { code: 'noSlot', day: 1, slot: 'snack' },
    'У дні № 1 немає прийому їжі «Перекус». Складіть тиждень заново.',
  ],
  [
    {
      code: 'typeMismatch',
      meal: 'Omelette',
      mealType: 'dinner',
      slot: 'lunch',
    },
    'Страва «Omelette» — це вечеря, а потрібна страва для обіду. Виберіть іншу.',
  ],
]

const REASONS: ReadonlyArray<[SwapReason, string]> = [
  ['dayIncomplete', 'калорійність дня неповна'],
  ['outsideCorridor', 'поза межами цілі'],
  ['repeatSoon', 'повтор зарано'],
  ['breaksMix', 'тиждень з одного плану'],
]

const PLAN_FLAGS: ReadonlyArray<[PlanFlag, string]> = [
  [
    'dessert-split',
    'Назву відділено від опису порції. Перевірте, чи правильно.',
  ],
  ['dup', 'Страва з такою назвою вже є вище.'],
  ['no-kcal', 'У PDF немає калорійності. Впишіть її, щоб додати страву.'],
]

const CYRILLIC_EXCEPT_PORTION = /[А-ЕЗ-ЦШ-ЯЄІЇҐа-яєіїґ]/u

test('кожне попередження тижня має свій український текст', () => {
  for (const [warning, text] of WARNINGS) {
    assert.equal(uk.week.warning(warning), text)
  }
})

test('кожна відмова генератора й заміни має свій український текст', () => {
  for (const [failure, text] of GENERATE_FAILURES) {
    assert.equal(uk.week.failure(failure), text)
  }
  for (const [failure, text] of SLOT_FAILURES) {
    assert.equal(uk.swap.failure(failure), text)
  }
  for (const [reason, text] of REASONS) {
    assert.equal(uk.swap.reason[reason], text)
  }
})

test('кожна позначка розбору PDF має свій український текст', () => {
  for (const [flag, text] of PLAN_FLAGS) {
    assert.equal(uk.pdf.flag[flag], text)
  }
})

test('український текст називає поле, кнопку чи розділ так, як вони підписані', () => {
  const { antiRepeat, common, forms, mealHours, pdf, profiles, recipe, week } =
    uk
  const quotes: ReadonlyArray<[string, string]> = [
    [forms.targetPositive, profiles.target],
    [forms.corridorNonNegative, profiles.corridorField],
    [forms.notNumber(forms.goalProtein), common.macroFields.protein],
    [forms.notNumber(forms.goalFat), common.macroFields.fat],
    [forms.notNumber(forms.goalCarbs), common.macroFields.carbs],
    [forms.notNumber(forms.prepTime), recipe.prepTime],
    [forms.servingsNumber, recipe.servingsField],
    [forms.servingsWhole, pdf.servings],
    [week.noPlan, week.generate],
    [week.poolShortage([], 3), antiRepeat.title],
    [uk.today.noWindows, mealHours.title],
    [uk.errors.auth.account_not_linked, uk.family.signInMethods],
    [uk.errors.auth.EMAIL_PASSWORD_SIGN_UP_DISABLED, uk.auth.continueWith('…')],
    [pdf.archiveFailed(''), pdf.archive],
  ]
  for (const [text, label] of quotes) {
    assert.ok(text.includes('«' + label + '»'), label + ' ← ' + text)
  }
})

test('відмова через давній вхід кожною мовою називає кнопку виходу так, як вона підписана', () => {
  for (const t of [uk, en, pl, de]) {
    assert.match(t.errors.auth.SESSION_NOT_FRESH, RegExp(t.auth.signOut))
  }
})

test('кожен переклад має текст без кирилиці для кожного коду ядра', () => {
  for (const t of [en, pl, de]) {
    const texts = [
      ...WARNINGS.map(([warning]) => t.week.warning(warning)),
      ...GENERATE_FAILURES.map(([failure]) => t.week.failure(failure)),
      ...SLOT_FAILURES.map(([failure]) => t.swap.failure(failure)),
      ...REASONS.map(([reason]) => t.swap.reason[reason]),
      ...Object.values(t.pdf.flag),
    ]
    for (const text of texts) {
      assert.ok(text.trim(), 'порожній текст')
      assert.doesNotMatch(text, CYRILLIC_EXCEPT_PORTION, text)
    }
  }
})

test('англійська нестача пулу рахує множини англійською', () => {
  assert.match(
    en.week.poolShortage([{ type: 'lunch', have: 0, need: 1 }], 1),
    /once every 1 day” needs at least 1 meal of each type/,
  )
})
