export interface Label {
  id: string
  name: string
  color: string
}

export interface Project {
  id: string
  title: string
  wordGoal: number
  dailyGoal?: number
  labels?: Label[]
  createdAt: number
  updatedAt: number
}

export type NodeType = 'folder' | 'text' | 'character' | 'place' | 'item' | 'group' | 'term'
export type SheetType = Exclude<NodeType, 'folder' | 'text'>
export const isSheet = (t: NodeType): t is SheetType => t !== 'folder' && t !== 'text'

export interface BinderNode {
  id: string
  type: NodeType
  title: string
  parentId: string | null
  order: number
  synopsis: string
  wordCount: number
  trashed: boolean
  updatedAt: number
  status?: string
  label?: string
  /** ID einer Figur (Node vom Typ 'character') */
  pov?: string
  /** Zeitpunkt in der Geschichte – frei, z. B. „1912-04-14“ oder „Tag 3, abends“ */
  storyDate?: string
  /** nicht in den Export übernehmen */
  noExport?: boolean
}

export interface ContentDoc {
  html: string
  fields?: Record<string, string>
  /** kleines Bild als data:-URL (JPEG, verkleinert) */
  image?: string
}

export interface Snapshot {
  id: string
  nodeId: string
  title: string
  html: string
  wordCount: number
  createdAt: number
  /** automatisch angelegt (täglich vor der ersten Änderung) */
  auto?: boolean
}

export interface DayStat {
  /** Datum im Format JJJJ-MM-TT */
  id: string
  words: number
}

export const STATUSES = ['Idee', 'Entwurf', 'Erste Fassung', 'Überarbeitet', 'Fertig']

export const DEFAULT_LABELS: Label[] = [
  { id: 'main', name: 'Haupthandlung', color: '#c0504d' },
  { id: 'sub', name: 'Nebenhandlung', color: '#4f81bd' },
  { id: 'back', name: 'Rückblende', color: '#7a9a3a' },
  { id: 'idea', name: 'Idee', color: '#e08a2c' },
]

export const NODE_ICONS: Record<NodeType, string> = {
  folder: '📁',
  text: '📄',
  character: '👤',
  place: '📍',
  item: '🗝️',
  group: '🏛️',
  term: '📖',
}

export const NODE_TYPE_NAMES: Record<NodeType, string> = {
  folder: 'Ordner',
  text: 'Szene',
  character: 'Figur',
  place: 'Ort',
  item: 'Gegenstand',
  group: 'Organisation',
  term: 'Begriff',
}

/** In welchen Ordner neue Einträge eines Typs automatisch einsortiert werden */
export const HOME_FOLDER: Partial<Record<NodeType, string>> = {
  character: 'Figuren',
  place: 'Orte',
  item: 'Weltenbau',
  group: 'Weltenbau',
  term: 'Weltenbau',
}

export const NODE_DEFAULT_TITLES: Record<NodeType, string> = {
  folder: 'Neuer Ordner',
  text: 'Neue Szene',
  character: 'Neue Figur',
  place: 'Neuer Ort',
  item: 'Neuer Gegenstand',
  group: 'Neue Organisation',
  term: 'Neuer Begriff',
}

/** Lokales Datum als JJJJ-MM-TT */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
