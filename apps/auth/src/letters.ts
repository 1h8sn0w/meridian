export const LETTER_LOCALES = ['uk', 'en', 'pl', 'de'] as const

export type LetterLocale = (typeof LETTER_LOCALES)[number]

export type LetterKind =
  'confirm' | 'reset' | 'account-exists' | 'change-approve' | 'change-confirm'

interface LetterText {
  subject: string
  body: string
  button: string
  note: string
}

export interface Letter {
  subject: string
  text: string
  html: string
}

const TEXTS: Record<LetterLocale, Record<LetterKind, LetterText>> = {
  uk: {
    confirm: {
      subject: 'Підтвердіть пошту для Meridian',
      body: 'Щоб увійти в Meridian, підтвердіть, що ця пошта ваша. Посилання діє 24 години.',
      button: 'Підтвердити пошту',
      note: 'Ви не реєструвалися в Meridian? Не відкривайте посилання й видаліть цей лист: без підтвердження цим акаунтом не скористатися.',
    },
    reset: {
      subject: 'Новий пароль для Meridian',
      body: 'Хтось, імовірно ви, попросив змінити пароль у Meridian. Щоб задати новий, відкрийте посилання. Воно одноразове й діє 1 годину.',
      button: 'Задати новий пароль',
      note: 'Ви цього не просили? Видаліть цей лист: пароль не зміниться.',
    },
    'account-exists': {
      subject: 'Акаунт у Meridian уже є',
      body: 'Хтось, імовірно ви, спробував зареєструватися в Meridian із цією поштою, але акаунт із нею вже є. Увійдіть у нього. Якщо не пам’ятаєте пароль, натисніть «Забули пароль?» на екрані входу.',
      button: 'Відкрити Meridian',
      note: 'Це були не ви? Нічого робити не треба: в акаунті нічого не змінилося.',
    },
    'change-approve': {
      subject: 'Зміна пошти в Meridian',
      body: 'Хтось, імовірно ви, хоче змінити пошту вашого акаунта в Meridian. Щоб дозволити це, відкрийте посилання. Далі прийде лист на нову пошту. Посилання діє 24 години.',
      button: 'Дозволити зміну пошти',
      note: 'Ви цього не просили? Не відкривайте посилання: пошта не зміниться. Хтось має доступ до вашого акаунта, тож змініть пароль: «Забули пароль?» на екрані входу.',
    },
    'change-confirm': {
      subject: 'Підтвердіть нову пошту для Meridian',
      body: 'Щоб входити в Meridian із цією поштою, підтвердіть, що вона ваша. Посилання діє 24 години.',
      button: 'Підтвердити нову пошту',
      note: 'Ви цього не просили? Не відкривайте посилання й видаліть цей лист.',
    },
  },
  en: {
    confirm: {
      subject: 'Confirm your email for Meridian',
      body: 'To sign in to Meridian, confirm that this email is yours. The link works for 24 hours.',
      button: 'Confirm email',
      note: 'Didn’t sign up for Meridian? Don’t open the link and delete this message: the account can’t be used until it is confirmed.',
    },
    reset: {
      subject: 'New password for Meridian',
      body: 'Someone, probably you, asked to change the password in Meridian. Open the link to set a new one. It works once, for 1 hour.',
      button: 'Set a new password',
      note: 'Didn’t ask for this? Delete this message: the password stays the same.',
    },
    'account-exists': {
      subject: 'You already have a Meridian account',
      body: 'Someone, probably you, tried to sign up for Meridian with this email, but it already has an account. Sign in to it. If you don’t remember the password, choose “Forgot password?” on the sign-in screen.',
      button: 'Open Meridian',
      note: 'Wasn’t you? There is nothing to do: nothing in the account has changed.',
    },
    'change-approve': {
      subject: 'Email change in Meridian',
      body: 'Someone, probably you, wants to change the email of your Meridian account. Open the link to allow it. The next message will go to the new email. The link works for 24 hours.',
      button: 'Allow the change',
      note: 'Didn’t ask for this? Don’t open the link: the email will stay the same. Someone has access to your account, so change the password: “Forgot password?” on the sign-in screen.',
    },
    'change-confirm': {
      subject: 'Confirm your new email for Meridian',
      body: 'To sign in to Meridian with this email, confirm that it is yours. The link works for 24 hours.',
      button: 'Confirm new email',
      note: 'Didn’t ask for this? Don’t open the link and delete this message.',
    },
  },
  pl: {
    confirm: {
      subject: 'Potwierdź e-mail dla Meridian',
      body: 'Aby zalogować się do Meridian, potwierdź, że ten adres należy do ciebie. Link działa 24 godziny.',
      button: 'Potwierdź e-mail',
      note: 'To nie ty zakładasz konto w Meridian? Nie otwieraj linku i usuń tę wiadomość: bez potwierdzenia nikt nie skorzysta z tego konta.',
    },
    reset: {
      subject: 'Nowe hasło do Meridian',
      body: 'Ktoś, zapewne ty, poprosił o zmianę hasła w Meridian. Aby ustawić nowe, otwórz link. Jest jednorazowy i działa 1 godzinę.',
      button: 'Ustaw nowe hasło',
      note: 'To nie twoja prośba? Usuń tę wiadomość: hasło się nie zmieni.',
    },
    'account-exists': {
      subject: 'Masz już konto w Meridian',
      body: 'Ktoś, zapewne ty, próbował zarejestrować się w Meridian z tym adresem, ale konto z nim już istnieje. Zaloguj się na nie. Jeśli nie pamiętasz hasła, wybierz „Nie pamiętasz hasła?” na ekranie logowania.',
      button: 'Otwórz Meridian',
      note: 'To nie ty? Nic nie musisz robić: na koncie nic się nie zmieniło.',
    },
    'change-approve': {
      subject: 'Zmiana e-maila w Meridian',
      body: 'Ktoś, zapewne ty, chce zmienić e-mail twojego konta w Meridian. Aby na to pozwolić, otwórz link. Następna wiadomość przyjdzie na nowy adres. Link działa 24 godziny.',
      button: 'Zezwól na zmianę',
      note: 'To nie twoja prośba? Nie otwieraj linku: e-mail się nie zmieni. Ktoś ma dostęp do twojego konta, więc zmień hasło: „Nie pamiętasz hasła?” na ekranie logowania.',
    },
    'change-confirm': {
      subject: 'Potwierdź nowy e-mail dla Meridian',
      body: 'Aby logować się do Meridian tym adresem, potwierdź, że należy do ciebie. Link działa 24 godziny.',
      button: 'Potwierdź nowy e-mail',
      note: 'To nie twoja prośba? Nie otwieraj linku i usuń tę wiadomość.',
    },
  },
  de: {
    confirm: {
      subject: 'Bestätige deine E-Mail für Meridian',
      body: 'Um dich bei Meridian anzumelden, bestätige, dass diese E-Mail dir gehört. Der Link gilt 24 Stunden.',
      button: 'E-Mail bestätigen',
      note: 'Du hast dich nicht bei Meridian registriert? Öffne den Link nicht und lösche diese Nachricht: Ohne Bestätigung lässt sich das Konto nicht nutzen.',
    },
    reset: {
      subject: 'Neues Passwort für Meridian',
      body: 'Jemand, vermutlich du, möchte das Passwort in Meridian ändern. Öffne den Link, um ein neues festzulegen. Er funktioniert einmal und gilt 1 Stunde.',
      button: 'Neues Passwort festlegen',
      note: 'Das warst nicht du? Lösche diese Nachricht: Das Passwort bleibt gleich.',
    },
    'account-exists': {
      subject: 'Du hast schon ein Meridian-Konto',
      body: 'Jemand, vermutlich du, wollte sich mit dieser E-Mail bei Meridian registrieren, aber dazu gibt es schon ein Konto. Melde dich damit an. Wenn du das Passwort nicht mehr weißt, wähle „Passwort vergessen?“ auf der Anmeldeseite.',
      button: 'Meridian öffnen',
      note: 'Das warst nicht du? Du musst nichts tun: Am Konto hat sich nichts geändert.',
    },
    'change-approve': {
      subject: 'E-Mail-Änderung in Meridian',
      body: 'Jemand, vermutlich du, möchte die E-Mail deines Meridian-Kontos ändern. Öffne den Link, um das zu erlauben. Die nächste Nachricht geht an die neue E-Mail. Der Link gilt 24 Stunden.',
      button: 'Änderung erlauben',
      note: 'Das warst nicht du? Öffne den Link nicht: Die E-Mail bleibt gleich. Jemand hat Zugriff auf dein Konto, also ändere das Passwort: „Passwort vergessen?“ auf der Anmeldeseite.',
    },
    'change-confirm': {
      subject: 'Bestätige deine neue E-Mail für Meridian',
      body: 'Um dich mit dieser E-Mail bei Meridian anzumelden, bestätige, dass sie dir gehört. Der Link gilt 24 Stunden.',
      button: 'Neue E-Mail bestätigen',
      note: 'Das warst nicht du? Öffne den Link nicht und lösche diese Nachricht.',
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

export function renderLetter(
  kind: LetterKind,
  locale: LetterLocale,
  url: string,
): Letter {
  const { subject, body, button, note } = TEXTS[locale][kind]
  const link = escapeHtml(url)
  return {
    subject,
    text: `${body}\n\n${button}:\n${url}\n\n${note}\n`,
    html: `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#eceff8;color:#15131c;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:480px;margin:0 auto;padding:24px;background:#ffffff;border-radius:16px">
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${escapeHtml(subject)}</h1>
<p style="margin:0 0 20px">${escapeHtml(body)}</p>
<p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#4f9dff;color:#15131c;font-weight:600;text-decoration:none">${escapeHtml(button)}</a></p>
<p style="margin:0 0 20px;font-size:14px;color:#55525f">${escapeHtml(note)}</p>
<p style="margin:0;font-size:12px;color:#55525f;word-break:break-all">${link}</p>
</div>
</body>
</html>
`,
  }
}
