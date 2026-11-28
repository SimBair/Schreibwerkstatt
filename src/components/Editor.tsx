import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditorState, type Editor as TEditor } from '@tiptap/react'
import type { BinderNode, Label } from '../types'
import { updateNodes } from '../data'
import { useNodeEditor } from '../editor/useNodeEditor'
import { addComment } from '../editor/comment'
import { styleKey } from '../editor/styleCheck'
import { pageInfo } from '../textStats'
import { setSettings, useSettings } from '../settings'
import MetaFields from './MetaFields'
import SnapshotPanel from './SnapshotPanel'
import CommentsPanel from './CommentsPanel'

interface Props {
  uid: string
  pid: string
  node: BinderNode
  labels: Label[]
  characters: BinderNode[]
  focusMode: boolean
  onToggleFocus: () => void
}

type Panel = 'snaps' | 'comments' | null

export default function Editor({ uid, pid, node, labels, characters, focusMode, onToggleFocus }: Props) {
  const { editor, loading, startWords, replaceContent } = useNodeEditor(uid, pid, node.id, { autofocus: true })
  const settings = useSettings()
  const [showDetails, setShowDetails] = useState(() => localStorage.getItem('show-details') === '1')
  const [panel, setPanel] = useState<Panel>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const toggleDetails = () => {
    setShowDetails(!showDetails)
    try {
      localStorage.setItem('show-details', showDetails ? '0' : '1')
    } catch {
      /* egal */
    }
  }
  const togglePanel = (p: Panel) => setPanel(panel === p ? null : p)

  // Schreibmaschinen-Modus: aktuelle Zeile bleibt in der Bildschirmmitte
  useEffect(() => {
    if (!editor || !settings.typewriter) return
    const center = () => {
      const box = scrollRef.current
      if (!box || !editor.isFocused) return
      const { top } = editor.view.coordsAtPos(editor.state.selection.head)
      const r = box.getBoundingClientRect()
      box.scrollBy({ top: top - (r.top + r.height * 0.45), behavior: 'smooth' })
    }
    editor.on('selectionUpdate', center)
    editor.on('focus', center)
    return () => {
      editor.off('selectionUpdate', center)
      editor.off('focus', center)
    }
  }, [editor, settings.typewriter])

  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { words: 0, style: null }
      const ps = styleKey.getState(e.state)
      return { words: e.storage.characterCount.words() as number, style: ps?.on ? ps.counts : null }
    },
  })
  const words = st?.words ?? 0
  const pages = pageInfo(words)

  return (
    <div className="editor-row">
      <div className="editor-wrap">
        <div className="editor-head">
          <input
            className="doc-title"
            key={node.id + node.title}
            defaultValue={node.title}
            placeholder="Titel"
            onBlur={(e) => {
              const t = e.target.value.trim()
              if (t && t !== node.title) updateNodes(uid, pid, [{ id: node.id, data: { title: t } }])
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                editor?.commands.focus('start')
              }
            }}
          />
          <button
            className={`ghost small${showDetails ? ' active' : ''}`}
            onClick={toggleDetails}
            title="Synopsis, Status, Label, POV und Zeitpunkt"
          >
            Details
          </button>
          <button
            className={`ghost small${panel === 'comments' ? ' active' : ''}`}
            onClick={() => togglePanel('comments')}
            title="Kommentare"
          >
            💬
          </button>
          <button
            className={`ghost small${panel === 'snaps' ? ' active' : ''}`}
            onClick={() => togglePanel('snaps')}
            title="Schnappschüsse"
          >
            📸
          </button>
        </div>
        {showDetails && (
          <div className="details">
            <textarea
              key={'syn-' + node.id}
              className="synopsis"
              placeholder="Synopsis: kurze Inhaltsangabe dieser Szene (erscheint auf der Pinnwand) …"
              defaultValue={node.synopsis}
              onBlur={(e) => {
                if (e.target.value !== node.synopsis)
                  updateNodes(uid, pid, [{ id: node.id, data: { synopsis: e.target.value } }])
              }}
            />
            <div className="meta-row">
              <MetaFields uid={uid} pid={pid} node={node} labels={labels} characters={characters} />
            </div>
          </div>
        )}

        {editor && (
          <Toolbar
            editor={editor}
            focusMode={focusMode}
            onToggleFocus={onToggleFocus}
            typewriter={settings.typewriter}
            styleOn={!!st?.style}
            onComment={() => {
              if (editor.state.selection.empty) {
                alert('Markiere zuerst die Textstelle, die du kommentieren möchtest.')
                return
              }
              const text = prompt('Kommentar:')
              if (text?.trim()) {
                addComment(editor, text.trim())
                setPanel('comments')
              }
            }}
          />
        )}

        <div
          ref={scrollRef}
          className={`editor-scroll${settings.typewriter ? ' typewriter' : ''}`}
          onClick={(e) => e.target === e.currentTarget && editor?.commands.focus('end')}
        >
          {loading && <div className="muted center">Lade …</div>}
          <EditorContent editor={editor} className="editor-content" />
        </div>

        <div className="editor-foot">
          <span>{words.toLocaleString('de-DE')} Wörter</span>
          {!loading && words - startWords.current !== 0 && (
            <span className="muted">
              {' '}
              · diese Sitzung {words - startWords.current > 0 ? '+' : ''}
              {(words - startWords.current).toLocaleString('de-DE')}
            </span>
          )}
          <span className="muted foot-extra">
            {' '}
            · {pages.norm.toLocaleString('de-DE')} Normseiten · Lesezeit {pages.reading}
          </span>
          {st?.style && (
            <span className="style-summary">
              <span className="sc-filler">{st.style.filler} Füllwörter</span>
              <span className="sc-long">{st.style.long} lange Sätze</span>
              <span className="sc-repeat">{st.style.repeat} Wiederholungen</span>
              <span className="sc-passive">{st.style.passive}× Passiv?</span>
            </span>
          )}
        </div>
      </div>
      {panel === 'snaps' && editor && !focusMode && (
        <SnapshotPanel
          uid={uid}
          pid={pid}
          node={node}
          editor={editor}
          onRestore={replaceContent}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'comments' && editor && !focusMode && (
        <CommentsPanel editor={editor} onClose={() => setPanel(null)} />
      )}
    </div>
  )
}

function Toolbar({
  editor,
  focusMode,
  onToggleFocus,
  typewriter,
  styleOn,
  onComment,
}: {
  editor: TEditor
  focusMode: boolean
  onToggleFocus: () => void
  typewriter: boolean
  styleOn: boolean
  onComment: () => void
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      quote: e.isActive('blockquote'),
      ul: e.isActive('bulletList'),
      ol: e.isActive('orderedList'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })
  const c = () => editor.chain().focus()
  return (
    <div className="toolbar">
      <B label="↶" title="Rückgängig" disabled={!s.canUndo} run={() => c().undo().run()} />
      <B label="↷" title="Wiederholen" disabled={!s.canRedo} run={() => c().redo().run()} />
      <span className="sep" />
      <B on={s.bold} label="F" title="Fett" run={() => c().toggleBold().run()} />
      <B on={s.italic} label="K" title="Kursiv" run={() => c().toggleItalic().run()} />
      <B on={s.underline} label="U" title="Unterstrichen" run={() => c().toggleUnderline().run()} />
      <B on={s.strike} label="S" title="Durchgestrichen" run={() => c().toggleStrike().run()} />
      <span className="sep" />
      <B on={s.h1} label="H1" title="Überschrift 1" run={() => c().toggleHeading({ level: 1 }).run()} />
      <B on={s.h2} label="H2" title="Überschrift 2" run={() => c().toggleHeading({ level: 2 }).run()} />
      <B on={s.h3} label="H3" title="Überschrift 3" run={() => c().toggleHeading({ level: 3 }).run()} />
      <B on={s.quote} label="❝" title="Zitat" run={() => c().toggleBlockquote().run()} />
      <B on={s.ul} label="•" title="Aufzählung" run={() => c().toggleBulletList().run()} />
      <B on={s.ol} label="1." title="Nummerierte Liste" run={() => c().toggleOrderedList().run()} />
      <B label="⁂" title="Szenentrenner" run={() => c().setHorizontalRule().run()} />
      <span className="sep" />
      <B label="💬" title="Kommentar zur Markierung" run={onComment} />
      <B
        on={styleOn}
        label="Stil"
        title="Stil prüfen: Füllwörter, lange Sätze, Wiederholungen, Passiv"
        run={() => editor.view.dispatch(editor.state.tr.setMeta(styleKey, !styleOn))}
      />
      <span className="grow" />
      <B
        on={typewriter}
        label="⌨"
        title="Schreibmaschinen-Modus: aktuelle Zeile bleibt in der Mitte"
        run={() => setSettings({ typewriter: !typewriter })}
      />
      <B on={focusMode} label="◎" title="Fokus-Modus" run={onToggleFocus} />
    </div>
  )
}

function B(props: { on?: boolean; label: string; title: string; run: () => void; disabled?: boolean }) {
  return (
    <button
      className={props.on ? 'active' : ''}
      title={props.title}
      aria-label={props.title}
      disabled={props.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.run}
    >
      {props.label}
    </button>
  )
}
