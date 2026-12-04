# Brettspiel4M3

Gemeinsame Standards: [4M3-Projektstandard](https://github.com/4m3projects/4m3projects.github.io/blob/main/docs/4m3-projektstandard.md). Beachte ihn vor UI- und Veröffentlichungsänderungen.

- `index.html` ist die Sammlung, `schlag-mich-nicht.html` der Einstieg des ersten Spiels. `rules.js` ist die von allen Ansichten geteilte Spiellogik. Neue Spiele bekommen einen eigenen Einstieg und eigenen Offline-Download.
- `docs/help/topics.json` erklärt Regeln und Bedienung im Hilfe-Dialog. Wenn sich die Bedienung ändert, aktualisiere die Hilfe und ergänze bei Bedarf kleine, neutrale lokale Screenshots. Dialoge behalten das feste × und scrollen nur innen.
- Kamera und QR-Bilder bleiben auf dem Gerät. Zugcodes sind kein moderierter Online-Dienst; sie erkennen Abweichungen zwischen den Spielständen, aber schützen nicht vor absichtlich manipulierten Browsern.
- Prüfe Regelvarianten, Tastatur, 2D/3D-Wechsel, QR und Reload in getrennten Browser-Kontexten sowie die Einzeldatei unter `file:`. Benutze keine echten Einladungen oder privaten Namen in Tests. Release erst nach Freigabe und Liveprüfung.
