import { useEffect, useRef, useState } from 'react'
import type { BinderNode } from '../types'
import { NODE_ICONS, isSheet, type SheetType } from '../types'
import { loadAllContents, loadContent, saveSheet, updateNodes } from '../data'

interface Props {
  uid: string
  pid: string
  node: BinderNode
  nodes: BinderNode[]
  onOpen: (id: string) => void
}

type Field = { key: string; label: string; long?: boolean; placeholder?: string }

const ALIASES: Field = {
  key: 'aliases',
  label: 'Andere Namen',
  placeholder: 'Spitznamen, Abkürzungen … durch Komma getrennt (für „Erwähnt in“)',
}

export const SHEET_TEMPLATES: Record<SheetType, Field[]> = {
  character: [
    { key: 'role', label: 'Rolle', placeholder: 'Protagonistin, Antagonist, Mentor …' },
    { key: 'age', label: 'Alter' },
    ALIASES,
    { key: 'looks', label: 'Aussehen', long: true },
    { key: 'personality', label: 'Persönlichkeit', long: true },
    { key: 'goal', label: 'Ziel & Motivation', long: true, placeholder: 'Was will die Figur – und warum?' },
    { key: 'conflict', label: 'Innerer Konflikt', long: true, placeholder: 'Angst, Lüge, Wunde …' },
    { key: 'backstory', label: 'Hintergrund', long: true },
    { key: 'arc', label: 'Entwicklung (Figurenbogen)', long: true },
    { key: 'relations', label: 'Beziehungen', long: true },
    { key: 'voice', label: 'Sprechweise & Eigenheiten', long: true },
    { key: 'notes', label: 'Notizen', long: true },
  ],
  place: [
    { key: 'kind', label: 'Art des Ortes', placeholder: 'Stadt, Haus, Wald, Raumschiff …' },
    { key: 'location', label: 'Lage' },
    ALIASES,
    { key: 'description', label: 'Beschreibung', long: true },
    { key: 'senses', label: 'Sinneseindrücke', long: true, placeholder: 'Geräusche, Gerüche, Licht, Temperatur …' },
    { key: 'mood', label: 'Atmosphäre', long: true },
    { key: 'meaning', label: 'Bedeutung für die Geschichte', long: true },
    { key: 'notes', label: 'Notizen', long: true },
  ],
  item: [
    { key: 'kind', label: 'Art', placeholder: 'Waffe, Artefakt, Brief, Fahrzeug …' },
    { key: 'owner', label: 'Besitzer:in' },
    ALIASES,
    { key: 'looks', label: 'Aussehen', long: true },
    { key: 'origin', label: 'Herkunft', long: true },
    { key: 'function', label: 'Fähigkeiten & Funktion', long: true },
    { key: 'meaning', label: 'Bedeutung für die Geschichte', long: true },
    { key: 'notes', label: 'Notizen', long: true },
  ],
  group: [
    { key: 'kind', label: 'Art', placeholder: 'Familie, Orden, Firma, Staat, Bande …' },
    { key: 'leader', label: 'Anführung' },
    ALIASES,
    { key: 'members', label: 'Mitglieder', long: true },
    { key: 'goals', label: 'Ziele', long: true },
    { key: 'values', label: 'Werte & Regeln', long: true },
    { key: 'history', label: 'Geschichte', long: true },
    { key: 'relations', label: 'Beziehungen zu anderen', long: true },
    { key: 'notes', label: 'Notizen', long: true },
  ],
  term: [
    { key: 'category', label: 'Kategorie', placeholder: 'Magie, Technik, Kultur, Sprache …' },
    ALIASES,
    { key: 'definition', label: 'Definition', long: true },
    { key: 'rules', label: 'Regeln & Grenzen', long: true },
    { key: 'origin', label: 'Herkunft', long: true },
    { key: 'examples', label: 'Beispiele', long: true },
    { key: 'notes', label: 'Notizen', long: true },
  ],
}

const NAME_PLACEHOLDER: Record<SheetType, string> = {
  character: 'Name',
  place: 'Name des Ortes',
  item: 'Name des Gegenstands',
  group: 'Name der Organisation',
  term: 'Begriff',
}

/** Bild verkleinern und als JPEG-data:-URL zurückgeben (passt bequem in Firestore) */
async function resizeImage(file: File, max = 600): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale)
    c.height = Math.round(img.height * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Figuren- bzw. Ortsbogen */
export default function SheetEditor({ uid, pid, node, nodes, onOpen }: Props) {
  const kind = (isSheet(node.type) ? node.type : 'character') as SheetType
  const template = SHEET_TEMPLATES[kind]
  const [mentions, setMentions] = useState<{ node: BinderNode; count: number }[] | null>(null)
  const [fields, setFields] = useState<Record<string, string> | null>(null)
  const [image, setImage] = useState<string>('')
  const fileRef = useRef<HTMLInputElement>(null)
  const latest = useRef<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    setFields(null)
    loadContent(uid, pid, node.id).then((c) => {
      if (cancelled) return
      latest.current = c.fields ?? {}
      setFields(c.fields ?? {})
      setImage(c.image ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [uid, pid, node.id])

  // „Erwähnt in“: Szenen, in denen Name oder ein anderer Name vorkommt
  const aliasKey = fields?.aliases ?? ''
  useEffect(() => {
    let cancelled = false
    const names = [node.title, ...aliasKey.split(',')].map((n) => n.trim()).filter((n) => n.length >= 2)
    if (!names.length) return
    const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(${esc.join('|')})(?![\\p{L}\\p{N}])`, 'giu')
    loadAllContents(uid, pid).then((all) => {
      if (cancelled) return
      const out: { node: BinderNode; count: number }[] = []
      for (const n of nodes) {
        if (n.type !== 'text' || n.trashed) continue
        const html = all.get(n.id)?.html
        if (!html) continue
        const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
        const count = text.match(re)?.length ?? 0
        if (count) out.push({ node: n, count })
      }
      setMentions(out)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, pid, node.id, node.title, aliasKey])

  const saveField = (key: string, value: string) => {
    if ((latest.current[key] ?? '') === value) return
    latest.current = { ...latest.current, [key]: value }
    saveSheet(uid, pid, node.id, { fields: latest.current })
    if (key === 'aliases') setFields(latest.current)
  }

  const pickImage = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = await resizeImage(f)
      setImage(data)
      saveSheet(uid, pid, node.id, { image: data })
    } catch {
      alert('Das Bild konnte nicht gelesen werden.')
    }
  }

  const povScenes =
    kind === 'character' ? nodes.filter((n) => n.pov === node.id && !n.trashed && n.type === 'text') : []

  return (
    <div className="sheet-wrap">
      <div className="sheet">
        <div className="sheet-top">
          <div className="sheet-image" onClick={() => fileRef.current?.click()} title="Bild wählen">
            {image ? <img src={image} alt="" /> : <span>{NODE_ICONS[node.type]}<br />Bild wählen</span>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              pickImage(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <div className="sheet-head">
            <input
              className="doc-title"
              key={node.id + node.title}
              defaultValue={node.title}
              placeholder={NAME_PLACEHOLDER[kind]}
              onBlur={(e) => {
                const t = e.target.value.trim()
                if (t && t !== node.title) updateNodes(uid, pid, [{ id: node.id, data: { title: t } }])
              }}
            />
            <textarea
              key={'syn-' + node.id}
              className="sheet-summary"
              placeholder="Kurzbeschreibung in einem Satz (erscheint auf der Pinnwand)"
              defaultValue={node.synopsis}
              onBlur={(e) => {
                if (e.target.value !== node.synopsis)
                  updateNodes(uid, pid, [{ id: node.id, data: { synopsis: e.target.value } }])
              }}
            />
            {image && (
              <button
                className="link danger"
                onClick={() => {
                  setImage('')
                  saveSheet(uid, pid, node.id, { image: null })
                }}
              >
                Bild entfernen
              </button>
            )}
          </div>
        </div>

        {fields === null ? (
          <p className="muted">Lade …</p>
        ) : (
          <div className="sheet-fields" key={node.id}>
            {template.map((f) => (
              <label key={f.key} className={f.long ? 'long' : ''}>
                <span>{f.label}</span>
                {f.long ? (
                  <textarea
                    defaultValue={fields[f.key] ?? ''}
                    placeholder={f.placeholder}
                    rows={3}
                    onBlur={(e) => saveField(f.key, e.target.value)}
                  />
                ) : (
                  <input
                    defaultValue={fields[f.key] ?? ''}
                    placeholder={f.placeholder}
                    onBlur={(e) => saveField(f.key, e.target.value)}
                  />
                )}
              </label>
            ))}
          </div>
        )}

        <div className="sheet-scenes">
          <h3>Erwähnt in</h3>
          {mentions === null ? (
            <p className="muted small-text">Suche …</p>
          ) : mentions.length === 0 ? (
            <p className="muted small-text">
              Noch in keiner Szene erwähnt. Gesucht wird nach dem Namen und den „anderen Namen“.
            </p>
          ) : (
            <ul>
              {mentions.map((m) => (
                <li key={m.node.id}>
                  <button className="link" onClick={() => onOpen(m.node.id)}>
                    📄 {m.node.title}
                  </button>{' '}
                  <span className="muted small-text">{m.count}×</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {kind === 'character' && (
          <div className="sheet-scenes">
            <h3>Szenen aus Sicht dieser Figur (POV)</h3>
            {povScenes.length === 0 ? (
              <p className="muted small-text">
                Noch keine. Den POV einer Szene legst du in den „Details“ der Szene oder im Outliner fest.
              </p>
            ) : (
              <ul>
                {povScenes.map((s) => (
                  <li key={s.id}>
                    <button className="link" onClick={() => onOpen(s.id)}>
                      📄 {s.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
