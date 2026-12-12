export type LegalCopy = {
  privacy: string
  terms: string
  license: string
  github: string
  copyright: (year: number, appName: string) => string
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
  privacyContact: (appName: string, contact: string) => string
  privacyNoContact: (appName: string) => string
  termsIntro: (appName: string) => string
  termsAsIs: string
  termsNotMedical: string
  termsAccount: string
  termsLiability: string
  termsChanges: string
  termsContact: (appName: string, contact: string) => string
  termsNoContact: (appName: string) => string
  licenseIntro: (appName: string) => string
  licenseMitHeading: string
  licenseThirdHeading: string
  licenseUnknown: string
}

const copyright = (year: number, appName: string) => '© ' + year + ' ' + appName

export const legalUk: LegalCopy = {
  privacy: 'Конфіденційність',
  terms: 'Умови',
  license: 'Ліцензія',
  github: 'GitHub',
  copyright,
  back: 'Назад',
  privacyTitle: 'Політика конфіденційності',
  termsTitle: 'Умови використання',
  licenseTitle: 'Ліцензія',
  privacyIntro: (appName) =>
    '«' +
    appName +
    '» — застосунок, у якому сім\u2019я складає раціон на тиждень. Цей текст про дані саме цієї інсталяції, а не про сторонній сервіс.',
  privacyData:
    'Інсталяція отримує адресу електронної пошти від способу входу (пошта й пароль, GitHub, Discord або інший увімкнений провайдер), профілі сім\u2019ї, які ви створюєте, і плани та страви сім\u2019ї. Пароль, якщо ви входите ним, зберігається лише як хеш на сервері цієї інсталяції.',
  privacyWhere:
    'Копія даних лежить на вашому пристрої, щоб застосунок працював без мережі, і на сервері цієї інсталяції, щоб пристрої сім\u2019ї бачили одне й те саме. Дані не продаються і не передаються рекламним чи аналітичним службам.',
  privacyCookies:
    'Сесія входу тримається в cookie браузера. Окремих cookie для стеження немає.',
  privacyKeep:
    'Дані зберігаються, доки на цій інсталяції є ваш акаунт і сім\u2019я.',
  privacyDelete:
    'Вихід завершує сесію в браузері. Локальна копія зникає, коли ви очищаєте дані сайту на пристрої. Щоб прибрати акаунт і дані сім\u2019ї з сервера, напишіть оператору цієї інсталяції: окремої кнопки видалення в застосунку немає.',
  privacyContact: (appName, contact) =>
    'Оператор «' + appName + '»: ' + contact + '.',
  privacyNoContact: (appName) =>
    'Оператор «' + appName + '» не вказав контакт на цій інсталяції.',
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
  termsContact: (appName, contact) =>
    'Оператор «' + appName + '»: ' + contact + '.',
  termsNoContact: (appName) =>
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
  back: 'Back',
  privacyTitle: 'Privacy policy',
  termsTitle: 'Terms of use',
  licenseTitle: 'License',
  privacyIntro: (appName) =>
    appName +
    ' is an app a family uses to lay out a week of meals. This text is about the data of this installation, not a separate service.',
  privacyData:
    'The installation receives the email address from the sign-in method (email and password, GitHub, Discord, or another enabled provider), the family profiles you create, and the family\u2019s plans and meals. A password, if you sign in with one, is stored on this installation\u2019s server only as a hash.',
  privacyWhere:
    'A copy of the data stays on your device so the app works offline, and on this installation\u2019s server so the family\u2019s devices see the same thing. The data is not sold and is not sent to advertising or analytics services.',
  privacyCookies:
    'The sign-in session is kept in a browser cookie. There are no separate tracking cookies.',
  privacyKeep:
    'The data is kept while your account and family exist on this installation.',
  privacyDelete:
    'Signing out ends the session in the browser. The local copy goes away when you clear the site data on the device. To remove the account and the family\u2019s data from the server, write to the operator of this installation: the app has no separate delete button.',
  privacyContact: (appName, contact) =>
    'Operator of ' + appName + ': ' + contact + '.',
  privacyNoContact: (appName) =>
    'The operator of ' +
    appName +
    ' has not set a contact on this installation.',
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
  termsContact: (appName, contact) =>
    'Operator of ' + appName + ': ' + contact + '.',
  termsNoContact: (appName) =>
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
  back: 'Wstecz',
  privacyTitle: 'Polityka prywatności',
  termsTitle: 'Warunki korzystania',
  licenseTitle: 'Licencja',
  privacyIntro: (appName) =>
    '„' +
    appName +
    '” to aplikacja, w której rodzina układa jadłospis na tydzień. Ten tekst dotyczy danych tej instalacji, a nie osobnej usługi.',
  privacyData:
    'Instalacja otrzymuje adres e-mail ze sposobu logowania (e-mail i hasło, GitHub, Discord albo inny włączony dostawca), profile rodziny, które tworzysz, oraz plany i posiłki rodziny. Hasło, jeśli logujesz się hasłem, jest na serwerze tej instalacji tylko jako skrót.',
  privacyWhere:
    'Kopia danych jest na twoim urządzeniu, żeby aplikacja działała bez sieci, i na serwerze tej instalacji, żeby urządzenia rodziny widziały to samo. Danych nie sprzedajemy i nie przekazujemy ich usługom reklamowym ani analitycznym.',
  privacyCookies:
    'Sesja logowania jest w ciasteczku przeglądarki. Osobnych ciasteczek do śledzenia nie ma.',
  privacyKeep:
    'Dane są przechowywane, dopóki na tej instalacji jest twoje konto i rodzina.',
  privacyDelete:
    'Wylogowanie kończy sesję w przeglądarce. Lokalna kopia znika, gdy wyczyścisz dane witryny na urządzeniu. Aby usunąć konto i dane rodziny z serwera, napisz do operatora tej instalacji: w aplikacji nie ma osobnego przycisku usuwania.',
  privacyContact: (appName, contact) =>
    'Operator „' + appName + '”: ' + contact + '.',
  privacyNoContact: (appName) =>
    'Operator „' + appName + '” nie podał kontaktu w tej instalacji.',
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
  termsContact: (appName, contact) =>
    'Operator „' + appName + '”: ' + contact + '.',
  termsNoContact: (appName) =>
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
  back: 'Zurück',
  privacyTitle: 'Datenschutzerklärung',
  termsTitle: 'Nutzungsbedingungen',
  licenseTitle: 'Lizenz',
  privacyIntro: (appName) =>
    '„' +
    appName +
    '“ ist eine Anwendung, mit der eine Familie den Speiseplan für die Woche legt. Dieser Text gilt für die Daten dieser Installation, nicht für einen fremden Dienst.',
  privacyData:
    'Die Installation erhält die E-Mail-Adresse aus der Anmeldeart (E-Mail und Passwort, GitHub, Discord oder ein anderer eingeschalteter Anbieter), die Familienprofile, die du anlegst, und die Pläne und Gerichte der Familie. Ein Passwort liegt auf dem Server dieser Installation nur als Hash.',
  privacyWhere:
    'Eine Kopie der Daten liegt auf deinem Gerät, damit die Anwendung ohne Netz läuft, und auf dem Server dieser Installation, damit die Geräte der Familie dasselbe sehen. Die Daten werden nicht verkauft und nicht an Werbe- oder Analysedienste weitergegeben.',
  privacyCookies:
    'Die Anmeldesitzung steckt in einem Browser-Cookie. Eigene Cookies zur Verfolgung gibt es nicht.',
  privacyKeep:
    'Die Daten bleiben, solange es auf dieser Installation dein Konto und die Familie gibt.',
  privacyDelete:
    'Abmelden beendet die Sitzung im Browser. Die lokale Kopie verschwindet, wenn du die Website-Daten auf dem Gerät löschst. Um Konto und Familiendaten vom Server zu entfernen, schreib dem Betreiber dieser Installation: eine eigene Löschen-Schaltfläche gibt es in der Anwendung nicht.',
  privacyContact: (appName, contact) =>
    'Betreiber „' + appName + '“: ' + contact + '.',
  privacyNoContact: (appName) =>
    'Der Betreiber „' +
    appName +
    '“ hat in dieser Installation keinen Kontakt angegeben.',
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
  termsContact: (appName, contact) =>
    'Betreiber „' + appName + '“: ' + contact + '.',
  termsNoContact: (appName) =>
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
