import { createPortal } from 'react-dom'
import type { Book, CompileOptions } from '../export/book'
import { chapterHtml, esc } from '../export/book'
import type { Layout } from '../export/formats'

/**
 * Druckansicht für den PDF-Export: Über „Drucken“ lässt sich das Manuskript
 * auf iPad (Teilen → Drucken → Als PDF sichern) und PC als PDF speichern.
 */
export default function PrintPreview({
  book,
  options,
  layout,
  onClose,
}: {
  book: Book
  options: CompileOptions
  layout: Layout
  onClose: () => void
}) {
  const [w, h] = layout.page
  const [mt, mr, mb, ml] = layout.margin
  const css = `
@page { size: ${w}mm ${h}mm; margin: ${mt}mm ${mr}mm ${mb}mm ${ml}mm;
  @bottom-center { content: counter(page); font: ${layout.size * 0.85}pt ${layout.cssFont}; }
  ${layout.header ? `@top-right { content: "${esc([book.author, book.title].filter(Boolean).join(' – ')).replace(/"/g, '')}"; font: 9pt ${layout.cssFont}; }` : ''}
}
@page :first { @bottom-center { content: none; } @top-right { content: none; } }
@media print {
  #root { display: none !important; }
  .print-root { position: static !important; overflow: visible !important; background: none !important; }
  .print-bar { display: none !important; }
  .print-book { box-shadow: none !important; margin: 0 !important; padding: 0 !important; width: auto !important; }
}
.print-book {
  width: ${w}mm; padding: ${mt}mm ${mr}mm ${mb}mm ${ml}mm;
  font-family: ${layout.cssFont}; font-size: ${layout.size}pt; line-height: ${layout.line};
  text-align: ${layout.justify ? 'justify' : 'left'};
}
.print-book p { margin: 0; text-indent: ${layout.indent}mm; }
.print-book p.first, .print-book p.sep, .print-book h2 + p, .print-book h3 + p, .print-book .sep + p { text-indent: 0; }
`
  const body =
    (options.titlePage
      ? `<section class="pb-title"><h1>${esc(book.title)}</h1>${book.subtitle ? `<p class="pb-sub">${esc(book.subtitle)}</p>` : ''}${book.author ? `<p class="pb-author">${esc(book.author)}</p>` : ''}</section>`
      : '') +
    book.chapters
      .map((c, i) => `<section class="pb-chapter${i > 0 || options.titlePage ? ' break' : ''}">${chapterHtml(c, i, options)}</section>`)
      .join('')

  return createPortal(
    <div className="print-root">
      <style>{css}</style>
      <div className="print-bar">
        <strong>PDF-Vorschau · {layout.name}</strong>
        <span className="grow" />
        <span className="muted small-text hide-narrow">Im Druckdialog „Als PDF sichern“ wählen</span>
        <button className="primary" onClick={() => window.print()}>
          Drucken / Als PDF sichern
        </button>
        <button onClick={onClose}>Schließen</button>
      </div>
      <div className="print-book" lang="de" dangerouslySetInnerHTML={{ __html: body }} />
    </div>,
    document.body,
  )
}
