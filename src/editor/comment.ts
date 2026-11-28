import { Mark, mergeAttributes, type Editor } from '@tiptap/core'

/**
 * Inline-Kommentar: Eine Markierung über einem Textabschnitt, die den
 * Kommentartext selbst trägt. So wird der Kommentar automatisch mit dem
 * Text gespeichert und synchronisiert.
 */
export const Comment = Mark.create({
  name: 'comment',
  inclusive: false,
  excludes: '',

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-comment-id'),
        renderHTML: (a) => ({ 'data-comment-id': a.id }),
      },
      text: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-comment') ?? '',
        renderHTML: (a) => ({ 'data-comment': a.text, title: a.text }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'comment' }), 0]
  },
})

export interface CommentInfo {
  id: string
  text: string
  quote: string
  from: number
  to: number
}

/** Alle Kommentare eines Dokuments, in Textreihenfolge */
export function listComments(editor: Editor): CommentInfo[] {
  const map = new Map<string, CommentInfo>()
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText) return
    for (const m of node.marks) {
      if (m.type.name !== 'comment') continue
      const id = m.attrs.id as string
      const c = map.get(id)
      if (c) {
        c.to = pos + node.nodeSize
        c.quote += node.text
      } else {
        map.set(id, { id, text: m.attrs.text, quote: node.text ?? '', from: pos, to: pos + node.nodeSize })
      }
    }
  })
  return [...map.values()].sort((a, b) => a.from - b.from)
}

export function addComment(editor: Editor, text: string) {
  const id = Math.random().toString(36).slice(2, 10)
  editor.chain().focus().setMark('comment', { id, text }).run()
}

/** Kommentar ändern (text) oder entfernen (text = null) */
export function changeComment(editor: Editor, id: string, text: string | null) {
  const { state } = editor
  const tr = state.tr
  const type = state.schema.marks.comment
  state.doc.descendants((node, pos) => {
    if (!node.isText) return
    const m = node.marks.find((x) => x.type === type && x.attrs.id === id)
    if (!m) return
    tr.removeMark(pos, pos + node.nodeSize, m)
    if (text !== null) tr.addMark(pos, pos + node.nodeSize, type.create({ id, text }))
  })
  editor.view.dispatch(tr)
}
