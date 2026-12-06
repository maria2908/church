# Pfarrei Allerheiligen

## Auf dem bestehenden Netlify-Projekt veröffentlichen

Das Netlify-Projekt mit einem Git-Repository verbinden, das diesen Stand enthält, und über den Produktionsbranch deployen. Netlify liest Build-Befehl, Node-Version, Functions und Veröffentlichungsordner aus `netlify.toml`. Ein Drag-and-drop-Upload des Ordners `dist` reicht für die Functions nicht aus.

Beim ersten Zugriff wird eine SQLite-Datenbank aus den mitgelieferten öffentlichen Beiträgen und Galerieeinträgen angelegt. Netlify Blobs speichert die SQLite-Datei und neu hochgeladene Bilder in Frankfurt. Weitere Produktionsdeploys benutzen dieselbe Datenbank. Vorschau-Deploys verwenden getrennte Speicher. Die vorhandenen Beitrag-IDs bleiben erhalten.

## Admin-Zugang auf Netlify

Unter **Project configuration → Environment variables** zwei Variablen für den Produktionskontext hinzufügen:

| Variable | Wert |
| --- | --- |
| `CHURCH_ADMIN_EMAIL` | E-Mail-Adresse des Admin-Kontos |
| `CHURCH_ADMIN_PASSWORD` | Neues Passwort mit mindestens zwölf Zeichen, als Secret markieren |

Wenn die UI Scopes anbietet, für beide **Functions** auswählen. Danach einen Produktionsdeploy auslösen und unter `/login.html` anmelden. Bei der ersten erfolgreichen Anmeldung wird der Passwort-Hash in SQLite gespeichert. Danach kann die Passwortvariable entfernt werden. Netlify übernimmt geänderte Umgebungsvariablen beim nächsten Deploy.

Das Dashboard und die Admin-API setzen eine gültige Sitzung voraus. Der Admin kann deutsche und englische Fassungen eines Beitrags ergänzen. Fehlt eine Übersetzung, zeigt die Website den Originalbeitrag. Neue Bilder können bis zu 4 MB groß sein.

## Bestehendes Admin-Passwort zurücksetzen

In Netlify für **Production** die gewünschte Admin-E-Mail in `CHURCH_ADMIN_EMAIL` angeben und ein neues Passwort mit mindestens zwölf Zeichen in `CHURCH_ADMIN_PASSWORD` speichern. Zusätzlich `CHURCH_ADMIN_RESET_ID` auf eine neue Kennung setzen, zum Beispiel `reset-2026-12-06-1`. Bei einem späteren Reset eine andere Kennung verwenden.

Einen neuen Produktionsdeploy starten und sich unter `/login.html` mit der dort hinterlegten E-Mail und dem neuen Passwort anmelden. Die erfolgreiche Anmeldung speichert den neuen Passwort-Hash und beendet alle alten Sitzungen. Wenn genau ein Admin existiert, kann derselbe Reset auch dessen E-Mail ersetzen. Die Kennung kann nur einmal verwendet werden. Danach Passwortvariable und Reset-Kennung in Netlify entfernen und neu deployen. Beiträge und Fotos bleiben erhalten.

## Build prüfen

`npm ci` und `npm run build` prüfen den statischen Netlify-Build mit Node.js 24.

`data/church.sqlite3` ist die lokale Sicherung des ursprünglichen Imports mit Originalbildern. Die Datei bleibt außerhalb von Git und dem Netlify-Build.
