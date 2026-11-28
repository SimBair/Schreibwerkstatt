import type { BinderNode, Label } from '../types'
import { NODE_ICONS } from '../types'
import MiniEditor from './MiniEditor'
import SheetEditor from './SheetEditor'
import Corkboard from './Corkboard'

interface Props {
  uid: string
  pid: string
  node: BinderNode
  nodes: BinderNode[]
  labels: Label[]
  mainId: string | null
  onOpen: (id: string) => void
  onSplit: (id: string) => void
  onClose: () => void
}

/** Zweite Ansicht neben dem Haupteditor: Text, Bogen oder Ordner */
export default function SplitPane({ uid, pid, node, nodes, labels, mainId, onOpen, onSplit, onClose }: Props) {
  const choices = nodes
    .filter((n) => !n.trashed)
    .sort((a, b) => a.type.localeCompare(b.type) || a.title.localeCompare(b.title, 'de'))
  return (
    <section className="split-pane">
      <div className="split-head">
        <select value={node.id} onChange={(e) => onSplit(e.target.value)} title="Anderen Eintrag anzeigen">
          {choices.map((n) => (
            <option key={n.id} value={n.id}>
              {NODE_ICONS[n.type]} {n.title}
            </option>
          ))}
        </select>
        <button className="ghost small" onClick={() => onOpen(node.id)} title="In der Hauptansicht öffnen">
          ⇤
        </button>
        <button className="ghost small" onClick={onClose} aria-label="Geteilte Ansicht schließen">
          ✕
        </button>
      </div>
      <div className="split-body">
        {node.id === mainId ? (
          <p className="muted center">Dieser Eintrag ist bereits in der Hauptansicht geöffnet – wähle oben einen anderen.</p>
        ) : node.type === 'text' ? (
          <div className="split-text">
            <MiniEditor key={node.id} uid={uid} pid={pid} nodeId={node.id} />
          </div>
        ) : node.type === 'folder' ? (
          <div className="split-folder">
            <Corkboard uid={uid} pid={pid} folder={node} nodes={nodes} labels={labels} onOpen={onSplit} />
          </div>
        ) : (
          <SheetEditor uid={uid} pid={pid} node={node} nodes={nodes} onOpen={onOpen} />
        )}
      </div>
    </section>
  )
}
