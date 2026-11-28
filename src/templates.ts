import type { NodeType } from './types'

export interface TNode {
  title: string
  type?: NodeType
  synopsis?: string
  children?: TNode[]
}

export interface ProjectTemplate {
  id: string
  name: string
  description: string
  /** Inhalt des Ordners „Manuskript“ */
  manuscript: TNode[]
}

const scene = (title: string, synopsis: string): TNode => ({ title, synopsis, type: 'text' })
const act = (title: string, children: TNode[]): TNode => ({ title, type: 'folder', children })

export const TEMPLATES: ProjectTemplate[] = [
  {
    id: 'blank',
    name: 'Leer',
    description: 'Ein Kapitel mit einer Szene – du baust die Struktur selbst.',
    manuscript: [act('Kapitel 1', [scene('Szene 1', '')])],
  },
  {
    id: 'three-act',
    name: 'Drei-Akt-Struktur',
    description: 'Der Klassiker: Exposition, Konfrontation, Auflösung – mit den wichtigsten Wendepunkten.',
    manuscript: [
      act('Akt 1 – Exposition', [
        scene('Ausgangssituation', 'Die Hauptfigur in ihrem Alltag. Was fehlt ihr, was will sie?'),
        scene('Auslösendes Ereignis', 'Etwas bringt die gewohnte Welt ins Wanken.'),
        scene('Erster Wendepunkt', 'Die Hauptfigur trifft eine Entscheidung – es gibt kein Zurück.'),
      ]),
      act('Akt 2 – Konfrontation', [
        scene('Steigende Handlung', 'Hindernisse, Verbündete, Gegner. Der Druck wächst.'),
        scene('Mittelpunkt', 'Eine Enthüllung oder ein Sieg ändert die Richtung der Geschichte.'),
        scene('Zuspitzung', 'Die Gegenkräfte schlagen zurück, die Lage verschärft sich.'),
        scene('Zweiter Wendepunkt / Tiefpunkt', 'Alles scheint verloren. Die Hauptfigur muss sich neu ausrichten.'),
      ]),
      act('Akt 3 – Auflösung', [
        scene('Höhepunkt', 'Die entscheidende Konfrontation.'),
        scene('Auflösung', 'Die neue Normalität. Was hat sich verändert?'),
      ]),
    ],
  },
  {
    id: 'heros-journey',
    name: 'Heldenreise',
    description: 'Die zwölf Stationen der Heldenreise nach Campbell und Vogler.',
    manuscript: [
      act('Aufbruch', [
        scene('Die gewohnte Welt', 'Die Heldin/der Held im Alltag – mit einem Mangel oder Wunsch.'),
        scene('Der Ruf des Abenteuers', 'Ein Ereignis, eine Botschaft, eine Herausforderung.'),
        scene('Die Weigerung', 'Zweifel, Angst, Pflichten halten zurück.'),
        scene('Begegnung mit dem Mentor', 'Rat, Ausrüstung oder Mut von einer erfahrenen Figur.'),
        scene('Überschreiten der ersten Schwelle', 'Der Schritt in die unbekannte Welt.'),
      ]),
      act('Initiation', [
        scene('Bewährungsproben, Verbündete, Feinde', 'Die Regeln der neuen Welt lernen.'),
        scene('Vordringen zur tiefsten Höhle', 'Annäherung an den gefährlichsten Ort, Vorbereitung.'),
        scene('Die entscheidende Prüfung', 'Die größte Krise – symbolischer Tod und Wiedergeburt.'),
        scene('Die Belohnung', 'Der Schatz, die Erkenntnis, die Versöhnung.'),
      ]),
      act('Rückkehr', [
        scene('Der Rückweg', 'Die Konsequenzen holen die Figur ein, Verfolgung.'),
        scene('Die Auferstehung', 'Letzte Prüfung – die Figur beweist, dass sie sich verwandelt hat.'),
        scene('Rückkehr mit dem Elixier', 'Heimkehr mit etwas, das die alte Welt verändert.'),
      ]),
    ],
  },
  {
    id: 'save-the-cat',
    name: 'Save the Cat (15 Beats)',
    description: 'Die Beat-Struktur nach Blake Snyder – sehr beliebt für Romane und Drehbücher.',
    manuscript: [
      act('Akt 1', [
        scene('Eröffnungsbild', 'Ein Schnappschuss der Hauptfigur und ihrer Welt vor der Veränderung. (≈ 1 %)'),
        scene('Das Thema wird benannt', 'Jemand spricht (oft nebenbei) aus, was die Figur lernen muss. (≈ 5 %)'),
        scene('Set-up', 'Alltag, Schwächen, Nebenfiguren, was auf dem Spiel steht. (1–10 %)'),
        scene('Katalysator', 'Das Ereignis, das alles in Gang setzt. (≈ 10 %)'),
        scene('Debatte', 'Soll ich? Kann ich? Die Figur zögert. (10–20 %)'),
      ]),
      act('Akt 2a', [
        scene('Übergang zu Akt 2', 'Die bewusste Entscheidung für die neue Welt. (≈ 20 %)'),
        scene('B-Geschichte', 'Eine neue Beziehung, die das Thema trägt. (≈ 22 %)'),
        scene('Spaß und Spiele', 'Das Versprechen der Prämisse wird eingelöst. (20–50 %)'),
        scene('Mittelpunkt', 'Falscher Sieg oder falsche Niederlage – der Einsatz steigt. (≈ 50 %)'),
      ]),
      act('Akt 2b', [
        scene('Die Bösen rücken näher', 'Äußerer Druck und innere Zweifel nehmen zu. (50–75 %)'),
        scene('Alles ist verloren', 'Der Tiefpunkt, oft mit einem „Hauch von Tod“. (≈ 75 %)'),
        scene('Die dunkle Nacht der Seele', 'Trauer, Verzweiflung – und dann die Erkenntnis. (75–80 %)'),
      ]),
      act('Akt 3', [
        scene('Übergang zu Akt 3', 'A- und B-Geschichte verbinden sich zur Lösung. (≈ 80 %)'),
        scene('Finale', 'Die Figur setzt das Gelernte um und stellt sich dem Konflikt. (80–99 %)'),
        scene('Schlussbild', 'Das Gegenstück zum Eröffnungsbild – zeigt die Veränderung. (≈ 100 %)'),
      ]),
    ],
  },
  {
    id: 'seven-point',
    name: 'Sieben-Punkte-Struktur',
    description: 'Vom Ende her geplant: Aufhänger, Wendepunkte, Druckpunkte, Auflösung (nach Dan Wells).',
    manuscript: [
      scene('Aufhänger', 'Der Ausgangszustand – das Gegenteil der Auflösung.'),
      scene('Erster Wendepunkt', 'Der Konflikt wird eingeführt, die Figur bricht auf.'),
      scene('Erster Druckpunkt', 'Der Gegner zeigt Stärke, die Figur muss handeln.'),
      scene('Mittelpunkt', 'Von der Reaktion zur Aktion: Die Figur nimmt ihr Schicksal in die Hand.'),
      scene('Zweiter Druckpunkt', 'Weiterer Schlag: Pläne scheitern, Verbündete fallen weg.'),
      scene('Zweiter Wendepunkt', 'Die letzte Zutat zur Lösung wird gefunden.'),
      scene('Auflösung', 'Der Höhepunkt – alles läuft hierauf zu.'),
    ],
  },
  {
    id: 'short-story',
    name: 'Kurzgeschichte',
    description: 'Schlank: Anfang, Mitte, Ende – ohne Kapitel.',
    manuscript: [
      scene('Anfang', 'Einstieg mitten ins Geschehen.'),
      scene('Mitte', 'Zuspitzung des Konflikts.'),
      scene('Ende', 'Wendung oder Pointe.'),
    ],
  },
]
