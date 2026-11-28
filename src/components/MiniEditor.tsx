import { useEffect, useRef } from 'react'
import { EditorContent } from '@tiptap/react'
import { useNodeEditor } from '../editor/useNodeEditor'

/** Schlanker Editor ohne Kopfzeile – für geteilte Ansicht und Lesemodus */
export default function MiniEditor({
  uid,
  pid,
  nodeId,
  autofocus,
  onHtml,
}: {
  uid: string
  pid: string
  nodeId: string
  autofocus?: boolean
  /** meldet den aktuellen Inhalt beim Verlassen zurück */
  onHtml?: (html: string) => void
}) {
  const { editor, loading } = useNodeEditor(uid, pid, nodeId, { autofocus })
  const cb = useRef(onHtml)
  cb.current = onHtml
  useEffect(() => {
    if (!editor) return
    const ed = editor
    return () => {
      if (!ed.isDestroyed) cb.current?.(ed.getHTML())
    }
  }, [editor])
  return (
    <div className="mini-editor">
      {loading && <div className="muted small-text">Lade …</div>}
      <EditorContent editor={editor} />
    </div>
  )
}
