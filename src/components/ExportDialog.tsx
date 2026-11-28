import { useState } from 'react'
import type { BinderNode, Project } from '../types'
import { NODE_ICONS } from '../types'
import { childrenOf } from '../tree'
import { loadAllContents, updateNodes } from '../data'
import { flushAllEditors } from '../editor/bus'
import { buildBook, toMarkdown, toText, type Book, type CompileOptions, type HeadingStyle } from '../export/book'
import { LAYOUTS, getLayout, type LayoutId } from '../export/formats'
import { downloadBlob, safeFilename } from '../download'
import Modal from './Modal'
import PrintPreview from './PrintPreview'

type Format = 'docx' | 'epub' | 'pdf' | 'md' | 'txt'

interface Props {
  uid: string
  project: Project
  nodes: BinderNode[]
  author: string
  onClose: () => void
}

const FORMATS: [Format, string, string][] = [
  ['docx', 'Word (DOCX)', 'Zum Weiterbearbeiten, für Lektorat, Verlage und Agenturen'],
  ['pdf', 'PDF', 'Zum Lesen, Teilen und Drucken'],
  ['epub', 'E-Book (EPUB)', 'Für E-Reader, Apple Books, Tolino, Kindle (über „Send to Kindle“)'],
  ['md', 'Markdown', 'Reiner Text mit Formatierungszeichen'],
  ['txt', 'Text', 'Nur der reine Text'],
]

export default function ExportDialog({ uid, project, nodes, author, onClose }: Props) {
  const key = `export-${project.id}`
  const roots = childrenOf(nodes, null).filter((n) => n.type === 'folder')
  const manuscript = roots.find((n) => n.title === 'Manuskript') ?? roots[0]
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}')
    } catch {
      return {}
    }
  })()
  const [format, setFormat] = useState<Format>(saved.format ?? 'docx')
  const [layoutId, setLayoutId] = useState<LayoutId>(saved.layoutId ?? 'standard')
  const [o, setO] = useState<CompileOptions>({
    title: project.title,
    subtitle: '',
    author,
    sourceId: manuscript?.id ?? null,
    headingStyle: 'title',
    sceneTitles: false,
    separator: '⁂',
    titlePage: true,
    ...saved.options,
  })
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<Book | null>(null)
  const set = (p: Partial<CompileOptions>) => setO({ ...o, ...p })

  // Eintragsliste mit Häkchen „im Export“
  const rows: { n: BinderNode; depth: number }[] = []
  const walk = (pid: string | null, depth: number) => {
    for (const n of childrenOf(nodes, pid)) {
      if (n.type !== 'folder' && n.type !== 'text') continue
      rows.push({ n, depth })
      walk(n.id, depth + 1)
    }
  }
  walk(o.sourceId, 0)

  const run = async () => {
    setBusy(true)
    try {
      localStorage.setItem(key, JSON.stringify({ format, layoutId, options: { ...o, title: undefined } }))
    } catch {
      /* egal */
    }
    try {
      flushAllEditors()
      const all = await loadAllContents(uid, project.id)
      const book = buildBook(nodes, new Map([...all].map(([k, v]) => [k, v.html])), o)
      const name = safeFilename(o.title)
      const layout = getLayout(layoutId)
      if (format === 'pdf') setPreview(book)
      else if (format === 'docx') {
        const { toDocx } = await import('../export/docx')
        downloadBlob(await toDocx(book, o, layout), `${name}.docx`)
      } else if (format === 'epub') {
        const { toEpub } = await import('../export/epub')
        downloadBlob(await toEpub(book, o), `${name}.epub`)
      } else if (format === 'md') {
        downloadBlob(new Blob([toMarkdown(book, o)], { type: 'text/markdown' }), `${name}.md`)
      } else {
        downloadBlob(new Blob([toText(book, o)], { type: 'text/plain' }), `${name}.txt`)
      }
    } catch (e) {
      console.error(e)
      alert('Export fehlgeschlagen: ' + (e as Error).message)
    }
    setBusy(false)
  }

  if (preview) return <PrintPreview book={preview} options={o} layout={getLayout(layoutId)} onClose={() => setPreview(null)} />

  const layoutRelevant = format === 'docx' || format === 'pdf'

  return (
    <Modal title="Exportieren" onClose={onClose} wide>
      <div className="export">
        <div className="export-col">
          <p className="field-label">Format</p>
          <div className="format-list">
            {FORMATS.map(([f, name, desc]) => (
              <button key={f} className={`template-card${format === f ? ' active' : ''}`} onClick={() => setFormat(f)}>
                <strong>{name}</strong>
                <span className="muted small-text">{desc}</span>
              </button>
            ))}
          </div>
          {layoutRelevant && (
            <>
              <p className="field-label">Satzvorlage</p>
              <div className="format-list">
                {LAYOUTS.map((l) => (
                  <button key={l.id} className={`template-card${layoutId === l.id ? ' active' : ''}`} onClick={() => setLayoutId(l.id)}>
                    <strong>{l.name}</strong>
                    <span className="muted small-text">{l.description}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="export-col">
          <label className="field">
            <span>Titel</span>
            <input value={o.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="field">
            <span>Untertitel</span>
            <input value={o.subtitle} placeholder="z. B. Roman" onChange={(e) => set({ subtitle: e.target.value })} />
          </label>
          <label className="field">
            <span>Autor:in</span>
            <input value={o.author} onChange={(e) => set({ author: e.target.value })} />
          </label>
          <label className="field">
            <span>Inhalt aus Ordner</span>
            <select value={o.sourceId ?? ''} onChange={(e) => set({ sourceId: e.target.value || null })}>
              {roots.map((r) => (
                <option key={r.id} value={r.id}>
                  📁 {r.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Kapitelüberschriften (Ordner = Kapitel)</span>
            <select value={o.headingStyle} onChange={(e) => set({ headingStyle: e.target.value as HeadingStyle })}>
              <option value="title">Ordnertitel</option>
              <option value="numbered">„Kapitel 1“ + Ordnertitel</option>
              <option value="number">Nur Nummer</option>
              <option value="none">Keine</option>
            </select>
          </label>
          <label className="field">
            <span>Trenner zwischen Szenen</span>
            <select value={o.separator} onChange={(e) => set({ separator: e.target.value })}>
              <option value="⁂">⁂</option>
              <option value="* * *">* * *</option>
              <option value="#">#</option>
              <option value="">(Leerzeile)</option>
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={o.titlePage} onChange={(e) => set({ titlePage: e.target.checked })} /> Titelseite
          </label>
          <label className="check">
            <input type="checkbox" checked={o.sceneTitles} onChange={(e) => set({ sceneTitles: e.target.checked })} />{' '}
            Szenentitel als Zwischenüberschriften
          </label>

          <details className="export-include">
            <summary>Was kommt in den Export? ({rows.filter((r) => !r.n.noExport).length} von {rows.length})</summary>
            <ul>
              {rows.map(({ n, depth }) => (
                <li key={n.id} style={{ paddingLeft: depth * 16 }}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!n.noExport}
                      onChange={(e) => updateNodes(uid, project.id, [{ id: n.id, data: { noExport: !e.target.checked } }])}
                    />{' '}
                    {NODE_ICONS[n.type]} {n.title}
                  </label>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
      <p className="muted small-text">Kommentare, Synopsen und Notizen werden nicht exportiert.</p>
      <div className="modal-actions">
        <button onClick={onClose}>Abbrechen</button>
        <button className="primary" onClick={run} disabled={busy || !o.sourceId}>
          {busy ? 'Erstelle …' : format === 'pdf' ? 'Vorschau öffnen' : 'Exportieren'}
        </button>
      </div>
    </Modal>
  )
}
