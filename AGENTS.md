# AGENTS.md — Meridian

**Meridian** — планувальник харчування для сім'ї. Бере плани дієтолога (PDF),
розкладає їх на страви й сам збирає раціон на тиждень: тримає калорійність і
структуру дієтолога, але міксує страви з кількох планів. Терміни — у
[`GLOSSARY.md`](GLOSSARY.md).

Цей файл — карта репозиторію й тверді правила. Нюанси шарів живуть у README
їхніх тек.

---

## Правило документації

- **Перед зміною файлу прочитай `README.md` найближчої теки вгору** (у `infra`
  ще й `DECISIONS.md`). Там правила шару, які не видно з коду.
- **Нюанс модуля пишеш у `README.md` його теки**, під заголовком з **ім'ям
  експорту** (`### saveWeek`), щоб `grep` знаходив і код, і нюанс. Інваріант —
  у тест із назвою-реченням; те, що виражається іменем чи типом, — в ім'я чи
  тип. README теки — не більше 12 тис. символів: перевищення валить
  `pnpm lint` (`tools/check-readme-size.mjs`).
- **Коментарів у коді не пишемо** (рішення власника): код читають і пишуть лише
  агенти. Лишаються директиви інструментів (`@ts-check`, `/// <reference>`,
  `eslint-disable … -- причина`, `@ts-expect-error`, шебанг,
  `# yaml-language-server:`, `# syntax=`). Винятки для людини, що хостить
  сама: `.env.example`, шаблони issue й PR. Застосовані міграції `0000–0007`
  заморожені як історія; нові міграції — без коментарів, пояснення рядком у
  таблиці `packages/db/migrations/README.md`. Храповик на весь репозиторій —
  `tools/check-comments.mjs` і `eslint.config.base.mjs`: новий коментар будь-де
  валить `pnpm lint` і CI.
- **Спрощення з відомою межею (`ponytail:`) — у README теки** під
  `## Відомі стелі (ponytail)`: що спрощено, межа, шлях апгрейду. Не в код.
- **Змінив `README.md` у корені — перепиши `README.en.md`** у тому ж PR:
  українська версія основна, англійська — її переклад.
- **Чекліст рев'ю (`code-review`) — ці правила плюс одне питання:** чи оновлено
  `README.md` кожної теки, де змінився код (нове ім'я, нюанс, стеля).

---

## Карта репозиторію

pnpm-воркспейс. Команди — скрипти кореневого `package.json` (рекурсивні по
воркспейсу, крім `dev` і `db:migrate`); перевірка перед PR —
`pnpm lint && pnpm typecheck && pnpm test && pnpm format:check && pnpm build`.

| Тека | Що там | Читати |
|------|--------|--------|
| `apps/web` | Статичний SPA: Vite + TanStack Router, PWA. Стилі, публічний конфіг, збірка | [`README.md`](apps/web/README.md) |
| `apps/web/src/components` | Екрани, UI-кіт `ui.tsx` | [`README.md`](apps/web/src/components/README.md) |
| `apps/web/src/styles` | Tailwind (`styles.css`, токени `@theme`), шрифти, дизайн «Сонячна дуга» | [`README.md`](apps/web/src/styles/README.md) |
| `apps/web/src/lib` | Вхід, годинник дня, нагадування, стартовий набір, PDF-текст | [`README.md`](apps/web/src/lib/README.md) |
| `apps/web/src/lib/data` | Читання й записи локальної бази; карта «фіча → екран → таблиця» | [`README.md`](apps/web/src/lib/data/README.md) |
| `apps/web/src/lib/powersync` | Синхронізація на пристрої: схема, конектор, `enqueue` | [`README.md`](apps/web/src/lib/powersync/README.md) |
| `apps/web/src/lib/i18n` | Мова інтерфейсу: словники `uk`/`en`/`pl`/`de`, вибір мови, `Intl` | [`README.md`](apps/web/src/lib/i18n/README.md) |
| `apps/web/src/routes` | Тонкі маршрути TanStack; `routeTree.gen.ts` генерується й комітиться | `apps/web/README.md` |
| `apps/auth` | Сервіс входу на Better Auth: email і пароль, сесія, JWT (EdDSA, JWKS) для PostgREST і PowerSync | [`README.md`](apps/auth/README.md) |
| `apps/auth/src/letters` | Листи: тексти, спільний макет, стиль, як додати новий | [`README.md`](apps/auth/src/letters/README.md) |
| `packages/core` | Домен чистим TS: генератор, заміна, провенанс, покупки, стартовий набір, виведені id | [`README.md`](packages/core/README.md) |
| `packages/db` | SQL-міграції Postgres, `migrate.sh`, RLS, модель сім'ї | [`README.md`](packages/db/README.md) |
| `packages/db/migrations` | Файли міграцій і таблиця «міграція → що робить» | [`README.md`](packages/db/migrations/README.md) |
| `infra` | Compose-стек, секрети, ролі БД, CI. Людині — `README.md`, агенту — `DECISIONS.md` | [`DECISIONS.md`](infra/DECISIONS.md) |
| `infra/caddy` | Єдиний вхід (Caddyfile), образ `caddy`, CVE-скани, оновлення Caddy | [`README.md`](infra/caddy/README.md) |
| `infra/powersync` | Серверні правила синхронізації | [`README.md`](infra/powersync/README.md) |
| `tools` | `check-comments.mjs`, `check-readme-size.mjs`, `check-images.mjs`, `check-tailwind.mjs`, `check-task-ids.mjs` | [`README.md`](tools/README.md) |
| `.github/workflows` | `ci.yml`, `docker-publish.yml`, `image-scan.yml` | `infra/DECISIONS.md` |

**Стек V2 (local-first).** Джерело істини для інтерфейсу — SQLite на пристрої;
PowerSync фоном синхронізує його з Postgres; записи йдуть через PostgREST
(LWW на рівні рядка, без CRDT). Сервер — Postgres 17, PostgREST, PowerSync
і сервіс входу `apps/auth` (Better Auth) за Caddy в одному `compose.yaml`.
Сервера застосунку немає: `auth` — виняток лише для входу й токенів. Обґрунтування — [`infra/DECISIONS.md`](infra/DECISIONS.md),
таблиці — міграції `packages/db/migrations`.
V1 (прототип в одному HTML) видалено — шукати в історії git.

**Модель даних** описують `packages/core/src/types.ts` і міграції
`packages/db/migrations`, а не цей файл.

---

## Перехресні інваріанти

Правила, що не належать одній теці:

- **Один claim тримає все.** `family_id` у JWT кладе сервіс входу
  (`apps/auth`, `tokenClaims`), на ньому стоять RLS
  (`public.current_family_id()`) і стріми PowerSync
  (`auth.parameter('family_id')`). Немає claim — порожньо й без помилок.
- **Синхронна таблиця змінюється в чотирьох місцях разом:** міграція
  (публікація `powersync`, `GRANT SELECT` для `powersync_role`),
  `infra/powersync/sync-config.yaml`, `AppSchema` і
  `JSON_COLUMNS`/`BOOLEAN_COLUMNS`. Розбіжність ловить
  `apps/web/src/lib/powersync/sync-contract.test.ts`.
- **Видалення — це `deleted_at`.** Фізичного DELETE немає ні в коді, ні в
  правах; у кожній вибірці sync — `deleted_at IS NULL`.
- **Рядок під частковим унікальним індексом створюється з виведеним id**
  (`packages/core/src/sync-ids.ts`), а шукається за природним ключем.
- **Стан пристрою не синхронізується:** активний профіль, охоплення списку
  покупок, нагадування (`packages/db/README.md`).
- **`PUBLIC_*` береться рантаймом** — Caddy вписує його в `/env.js`. Під час
  збірки веб-образу `PUBLIC_*` не задавати (`apps/web/README.md`).

---

## Тверді правила

### Мова й залежності

- **Основна мова інтерфейсу — українська**, англійська, польська й
  німецька — переклади (`apps/web/src/lib/i18n`). Уся копірайтинг-частина,
  підписи, повідомлення — у словниках, кожен новий рядок — одразу в усі
  чотири, простою мовою (README там само). Калорії — ккал, БЖВ — грами.
  Російська не підтримується й не додається.
- **Жодних російських залежностей, сервісів чи джерел** — ні бібліотек, ні API,
  ні шрифтів російського походження.
- **Класичні, перевірені рішення й простий код.** Нова залежність — лише коли
  без неї ніяк, з обґрунтуванням у PR; postinstall — через `allowBuilds` у
  `pnpm-workspace.yaml`.
- **Конфіги й API звіряються з офіційною документацією**, а не пишуться з
  пам'яті. Розбіжність з інструкцією фіксується в README теки.

### Провенанс даних

Кожне поле кожної страви й рецепта береться **лише** з одного з трьох джерел:
(1) плану дієтолога, (2) імпорту з цього PDF, (3) ручного вводу користувача,
який переписує зі свого джерела.

Застосунок **ніколи не генерує, не вгадує й не доповнює** значень: назви,
калорії, БЖВ, інгредієнти, кількості, кроки, час, порції, фото. Немає в
джерелі — поле порожнє, а секція UI ховається. Жодних «приблизних», «типових»
чи «схожих» значень. Порожнє — `null`, а не нуль: нуль — це справжній нуль.

**Виняток лише для калорій і БЖВ.** На калоріях тримається коридор
генератора, а частина планів не дає цифр. Тому калорійність і БЖВ страви зі
стартового набору можуть бути оцінкою з загальних таблиць харчування чи
приблизним значенням джерела — лише з `caloriesApprox: true` /
`macrosApprox: true` і префіксом «≈» в UI (БЖВ — рішення власника
2026-10-29). Ручний ввід і імпорт із PDF «≈» не ставлять, а правка калорій
чи БЖВ знімає свою позначку. Очевидні описки в плані виправляються,
а розбіжності в цифрах лишаються як є й описуються в `sourceIssues`. Те саме правило — для роботи агента: не
вигадувати полів, API й команд.

### Приватність і PII

Застосунок зберігає чутливі дані сімей, тож усе, що створюють агенти, — код,
demo- і seed-дані, README, коміти, PR, задачі й документи трекера — лишається
**generic** і не прив'язане до жодної реальної людини, включно з власником.

- Ніяких реальних імен, email, телефонів, адрес. Приклади вигадані
  (`user@example.com`, «Користувач 1», «Дитина 1»).
- Задачі й PR описують проблему й рішення generic-мовою («користувач», «профіль
  сім'ї»); коміти — суто технічно.
- **Плани дієтолога й справжній стартовий набір у репозиторій не потрапляють
  ніколи** — ні файлом, ні фікстурою, ні прикладом. У репозиторії лише
  вигаданий `infra/starter-set.example.json`.
- Правило передається суб-агентам у промпті.
- Виняток — технічні поля, де ідентифікація власника потрібна за домовленістю
  (`LICENSE`, `package.json.author`, git-конфіг).

### Стилі

**Tailwind — без arbitrary values.** Стереже `tools/check-tailwind.mjs`
(`pnpm lint`). Не писати `py-[7px]`, `text-[13px]`, `rounded-[10px]` і не
відтворювати їх «точність» дробовими класами на кшталт `py-1.75`. Брати
найближчий токен зі стандартної шкали (`py-2`, `text-sm`, `rounded-xl`).
Arbitrary variants (`[&.active]`, `[&_input]`) дозволені: це селектори, а не
значення. Значення, яке не можна округлити без втрати поведінки (safe area,
колір профілю, точний breakpoint), — семантичний іменований токен у `@theme`
(`apps/web/src/styles/styles.css`). Решта правил стилів і дизайну —
`apps/web/src/styles/README.md`.

### Репозиторій

- **Кінці рядків — LF скрізь** (`.gitattributes`: `* text=auto eol=lf`).
  Не додавати `core.autocrlf`: з CRLF на Windows `prettier --check` вічно
  червоний, а `git status` показує незмінені файли. Бінарні розширення
  перелічено явно — автовизначення може зіпсувати файл без NUL на початку.
- **`.prettierignore` — шляхи повністю.** Патерни без якоря: голе `data/`
  сховало б і `apps/web/src/lib/data/`. Prettier не чіпає `*.md` (пишуться
  руками) і `routeTree.gen.ts`; `*.md` і `.env` виключає `.dockerignore` —
  контекст образу корінь репозиторію.
- **`pnpm-workspace.yaml`:** `allowBuilds` — `esbuild`, `lightningcss` (зі
  стартера TanStack Start), `unrs-resolver` (`eslint-plugin-import-x`) і
  `@journeyapps/wa-sqlite` (його postinstall тягне бінарник
  SQLite під версію PowerSync, без нього клієнтської бази немає).
  `overrides`: `nanostores` вирізано з дерева `better-auth` (потрібен лише його
  браузерним клієнтам), `cross-spawn` ≥ 7.1.2 у dev-ланцюжку eslint
  (GHSA-ghv9-86vm-4v8m, Critical).
  `ignoredOptionalDependencies: @napi-rs/canvas` — рендер PDF у Node (37 МБ),
  а потрібен лише текстовий шар у браузері.
- **ESLint спільний:** правила — `eslint.config.base.mjs` у корені, `eslint.config.js`
  пакета лише розгортає базу й додає свій `ignores` (`dist/` і
  `eslint.config.js` база ігнорує сама). Хуки React перевіряє
  `eslint-plugin-react-hooks`, набір `recommended`. Prettier —
  `prettier.config.mjs` у корені (значення — зі стартера TanStack Start).
- Один менеджер пакетів — pnpm (`pnpm-lock.yaml`).
- **Без ідентифікаторів задач і посилань на трекер.** Трекер задач
  внутрішній, а код відкритий: у файлах репозиторію, комітах, назвах і описах
  PR немає ні номерів задач, ні посилань на трекер — замість «див. задачу»
  коротка суть. Коміт — українською, лише `суть`. Файли стереже
  `tools/check-task-ids.mjs` (`pnpm lint`).
- **Знімки доказу в git не кладемо.** `pnpm lint` (`tools/check-images.mjs`)
  пускає лише іконки `apps/web/public/icons/`, картку
  `apps/web/public/og-image.png`, фото демо-набору
  `apps/web/public/demo-photos/*.jpg` і продуктові `docs/screens/*.webp`.
  Кадри для PR — гілка `openclaw-assets` або тіло PR.
