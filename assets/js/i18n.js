const languages = { uk: 'Українська', de: 'Deutsch', en: 'English' };
const current = new URL(location.href);
const requested = current.searchParams.get('lang');
const legalPage = /\/(impressum|datenschutz)\.html$/.test(current.pathname);
export const language = Object.hasOwn(languages, requested) ? requested : (legalPage ? 'de' : 'uk');

const legalTranslations = {
    Impressum: ['Імпресум', 'Legal notice'],
    Datenschutzerklärung: ['Політика конфіденційності', 'Privacy policy'],
    'Zur Startseite': ['На головну', 'Back to home'],
    'Pfarrei „Allerheiligen“ – Ukrainisch-Orthodoxe Kirche': ['Парафія «Всіх Святих» – Українська Православна Церква', 'All Saints Parish – Ukrainian Orthodox Church'],
    'Vertretungsberechtigt:': ['Уповноважений представник:', 'Authorised representative:'],
    'Vorsteher/Geistlicher: Ієрей Георгій Самолюк': ['Настоятель: ієрей Георгій Самолюк', 'Parish priest: Father Heorhii Samoliuk'],
    'Verantwortlich für den Inhalt gem. § 18 Abs. 2 MStV:': ['Відповідальний за зміст згідно з § 18 абз. 2 MStV:', 'Responsible for content under section 18(2) MStV:'],
    Haftungshinweis: ['Відповідальність', 'Liability'],
    'Für Inhalte externer Links übernehmen wir trotz sorgfältiger Kontrolle keine Haftung. Für den Inhalt der verlinkten Seiten sind ausschließlich deren Betreiber verantwortlich.': ['Попри ретельну перевірку, ми не несемо відповідальності за зміст зовнішніх посилань. За зміст пов’язаних сайтів відповідають їхні оператори.', 'Despite careful checks, we accept no liability for external content. The operators of the linked sites are solely responsible for their content.'],
    Verbraucherstreitbeilegung: ['Вирішення споживчих спорів', 'Consumer dispute resolution'],
    'Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.': ['Ми не зобов’язані та не готові брати участь у процедурах вирішення спорів в органі споживчого арбітражу.', 'We are neither obliged nor willing to participate in dispute resolution proceedings before a consumer arbitration body.'],
    'Verantwortlicher: Pfarrei „Allerheiligen“ – Ukrainisch-Orthodoxe Kirche, St. Leonhardgasse 1, 93047 Regensburg, E-Mail:': ['Відповідальна організація: парафія «Всіх Святих» – Українська Православна Церква, St. Leonhardgasse 1, 93047 Regensburg, електронна пошта:', 'Data controller: All Saints Parish – Ukrainian Orthodox Church, St. Leonhardgasse 1, 93047 Regensburg, email:'],
    'Zugriffsdaten/Hosting': ['Дані доступу та хостинг', 'Access data and hosting'],
    'Unser Webspace wird bei Netlify gehostet. Beim Aufruf der Seiten werden Server-Logs (z. B. IP-Adresse, Datum/Uhrzeit, User-Agent) verarbeitet, um den sicheren Betrieb zu gewährleisten. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO.': ['Наш сайт розміщено на Netlify. Для безпечної роботи сайту під час відвідування обробляються журнали сервера, зокрема IP-адреса, дата й час та дані браузера. Правова підстава: ст. 6 абз. 1 літ. f GDPR.', 'Our website is hosted by Netlify. Server logs, such as IP addresses, timestamps and user agents, are processed when pages are accessed to ensure secure operation. Legal basis: Article 6(1)(f) GDPR.'],
    Kontakt: ['Контакт', 'Contact'],
    'Bei einer Kontaktaufnahme per E-Mail verarbeiten wir Ihre Angaben zur Bearbeitung der Anfrage. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (Kirchengemeindeinteressen).': ['Якщо ви звертаєтеся електронною поштою, ми обробляємо ваші дані для відповіді на запит. Правова підстава: ст. 6 абз. 1 літ. f GDPR (інтереси парафії).', 'When you contact us by email, we process your information to respond to your enquiry. Legal basis: Article 6(1)(f) GDPR (the parish’s legitimate interests).'],
    'Eingebettete Inhalte': ['Вбудований вміст', 'Embedded content'],
    'Auf einzelnen Seiten binden wir Google Maps (Karten) und Links zu Telegram ein. Beim Aufruf kann Google/Telegram technische Daten (z. B. IP) verarbeiten. Weitere Informationen finden Sie in den Datenschutzhinweisen der jeweiligen Anbieter.': ['На окремих сторінках ми використовуємо Google Maps і посилання на Telegram. Під час відкриття Google або Telegram можуть обробляти технічні дані, зокрема IP-адресу. Докладніше читайте в політиках конфіденційності цих постачальників.', 'Some pages contain Google Maps and links to Telegram. On access, Google or Telegram may process technical data such as IP addresses. See each provider’s privacy notice for details.'],
    'Rechte der Betroffenen': ['Права суб’єктів даних', 'Your rights'],
    'Sie haben Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Datenübertragbarkeit nach Maßgabe der DSGVO. Wenden Sie sich hierzu an den Verantwortlichen.': ['Відповідно до GDPR ви маєте право на доступ, виправлення, видалення, обмеження обробки, заперечення та перенесення даних. Зверніться до відповідальної організації.', 'Under the GDPR, you have rights of access, rectification, erasure, restriction, objection and data portability. Contact the data controller to exercise these rights.'],
    Speicherdauer: ['Тривалість зберігання', 'Retention period'],
    'Daten werden nur so lange gespeichert, wie es für die Zwecke erforderlich ist oder gesetzliche Pflichten bestehen.': ['Дані зберігаються лише протягом часу, необхідного для відповідних цілей або виконання законодавчих обов’язків.', 'Data is retained only for as long as needed for its intended purpose or required by law.'],
};

const translations = new Map([
    ['Українська православна церква в Регенсбурзі | Парафія Всіх Святих', 'Ukrainisch-orthodoxe Kirche in Regensburg | Pfarrei Allerheiligen', 'Ukrainian Orthodox Church in Regensburg | All Saints Parish'],
    ['Парафія Всіх Святих', 'Pfarrei Allerheiligen', 'All Saints Parish'],
    ['Парафія', 'Pfarrei', 'All Saints'],
    ['Всіх Святих', 'Allerheiligen', 'Parish'],
    ['Регенсбург', 'Regensburg', 'Regensburg'],
    ['Меню', 'Menü', 'Menu'],
    ['Головна навігація', 'Hauptnavigation', 'Main navigation'],
    ['Перейти до змісту', 'Zum Inhalt', 'Skip to content'],
    ['Про нас', 'Über uns', 'About us'],
    ['Богослужіння', 'Gottesdienste', 'Services'],
    ['Пости', 'Beiträge', 'Posts'],
    ['Галерея', 'Galerie', 'Gallery'],
    ['Українська Православна Церква · Регенсбург', 'Ukrainisch-Orthodoxe Kirche · Regensburg', 'Ukrainian Orthodox Church · Regensburg'],
    ['Українська православна церква в Регенсбурзі. Запрошуємо на богослужіння.', 'Ukrainisch-orthodoxe Kirche in Regensburg. Wir laden Sie zum Gottesdienst ein.', 'Ukrainian Orthodox Church in Regensburg. Join us for worship.'],
    ['Відвідати нас', 'Uns besuchen', 'Visit us'],
    ['Ікона Всіх Святих', 'Ikone Allerheiligen', 'Icon of All Saints'],
    ['Щонеділі о 09:00', 'Sonntags um 09:00 Uhr', 'Sundays at 9:00 a.m.'],
    ['Місце', 'Ort', 'Location'],
    ['Про парафію', 'Über die Pfarrei', 'About the parish'],
    ['Ми, православні українці, парафіяни Української Православної Церкви через війну, вимушено переселились на територію Німеччини, заснували з благословіння Предстоятеля Української Православної Церкви Блаженнійшого митрополита Онуфрія, православну парафію в місті Регенсбург, щоб знаходячись поза межами України, мати можливість зберігати євхаристичну та молитовну єдність з усією повнотою Православ\'я, знаходячись в лоні Української Православної Церкви.',
        'Wir sind orthodoxe Ukrainerinnen und Ukrainer, die wegen des Krieges nach Deutschland fliehen mussten. Mit dem Segen von Metropolit Onufrij, dem Oberhaupt der Ukrainisch-Orthodoxen Kirche, haben wir in Regensburg eine orthodoxe Pfarrei gegründet. So können wir auch fern der Ukraine in der Ukrainisch-Orthodoxen Kirche die eucharistische Gemeinschaft und die Einheit im Gebet mit der gesamten Orthodoxie bewahren.',
        'We are Orthodox Ukrainians who were forced by the war to move to Germany. With the blessing of Metropolitan Onufriy, the head of the Ukrainian Orthodox Church, we founded an Orthodox parish in Regensburg. As part of the Ukrainian Orthodox Church, we can remain in eucharistic fellowship and united in prayer with the whole Orthodox Church while living outside Ukraine.'],
    ['Парафіяни Церкви', 'Die Mitglieder der Pfarrei', 'The parishioners'],
    ['Час', 'Zeit', 'Time'],
    ['Мови', 'Sprachen', 'Languages'],
    ['Церковнослов’янська, українська, німецька', 'Kirchenslawisch, Ukrainisch und Deutsch', 'Church Slavonic, Ukrainian and German'],
    ['Настоятель', 'Gemeindepfarrer', 'Parish priest'],
    ['Ієрей Георгій Самолюк', 'Priester Heorhij Samoljuk', 'Father Heorhii Samoliuk'],
    ['Маршрут', 'Route planen', 'Get directions'],
    ['Парафія в Telegram', 'Pfarrei auf Telegram', 'Parish on Telegram'],
    ['Портал «Благовіст»', 'Portal „Blahovist“', 'Blahovist portal'],
    ['Карта розташування церкви St. Leonhard', 'Karte zur Kirche St. Leonhard', 'Map showing St. Leonhard Church'],
    ['Усі пости', 'Alle Beiträge', 'All posts'],
    ['Усі фото', 'Alle Fotos', 'All photos'],
    ['Завантажуємо пости…', 'Beiträge werden geladen…', 'Loading posts…'],
    ['Завантажуємо фото…', 'Fotos werden geladen…', 'Loading photos…'],
    ['© 2025 Парафія Всіх Святих', '© 2025 Pfarrei Allerheiligen', '© 2025 All Saints Parish'],
    ['Читати більше', 'Weiterlesen', 'Read more'],
    ['На головну', 'Zur Startseite', 'Back to home'],
    ['Завантаження', 'Wird geladen', 'Loading'],
    ['Завантажити ще', 'Mehr laden', 'Load more'],
    ['Попереднє', 'Vorheriges Foto', 'Previous photo'],
    ['Наступне', 'Nächstes Foto', 'Next photo'],
    ['Закрити', 'Schließen', 'Close'],
    ['Відкрити фото', 'Foto öffnen', 'Open photo'],
    ['Фото з життя парафії', 'Foto aus dem Gemeindeleben', 'Photo from parish life'],
    ['Фотографій поки немає.', 'Es gibt noch keine Fotos.', 'No photos yet.'],
    ['Постів поки немає.', 'Es gibt noch keine Beiträge.', 'No posts yet.'],
    ['Помилка завантаження.', 'Die Inhalte konnten nicht geladen werden.', 'Could not load content.'],
    ['Усі фотографії завантажено', 'Alle Fotos wurden geladen', 'All photos loaded'],
    ['Усі пости завантажено', 'Alle Beiträge wurden geladen', 'All posts loaded'],
    ['Пост не знайдено', 'Beitrag nicht gefunden', 'Post not found'],
    ['Пост', 'Beitrag', 'Post'],
    ['Імпресум', 'Impressum', 'Legal notice'],
    ['Політика конфіденційності', 'Datenschutzerklärung', 'Privacy policy'],
].map(([key, de, en]) => [key, { de, en }]));

export function t(text) {
    if (legalPage) {
        const heading = text.split(' – ', 1)[0];
        return language === 'de' ? text : legalTranslations[text]?.[language === 'uk' ? 0 : 1]
            ?? (text === document.title ? legalTranslations[heading]?.[language === 'uk' ? 0 : 1] : undefined)
            ?? text;
    }
    return translations.get(text)?.[language] ?? text;
}

export function localLink(href, targetLanguage = language) {
    const url = new URL(href, current);
    const targetIsLegal = /\/(impressum|datenschutz)\.html$/.test(url.pathname);
    if (targetLanguage === (targetIsLegal ? 'de' : 'uk')) url.searchParams.delete('lang');
    else url.searchParams.set('lang', targetLanguage);
    return url.pathname + url.search + url.hash;
}

{
    document.documentElement.lang = language;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement.closest('script, style')) continue;
        const source = node.textContent.trim();
        if (source) node.textContent = node.textContent.replace(source, t(source.replace(/\s+/g, ' ')));
    }
    for (const element of document.querySelectorAll('[alt], [title], [aria-label]')) {
        for (const attribute of ['alt', 'title', 'aria-label']) {
            if (element.hasAttribute(attribute)) element.setAttribute(attribute, t(element.getAttribute(attribute)));
        }
    }
    document.title = t(document.title);
}

for (const link of document.querySelectorAll('a[href]')) {
    if (link.origin === current.origin && link.hreflang !== 'ru' && !link.getAttribute('href').startsWith('#')) {
        link.href = localLink(link.href);
    }
}

{
    const switcher = document.createElement('nav');
    switcher.className = 'language-switcher';
    switcher.setAttribute('aria-label', { uk: 'Мова сайту', de: 'Sprache der Website', en: 'Site language' }[language]);
    for (const [code, name] of Object.entries(languages)) {
        const link = document.createElement('a');
        link.href = localLink(current.href, code);
        link.lang = link.hreflang = code;
        link.textContent = code.toUpperCase();
        link.title = name;
        link.setAttribute('aria-label', name);
        if (code === language) link.setAttribute('aria-current', 'page');
        switcher.append(link);
    }
    const header = document.querySelector('.header-inner');
    if (header) header.append(switcher);
    else document.querySelector('.wrap')?.prepend(switcher);
}
