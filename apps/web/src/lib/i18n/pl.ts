import type { MealType, PoolShortage } from '@meridian/core'
import type { Messages } from './uk.ts'
import { legalPl } from './legal.ts'

const RULES = new Intl.PluralRules('pl-PL')

function plural(n: number, one: string, few: string, many: string): string {
  const forms: Partial<Record<Intl.LDMLPluralRule, string>> = { one, few }
  return forms[RULES.select(n)] ?? many
}

const MEAL_TYPE: Record<MealType, string> = {
  breakfast: 'Śniadanie',
  lunch: 'Obiad',
  dinner: 'Kolacja',
  snack: 'Przekąska',
}

const MEAL_TYPE_FOR: Record<MealType, string> = {
  breakfast: 'śniadanie',
  lunch: 'obiad',
  dinner: 'kolację',
  snack: 'przekąskę',
}

const MEAL_TYPE_OF: Record<MealType, string> = {
  breakfast: 'śniadania',
  lunch: 'obiadu',
  dinner: 'kolacji',
  snack: 'przekąski',
}

const dayWord = (n: number) => plural(n, 'dzień', 'dni', 'dni')
const hourWord = (n: number) => plural(n, 'godzina', 'godziny', 'godzin')
const minuteWord = (n: number) => plural(n, 'minuta', 'minuty', 'minut')
const days = (n: number) => n + ' ' + dayWord(n)
const meals = (n: number) => n + ' ' + plural(n, 'danie', 'dania', 'dań')
const mealsOf = (n: number) => n + ' ' + plural(n, 'dania', 'dań', 'dań')
const slots = (n: number) => n + ' ' + plural(n, 'slot', 'sloty', 'slotów')

const poolShortage = (
  shortage: ReadonlyArray<PoolShortage>,
  antiRepeatDays: number,
) =>
  'Za mało dań w puli. Reguła „nie częściej niż raz na ' +
  days(antiRepeatDays) +
  '” wymaga co najmniej ' +
  mealsOf(antiRepeatDays) +
  ' każdego rodzaju, a teraz jest: ' +
  shortage
    .map(
      ({ type, have, need }) =>
        MEAL_TYPE[type] + ' — ' + have + ' (potrzeba ≥ ' + need + ')',
    )
    .join('; ') +
  '. Dodaj dania na ekranie „Dania” albo skróć blokadę powtórek na ekranie „Dziś”.'

export const pl: Messages = {
  common: {
    close: 'Zamknij',
    retry: 'Spróbuj ponownie',
    save: 'Zapisz',
    cancel: 'Anuluj',
    delete: 'Usuń',
    minutes: (n) => n + ' min',
    todayTag: 'dziś',
    profileFirst: 'Najpierw profil',
    mealRemoved: 'danie usunięte z puli',
    openWeekScreen: 'Otwórz ekran „Tydzień”',
    shareFailed:
      'Przeglądarka nie dała ani menu „Udostępnij”, ani dostępu do schowka.',
    macroFields: {
      protein: 'Białko, g',
      fat: 'Tłuszcz, g',
      carbs: 'Węglowodany, g',
    },
    mealType: MEAL_TYPE,
    kcalUnit: 'kcal',
    kcal: (value) => value + ' kcal',
    grams: (value) => value + ' g',
    days,
    at: (day, time) => day + ' o ' + time,
    queryProblem: (message) => 'Zapytanie do bazy danych: ' + message,
  },
  titles: {
    today: 'Dziś',
    week: 'Tydzień',
    calendar: 'Kalendarz',
    meals: 'Dania',
    recipe: 'Przepis',
    shopping: 'Lista zakupów',
    family: 'Rodzina',
  },
  gate: {
    loading: 'Chwileczkę…',
    localDbPending: 'Przygotowujemy lokalną bazę danych…',
  },
  header: {
    language: 'Język interfejsu',
    languageHint:
      'Wybór zapisuje się na tym urządzeniu. Nazwy dań, przepisy i plany dietetyka nie są tłumaczone.',
  },
  profileSwitcher: {
    open: (name, total) =>
      'Profil: ' + name + '. Wszystkich profili: ' + total + '. Zmień',
    search: 'Znajdź profil',
    notFound: 'Nie ma profilu o takiej nazwie.',
    manage: 'Zarządzaj profilami',
  },
  antiRepeat: {
    title: 'Bez powtórek',
    label: 'Danie nie częściej niż raz na',
    hint: 'Reguła jest wspólna dla całej rodziny. Działa od następnego generowania tygodnia i następnej zamiany; gotowe plany nie są przeliczane.',
    savedBroken: (value) =>
      'Rodzinna blokada powtórek zapisała się z błędem: ' + value + '.',
  },
  search: {
    label: 'Szukaj dań',
    placeholder: 'Nazwa lub składnik',
    clear: 'Wyczyść wyszukiwanie',
    found: (n) => 'Znaleziono ' + meals(n),
    notFound: (query) => 'Brak dań z „' + query + '” w nazwie lub składnikach',
  },
  dayTotal: {
    unknown: 'Kaloryczność dnia nieznana — dania nie mają liczb.',
    total: (total) => 'Suma dnia: ' + total,
    target: (target, corridor) =>
      ' · cel ' + target + ' ± ' + corridor + ' kcal',
    incomplete: (n) => ' · niepełne: ' + slots(n) + ' bez liczb',
    outside: ' · poza zakresem',
  },
  dayMacros: {
    label: 'Makroskładniki dnia',
    goal: (goal) => 'cel ' + goal,
    incomplete:
      'Suma makroskładników niepełna: części dań dnia brakuje tych liczb.',
  },
  taste: {
    favorite: 'Ulubione',
    disliked: 'Nielubiane',
  },
  today: {
    current: 'Bieżący posiłek',
    noWindows: 'Brak pór posiłków — zegar dnia jest pusty.',
    outsidePlan: 'Dzisiejszy dzień jest poza zapisanym planem.',
    mealRemoved: 'Danie z tego slotu usunięto z puli.',
    nextOutsidePlan: 'Następny posiłek jest już poza planem.',
    now: (type, until) => 'Teraz: ' + MEAL_TYPE[type] + ' (do ' + until + ')',
    next: (type, at, tomorrow) =>
      'Następnie: ' +
      MEAL_TYPE[type] +
      ' o ' +
      at +
      (tomorrow ? ' (jutro)' : ''),
    swap: 'Zamień danie',
    later: (tomorrow) => (tomorrow ? 'Później jutro' : 'Później dziś'),
  },
  firstSteps: {
    title: 'Pierwsze kroki',
    done: ' — gotowe',
    profile: 'Profil',
    profileDone: 'Utworzony.',
    profileText:
      'Cel kaloryczny, zakres i porcja z planu dietetyka — wokół nich generator układa tydzień.',
    createProfile: 'Utwórz profil',
    mealsEmpty: 'Zestaw startowy, import z PDF dietetyka albo ręcznie.',
    mealsShort: (count, need, have) =>
      'Dań w puli: ' +
      count +
      ' — na tydzień to za mało: potrzeba co najmniej ' +
      mealsOf(need) +
      ' z kaloriami każdego rodzaju. Teraz: ' +
      have +
      '.',
    mealsCount: (count) => 'Dań w puli: ' + count + '.',
    openMeals: 'Otwórz „Dania”',
    weekText:
      'Generator układa tydzień z puli, a bieżący posiłek pojawi się tutaj.',
    openWeek: 'Otwórz „Tydzień”',
  },
  clock: {
    night: 'Noc',
    nowMeal: (time, type) =>
      'Jest ' + time + ' — pora na ' + MEAL_TYPE_FOR[type] + '.',
    nowNight: (time) => 'Jest ' + time + ' — pora nocna.',
    nextMeal: (type, at) => ' ' + MEAL_TYPE[type] + ' o ' + at + '.',
    until: (time) => 'do ' + time,
    nextShort: (type, at) => MEAL_TYPE[type].toLowerCase() + ' o ' + at,
  },
  mealHours: {
    title: 'Pory posiłków',
    change: 'Zmień pory posiłków',
    start: 'Początek',
    end: 'Koniec',
    hint: 'Pory są wspólne dla całej rodziny: widzi je każde urządzenie i według nich działają przypomnienia. Przekąska wypada między obiadem a kolacją.',
    reset: 'Przywróć domyślne',
    timeRange: 'Godzina od 00:00 do 24:00 co 15 minut.',
    startBeforeEnd: 'Początek musi być przed końcem.',
    afterPrevious: (type, previous, end) =>
      MEAL_TYPE[type] +
      ' może zacząć się najwcześniej po końcu ' +
      MEAL_TYPE_OF[previous] +
      ' (' +
      end +
      ').',
    savedPartly: 'Pory posiłków zapisały się niecałkowicie.',
    savedBroken: (problem) => 'Pory posiłków: ' + problem,
  },
  reminders: {
    title: 'Przypomnienia',
    enable: 'Przypominaj przed posiłkami',
    lead: 'Wyprzedzenie',
    today: 'Dziś: ',
    hint: 'Przypomnienia wysyła sama strona, więc docierają, dopóki aplikacja jest otwarta: aplikacja nie ma serwera push. Na iPhonie powiadomienia działają tylko w zainstalowanej aplikacji („Do ekranu początkowego”).',
    test: 'Wyślij powiadomienie testowe',
    permission: {
      denied:
        'Powiadomienia są zablokowane dla tej strony — zezwól na nie w ustawieniach przeglądarki.',
      default: 'Nie udzielono zgody na powiadomienia.',
      unsupported: 'Ta przeglądarka nie obsługuje powiadomień.',
    },
    notificationTitle: (type, lead, at) =>
      MEAL_TYPE[type] +
      (lead ? ' za ' + lead + ' min' : ' — już czas') +
      ' · o ' +
      at,
    noPlan: 'Dla tego posiłku nie ma planu — wygeneruj tydzień.',
  },
  auth: {
    tagline: 'Planer posiłków dla rodziny',
    signIn: 'Logowanie',
    signUp: 'Rejestracja',
    signInHint:
      'Dania, jadłospis i lista zakupów są wspólne dla całej rodziny.',
    signUpHint:
      'Po rejestracji założysz rodzinę albo dołączysz do istniejącej za pomocą kodu.',
    email: 'E-mail',
    password: 'Hasło',
    passwordHint: 'Co najmniej 10 znaków.',
    submitSignIn: 'Zaloguj się',
    submitSignUp: 'Zarejestruj się',
    noAccount: 'Nie masz konta? ',
    haveAccount: 'Masz już konto? ',
    orContinueWith: 'lub',
    continueWith: (provider: string) => 'Kontynuuj z ' + provider,
    signOut: 'Wyloguj się',
  },
  mail: {
    forgot: 'Nie pamiętasz hasła?',
    forgotHint:
      'Podaj e-mail swojego konta. Wyślemy link do ustawienia nowego hasła.',
    sendLetter: 'Wyślij wiadomość',
    forgotSent:
      'Jeśli istnieje konto z tym adresem, wysłaliśmy na niego wiadomość. Link działa 1 godzinę. Nie ma wiadomości? Sprawdź spam.',
    confirmTitle: 'Potwierdź e-mail',
    confirmHint: (email) =>
      'Wysłaliśmy wiadomość na ' +
      email +
      '. Otwórz link z niej, aby się zalogować. Działa 24 godziny.',
    confirmNoLetter:
      'Nie ma wiadomości? Sprawdź spam i czy adres jest poprawny.',
    resend: 'Wyślij ponownie',
    resent:
      'Wysłaliśmy wiadomość ponownie. Na jeden adres wysyłamy najwyżej 3 takie wiadomości na godzinę.',
    backToSignIn: 'Wróć do logowania',
    newPassword: 'Nowe hasło',
    newPasswordHint:
      'Po zapisaniu hasła wylogujemy cię na wszystkich urządzeniach. Zaloguj się tam nowym hasłem.',
    savePassword: 'Zapisz hasło',
    done: {
      confirmed: 'E-mail potwierdzony. Teraz się zaloguj.',
      approved:
        'Zmiana dozwolona. Teraz otwórz wiadomość wysłaną na nowy adres.',
      changed: 'E-mail zmieniony. Teraz loguj się nowym.',
      reset: 'Hasło zmienione. Zaloguj się nowym hasłem.',
    },
    failed: {
      confirmed:
        'Link nie zadziałał: wygasł albo jest uszkodzony. Zaloguj się e-mailem i hasłem, a wyślemy nową wiadomość.',
      approved:
        'Link nie zadziałał: wygasł albo e-mail już zmieniono. Aby zmienić e-mail, poproś o nową wiadomość: „Rodzina” → „Sposoby logowania”.',
      changed:
        'Link nie zadziałał: wygasł, e-mail już zmieniono albo w tej przeglądarce otwarte jest inne konto. Jeśli e-mail jest nadal stary, poproś o nową wiadomość: „Rodzina” → „Sposoby logowania”.',
      reset:
        'Link został już użyty albo wygasł. Wróć do logowania, wybierz „Nie pamiętasz hasła?” i poproś o nową wiadomość.',
    },
  },
  release: {
    title: 'Wkrótce start',
    about:
      'Meridian układa rodzinny jadłospis na tydzień według planów dietetyka: pilnuje kaloryczności, łączy dania z kilku planów i tworzy listę zakupów.',
    opens: (date: string) => 'Startujemy ' + date,
    dayUnit: dayWord,
    hourUnit: hourWord,
    minuteUnit: minuteWord,
    timer: (d: number, h: number, m: number) =>
      'Do startu: ' +
      days(d) +
      ', ' +
      h +
      ' ' +
      hourWord(h) +
      ', ' +
      m +
      ' ' +
      minuteWord(m),
  },
  familySetup: {
    signedInAs: (email) => 'Zalogowano jako ' + (email ?? 'nieznane konto'),
    create: 'Załóż rodzinę',
    createHint:
      'Jadłospis, pula dań i lista zakupów będą wspólne ze wszystkimi, których zaprosisz.',
    name: 'Nazwa rodziny',
    creating: 'Zakładanie…',
    submitCreate: 'Załóż',
    join: 'Dołącz za pomocą kodu',
    joinHint:
      'Osoba, która jest już w rodzinie, poda kod ze swojego ekranu rodziny. Myślniki, spacje i wielkość liter nie mają znaczenia.',
    code: 'Kod zaproszenia',
    joining: 'Dołączanie…',
    submitJoin: 'Dołącz',
  },
  family: {
    subtitle: 'Dania, plan tygodnia i lista zakupów są wspólne',
    members: 'W rodzinie',
    noEmail: 'konto bez e-maila',
    you: 'ty',
    invite: 'Zaproszenie',
    inviteHint: (until) =>
      'Jednorazowy, ważny do ' +
      until +
      '. Podyktuj go zapraszanej osobie — wpisze kod po rejestracji.',
    noInvite:
      'Brak aktywnego kodu. Utwórz go i przekaż innemu członkowi rodziny.',
    preparing: 'Przygotowujemy kod…',
    newCode: 'Nowy kod',
    createCode: 'Utwórz kod',
    signInMethods: 'Sposoby logowania',
    signInMethodsHint: 'Każdy z nich otwiera to samo konto i tę samą rodzinę.',
    changeEmail: 'Zmień',
    changeEmailLabel: 'Zmień e-mail',
    newEmail: 'Nowy e-mail',
    changeEmailHint:
      'E-mail zmieni się, gdy otworzysz linki z dwóch wiadomości: najpierw na obecnym adresie, potem na nowym.',
    sameEmail: 'To twój obecny e-mail. Podaj inny.',
    changeEmailSent: (current) =>
      'Otwórz wiadomość na ' +
      current +
      ', a potem wiadomość na nowym adresie. Jeśli obecny e-mail nie jest jeszcze potwierdzony, wiadomość przyjdzie od razu na nowy. Nie ma wiadomości? Sprawdź spam. Możliwe też, że nowy e-mail należy już do innego konta.',
    signInMethodsLoading: 'Wczytujemy sposoby logowania…',
    emailMethod: 'E-mail i hasło',
    notLinked: 'nie powiązano',
    linkedNoEmail: 'powiązano, bez e-maila',
    link: 'Powiąż',
    unlink: 'Odłącz',
    linkLabel: (provider: string) => 'Powiąż ' + provider,
    unlinkLabel: (provider: string) => 'Odłącz ' + provider,
    lastMethod:
      'Ostatniego sposobu logowania nie można odłączyć — najpierw powiąż inny.',
    linked: (provider: string) =>
      provider + ' powiązano: możesz się nim teraz logować do tego konta.',
  },
  starter: {
    broken:
      'Zestaw startowy na serwerze jest nieprawidłowy — nie dodano żadnych dań.',
    failed: 'Nie udało się dodać zestawu startowego.',
    add: 'Dodaj zestaw startowy',
    missing: (n) =>
      'Dania z planów dietetyka, których nie ma w puli: ' +
      n +
      '. Istniejące dania pozostaną bez zmian.',
    offer:
      'Dania z planów dietetyka, które administrator umieścił na serwerze.',
    added: (n) => 'Dodano ' + meals(n) + '.',
    allThere: 'Wszystkie dania z zestawu są już w puli.',
  },
  details: {
    gerd: 'Refluks',
    sourceIssue: 'W źródle jest rozbieżność',
    sourceError: 'Błąd w źródle.',
    sourceErrorText:
      ' Plan dietetyka jest tu niespójny; wartości wpisano tak, jak są:',
    protein: 'Białko',
    fat: 'Tłuszcz',
    carbs: 'Węglowodany',
    noMacros: 'Nie podano białka, tłuszczu ani węglowodanów.',
    ingredients: 'Składniki',
    noIngredients: 'Nie podano składników.',
    portion: 'Gotowa porcja',
    source: 'Źródło przepisu:',
  },
  forms: {
    notNumber: (label) =>
      'Pole „' + label + '” musi być liczbą albo pozostać puste.',
    negative: (label) => 'Pole „' + label + '” nie może być ujemne.',
    nutrition: {
      calories: 'Kalorie',
      protein: 'Białko',
      fat: 'Tłuszcz',
      carbs: 'Węglowodany',
    },
    portionField: (label, letter) => label + ' · porcja ' + letter,
    nameRequired: 'Nazwa dania jest wymagana.',
    typeRequired: 'Wybierz rodzaj slotu.',
    sourceUrlInvalid:
      'Link do przepisu musi zaczynać się od https:// i prowadzić do strony — albo zostaw pole puste.',
    profileNameRequired: 'Nazwa profilu jest wymagana.',
    targetPositive: 'Dzienny cel kaloryczny musi być liczbą dodatnią.',
    corridorNonNegative: 'Zakres kalorii musi być liczbą nieujemną.',
    sharedSelf: 'Profil nie może dzielić planu sam ze sobą.',
    sharedMissing: 'Nie znaleziono profilu dla wspólnego planu.',
    sharedFollower: (owner) =>
      'Profil „' +
      owner +
      '” sam korzysta ze wspólnego planu — wybierz profil właściciela.',
    sharedOwner: (name, dependants) =>
      'Profil „' +
      name +
      '” jest już właścicielem wspólnego planu dla: ' +
      dependants +
      '. Najpierw ich odłącz.',
    goalProtein: 'Cel: białko',
    goalFat: 'Cel: tłuszcz',
    goalCarbs: 'Cel: węglowodany',
    prepTime: 'Czas przygotowania',
    servingsNumber: '„Porcje” muszą być liczbą albo pozostać puste.',
    servingsPositive: '„Porcje” muszą być liczbą dodatnią.',
    caloriesMissing:
      'Wpisz kalorie co najmniej jednej porcji — w PDF ich nie ma, a bez nich danie nie trafi do puli.',
    caloriesNumber: (letter) =>
      'Kalorie porcji ' +
      letter +
      ' muszą być liczbą — usuń z pola wszystko poza cyframi.',
    caloriesNonNegative: (letter) =>
      'Kalorie porcji ' + letter + ' muszą być liczbą nieujemną.',
    servingsWhole: 'Porcje: liczba całkowita od 1 albo puste.',
  },
  sync: {
    title: 'Synchronizacja',
    error: 'Błąd',
    online: 'Online',
    connecting: 'Łączenie…',
    offline: 'Offline — zmiany zapisują się na urządzeniu',
    state: 'Stan',
    lastSynced: 'Ostatnia aktualizacja',
    never: 'jeszcze nie',
    stored: 'Rekordy na urządzeniu',
    pending: 'Czeka na wysłanie',
    rejected: (n) =>
      'Serwer odrzucił zmiany z tego urządzenia: ' +
      n +
      '. Zostały porzucone: nie dotarły ani na serwer, ani na inne urządzenia — powtórz czynność, jeśli nadal jest potrzebna.',
    rejectedTab: (n) => ' — serwer odrzucił zmiany: ' + n,
    understood: 'Rozumiem',
    retrying: 'Aplikacja sama ponawia próby; gdy serwer odpowie, błąd zniknie.',
    hint: 'Aplikacja czyta i zapisuje lokalną bazę danych, więc działa bez sieci. Zmiany trafiają na serwer, gdy tylko sieć wróci.',
    syncNow: 'Synchronizuj teraz',
    syncing: 'Synchronizujemy…',
    syncNowOffline: 'Brak sieci — synchronizacja ruszy sama, gdy sieć wróci.',
    log: (n) => 'Dziennik zdarzeń (' + n + ')',
    logEmpty: 'W tej sesji nie było jeszcze zdarzeń.',
    event: {
      connected: 'Połączono z serwerem',
      disconnected: 'Rozłączono z serwerem',
      received: (records) =>
        'Odebrano dane' +
        (records
          ? ': ' +
            records +
            ' ' +
            plural(records, 'rekord', 'rekordy', 'rekordów')
          : ''),
      sent: (changes) =>
        'Wysłano ' +
        changes +
        ' ' +
        plural(changes, 'zmianę', 'zmiany', 'zmian'),
    },
  },
  errors: {
    auth: {
      INVALID_EMAIL_OR_PASSWORD: 'Nieprawidłowy e-mail lub hasło.',
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
        'To konto już istnieje. Spróbuj się zalogować.',
      PASSWORD_TOO_SHORT: 'Hasło jest za krótkie. Co najmniej 10 znaków.',
      PASSWORD_TOO_LONG: 'Hasło jest za długie. Maksymalnie 128 znaków.',
      VALIDATION_ERROR: 'Sprawdź e-mail i hasło.',
      INVALID_EMAIL: 'Sprawdź e-mail i hasło.',
      TOO_MANY_REQUESTS: 'Za dużo prób. Spróbuj ponownie za minutę.',
      TOO_MANY_LETTERS:
        'Za dużo próśb z twojej sieci. Spróbuj ponownie za godzinę.',
      EMAIL_PASSWORD_SIGN_UP_DISABLED:
        'Rejestracja na tym serwerze jest wyłączona.',
      account_already_linked_to_different_user:
        'To konto dostawcy jest już powiązane z innym użytkownikiem. Aplikacja nie łączy kont — zaloguj się na konto, z którym jest powiązane.',
      FAILED_TO_UNLINK_LAST_ACCOUNT:
        'To jedyny sposób logowania — nie można go odłączyć.',
      ACCOUNT_NOT_FOUND: 'Ten sposób logowania jest już odłączony.',
      SESSION_NOT_FRESH:
        'Od twojego logowania minęła ponad doba, więc ze względów bezpieczeństwa nie odłączono sposobu logowania. Naciśnij „Wyloguj się” na dole ekranu, zaloguj się ponownie i powtórz.',
      SIGN_UP_DISABLED: 'Rejestracja na tym serwerze jest wyłączona.',
      account_not_linked:
        'Konto z tym adresem e-mail już istnieje, ale ten sposób logowania nie jest z nim powiązany. Zaloguj się jak zwykle i powiąż go: „Rodzina” → „Sposoby logowania”.',
      email_not_found:
        'Dostawca nie przekazał adresu e-mail, a bez niego nie da się utworzyć konta. Dodaj e-mail na koncie dostawcy i zezwól na dostęp do niego.',
      email_not_verified:
        'Adres e-mail na koncie dostawcy nie jest potwierdzony. Potwierdź go u dostawcy i spróbuj ponownie.',
      unable_to_link_account:
        'Nie udało się powiązać: dostawca nie potwierdził adresu e-mail albo sesja wygasła. Zaloguj się ponownie i powtórz.',
    },
    rpc: {
      not_authenticated: 'Sesja wygasła. Zaloguj się ponownie.',
      family_name_required: 'Wpisz nazwę rodziny.',
      already_in_family: 'Jesteś już w rodzinie.',
      no_family: 'Najpierw załóż rodzinę albo dołącz do istniejącej.',
      invite_not_found:
        'Nie ma takiego kodu. Sprawdź, czy nie zgubił się żaden znak.',
      invite_already_used: 'Ten kod został już użyty. Poproś o nowy.',
      invite_expired: 'Kod wygasł. Poproś o nowy.',
    },
    generic: 'Nie udało się wykonać czynności.',
    familyLoad:
      'Nie udało się wczytać danych rodziny. Sprawdź sieć i spróbuj ponownie.',
    insecure:
      'Przeglądarka nie daje aplikacji lokalnej bazy danych: strona jest otwarta bez HTTPS. Otwórz ją pod adresem https:// — albo przez localhost na samym serwerze.',
    localDb: 'Nie udało się otworzyć lokalnej bazy danych na tym urządzeniu.',
    syncOffline:
      'Nie udało się połączyć z serwerem synchronizacji: brak sieci. Dane na urządzeniu są bezpieczne.',
    syncUnauthorized:
      'Serwer synchronizacji nie przyjął logowania. Spróbuj się wylogować i zalogować ponownie.',
    syncUpload:
      'Serwer nie przyjmuje zmian z tego urządzenia. Zostają w kolejce i zostaną wysłane, gdy serwer je przyjmie.',
    syncDownload:
      'Nie udało się pobrać danych z serwera synchronizacji. Zmiany z tego urządzenia są na nim zapisane.',
    rejectedTable: {
      profile: 'Profil',
      meal: 'Danie',
      recipe: 'Przepis',
      meal_pref: 'Oznaczenie smaku',
      week_plan: 'Plan tygodnia',
      plan_slot: 'Danie w planie',
      shopping_check: 'Oznaczenie na liście zakupów',
      family_settings: 'Ustawienia rodziny',
      shopping_extra: 'Własna pozycja listy zakupów',
    },
    rejectedOp: {
      PUT: 'utworzenia',
      PATCH: 'zmiany',
      DELETE: 'usunięcia',
    },
    rejectedReason: {
      duplicate:
        'taki rekord już istnieje (pewnie utworzono go na innym urządzeniu)',
      missingParent: 'powiązany rekord już nie istnieje',
      missingField: 'brakuje wymaganego pola',
      outOfRange: 'wartość jest poza dopuszczalnym zakresem',
      forbidden: 'brak dostępu — może urządzenie nie należy już do tej rodziny',
      invalid: 'nieprawidłowa wartość',
      other: 'serwer odrzucił dane',
    },
    rejected: (what, op, reason) =>
      what + ': serwer nie przyjął ' + op + ' — ' + reason + '.',
  },
  week: {
    sharedNote: (owner) =>
      'Ten profil korzysta ze wspólnego planu profilu „' +
      owner +
      '”. Wygenerować go ponownie może tylko właściciel.',
    target: (target, corridor) =>
      'Cel ' + target + ' ± ' + corridor + ' kcal/dzień',
    sevenDays: 'Plan na 7 dni',
    profileFirstHint:
      'Cel i zakres kalorii generator bierze z profilu. Utwórz go na ekranie „Dziś”.',
    generating: 'Układamy tydzień…',
    regenerate: 'Wygeneruj tydzień ponownie',
    generate: 'Wygeneruj tydzień',
    menuTitle: 'Jadłospis',
    shareMenu: 'Udostępnij jadłospis',
    menuCopied: 'Jadłospis skopiowany — wklej go w komunikatorze.',
    addMeals: 'Dodaj dania',
    noPlan:
      'Planu jeszcze nie ma. Naciśnij przycisk — generator ułoży tydzień z puli dań według zasad dietetyka: rodzaj slotu, zakres kalorii, bez powtórek i z mieszanką planów.',
    swapHint:
      'Aby zamienić jedno danie, naciśnij przycisk zamiany po prawej stronie jego wiersza. Okno zaproponuje dania tego samego rodzaju z prognozą kalorii dnia.',
    confirmTitle: 'Wygenerować tydzień ponownie?',
    confirmText: (n) =>
      'Plan ma ręczne zamiany na dziś i kolejne dni: ' +
      n +
      '. Generator ułoży tydzień od nowa, a ręczne zamiany nie zostaną zachowane.',
    confirm: 'Wygeneruj ponownie',
    summary: (count, total, average, target, corridor) =>
      'Razem za ' +
      days(count) +
      ': ' +
      total +
      ' · średnio ' +
      average +
      '/dzień. Cel ' +
      target +
      ' ± ' +
      corridor +
      ' kcal.',
    sources: (list) => ' Źródła: ' + list + '.',
    viewerPortion: (viewer, owner) =>
      'Kalorie pokazano dla porcji ' +
      viewer +
      ', a zakresu pilnuje właściciel planu z porcją ' +
      owner +
      '.',
    incomplete: (n) =>
      'Dni, w których nie dla każdego slotu znamy kalorie: ' +
      n +
      ' — pominięto je w sumie.',
    generated: (at) => 'Wygenerowano ' + at + '.',
    missing: (n) =>
      slots(n) +
      ' ' +
      plural(n, 'wskazuje', 'wskazują', 'wskazuje') +
      ' na dania, których nie ma już w puli — wygeneruj tydzień ponownie.',
    stale:
      'Profil zmienił się po wygenerowaniu (cel lub zakres) — wygeneruj tydzień ponownie.',
    snackOn:
      'Przekąskę włączono w profilu po wygenerowaniu, a plan jej nie ma — wygeneruj tydzień ponownie.',
    snackOff:
      'Przekąskę wyłączono w profilu po wygenerowaniu, a plan nadal ją ma — wygeneruj tydzień ponownie.',
    outsidePlan:
      'Dzisiejszy dzień jest poza tym planem — wygeneruj tydzień ponownie.',
    unknownCalories: 'kalorie nieznane',
    incompleteShort: ' · niepełne',
    outside: ' · poza zakresem',
    swap: (type) => 'Zamień danie: ' + MEAL_TYPE[type],
    poolShortage,
    failure: (failure) => {
      switch (failure.code) {
        case 'invalidTarget':
          return 'Dzienny cel kaloryczny musi być liczbą dodatnią.'
        case 'poolShortage':
          return poolShortage(failure.shortage, failure.antiRepeatDays)
        case 'noFit':
          return (
            'Nie udało się ułożyć tygodnia na ' +
            failure.target +
            ' kcal/dzień nawet z zakresem ±' +
            failure.corridor +
            ' kcal. Zmień cel albo dodaj dania do puli.'
          )
        case 'emptyPool':
          return 'Pula dań jest pusta — dodaj dania na ekranie „Dania”.'
      }
    },
    warning: (warning) => {
      switch (warning.code) {
        case 'caloriesUnknown':
          return (
            'Dania bez kalorii dla porcji ' +
            warning.portion +
            ': ' +
            warning.count +
            '. Nie brały udziału w doborze — zakres dnia liczy tylko znane wartości.'
          )
        case 'corridorWidened':
          return (
            'Nie udało się zmieścić w ±' +
            warning.corridor +
            ' kcal — zakres poszerzono do ±' +
            warning.used +
            ' kcal.'
          )
        case 'mixBlockedByDislikes':
          return 'Oznaczenia „nielubiane” zawęziły pulę — mieszanka planów stała się niemożliwa.'
        case 'mixImpossible':
          return 'Pula nie pozwala na mieszankę planów — wszystkie dania pochodzą z jednego planu.'
        case 'mixFailed':
          return 'Nie udało się połączyć różnych planów — tydzień ułożono z dań jednego źródła.'
        case 'mixFailedCorridorWidened':
          return 'Zakres poszerzono do ±' + warning.used + ' kcal.'
        case 'dislikedKept':
          return 'Bez dań oznaczonych jako „nielubiane” tygodnia nie da się ułożyć — zostały w planie. Usuń oznaczenie albo dodaj dania do puli.'
      }
    },
  },
  calendar: {
    weekdays: ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'],
    planned: (n) => 'Zaplanowano: ' + days(n),
    history: 'Historia i plany',
    profileFirstHint:
      'Kalendarz pokazuje plan profilu. Utwórz go na ekranie „Dziś”.',
    previous: 'Poprzedni tydzień',
    next: 'Następny tydzień',
    empty:
      'Historia jest pusta — nie wygenerowano jeszcze żadnego tygodnia. Wygeneruj pierwszy na ekranie „Tydzień”, a jego dni pojawią się tutaj.',
    shared: (owner) => 'To kalendarz wspólnego planu profilu „' + owner + '”.',
    noPlanLabel: ', bez planu',
    noPlan: 'Na ten dzień nie ma planu.',
    noPlanFuture:
      ' Nowy tydzień generuje się na ekranie „Tydzień” i zaczyna się od dziś.',
    past: 'Miniony dzień — zamknięta historia, tylko do podglądu.',
    shareDay: 'Udostępnij dzień',
    dayCopied: 'Jadłospis dnia skopiowany — wklej go w komunikatorze.',
  },
  swap: {
    noDay: 'W planie nie ma takiego dnia — wygeneruj tydzień ponownie.',
    pastTitle: 'Miniony dzień',
    past: 'Ten dzień już minął — historia się nie zmienia. Zamiany są dostępne tylko na dziś i kolejne dni.',
    incomplete:
      'W planie są sloty, których danie usunięto z puli. Dopóki są, zamiana liczyłaby zakres dnia na niepełnych danych — wygeneruj tydzień ponownie.',
    noSlot: 'Nie znaleziono slotu dnia — wygeneruj tydzień ponownie.',
    current: (name, calories, target, corridor) =>
      'Teraz: „' +
      name +
      '”' +
      (calories ? ' — ' + calories : '') +
      '. Cel ' +
      target +
      ' ± ' +
      corridor +
      ' kcal/dzień.',
    noCandidates: (type) =>
      'W puli nie ma innych dań rodzaju „' +
      MEAL_TYPE[type] +
      '”. Dodaj je na ekranie „Dania”.',
    favorite: 'ulubione',
    disliked: 'nielubiane',
    day: 'dzień → ',
    noneValid:
      'Żadna zamiana nie zachowuje poprawności tygodnia — każdy kandydat łamie zakres, blokadę powtórek albo mieszankę planów.',
    reason: {
      dayIncomplete: 'kalorie dnia niepełne',
      outsideCorridor: 'poza zakresem',
      repeatSoon: 'powtórka w pobliżu',
      breaksMix: 'łamie mieszankę planów',
    },
    failure: (failure) => {
      switch (failure.code) {
        case 'noDay':
          return 'W planie nie ma dnia nr ' + failure.day + '.'
        case 'unknownSlot':
          return 'Nieznany rodzaj slotu: „' + failure.slot + '”.'
        case 'noSlot':
          return (
            'Dzień nr ' +
            failure.day +
            ' nie ma slotu „' +
            MEAL_TYPE[failure.slot] +
            '”.'
          )
        case 'typeMismatch':
          return (
            'Danie „' +
            failure.meal +
            '” to ' +
            MEAL_TYPE[failure.mealType].toLowerCase() +
            ', a slot to „' +
            MEAL_TYPE[failure.slot] +
            '”.'
          )
      }
    },
  },
  shopping: {
    category: {
      veg: 'Warzywa i zioła',
      fruit: 'Owoce i jagody',
      meat: 'Mięso i ryby',
      dairy: 'Nabiał i jajka',
      grain: 'Zboża i strączki',
      bread: 'Pieczywo',
      pantry: 'Spiżarnia i przyprawy',
      sweet: 'Słodycze',
      other: 'Inne',
    },
    noQty: 'Bez dokładnej ilości',
    bought: (bought, total) => 'Kupiono ' + bought + ' z ' + total,
    fromWeek: 'Z bieżącego tygodnia',
    profileFirstHint:
      'Lista powstaje z planu profilu. Utwórz go na ekranie „Dziś”.',
    noPlan:
      'Nie ma jeszcze planu tygodnia. Wygeneruj go na ekranie „Tydzień” — lista powstanie ze składników dań, bez niczego wymyślonego.',
    plans: (n) => ' · plany: ' + n,
    portions: (n) => ' · porcji: ' + n,
    missing: (n) =>
      'Sloty bez dania: ' +
      n +
      ' — usunięto je z puli, więc ich składników nie ma na liście.',
    share: 'Udostępnij to, czego nie kupiono',
    copied: 'Lista skopiowana — wklej ją w komunikatorze.',
    period: {
      all: 'Cały plan',
      fromToday: 'Od dziś',
      threeDays: 'Na 3 dni',
    },
    periodGroup: 'Okres listy',
    scopeGroup: 'Profile listy',
    periodEmpty:
      'W tym okresie nie ma dni planu — plan już minął albo jeszcze się nie zaczął. Wybierz „Cały plan”.',
    noIngredients: 'Dania z tego tygodnia nie mają składników.',
    noQtyHint:
      'Plan dietetyka nie podaje tu ilości — aplikacja ich nie wymyśla.',
    both: 'Oba profile',
    all: 'Wszystkie profile',
    scopeHint:
      'Wybór zostaje na tym urządzeniu. Oznaczenia „kupione” są wspólne dla rodziny — widzi je każdy telefon.',
    progress: (bought, total) => 'Kupiono ' + bought + ' z ' + total,
    boughtMark: ' — kupione',
    boughtBlock: (n) => 'Kupione (' + n + ')',
    extra: 'Własne',
    extraHint:
      'To, czego nie ma w planie: serwetki, woda, chleb na zapas. Pozycje są wspólne dla rodziny.',
    extraField: 'Nowa pozycja',
    extraPlaceholder: 'Na przykład serwetki',
    extraAdd: 'Dodaj',
    extraRemove: (name) => 'Usuń „' + name + '”',
    extraClearBought: (n) => 'Usuń kupione własne (' + n + ')',
  },
  recipe: {
    gone: 'Tego dania nie ma już w puli — usunięto je tutaj albo na innym urządzeniu.',
    edit: 'Edytuj przepis',
    add: 'Dodaj przepis',
    hint: 'Kroki, czas i zdjęcie można tu dodać i zmienić — dosłownie z planu dietetyka albo własne. Składniki i kalorie edytuje się na ekranie „Dania”.',
    back: 'Wstecz',
    share: 'Udostępnij przepis',
    copied: 'Przepis skopiowany — wklej go w komunikatorze.',
    toMeals: 'Do dań',
    photoAlt: (name) => 'Zdjęcie: ' + name,
    imageFailed: 'Nie udało się odczytać obrazu.',
    noCanvas: 'Przeglądarka nie dała canvasu do zmniejszenia zdjęcia.',
    calories: (portion) => 'kalorie · ' + portion,
    prep: 'przygotowanie',
    inPlan: 'W planie',
    inPlanSlot: (day, type) => day + ' · ' + MEAL_TYPE[type].toLowerCase(),
    servings: (n) => plural(n, 'porcja', 'porcje', 'porcji'),
    stayAwake: 'Nie wygaszaj ekranu',
    awakeRefused:
      'Przeglądarka nie pozwoliła utrzymać włączonego ekranu — być może przez oszczędzanie energii.',
    cooking: 'Gotowanie',
    forServings: (n) =>
      ' · na ' + n + ' ' + plural(n, 'porcję', 'porcje', 'porcji'),
    tapStep: 'Stuknij krok, aby oznaczyć go jako zrobiony.',
    steps: 'Kroki przygotowania',
    stepsHint: 'Jeden w wierszu. Puste — bez sekcji.',
    stepsPlaceholder: 'Gotuj kaszę gryczaną 15 min.\nUsmaż filet na złoto.',
    prepTime: 'Czas przygotowania, min',
    servingsField: 'Porcje',
    photo: 'Zdjęcie',
    photoChosen: ' · wybrane',
    photoOptional: ' · opcjonalnie',
    removePhoto: 'Usuń zdjęcie',
  },
  meals: {
    clearConfirm:
      'Usunąć wszystkie dania z puli razem z przepisami? Dania, które są w planach, zostaną. Zestaw startowy można później dodać ponownie.',
    cleared: (removed, kept) =>
      'Usunięto ' +
      meals(removed) +
      '.' +
      (kept
        ? ' Zostały dania, które są w planach: ' +
          kept +
          '. Najpierw je zamień albo wygeneruj tydzień ponownie.'
        : ''),
    inPool: (n) => meals(n) + ' w puli',
    emptyPool: 'Pula dań jest pusta',
    all: 'Wszystkie',
    favorites: 'Ulubione',
    disliked: 'Nielubiane',
    gerdOnly: 'Tylko refluks',
    add: 'Dodaj danie',
    importPdf: 'Importuj z planu PDF dietetyka',
    amongChosen: ' wśród wybranych.',
    noGerd: 'Brak dań z oznaczeniem refluksu wśród wybranych.',
    none: 'Nie ma jeszcze dań. Dodaj pierwsze ręcznie — z planu dietetyka.',
    noFavorites: 'Brak dań oznaczonych jako „ulubione”.',
    noDisliked: 'Brak dań oznaczonych jako „nielubiane”.',
    noType: 'Brak dań tego rodzaju.',
    edit: (name) => 'Edytuj danie „' + name + '”',
    clearAll: 'Wyczyść wszystkie dania',
    tasteHint:
      'Ulubione dania częściej trafiają do planu, nielubiane są pomijane. Zasady dietetyka (rodzaj slotu, zakres kalorii, bez powtórek i mieszanka planów) mają pierwszeństwo przed smakiem i nigdy nie są przez niego luzowane.',
  },
  mealForm: {
    inPlans: (n) =>
      'Danie jest w planie, slotów: ' +
      n +
      '. Najpierw je zamień albo wygeneruj tydzień ponownie — inaczej w planie zostanie pusty slot.',
    deleteConfirm: (name) => 'Usunąć danie „' + name + '”?',
    edit: 'Edytuj danie',
    create: 'Nowe danie',
    name: 'Nazwa',
    namePlaceholder: 'Kasza gryczana z kurczakiem i warzywami',
    type: 'Rodzaj slotu',
    ingredients: 'Składniki',
    ingredientsHint: 'Jeden w wierszu; ilość po „ — ”.',
    ingredientsPlaceholder:
      'kasza gryczana — 80 g\nfilet z kurczaka — 150 g\nwarzywa do wyboru',
    portions: 'Gotowa porcja Ж/Ч',
    portionsHint:
      'Dosłownie z planu; składnik przed „ — ”. Puste — bez sekcji.',
    portionsPlaceholder: 'Ж - 140 g; Ч - 210 g\nDodatek — Ж - 90 g; Ч - 140 g',
    source: 'Źródło (plan dietetyka)',
    sourceHint: 'Np. „Tydzień 2” — według tego generator miesza tydzień.',
    sourcePlaceholder: 'Tydzień 2',
    sourceUrl: 'Link do przepisu',
    sourceUrlHint:
      'Strona, z której przepisano przepis. Link pojawi się na stronie przepisu.',
    gerd: 'Refluks — danie z planu, który uwzględnia refluks (GERD)',
    issues: 'Błędy w źródle',
    issuesHint:
      'Jeden w wierszu, bez poprawnej wartości. Gdy sprawa się wyjaśni i pole zostanie poprawione, usuń wiersz.',
    issuesPlaceholder: 'Dzień 1 ma 70 g ryżu, dzień 2 — 100 g',
    portion: (letter) => 'Porcja ' + letter,
    defaultPortion: ' · i profile bez porcji',
    calories: 'Kalorie, kcal',
    caloriesHint: (letter) =>
      'Puste — generator nie użyje dania dla profili z porcją ' +
      letter +
      ': zakres dnia liczy się w liczbach.',
  },
  profiles: {
    lastOne: 'Ostatniego profilu nie można usunąć.',
    deleteConfirm: (name) =>
      'Usunąć profil „' + name + '”? Jego tydzień i kalendarz też znikną.',
    title: 'Profile',
    corridor: (target, corridor) => target + ' ± ' + corridor + ' kcal',
    portion: (letter) => ' · porcja ' + letter,
    shared: ' · wspólny plan',
    noSnack: ' · bez przekąski',
    poolSize: (n) => ' · pula: ' + n,
    change: 'Zmień',
    add: 'Dodaj profil',
    edit: 'Edytuj profil',
    create: 'Nowy profil',
    name: 'Nazwa',
    namePlaceholder: 'Mój profil',
    target: 'Cel, kcal/dzień',
    corridorField: 'Zakres, ±kcal',
    color: 'Kolor',
    colorOption: (color) => 'Kolor ' + color,
    portionField: 'Porcja z planu dietetyka',
    noPortion: '— nie ustawiono',
    sharedWith: 'Wspólny plan z profilem',
    ownPlan: '— własny plan',
    sharedHint:
      'Połączone profile jedzą te same dania — mają jeden plan, właściciela.',
    snack: 'Przekąska',
    snackDaily: 'codziennie',
    snackNone: 'bez przekąski',
    pool: 'Pula dań',
    wholePool: 'Cała wspólna pula',
    emptyPool: 'Pula jest pusta — dodaj dania na ekranie „Dania”.',
  },
  pdf: {
    known: 'To danie jest już w puli — domyślnie nie jest importowane.',
    flag: {
      'dessert-split': 'Nazwę oddzielono od opisu porcji — sprawdź.',
      dup: 'Powtórzona nazwa — to danie jest już wyżej.',
      'no-kcal':
        'W PDF nie ma kaloryczności — wpisz ją ręcznie, aby dodać danie do puli.',
    },
    reading: (name) => 'Czytamy „' + name + '”…',
    page: (page, total) =>
      'Wyodrębniamy tekst: strona ' + page + ' z ' + total + '…',
    noText: 'W pliku nie znaleziono tekstu (może to skan).',
    readFailed: (detail) => 'Nie udało się odczytać PDF: ' + detail,
    recipeFailed: (detail) =>
      'Danie dodano, ale kroki i porcje nie zapisały się: ' + detail,
    added: (n) => 'Dodano do puli: ' + meals(n) + '. ',
    failed: (n) => 'Nie dodano: ' + n + ' — zobacz oznaczenia na kartach.',
    done: 'Gotowe.',
    nothing: 'Nic nie wybrano.',
    archiveFailed: (detail) =>
      'Dania dodano, ale tekst planu nie zapisał się w archiwum importów — do tego potrzebna jest sieć. ' +
      detail,
    hint: 'Rozpoznajemy tylko to, co dosłownie jest w pliku: nazwy, rodzaj posiłku, składniki, numer tygodnia, kalorie, jeśli są podane. Czego nie ma w PDF, zostaje puste. Wszystko sprawdzasz i potwierdzasz, zanim trafi do puli.',
    paste: 'Albo wklej tekst skopiowany z PDF',
    pastePlaceholder: 'День 1\nСніданок: …',
    recognize: 'Rozpoznaj tekst',
    reviewTitle: 'Sprawdź przed dodaniem',
    stats: (found, repeats, dups, weeks, dayCount) =>
      'Rozpoznano dań: ' +
      found +
      (repeats ? ' · powtórki między dniami: ' + repeats : '') +
      (dups ? ' · powtórzone nazwy: ' + dups : '') +
      (weeks ? ' · tygodnie: ' + weeks : '') +
      (dayCount ? ' · dni: ' + dayCount : '') +
      '. Powtórki („Той самий…”) nie trafiają do puli — samo danie jest już wyżej. Wątpliwe miejsca są oznaczone; surowy tekst planu jest pod każdą kartą.',
    poolUnread: (issue) =>
      'Nie udało się odczytać puli dań, więc nic nie jest zaznaczone z góry — sprawdź każdą kartę samodzielnie. ' +
      issue,
    none: 'W tekście nie rozpoznano dań. Sprawdź, czy to plan z wierszami typu «Сніданок: …», «Обід: …».',
    archive: 'Zapisz tekst planu w archiwum',
    adding: 'Dodawanie…',
    addChosen: (n) => 'Dodaj wybrane do puli (' + n + ')',
    another: 'Inny plik',
    day: (n) => ' · Dzień ' + n,
    repeat: ' — powtórka',
    inPool: ' · już w puli',
    name: 'Nazwa',
    type: 'Rodzaj slotu',
    calories: (letter) => 'Kcal, porcja ' + letter,
    caloriesPlaceholder: 'brak w PDF',
    servings: 'Porcje',
    source: 'Źródło (plan dietetyka)',
    ingredients: 'Składniki (jeden w wierszu)',
    portions: 'Gotowa porcja Ж/Ч (składnik przed „ — ”)',
    steps: 'Kroki/uwagi z planu (jeden w wierszu)',
    raw: 'Surowy tekst z planu',
  },
  legal: legalPl,
}
