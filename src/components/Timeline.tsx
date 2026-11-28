import { useState } from 'react'
import type { BinderNode, Label } from '../types'
import { flattenTexts } from '../tree'
import { updateNodes } from '../data'

interface Props {
  uid: string
  pid: string
  nodes: BinderNode[]
  labels: Label[]
  characters: BinderNode[]
  onOpen: (id: string) => void
}

const cmp = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true, sensitivity: 'base' })

/**
 * Zeitleiste: Szenen nach ihrem Zeitpunkt in der Geschichte, in Spuren
 * nach Label (Handlungsstrang) oder POV-Figur.
 */
export default function Timeline({ uid, pid, nodes, labels, characters, onOpen }: Props) {
  const [laneBy, setLaneBy] = useState<'label' | 'pov'>('label')
  // nur das Manuskript (falls vorhanden), nicht Notizen o. Ä.
  const ms = nodes.find((n) => n.parentId === null && !n.trashed && n.type === 'folder' && n.title === 'Manuskript')
  const scenes = flattenTexts(nodes, ms?.id ?? null)
  const dated = scenes.filter((s) => s.storyDate?.trim())
  const undated = scenes.filter((s) => !s.storyDate?.trim())
  const dates = [...new Set(dated.map((s) => s.storyDate!.trim()))].sort(cmp)

  const lanes =
    laneBy === 'label'
      ? [...labels.map((l) => ({ id: l.id, name: l.name, color: l.color })), { id: '', name: 'Ohne Label', color: 'var(--border)' }]
      : [...characters.map((c) => ({ id: c.id, name: c.title, color: 'var(--accent)' })), { id: '', name: 'Ohne POV', color: 'var(--border)' }]
  const laneOf = (s: BinderNode) => (laneBy === 'label' ? (s.label ?? '') : (s.pov ?? ''))
  const knownIds = new Set(lanes.map((l) => l.id))
  const usedLanes = lanes.filter((l) => dated.some((s) => (knownIds.has(laneOf(s)) ? laneOf(s) : '') === l.id))
  const labelColor = (s: BinderNode) => labels.find((l) => l.id === s.label)?.color ?? 'transparent'

  return (
    <div className="timeline-wrap">
      <div className="folder-head">
        <h2>Zeitleiste</h2>
        <span className="muted">
          {dated.length} von {scenes.length} Szenen mit Zeitpunkt
        </span>
        <span className="grow" />
        <span className="muted small-text">Spuren nach</span>
        <div className="seg">
          <button className={laneBy === 'label' ? 'active' : ''} onClick={() => setLaneBy('label')}>
            Label
          </button>
          <button className={laneBy === 'pov' ? 'active' : ''} onClick={() => setLaneBy('pov')}>
            POV
          </button>
        </div>
      </div>

      {dates.length === 0 ? (
        <p className="muted">
          Noch keine Szene hat einen Zeitpunkt. Trage ihn unten ein oder in den „Details“ einer Szene – z. B.
          „1912-04-14“, „Tag 3“ oder „Jahr 2, Frühling“.
        </p>
      ) : (
        <div className="timeline-scroll">
          <div className="timeline" style={{ gridTemplateColumns: `140px repeat(${dates.length}, minmax(170px, 1fr))` }}>
            <div className="tl-corner" />
            {dates.map((d) => (
              <div key={d} className="tl-date">
                {d}
              </div>
            ))}
            {usedLanes.map((lane) => (
              <div key={lane.id || 'none'} className="tl-lane" style={{ display: 'contents' }}>
                <div className="tl-lane-name">
                  <span className="label-dot" style={{ background: lane.color }} /> {lane.name}
                </div>
                {dates.map((d) => (
                  <div key={d} className="tl-cell">
                    {dated
                      .filter((s) => s.storyDate!.trim() === d && (knownIds.has(laneOf(s)) ? laneOf(s) : '') === lane.id)
                      .map((s) => (
                        <button
                          key={s.id}
                          className="tl-card"
                          style={{ borderLeftColor: labelColor(s) }}
                          onClick={() => onOpen(s.id)}
                        >
                          <strong>{s.title}</strong>
                          {s.synopsis && <span className="muted">{s.synopsis.slice(0, 80)}</span>}
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {undated.length > 0 && (
        <div className="tl-undated">
          <h3>Ohne Zeitpunkt</h3>
          <ul>
            {undated.map((s) => (
              <li key={s.id}>
                <button className="link title-link" onClick={() => onOpen(s.id)}>
                  📄 {s.title}
                </button>
                <input
                  className="date-input"
                  placeholder="Zeitpunkt eintragen …"
                  onBlur={(e) => {
                    const v = e.target.value.trim()
                    if (v) updateNodes(uid, pid, [{ id: s.id, data: { storyDate: v } }])
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
