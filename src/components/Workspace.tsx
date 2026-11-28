import { useEffect, useMemo, useState } from 'react'
import type { BinderNode, DayStat, Project } from '../types'
import { DEFAULT_LABELS, isSheet, today } from '../types'
import { watchDays, watchNodes } from '../data'
import Binder from './Binder'
import Editor from './Editor'
import FolderView from './FolderView'
import SheetEditor from './SheetEditor'
import StatsDialog from './StatsDialog'
import SyncBadge from './SyncBadge'
import SprintTimer from './SprintTimer'
import SearchDialog from './SearchDialog'
import SettingsDialog from './SettingsDialog'
import ExportDialog from './ExportDialog'
import Timeline from './Timeline'
import SplitPane from './SplitPane'
import { auth } from '../firebase'
import { flattenTexts, wordsUnder } from '../tree'

interface Props {
  uid: string
  project: Project
  onBack: () => void
}

const isNarrow = () => window.matchMedia('(max-width: 800px)').matches

export default function Workspace({ uid, project, onBack }: Props) {
  const [nodes, setNodes] = useState<BinderNode[] | null>(null)
  const [days, setDays] = useState<DayStat[]>([])
  const selKey = `selected-${project.id}`
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(selKey))
  const [sidebar, setSidebar] = useState(() => !isNarrow())
  const [focusMode, setFocusMode] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [dialog, setDialog] = useState<'search' | 'settings' | 'export' | null>(null)
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState<'main' | 'timeline'>('main')
  const splitKey = `split-${project.id}`
  const [splitId, setSplitId] = useState<string | null>(() => localStorage.getItem(splitKey))

  useEffect(() => watchNodes(uid, project.id, setNodes), [uid, project.id])
  useEffect(() => watchDays(uid, project.id, setDays), [uid, project.id])

  const select = (id: string) => {
    setSelectedId(id)
    try {
      localStorage.setItem(selKey, id)
    } catch {
      /* egal */
    }
    if (isNarrow()) setSidebar(false)
    setView('main')
  }

  const split = (id: string | null) => {
    setSplitId(id)
    try {
      if (id) localStorage.setItem(splitKey, id)
      else localStorage.removeItem(splitKey)
    } catch {
      /* egal */
    }
    if (id && isNarrow()) setSidebar(false)
  }
  const splitNode = nodes?.find((n) => n.id === splitId && !n.trashed) ?? null

  const selected = nodes?.find((n) => n.id === selectedId && !n.trashed) ?? null

  // Ohne gültige Auswahl: ersten Text öffnen
  useEffect(() => {
    if (nodes && !selected) {
      const first = flattenTexts(nodes)[0]
      if (first) setSelectedId(first.id)
    }
  }, [nodes, selected])

  // Menü schließen bei Tipp außerhalb
  useEffect(() => {
    if (!menu) return
    const h = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (!t.closest?.('.menu-pop') && !t.closest?.('[data-menu-toggle]')) setMenu(false)
    }
    document.addEventListener('pointerdown', h)
    return () => document.removeEventListener('pointerdown', h)
  }, [menu])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusMode) setFocusMode(false)
      // Strg/Cmd + Umschalt + F: projektweit suchen
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setDialog('search')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [focusMode])

  // Gezählt wird der Ordner „Manuskript“ (wie der Entwurfsordner in Scrivener), sonst alles
  const manuscriptWords = useMemo(() => {
    if (!nodes) return 0
    const ms = nodes.find((n) => n.parentId === null && !n.trashed && n.title === 'Manuskript')
    if (ms) return wordsUnder(nodes, ms.id)
    return nodes.filter((n) => !n.trashed).reduce((s, n) => s + (n.wordCount || 0), 0)
  }, [nodes])

  const characters = useMemo(
    () =>
      (nodes ?? [])
        .filter((n) => n.type === 'character' && !n.trashed)
        .sort((a, b) => a.title.localeCompare(b.title, 'de')),
    [nodes],
  )
  const labels = project.labels ?? DEFAULT_LABELS

  const dailyGoal = project.dailyGoal ?? 500
  const todayWords = Math.max(0, days.find((d) => d.id === today())?.words ?? 0)
  const pct = dailyGoal ? Math.min(100, Math.round((todayWords / dailyGoal) * 100)) : 0

  const showSidebar = sidebar && !focusMode

  return (
    <div className={`workspace${focusMode ? ' focus-mode' : ''}`}>
      {!focusMode && (
        <header className="topbar">
          <button className="ghost" onClick={() => setSidebar(!sidebar)} title="Binder ein-/ausblenden">
            ☰
          </button>
          <button className="ghost" onClick={onBack} title="Alle Projekte">
            ‹ Projekte
          </button>
          <strong className="project-title">{project.title}</strong>
          <span className="grow" />
          <SprintTimer pid={project.id} todayWords={todayWords} />
          <button className="goal" onClick={() => setShowStats(true)} title="Schreibstatistik">
            <span className={`goal-bar${pct >= 100 ? ' done' : ''}`}>
              <span style={{ width: pct + '%' }} />
            </span>
            Heute {todayWords.toLocaleString('de-DE')}
            <span className="goal-of"> / {dailyGoal.toLocaleString('de-DE')}</span>
            {pct >= 100 ? ' ✓' : ''}
          </button>
          <button className="ghost" onClick={() => setDialog('search')} title="Suchen & Ersetzen (Strg/Cmd+Umschalt+F)">
            🔍
          </button>
          <span className="menu-anchor">
            <button className="ghost" data-menu-toggle onClick={() => setMenu(!menu)} title="Mehr">
              ⋯
            </button>
            {menu && (
              <div className="popover menu-pop" onClick={() => setMenu(false)}>
                <button onClick={() => setView(view === 'timeline' ? 'main' : 'timeline')}>
                  🕒 {view === 'timeline' ? 'Zeitleiste schließen' : 'Zeitleiste'}
                </button>
                <button
                  onClick={() => {
                    if (splitId) return split(null)
                    // sinnvoller Start: erste Figur, sonst ein anderer Text
                    const live = (nodes ?? []).filter((n) => !n.trashed && n.id !== selectedId)
                    const pick = live.find((n) => isSheet(n.type)) ?? live.find((n) => n.type === 'text') ?? live[0]
                    split(pick?.id ?? null)
                  }}
                >
                  ◫ {splitId ? 'Geteilte Ansicht schließen' : 'Geteilte Ansicht'}
                </button>
                <button onClick={() => setShowStats(true)}>📊 Statistik & Ziele</button>
                <button onClick={() => setDialog('export')}>📤 Exportieren</button>
                <button onClick={() => setDialog('settings')}>⚙︎ Darstellung</button>
              </div>
            )}
          </span>
          <SyncBadge />
        </header>
      )}
      <div className="main">
        {showSidebar && (
          <>
            <aside className="sidebar">
              {nodes ? (
                <Binder
                  onSplit={split}
                  uid={uid}
                  pid={project.id}
                  nodes={nodes}
                  labels={labels}
                  selectedId={selectedId}
                  onSelect={select}
                />
              ) : (
                <p className="muted center">Lade …</p>
              )}
            </aside>
            <div className="scrim" onClick={() => setSidebar(false)} />
          </>
        )}
        <div className="work">
        <section className="content">
          {view === 'timeline' && nodes && (
            <Timeline uid={uid} pid={project.id} nodes={nodes} labels={labels} characters={characters} onOpen={select} />
          )}
          {view === 'main' && selected?.type === 'text' && (
            <Editor
              uid={uid}
              pid={project.id}
              node={selected}
              labels={labels}
              characters={characters}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode(!focusMode)}
            />
          )}
          {view === 'main' && selected?.type === 'folder' && nodes && (
            <FolderView
              uid={uid}
              pid={project.id}
              folder={selected}
              nodes={nodes}
              labels={labels}
              characters={characters}
              onOpen={select}
            />
          )}
          {view === 'main' && selected && isSheet(selected.type) && nodes && (
            <SheetEditor uid={uid} pid={project.id} node={selected} nodes={nodes} onOpen={select} />
          )}
          {view === 'main' && !selected && nodes && <p className="muted center">Wähle links eine Szene aus oder lege eine neue an.</p>}
        </section>
        {splitNode && nodes && !focusMode && (
          <SplitPane
            uid={uid}
            pid={project.id}
            node={splitNode}
            nodes={nodes}
            labels={labels}
            mainId={view === 'main' ? selectedId : null}
            onOpen={select}
            onSplit={split}
            onClose={() => split(null)}
          />
        )}
        </div>
      </div>
      {dialog === 'search' && nodes && (
        <SearchDialog uid={uid} pid={project.id} nodes={nodes} onOpen={select} onClose={() => setDialog(null)} />
      )}
      {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(null)} />}
      {dialog === 'export' && nodes && (
        <ExportDialog
          uid={uid}
          project={project}
          nodes={nodes}
          author={auth.currentUser?.displayName ?? ''}
          onClose={() => setDialog(null)}
        />
      )}
      {showStats && (
        <StatsDialog
          uid={uid}
          project={project}
          days={days}
          manuscriptWords={manuscriptWords}
          onClose={() => setShowStats(false)}
        />
      )}
    </div>
  )
}
