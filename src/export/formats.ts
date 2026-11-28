/** Satzvorlagen für DOCX und PDF */
export type LayoutId = 'standard' | 'normseite' | 'paperback'

export interface Layout {
  id: LayoutId
  name: string
  description: string
  /** Seitengröße in mm */
  page: [number, number]
  /** Ränder in mm: oben, rechts, unten, links */
  margin: [number, number, number, number]
  font: string
  cssFont: string
  /** Schriftgröße in pt */
  size: number
  /** Zeilenhöhe als Faktor */
  line: number
  justify: boolean
  /** Erstzeileneinzug in mm */
  indent: number
  header: boolean
}

export const LAYOUTS: Layout[] = [
  {
    id: 'standard',
    name: 'Standard (A4)',
    description: 'Gut lesbares Dokument zum Teilen, Ausdrucken oder Gegenlesen.',
    page: [210, 297],
    margin: [25, 25, 25, 25],
    font: 'Georgia',
    cssFont: "Georgia, 'Times New Roman', serif",
    size: 12,
    line: 1.4,
    justify: false,
    indent: 6,
    header: false,
  },
  {
    id: 'normseite',
    name: 'Normseite (für Verlage & Agenturen)',
    description: 'Courier 12 pt, 1,5-zeilig, ca. 30 Zeilen à 60 Anschläge, mit Kopfzeile und Seitenzahl.',
    page: [210, 297],
    margin: [25, 33, 25, 25],
    font: 'Courier New',
    cssFont: "'Courier New', Courier, monospace",
    size: 12,
    line: 1.5,
    justify: false,
    indent: 5,
    header: true,
  },
  {
    id: 'paperback',
    name: 'Taschenbuch (12 × 19 cm)',
    description: 'Buchsatz im Blocksatz mit Einzügen – z. B. für Selfpublishing-Druck.',
    page: [120, 190],
    margin: [15, 14, 18, 16],
    font: 'Garamond',
    cssFont: "Garamond, 'EB Garamond', 'Iowan Old Style', Georgia, serif",
    size: 10.5,
    line: 1.3,
    justify: true,
    indent: 4,
    header: false,
  },
]

export const getLayout = (id: LayoutId) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0]
