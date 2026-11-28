import { useCallback, useEffect, useState } from 'react'
import type { BinderNode } from '../types'
import { flattenTexts } from '../tree'
import { loadAllContents } from '../data'
import { flushAllEditors } from '../editor/bus'
import MiniEditor from './MiniEditor'

interface Props {
  uid: string
  pid: string
  folder: BinderNode
  nodes: BinderNode[]
  onOpen: (id: string) => void
}

/**
 * Lesemodus („Scrivenings“): alle Szenen eines Ordners am Stück.
 * Ein Tipp auf eine Szene macht sie direkt bearbeitbar.
 */
export default function Scrivenings({ uid, pid, folder, nodes, onOpen }: Props) {
  const scenes = flattenTexts(nodes, folder.id)
  const [html, setHtml] = useState<Map<string, string> | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [showTitles, setShowTitles] = useState(true)

  useEffect(() => {
    let cancel = false
    flushAllEditors()
    loadAllContents(uid, pid).then((m) => {
      if (!cancel) setHtml(new Map([...m].map(([k, v]) => [k, v.html])))
    })
    return () => {
      cancel = true
    }
  }, [uid, pid, folder.id])

  const remember = useCallback((id: string) => (h: string) => setHtml((m) => new Map(m ?? []).set(id, h)), [])

  if (!scenes.length) return <p className="muted">In diesem Ordner gibt es noch keine Szenen.</p>
  if (!html) return <p className="muted">Lade …</p>

  return (
    <div className="scrivenings">
      <div className="row-gap scriv-tools">
        <label className="check small-text">
          <input type="checkbox" checked={showTitles} onChange={(e) => setShowTitles(e.target.checked)} /> Szenentitel
          anzeigen
        </label>
        <span className="muted small-text">Tippe auf eine Szene, um sie zu bearbeiten.</span>
      </div>
      <div className="scriv-paper">
        {scenes.map((s, i) => (
          <section key={s.id} className={`scriv-scene${active === s.id ? ' active' : ''}`}>
            {showTitles && (
              <div className="scriv-title">
                <button className="link title-link" onClick={() => onOpen(s.id)} title="Einzeln öffnen">
                  {s.title}
                </button>
              </div>
            )}
            {active === s.id ? (
              <MiniEditor uid={uid} pid={pid} nodeId={s.id} autofocus onHtml={remember(s.id)} />
            ) : (
              <div
                className="prose-mini scriv-read"
                onClick={() => setActive(s.id)}
                dangerouslySetInnerHTML={{ __html: html.get(s.id) || '<p class="muted">(leer)</p>' }}
              />
            )}
            {i < scenes.length - 1 && <div className="scriv-sep">⁂</div>}
          </section>
        ))}
      </div>
    </div>
  )
}
