import type { BinderNode } from '../types'
import { childrenOf } from '../tree'

/*
 * Zwischenformat für alle Exporte: Das Manuskript wird in Kapitel, Szenen und
 * Absätze mit Formatierungen zerlegt. Kommentare werden dabei entfernt.
 */

export interface Run {
  text: string
  b?: boolean
  i?: boolean
  u?: boolean
  s?: boolean
}
export type BlockType = 'p' | 'h1' | 'h2' | 'h3' | 'quote' | 'ul' | 'ol' | 'hr'
export interface Block {
  type: BlockType
  runs: Run[]
}
export interface Scene {
  title: string
  blocks: Block[]
}
export interface Chapter {
  title: string | null
  scenes: Scene[]
}
export interface Book {
  title: string
  subtitle: string
  author: string
  chapters: Chapter[]
}

export type HeadingStyle = 'title' | 'numbered' | 'number' | 'none'

export interface CompileOptions {
  title: string
  subtitle: string
  author: string
  sourceId: string | null
  headingStyle: HeadingStyle
  sceneTitles: boolean
  separator: string
  titlePage: boolean
}

function runsOf(el: Node, marks: Omit<Run, 'text'> = {}, out: Run[] = []): Run[] {
  el.childNodes.forEach((c) => {
    if (c.nodeType === Node.TEXT_NODE) {
      if (c.nodeValue) out.push({ text: c.nodeValue, ...marks })
    } else if (c.nodeType === Node.ELEMENT_NODE) {
      const tag = (c as Element).tagName
      if (tag === 'BR') out.push({ text: '\n', ...marks })
      else {
        const m = { ...marks }
        if (tag === 'STRONG' || tag === 'B') m.b = true
        if (tag === 'EM' || tag === 'I') m.i = true
        if (tag === 'U') m.u = true
        if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') m.s = true
        runsOf(c, m, out)
      }
    }
  })
  return out
}

export function htmlToBlocks(html: string): Block[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body
  const out: Block[] = []
  const visit = (el: Element, ctx?: 'quote' | 'ul' | 'ol') => {
    const tag = el.tagName
    if (tag === 'P') out.push({ type: ctx ?? 'p', runs: runsOf(el) })
    else if (tag === 'H1' || tag === 'H2' || tag === 'H3') out.push({ type: tag.toLowerCase() as BlockType, runs: runsOf(el) })
    else if (tag === 'HR') out.push({ type: 'hr', runs: [] })
    else if (tag === 'BLOCKQUOTE') [...el.children].forEach((c) => visit(c, 'quote'))
    else if (tag === 'UL' || tag === 'OL') [...el.children].forEach((c) => visit(c, tag === 'UL' ? 'ul' : 'ol'))
    else if (tag === 'LI') {
      const inner = [...el.children].filter((c) => c.tagName === 'P')
      if (inner.length) inner.forEach((p) => out.push({ type: ctx ?? 'ul', runs: runsOf(p) }))
      else out.push({ type: ctx ?? 'ul', runs: runsOf(el) })
    } else if (el.children.length) [...el.children].forEach((c) => visit(c, ctx))
    else if (el.textContent?.trim()) out.push({ type: 'p', runs: runsOf(el) })
  }
  ;[...body.children].forEach((c) => visit(c))
  // leere Absätze am Anfang/Ende entfernen
  const empty = (b: Block) => b.type === 'p' && !b.runs.some((r) => r.text.trim())
  while (out.length && empty(out[0])) out.shift()
  while (out.length && empty(out[out.length - 1])) out.pop()
  return out
}

/** Alle Szenen unterhalb eines Eintrags (in Lesereihenfolge, ohne ausgeschlossene) */
function scenesUnder(nodes: BinderNode[], parentId: string, contents: Map<string, string>): Scene[] {
  const out: Scene[] = []
  for (const n of childrenOf(nodes, parentId)) {
    if (n.noExport) continue
    if (n.type === 'text') out.push({ title: n.title, blocks: htmlToBlocks(contents.get(n.id) ?? '') })
    if (n.type === 'folder' || n.type === 'text') out.push(...scenesUnder(nodes, n.id, contents))
  }
  return out
}

export function buildBook(nodes: BinderNode[], contents: Map<string, string>, o: CompileOptions): Book {
  const chapters: Chapter[] = []
  for (const n of childrenOf(nodes, o.sourceId)) {
    if (n.noExport) continue
    if (n.type === 'folder') chapters.push({ title: n.title, scenes: scenesUnder(nodes, n.id, contents) })
    else if (n.type === 'text')
      chapters.push({
        title: n.title,
        scenes: [{ title: n.title, blocks: htmlToBlocks(contents.get(n.id) ?? '') }, ...scenesUnder(nodes, n.id, contents)],
      })
  }
  // leere Szenen auslassen (sonst entstehen doppelte Trenner)
  chapters.forEach((c) => (c.scenes = c.scenes.filter((s) => s.blocks.length)))
  return { title: o.title, subtitle: o.subtitle, author: o.author, chapters: chapters.filter((c) => c.scenes.length) }
}

/** Kapitelüberschrift je nach Stil: [Hauptzeile, Unterzeile] */
export function chapterHeading(c: Chapter, index: number, style: HeadingStyle): [string, string] | null {
  if (style === 'none') return null
  if (style === 'number') return [String(index + 1), '']
  if (style === 'numbered') return [`Kapitel ${index + 1}`, c.title ?? '']
  return c.title ? [c.title, ''] : null
}

// ---------- HTML (für EPUB und Druck) ----------

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function runsToHtml(runs: Run[]): string {
  return runs
    .map((r) => {
      let t = esc(r.text).replace(/\n/g, '<br/>')
      if (r.s) t = `<s>${t}</s>`
      if (r.u) t = `<u>${t}</u>`
      if (r.i) t = `<em>${t}</em>`
      if (r.b) t = `<strong>${t}</strong>`
      return t
    })
    .join('')
}

export function chapterHtml(c: Chapter, index: number, o: CompileOptions): string {
  const parts: string[] = []
  const h = chapterHeading(c, index, o.headingStyle)
  if (h) parts.push(`<h1 class="chapter">${esc(h[0])}${h[1] ? `<span class="chapter-sub">${esc(h[1])}</span>` : ''}</h1>`)
  c.scenes.forEach((s, si) => {
    if (si > 0) parts.push(`<p class="sep">${esc(o.separator) || '&#160;'}</p>`)
    if (o.sceneTitles) parts.push(`<h2 class="scene">${esc(s.title)}</h2>`)
    let first = true
    let list: string | null = null
    for (const b of s.blocks) {
      if (list && b.type !== list) {
        parts.push(`</${list}>`)
        list = null
      }
      if (b.type === 'hr') {
        parts.push(`<p class="sep">${esc(o.separator) || '&#160;'}</p>`)
        first = true
      } else if (b.type === 'ul' || b.type === 'ol') {
        if (!list) {
          parts.push(`<${b.type}>`)
          list = b.type
        }
        parts.push(`<li>${runsToHtml(b.runs)}</li>`)
      } else if (b.type === 'quote') parts.push(`<blockquote><p>${runsToHtml(b.runs)}</p></blockquote>`)
      else if (b.type === 'p') {
        parts.push(`<p${first ? ' class="first"' : ''}>${runsToHtml(b.runs) || '&#160;'}</p>`)
        first = false
      } else {
        parts.push(`<${b.type === 'h1' ? 'h2' : 'h3'}>${runsToHtml(b.runs)}</${b.type === 'h1' ? 'h2' : 'h3'}>`)
        first = true
      }
    }
    if (list) parts.push(`</${list}>`)
  })
  return parts.join('\n')
}

// ---------- Markdown & Text ----------

function runsToMd(runs: Run[]) {
  return runs
    .map((r) => {
      let t = r.text.replace(/([*_\\`])/g, '\\$1').replace(/\n/g, '  \n')
      if (!t.trim()) return t
      if (r.i) t = `*${t}*`
      if (r.b) t = `**${t}**`
      if (r.s) t = `~~${t}~~`
      return t
    })
    .join('')
}

export function toMarkdown(book: Book, o: CompileOptions): string {
  const out: string[] = []
  if (o.titlePage) {
    out.push(`# ${book.title}`)
    if (book.subtitle) out.push(`*${book.subtitle}*`)
    if (book.author) out.push(book.author)
    out.push('')
  }
  book.chapters.forEach((c, ci) => {
    const h = chapterHeading(c, ci, o.headingStyle)
    if (h) out.push(`## ${h[0]}${h[1] ? ': ' + h[1] : ''}`, '')
    c.scenes.forEach((s, si) => {
      if (si > 0) out.push(o.separator || '&nbsp;', '')
      if (o.sceneTitles) out.push(`### ${s.title}`, '')
      for (const b of s.blocks) {
        if (b.type === 'hr') out.push(o.separator || '&nbsp;')
        else if (b.type === 'quote') out.push('> ' + runsToMd(b.runs))
        else if (b.type === 'ul') out.push('- ' + runsToMd(b.runs))
        else if (b.type === 'ol') out.push('1. ' + runsToMd(b.runs))
        else if (b.type === 'p') out.push(runsToMd(b.runs))
        else out.push('#### ' + runsToMd(b.runs))
        out.push('')
      }
    })
  })
  return out.join('\n')
}

export function toText(book: Book, o: CompileOptions): string {
  const out: string[] = []
  if (o.titlePage) out.push(book.title.toUpperCase(), book.subtitle, book.author, '', '')
  book.chapters.forEach((c, ci) => {
    const h = chapterHeading(c, ci, o.headingStyle)
    if (h) out.push('', h[0] + (h[1] ? ' – ' + h[1] : ''), '')
    c.scenes.forEach((s, si) => {
      if (si > 0) out.push('', o.separator, '')
      if (o.sceneTitles) out.push(s.title, '')
      for (const b of s.blocks) {
        if (b.type === 'hr') out.push('', o.separator, '')
        else out.push((b.type === 'ul' ? '• ' : '') + b.runs.map((r) => r.text).join(''))
      }
    })
  })
  return out.filter((l, i, a) => !(l === '' && a[i - 1] === '' && a[i - 2] === '')).join('\n')
}
