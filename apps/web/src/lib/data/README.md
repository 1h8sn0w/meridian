# lib/data — читання й записи локальної бази

Екрани читають реактивними запитами до локального SQLite (`queries.ts`) і
пишуть через `mutations.ts`; жодна дія не чекає мережі. Окремого кешу
(TanStack Query) немає: реактивний запит і є кешем. Як записи доїжджають до
сервера — [`powersync`](../powersync/README.md).

| Файл | Що |
|------|-----|
| `queries.ts` | Хуки читання (`use…`) |
| `mutations.ts` | Усі записи в локальну базу |
| `model.ts` | Модель екранів поверх рядків: `AppProfile`, `WeekView`, `CalendarDayView` |
| `sql.ts` | Спільні шматки SQL: `LATEST_PLAN_ORDER`, `inList`, `placeholders`, `NO_DATE` |
| `pdf-import.ts` | Архів джерельного тексту в `pdf_import` |

## Фіча → де що лежить

| Фіча | Екран | Читання | Запис | Таблиця | Ядро |
|------|-------|---------|-------|---------|------|
| Пул страв | `MealsScreen`, `MealForm` | `useMeals`, `useMealUsage`, `usePlannedMealIds` | `insertMeal`, `updateMeal`, `deleteMeal`, `clearMeals` | `meal`, `plan_slot` | `provenance.ts` |
| Смаки | `MealsScreen`, `WeekScreen` | `useTastePrefs`, `prefOf` | `setMealPref` | `meal_pref` | `generator.ts` |
| Рецепт | `RecipeScreen` | `useRecipe`, `useMealDates` | `saveRecipe` | `recipe`, `plan_slot` | — |
| Профілі | `ProfilesSheet` | `useProfiles` | `insertProfile`, `updateProfile`, `deleteProfile` | `profile` | `profile.ts` |
| Тиждень | `WeekScreen`, `TodayScreen` | `useWeek`, `usePrecedingSlots` | `saveWeek` | `week_plan`, `plan_slot` | `generator.ts`, `calendar.ts` |
| Ручна заміна | `SwapDialog` | `usePlanState` (`swapInput`) | `replaceSlotMeal` | `plan_slot` | `replace.ts` |
| Календар | `CalendarScreen` | `useCalendarDays`, `useDayPlan`, `usePlannedDayCount` | — | `plan_slot` | `calendar.ts` |
| Покупки | `ShoppingScreen` | `useOwnerWeeks`, `useShoppingChecks`, `useShoppingExtras` | `setShoppingCheck`, `clearStaleChecks`, `saveWeek`, `addShoppingExtra`, `setShoppingExtraChecked`, `removeShoppingExtra`, `removeBoughtShoppingExtras` | `shopping_check`, `shopping_extra` | `shopping.ts` |
| Стартовий набір | `StarterSet` | — | `seedStarterMeals` | `meal`, `recipe` | `starter-set.ts` |
| Імпорт PDF | `PdfImportPanel` | `useMeals` | `insertMeal`, `saveRecipe`, `archivePlanSource` | `meal`, `recipe`, `pdf_import` | `parse-plan.ts` |
| Час прийомів | `TodayScreen` → `MealHoursPanel` | `useMealHours` через `lib/meal-windows.tsx` | `saveMealHours` | `family_settings` | — |
| Антиповтор | `TodayScreen` → `AntiRepeatPanel`; `usePlanState` | `useAntiRepeatDays` | `saveAntiRepeatDays` | `family_settings` | `generator.ts`, `replace.ts` |

Охоплення й період покупок і активний профіль — стан пристрою
([`lib`](../README.md#вибір-пристрою)).

## Правила записів

Для `mutations.ts` і `pdf-import.ts`:

- **`created_at` / `updated_at` не пишемо ніколи** — їх ставить сервер, тож LWW
  не залежить від годинника телефона.
- **Видалення — `softDelete`:** `deleted_at` замість DELETE, завжди з `AND
  deleted_at IS NULL`: повтор не зсуває час видаленому рядку (для LWW це
  нова зміна). Імена таблиць і колонок у SQL (`softDelete`, `upsert`) — лише
  літерали модуля, значення — параметрами.
- **`family_id` у кожному рядку**, інакше RLS сервера рядок не пропустить.
- **Порожнє лишається порожнім:** жодних `?? 0` чи `?? ''`. Булеві — 1/0,
  `jsonb` — рядком JSON (інакше CHECK `jsonb_typeof` відкине запис).
- **Виведений id** (`AGENTS.md`: `mealPrefId`, `shoppingCheckId`, `planSlotId`,
  `recipeId`, `starterMealId`) — лише для нового рядка; наявний шукається **за
  природним ключем** (у базах є рядки з випадковими id) і **без фільтра
  `deleted_at`**: знята й поставлена знову позначка — той самий рядок, що
  оживає; вставка зіткнулася б із ним по первинному ключу.

### saveWeek

Правила — у `mutations.test.ts`. Від `startDate` живі лише слоти нового
плану, **хоч би якому плану належали старі**: читання — за датою, не за
`week_plan_id`. `week_plan` видаляється лише з тією самою `start_date`:
раніший тримає ціль минулих днів (`useDayPlan`). План — від сьогодні, минуле
не переписується. Скасування свідомо немає (відновлений план переписав би
минуле чи був би коротшим) — екран питає підтвердження (`manualSwapsAhead`).

### replaceSlotMeal

Один UPDATE рядка `plan_slot` — одиниця LWW; ставить `swapped`.
`sources` плану перераховується з плану вже із заміною.

### updateMeal, insertMeal

Ручний ввід не ставить `calories_approx` і `macros_approx`. `updateMeal`
знімає кожну позначку, лише коли змінилася її цифра в будь-якій порції
(`nutritionChanges`): правка назви не має видати оцінку за точну. Цифри обох
порцій пишуться разом (`NUTRITION_COLUMNS`, `nutritionValues`), і в засіві
теж. `source_url` форма звіряє з `isSourceUrl` (`validateMeal`): CHECK
сервера відхилив би транзакцію назавжди.

### deleteMeal, clearMeals

**Страву з живого слота плану видалити не можна.** Sync віддає лише живі
рядки: м'яко видалена страва зникла б із пристрою, а посилання з `plan_slot`
лишилося б. «Страви» це блокують (`useMealUsage`); «Видалити всі страви» лишає
такі страви й каже скільки. Смаки й рецепти йдуть зі стравою; пакет
`clearMeals` позначено одним моментом, за ним їх і знаходять.

### seedStarterMeals

Id — `starterMealId(сім'я, ключ)`, тож засів ідемпотентний. Жива страва
лишається як є (її могли відредагувати); відсутня — вставка (м'яко видалений
рядок на сервері оживе, бо PUT дописує `deleted_at: null`); м'яко видалена
локально — оживає UPDATE. Рецепт — за правилом `saveRecipe`, «≈» і `source_url` — з набору,
фото — data-URL з мапи `photos` за `photoPath` (немає — `null`).

### saveRecipe

Індекс `recipe_meal_id_key` **не частковий**: ключ тримає і м'яко видалений
рядок. Тому перед записом — пошук за `meal_id`, а
порожній рецепт **лишається порожнім живим рядком**: м'яко видалений тримав би
ключ на сервері, і наступна вставка впала б. Нема рядка й даних — не
створюється. М'яко видалений рецепт буває лише в м'яко видаленої страви.

### setShoppingCheck

Зняття — `checked = 0`, а не видалення (`packages/db`, «Відбиток»). Порожні
`itemKey` чи `fingerprint` — нічого не пишемо: CHECK на сервері відкинув би
запис.

### clearStaleChecks

Правила — у `mutations.test.ts`. «Відбиток не мій» нічого не доводить: поки
перегенерований план іншого пристрою не приїхав, застарілий саме тутешній.
Тому прибирається лише рядок, старший за `STALE_CHECK_DAYS` (30, із запасом
довше за будь-який план; `days` не обмежений). Невивантажене (`updated_at
IS NULL`) і порожній відбиток — не чіпаються.

### deleteProfile

Профілі, що ділили план із видаленим, переходять на власний — інакше читали б
зниклий тиждень.

### saveMealHours / saveAntiRepeatDays

Рядок один (`familySettingsId`), шукається за `family_id`; стандартне —
`NULL`. Кожна функція пише лише свої колонки (`packages/db`, «Налаштування
сім'ї»).

### archivePlanSource

**`pdf_import` — через PostgREST, а не SQLite:** таблиця поза синхронізацією.
Страви імпортуються офлайн, архів — ні; його помилка не валить імпорт, а
показується окремо з повтором. `fileName` `null` — текст вставили руками.

## Правила читань

- **`useRead`:** рядки розбираються суворо (`rows.ts` у ядрі) і **порядково**:
  битий рядок стає текстом у `problems` поруч із даними, а не білим екраном;
  помилка самого запиту — теж `problems`. `reduce` бере вже розібрані
  елементи; що він замикає ззовні — у `deps`. Масив не літерал, тож
  `react-hooks` там вимкнено директивою, і повноту `deps` бачить лише рев'ю.
- **`useMeals(portion)` — страви в порції активного профілю**
  (`mealsForPortion`). Генератор, нестача пулу (`generationPool`) і заміна
  (`toWeekPlan(view, portion)`) рахують у порції власника плану
  (стеля — `packages/core`).
- **Слоти читаються за календарним ключем «профіль + дата», а не за
  `week_plan_id`** (`useWeek`, `useCalendarDays`; `usePrecedingSlots`
  — з усіх планів профілю, для антиповтору через межу тижнів): двоє офлайн генерують той самий
  тиждень — слоти зливаються, `week_plan` лишається два, а `week_plan_id`
  злитих слотів вказує на один.
- **Дублікат `(дата, слот)` розв'язується однаково на всіх пристроях:**
  `ORDER BY …, updated_at, id`, а `foldSlotRows` бере останній. `updated_at`
  пише лише сервер, тож нормалізація не потрібна; NULL (не вивантажений рядок)
  програє синхронізованому дублікату.

### LATEST_PLAN_ORDER

Одне «найпізніше покоління плану» для `useWeek`, `useDayPlan` і
`useOwnerWeeks` — інакше «Тиждень», календар і покупки взяли б різні плани.
`generated_at` у SQLite — текст з `T` (пристрій) або пробілом і `+00`
(реплікація): голий `ORDER BY generated_at` сортував би за роздільником.
Правила — у `sql.test.ts`; **не спрощувати до `ORDER BY generated_at DESC`**.

### useRecipe

За `meal_id`: фото завжди живе, а не копія в плані.
`null` — рецепта немає.

### SLOTS_WITH_PHOTO_FLAG, useRecipePhoto

Фото рецепта — data-URL до 800 px, тож слоти несуть лише `has_photo`:
`SlotRow` знає місце під мініатюру з першого рендеру. Фото читає
`useRecipePhoto` по рядку; збій — порожня плитка. Правила — `sql.test.ts`.

### useMealDates, usePlannedMealIds

Слоти власника плану від сьогодні (`SLOTS_FROM`), по одному на клітинку, як у
календарі: замінена страва в минулій версії слота не рахується. Для рецепта —
дні однієї страви, для «Страв» — множина id одним запитом на весь пул, а не
запит на кожен рядок.

### useProfiles

`created_at IS NULL` у сортуванні тримає щойно створений профіль у кінці до
приходу sync.

### useDayPlan

Ціль дати — найпізніший план із `start_date <= date`: після перегенерації
посеред тижня дні до її старту лишаються за попереднім. Немає плану чи чисел —
`null`, не «якась» ціль. Битий `start_date` ловить `mapRows`.

### useOwnerWeeks

Поточні плани всіх власників одним запитом (хуки в циклі не можна). Слоти
фільтруються датою свого плану в пам'яті. **Нижня межа вибірки — від сьогодні
(`PLAN_HISTORY_DAYS`, із запасом), а не з відповіді про плани:** `isLoading` на
зміну параметрів не підіймається, був би кадр «плани є, слотів немає». Порожній
список власників — `inList`, без планів — `NO_DATE`. Порядок `day_index, date,
updated_at, id` дає обом пристроям той самий id слота, а отже, і відбиток.

### useShoppingChecks

Фільтр за відбитком (`planFingerprint` ядра) **і є** скиданням списку після
перегенерації: старі позначки лишаються в базі, але не в новому списку. Порожній
відбиток не збігається ні з чим.

## Модель (`model.ts`)

- **Дірка в плані — не помилка даних.** Страва, видалена на іншому пристрої,
  зникає, а `plan_slot` лишається: `SlotView.meal` nullable, `missing` рахує
  рядки, `toWeekPlan` з порожнім слотом — `null` (коридор — за всіма слотами
  дня). `mixed`/`mixPossible` там `false`: заміна на них не дивиться.
- **Слота без рядка (перекус профілю без перекусу) у дні просто немає.**
  `windowsInPlan` звужує вікна прийомів до слотів плану; `snackSettingDrift`
  звіряє слоти з `withSnack` власника: перемкнутий перекус план бачить після
  перегенерації.
- `foldSlotRows` — один згорток для «Тижня» й «Календаря», щоб калорії й БЖВ
  не розійшлися; порядок слотів — хронологічний (`SLOT_ORDER`).
- `todayKey` — аргумент, а не годинник усередині: «сьогодні» рахується в
  одному місці.
- Битий JSON `sources`/`warnings` дає порожній підпис, а не схований план.
  `planWarnings` бере лише відомі коди `WeekWarning`: рядок (старий план) і
  код новішого клієнта відкидає.
  Колір профілю не `#rrggbb` — перший колір палітри, щоб не зник акцент.
- `CalendarDayView` — не `DayView`: день може належати будь-якому поколінню
  плану, тож без `isPast`/`dayIndex`.

## Відомі стелі (ponytail)

- Мініатюра `SlotRow` — повне фото, браузер лише зменшує його. Багато фото на
  екрані — апгрейд: колонка мініатюри з `saveRecipe` (міграція, sync).
- `source_url` пише лише засів відсутньої страви: сім'ї, засіяні до колонки,
  посилань не мають, доки страву не видалять і не додадуть знову. Апгрейд —
  дописувати `source_url` живим стравам набору без нього в `seedStarterMeals`.
- `isSourceUrl` (= CHECK сервера) не пускає великих літер у хості й домену
  `.укр`; апгрейд — міграція CHECK і вираз ядра.
