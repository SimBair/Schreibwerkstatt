import type { Book, CompileOptions, Run } from './book'
import { chapterHeading } from './book'
import type { Layout } from './formats'

/** Erzeugt eine Word-Datei (.docx). Die Bibliothek wird erst bei Bedarf geladen. */
export async function toDocx(book: Book, o: CompileOptions, layout: Layout): Promise<Blob> {
  const d = await import('docx')
  const mm = d.convertMillimetersToTwip
  const size = Math.round(layout.size * 2) // Halbpunkte
  const lineTwips = Math.round(240 * layout.line)
  const align = layout.justify ? d.AlignmentType.JUSTIFIED : d.AlignmentType.LEFT

  const runs = (rs: Run[], extra: Record<string, unknown> = {}) =>
    rs.flatMap((r) =>
      r.text.split('\n').map(
        (part, i) =>
          new d.TextRun({
            text: part,
            break: i > 0 ? 1 : undefined,
            bold: r.b,
            italics: r.i,
            underline: r.u ? {} : undefined,
            strike: r.s,
            ...extra,
          }),
      ),
    )

  const children: InstanceType<typeof d.Paragraph>[] = []
  const sep = () =>
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { before: 240, after: 240 },
      children: [new d.TextRun(o.separator || ' ')],
    })

  if (o.titlePage) {
    children.push(
      new d.Paragraph({ spacing: { before: mm(layout.page[1] / 4) }, alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ text: book.title, size: size * 2, bold: true })] }),
    )
    if (book.subtitle)
      children.push(new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { before: 240 }, children: [new d.TextRun({ text: book.subtitle, size: Math.round(size * 1.3), italics: true })] }))
    if (book.author)
      children.push(new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { before: 720 }, children: [new d.TextRun({ text: book.author, size: Math.round(size * 1.2) })] }))
  }

  book.chapters.forEach((c, ci) => {
    const h = chapterHeading(c, ci, o.headingStyle)
    const breakBefore = o.titlePage || ci > 0
    if (h) {
      children.push(
        new d.Paragraph({
          heading: d.HeadingLevel.HEADING_1,
          pageBreakBefore: breakBefore,
          alignment: d.AlignmentType.CENTER,
          spacing: { before: layout.id === 'normseite' ? 0 : mm(layout.page[1] / 8), after: h[1] ? 120 : 480 },
          children: [new d.TextRun({ text: h[0], size: Math.round(size * 1.6), bold: true })],
        }),
      )
      if (h[1])
        children.push(
          new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { after: 480 }, children: [new d.TextRun({ text: h[1], size: Math.round(size * 1.25), italics: true })] }),
        )
    } else if (breakBefore && ci > 0) {
      children.push(sep())
    }
    c.scenes.forEach((s, si) => {
      if (si > 0) children.push(sep())
      if (o.sceneTitles)
        children.push(new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, spacing: { before: 240, after: 240 }, children: [new d.TextRun({ text: s.title, bold: true, size: Math.round(size * 1.15) })] }))
      let first = true
      for (const b of s.blocks) {
        if (b.type === 'hr') {
          children.push(sep())
          first = true
        } else if (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') {
          children.push(new d.Paragraph({ spacing: { before: 240, after: 120 }, keepNext: true, children: runs(b.runs, { bold: true }) }))
          first = true
        } else if (b.type === 'quote') {
          children.push(new d.Paragraph({ alignment: align, indent: { left: mm(10), right: mm(10) }, spacing: { before: 120, after: 120, line: lineTwips }, children: runs(b.runs) }))
        } else if (b.type === 'ul' || b.type === 'ol') {
          children.push(new d.Paragraph({ indent: { left: mm(8), hanging: mm(4) }, spacing: { line: lineTwips }, children: [new d.TextRun(b.type === 'ul' ? '•\t' : '–\t'), ...runs(b.runs)] }))
        } else {
          children.push(
            new d.Paragraph({
              alignment: align,
              spacing: { line: lineTwips, after: 0 },
              indent: first ? undefined : { firstLine: mm(layout.indent) },
              children: runs(b.runs),
            }),
          )
          first = false
        }
      }
    })
  })

  const pageNumber = new d.Footer({
    children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ children: [d.PageNumber.CURRENT], size: Math.round(size * 0.85) })] })],
  })
  const header = layout.header
    ? new d.Header({
        children: [
          new d.Paragraph({
            alignment: d.AlignmentType.RIGHT,
            children: [new d.TextRun({ text: [book.author, book.title].filter(Boolean).join(' – '), size: 20 })],
          }),
        ],
      })
    : undefined

  const doc = new d.Document({
    creator: book.author || 'Schreibwerkstatt',
    title: book.title,
    styles: {
      default: { document: { run: { font: layout.font, size }, paragraph: { spacing: { line: lineTwips } } } },
    },
    sections: [
      {
        properties: {
          titlePage: o.titlePage,
          page: {
            size: { width: mm(layout.page[0]), height: mm(layout.page[1]) },
            margin: { top: mm(layout.margin[0]), right: mm(layout.margin[1]), bottom: mm(layout.margin[2]), left: mm(layout.margin[3]) },
          },
        },
        headers: header ? { default: header, first: new d.Header({ children: [] }) } : undefined,
        footers: { default: pageNumber, first: new d.Footer({ children: [] }) },
        children,
      },
    ],
  })
  return d.Packer.toBlob(doc)
}
