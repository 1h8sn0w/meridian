<div align="center">

# Meridian

**Планувальник харчування для сім'ї, що сам збирає тиждень із планів дієтолога.**

[![CI](https://github.com/1h8sn0w/meridian/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/1h8sn0w/meridian/actions/workflows/ci.yml)
![PWA](https://img.shields.io/badge/PWA-local--first-4f9dff)
![мови](https://img.shields.io/badge/мови-uk%20·%20en%20·%20pl%20·%20de-f5a524)
![ліцензія](https://img.shields.io/badge/ліцензія-MIT-46c98b)

<img src="docs/screens/today.webp" width="300" alt="Екран «Сьогодні»: годинник дня з вікнами прийомів і поточна страва з калорійністю">

[In English](README.en.md)

</div>

---

Дієтолог дає кілька планів харчування в PDF. Meridian розкладає їх на окремі страви й сам збирає новий тиждень: тримає калорійність і структуру плану, але міксує страви з кількох планів, щоб раціон не набридав. Головний екран відповідає на одне питання: що їсти зараз.

Для сімей, які харчуються за планом дієтолога й хочуть різноманіття без підрахунків. Застосунок нічого не вигадує: кожна страва — з плану, PDF-імпорту або вашого ручного вводу.

## Можливості

- **Тиждень однією кнопкою.** Генератор добирає страву в кожен слот так, щоб день тримався в коридорі цілі профілю (типово ±100 ккал), страви не повторювались частіше за правило антиповтору, а тиждень спирався на кілька планів.
- **«Сьогодні».** Годинник дня з вікнами прийомів, поточна страва з БЖВ та інгредієнтами, нагадування перед прийомами. Календар показує план і БЖВ за будь-який день.
- **Страви й рецепти.** Спільний пул страв: пошук, «улюблене» і «не подобається», ручне додавання, імпорт із PDF-плану, стартовий набір від адміністратора сервера.
- **Список покупок** на тиждень за відділами магазину; позначки «куплено» спільні для всієї сім'ї.
- **Сім'я.** Спільні раціон, пул і покупки; у кожного профілю своя ціль калорій і порція; нові члени приєднуються кодом запрошення.
- **Local-first PWA.** Встановлюється з браузера, працює без мережі й синхронізує пристрої сім'ї.
- **Інтерфейс** українською, англійською, польською й німецькою. **Вхід** — поштою з паролем або через Google, Discord, GitHub (на meridianplan.app — GitHub і Discord).

<div align="center">

<img src="docs/screens/week.webp" width="200" alt="Екран «Тиждень»: дні плану з калорійністю кожного прийому й дня">
<img src="docs/screens/meals.webp" width="200" alt="Екран «Страви»: пул страв із фільтрами за типом, пошуком та імпортом із PDF">
<img src="docs/screens/recipe.webp" width="200" alt="Екран рецепта: калорійність, час, БЖВ, інгредієнти й кроки">
<img src="docs/screens/shopping.webp" width="200" alt="Список покупок на тиждень, згрупований за відділами">

</div>

## Де спробувати

Хостована версія — **[meridianplan.app](https://meridianplan.app)**: вхід через GitHub або Discord, реєстрації поштою там немає. Або свій сервер однією командою (нижче).

## Self-host

### Вимоги

- Docker із плагіном Compose (`docker compose`, не старий `docker-compose`). Перевірено на Docker 27 і Compose 5.6.
- Пам'ять: у простої стек займає близько 0,5 ГБ RAM, під навантаженням синхронізації — більше; закладайте 1–2 ГБ. Диск: кілька ГБ під образи (лише Postgres — 1,2 ГБ).
- Вільні порти 80 і 443 або свої через `HTTP_PORT`/`HTTPS_PORT`.
- HTTPS для будь-якої адреси, крім `localhost`: без захищеного контексту браузер не дасть застосунку відкрити локальну базу. Для доступу з інтернету — домен, що вказує на цей хост.

### Перший запуск

```sh
git clone https://github.com/1h8sn0w/meridian.git
cd meridian
docker compose up -d
```

Перший запуск триває кілька хвилин: збираються образи стека. Секрети (пароль Postgres і `BETTER_AUTH_SECRET`) стек генерує сам і тримає у власному томі, схему бази накочує сам. `docker compose ps -a`: `init` і `migrate` у стані `Exited (0)` — так і має бути.

Далі відкрити <http://localhost>, зареєструватися, створити сім'ю й профіль, додати страви (вручну, з PDF або стартовим набором) і на екрані «Тиждень» натиснути «Згенерувати тиждень».

### Змінні оточення

`.env` потрібен лише тоді, коли щось змінюєте: `cp .env.example .env`. Після зміни — `docker compose up -d`. Секрети стека в `.env` не потрапляють; там будуть лише ключі OAuth, якщо ввімкнете вхід через провайдерів.

| Змінна | Типово | Що робить |
|--------|--------|-----------|
| `APP_URL` | `http://localhost` | Адреса застосунку. `https://` з доменом вмикає сертифікат Let's Encrypt |
| `HTTP_PORT`, `HTTPS_PORT` | `80`, `443` | Порти хоста; порт в `APP_URL` має збігатися з одним із них |
| `DISABLE_SIGNUP` | `false` | `true` закриває реєстрацію (див. «Безпека») |
| `DISABLE_EMAIL_SIGNUP` | `false` | `true` закриває лише реєстрацію поштою: нові люди заходять через провайдера |
| `<ПРОВАЙДЕР>_CLIENT_ID`, `<ПРОВАЙДЕР>_CLIENT_SECRET` | порожньо | Вхід через Google, Discord, GitHub (нижче) |
| `STARTER_SET_FILE` | демо-набір | JSON стартового набору страв; типово `infra/demo-set.json`, `/dev/null` — без набору |
| `RELEASE_AT` | порожньо | Мить запуску: до неї відвідувач без входу бачить відлік, вхід — на `/login` |
| `SEARCH_INDEXING` | `false` | `true` відкриває публічну сторінку пошуковикам; типово сайт закритий (`noindex`) |
| `IMAGE_NAMESPACE`, `IMAGE_TAG`, `WEB_IMAGE` | порожньо, `staging`, порожньо | Готові образи стека з Docker Hub замість збірки (`WEB_IMAGE` — образ застосунку з іншого місця); працюють лише з накладкою: `docker compose -f compose.yaml -f infra/compose.prebuilt.yaml up -d` |

Домашній сервер без домену (`https://<IP>:<порт>` і локальний центр сертифікації), стартовий набір і готовий образ описано в [`infra/README.md`](infra/README.md).

### Оновлення

Спершу зробіть бекап (нижче), потім:

```sh
git pull
docker compose up -d --build
```

`--build` перезбирає образи стека з нових вихідників: без нього Compose лишить старі. Нові міграції бази `migrate` накотить сам. З готовими образами замість `--build` спершу підтягніть нові: `docker compose -f compose.yaml -f infra/compose.prebuilt.yaml pull`, далі `up -d` з тими самими `-f`.

### Бекап і відновлення

Усе, що треба зберегти, лежить у томах Docker: `db-data` (база), `secrets` (паролі й ключі — без них база з бекапу не відкриється), `caddy-data` (сертифікати). Бекап — архів цих томів при зупиненому стеку. Команди виконуються з теки репозиторію, а архів лягає поруч із нею, щоб випадково не потрапити в git:

```sh
VOLS="-v meridian_secrets:/v/secrets -v meridian_db-data:/v/db-data -v meridian_caddy-data:/v/caddy-data"
docker compose stop
docker run --rm $VOLS -v "$PWD/..":/backup alpine sh -c 'umask 077 && tar czf /backup/meridian-backup.tgz -C /v .'
docker compose up -d
```

Відновлення — на чистому хості (клон репозиторію, той самий `.env` і файл `STARTER_SET_FILE`, якщо його задано) або після `docker compose down -v`:

```sh
VOLS="-v meridian_secrets:/v/secrets -v meridian_db-data:/v/db-data -v meridian_caddy-data:/v/caddy-data"
docker compose create
docker run --rm $VOLS -v "$PWD/..":/backup alpine tar xzf /backup/meridian-backup.tgz -C /v
docker compose up -d
```

Архів містить секрети стека, тож зберігайте його так само, як паролі. Префікс `meridian_` — ім'я проєкту з `compose.yaml`; якщо запускаєте з `-p` чи `COMPOSE_PROJECT_NAME`, підставте своє. З готовими образами `create` і `up -d` запускайте з тими самими `-f`, що й при оновленні.

## Вхід через Google, Discord і GitHub

Типово вимкнено: на екрані входу лише пошта й пароль. Кожна установка реєструє власний OAuth-застосунок у провайдера:

| Провайдер | Де створити | Куди вписати callback URL |
|-----------|-------------|---------------------------|
| Google | Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID, тип «Web application» | Authorized redirect URIs |
| Discord | Developer Portal → Applications → New Application → OAuth2 | Redirects |
| GitHub | Settings → Developer settings → OAuth Apps → New OAuth App | Authorization callback URL |

Callback URL — `APP_URL` + `/auth/callback/<провайдер>`, наприклад `https://meridian.example.com/auth/callback/github`. Google не приймає адресу з IP, тож для нього потрібен домен. Потім у `.env` (так само `GOOGLE` і `DISCORD`):

```
GITHUB_CLIENT_ID=<Client ID>
GITHUB_CLIENT_SECRET=<Client secret>
```

і `docker compose up -d auth`. Кнопка «Продовжити через …» з'явиться на екрані входу сама.

Задано лише одне значення з пари — `auth` не стартує й називає відсутнє. Новий користувач через провайдера одразу потрапляє в застосунок з акаунтом на пошту від провайдера (працює й з `DISABLE_EMAIL_SIGNUP=true`). Пошта мусить бути підтверджена провайдером: без неї (Discord без дозволу на пошту) чи з непідтвердженою вхід відхиляється з поясненням.

**Прив'язка до наявного акаунта.** «Сім'я» → «Способи входу» → «Прив'язати»: далі будь-який прив'язаний спосіб відкриває той самий акаунт і ту саму сім'ю. Автоматичної прив'язки за поштою свідомо немає: вхід через неприв'язаного провайдера з поштою наявного акаунта сервіс відхиляє з підказкою. Спершу увійдіть звичним способом і прив'яжіть провайдера. Відв'язати не можна лише останній спосіб входу.

<div align="center">

<img src="docs/screens/login.webp" width="240" alt="Екран входу: пошта й пароль, нижче кнопки входу через Google, Discord і GitHub">
<img src="docs/screens/family.webp" width="240" alt="Розділ «Способи входу» на екрані сім'ї: пошта й кнопки прив'язки провайдерів">

</div>

## Безпека

**Знайшли вразливість** — не відкривайте публічне issue. Повідомте приватно через GitHub: вкладка **Security** → **Report a vulnerability**.

Для власного сервера:

- **Закрийте реєстрацію**, щойно заведете акаунти всієї сім'ї: `DISABLE_SIGNUP=true` у `.env` і `docker compose up -d auth`. Інакше зареєструватися може будь-хто, хто знає адресу. Як перевірити й як потім додати нового члена сім'ї — в [`infra/README.md`](infra/README.md).
- **Сервіс входу сам обмежує спроби входу** з однієї адреси. Якщо перед стеком є проксі чи тунель, задайте `TRUSTED_PROXIES` і `CLIENT_IP_HEADER` (`.env.example`), інакше ліміт стане один на всіх.
- Назовні публікується лише Caddy: не відкривайте порт Postgres.
- Оновлюйтеся регулярно, а архів бекапу зберігайте зашифрованим: у ньому ключі стека.

## Як це влаштовано

Інтерфейс читає й пише SQLite на пристрої, тож жодна дія не чекає на мережу. PowerSync фоном синхронізує її з Postgres, а записи йдуть через PostgREST (last-write-wins на рівні рядка). Сервер — Postgres 17, PostgREST, PowerSync і сервіс входу на Better Auth за Caddy в одному `compose.yaml`; окремого сервера застосунку немає. Фронтенд — статичний SPA на Vite і TanStack Router. Генератор тижня — чистий TypeScript у [`packages/core`](packages/core): задача з обмеженнями, розв'язана пошуком із випадковістю й обмеженим бектрекінгом, без ML.

## Розробка

```sh
pnpm install
pnpm dev        # apps/web на http://localhost:3000, поруч із піднятим стеком
pnpm lint && pnpm typecheck && pnpm test && pnpm format:check && pnpm build
```

`pnpm dev` бере базу, вхід і синхронізацію з піднятого поруч стека, тож спершу йому потрібен `apps/web/.env` — команда, що його збирає, є в [`infra/README.md`](infra/README.md#розробка-застосунку).

## Документація

Кожна тека пояснює свої рішення у власному `README.md`: [`infra`](infra/README.md) — self-host і секрети ([`DECISIONS.md`](infra/DECISIONS.md) — рішення стека), [`packages/core`](packages/core/README.md) — генератор і формат стартового набору, [`packages/db`](packages/db/README.md) — таблиці й RLS, [`apps/web`](apps/web/README.md) — застосунок і PWA, [`tools`](tools/README.md) — перевірки репозиторію (коментарі, розмір README, зображення, Tailwind). Терміни — у [`GLOSSARY.md`](GLOSSARY.md), карта для AI-агентів — у [`AGENTS.md`](AGENTS.md). Задачі й архітектурні рішення живуть у Linear.

## Ліцензія

[MIT](LICENSE) © 2026 Volodymyr Chornous
