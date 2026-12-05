# Spielstände in 4M3

In jedem Brettspiel öffnet **Spielstand fortsetzen** in der Einrichtung die gespeicherten Partien dieses Spiels. Laufende stehen zuerst. Die heruntergeladene HTML-Datei nutzt, sofern der Browser es unterstützt, eine von der Website getrennte Ablage. Online-Partien haben einen eigenen Fortsetzen-Eintrag, solange der Browser ihre Sitzung und der Server die Partie noch hat.

Die [Einstellungen der Brettspielsammlung](../index.html) öffnen die Speicherverwaltung. Dort lassen sich laufende Partien fortsetzen, abgeschlossene ansehen, einzelne oder alle unterstützten Spielstände als JSON sichern, Sicherungen importieren und Einträge gezielt löschen. „Als wichtig markieren“ schützt vor der Begrenzung auf 20 unmarkierte abgeschlossene Partien je Spiel. Eine Partie mit einem noch nicht weitergegebenen Zugcode gilt als laufend. Abgebrochene Partien sind weiterhin fortsetzbar. Ein Import legt neue Kopien an, auch wenn auf dem Gerät schon eine gleichnamige Partie liegt.

## Mehrere Repositories

Die Ablage ist lokal, ohne Spielserver. Browser teilen IndexedDB über dasselbe Schema, denselben Host und Port. Deshalb können verschiedene GitHub-Pages-Repositories unter `https://4m3projects.github.io/` dieselbe Ablage verwenden. Eine andere Domain, ein anderer Browser, ein anderes Gerät oder eine heruntergeladene HTML-Datei haben keinen Zugriff darauf. Die Offline-Ausgabe spielt weiterhin ohne Netzzugriff; die gemeinsame Speicherverwaltung ist in der Website verfügbar. Bei einem Gerätewechsel die JSON-Datei mitnehmen.

- Datenbank `4m3-game-saves`, Version 1, Object Store `games`, zusammengesetzter Schlüssel `[project, game, id]`, Indizes `project` und `game`.
- Neue Repositories verwenden [shared/saved-games.js](../shared/saved-games.js) mit ihrem stabilen, kleinen Namespace und registrieren einen Spieladapter in [save-settings.js](../save-settings.js). Der Adapter liefert den Spielnamen, `validate(data)` (liefert `snapshot`, `finished` und optional `revision`), `openLink(id)` und optional `describe(snapshot, t)`. Die Speicherverwaltung kennt keine spielinternen Datenfelder. Solange ein Adapter nicht angeschlossen ist, werden dessen Daten im Katalog weder angezeigt noch geändert. Andere 4M3-Projekte können denselben Baustein einsetzen, ohne sich auf die Regeln eines bestimmten Spiels zu stützen.
- Sicherung: `{format:"4m3-game-saves",version:1,records:[...]}`. Je Eintrag feste Namespace-Strings, ID, Zeitstempel in Millisekunden, Wichtig-Markierung und das versionsgebundene `data` des jeweiligen Spiels. `finished` und eine optionale Zugrevision werden beim Import vom Adapter abgeleitet. Unbekannte Formate führen zu keiner Änderung; der Import ist eine Transaktion.
- Bei „Schlag mich nicht“ enthält `data` Konfiguration, Figurenpositionen, Würfel, Spielerplatz, Zugverlauf und ggf. ausstehenden Zugcode, aber keine Profilbilder. Eine Sicherung mit einem Spielerplatz nur an die Person weitergeben, die diesen Platz fortsetzen soll. Einladungs- und Zugcodes bleiben unverändert.

### Vier4m3 (eigenständiges Projekt)

Beim Öffnen der Speicherverwaltung wird der versionierte Adapter `VierFourMeSave`
aus dem benachbarten Projekt geladen, mit dessen Regelprüfung. Ohne erreichbaren
Adapter bleiben Schach und „Schlag mich nicht“ verfügbar. Vier4m3 führt eigene
Einträge unter `vier4m3/vier4m3`. Der Fortsetzen-Link führt zur Spielseite.
Game4M3-Sitzungen und Spieltoken erscheinen nicht in Sicherungen. Ein Export
überträgt keine Partien auf den Server.
