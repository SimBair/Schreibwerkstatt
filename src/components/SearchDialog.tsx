import { useRef, useState } from 'react'
import type { BinderNode, ContentDoc } from '../types'
import { NODE_ICONS } from '../types'
import { createSnapshot, loadAllContents, saveContentsBulk, updateNodes } from '../data'
import { contentReplaced, flushAllEditors } from '../editor/bus'
import { countWords } from '../textStats'
import Modal from './Modal'

interface Props {
  uid: string
  pid: string
  nodes: BinderNode[]
  onOpen: (id: string) => void
  onClose: () => void
}

type Where = 'Titel' | 'Synopsis' | 'Text' | 'Bogen'
interface Hit {
  node: BinderNode
  where: Where
  before: string
  match: string
  after: string
}

function buildRegex(q: string, caseSensitive: boolean, wholeWord: boolean) {
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const src = wholeWord ? `(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])` : esc
  return new RegExp(src, caseSensitive ? 'gu' : 'giu')
}

function htmlText(html: string) {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
}

/** Ersetzt nur in Textknoten – Formatierungen bleiben erhalten */
function replaceInHtml(html: string, re: RegExp, rep: string): { html: string; n: number } {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let n = 0
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  let t: Node | null
  while ((t = walker.nextNode())) {
    const v = t.nodeValue ?? ''
    const nv = v.replace(re, () => {
      n++
      return rep
    })
    if (nv !== v) t.nodeValue = nv
  }
  return { html: doc.body.innerHTML, n }
}

export default function SearchDialog({ uid, pid, nodes, onOpen, onClose }: Props) {
  const [q, setQ] = useState('')
  const [rep, setRep] = useState('')
  const [caseSensitive, setCase] = useState(false)
  const [wholeWord, setWhole] = useState(false)
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [busy, setBusy] = useState(false)
  const contents = useRef<Map<string, ContentDoc> | null>(null)

  const live = nodes.filter((n) => !n.trashed)

  const search = async () => {
    if (!q) return
    setBusy(true)
    flushAllEditors()
    contents.current = await loadAllContents(uid, pid)
    const re = buildRegex(q, caseSensitive, wholeWord)
    const out: Hit[] = []
    const scan = (node: BinderNode, where: Where, text: string) => {
      for (const m of text.matchAll(re)) {
        const i = m.index!
        out.push({
          node,
          where,
          before: text.slice(Math.max(0, i - 40), i),
          match: m[0],
          after: text.slice(i + m[0].length, i + m[0].length + 40),
        })
      }
    }
    for (const n of live) {
      scan(n, 'Titel', n.title)
      scan(n, 'Synopsis', n.synopsis ?? '')
      const c = contents.current.get(n.id)
      if (c?.html) scan(n, 'Text', htmlText(c.html))
      if (c?.fields) for (const v of Object.values(c.fields)) scan(n, 'Bogen', v)
    }
    setHits(out)
    setBusy(false)
  }

  const replaceAll = async () => {
    if (!hits?.length) return
    if (!confirm(`${hits.length} Treffer von „${q}“ durch „${rep}“ ersetzen?\n\nVon jeder geänderten Szene wird vorher ein Schnappschuss angelegt.`))
      return
    setBusy(true)
    flushAllEditors()
    const all = await loadAllContents(uid, pid)
    const re = buildRegex(q, caseSensitive, wholeWord)
    const nodeUpdates: { id: string; data: Partial<BinderNode> }[] = []
    const contentUpdates: { id: string; html?: string; fields?: Record<string, string>; wordCount?: number }[] = []
    let total = 0
    for (const n of live) {
      const data: Partial<BinderNode> = {}
      const t = n.title.replace(re, () => (total++, rep))
      if (t !== n.title) data.title = t
      const s = (n.synopsis ?? '').replace(re, () => (total++, rep))
      if (s !== (n.synopsis ?? '')) data.synopsis = s
      if (Object.keys(data).length) nodeUpdates.push({ id: n.id, data })

      const c = all.get(n.id)
      if (!c) continue
      const upd: (typeof contentUpdates)[number] = { id: n.id }
      if (c.html) {
        const r = replaceInHtml(c.html, re, rep)
        if (r.n) {
          total += r.n
          createSnapshot(uid, pid, n.id, `Vor Ersetzen „${q}“ → „${rep}“`, c.html, n.wordCount)
          upd.html = r.html
          upd.wordCount = countWords(r.html)
        }
      }
      if (c.fields) {
        let changed = false
        const f: Record<string, string> = {}
        for (const [k, v] of Object.entries(c.fields)) {
          f[k] = v.replace(re, () => ((changed = true), total++, rep))
        }
        if (changed) upd.fields = f
      }
      if (upd.html !== undefined || upd.fields) contentUpdates.push(upd)
    }
    updateNodes(uid, pid, nodeUpdates)
    saveContentsBulk(uid, pid, contentUpdates)
    contentReplaced(contentUpdates.map((u) => u.id))
    setBusy(false)
    setHits([])
    alert(`${total} Stellen ersetzt.`)
  }

  const grouped = new Map<string, Hit[]>()
  hits?.forEach((h) => grouped.set(h.node.id, [...(grouped.get(h.node.id) ?? []), h]))

  return (
    <Modal title="Suchen & Ersetzen" onClose={onClose} wide>
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <input autoFocus placeholder="Suchen nach …" value={q} onChange={(e) => setQ(e.target.value)} />
        <input placeholder="Ersetzen durch …" value={rep} onChange={(e) => setRep(e.target.value)} />
        <div className="row-gap">
          <label className="check">
            <input type="checkbox" checked={caseSensitive} onChange={(e) => setCase(e.target.checked)} /> Groß-/Kleinschreibung
          </label>
          <label className="check">
            <input type="checkbox" checked={wholeWord} onChange={(e) => setWhole(e.target.checked)} /> Nur ganze Wörter
          </label>
          <span className="grow" />
          <button type="submit" className="primary" disabled={!q || busy}>
            {busy ? '…' : 'Suchen'}
          </button>
          <button type="button" onClick={replaceAll} disabled={!hits?.length || busy}>
            Alle ersetzen
          </button>
        </div>
      </form>
      {hits && (
        <p className="muted small-text">
          {hits.length} Treffer in {grouped.size} Einträgen · durchsucht werden Titel, Synopsen, Texte und Bögen
        </p>
      )}
      <div className="search-results">
        {[...grouped.values()].map((hs) => (
          <div key={hs[0].node.id} className="search-group">
            <button
              className="link title-link"
              onClick={() => {
                onOpen(hs[0].node.id)
                onClose()
              }}
            >
              {NODE_ICONS[hs[0].node.type]} {hs[0].node.title} <span className="muted">({hs.length})</span>
            </button>
            {hs.slice(0, 5).map((h, i) => (
              <div key={i} className="search-hit">
                <span className="muted small-text">{h.where}: </span>…{h.before}
                <mark>{h.match}</mark>
                {h.after}…
              </div>
            ))}
            {hs.length > 5 && <div className="muted small-text">… und {hs.length - 5} weitere</div>}
          </div>
        ))}
      </div>
    </Modal>
  )
}
