# @meridian/auth — сервіс входу на Better Auth

Окремий процес стека (`compose.yaml`, сервіс `auth`): email і пароль, вхід через
Google, Discord і GitHub, сесія в cookie і короткий JWT для PostgREST і PowerSync. Про страви й сім'ї не знає
нічого, крім одного SQL-виклику для claim `family_id`. Node 24 без збірки:
TypeScript виконує сам Node (type stripping), як `node --test` у репозиторії.

## Модулі

- `auth.ts` — конфіг Better Auth (`authOptions`), читання оточення
  (`readAuthEnv`), пул Postgres (`createPool`) і claims токена (`tokenClaims`).
- `startup.ts` — перевірки до `listen`: `assertSchema`, `ensureSigningKey`.
- `server.ts` — точка входу: `node:http` + `toNodeHandler`, порт 3000 лише в
  мережі compose, назовні — через Caddy (`/auth/*`).
- `schema.ts` — `pnpm --filter @meridian/auth schema`: SQL таблиць Better Auth
  для нової міграції.
- `test-setup.ts` — спільне для тестів: екземпляр на `memoryAdapter`, запити
  через `auth.handler`, банка cookie (`cookiesOf`). `oauth.test.ts` підміняє
  `fetch` фейковими Google, Discord і GitHub і проходить справжній callback.
- `add-user.ts` — `docker compose run --rm --no-deps auth node src/add-user.ts
  <email>`: акаунт при закритій реєстрації (`addUser`). `run`, а не `exec`:
  змінні оточення збирає entrypoint сервісу (`compose.yaml`).

## Оточення

`APP_URL` (з `compose.yaml`), `DATABASE_URL` (роль `meridian_auth` з власним
паролем) і `BETTER_AUTH_SECRET` — з `auth.env`, який пише сервіс `init`. Пароля
`postgres` сервіс не бачить. Бракує будь-якої — вихід до старту з переліком усіх відсутніх.

`DISABLE_SIGNUP`, `DISABLE_EMAIL_SIGNUP` (`.env`, типово `false`) —
`SignUpMode`: `closed` сильніший за `oauth-only`. Значення не `true`/`false`
(`True`, `yes`) — вихід до старту: опечатка не має тихо відкривати реєстрацію.

`<ПРОВАЙДЕР>_CLIENT_ID`, `<ПРОВАЙДЕР>_CLIENT_SECRET` (`GOOGLE`, `DISCORD`,
`GITHUB`; `.env`, типово порожні) — `socialProviders`: провайдер увімкнений,
коли задано обидва. Лише одне з пари — вихід до старту, відсутнє — у переліку
разом з іншими.

`BETTER_AUTH_SECRET` шифрує приватні ключі в `authn.jwks` (AES-256-GCM).
Змінити його = втратити ключі підпису: видалити рядки `authn.jwks`, сервіс
випустить новий ключ на старті, видані токени стануть недійсними (15 хв).

### authOptions

Шлях `/auth` (як у Caddy, без зрізання префікса), `trustedOrigins` = `APP_URL`,
id — `uuid` (`advanced.database.generateId`), бо `family_member.user_id` —
`uuid`. Телеметрію вимкнено явно. Пароль 10–128 символів. IP клієнта —
заголовок `X-Real-IP`, який ставить Caddy (`infra/caddy/README.md`): без нього
вбудовані ліміти Better Auth рахують усіх в одному спільному кошику.

Ліміти (`rateLimit.enabled: true`, бо типово Better Auth вмикає їх лише з
`NODE_ENV=production`) — його типові: `/sign-in/*`, `/sign-up/*` — 3 запити
за 10 с з адреси, решта шляхів — 100 за 10 с; лічильник окремий на адресу й
шлях. Тримають тести `auth.test.ts`, не конфіг: бамп, що змінить типові,
зловлять вони.

Реєстрація: `oauth-only` і `closed` вимикають `emailAndPassword` sign-up
(`EMAIL_PASSWORD_SIGN_UP_DISABLED`, переклад є в застосунку); `closed` ще й
відмовляє будь-якому новому користувачу в `databaseHooks.user.create.before`
(`SIGN_UP_DISABLED`) — так закрито й OAuth.

### OAuth

Callback — `APP_URL/auth/callback/<провайдер>` (типовий Better Auth), PKCE і
state він тримає сам (`verification` + cookie). `GET /auth/providers` —
увімкнені провайдери в порядку `OAUTH_PROVIDERS` (плагін `providersRoute`);
за ним клієнт малює кнопки.

`accountLinking`: `disableImplicitLinking` — вхід через неприв'язаного
провайдера з поштою наявного акаунта дає `account_not_linked`, а не другий
акаунт і не тиху прив'язку; прив'язка — лише `link-social` із сесії,
`allowDifferentEmails` — з будь-якою поштою провайдера. Акаунт із
непідтвердженою поштою Better Auth не прив'язав би й без цього
(`requireLocalEmailVerified`, типово `true`), тому тест відмови ставить
`emailVerified: true`: інакше він не помітив би зникнення
`disableImplicitLinking`. Останній спосіб входу
Better Auth відв'язати не дає (`FAILED_TO_UNLINK_LAST_ACCOUNT`).

`user.validateUserInfo` відмовляє новому користувачу через провайдера з
непідтвердженою поштою (`email_not_verified`) до запису в базу: пошти в стеку
немає, тож чужу адресу підтвердити нікому. Без пошти взагалі (Discord без
дозволу) Better Auth відмовляє сам (`email_not_found`).

Токени провайдера (`accessToken`, `refreshToken`, `idToken` і строки їхньої
дії) у базу не потрапляють: `dropProviderTokens` у
`databaseHooks.account.create.before` і `update.before` пише `NULL`. Через ці
два хуки Better Auth 1.7 проводить кожен запис `account`: перший і повторний
вхід, прив'язку, зміну пароля. Після callback токени не потрібні: сесія своя,
відв'язка дивиться лише на рядок, а `idToken` при виході беруть провайдери з
`createEndSessionURL`, яких серед увімкнених немає. Тому `/get-access-token`,
`/refresh-token` і `/account-info` токенів не мають; застосунок їх не кличе.
`scope` лишається. При бампі Better Auth перевірити, чи немає запису `account`
повз `with-hooks`.

Помилки повернення йдуть на `errorCallbackURL` клієнта, а без нього (немає
state) — на `APP_URL/` (`onAPIError.errorURL`), не на сторінку Better Auth:
застосунок показує `?error=` один раз. Коди — у словниках `errors.auth`.

Сесія — 90 днів (`SESSION_LIFETIME_SECONDS`), продовжується раз на добу
(типовий `updateAge`). Cookie типові: `HttpOnly`, `SameSite=Lax`, `Secure` і
префікс `__Secure-` — коли `APP_URL` на `https://`; на `http://` без `Secure`,
інакше браузер не зберіг би її. Чужий `Origin` — 403.

Плагін `jwt`: EdDSA (Ed25519), `aud` = `meridian` (`AUDIENCE`), `iss` =
`APP_URL`, `exp` — 15 хв (`TOKEN_LIFETIME`; число Better Auth сприйняв би як
абсолютний `exp`, тому рядок). Ключ ротується раз на 90 днів
(`KEY_ROTATION_SECONDS`), прострочений лишається в JWKS ще добу
(`KEY_GRACE_SECONDS`) — з запасом більше за час життя токена.

### addUser

Заводить акаунт із випадковим паролем (18 байт, base64url) і повертає пароль.
`add-user.ts` будує для цього окремий екземпляр із `signUp: 'open'`: закритий
відмовив би і `signUpEmail`, і хуком. Вхід HTTP він не відкриває — лише
процес у контейнері з доступом до бази.

### tokenClaims

`role: authenticated` (за ним PostgREST робить `SET ROLE`), `email` і
`family_id`, якщо користувач у сім'ї. Членство дає
`public.member_family_id(uuid)` (`SECURITY DEFINER`, EXECUTE лише
`meridian_auth`), без хука доступу в базі. Немає сім'ї — немає claim, а не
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
клієнта ловив 401 (видно ще на прототипі). Тому ключ підписується на старті, до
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

- **Токени від старої версії сервісу.** Старий `auth`, що працює між міграцією
  `0021` і своїм перезапуском або після відкату, знову пише токени. Стирає їх
  наступний вхід цим провайдером; апгрейд — ще раз виконати `UPDATE` з `0021`,
  він безпечний для повтору.
- **Ротація ключа — лінива.** Новий ключ з'являється на першому `/auth/token`
  після спливу старого; запит із цим токеном може випередити перечитування
  PostgREST і отримати один 401 (клієнт повторює). PowerSync перечитує JWKS із
  затримкою до ~1 хв. Раз на 90 днів — прийнятно; апгрейд — випускати ключ
  наперед таймером сервісу.
- **Лічильники лімітів — у пам'яті процесу.** Рестарт `auth` їх обнуляє, а
  другий екземпляр сервісу рахував би окремо. Один процес на стек —
  достатньо; апгрейд — `rateLimit.storage: 'database'` з міграцією таблиці.
