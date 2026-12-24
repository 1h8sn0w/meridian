# styles

Єдиний Tailwind у репозиторії (`styles.css`), шрифти й дизайн «Сонячна дуга».
Екрани й UI-кіт — [`components`](../components/README.md), збірка —
[`apps/web`](../../README.md).

## Tailwind і токени

**Tailwind у репозиторії рівно один — тут:** плагін `@tailwindcss/vite`, точка
входу `styles.css`, конфігурація в CSS. Не відроджувати CLI-збірку V1,
Play CDN, PostCSS чи JS-конфіг.

- **Токени — у `@theme`.** Ті, що посилаються на інші змінні (тема, фаза,
  колір профілю), — у `@theme inline`, інакше utility-клас підставить
  посилання замість значення. Прозорі варіанти рахує `color-mix`, рантайм
  задає лише `--accent` / `--profile-color`.
- **Аватар непрозорий** (`bg-profile-fill`); обвідки стека й пігулки шапки —
  `app-solid`, непрозорий `bg-app` з неба й сонця: диски, а не прозорі кільця.
- **Літера аватара — `items-cap-center`:** порожній `::before` ставить базову
  лінію на `50% + cap / 2` (`--ink-cap` від `centerInk`, без JS — `1cap`:
  буває хибним у fallback). `text-box-trim` немає у Firefox.
- **Preflight вимкнено**: шари імпортуються явно без `preflight.css`, щоб
  лишити нативний вигляд form controls; потрібний reset — у шарі `base`.
- **`source(none)` і `@source` не потрібні**: автовизначення стартує з
  `apps/web` і саме ігнорує `node_modules` та ігноване git'ом.
- Фаза неба — зареєстровані властивості (`@property --phase-*`): переходити
  браузер уміє лише між значеннями відомого типу. `--phase-top` читає `Sky`
  для системної смуги; полудень — запасна фаза до першого `applySky`.
- `stagger` не затримує `<dialog>` усередині `<main>` — модальний аркуш інакше
  лишався б прозорим. Скло шапки (`header-glass`) дає анімація від прокрутки;
  без неї скло є одразу. `prefers-reduced-transparency` вимикає прозорість.
- **Небо й смуга прокрутки** (`Sky`). Небо (`--sky-paint`) —
  нерухомий `body::before` у `100vw`; на `<html>` лише `--sky-bottom` (iOS без
  `background-attachment: fixed`). Під смугу зарезервовано місце
  (`scrollbar-gutter: stable`). Класичну доріжку Chromium і Safari фарбують
  лише фоном кореня, тож небо — в
  `html.classic-scrollbar::-webkit-scrollbar-track`, корінь прокручується
  завжди. Без класу `::-webkit-scrollbar` не стилізується (оверлейна смуга
  macOS стала б класичною); з класом `scrollbar-color` — `auto`. Під
  `dialog:modal` доріжка накрита `--ui-overlay`.
- Правило значень — в `AGENTS.md`. Після заміни typography-токенів перевіряти
  line-height, переповнення на мобільній ширині й межі breakpoint.

## Шрифти

UI — **Fixel Text** (MacPaw); wordmark «Meridian» — **Nyght Serif** Medium
(Maksym Kobuzan / Tunera, OFL). `woff2` у `public/fonts/` і SHELL-кеші
воркера; без CDN. Mono — Geist Mono Variable.

## Дизайн «Сонячна дуга»

Небо змінює колір з активним прийомом: `Sky` ставить `data-phase` на `<html>`
з вікон `slotAt`, як і картка страви. Токени — `@theme` у `styles.css`.

- **Два шари кольору не змішуються.** Небо (`--sky-*`, `--sun`) — атмосфера,
  акцент (колір активного профілю) — інтерактив: `text-accent` затемнений для
  світлої теми, заливка — `bg-accent-fill` з темним текстом. Помилка —
  `text-warning`; без перекладу `ErrorText` дає оригінал сервера.
- **Теми — за системою**, без `dark:`.
- **Заокруглення:** скло (`glass`) — `rounded-3xl`; поля, плитки, рядки в
  картці — `rounded-2xl`; усе натискне — `rounded-full`.
- Іконки — `@phosphor-icons/react`, не емодзі; декоративна біля підпису —
  `aria-hidden`. UI — Fixel Text (self-host `public/fonts/`), wordmark —
  Nyght Serif через `font-brand`; mono — `@fontsource-variable/geist-mono`.
  Числа — `font-mono tabular-nums`.
- **Рух — лише осмислений і під `motion-safe:`**: `stagger`, відгук на натиск,
  View Transitions між екранами. Анімуються `transform` і `opacity` (крім дуг
  годинника, `stroke-dashoffset`, і скла шапки за прокруткою), не
  `transition-all`. `transition-colors` — не рух, без `motion-safe:`; стереже
  `motion-classes.test.ts`.
- Рантаймові значення — CSS-змінні чи `style`; прогрес — `scale`, не ширина.
- На телефоні тип прийому — над назвою страви, не колонкою.
- `Field` не прибирає нативний фокус: без Preflight обведення браузера —
  єдиний індикатор із клавіатури.
- `ScreenHeader` для `AuthShell` і `AppShell`, з `LocaleSwitcher` (вузький —
  прапор); `AppShell` додає `ProfileMenu`. Скло — лише над вмістом
  (`header-glass`). Поки `AppGate` читає сесію, видно той самий каркас. Рецепт
  (`collapsingTitle`): `h1` до 2 рядків — у вмісті, в шапці — `header-title`.
