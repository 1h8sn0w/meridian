import { readFileSync } from 'node:fs'

export const LETTER_LOCALES = ['uk', 'en', 'pl', 'de'] as const

export type LetterLocale = (typeof LETTER_LOCALES)[number]

export const LETTER_KINDS = [
  'confirm',
  'reset',
  'account-exists',
  'change-approve',
  'change-confirm',
] as const

export type LetterKind = (typeof LETTER_KINDS)[number]

interface LetterText {
  subject: string
  body: string
  button: string
  question: string
  note: string
}

export interface Letter {
  subject: string
  text: string
  html: string
}

export const LOGO = {
  filename: 'meridian.png',
  cid: 'logo@meridian',
  content: readFileSync(
    new URL('../../../web/public/icons/icon-192.png', import.meta.url),
  ),
}

const FALLBACK: Record<LetterLocale, string> = {
  uk: 'Кнопка не працює? Відкрийте це посилання в браузері:',
  en: 'Button not working? Open this link in your browser:',
  pl: 'Przycisk nie działa? Otwórz ten link w przeglądarce:',
  de: 'Der Button funktioniert nicht? Öffne diesen Link im Browser:',
}

const TEXTS: Record<LetterLocale, Record<LetterKind, LetterText>> = {
  uk: {
    confirm: {
      subject: 'Підтвердіть пошту для Meridian',
      body: 'Щоб увійти в Meridian, підтвердіть, що ця пошта ваша. Посилання діє 24 години.',
      button: 'Підтвердити пошту',
      question: 'Ви не реєструвалися в Meridian?',
      note: 'Не відкривайте посилання й видаліть цей лист: без підтвердження цим акаунтом не скористатися.',
    },
    reset: {
      subject: 'Новий пароль для Meridian',
      body: 'Хтось, імовірно ви, попросив змінити пароль у Meridian. Щоб задати новий, відкрийте посилання. Воно одноразове й діє 1 годину.',
      button: 'Задати новий пароль',
      question: 'Ви цього не просили?',
      note: 'Видаліть цей лист: пароль не зміниться.',
    },
    'account-exists': {
      subject: 'Акаунт у Meridian уже є',
      body: 'Хтось, імовірно ви, спробував зареєструватися в Meridian із цією поштою, але акаунт із нею вже є. Увійдіть у нього. Якщо не пам’ятаєте пароль, натисніть «Забули пароль?» на екрані входу.',
      button: 'Відкрити Meridian',
      question: 'Це були не ви?',
      note: 'Нічого робити не треба: в акаунті нічого не змінилося.',
    },
    'change-approve': {
      subject: 'Зміна пошти в Meridian',
      body: 'Хтось, імовірно ви, хоче змінити пошту вашого акаунта в Meridian. Щоб дозволити це, відкрийте посилання. Далі прийде лист на нову пошту. Посилання діє 24 години.',
      button: 'Дозволити зміну пошти',
      question: 'Ви цього не просили?',
      note: 'Не відкривайте посилання: пошта не зміниться. Хтось має доступ до вашого акаунта, тож змініть пароль: «Забули пароль?» на екрані входу.',
    },
    'change-confirm': {
      subject: 'Підтвердіть нову пошту для Meridian',
      body: 'Щоб входити в Meridian із цією поштою, підтвердіть, що вона ваша. Посилання діє 24 години.',
      button: 'Підтвердити нову пошту',
      question: 'Ви цього не просили?',
      note: 'Не відкривайте посилання й видаліть цей лист.',
    },
  },
  en: {
    confirm: {
      subject: 'Confirm your email for Meridian',
      body: 'To sign in to Meridian, confirm that this email is yours. The link works for 24 hours.',
      button: 'Confirm email',
      question: 'Didn’t sign up for Meridian?',
      note: 'Don’t open the link and delete this message: the account can’t be used until it is confirmed.',
    },
    reset: {
      subject: 'New password for Meridian',
      body: 'Someone, probably you, asked to change the password in Meridian. Open the link to set a new one. It works once, for 1 hour.',
      button: 'Set a new password',
      question: 'Didn’t ask for this?',
      note: 'Delete this message: the password stays the same.',
    },
    'account-exists': {
      subject: 'You already have a Meridian account',
      body: 'Someone, probably you, tried to sign up for Meridian with this email, but it already has an account. Sign in to it. If you don’t remember the password, choose “Forgot password?” on the sign-in screen.',
      button: 'Open Meridian',
      question: 'Wasn’t you?',
      note: 'There is nothing to do: nothing in the account has changed.',
    },
    'change-approve': {
      subject: 'Email change in Meridian',
      body: 'Someone, probably you, wants to change the email of your Meridian account. Open the link to allow it. The next message will go to the new email. The link works for 24 hours.',
      button: 'Allow the change',
      question: 'Didn’t ask for this?',
      note: 'Don’t open the link: the email will stay the same. Someone has access to your account, so change the password: “Forgot password?” on the sign-in screen.',
    },
    'change-confirm': {
      subject: 'Confirm your new email for Meridian',
      body: 'To sign in to Meridian with this email, confirm that it is yours. The link works for 24 hours.',
      button: 'Confirm new email',
      question: 'Didn’t ask for this?',
      note: 'Don’t open the link and delete this message.',
    },
  },
  pl: {
    confirm: {
      subject: 'Potwierdź e-mail dla Meridian',
      body: 'Aby zalogować się do Meridian, potwierdź, że ten adres należy do ciebie. Link działa 24 godziny.',
      button: 'Potwierdź e-mail',
      question: 'To nie ty zakładasz konto w Meridian?',
      note: 'Nie otwieraj linku i usuń tę wiadomość: bez potwierdzenia nikt nie skorzysta z tego konta.',
    },
    reset: {
      subject: 'Nowe hasło do Meridian',
      body: 'Ktoś, zapewne ty, poprosił o zmianę hasła w Meridian. Aby ustawić nowe, otwórz link. Jest jednorazowy i działa 1 godzinę.',
      button: 'Ustaw nowe hasło',
      question: 'To nie twoja prośba?',
      note: 'Usuń tę wiadomość: hasło się nie zmieni.',
    },
    'account-exists': {
      subject: 'Masz już konto w Meridian',
      body: 'Ktoś, zapewne ty, próbował zarejestrować się w Meridian z tym adresem, ale konto z nim już istnieje. Zaloguj się na nie. Jeśli nie pamiętasz hasła, wybierz „Nie pamiętasz hasła?” na ekranie logowania.',
      button: 'Otwórz Meridian',
      question: 'To nie ty?',
      note: 'Nic nie musisz robić: na koncie nic się nie zmieniło.',
    },
    'change-approve': {
      subject: 'Zmiana e-maila w Meridian',
      body: 'Ktoś, zapewne ty, chce zmienić e-mail twojego konta w Meridian. Aby na to pozwolić, otwórz link. Następna wiadomość przyjdzie na nowy adres. Link działa 24 godziny.',
      button: 'Zezwól na zmianę',
      question: 'To nie twoja prośba?',
      note: 'Nie otwieraj linku: e-mail się nie zmieni. Ktoś ma dostęp do twojego konta, więc zmień hasło: „Nie pamiętasz hasła?” na ekranie logowania.',
    },
    'change-confirm': {
      subject: 'Potwierdź nowy e-mail dla Meridian',
      body: 'Aby logować się do Meridian tym adresem, potwierdź, że należy do ciebie. Link działa 24 godziny.',
      button: 'Potwierdź nowy e-mail',
      question: 'To nie twoja prośba?',
      note: 'Nie otwieraj linku i usuń tę wiadomość.',
    },
  },
  de: {
    confirm: {
      subject: 'Bestätige deine E-Mail für Meridian',
      body: 'Um dich bei Meridian anzumelden, bestätige, dass diese E-Mail dir gehört. Der Link gilt 24 Stunden.',
      button: 'E-Mail bestätigen',
      question: 'Du hast dich nicht bei Meridian registriert?',
      note: 'Öffne den Link nicht und lösche diese Nachricht: Ohne Bestätigung lässt sich das Konto nicht nutzen.',
    },
    reset: {
      subject: 'Neues Passwort für Meridian',
      body: 'Jemand, vermutlich du, möchte das Passwort in Meridian ändern. Öffne den Link, um ein neues festzulegen. Er funktioniert einmal und gilt 1 Stunde.',
      button: 'Neues Passwort festlegen',
      question: 'Das warst nicht du?',
      note: 'Lösche diese Nachricht: Das Passwort bleibt gleich.',
    },
    'account-exists': {
      subject: 'Du hast schon ein Meridian-Konto',
      body: 'Jemand, vermutlich du, wollte sich mit dieser E-Mail bei Meridian registrieren, aber dazu gibt es schon ein Konto. Melde dich damit an. Wenn du das Passwort nicht mehr weißt, wähle „Passwort vergessen?“ auf der Anmeldeseite.',
      button: 'Meridian öffnen',
      question: 'Das warst nicht du?',
      note: 'Du musst nichts tun: Am Konto hat sich nichts geändert.',
    },
    'change-approve': {
      subject: 'E-Mail-Änderung in Meridian',
      body: 'Jemand, vermutlich du, möchte die E-Mail deines Meridian-Kontos ändern. Öffne den Link, um das zu erlauben. Die nächste Nachricht geht an die neue E-Mail. Der Link gilt 24 Stunden.',
      button: 'Änderung erlauben',
      question: 'Das warst nicht du?',
      note: 'Öffne den Link nicht: Die E-Mail bleibt gleich. Jemand hat Zugriff auf dein Konto, also ändere das Passwort: „Passwort vergessen?“ auf der Anmeldeseite.',
    },
    'change-confirm': {
      subject: 'Bestätige deine neue E-Mail für Meridian',
      body: 'Um dich mit dieser E-Mail bei Meridian anzumelden, bestätige, dass sie dir gehört. Der Link gilt 24 Stunden.',
      button: 'Neue E-Mail bestätigen',
      question: 'Das warst nicht du?',
      note: 'Öffne den Link nicht und lösche diese Nachricht.',
    },
  },
}

export function letterLocale(acceptLanguage: string | null): LetterLocale {
  const [wanted = 'uk'] = (acceptLanguage ?? '').split(',').flatMap((tag) => {
    const base = tag.trim().slice(0, 2).toLowerCase()
    return LETTER_LOCALES.filter((locale) => locale === base)
  })
  return wanted
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]!)
}

function prose(value: string): string {
  return escapeHtml(value).replace(/(?<!\S)(\p{L}|\d+) /gu, '$1&nbsp;')
}

const SANS =
  "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const TABLE =
  'table role="presentation" cellpadding="0" cellspacing="0" border="0"'

function layout(locale: LetterLocale, letter: LetterText, url: string): string {
  const subject = escapeHtml(letter.subject)
  const link = escapeHtml(url)
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${subject}</title>
<style>
:root{color-scheme:light dark}
@media (prefers-color-scheme:dark){
.page{background:#0f1118!important}
.ink{color:#ecebf3!important}
.mut{color:#b4b1c3!important}
.sub{color:#9a97ab!important}
.line{border-color:#2b2a38!important}
}
</style>
</head>
<body class="page" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(letter.body)}</div>
<${TABLE} width="100%" bgcolor="#ffffff" class="page" style="background:#ffffff"><tr><td align="center" style="padding:48px 24px">
<!--[if mso]><${TABLE} width="480"><tr><td><![endif]-->
<${TABLE} width="100%" style="max-width:480px;text-align:left">
<tr><td style="padding-bottom:44px"><${TABLE}><tr>
<td style="padding-right:12px"><img src="cid:${LOGO.cid}" width="44" height="44" alt="M" style="display:block;border:0;width:44px;height:44px;border-radius:10px;background:#14171e;color:#4f9dff;font:700 22px/44px Georgia,'Times New Roman',serif;text-align:center"></td>
<td class="ink" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;color:#1d1b26">Meridian</td>
</tr></table></td></tr>
<tr><td style="padding-bottom:16px"><h1 class="ink" style="margin:0;${SANS};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;overflow-wrap:break-word;color:#1d1b26">${subject}</h1></td></tr>
<tr><td style="padding-bottom:28px"><p class="ink" style="margin:0;${SANS};font-size:17px;line-height:1.6;color:#1d1b26">${prose(letter.body)}</p></td></tr>
<tr><td style="padding-bottom:40px"><${TABLE}><tr><td align="center" bgcolor="#4f9dff" style="background:#4f9dff;border-radius:999px;mso-padding-alt:15px 28px"><a href="${link}" style="display:inline-block;padding:15px 28px;border-radius:999px;background:#4f9dff;color:#15131c;${SANS};font-size:16px;line-height:1.25;font-weight:600;text-decoration:none">${escapeHtml(letter.button)}</a></td></tr></table></td></tr>
<tr><td class="line" style="border-top:1px solid #e4e3ea;padding:24px 0"><p class="mut" style="margin:0;${SANS};font-size:15px;line-height:1.55;color:#4f4c5c"><strong class="ink" style="color:#1d1b26">${prose(letter.question)}</strong> ${prose(letter.note)}</p></td></tr>
<tr><td><p class="sub" style="margin:0;${SANS};font-size:12px;line-height:1.5;color:#6b687a">${prose(FALLBACK[locale])}<br><a href="${link}" class="sub" style="color:#6b687a;text-decoration:none;word-break:break-all">${link}</a></p></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`
}

export function renderLetter(
  kind: LetterKind,
  locale: LetterLocale,
  url: string,
): Letter {
  const letter = TEXTS[locale][kind]
  const { subject, body, button, question, note } = letter
  return {
    subject,
    text: `${body}\n\n${button}:\n${url}\n\n${question} ${note}\n`,
    html: layout(locale, letter, url),
  }
}
