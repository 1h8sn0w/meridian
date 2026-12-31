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
- `mail-auth.ts` — усе, що листи вмикають у Better Auth (`mailAuth`).
- `mailer.ts` — SMTP (`smtpDelivery`, nodemailer), ліміт на адресу й журнал
  (`createMailer`); `letters.ts` — тексти чотирма мовами й HTML
  (`renderLetter`).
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

`SMTP_URL` (`smtp://` чи `smtps://`) і `MAIL_FROM` (`.env`, типово порожні) —
листи; лише одна з пари чи інша схема — вихід до старту, без значення в
помилці. Без них `mailer` — `null`, і сервіс поводиться так само, як до появи
листів (є тест).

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
(`requireLocalEmailVerified`), тому тест відмови ставить `emailVerified: true`. Останній спосіб входу
Better Auth відв'язати не дає (`FAILED_TO_UNLINK_LAST_ACCOUNT`).

`user.validateUserInfo` відмовляє новому користувачу через провайдера з
непідтвердженою поштою (`email_not_verified`) до запису в базу, з листами чи
без: адресу мав підтвердити провайдер. Без пошти взагалі (Discord без
дозволу) Better Auth відмовляє сам (`email_not_found`).

Токени провайдера (`accessToken`, `refreshToken`, `idToken` і строки їхньої
дії) у базу не потрапляють: `dropProviderTokens` у
`databaseHooks.account.create.before` і `update.before` пише `NULL`. Через ці
два хуки Better Auth 1.7 проводить кожен запис `account`. Після callback токени
не потрібні: сесія своя, відв'язка дивиться лише на рядок. `/get-access-token`,
`/refresh-token` і `/account-info` застосунок не кличе. `scope` лишається. При бампі Better Auth перевірити, чи немає запису `account`
повз `with-hooks`.

Підтверджена листом пошта прив'язки не дає: той самий `account_not_linked`.
Уже прив'язаний провайдер впускає й акаунт без підтвердженої пошти, а якщо
пошти збігаються, Better Auth її тоді ж підтверджує.

Помилки повернення йдуть на `errorCallbackURL` клієнта, а без нього (немає
state) — на `APP_URL/` (`onAPIError.errorURL`), не на сторінку Better Auth:
застосунок показує `?error=` один раз. Коди — у словниках `errors.auth`.

Сесія — 90 днів (`SESSION_LIFETIME_SECONDS`), продовжується раз на добу
(типовий `updateAge`). Cookie типові: `HttpOnly`, `SameSite=Lax`, на
`https://` — `Secure` і префікс `__Secure-`. Чужий `Origin` — 403.

Плагін `jwt`: EdDSA (Ed25519), `aud` = `meridian` (`AUDIENCE`), `iss` =
`APP_URL`, `exp` — 15 хв (`TOKEN_LIFETIME`; число Better Auth сприйняв би як
абсолютний `exp`, тому рядок). Ключ ротується раз на 90 днів
(`KEY_ROTATION_SECONDS`), прострочений лишається в JWKS ще добу
(`KEY_GRACE_SECONDS`) — з запасом більше за час життя токена.

### mailAuth

- **Вхід паролем вимагає підтвердженої пошти** (`requireEmailVerification`).
  Старі акаунти й акаунти `addUser` мають `emailVerified = false`: вхід із
  правильним паролем дає `EMAIL_NOT_VERIFIED` і сам надсилає лист
  (`sendOnSignIn`). Відкриті раніше сесії й вхід через провайдера діють далі.
  Недоступну адресу підтверджує адміністратор (`infra/README.md`, «Листи»).
- **Посилання будує сервіс**, а не `callbackURL` клієнта: у лист не потрапляє
  нічого з запиту. Повернення — `/login?mail=confirmed`,
  `/family?mail=approved|changed`, `/reset-password?token=`; помилку Better
  Auth додає як `&error=`.
- **Підтвердження — JWT на 24 год без рядка в базі.** Перше відкриття входить,
  наступні лише повертають на вхід без сесії. Скидання — рядок
  `verification` на 1 год, стирається при збереженні пароля.
- **Скидання пароля** закриває всі сесії й підтверджує пошту
  (`resetConfirmsEmail`): лист прийшов на неї. Виданий JWT доживає свої 15 хв.
- **Зміна пошти — два листи:** дозвіл зі старої адреси, підтвердження з нової.
  Лише другого замало: чужа людина з відкритою сесією забрала б акаунт через
  «Забули пароль?». Непідтверджена стара адреса першого не отримує.
  `family_member.email` оновлює тригер (`0022`).
- **Відповідь не видає, чи є акаунт.** «Забули пароль?» відповідає до пошуку
  акаунта (`answerResetFirst`): сам Better Auth для наявної адреси чекає запису
  в базу, і на повільному диску це секунди різниці. Реєстрація на зайняту
  адресу виглядає як нова, власнику йде `account-exists`.
- **Ліміт — 10 запитів на годину з IP** на кожен шлях із листами, зокрема
  реєстрацію (`customRules`); без проксі-налаштувань (`TRUSTED_PROXIES`) він один на всіх.
- `GET /auth/features` → `{ mail }`: за ним застосунок показує «Забули
  пароль?» і зміну пошти. `/auth/providers` форми не міняє.

### createMailer

Не більше 3 листів одного виду на адресу за годину; зайвий мовчки не йде, бо
відповідь видала б акаунт. Види рахуються окремо, щоб чужі спроби реєстрації
не з'їли ліміт скидання. У журналі — вид листа й код SMTP: текст помилки
nodemailer містить адресу.

### renderLetter

Мова — `Accept-Language`, який застосунок ставить за мовою інтерфейсу. Імені
з реєстрації в листі немає: через нього слали б чужий текст. Назва кнопки
«Забули пароль?» звіряється зі словниками застосунку тестом.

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
`getMigrations()` звіряє `authn` з конфігом; розбіжність — `exit 1` з
переліком і підказкою про `schema`. Бамп Better
Auth, що додає колонки, = нова міграція з виводу `schema` (його таблиці без
схеми — дописати `authn.`).

### ensureSigningKey

Better Auth випускає ключ ліниво, на першому `/auth/token`, а PostgREST
перечитує JWKS через `NOTIFY` на кілька мілісекунд пізніше, і перший
запит ловив 401. Тому ключ підписується на старті, до
healthcheck, а `rest` і `powersync` чекають на `auth: service_healthy`.
Прострочений ключ замінює теж.

## Ключі для PostgREST і PowerSync

- **PostgREST** URL JWKS не тягне: `db-pre-config = postgrest.pre_config`
  збирає `{"keys": […]}` з `authn.jwks` (лише публічні частини, вікно grace —
  та сама доба), тригер на `authn.jwks` шле `NOTIFY pgrst, 'reload config'`.
  Ротація — без рестарту.
- **PowerSync** бере `http://auth:3000/auth/jwks` (`infra/powersync`).

## Залежності

`better-auth`, `pg`, `nodemailer` (SMTP зі STARTTLS, автентифікацією і MIME;
без власних залежностей і postinstall). `nanostores` (тверда залежність `better-auth`, потрібна
лише його браузерним клієнтам) прибрано override-ом у `pnpm-workspace.yaml`:
пакета немає ні в lockfile, ні в образі. Почне Better Auth імпортувати його на
сервері — сервіс упаде на старті з `ERR_MODULE_NOT_FOUND`, це зловлять тести й
харнес. Override перевіряти при кожному бампі.

## Відомі стелі (ponytail)

- **Токени від старої версії сервісу.** Старий `auth`, що працює між міграцією
  `0021` і своїм перезапуском або після відкату, знову пише токени. Стирає їх
  наступний вхід цим провайдером; апгрейд — ще раз виконати `UPDATE` з `0021`,
  він безпечний для повтору.
- **Ротація ключа — лінива.** Перший токен із новим ключем може випередити
  перечитування PostgREST і отримати один 401 (клієнт повторює); PowerSync
  перечитує JWKS до ~1 хв. Раз на 90 днів — прийнятно; апгрейд — випускати ключ
  наперед таймером.
- **Лічильники лімітів, зокрема листів на адресу, — у пам'яті процесу.**
  Рестарт `auth` їх обнуляє, а другий екземпляр сервісу рахував би окремо.
  Один процес на стек — достатньо; апгрейд — `rateLimit.storage: 'database'` і
  таблиця листів із міграцією.
- **Час реєстрації видає нову адресу:** вона чекає запису в базу, зайнята — ні.
  Перебір гальмує ліміт 10 на годину з IP. Апгрейд — відповідати до запису.
- **Лист не повторюється сам.** Збій SMTP — рядок у журналі, людина натискає
  «Надіслати лист ще раз». Апгрейд — черга в базі.
