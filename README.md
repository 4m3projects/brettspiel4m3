# Brettspiel4M3

Brettspielsammlung für den Browser. Erstes Spiel: **Schlag mich nicht**. Die Grafik und Texte wurden eigenständig erstellt.

- **Klassisch** ist der Standard: fremde Figuren werden geschlagen.
- **Ein Feld davor**: Ein fremd belegtes Zielfeld verkürzt einen legalen Laufzug um genau ein Feld, wenn dort Platz ist.
- **Zielfeld blockiert**: Ein fremd belegtes Zielfeld macht den Zug unmöglich. In beiden Varianten ohne Schlagen sind fremde Startfelder als Zielfelder geschützt.
- In allen Varianten gewinnt der erste Spieler mit vier eigenen Figuren im Ziel. 2D und 3D verwenden denselben Spielstand.
- Standard: vier Menschen am selben Gerät, ein Würfel von 1 bis 6. Einstellbar sind ein bis vier Würfel mit Zahlenbereichen von 1 bis 2 bis hin zu 1 bis 21. Der Höchstwert der Würfelart öffnet das Startfeld. Mit „Mit jeder Augenzahl raus“ darf jeder einzelne Würfel eine Figur aufs Startfeld bringen. Bei mehreren Würfeln kann die passende Summe ebenfalls zum Raussetzen genutzt werden. Gibt es mit dem Rest keinen legalen Zug, endet der Zug. Bonuswurf und bis zu drei Startversuche gibt es nur mit einem Würfel.
- Zwei bis vier Plätze auf dem klassischen Brett, zwei bis acht auf dem Kreis oder drei bis acht auf Vieleck bzw. Stern; mindestens ein Mensch. Einstellbar sind ein bis acht Figuren pro Spieler, mit wachsenden Laufwegen und Zielgassen bei mehr als vier Figuren. Die Brettgeometrie liegt getrennt von den Spielregeln in `board-shapes.js`. Auf mehreren Geräten mindestens zwei Menschen. Computer werden vom vorherigen Menschen mitgespielt und in Zugcodes gebündelt. Persönliche Einladungen und Zugcodes sind per Link, Text oder QR teilbar. Es gibt keinen Spielserver.

`node --test rules.test.js` testet die Regeln. `node scripts/build.cjs public` baut die GitHub-Pages-Ausgabe samt eigenständiger Datei `Schlag-mich-nicht.html`. Das Build braucht das ausgecheckte 4M3-Hauptrepository neben diesem Projekt oder den absoluten Katalogordner in `FOURM3_FIGURES_DIR`. Lokal z. B. mit `python3 -m http.server 8000 -d public` öffnen. GitHub Pages veröffentlicht per [Workflow](.github/workflows/pages.yml).

Beim Pages-Build sind Gestaltung und Spiellogik direkt in der Startdatei enthalten. QR-Erzeugung, QR-Scanner und Online-Hilfe werden erst bei Bedarf geladen. Die Offline-Datei enthält diese Teile bereits.

Die QR-Erzeugung stammt aus Vier4m3. Der lokale QR-Decoder ist jsQR 1.4.0, lizenziert unter Apache-2.0; der Lizenztext steht im Quellkopf von `qr-reader.js` und bleibt in der Einzeldatei enthalten. Keine externen Kamera- oder Bildanfragen.

**Gemeinsames 4M3-Spielerprofil:** In den Einstellungen unter „Mein Spielerprofil“ lassen sich Spielname und Lieblingsfigur einmal pro Browser wählen. Dasselbe Profil steht in den angeschlossenen 4M3-Spielen zur Verfügung. Beim Spielen ist Platz 1 vorbelegt und kann für die einzelne Partie geändert werden.

**Spielfiguren:** Der [zentrale Katalog](https://github.com/4m3projects/4m3projects.github.io/blob/main/spiele-assets/figuren/) ist die einzige redaktionelle Quelle. Online lädt das Spiel die Bilder dort. Nach einer veröffentlichten Katalogergänzung die Hauptrepo-Commit-ID bei „Zentralen Figurenkatalog auschecken“ im Pages-Workflow aktualisieren, damit neue IDs im Spiel auswählbar werden. So bleibt jede Spielversion reproduzierbar. Alte Bildpfade werden beim Build für bereits geladene Seiten aus derselben Quelle bedient. Die Offline-Datei enthält keine Figurenbilder.

### Figuren veröffentlichen

Neue Figuren werden ausschließlich im [Hauptprojekt](https://github.com/4m3projects/4m3projects.github.io/tree/main/spiele-assets/figuren) gepflegt. Sobald dessen öffentliche Galerie den neuen Katalog und die Bilder ausliefert, übernimmt der stündliche Brettspiel-Workflow den Stand. Bei unverändertem Katalog veröffentlicht er nichts. Über „Run workflow“ lässt sich die Übernahme nach dem Hauptseiten-Deploy sofort anstoßen. Ein fehlendes Bild, eine fehlende alte ID oder ein während der Prüfung wechselnder Katalog stoppt die Veröffentlichung; der bisherige Spielstand der Website bleibt online. Die Offline-Datei enthält weiterhin keine Figurenbilder.

## Schach

`schach.html` bietet klassisches Schach (lokal, gegen den Computer oder auf zwei Geräten mit rollenbezogener Einladung und Zugcodes/QR). Die zentrale Speicherverwaltung unterstützt laufende und abgeschlossene Partien; der Zugverlauf ist als PGN exportierbar. Der Name und die Lieblingsfigur aus dem 4M3-Profil sind eine Voreinstellung. Diese Profilfiguren sind Avatare, keine Ersetzung der sechs Schachfigurentypen. Auf dem geteilten Gerät zeigt das Brett jeweils die Sicht der Person am Zug. Gegen den Computer und auf zwei Geräten bleibt die eigene Seite unten. Das Brett lässt sich weiterhin von Hand drehen. Unter dem Brett wählt man die eigenen Figuren nach Typ und Feld. Die Anzeige legaler Ziele ist abschaltbar. Der Zugverlauf zeigt Ausgangs- und Zielfeld, Schlagen und Umwandlung. Über die Spielernamen sind verbleibende Figuren, ihre Felder und die jeweiligen Züge einsehbar. Die 3D-Ansicht verwendet sechs lokal berechnete Figurenmodelle; 2D bleibt bei Symbolen oder Buchstaben.

Die Regelbibliothek [chess.js 1.4.0](https://github.com/jhlywa/chess.js) unter BSD-2-Clause ist für die selbstständige Browser- und Offline-Fassung eingebettet; der Lizenztext steht in `chess/vendor.js`. Die eigene Suchlogik arbeitet in einem Web Worker: iterative Vertiefung, Alpha-Beta-Suche und Zeitbudget von 80 bis 1600 ms. Die tatsächliche Suchtiefe hängt von Stellung und Gerät ab, keine Elo-Zusagen. Dreifache Wiederholung und 50-Züge-Regel werden in dieser Freizeitversion automatisch als Remis erkannt. Die offline herunterladbare Datei `Schach.html` braucht keinen Server. Wenn beide ihre lokale Datei öffnen, funktionieren Einladungen und Zugcodes auch ohne Internet. Lokale Dateien nutzen dafür Einladungs-Textcodes statt Internet-Links. Wenn der Browser die Kamera sperrt, stehen QR-Bildimport und Textcodes als Alternativen bereit. Profilbilder und die zentrale Online-Speicherverwaltung bleiben der Web-Version vorbehalten. Für laufende Offline-Partien wird, soweit der Browser lokalen Speicher zulässt, eine getrennte Wiederaufnahme gespeichert.

Tests: `node --test chess/chess.test.cjs`. Der reguläre Build erzeugt beide HTML-Versionen.

### Vorgaben für lokale Spieler

Schach und Schlag mich nicht lesen dieselben Platzvorgaben wie die 4M3-Spieleübersicht: `4m3-local-players-v1` in `localStorage`, mit `{version:1,players:[{name,figure},…]}` für bis zu acht Platznummern. Leere Plätze bleiben an ihrer Position; ein leerer erster Platz verwendet das persönliche Profil. Die Vorgaben sind vor jeder Partie editierbar. Ein neuer Start mit ausschließlich Menschen am selben Gerät speichert die besetzten Plätze, ohne weitere Plätze zu löschen. Spiele mit Computer, Einladungen und wiederaufgenommene Partien verändern die Liste nicht. Sie bleibt im Browser und wird nicht synchronisiert. Die Offline-Datei merkt Namen im lokalen Speicher des Browsers, sofern verfügbar, und enthält keine Profilbilder.
