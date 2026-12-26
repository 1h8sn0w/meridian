# infra — рішення стека

Docker Compose стека, Caddy, PowerSync, образ застосунку й CI. Тут рішення й
правила для тих, хто змінює стек (агента); покрокова установка для людини — у
[`README.md`](README.md).

| Файл | Призначення |
|------|-------------|
| `README.md` | Інструкція для людини: установка, домен, реєстрація, стартовий набір, готовий образ |
| `../compose.yaml` | Увесь стек: init, db, migrate, auth, rest, powersync, caddy |
| `../.env.example` | Необов'язковий: усе має типові значення. Секретів тут немає й не буде |
| `init/generate-secrets.mjs` | Дописує відсутні секрети в том `secrets`, прибирає застарілі й щоразу переписує `auth.env` і `postgrest.conf` в окремих томах |
| `init/own-caddy-volumes.mjs` | Віддає томи `caddy-data` і `caddy-config` користувачу образу `caddy` (uid 903) |
| `db/roles.sql` | Ролі PostgREST без паролів — раз, під час ініціалізації бази |
| `images/*.Dockerfile` | Похідні образи `init`, `db` (його ж бере `migrate`), `powersync`: свіжі системні пакети (нижче); `auth` — сервіс входу `apps/auth` |
| `web.Dockerfile` | Образ `caddy`: Caddy зі статичною збіркою `apps/web`. Контекст збірки — корінь репозиторію ([README](caddy/README.md#образ-застосунку)) |
| `caddy-build/main.go` | Точка входу Caddy для власної збірки бінарника ([README](caddy/README.md#що-всередині-образу)) |
| `caddy/Caddyfile` | Єдиний вхід: одне походження, чотири маршрути ([README](caddy/README.md)) |
| `powersync/` | Конфіг PowerSync Service і правила синхронізації ([README](powersync/README.md)) |
| `compose.prebuilt.yaml` | Накладка: образи стека, крім бази, готовими з Docker Hub замість збірки |
| `starter-set.example.json` | Вигаданий приклад стартового набору страв — формат і перевірка, не дані |

## Стек одним файлом

**`docker compose up` у корені — і нуль ручних кроків.** Один `compose.yaml`,
сім сервісів: секрети генеруються самі (`init`), схема накочується сама
(одноразовий `migrate`), сервіси знаходять одне одного за іменами. Нічого не
вводиться й не копіюється.

**Конфіги звіряються з першоджерелом, а не з пам'яті.** Для PowerSync це
`powersync-ja/self-host-demo` і JSON-схема `@powersync/service-schema`; для
PostgREST і ролей `db/roles.sql` — документація PostgREST (Authentication);
для Better Auth — його документація й типи пакета; для Caddy —
Dockerfile офіційного образу (`caddyserver/caddy-docker`). Інструкція V2
подекуди застаріла — виграє документація, а розбіжність фіксується тут
(розділ «Розбіжності з інструкцією V2»).

### compose.yaml

- **Версії образів** — найсвіжіші, без CVE, для яких уже є
  виправлення. Тег стороннього образу живе в
  `FROM` його `images/*.Dockerfile`, у `compose.yaml` — лише PostgREST. Новий
  тег — це реліз-нотатки й міграції між версіями (PowerSync мігрує свої
  таблиці на старті), потім стек із наявним томом і з нуля: вхід, `create_family`, запис через
  PostgREST, `rpc/starter_set`, потік sync. Мажор Postgres лишається 17.
  Том іншого образу Postgres не переноситься файлами — лише дампом
  (розділ «Замінено» нижче).
- **`$$` в оболонках сервісів** — екранований долар: Compose перетворює його
  на `$`, і змінна доходить до `sh` нерозкритою. Один `$` Compose підставив би
  сам, порожнім рядком.
- **`db`:** `postgres:17`. `POSTGRES_PASSWORD`
  з `app.env` іде в оточення як є. `roles.sql` — у
  `docker-entrypoint-initdb.d/99-roles.sql`, лише на порожньому томі: ролі
  `anon`, `authenticated`, `authenticator` до міграцій (пароль останній ставить
  `migrate`). `wal_level=logical`
  у команді. `gosu` з образу
  прибрано (`setpriv`), фінальна стадія `flat` — `FROM scratch`: інакше Scout
  лишає Go stdlib з батьківського шару. `apt-get upgrade` — у стадії
  `runtime`: саме її CI збирає без кешу (`no-cache-filters`),
  тож свіжі пакети з `trixie-security` приходять із кожною збіркою.
  Доки стадія звалася `src`, кеш `type=gha` тримав старий `upgrade` аж
  до нового `postgres:17`, і `glibc` `deb13u6` в образ не потрапляла. Порт
  назовні не публікується.
- **`migrate`** бере той самий образ, що й `db` (у ньому вже є `psql`).
  Стартовий набір монтується з `STARTER_SET_FILE`; не задано — демо-набір
  `infra/demo-set.json`, без набору — `/dev/null`.
  `create_host_path: false` — хибний шлях зупиняє запуск, а не створює
  порожній каталог.
- **`auth`** — Better Auth (`apps/auth`): роль `meridian_auth`,
  `DATABASE_URL` — готовий рядок з `auth.env`. Healthcheck —
  `GET /auth/ok` через `node -e fetch` (без `wget`). `rest` і `powersync`
  чекають на `auth: service_healthy`: ключ підпису має бути в `authn.jwks` до
  першого запиту ([README](../apps/auth/README.md#ensuresigningkey)). Закрита
  реєстрація, ліміти й OAuth — у [README](../apps/auth/README.md).
- **`powersync`:** імена `PS_*` обов'язкові — `!env` у `service.yaml` приймає
  лише їх. Healthcheck смикає HTTP-пробу `/probes/liveness`
  (`healthcheck.probes.use_http` у `service.yaml`).
- **`caddy`:** `APP_HOST` (хост із `APP_URL`, `sed` в оболонці) — для
  `default_sni`. Порт усередині = порт ззовні: Caddy слухає порт з
  `APP_URL`, без нього — `HTTP_PORT`/`HTTPS_PORT`, тож `${HTTP_PORT}:80`
  відкрив би назовні порт, на якому ніхто не слухає. Тому `secrets` не
  змонтовано: клієнт ходить шляхами відносно сторінки, ключів йому не треба.
- **`compose.prebuilt.yaml`:** `build: !reset null` знімає успадкований
  `build` — без нього Compose і збирав би, і тягнув образ. Найбільше економить
  на ARM-хостах, де збірка довша за все решта разом.

### Пам'ять `db` і `powersync`

Значення опускають стелю пам'яті. У звичайній роботі споживання від них
помітно не змінюється.

- **`--max-old-space-size=512`** обмежує old space у V8, а не весь процес чи
  контейнер: `heap_size_limit` з ним 704 МіБ, і ще є пам'ять поза купою.
  [Документація PowerSync](https://docs.powersync.com/maintenance-ops/self-hosting/deployment-architecture)
  радить `--max-old-space-size-percentage=80` від пам'яті контейнера: 512 МіБ
  на контейнер для розробки, для проду на старті 2 ГіБ на API і 4 ГіБ на
  реплікацію окремо. За цим правилом 512 відповідає контейнеру на 640 МіБ:
  більше за мінімум, але значно менше за прод-орієнтир. Відсоток не взято, бо
  ліміту пам'яті в контейнера немає, і він рахувався б від пам'яті хоста.
  Перевірено на 10 одночасних перших синхронізаціях по 200 фото (~200 КБ
  кожне); для більшого навантаження значення піднімають.
- **`jit=off`:** JIT [окуповується](https://www.postgresql.org/docs/17/jit-decision.html)
  на довгих аналітичних запитах, а тут вони короткі.
- **`shared_buffers=64MB`** (типово 128MB): база мала, решту кешує ОС.

**Ознаки нестачі.** Після запису з пристрою в журналі `powersync` немає нового
`New checkpoint`, контейнер перезапускається або перша команда щось знаходить:

```bash
docker compose logs powersync | grep -iE 'heap out of memory|allocation failed'
docker inspect -f '{{.Name}} {{.RestartCount}}' $(docker compose ps -q db powersync)
```

`PSYNC_S1121` під час повної повторної реплікації з фото — не ознака нестачі:
він був і зі старими значеннями, сервіс продовжує сам, а до завершення
відповідає `PSYNC_S2302`.

**Повернутися до попередніх значень:** у `compose.yaml` поставити
`--max-old-space-size=1000`, прибрати `jit=off` і `shared_buffers=64MB` разом з
їхніми `-c`, далі `docker compose up -d db powersync`. Том бази той самий.

## CI/CD

Три workflow у `.github/workflows/`:

- `ci.yml` на кожен PR проганяє `pnpm lint`, `typecheck`, `test`,
  `format:check` і `build` — рівно ті самі кореневі скрипти, що й чекліст перед
  PR, нічого свого. Збірка тут, бо Docker Publish іде лише на пуш: без неї
  зламаний `vite build` уперше видно на гілці після злиття. `pnpm` ставить
  `pnpm/action-setup` без `version` (версія — `packageManager`; обидва разом —
  помилка дії), і до `setup-node` з `cache: pnpm`, бо той кличе
  `pnpm store path`. Node 22, як в образі. `--frozen-lockfile`: розбіжність
  лок-файлу валить збірку. Job `db` — чистий `postgres:17` сервісом:
  `infra/db/roles.sql`, `migrate.sh`, `packages/db/privileges.test.sql`
  (права на таблиці й RPC сім'ї) і `provider-tokens.test.sql` (стирання токенів
  провайдерів); `psql` — з образу раннера.
- `docker-publish.yml` на пуш у гілку чи тег `v*` матрицею збирає п'ять
  образів — `meridian` (`web.Dockerfile`, контекст — корінь),
  `meridian-auth` (`images/auth.Dockerfile`, контекст — корінь) і
  `meridian-{db,powersync,init}` (`images/`, контекст — `images/`),
  сканує кожен і публікує на Docker Hub.
  Namespace береться з секрету `DOCKERHUB_USERNAME`, логін — токеном, а не
  паролем (відкликається окремо). Кеш шарів — `type=gha`, окремий `scope` на
  образ, інакше матриця перетирала б кеш одне одному. Скан — шлагбаум:
  образ збирається в локальне сховище раннера (`load`;
  `provenance: false`, бо образ з атестацією туди не завантажиться), Scout
  сканує його як `local://meridian:scan`, і лише за 0 Critical/High друга
  збірка публікує теги. Друга збірка — без `no-cache-filters`, тож бере шари
  з кешу першої й публікує рівно проскановані шари. Червоний скан не
  публікує нічого: тег на Docker Hub лишається попереднім, зеленим. Скан
  локального образу не чекає на індексацію реєстру, а саме на щойно
  запушеному дайджесті Scout давав нестабільний 403 (2026-11-23…25).
  **Перезбірка за розкладом:** щопонеділка о 04:41 UTC, до Image
  Scan, і вручну (`workflow_dispatch`) матриця подвоюється: вимір `ref` —
  `staging` і `main` (на пуш — лише гілка чи тег події, `github.ref_name`).
  Збірка зі `staging` публікує лише тег `staging`, з `main` — лише `latest`:
  runtime-стадії без кешу підтягують свіжі пакети Alpine без жодного коміту,
  тож self-host на `latest` отримує їх між релізами. Тег гілки й `sha-*` —
  лише з пушу. Мітки образу (`revision`) за розкладом беруться з git-checkout (`context: git`),
  а не з події, у якій SHA — завжди `main`. Образи — об'єкти у вимірі
  `image`, а не `include`: `include` без спільного ключа перетирає попередні
  записи в кожній комбінації з `ref`. Кеш GHA — `scope` на образ і `ref`, щоб
  `staging` і `main` того самого образу не перетирали кеш одне одному; тег
  `v*` збирається з власним, спершу порожнім кешем.
  Розклад і кнопку GitHub бере з копії файла на `main` (як `image-scan.yml`),
  тож нова матриця працює з наступного релізу.
- `image-scan.yml` раз на тиждень сканує вже опубліковані `staging` і
  `latest`, JS-залежності гілки запуску (`pnpm audit`) і сторонні образи стека:
  job `scan` — п'ять наших опублікованих образів, job `stack-images` бере з
  `docker compose config` образи сервісів без `build` (після переходу на `auth` — лише
  PostgREST), матриця `stack` сканує кожен із реєстру. Шлагбаум лишається
  Critical/High. Будь-яка Critical/High — червоний, без `only-fixed`, VEX і
  винятків, навіть коли виправлення ще немає. Medium видно в summary і не
  валить job; виправляють, коли вже є виправлення. Локальний
  повтор скану — лише з `docker buildx build --pull`: без нього база
  (`golang`, `alpine`) береться з кешу, і скан показує CVE, яких у CI немає
  (так з'являвся Go stdlib 1.26.9). Червоний скан — сигнал шукати новіший
  тег для `compose.yaml` або перезбирати самим (нижче). Розклад GitHub
  бере файл лише з `main`; checkout-и без `ref`, тож за розкладом
  перевіряється `main`, з кнопки — обрана гілка.

Перші два перелічують у тригерах і `main`, і `staging`:
workflow запускається лише з тієї гілки, в якій він сам лежить. Теги образу
(`latest` — лише з `main` і тегів `v*`, плюс ім'я гілки й short-SHA;
self-host типово бере `latest`) і секрети
репозиторію — у [`README.md`](README.md#готовий-образ).

---

## Похідні образи

Реліз — лише з зеленими сканами, а готові сторонні образи (Postgres, PowerSync)
тягнуть Critical/High (zlib, openssl, musl в Alpine). Upstream їх не
перезбирає тижнями, тож `db`, `powersync` і `init` — надбудови в `images/`:
свіжі пакети, як у runtime-стадії `caddy`, або інша гілка Alpine. PostgREST
(0/0 і без оболонки) — оригінал. `auth` — наш власний сервіс, але образ
зібрано за тим самим зразком:

- **`db` — `postgres:17` на Debian і `apt-get upgrade`.** Фінальна стадія —
  `FROM scratch` з одним шаром, тож `ENV`, `VOLUME`, `STOPSIGNAL`, `ENTRYPOINT`
  і `CMD` оригіналу повторено в `db.Dockerfile`: під час зміни мажору Postgres
  їх звіряють з новим образом. Чому без `gosu` і чому стадія зветься `runtime`
  — вище, у нюансах сервісу `db`.
- **`powersync` — фінальна стадія оригіналу, перенесена на `alpine:3.23`.**
  Upstream сам збирається multi-stage на голий `alpine:3.24`: `node` з
  офіційного образу й `/app`. Ми робимо те саме на 3.23: `/app` з
  оригіналу, `node` тієї ж версії з `node:<версія>-alpine3.23`, ті самі пакети
  (`ca-certificates`, `libatomic`, `libstdc++`), користувач `web` з uid 901,
  `WORKDIR`, `ENTRYPOINT` і `CMD` як в оригіналі. Причина — High у musl
  1.2.6-r3 Alpine 3.24 (CVE-2026-107891, виправлена ревізія поки лише в
  edge), 3.23 з musl 1.2.5-r24 чиста, як у `caddy`. Версія `node`
  — `ARG NODE_VERSION`: збірка падає, якщо вона не збігається з `node -v`
  оригіналу, тож під час бампу PowerSync її оновлюють разом із тегом.
  Повернутися до `FROM` оригіналу, коли в 3.24 з'явиться виправлений musl.
  `ws` в `/app` замінено на 8.23.1: оригінал 1.29.1 несе 8.22.0 з
  High CVE-2026-140009, новішого релізу upstream немає. Тарбол — з registry
  npm, звірений за `WS_SHA512`; залежностей у пакета немає, а тека лишається
  `ws@8.22.0`, бо на неї ведуть симлінки pnpm. Немає цієї теки в оригіналі —
  збірка падає: під час бампу PowerSync заміну прибирають, якщо новий тег уже
  несе виправлений `ws`.
  Підтримку MongoDB з `/app` прибрано: `module-mongodb`,
  `module-mongodb-storage`, `lib-mongodb` і npm-пакет `mongodb` 6.20.0 з
  Critical CVE-2026-126837 (виправлення лише в 7.8.0+, а це мажорний стрибок
  із `bson` 7) і High CVE-2026-119179. Модулі джерела й сховища PowerSync
  вантажить динамічно за `type` у `service.yaml`, а в нас і `replication`,
  і `storage` — `postgresql`, тож Mongo ніколи не вантажився. Немає хоч
  одного зі шляхів у стадії `app` в оригіналі — збірка падає, як і з
  `ws`. Наступний `RUN` імпортує обидва postgres-модулі: якщо новий тег
  зв'яже їх із Mongo, збірка впаде, а не сервіс на старті. Наслідок:
  `type: mongodb` у `service.yaml` з нашим образом не працює.
  З тієї ж причини прибрано MS SQL: `module-mssql` і npm-пакети `mssql`
  12.2.1 і `tedious` 19.2.1 з High CVE-2026-150442 (виправлення лише в
  `tedious` 20.4.1, мажорному стрибку з власним деревом залежностей).
  `type: mssql` теж не працює.
  Так само прибрано MySQL: `module-mysql` і npm-пакети, які потрібні лише йому, —
  `mysql2` 3.24.5 з High CVE-2026-139877 (виправлено в 3.25.0),
  `node-sql-parser` (86 МБ), `@powersync/mysql-zongji` і `@vlasky/mysql`.
  `type: mysql` теж не працює. PowerSync 1.31.1 несе ті самі `mysql2`, `ws` і
  `semver`, тож сам бамп цих замін не прибирає.
  Усі три копії `semver` (7.6.2, 7.7.3, 7.8.5, Medium CVE-2026-137201)
  замінено на 7.8.6 так само, як `ws`: тарбол звірено за `SEMVER_SHA512`, теки
  лишаються зі старими назвами під симлінки pnpm, а збірка падає, якщо котроїсь
  з `SEMVER_DIRS` немає. Під час бампу PowerSync список звіряють з новим
  тегом.
- **`init` — `node:22-alpine3.23` без npm, npx, corepack і yarn.** Сервіс лише
  запускає два скрипти `infra/init` на вбудованих модулях, а всі
  npm-знахідки сканера сиділи у вбудованому npm. Alpine 3.23 — з тієї ж
  причини, що й `powersync`.
- **`auth` — `apps/auth` на `alpine:3.23`, як `powersync`.** Build-стадія
  `node:<версія>-alpine3.23` ставить лише прод-залежності пакета точно за
  lockfile (`pnpm install --prod --filter`; `pnpm deploy` без
  `injectWorkspacePackages` резолвить заново), runtime — `apk upgrade`, `libstdc++`, бінарник
  `node` і `/app`, без npm; uid 902. Контекст — корінь репозиторію (lockfile
  воркспейсу). `NODE_VERSION` — та сама, що в `powersync`.
- **busybox лишається в образах на Alpine.** `auth` і `powersync` читають
  свій файл секретів в entrypoint через `/bin/sh`, `init` і caddy теж
  стартують через `sh`: рантайм без оболонки означав би переписати запуск
  чотирьох сервісів. Знахідки в busybox закриває `apk upgrade` runtime-стадії
  (у CI без кешу), щойно виправлена ревізія виходить у гілці Alpine:
  CVE-2025-60876 (Medium) — `1.37.0-r34` у 3.23. `db` на Debian, busybox там
  немає.
- **Шлагбаум суворий для всіх п'яти образів** (Docker Publish і job `scan`),
  як і решта сканів (вище).
- **Self-host збирає їх сам**, як `caddy`: namespace Docker Hub у
  репозиторії не зашитий (`README.md`, «Готовий образ»), тож `compose.yaml`
  не може назвати опублікований образ. Готові — накладкою
  `compose.prebuilt.yaml` (`IMAGE_NAMESPACE`, `IMAGE_TAG`), крім `db`:
  `meridian-db` не проходить шлагбаум, тож накладка його не бере.
  `migrate` збирається з того самого `build`, що й `db` (якір `&db-build`).

## Caddy й образ застосунку

Один вхід (Caddyfile), образ `caddy` (`web.Dockerfile`, `caddy-build/`), його
CVE-скани й оновлення Caddy — [`caddy/README.md`](caddy/README.md).

---

## Рішення, які тут прийняті

**Секрети генеруються, а не запитуються.** Compose підставляє змінні, коли
ЧИТАЄ файл, — до старту будь-якого контейнера, тож згенерувати секрет і
підставити його в той самий запуск неможливо. Тому сервіси, яким потрібен
секрет, стартують через тонку оболонку: вона читає файл секретів і через
`exec` віддає керування рідній команді образу. `exec` обов'язковий — інакше
PID 1 лишається за `sh` і сигнал зупинки не доходить до сервісу.

> **Наслідок.** У образі PostgREST немає навіть `/bin/sh` — він єдиний
> отримує згенерований конфіг-файл. Файли в томі мають права 0644, а не 0600:
> `auth`, PostgREST, PowerSync і Caddy працюють не від root (uid 902, 1000,
> 901 і 903).

**`auth` і `rest` бачать лише свій пароль.** `auth` — єдиний сервіс з власним
кодом і npm-деревом, відкритий в інтернет, тож його злам не має давати пароль
суперкористувача. Тому секрети лежать у трьох томах:

| Том | Файл | Хто монтує |
|-----|------|------------|
| `secrets` | `app.env` — усі значення, джерело для решти | `init`, `db`, `migrate`, `powersync` |
| `auth-secrets` | `auth.env` — `DATABASE_URL` ролі `meridian_auth`, `BETTER_AUTH_SECRET` | `init`, `auth` |
| `rest-secrets` | `postgrest.conf` — `db-uri` ролі `authenticator` | `init`, `rest` |

З цих томів у бекап іде лише `secrets`: два інші `init` відтворює на кожному
старті. PowerSync поки що працює під `postgres`, тож читає `app.env`.

> **Відкат на стек зі спільним паролем.** Старий `init` пише в
> `postgrest.conf` `POSTGRES_PASSWORD`, а в базі `authenticator` уже має свій.
> Доки їх не звести, `rest` не стартує і `/rest` відповідає 502. Після відкату:
>
> ```sh
> docker compose exec db sh -c '. /secrets/app.env; echo "ALTER ROLE authenticator PASSWORD '"'"'$POSTGRES_PASSWORD'"'"'" | psql -U postgres'
> docker compose restart rest
> ```
>
> Пароль `meridian_auth` старий `migrate` повертає сам.

**`generate-secrets.mjs`:** `app.env` читає `sh`, тож рядки `KEY=VALUE` без
пробілів і лапок (значення — hex і base64url). Наявні ключі не чіпає, а
відсутні дописує в кінець: так наявний том отримує паролі ролей
без зміни пароля бази. `auth.env` і `postgrest.conf` переписує щоразу — їхній
вміст іде з коду й `app.env`. Старий `postgrest.conf` з тому `secrets`
видаляє. `BETTER_AUTH_SECRET` — 64 hex, шифрує
приватні ключі підпису в `authn.jwks`. `JWT_SECRET` і `ANON_KEY` стека
GoTrue (`RETIRED`) він з тому видаляє, решту рядків лишає як є (тримає
`generate-secrets.test.mjs`). `db-uri` PostgREST —
під `authenticator`, звідки він перемикається на `anon`/`authenticated` за
claim `role`.

**Caddy не від root, томи йому віддає `init`.** Образ `caddy` працює від
uid 903 (`USER` у `web.Dockerfile`); порти 80/443 він відкриває завдяки
`cap_net_bind_service` на бінарнику. Томи `caddy-data` і `caddy-config`
стека, що жив під root, належать root, і Caddy без root не прочитав би
ключ свого локального центру сертифікації. Тому `init` після секретів
запускає `own-caddy-volumes.mjs`: `lchown` на uid 903 для тому й усього в
ньому, на кожному старті. Оновлення — без ручних кроків, а локальний центр
сертифікації й сертифікати лишаються ті самі. uid той самий, що в
`web.Dockerfile`, — тримає `own-caddy-volumes.test.mjs`. Секрети Caddy не
потрібні: том `secrets` у нього не змонтовано (нижче).

**Стек — рівно те, чим користується застосунок:** Postgres, PostgREST,
PowerSync, `auth`, Caddy. Адмінки, realtime, файлового сховища, функцій і
пулера немає; знадобиться — окреме рішення тут.

> Схема не залежить від постачальника входу: RLS читає GUC `request.jwt.claims` напряму
> Ролі `anon`, `authenticated` і `authenticator` заводить
> `db/roles.sql` на порожньому томі; `meridian_auth` і
> `powersync_role` — міграції. Паролі `authenticator` і `meridian_auth` окремі,
> їх на кожному старті ставить `migrate.sh`. Інших ролей для клієнта немає.

**Токен — EdDSA з JWKS, без спільного секрету.** Ключ підпису
знає лише `auth`; PostgREST бере публічні ключі з `authn.jwks` через
`db-pre-config = postgrest.pre_config` (URL JWKS він не тягне) і перечитує їх
за `NOTIFY` тригера, PowerSync — з `http://auth:3000/auth/jwks`. `aud` =
`meridian` (`jwt-aud` у `postgrest.conf`, `audience` у `service.yaml`).
Claim `family_id` кладе сам `auth` (`public.member_family_id`), без хука:
немає членства — немає claim, і застосунок не бачить жодного рядка, мовчки.

**Схему накочує стек, а не людина.** `migrate` — одноразовий сервіс, і все, що
працює з даними, чекає на його успішне завершення
(`service_completed_successfully`): застосунок не стартує на базі без таблиць,
RLS і хука. Як саме — `packages/db/README.md`.

**Сховище бакетів — Postgres, не MongoDB.** Mongo — це +2 сервіси й окремий
рушій БД. Postgres як bucket storage підтримується офіційно з 1.3.8; PowerSync
створює власну схему в указаній базі сам.

> **Наслідок для схеми.** Сховище живе в тій самій базі, яку PowerSync
> реплікує, тому публікація `powersync` перелічує таблиці явно
> (`0002_replication.sql`, далі `ALTER PUBLICATION … ADD TABLE`). `FOR ALL
> TABLES` затягнув би в реплікацію власні таблиці PowerSync і зациклив сервіс.

**Реплікація йде прямо в `db`.** Логічна реплікація потребує прямого
з'єднання, пулер її ламає; пулера в стеку немає, `PS_DATABASE_URI` дивиться на
`db:5432`, без TLS усередині мережі.

**Користувач реплікації — поки що `postgres`**, як в офіційному демо.
`powersync_role` (`LOGIN REPLICATION BYPASSRLS` + `SELECT`) уже заводить
`0002_replication.sql`, але **без пароля** — секрети в git не потрапляють.

**PowerSync перевіряє токени за JWKS сервісу `auth`**. Нового ключа після ротації він не бачить
до ~1 хв і відповідає `401 PSYNC_S2101`; клієнт PowerSync повторює сам.

**Сервера застосунку немає — лише файли й конфіг.** Від стека потрібен рівно
публічний конфіг (`PUBLIC_RELEASE_AT`, `PUBLIC_APP_NAME`, `PUBLIC_LEGAL_CONTACT`), і його Caddy вписує в `/env.js`
шаблоном. Шаблон уміє вивести в сторінку будь-яку змінну оточення, тож
секретів в оточенні Caddy немає зовсім: том `secrets` у нього не змонтовано.

---

## Перевірка на живому стеку

```bash
docker compose logs auth | grep -i error
docker compose logs powersync | grep "New checkpoint"
```

Перша — що `auth` стартував (розбіжність схеми чи відсутня змінна — тут) і
видає токени. Друга — що бакет сім'ї зійшовся: після входу в логах PowerSync
з'являється `family_data|0["<family_id>"]`, тобто claim доїхав і правила його
прочитали. Порожньо й без помилок — див. абзац про токен вище.

---

## Розбіжності з інструкцією V2

| В інструкції | Насправді | Джерело |
|--------------|-----------|---------|
| конфіг називається `powersync.yaml` | `service.yaml` (+ окремий `sync-config.yaml`), шлях задається `POWERSYNC_CONFIG_PATH` | `powersync-ja/self-host-demo` |
| `client_auth.allow_local_jwks` вмикає локальні JWKS-адреси | такого ключа більше немає; є зворотний `block_local_jwks` (типово `false`) | JSON-схема `@powersync/service-schema` |
| «bucket по `family_id`» | бакети — legacy `bucket_definitions`; актуальні Sync Streams з `config: edition: 3`, параметр — `auth.parameter('family_id')` | docs.powersync.com/sync/streams |

Імена змінних із контракту (`PS_DATABASE_URI`, `PUBLIC_*`)
збережено: у конфізі PowerSync вони підставляються через `!env`, а той приймає
будь-яке ім'я з префіксом `PS_`.

---

## Замінено: стек на Supabase (до V2-cutover)

Історичний запис, не чинне рішення. До V2-cutover вхід давав GoTrue, а `db` —
образ `supabase/postgres` (ролі Supabase, хук доступу GoTrue
`custom_access_token_hook`). Замінено на `apps/auth` і `postgres:17`.
Том старого образу файлами не переноситься, лише дампом — разово на
cutover (відрепетирувано в пісочниці): `pg_dump -Fc --data-only -n
public` (`starter` накочує `migrate` з файлу, `authn` у старому стеку немає);
`down`; `volume rm <проєкт>_db-data <проєкт>_db-config`; `up -d db`;
`up migrate`; `pg_restore --data-only --disable-triggers`. Акаунти GoTrue не
переносяться: `add-user` заводить їх заново за поштою з `family_member`, а
`family_member.user_id` і `family_invite.accepted_by` переприв'язуються до
нових id за тією ж поштою; членство без акаунта — `deleted_at`. Далі `up -d`;
`init` сам прибирає `JWT_SECRET` і `ANON_KEY` з тому `secrets`, тож відкат —
з копії тому, а не з нього.
