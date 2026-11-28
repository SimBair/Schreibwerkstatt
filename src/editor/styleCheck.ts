import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'

/*
 * Stil-Prüfung: markiert Füllwörter, sehr lange Sätze, Wortwiederholungen
 * in kurzem Abstand und mögliche Passiv-Konstruktionen.
 * Rein lokal und heuristisch – als Hinweis gedacht, nicht als Urteil.
 */

export const FILLERS = [
  'eigentlich', 'irgendwie', 'halt', 'quasi', 'sozusagen', 'gewissermaßen', 'ziemlich', 'relativ',
  'einfach', 'wirklich', 'total', 'echt', 'sehr', 'bloß', 'eher', 'durchaus', 'irgendwo', 'plötzlich',
  'regelrecht', 'buchstäblich', 'definitiv', 'absolut', 'tatsächlich', 'ein bisschen', 'ein wenig',
]

const STOPWORDS = new Set(
  ('aber alle allem allen aller alles also auch auf aus bei beim bin bis bist dann darf darum dass dein deine dem den der des dessen ' +
    'die dies diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines etwas euch euer für gegen hatte hatten ' +
    'hier hinter ihre ihrem ihren ihrer ihres immer jede jedem jeden jeder jedes jetzt kann kein keine keinem keinen keiner können ' +
    'konnte machen mein meine meinem meinen meiner mich mir mit muss musste nach nicht nichts noch nur oder ohne schon sein seine ' +
    'seinem seinen seiner selbst sich sie sind über unter viel vom von vor während war waren weil welche wenn werden wieder will ' +
    'wird wurde zum zur zwischen ihnen einmal sagte fragte habe haben hatte nicht')
    .split(' '),
)

const LONG_SENTENCE = 30
const REPEAT_WINDOW = 40

export interface StyleCounts {
  filler: number
  long: number
  repeat: number
  passive: number
}

export const styleKey = new PluginKey<{ on: boolean; deco: DecorationSet; counts: StyleCounts }>('styleCheck')

type Seg = { start: number; pos: number; len: number }

/** Text eines Absatzes plus Zuordnung Textindex → Dokumentposition */
function blockText(block: PMNode, blockPos: number) {
  let text = ''
  const segs: Seg[] = []
  block.descendants((n, p) => {
    if (n.isText) {
      segs.push({ start: text.length, pos: blockPos + 1 + p, len: n.text!.length })
      text += n.text
    } else if (n.isLeaf) {
      text += ' '
    }
  })
  const toPos = (i: number) => {
    for (const s of segs) if (i >= s.start && i <= s.start + s.len) return s.pos + (i - s.start)
    return blockPos + 1
  }
  return { text, toPos }
}

function compute(doc: PMNode): { deco: DecorationSet; counts: StyleCounts } {
  const decos: Decoration[] = []
  const counts: StyleCounts = { filler: 0, long: 0, repeat: 0, passive: 0 }
  const add = (from: number, to: number, cls: string, title: string) => {
    if (to > from) decos.push(Decoration.inline(from, to, { class: cls, title }))
  }
  const fillerRe = new RegExp(`(?<![\\p{L}])(${FILLERS.join('|')})(?![\\p{L}])`, 'giu')
  const tokens: { w: string; from: number; to: number }[] = []

  doc.descendants((block, blockPos) => {
    if (!block.isTextblock) return
    const { text, toPos } = blockText(block, blockPos)

    for (const m of text.matchAll(fillerRe)) {
      counts.filler++
      add(toPos(m.index!), toPos(m.index! + m[0].length), 'sc-filler', 'Füllwort – oft verzichtbar')
    }

    for (const m of text.matchAll(/[^.!?…]+[.!?…]*["“”»«‘’]*/gu)) {
      const s = m[0]
      const words = s.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? []
      if (words.length > LONG_SENTENCE) {
        counts.long++
        add(toPos(m.index!), toPos(m.index! + s.trimEnd().length), 'sc-long', `Langer Satz (${words.length} Wörter)`)
      }
      const aux = /(?<![\p{L}])(wird|wurde|wurden|worden|werden|wirst|wurdest)(?![\p{L}])/giu
      if (/(?<![\p{L}])ge\p{L}{2,}(t|en)(?![\p{L}])/u.test(s)) {
        for (const a of s.matchAll(aux)) {
          counts.passive++
          const at = m.index! + a.index!
          add(toPos(at), toPos(at + a[0].length), 'sc-passive', 'Möglicherweise Passiv')
        }
      }
    }

    for (const m of text.matchAll(/\p{L}+/gu)) {
      tokens.push({ w: m[0].toLowerCase(), from: toPos(m.index!), to: toPos(m.index! + m[0].length) })
    }
    return false
  })

  // Wiederholungen: gleiches Wort (≥ 5 Buchstaben, kein Füllwort) innerhalb weniger Wörter
  const marked = new Set<number>()
  const last = new Map<string, number>()
  tokens.forEach((t, i) => {
    if (t.w.length < 5 || STOPWORDS.has(t.w)) return
    const prev = last.get(t.w)
    if (prev !== undefined && i - prev <= REPEAT_WINDOW) {
      for (const k of [prev, i]) {
        if (marked.has(k)) continue
        marked.add(k)
        counts.repeat++
        add(tokens[k].from, tokens[k].to, 'sc-repeat', `Wiederholung: „${t.w}“`)
      }
    }
    last.set(t.w, i)
  })

  return { deco: DecorationSet.create(doc, decos), counts }
}

const empty: StyleCounts = { filler: 0, long: 0, repeat: 0, passive: 0 }

export const StyleCheck = Extension.create({
  name: 'styleCheck',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: styleKey,
        state: {
          init: () => ({ on: false, deco: DecorationSet.empty, counts: empty }),
          apply(tr, value, _old, state) {
            const meta = tr.getMeta(styleKey) as boolean | undefined
            const on = meta ?? value.on
            if (!on) return { on, deco: DecorationSet.empty, counts: empty }
            if (meta !== undefined || tr.docChanged) return { on, ...compute(state.doc) }
            return value
          },
        },
        props: {
          decorations: (state) => styleKey.getState(state)?.deco,
        },
      }),
    ]
  },
})
