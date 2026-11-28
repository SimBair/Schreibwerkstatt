import { useEditorState, type Editor } from '@tiptap/react'
import { changeComment, listComments } from '../editor/comment'

export default function CommentsPanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const comments = useEditorState({ editor, selector: ({ editor: e }) => listComments(e) }) ?? []

  const jump = (from: number, to: number) => {
    editor.chain().focus().setTextSelection({ from, to }).scrollIntoView().run()
  }

  return (
    <aside className="side-panel">
      <div className="side-head">
        <strong>Kommentare</strong>
        <button className="ghost small" onClick={onClose} aria-label="Schließen">
          ✕
        </button>
      </div>
      <p className="muted small-text">
        Text markieren und in der Werkzeugleiste auf 💬 tippen, um eine Randnotiz anzuheften. Kommentare erscheinen
        nicht im Export.
      </p>
      {comments.length === 0 && <p className="muted">Keine Kommentare in dieser Szene.</p>}
      <ul className="comment-list">
        {comments.map((c) => (
          <li key={c.id}>
            <blockquote onClick={() => jump(c.from, c.to)}>„{c.quote.length > 80 ? c.quote.slice(0, 80) + ' …' : c.quote}“</blockquote>
            <div className="comment-text">{c.text}</div>
            <div className="row-gap">
              <button
                className="link"
                onClick={() => {
                  const t = prompt('Kommentar bearbeiten:', c.text)
                  if (t?.trim()) changeComment(editor, c.id, t.trim())
                }}
              >
                Bearbeiten
              </button>
              <button className="link" onClick={() => changeComment(editor, c.id, null)}>
                ✓ Erledigt
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
