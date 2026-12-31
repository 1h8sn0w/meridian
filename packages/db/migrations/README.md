# migrations — SQL-міграції Postgres

Файли накочує `../migrate.sh` за іменем, по одній транзакції на файл
(`../README.md`, «Як це накочується»).

**Нова міграція — новий файл** `NNNN_назва.sql` з наступним номером, SQL
руками (рушія схеми, drizzle, більше немає). `--> statement-breakpoint` у старих
файлах — залишок drizzle, у нових не потрібен. Застосовані `0000–0007`
заморожені разом із коментарями (`AGENTS.md`); нові — без них, пояснення —
рядком у таблиці нижче. Нова таблиця — чек-лист «Якщо додаєте таблицю» в
`../README.md`.

| Міграція | Що робить |
|----------|-----------|
| `0000_bootstrap.sql` | `current_family_id()` (основа RLS) і тригерна `touch_updated_at()` |
| `0001_schema.sql` | Сім таблиць, енум `meal_type`, індекси, RLS і політики |
| `0002_replication.sql` | Тригери `updated_at`, привілеї ролей, роль і публікація для PowerSync |
| `0003_prefs_shopping.sql` | `meal_pref` і `shopping_check` з тригерами, правами й публікацією |
| `0004_auth.sql` | `family_member` і `family_invite`, хук доступу старого сервісу входу (claim `family_id`; тепер claim кладе `apps/auth`) і три RPC — створити сім'ю, зробити код, прийняти код |
| `0005_meal_gerd.sql` | `meal.gerd` — маркер «ГЕРХ», `boolean NOT NULL DEFAULT false` |
| `0006_meal_source_issues.sql` | `meal.source_issues` — розбіжності в джерелі, `jsonb` масив рядків, `DEFAULT '[]'` |
| `0007_starter_set.sql` | Стартовий набір — `starter.starter_set` поза API, `family.starter_seeded_at` і три RPC: `starter_set_status`, `starter_set`, `claim_starter_set` |
| `0008_powersync_drop_family_access.sql` | `family_member` і `family_invite` поза публікацією `powersync` і без `SELECT` для `powersync_role` — жоден стрім їх не вибирає |
| `0009_powersync_drop_family_pdf_import.sql` | Як `0008`, так само `family` і `pdf_import` (вони йдуть через PostgREST); публікація = рівно синхронізовані таблиці |
| `0010_plan_slot_swapped.sql` | `plan_slot.swapped` — слот змінено ручною заміною, `boolean NOT NULL DEFAULT false`; `NULL` у SQLite — «не замінено» |
| `0011_family_settings.sql` | `family_settings` — налаштування сім'ї одним рядком, вікна сніданку, обіду й вечері |
| `0012_family_settings_anti_repeat.sql` | `family_settings.anti_repeat_days` — антиповтор сім'ї, `integer` 1–7 (`family_settings_anti_repeat_days_range`); `NULL` — стандартні 3 дні з коду |
| `0013_meal_portion_w.sql` | `meal.calories_w`, `protein_w`, `fat_w`, `carbs_w` — цифри порції Ж; наявні `calories` і БЖВ — порція Ч. `NULL` — немає в джерелі, межі ті самі (`>= 0`) |
| `0014_profile_with_snack.sql` | `profile.with_snack` — чи є в днях профілю перекус, `boolean NOT NULL DEFAULT true` |
| `0015_meal_macros_approx.sql` | `meal.macros_approx` — «≈» на БЖВ, `boolean NOT NULL DEFAULT false` |
| `0016_shopping_extra.sql` | `shopping_extra` — свої пункти списку покупок, без відбитка плану |
| `0017_authn.sql` | Схема `authn` (таблиці Better Auth з `pnpm --filter @meridian/auth schema`, camelCase як є), роль `meridian_auth` (пароль ставить `migrate.sh`), `public.member_family_id(uuid)` для claim, `postgrest.pre_config()` (JWKS з `authn.jwks`, вікно grace — доба) і тригер `NOTIFY pgrst` на `authn.jwks` |
| `0018_drop_gotrue_leftovers.sql` | Без залишків GoTrue — `DROP` хука `custom_access_token_hook` з `0004`, `current_family_id()` читає лише claim `family_id` верхнього рівня (без `app_metadata`) |
| `0019_family_membership_read_only.sql` | `family_member` і `family_invite` для `authenticated` лише на читання (`REVOKE INSERT, UPDATE`) — членство й запрошення змінюють тільки три RPC з `0004` |
| `0020_meal_source_url.sql` | `meal.source_url` — посилання на опублікований рецепт-джерело, `text`; лише `https://…` (`meal_source_url_https`, шаблон як `isSourceUrl` ядра) або `NULL` |
| `0021_clear_provider_tokens.sql` | Стирає збережені токени провайдерів в `authn.account` (`accessToken`, `refreshToken`, `idToken` і строки дії → `NULL`); нових `apps/auth` не пише. Решту колонок не чіпає, повтор безпечний |
| `0022_member_email.sql` | Тригер на `authn."user"`: нова пошта акаунта — і в `family_member.email` (`SECURITY DEFINER`, бо `meridian_auth` до `public` доступу не має) |
