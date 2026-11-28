import { useEffect, useRef, useState } from 'react'
import { useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import Typography from '@tiptap/extension-typography'
import { Comment } from './comment'
import { StyleCheck } from './styleCheck'
import { ensureDailySnapshot, loadContent, saveContent } from '../data'
import { onContentReplaced, registerFlusher } from './bus'

const SAVE_DELAY = 800

export const editorExtensions = (placeholder = 'Schreib los …') => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
  Placeholder.configure({ placeholder }),
  CharacterCount,
  // Deutsche Anführungszeichen „…“ und ‚…‘
  Typography.configure({
    openDoubleQuote: '„',
    closeDoubleQuote: '“',
    openSingleQuote: '‚',
    closeSingleQuote: '‘',
  }),
  Comment,
  StyleCheck,
]

/**
 * Editor für einen Text-Eintrag: lädt den Inhalt, speichert automatisch,
 * verbucht Wortänderungen in der Statistik und legt einmal täglich vor der
 * ersten Änderung automatisch einen Schnappschuss an.
 */
export function useNodeEditor(uid: string, pid: string, nodeId: string, opts: { autofocus?: boolean } = {}) {
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const currentId = useRef<string | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const dirty = useRef(false)
  const startWords = useRef(0)
  const savedWords = useRef(0)
  const loaded = useRef<{ html: string; words: number; snapped: boolean }>({ html: '', words: 0, snapped: false })

  const editor = useEditor({
    extensions: editorExtensions(),
    editable: false,
    editorProps: { attributes: { class: 'prose', spellcheck: 'true', lang: 'de' } },
    onUpdate: ({ transaction }) => {
      if (!transaction.docChanged) return
      dirty.current = true
      // vor der ersten Änderung des Tages den Ausgangsstand sichern
      const l = loaded.current
      if (!l.snapped && currentId.current) {
        l.snapped = true
        if (l.html && l.html !== '<p></p>') {
          const { uid: u, pid: p } = ctx.current
          ensureDailySnapshot(u, p, currentId.current, l.html, l.words)
        }
      }
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(flush, SAVE_DELAY)
    },
  })

  // Refs, damit die (einmalig registrierten) Callbacks immer aktuelle Werte sehen
  const ctx = useRef({ editor, uid, pid })
  ctx.current = { editor, uid, pid }

  function flush() {
    window.clearTimeout(saveTimer.current)
    const { editor: ed, uid: u, pid: p } = ctx.current
    if (!ed || ed.isDestroyed || !dirty.current || !currentId.current) return
    dirty.current = false
    const words = ed.storage.characterCount.words()
    saveContent(u, p, currentId.current, ed.getHTML(), words, words - savedWords.current)
    savedWords.current = words
  }

  /** Inhalt ersetzen, ohne dass es als Schreiben zählt (z. B. Schnappschuss wiederherstellen) */
  function replaceContent(html: string) {
    if (!editor || !currentId.current) return
    window.clearTimeout(saveTimer.current)
    dirty.current = false
    editor.commands.setContent(html, { emitUpdate: false })
    const words = editor.storage.characterCount.words()
    saveContent(uid, pid, currentId.current, html, words, 0)
    savedWords.current = words
    startWords.current = words
  }

  // Inhalt laden, wenn sich der Text ändert (oder von außen ersetzt wurde)
  useEffect(() => {
    if (!editor) return
    let cancelled = false
    flush()
    currentId.current = null
    setLoading(true)
    editor.setEditable(false)
    loadContent(uid, pid, nodeId)
      .then((c) => c.html)
      .catch((e) => {
        console.error(e)
        return ''
      })
      .then((html) => {
        if (cancelled || editor.isDestroyed) return
        editor.commands.setContent(html || '', { emitUpdate: false })
        currentId.current = nodeId
        const w = editor.storage.characterCount.words()
        if (reloadTick === 0 || loaded.current.html === '') startWords.current = w
        savedWords.current = w
        loaded.current = { html: html || '', words: w, snapped: loaded.current.snapped && reloadTick > 0 }
        editor.setEditable(true)
        setLoading(false)
        if (opts.autofocus) {
          // Nicht fokussieren, wenn gerade ein Eingabefeld (z. B. Umbenennen) aktiv ist
          const a = document.activeElement
          if (!(a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement))
            editor.commands.focus('end')
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, nodeId, uid, pid, reloadTick])

  // Beim Verlassen / Schließen sichern; auf Ersetzungen von außen reagieren
  useEffect(() => {
    const h = () => flush()
    window.addEventListener('pagehide', h)
    document.addEventListener('visibilitychange', h)
    const unFlush = registerFlusher(h)
    const unReload = onContentReplaced((ids) => {
      if (currentId.current && ids.has(currentId.current)) setReloadTick((t) => t + 1)
    })
    return () => {
      window.removeEventListener('pagehide', h)
      document.removeEventListener('visibilitychange', h)
      unFlush()
      unReload()
      flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  return { editor, loading, startWords, replaceContent, flush }
}
