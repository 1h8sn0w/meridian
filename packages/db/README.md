# @meridian/db — схема Postgres

Міграції серверної БД V2 ([`migrations/`](migrations/README.md), там і що
робить кожна) — чистий SQL, який накочує `psql`. Джерело істини між
пристроями — цей Postgres; для інтерфейсу — локальний SQLite, який наповнює
PowerSync.

## Таблиці

| Таблиця | Що це |
|---------|-------|
| `family` | Сім'я — одиниця спільного доступу й синхронізації |
| `profile` | Профіль: ціль, коридор, порційна літера, підмножина пулу |
| `meal` | Страва з плану дієтолога |
| `recipe` | Рецептна частина страви: кроки, час, порції, фото |
| `week_plan` | Один результат генератора: параметри, коридор, джерела, попередження |
| `plan_slot` | Один прийом їжі одного дня — він же календар |
| `pdf_import` | Джерельний текст імпортованого плану (у V1 не зберігався) |
| `meal_pref` | Смак страви: «улюблене» / «не подобається» |
| `shopping_check` | Позначка «куплено» в списку покупок |
| `shopping_extra` | Свій пункт списку покупок поза планом |
| `family_settings` | Налаштування сім'ї: часові вікна прийомів (V1 `DEFAULT_WINDOWS`), антиповтор |
| `family_member` | Акаунт (`authn.user`) у сім'ї |
| `family_invite` | Одноразовий код запрошення |

Службовий набір sync скрізь: `id`, `family_id`, `created_at`, `updated_at`,
`deleted_at`. RLS — скрізь.

## Рішення, які тут прийняті

**Модель V1 переїхала як є.** `source` — план дієтолога для міксу;
`calories_approx` — «≈»; `portions` — дослівний текст.
Провенанс — правило в `packages/core`, не колонка.

**Списки — `jsonb`, а не таблиці.** Інгредієнт — рядок («овочі на вибір») або
`{name, amount?, unit?}`: кількість є лише тоді, коли вона однозначна в
джерелі, а колонки `amount`/`unit` довелося б чимось заповнювати. Те саме з
`portions`, `steps`, `sources`, `warnings`, `profile.meal_ids`.

**`recipe` — окремим рядком 1:1** через важкий `photo`. 1:1 —
сумнівна нормалізація; злиття в `meal` — одна міграція.

**`plan_slot` — це і є календар.** Ключ унікальності — `(profile_id, date,
slot)`, `day_index` — довідковий номер дня в тижні. Рядок слота — одиниця
конфлікту LWW. Страва в слоті — посиланням, а не знімком: від видалення страву
береже `deleted_at`. Калорійність дня — сума слотів, окремої колонки немає.

**Смак — таблиця `meal_pref`, а не колонка страви**: смак не з плану
дієтолога, не має ламати хеші демо-сіду і застигати в знімках плану.
Смаки спільні для сім'ї, як і пул.

**Відбиток — на кожному рядку `shopping_check`**: один рядок на сім'ю
став би найгарячішою точкою LWW, а так скидання — фільтр, не руйнівний запис.
Застарілі позначки клієнт прибирає м'яко й лише відлежані. `checked` — прапорець, а не
наявність рядка: зняти позначку — UPDATE для LWW, а не видалення проти чужої
вставки.

**Налаштування сім'ї — таблиця `family_settings`, а не колонки `family`**:
`family` поза публікацією. Рядок один (частковий
унікальний індекс, виведений id `familySettingsId`). Вікна — шість `integer`
у хвилинах доби під CHECK-ами: всі `NULL` (стандартні з коду) або всі задані
(`family_settings_meal_hours_complete`). Нові налаштування — колонками в той
самий рядок і окремим PATCH (як `anti_repeat_days`), щоб правки з
різних пристроїв не затирали одна одну.

**Калорійність — nullable:** «немає» — NULL, не нуль; «без калорій у пул не
беремо» тримає код.

**DELETE не має ніхто:** видалення — `deleted_at`, бо sync не довозить того,
чого в базі немає. Фізично — лише власник таблиць (`postgres`) руками.

**`family` без колонки `family_id`** — політика звіряє `id`.

**Сім'я клієнта — `public.current_family_id()`**, лише claim `family_id`
верхнього рівня JWT (гілку `app_metadata` прибрано в `0018`).

**Claim кладе сервіс `auth`** (`public.member_family_id`; хук
GoTrue `custom_access_token_hook` з `0004` видаляє `0018`) з `family_member` — на кожному `/auth/token`. Немає членства — немає
claim, і клієнт не бачить нічого: це нормальний стан нового акаунта
(`apps/auth/README.md`).

**Функція claim — `SECURITY DEFINER`** (`member_family_id`): політика «ця роль бачить усе» на `family_member` ламала б ізоляцію
сімей. EXECUTE має лише `meridian_auth`.

**Членство змінюють лише функції** (`create_family`, `create_family_invite`,
`accept_family_invite`, `SECURITY DEFINER`): у акаунта без сім'ї немає claim.
Акаунт вони беруть **із токена** (`public.current_user_id()`), не з аргументу.
Прямого запису в `family_member` і `family_invite` клієнт не має, лише `SELECT`
(`0019`): інакше член сім'ї вписав би чужий акаунт, зробив би
вічний код чи підмінив би чужу пошту.

**Один акаунт — одна сім'я:** у JWT один `family_id`, інакше RLS
недетермінована.

**Запрошення кодом, а не листом** (SMTP у стеку необов'язковий): 12 hex (48 біт) із
`gen_random_uuid()`, одноразовий, живе тиждень.

**FK з `family_member` на таблицю акаунтів немає:** `0004` старша за схему
`authn`, а міграції мають ставати на чистий Postgres по черзі.

## Що лишається на пристрої

Рішення по ключах V1: смаки
(`meridian.mealPrefs.v1`) і позначки «куплено» (`meridian.shopping.v1` →
`checked`, `fingerprint`) — на сервер (`meal_pref`, `shopping_check`).
Охоплення списку (`scope`), налаштування нагадувань (`meridian.app.v1` →
`reminders`), позначки надісланих (`remindersFired`) і активний профіль
(`meridian.profiles.v1` → `activeId`) — на пристрої.

Синхронізовані `remindersFired` погасили б нагадування іншої людини, а
`enabled` прив'язане до дозволу браузера. Охоплення й активний
профіль — фільтри показу.

## Застосувати міграції

Міграції накочує сам стек — одноразовий сервіс `migrate` (`compose.yaml`), і
все, що працює з даними, чекає на нього. Після зміни: `docker compose up
migrate`. Рядок підключення він збирає сам і йде в `db:5432`. Руками —
`pnpm db:migrate` (той самий скрипт із хоста: `DATABASE_URL` у середовищі,
`psql` у `PATH`).

Нова міграція — новий файл (`migrations/README.md`).

### Як це накочується

`migrate.sh` — `psql` плюс журнал застосованого; запуск `DATABASE_URL=… sh
migrate.sh`, без змінної — помилка з прикладом рядка.

- **Журнал — `migrations.applied`** у власній схемі: усе в `public` PostgREST
  віддає в API.
- **Один файл — одна транзакція** (`--single-transaction`, `ON_ERROR_STOP=1`),
  рядок у журнал — тією самою транзакцією. Невдала міграція не лишає ні
  напівзміненої бази, ні брехливого запису, а сервіс виходить із ненульовим
  кодом.
- **Порядок — за іменем файлу**, номер на початку обов'язковий.
- **Наприкінці — `NOTIFY pgrst, 'reload schema'`.** `rest` при оновленні стека
  не перезапускається, а без нього PostgREST тримає старий кеш схеми й
  відхиляє записи в нову колонку («column not found»), тож вивантаження
  синхронізації застрягають.
- **Ім'я файлу підставляється в SQL рядком, а не через `-v`:** змінні psql
  розгортає лише в тому, що читає сам (`-f`, stdin), а `-c` іде на сервер як
  є.
- **Паролі `meridian_auth` і `authenticator`** ставить `migrate.sh` після
  міграцій із `MERIDIAN_AUTH_PASSWORD` і `AUTHENTICATOR_PASSWORD`, на кожному
  старті: `roles.sql` на наявному томі вже не виконується. Без змінних (ручний
  `pnpm db:migrate`) крок пропускається.
- **Успадкований журнал drizzle** переноситься раз: N рядків у
  `drizzle.__drizzle_migrations` — N перших файлів застосовано, схема
  `drizzle` зникає. Інакше `0000` і `0002` накотилися б удруге й стек не
  піднявся б. Блок прибрати, коли не лишиться баз із журналом drizzle.

### Стартовий набір у `migrate.sh`

Шлях у контейнері — `STARTER_SET_PATH` (задає `compose.yaml`; на хості —
`STARTER_SET_FILE`, `infra/README.md`). Змінна не задана (ручний
`pnpm db:migrate`) — набору не торкаємось; файл непорожній — вміст іде в
`starter.starter_set`; порожній (`/dev/null`) — набір видаляється. Вміст читає
сам psql (`\set` зі зворотними лапками у heredoc): аргумент командного рядка в
Linux обмежено 128 КБ. Зіпсований JSON стек не зупиняє — попередження в
журналі, попередній набір лишається; повна перевірка — `pnpm starter:check`.
Фізичний `DELETE` тут свідомий: таблиця службова, поза синхронізацією, пише в
неї лише цей скрипт.

## Перевірити на чистому Postgres

Міграції не залежать від схеми `auth`. Ролі API мають існувати до них
(`infra/db/roles.sql`, у стеку його виконує образ `db`):

```bash
docker run -d --name mer-pg -e POSTGRES_PASSWORD=postgres -p 55432:5432 postgres:17
export DATABASE_URL=postgresql://postgres:postgres@localhost:55432/postgres
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f infra/db/roles.sql
pnpm db:migrate
psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f packages/db/privileges.test.sql
psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f packages/db/provider-tokens.test.sql
psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f packages/db/member-email.test.sql
```

Те саме робить job `db` у `ci.yml`. Усі тести — в `ROLLBACK`.

**`provider-tokens.test.sql`** двічі виконує `0021` на вигаданих акаунтах:
токенів немає, решта колонок `authn.account` та сама.

**`member-email.test.sql`** міняє пошту акаунта під `meridian_auth` і чекає її в
`family_member`, а в інших членів — без змін.

**`privileges.test.sql`** звіряє права `anon`, `authenticated`,
`authenticator`, `powersync_role` і `meridian_auth` на кожну таблицю
`public` з очікуваним списком і проходить сім'ю, код і вступ через RPC під
`authenticated`; прямий запис у `family_member` і `family_invite` має впасти
з `insufficient_privilege`.

RLS: `SET ROLE authenticated`, `select set_config('request.jwt.claims',
'{"family_id":"…"}', false)` — видно рівно рядки своєї сім'ї. Функції `0004_auth.sql` —
claims із `sub`, `public.create_family(…)`. Claim у токен кладе сервіс `auth`
(`member_family_id`), не хук.

## Якщо додаєте таблицю

Чотири речі в одній міграції:

1. службовий набір sync і `ENABLE ROW LEVEL SECURITY`;
2. політику по `family_id` — без неї таблиця мовчить;
3. тригер `touch_updated_at` і GRANT `SELECT, INSERT, UPDATE` (без DELETE),
   ті самі права — рядками в `privileges.test.sql`;
4. **таблицю в публікацію `powersync`** (перелічує таблиці явно,
   `infra/DECISIONS.md`) і `GRANT SELECT` для `powersync_role`; поза міграцією —
   стрім у `sync-config.yaml`, таблицю в `AppSchema` і `jsonb`/`boolean`-колонки
   в `JSON_COLUMNS`/`BOOLEAN_COLUMNS`. Таблиця, якій на пристрої нема чого
   робити, — у винятки `sync-contract.test.ts`. Забуте місце — червоний тест.

Приклад усіх чотирьох — `0003_prefs_shopping.sql`.
