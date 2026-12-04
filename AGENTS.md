# Brettspiel4M3: Regeln für KI-Agenten

Lies vor Änderungen den gemeinsamen [4M3-Projektstandard](https://github.com/4m3projects/4m3projects.github.io/blob/main/docs/4m3-projektstandard.md). Innerhalb dieser Sammlung sind der [Katalog](index.html) und [Schlag mich nicht](schlag-mich-nicht.html) die Referenzen. Übernimm deren Aufbau, nicht deren Spielregeln.

## Ein neues Spiel hinzufügen

- Verlinke es als eigene Karte im Katalog. Gib ihm eine eigene Einstiegsseite, verständliche Hilfe und einen eigenständigen Offline-Download. Benenne die heruntergeladene HTML-Datei nach dem Spiel. Veröffentliche nicht die gesamte Sammlung als einen Download.
- Trenne Spiellogik, Darstellung und optionale Funktionen. Die Spiellogik prüft Aktionen, bevor sie den Spielstand ändert. 2D und 3D verwenden denselben Spielstand. Zoomen, Drehen und ein Wechsel der Ansicht sind keine Spielzüge.
- Zeige zuerst Regeln und Spielerwahl, dann die Partie. Biete Menschen am selben Gerät und Computergegner an, wo sinnvoll. Wähle die Defaults pro Spiel. Bei „Schlag mich nicht“ bleiben sie: klassisch mit Schlagen, vier Menschen am selben Brett, ein Würfel von 1 bis 6.
- Erkläre Abweichungen von den klassischen Regeln in der Auswahl und in der Hilfe. Benenne neue Modi nach ihrem Verhalten, nicht nach internen Kürzeln.

## Einheitliche Bedienung und Gestaltung

- Nutze dieselben Farben, Abstände, Bedienelemente und SVG-Symbole wie in der Sammlung. Die untere Leiste hat links 4M3 und Einstellungen, in der geometrischen Mitte den Download, rechts Vollbild und Teilen. Nicht unterstützte Aktionen weglassen, ohne andere Grundpositionen willkürlich zu verschieben. Der Download startet erst nach dem erklärenden Dialog und Bestätigung.
- Zeige oben Brotkrümel und die Hilfe `?`. Während der Partie stehen „Beenden“ und „Verlauf“ oben links in der festen Leiste. Bei „Schlag mich nicht“ stehen Spielername und -farbe ohne Doppelanzeige fest über den Würfeln; die feste Würfelreihe zeigt von links nach rechts Schütteln, Würfel und Würfeln. Bei einer gewählten Figur übernimmt „Bestätigen“ rechts den Platz von „Würfeln“. Würfelbereich und untere Leiste bleiben beim Scrollen sichtbar. Biete die Figurenauswahl direkt neben dem Spielernamen an; bei nur einem legalen Zug markiere die Figur, ohne den Zug auszuführen. Das markierte Zielfeld und „Bestätigen“ müssen bewusst ausgelöst werden. Reserviere ihre tatsächliche Höhe im Scrollbereich, damit auch die letzten Zug- und QR-Knöpfe frei erreichbar bleiben. Hilfe und andere Dialoge haben ein festes `×` oben rechts, schließen auch mit Escape, scrollen nur innen und geben den Fokus an den Auslöser zurück.
- Halte die Oberfläche auch bei 320 px Breite gut bedienbar: keine horizontale Bildlaufleiste, ausreichend große Tippflächen und klare Fokusmarkierungen. Kennzeichne den aktiven Spieler durch Text oder Symbol zusätzlich zur Farbe. Biete bei Gesten auch sichtbare Knöpfe und eine Standardansicht an. Ziehen oder Zoomen darf keinen Spielzug auslösen.
- Für Ansichtsknöpfe ist die [Würfelansicht von Vier4m3](https://github.com/4m3projects/vier4m3/blob/main/spiel.html) die Vorlage. Setze die Steuerung außerhalb und direkt unter das Brett: links, hoch, Haus, runter, rechts. In 2D stehen gerade Pfeile für Verschieben; in 3D stehen gebogene Pfeile links/rechts fürs Drehen und Pfeile hoch/runter fürs Neigen. Verwende das gleiche Haus-SVG für die Standardansicht. Die Zoomgruppe steht darunter in der Reihenfolge Minus, Prozentanzeige bzw. 100%-Reset, Plus. Spielaktionen gehören nicht in diese Gruppe.
- Wiederholbare Knöpfe verhalten sich einheitlich: Ein kurzer Klick oder Tipp ist genau ein Schritt. Nach einer kurzen Haltezeit wiederholt ein langer Druck den Schritt, bis er losgelassen oder abgebrochen wird. Stoppe auch bei Fokusverlust oder versteckter Seite. Nach einem langen Druck darf der nachfolgende Klick keinen weiteren Schritt auslösen. Bestätigung, Zurücksetzen und Spielzüge werden nie automatisch wiederholt.
- Beim Vollbild bleibt oben rechts neben der Hilfe ein eindeutiger Knopf zum Beenden. Tastatur und Browser-Vollbildereignisse müssen den sichtbaren Zustand korrekt widerspiegeln.
- Biete jedes Spiel auf Deutsch und Englisch an. Platziere die Sprachwahl neben der Hilfe und übersetze auch Statusmeldungen, Spielregeln, Dialoge sowie Titel und zugängliche Namen der Bedienelemente. Die Sprachwahl darf keine Partie neu starten oder Zugcodes ändern. Beide Sprachen müssen im Offline-Download funktionieren; lade die jeweilige Hilfe online erst beim Öffnen.
- Wenn ein Spiel würfelt, bleibt das Ergebnis nach der Animation gut lesbar, bis ein neuer Wurf kommt. Ton ist abschaltbar; respektiere den Wunsch nach reduzierter Bewegung. Schreibe Zahlenbereiche aus, etwa „1 bis 6“, statt nur „W6“.

## Geschwindigkeit, Offline und mehrere Geräte

- Halte den ersten Spielstart frei von optionalen Netzwerk-Anfragen. Bündle beim Pages-Build die zum Spielen nötigen Dateien; lade QR-Funktionen und Hilfe erst bei Bedarf. Die Offline-Datei enthält nur das gewählte Spiel und funktioniert unter `file:` für lokales Spielen und gegen den Computer ohne Netz.
- Verwendet ein Spiel mehrere Geräte, verwende persönliche Einladungen und überprüfbare Zugcodes für QR und Messenger. Prüfe Spielerrolle, Reihenfolge und Übereinstimmung des Spielstands; doppelte oder falsche Codes ändern nichts. Bewahre laufende Partien beim Neuladen im selben Tab. Kündige keinen Spielserver oder Live-Sync an, wenn nur Codes getauscht werden. Kamera und QR-Bilder bleiben auf dem Gerät.
- Spielfiguren sind optional und nur in der Online-Ausgabe auswählbar. Nutze klein optimierte vorhandene Teamgrafiken, lade sie erst beim Öffnen einer Galerie-Kategorie oder bei Auswahl und speichere in Einladungen nur feste Figuren-IDs. Neue Motive ergänze über den [Figurenkatalog](assets/figures/README.md). Kategorie und Figurentyp (männlich, weiblich oder ohne Zuordnung) bleiben getrennte Metadaten; Berufs-Paare teilen eine Kategorie. „Nur Farbe“ bleibt im festen Kopf des Figurendialogs. Der Figurenname bleibt ein Vorschlag; überschreibe niemals einen eigenen Spielernamen. Farben und Figurennummern bleiben erhalten; Bilder gehören nicht in die Offline-Datei und beeinflussen keine Zugcodes.
- Eigene Spielerprofile sind optionale lokale Vorgaben für Platz 1, keine Konten. Partiedaten bleiben vor dem Start editierbar. Ein Profil-QR enthält nur Spielname und feste Figuren-ID; unterscheide ihn von Einladungen und Zugcodes. Zeige vor dem Übernehmen den Zielplatz und eine Vorschau; übernimm weder die Farbe noch ändere das gespeicherte eigene Profil durch einen Scan.
- Verwende vorhandene gemeinsame Bausteine, wenn sie passen. Füge keine externen Dienste oder Tracking hinzu, nur um eine lokale Spielfunktion anzubieten.

## Vor der Veröffentlichung prüfen

- Teste Spielregeln getrennt von der Oberfläche. Prüfe den tatsächlichen Einstieg auf schmalem Handy und Desktop, mit Tastatur, Neu laden und zugesetzter Netzverzögerung. Prüfe den Download unter `file:`, 2D/3D ohne Zustandsänderung und bei Mehrgerätepartien gültige, doppelte und falsche QR- und Textcodes in getrennten Browser-Kontexten.
- Halte Hilfe und Beschriftungen im selben Pull Request aktuell. Verwende für Tests und Screenshots neutrale Namen und keine echten Einladungslinks. Dokumentiere, was geprüft wurde und was nicht. Veröffentliche erst mit Freigabe und prüfe anschließend die öffentliche Spielseite.


## Spielstände und Speicherverwaltung

- Die Speicherverwaltung gehört in die Einstellungen des Katalogs, nicht in jedes Spiel als separate Ablage. Verlinke sie bei Bedarf aus den Einstellungen eines Spiels.
- Alle Projekte unter derselben 4M3-Adresse können die gemeinsame IndexedDB `4m3-game-saves` verwenden. Der Schlüssel lautet `[project, game, id]`: feste Repository- und Spiel-Kürzel, eindeutige Partie-ID (bei Mehrgerätepartien zusätzlich getrennt nach Spielerplatz). Keine fremden Browserdaten, Bilder, Konten oder Einstellungen in dieser Datenbank ablegen. Andere Domains und HTML-Dateien unter `file:` teilen diese Datenbank nicht.
- Neue Spiele registrieren einen Format-Adapter mit Versionsprüfung, Fortsetzen-Link und verständlichem Namen. Dokumentation und Dateiformat stehen in [Spielstände](docs/spielstaende.md). Beim Import niemals vorhandene Partien überschreiben. Nur angeschlossene Projekte verwalten; laufende und als wichtig markierte Partien nicht automatisch löschen.

## Gemeinsames Spielerprofil

- Bevor du das Profil änderst oder ein Spiel anschließt, lies den [zentralen 4M3-Profilstandard](https://github.com/4m3projects/4m3projects.github.io/blob/main/docs/4m3-projektstandard.md#7-gemeinsames-spielerprofil). Dieses Repository liefert den gemeinsamen Editor unter `spielerprofil.html` sowie denselben Editor im Spiel. Namen und Figuren bleiben lokal. Keine eigenen parallelen Profile anlegen.
- `Schlag mich nicht` übernimmt beim ersten Öffnen ein bestehendes Profil aus `4m3-schlag-profile-v1` in den gemeinsamen Schlüssel. Speichere auch ein geleertes Profil explizit, damit Altwerte nicht erneut auftauchen. Die Offline-Ausgabe verfährt getrennt. Profil-QR und Partielinks nicht mit der gespeicherten Browser-Voreinstellung verwechseln.
