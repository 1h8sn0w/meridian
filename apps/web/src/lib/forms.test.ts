import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  fieldText,
  linesFromText,
  nutritionDraft,
  validateMeal,
  validatePlanEntry,
  validateProfile,
  validateRecipe,
} from './forms.ts'
import type {
  MealDraft,
  NutritionDraft,
  PlanEntryDraft,
  ProfileDraft,
  RecipeDraft,
} from './forms.ts'
import type { AppProfile } from './data/model.ts'
import { ingredientsToText } from './meal-text.ts'

const MEAL: MealDraft = {
  name: ' Гречка ',
  type: 'lunch',
  nutrition: nutritionDraft(null),
  ingredients: '',
  portions: '',
  source: '',
  sourceUrl: '',
  gerd: false,
  sourceIssues: '',
}

const PROFILE: ProfileDraft = {
  id: null,
  name: 'Профіль 1',
  targetCalories: '1800',
  corridor: '100',
  color: '#4f9dff',
  portion: '',
  sharedPlanWith: '',
  goalProtein: '',
  goalFat: '',
  goalCarbs: '',
  mealIds: null,
  withSnack: true,
}

const RECIPE: RecipeDraft = {
  steps: '',
  prepTime: '',
  servings: '',
  photo: null,
}

const ENTRY: PlanEntryDraft = {
  name: 'Омлет',
  type: 'breakfast',
  calories: { Ж: '', Ч: '320' },
  servings: '',
  source: 'План 1',
  ingredients: '',
  portions: '',
  steps: '',
}

const profile = (
  id: string,
  name: string,
  sharedPlanWith: string | null = null,
): AppProfile => ({
  id,
  name,
  targetCalories: 1800,
  corridor: 100,
  portion: null,
  sharedPlanWith,
  goalProtein: null,
  goalFat: null,
  goalCarbs: null,
  withSnack: true,
  mealIds: null,
  color: '#4f9dff',
})

function withPortion(
  letter: 'Ж' | 'Ч',
  patch: Partial<NutritionDraft>,
): MealDraft {
  return {
    ...MEAL,
    nutrition: {
      ...MEAL.nutrition,
      [letter]: { ...MEAL.nutrition[letter], ...patch },
    },
  }
}

function input<T>(checked: { input: T } | { error: string }): T {
  if ('error' in checked) assert.fail(checked.error)
  return checked.input
}

function error(checked: { input: unknown } | { error: string }): string {
  if (!('error' in checked)) assert.fail('очікувалась помилка')
  return checked.error
}

test('порожнє поле страви лишається порожнім, а нуль — нулем', () => {
  const meal = input(validateMeal(withPortion('Ч', { protein: '0' })))
  assert.equal(meal.name, 'Гречка')
  assert.equal(meal.nutrition.Ч.calories, null)
  assert.equal(meal.nutrition.Ч.protein, 0)
  assert.equal(meal.nutrition.Ч.fat, null)
  assert.deepEqual(meal.nutrition.Ж, {
    calories: null,
    protein: null,
    fat: null,
    carbs: null,
  })
})

test('цифри порцій Ж і Ч зберігаються окремо й повертаються в чернетку', () => {
  const draft = withPortion('Ж', { calories: '410', fat: '12,5' })
  const meal = input(
    validateMeal({
      ...draft,
      nutrition: {
        ...draft.nutrition,
        Ч: { ...draft.nutrition.Ч, calories: '520' },
      },
    }),
  )
  assert.equal(meal.nutrition.Ж.calories, 410)
  assert.equal(meal.nutrition.Ж.fat, 12.5)
  assert.equal(meal.nutrition.Ч.calories, 520)
  assert.equal(meal.nutrition.Ч.fat, null)
  assert.deepEqual(nutritionDraft(meal).Ж, {
    calories: '410',
    protein: '',
    fat: '12.5',
    carbs: '',
  })
})

test('калорійність страви округлюється, БЖВ — ні, кома — десятковий роздільник', () => {
  const meal = input(
    validateMeal(withPortion('Ж', { calories: '320,6', carbs: '12,5' })),
  )
  assert.equal(meal.nutrition.Ж.calories, 321)
  assert.equal(meal.nutrition.Ж.carbs, 12.5)
})

test('не число й від’ємне в полі страви — помилка з назвою поля', () => {
  assert.match(
    error(validateMeal(withPortion('Ж', { fat: 'багато' }))),
    /У полі «Жири · порція Ж» має бути число/,
  )
  assert.match(
    error(validateMeal(withPortion('Ч', { calories: '-1' }))),
    /«Калорійність · порція Ч» має бути число, не менше за 0/,
  )
  assert.match(error(validateMeal({ ...MEAL, name: '  ' })), /назву страви/)
})

test('розбіжності в джерелі — по рядку, без порожніх', () => {
  const meal = input(validateMeal({ ...MEAL, sourceIssues: ' а \n\n б ' }))
  assert.deepEqual(meal.sourceIssues, ['а', 'б'])
})

test('посилання на рецепт: порожнє — null, https — як є, решта — помилка', () => {
  assert.equal(input(validateMeal(MEAL)).sourceUrl, null)
  assert.equal(
    input(validateMeal({ ...MEAL, sourceUrl: '  ' })).sourceUrl,
    null,
  )
  assert.equal(
    input(
      validateMeal({ ...MEAL, sourceUrl: ' https://recipes.example.com/a ' }),
    ).sourceUrl,
    'https://recipes.example.com/a',
  )
  for (const sourceUrl of [
    'http://recipes.example.com/a',
    'recipes.example.com/a',
    'javascript:alert(1)',
    'https://localhost/a',
  ]) {
    assert.match(
      error(validateMeal({ ...MEAL, sourceUrl })),
      /https:\/\//,
      sourceUrl,
    )
  }
})

test('ціль профілю обов’язкова й додатна, коридор — невід’ємний', () => {
  const ok = input(validateProfile({ ...PROFILE, corridor: '0' }, []))
  assert.equal(ok.corridor, 0)
  for (const targetCalories of ['', '0', 'багато']) {
    assert.match(
      error(validateProfile({ ...PROFILE, targetCalories }, [])),
      /«Ціль, ккал\/день» має бути число, більше за 0/,
    )
  }
  assert.match(
    error(validateProfile({ ...PROFILE, corridor: '' }, [])),
    /«Відхилення, ±ккал» має бути число, не менше за 0/,
  )
})

test('порожня ціль БЖВ профілю — «не задано», а не нуль', () => {
  const ok = input(validateProfile({ ...PROFILE, goalFat: '0' }, []))
  assert.equal(ok.goalProtein, null)
  assert.equal(ok.goalFat, 0)
  assert.match(
    error(validateProfile({ ...PROFILE, goalCarbs: 'x' }, [])),
    /У полі «Вуглеводи, г» має бути число/,
  )
})

test('спільний план: не з собою, не з профілем, який сам ділить чужий', () => {
  const profiles = [profile('a', 'А'), profile('b', 'Б', 'a')]
  assert.match(
    error(
      validateProfile({ ...PROFILE, id: 'a', sharedPlanWith: 'a' }, profiles),
    ),
    /із самим собою/,
  )
  assert.match(
    error(validateProfile({ ...PROFILE, sharedPlanWith: 'b' }, profiles)),
    /Виберіть профіль, який має власний план/,
  )
  assert.equal(
    input(validateProfile({ ...PROFILE, sharedPlanWith: 'a' }, profiles))
      .sharedPlanWith,
    'a',
  )
})

test('власник спільного плану не може сам стати залежним: ланцюг резолвиться лише на крок', () => {
  const profiles = [
    profile('a', 'А'),
    profile('b', 'Б', 'a'),
    profile('c', 'В'),
  ]
  assert.match(
    error(
      validateProfile(
        { ...PROFILE, id: 'a', name: 'А', sharedPlanWith: 'c' },
        profiles,
      ),
    ),
    /Планом профілю «А» уже користуються: «Б»/,
  )
})

test('новий профіль не рахує незалежні профілі своїми залежними', () => {
  const profiles = [profile('a', 'А'), profile('c', 'В')]
  assert.equal(
    input(validateProfile({ ...PROFILE, sharedPlanWith: 'a' }, profiles))
      .sharedPlanWith,
    'a',
  )
})

test('час і порції рецепта — цілі числа: колонки integer, і дріб упав би вже на вивантаженні', () => {
  const recipe = input(
    validateRecipe({ ...RECIPE, prepTime: '7,5', servings: '2' }),
  )
  assert.equal(recipe.prepTime, 8)
  assert.equal(recipe.servings, 2)
})

test('межі рецепта — ті самі, що CHECK-и схеми: час ≥ 0, порції > 0', () => {
  assert.equal(input(validateRecipe({ ...RECIPE, prepTime: '0' })).prepTime, 0)
  assert.match(
    error(validateRecipe({ ...RECIPE, prepTime: '-5' })),
    /«Час приготування, хв» має бути число, не менше за 0/,
  )
  assert.match(
    error(validateRecipe({ ...RECIPE, servings: '0' })),
    /більше за 0/,
  )
  assert.match(
    error(validateRecipe({ ...RECIPE, servings: 'дві' })),
    /має бути число/,
  )
  const empty = input(validateRecipe({ ...RECIPE, steps: ' крок 1 \n\n' }))
  assert.deepEqual(empty, {
    steps: ['крок 1'],
    prepTime: null,
    servings: null,
    photo: null,
  })
})

test('страва з PDF без калорійності в пул не йде: нуль був би вигаданим числом', () => {
  assert.match(
    error(validatePlanEntry({ ...ENTRY, calories: { Ж: '', Ч: ' ' } })),
    /Впишіть калорійність/,
  )
  assert.match(
    error(
      validatePlanEntry({ ...ENTRY, calories: { Ж: '410', Ч: '320 ккал' } }),
    ),
    /порції Ч має бути числом/,
  )
  assert.match(
    error(validatePlanEntry({ ...ENTRY, calories: { Ж: '-5', Ч: '320' } })),
    /порції Ж не може бути меншою за 0/,
  )
  assert.match(error(validatePlanEntry({ ...ENTRY, servings: '0' })), /Порції/)
})

test('страва з PDF не отримує БЖВ і ГЕРХ: «Ж»/«Ч» у плані — порції, а не жири', () => {
  const { meal, recipe } = input(validatePlanEntry(ENTRY))
  assert.deepEqual(meal.nutrition.Ч, {
    calories: 320,
    protein: null,
    fat: null,
    carbs: null,
  })
  assert.equal(meal.nutrition.Ж.calories, null)
  assert.equal(meal.gerd, false)
  assert.equal(recipe, null)
})

test('страва з PDF пише калорійність кожної заповненої порції, порожня лишається порожньою', () => {
  const both = input(
    validatePlanEntry({ ...ENTRY, calories: { Ж: '410,4', Ч: '640' } }),
  )
  assert.equal(both.meal.nutrition.Ж.calories, 410)
  assert.equal(both.meal.nutrition.Ч.calories, 640)
  const onlyW = input(
    validatePlanEntry({ ...ENTRY, calories: { Ж: '410', Ч: '' } }),
  )
  assert.equal(onlyW.meal.nutrition.Ж.calories, 410)
  assert.equal(onlyW.meal.nutrition.Ч.calories, null)
})

test('рецепт із PDF пишеться, лише коли є кроки чи порції, і без часу приготування', () => {
  const { recipe } = input(
    validatePlanEntry({ ...ENTRY, steps: 'Збити яйця\n', servings: '2' }),
  )
  assert.deepEqual(recipe, {
    steps: ['Збити яйця'],
    prepTime: null,
    servings: 2,
    photo: null,
  })
})

test('числове поле форми показує нуль, а відсутнє — порожнім', () => {
  assert.equal(fieldText(0), '0')
  assert.equal(fieldText(null), '')
  assert.equal(fieldText(undefined), '')
  assert.deepEqual(linesFromText(''), [])
})

test('збереження форми й підтвердження імпорту лишають 1500 г як є', () => {
  const ingredients = [{ name: 'борошно', amount: 1500, unit: 'г' }]
  const text = ingredientsToText(ingredients)
  assert.deepEqual(
    input(validateMeal({ ...MEAL, ingredients: text })).ingredients,
    ingredients,
  )
  assert.deepEqual(
    input(validatePlanEntry({ ...ENTRY, ingredients: text })).meal.ingredients,
    ingredients,
  )
})
