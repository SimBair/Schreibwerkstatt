# ✒️ Schreibwerkstatt

Eine Schreib-App im Stil von Reedsy und Scrivener. Sie läuft als installierbare
Web-App (PWA) auf iPad und PC, funktioniert offline und synchronisiert über Firebase.

## Funktionen

**Schreiben**
- Editor mit Formatierung, Szenentrennern und deutschen Anführungszeichen „…“; speichert automatisch
- Fokus-Modus (◎), Schreibmaschinen-Modus (⌨), Themes Hell/Sepia/Dunkel, Schriftart, -größe und Zeilenbreite (⋯ → Darstellung)
- Inline-Kommentare (💬) als Randnotizen
- Schreib-Sprints (⏱) mit Ergebnis und Verlauf
- Tagesziel, Statistik, Schreibserie und Prognose; Normseiten und Lesezeit

**Planen & Strukturieren**
- Binder mit Ordnern, Szenen, Figuren, Orten, Gegenständen, Organisationen und Begriffen; Drag & Drop, Papierkorb
- Pinnwand, Outliner und Lesemodus („Scrivenings“) für jeden Ordner
- Status, farbige Labels, POV-Figur und Zeitpunkt je Szene
- Zeitleiste nach Handlungssträngen (Labels) oder POV
- Plot-Vorlagen für neue Projekte: Drei-Akt-Struktur, Heldenreise, Save the Cat, Sieben-Punkte-Struktur, Kurzgeschichte
- Bögen mit Vorlagenfeldern und Bild, dazu „Erwähnt in“ (sucht Name und andere Namen in allen Szenen)
- Geteilte Ansicht: zweiter Text, Bogen oder Ordner neben dem Editor

**Überarbeiten**
- Stil-Prüfung: Füllwörter, lange Sätze, Wortwiederholungen, mögliches Passiv
- Projektweites Suchen & Ersetzen (vorher wird automatisch ein Schnappschuss angelegt)
- Schnappschüsse mit Wortvergleich; automatisch einmal täglich vor der ersten Änderung

**Export & Sicherheit**
- Export als DOCX, PDF (über die Druckansicht), EPUB, Markdown und Text
- Satzvorlagen: Standard (A4), Normseite, Taschenbuch (12 × 19 cm)
- Backup als JSON-Datei und Wiederherstellen als neues Projekt
- Offline-Betrieb mit automatischer Synchronisation über Firebase

## Entwicklung

```bash
npm install
npm run dev      # Entwicklungsserver
npm run build    # Produktions-Build nach dist/
```

## Datenmodell (Firestore)

```
users/{uid}/projects/{projectId}                    Projekt-Metadaten
users/{uid}/projects/{projectId}/nodes/{nodeId}     Binder-Einträge (Ordner/Texte)
users/{uid}/projects/{projectId}/contents/{nodeId}  Inhalt (HTML, Bogenfelder, Bild)
users/{uid}/projects/{projectId}/snapshots/{id}     Schnappschüsse
users/{uid}/projects/{projectId}/days/{JJJJ-MM-TT}  geschriebene Wörter pro Tag
```

Darstellungs-Einstellungen und Sprint-Verlauf liegen pro Gerät im `localStorage`.

Die Sicherheitsregeln stehen in `firestore.rules`.

## Deployment

Jeder Push auf `main` baut die App und veröffentlicht sie über GitHub Actions auf GitHub Pages.
Alternativ geht es mit Firebase Hosting: `npx firebase-tools deploy`.
