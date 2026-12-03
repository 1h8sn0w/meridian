# @meridian/auth — сервіс входу на Better Auth

Окремий процес стека (`compose.yaml`, сервіс `auth`): email і пароль, сесія в
cookie і короткий JWT для PostgREST і PowerSync. Про страви й сім'ї не знає
нічого, крім одного SQL-виклику для claim `family_id`. Node 24 без збірки:
TypeScript виконує сам Node (type stripping), як `node --test` у репозиторії.
План і рішення — Linear-документ «Better Auth V2 — план першого дня» (MER-197).

## Модулі

- `auth.ts` — конфіг Better Auth (`authOptions`), читання оточення
  (`readAuthEnv`), пул Postgres (`createPool`) і claims токена (`tokenClaims`).
- `startup.ts` — перевірки до `listen`: `assertSchema`, `ensureSigningKey`.
- `server.ts` — точка входу: `node:http` + `toNodeHandler`, порт 3000 лише в
  мережі compose, назовні — через Caddy (`/auth/*`).
- `schema.ts` — `pnpm --filter @meridian/auth schema`: SQL таблиць Better Auth
  для нової міграції.

## Оточення

`APP_URL` (з `compose.yaml`), `DATABASE_URL` (роль `meridian_auth`, збирає
оболонка сервісу з `POSTGRES_PASSWORD`), `BETTER_AUTH_SECRET` (`app.env`, сервіс
`init`). Бракує будь-якої — вихід до старту з переліком усіх відсутніх.

`BETTER_AUTH_SECRET` шифрує приватні ключі в `authn.jwks` (AES-256-GCM).
Змінити його = втратити ключі підпису: видалити рядки `authn.jwks`, сервіс
випустить новий ключ на старті, видані токени стануть недійсними (15 хв).

### authOptions

Шлях `/auth` (як у Caddy, без зрізання префікса), `trustedOrigins` = `APP_URL`,
id — `uuid` (`advanced.database.generateId`), бо `family_member.user_id` —
`uuid`. Телеметрію вимкнено явно. Пароль 10–128 символів. IP клієнта —
заголовок `X-Real-IP`, який ставить Caddy (`infra/caddy/README.md`): без нього
вбудовані ліміти Better Auth рахують усіх в одному спільному кошику. Правила
лімітів — MER-203.

Плагін `jwt`: EdDSA (Ed25519), `aud` = `meridian` (`AUDIENCE`), `iss` =
`APP_URL`, `exp` — 15 хв (`TOKEN_LIFETIME`; число Better Auth сприйняв би як
абсолютний `exp`, тому рядок). Ключ ротується раз на 90 днів
(`KEY_ROTATION_SECONDS`), прострочений лишається в JWKS ще добу
(`KEY_GRACE_SECONDS`) — з запасом більше за час життя токена.

### tokenClaims

`role: authenticated` (за ним PostgREST робить `SET ROLE`), `email` і
`family_id`, якщо користувач у сім'ї. Членство дає
`public.member_family_id(uuid)` (`SECURITY DEFINER`, EXECUTE лише
`meridian_auth`) — заміна хука доступу GoTrue. Немає сім'ї — немає claim, а не
`null`: так і RLS, і стріми PowerSync бачать «нічого». Після `create_family` /
`accept_family_invite` клієнт бере новий `/auth/token`.

### createPool

`search_path = authn` параметром підключення: таблиці Better Auth живуть у
схемі `authn`, а він шукає їх без префікса. Роль `meridian_auth` бачить лише
`authn` і одну функцію в `public`.

### assertSchema

Автоміграції немає: схему веде лише `packages/db/migrations`. На старті
`getMigrations()` звіряє `authn` з конфігом; будь-яка розбіжність (таблиця,
колонка, індекс) — `exit 1` з переліком і підказкою про `schema`. Бамп Better
Auth, що додає колонки, = нова міграція з виводу `schema` (його таблиці без
схеми — дописати `authn.`).

### ensureSigningKey

Better Auth випускає ключ ліниво, на першому `/auth/token`, а PostgREST
перечитує JWKS через `NOTIFY` на кілька мілісекунд пізніше — перший запит
клієнта ловив 401 (spike MER-197). Тому ключ підписується на старті, до
healthcheck, а `rest` і `powersync` чекають на `auth: service_healthy`.
Прострочений ключ він теж замінює.

## Ключі для PostgREST і PowerSync

- **PostgREST** URL JWKS не тягне: `db-pre-config = postgrest.pre_config`
  збирає `{"keys": […]}` з `authn.jwks` (лише публічні частини, вікно grace —
  та сама доба), тригер на `authn.jwks` шле `NOTIFY pgrst, 'reload config'`.
  Ротація — без рестарту.
- **PowerSync** бере `http://auth:3000/auth/jwks` (`infra/powersync`).

## Залежності

`better-auth`, `pg`. `nanostores` (тверда залежність `better-auth`, потрібна
лише його браузерним клієнтам) прибрано override-ом у `pnpm-workspace.yaml`:
пакета немає ні в lockfile, ні в образі. Почне Better Auth імпортувати його на
сервері — сервіс упаде на старті з `ERR_MODULE_NOT_FOUND`, це зловлять тести й
харнес. Override перевіряти при кожному бампі.

## Відомі стелі (ponytail)

- **Ротація ключа — лінива.** Новий ключ з'являється на першому `/auth/token`
  після спливу старого; запит із цим токеном може випередити перечитування
  PostgREST і отримати один 401 (клієнт повторює). PowerSync перечитує JWKS із
  затримкою до ~1 хв. Раз на 90 днів — прийнятно; апгрейд — випускати ключ
  наперед таймером сервісу.
- **Гілка `app_metadata` у `current_family_id()`** і хук GoTrue лишаються до
  cutover (MER-207).
