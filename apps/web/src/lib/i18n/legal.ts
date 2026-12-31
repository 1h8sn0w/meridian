type LegalCopy = {
  privacy: string
  terms: string
  license: string
  github: string
  copyright: (year: number) => string
  buildToggle: (appName: string) => string
  back: string
  privacyTitle: string
  termsTitle: string
  licenseTitle: string
  privacyIntro: (appName: string) => string
  privacyData: string
  privacyWhere: string
  privacyCookies: string
  privacyKeep: string
  privacyDelete: string
  termsIntro: (appName: string) => string
  termsAsIs: string
  termsNotMedical: string
  termsAccount: string
  termsLiability: string
  termsChanges: string
  operator: (appName: string, contact: string) => string
  operatorNoContact: (appName: string) => string
  licenseIntro: (appName: string) => string
  licenseMitHeading: string
  licenseThirdHeading: string
  licenseUnknown: string
}

const copyright = (year: number) => '© ' + year + ' {appName}'

export const legalUk: LegalCopy = {
  privacy: 'Конфіденційність',
  terms: 'Умови',
  license: 'Ліцензія',
  github: 'GitHub',
  copyright,
  buildToggle: (appName) => appName + ': версія збірки',
  back: 'Назад',
  privacyTitle: 'Політика конфіденційності',
  termsTitle: 'Умови використання',
  licenseTitle: 'Ліцензія',
  privacyIntro: (appName) =>
    '«' +
    appName +
    '» — застосунок, у якому сім\u2019я складає раціон на тиждень. Цей текст про дані саме цієї інсталяції, а не про сторонній сервіс.',
  privacyData:
    'Щоб ви могли увійти, інсталяція отримує адресу вашої електронної пошти. Увійти можна з поштою й паролем або через Google, Discord, GitHub чи інший увімкнений провайдер. Провайдер також передає ваше ім\u2019я або нік, посилання на аватар, ідентифікатор вашого акаунта в цьому сервісі й технічні токени входу. Токени потрібні лише для самого входу й не зберігаються. Решта цих даних зберігається на сервері цієї інсталяції. За поштою та ідентифікатором застосунок упізнає вас під час входу. Вашу пошту також бачать члени вашої сім\u2019ї в застосунку. Ім\u2019я й аватар від провайдера застосунок не показує. Дані від провайдера не продаються і не передаються рекламодавцям. Пароль, якщо ви входите ним, зберігається лише як хеш. Якщо на цій інсталяції ввімкнено листи, вашу адресу отримує й поштовий сервіс, який їх доставляє. Листи приходять лише для підтвердження пошти та зміни пошти чи пароля. Також інсталяція зберігає профілі сім\u2019ї, які ви створюєте, і плани та страви сім\u2019ї.',
  privacyWhere:
    'Копія даних лежить на вашому пристрої, щоб застосунок працював без мережі, і на сервері цієї інсталяції, щоб пристрої сім\u2019ї бачили одне й те саме. Дані не продаються і не передаються рекламним чи аналітичним службам.',
  privacyCookies:
    'Сесія входу тримається в cookie браузера. Окремих cookie для стеження немає.',
  privacyKeep:
    'Дані зберігаються, доки на цій інсталяції є ваш акаунт і сім\u2019я.',
  privacyDelete:
    'Вихід завершує сесію в браузері. Локальна копія зникає, коли ви очищаєте дані сайту на пристрої. Щоб прибрати акаунт і дані сім\u2019ї з сервера, напишіть оператору цієї інсталяції: окремої кнопки видалення в застосунку немає.',
  termsIntro: (appName) =>
    'Ці умови стосуються користування «' + appName + '» на цій інсталяції.',
  termsAsIs:
    'Застосунок надається «як є». Оператор може змінювати або зупиняти його без окремого попередження.',
  termsNotMedical:
    'Плани й цифри — не медична порада і не призначення. Якщо раціон складав дієтолог, дотримуйтесь його рекомендацій, а не припущень застосунку. Застосунок лише розкладає те, що вже є у ваших планах і стравах.',
  termsAccount:
    'Ви відповідаєте за доступ до свого акаунта і за те, кого запрошуєте в сім\u2019ю. Не використовуйте застосунок, щоб зашкодити роботі інсталяції чи чужим даним.',
  termsLiability:
    'Оператор не відповідає за рішення, які ви приймаєте на основі раціону, і за втрату даних на вашому пристрої. Відповідальність обмежена тим, що прямо вимагає закон.',
  termsChanges:
    'Текст умов може змінитись разом із застосунком. Далі користуючись інсталяцією після зміни, ви приймаєте оновлений текст.',
  operator: (appName, contact) =>
    'Оператор «' + appName + '»: ' + contact + '.',
  operatorNoContact: (appName) =>
    'Оператор «' + appName + '» не вказав контакт на цій інсталяції.',
  licenseIntro: (appName) =>
    'Програма «' +
    appName +
    '» поширюється за ліцензією MIT. Нижче — її текст і ліцензії сторонніх пакунків, з яких зібрано цю версію.',
  licenseMitHeading: 'Текст MIT',
  licenseThirdHeading: 'Сторонні пакунки',
  licenseUnknown: 'ліцензію не вказано',
}

export const legalEn: LegalCopy = {
  privacy: 'Privacy',
  terms: 'Terms',
  license: 'License',
  github: 'GitHub',
  copyright,
  buildToggle: (appName) => appName + ': build version',
  back: 'Back',
  privacyTitle: 'Privacy policy',
  termsTitle: 'Terms of use',
  licenseTitle: 'License',
  privacyIntro: (appName) =>
    appName +
    ' is an app a family uses to lay out a week of meals. This text is about the data of this installation, not a separate service.',
  privacyData:
    'To sign you in, the installation receives your email address. You can sign in with email and password, or through Google, Discord, GitHub, or another enabled provider. A provider also sends your name or username, a link to your avatar, the ID of your account with that service, and technical sign-in tokens. The tokens are needed only for the sign-in itself and are not stored. The rest of this data is stored on this installation\u2019s server. The app uses the email address and the ID to recognize you when you sign in. Members of your family also see your email address in the app. The app does not show the name and avatar from the provider. Data from the provider is not sold and is not passed to advertisers. A password, if you sign in with one, is stored only as a hash. If this installation sends messages, the mail service that delivers them also receives your address. Messages are sent only to confirm your email and to change your email or password. The installation also stores the family profiles you create, and the family\u2019s plans and meals.',
  privacyWhere:
    'A copy of the data stays on your device so the app works offline, and on this installation\u2019s server so the family\u2019s devices see the same thing. The data is not sold and is not sent to advertising or analytics services.',
  privacyCookies:
    'The sign-in session is kept in a browser cookie. There are no separate tracking cookies.',
  privacyKeep:
    'The data is kept while your account and family exist on this installation.',
  privacyDelete:
    'Signing out ends the session in the browser. The local copy goes away when you clear the site data on the device. To remove the account and the family\u2019s data from the server, write to the operator of this installation: the app has no separate delete button.',
  termsIntro: (appName) =>
    'These terms cover use of ' + appName + ' on this installation.',
  termsAsIs:
    'The app is provided as is. The operator may change or stop it without a separate notice.',
  termsNotMedical:
    'Plans and numbers are not medical advice and not a prescription. If a dietitian made the plan, follow their guidance rather than guesses by the app. The app only arranges what is already in your plans and meals.',
  termsAccount:
    'You are responsible for access to your account and for whom you invite into the family. Do not use the app to disrupt the installation or other people\u2019s data.',
  termsLiability:
    'The operator is not liable for decisions you make from the meal plan, or for loss of data on your device. Liability is limited to what the law expressly requires.',
  termsChanges:
    'The terms may change together with the app. Continuing to use the installation after a change means you accept the updated text.',
  operator: (appName, contact) =>
    'Operator of ' + appName + ': ' + contact + '.',
  operatorNoContact: (appName) =>
    'The operator of ' +
    appName +
    ' has not set a contact on this installation.',
  licenseIntro: (appName) =>
    appName +
    ' is distributed under the MIT license. Below is that text and the licenses of the packages this version is built from.',
  licenseMitHeading: 'MIT text',
  licenseThirdHeading: 'Third-party packages',
  licenseUnknown: 'license not stated',
}

export const legalPl: LegalCopy = {
  privacy: 'Prywatność',
  terms: 'Warunki',
  license: 'Licencja',
  github: 'GitHub',
  copyright,
  buildToggle: (appName) => appName + ': wersja kompilacji',
  back: 'Wstecz',
  privacyTitle: 'Polityka prywatności',
  termsTitle: 'Warunki korzystania',
  licenseTitle: 'Licencja',
  privacyIntro: (appName) =>
    '„' +
    appName +
    '” to aplikacja, w której rodzina układa jadłospis na tydzień. Ten tekst dotyczy danych tej instalacji, a nie osobnej usługi.',
  privacyData:
    'Aby umożliwić ci logowanie, instalacja otrzymuje twój adres e-mail. Możesz zalogować się e-mailem i hasłem albo przez Google, Discord, GitHub lub innego włączonego dostawcę. Dostawca przekazuje też twoje imię i nazwisko lub nick, link do awatara, identyfikator twojego konta w tym serwisie i techniczne tokeny logowania. Tokeny są potrzebne tylko do samego logowania i nie są przechowywane. Pozostałe dane są przechowywane na serwerze tej instalacji. Po adresie e-mail i identyfikatorze aplikacja rozpoznaje cię przy logowaniu. Twój adres e-mail widzą też w aplikacji członkowie twojej rodziny. Imienia, nazwiska i awatara od dostawcy aplikacja nie pokazuje. Dane od dostawcy nie są sprzedawane ani przekazywane reklamodawcom. Hasło, jeśli logujesz się hasłem, jest przechowywane tylko jako skrót. Jeśli ta instalacja wysyła wiadomości, twój adres otrzymuje też usługa pocztowa, która je dostarcza. Wiadomości służą tylko do potwierdzenia adresu oraz zmiany adresu lub hasła. Instalacja przechowuje też profile rodziny, które tworzysz, oraz plany i posiłki rodziny.',
  privacyWhere:
    'Kopia danych jest na twoim urządzeniu, żeby aplikacja działała bez sieci, i na serwerze tej instalacji, żeby urządzenia rodziny widziały to samo. Danych nie sprzedajemy i nie przekazujemy ich usługom reklamowym ani analitycznym.',
  privacyCookies:
    'Sesja logowania jest w ciasteczku przeglądarki. Osobnych ciasteczek do śledzenia nie ma.',
  privacyKeep:
    'Dane są przechowywane, dopóki na tej instalacji jest twoje konto i rodzina.',
  privacyDelete:
    'Wylogowanie kończy sesję w przeglądarce. Lokalna kopia znika, gdy wyczyścisz dane witryny na urządzeniu. Aby usunąć konto i dane rodziny z serwera, napisz do operatora tej instalacji: w aplikacji nie ma osobnego przycisku usuwania.',
  termsIntro: (appName) =>
    'Te warunki dotyczą korzystania z „' + appName + '” w tej instalacji.',
  termsAsIs:
    'Aplikacja jest udostępniana „tak jak jest”. Operator może ją zmieniać lub zatrzymać bez osobnego uprzedzenia.',
  termsNotMedical:
    'Plany i liczby nie są poradą medyczną ani zaleceniem. Jeśli jadłospis ułożył dietetyk, trzymaj się jego zaleceń, a nie domysłów aplikacji. Aplikacja tylko układa to, co już jest w twoich planach i posiłkach.',
  termsAccount:
    'Odpowiadasz za dostęp do swojego konta i za to, kogo zapraszasz do rodziny. Nie używaj aplikacji, aby szkodzić działaniu instalacji albo cudzym danom.',
  termsLiability:
    'Operator nie odpowiada za decyzje, które podejmujesz na podstawie jadłospisu, ani za utratę danych na twoim urządzeniu. Odpowiedzialność jest ograniczona do tego, czego wprost wymaga prawo.',
  termsChanges:
    'Treść warunków może się zmienić razem z aplikacją. Dalsze korzystanie z instalacji po zmianie oznacza przyjęcie nowego tekstu.',
  operator: (appName, contact) =>
    'Operator „' + appName + '”: ' + contact + '.',
  operatorNoContact: (appName) =>
    'Operator „' + appName + '” nie podał kontaktu w tej instalacji.',
  licenseIntro: (appName) =>
    'Program „' +
    appName +
    '” jest rozpowszechniany na licencji MIT. Poniżej jest jej treść oraz licencje pakietów, z których złożono tę wersję.',
  licenseMitHeading: 'Treść MIT',
  licenseThirdHeading: 'Pakiety stron trzecich',
  licenseUnknown: 'licencja niepodana',
}

export const legalDe: LegalCopy = {
  privacy: 'Datenschutz',
  terms: 'Bedingungen',
  license: 'Lizenz',
  github: 'GitHub',
  copyright,
  buildToggle: (appName) => appName + ': Build-Version',
  back: 'Zurück',
  privacyTitle: 'Datenschutzerklärung',
  termsTitle: 'Nutzungsbedingungen',
  licenseTitle: 'Lizenz',
  privacyIntro: (appName) =>
    '„' +
    appName +
    '“ ist eine Anwendung, mit der eine Familie den Speiseplan für die Woche legt. Dieser Text gilt für die Daten dieser Installation, nicht für einen fremden Dienst.',
  privacyData:
    'Damit du dich anmelden kannst, erhält die Installation deine E-Mail-Adresse. Du kannst dich mit E-Mail und Passwort anmelden oder über Google, Discord, GitHub oder einen anderen eingeschalteten Anbieter. Ein Anbieter übermittelt außerdem deinen Namen oder Benutzernamen, einen Link zu deinem Avatar, die ID deines Kontos bei diesem Dienst und technische Anmelde-Tokens. Die Tokens werden nur für die Anmeldung selbst gebraucht und nicht gespeichert. Die übrigen Daten werden auf dem Server dieser Installation gespeichert. An E-Mail-Adresse und ID erkennt dich die Anwendung bei der Anmeldung. Deine E-Mail-Adresse sehen in der Anwendung auch die Mitglieder deiner Familie. Name und Avatar vom Anbieter zeigt die Anwendung nicht an. Daten vom Anbieter werden nicht verkauft und nicht an Werbetreibende weitergegeben. Ein Passwort, falls du dich damit anmeldest, wird nur als Hash gespeichert. Wenn diese Installation Nachrichten verschickt, erhält auch der Maildienst, der sie zustellt, deine Adresse. Nachrichten gibt es nur, um deine E-Mail zu bestätigen und um E-Mail oder Passwort zu ändern. Die Installation speichert außerdem die Familienprofile, die du anlegst, und die Pläne und Gerichte der Familie.',
  privacyWhere:
    'Eine Kopie der Daten liegt auf deinem Gerät, damit die Anwendung ohne Netz läuft, und auf dem Server dieser Installation, damit die Geräte der Familie dasselbe sehen. Die Daten werden nicht verkauft und nicht an Werbe- oder Analysedienste weitergegeben.',
  privacyCookies:
    'Die Anmeldesitzung steckt in einem Browser-Cookie. Eigene Cookies zur Verfolgung gibt es nicht.',
  privacyKeep:
    'Die Daten bleiben, solange es auf dieser Installation dein Konto und die Familie gibt.',
  privacyDelete:
    'Abmelden beendet die Sitzung im Browser. Die lokale Kopie verschwindet, wenn du die Website-Daten auf dem Gerät löschst. Um Konto und Familiendaten vom Server zu entfernen, schreib dem Betreiber dieser Installation: eine eigene Löschen-Schaltfläche gibt es in der Anwendung nicht.',
  termsIntro: (appName) =>
    'Diese Bedingungen gelten für die Nutzung von „' +
    appName +
    '“ in dieser Installation.',
  termsAsIs:
    'Die Anwendung wird „wie sie ist“ bereitgestellt. Der Betreiber kann sie ändern oder anhalten, ohne gesondert zu benachrichtigen.',
  termsNotMedical:
    'Pläne und Zahlen sind kein medizinischer Rat und keine Verordnung. Wenn eine Ernährungsberatung den Plan erstellt hat, folge deren Empfehlung und nicht Vermutungen der Anwendung. Die Anwendung legt nur das aus, was bereits in deinen Plänen und Gerichten steht.',
  termsAccount:
    'Du bist für den Zugang zu deinem Konto verantwortlich und dafür, wen du in die Familie einlädst. Nutze die Anwendung nicht, um den Betrieb der Installation oder fremde Daten zu beeinträchtigen.',
  termsLiability:
    'Der Betreiber haftet nicht für Entscheidungen, die du anhand des Speiseplans triffst, und nicht für Datenverlust auf deinem Gerät. Die Haftung ist auf das beschränkt, was das Gesetz ausdrücklich verlangt.',
  termsChanges:
    'Der Text der Bedingungen kann sich mit der Anwendung ändern. Wer die Installation nach einer Änderung weiter nutzt, akzeptiert den neuen Text.',
  operator: (appName, contact) =>
    'Betreiber „' + appName + '“: ' + contact + '.',
  operatorNoContact: (appName) =>
    'Der Betreiber „' +
    appName +
    '“ hat in dieser Installation keinen Kontakt angegeben.',
  licenseIntro: (appName) =>
    'Das Programm „' +
    appName +
    '“ wird unter der MIT-Lizenz verbreitet. Unten stehen ihr Text und die Lizenzen der Pakete, aus denen diese Version gebaut ist.',
  licenseMitHeading: 'MIT-Text',
  licenseThirdHeading: 'Pakete Dritter',
  licenseUnknown: 'Lizenz nicht angegeben',
}
