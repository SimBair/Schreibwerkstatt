import type { Book, CompileOptions } from './book'
import { chapterHeading, chapterHtml, esc } from './book'

const CSS = `body { font-family: serif; line-height: 1.5; margin: 0 5%; }
h1.chapter { text-align: center; margin: 3em 0 2em; font-size: 1.6em; page-break-before: always; }
.chapter-sub { display: block; font-size: 0.7em; font-style: italic; font-weight: normal; margin-top: 0.4em; }
h2.scene { font-size: 1.1em; margin: 1.5em 0 1em; }
p { margin: 0; text-indent: 1.3em; text-align: justify; }
p.first, h2 + p, h3 + p, .sep + p { text-indent: 0; }
p.sep { text-align: center; text-indent: 0; margin: 1.2em 0; }
blockquote { margin: 1em 2em; font-style: italic; }
blockquote p { text-indent: 0; }
.title-page { text-align: center; margin-top: 30%; }
.title-page h1 { font-size: 2em; }
.title-page .subtitle { font-style: italic; }
.title-page .author { margin-top: 3em; }
`

const xhtml = (title: string, body: string) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="de" lang="de">
<head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
${body}
</body>
</html>`

/** Erzeugt ein E-Book im EPUB-3-Format (mit NCX für ältere Lesegeräte). */
export async function toEpub(book: Book, o: CompileOptions): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const uuid = crypto.randomUUID()
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z')

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
  )
  const oebps = zip.folder('OEBPS')!
  oebps.file('style.css', CSS)

  const items: { id: string; href: string; title: string }[] = []
  if (o.titlePage) {
    oebps.file(
      'title.xhtml',
      xhtml(
        book.title,
        `<div class="title-page"><h1>${esc(book.title)}</h1>${book.subtitle ? `<p class="subtitle">${esc(book.subtitle)}</p>` : ''}${book.author ? `<p class="author">${esc(book.author)}</p>` : ''}</div>`,
      ),
    )
    items.push({ id: 'title', href: 'title.xhtml', title: 'Titelseite' })
  }
  book.chapters.forEach((c, i) => {
    const h = chapterHeading(c, i, o.headingStyle)
    const title = h ? [h[0], h[1]].filter(Boolean).join(': ') : c.title || `Teil ${i + 1}`
    const href = `chapter-${i + 1}.xhtml`
    oebps.file(href, xhtml(title, chapterHtml(c, i, o)))
    items.push({ id: `c${i + 1}`, href, title })
  })

  oebps.file(
    'nav.xhtml',
    xhtml(
      'Inhalt',
      `<nav epub:type="toc" id="toc"><h1>Inhalt</h1><ol>${items.map((it) => `<li><a href="${it.href}">${esc(it.title)}</a></li>`).join('')}</ol></nav>`,
    ),
  )
  oebps.file(
    'toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
<head><meta name="dtb:uid" content="urn:uuid:${uuid}"/></head>
<docTitle><text>${esc(book.title)}</text></docTitle>
<navMap>${items.map((it, i) => `<navPoint id="np${i + 1}" playOrder="${i + 1}"><navLabel><text>${esc(it.title)}</text></navLabel><content src="${it.href}"/></navPoint>`).join('')}</navMap>
</ncx>`,
  )
  oebps.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="de">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:${uuid}</dc:identifier>
    <dc:title>${esc(book.title)}</dc:title>
    ${book.author ? `<dc:creator>${esc(book.author)}</dc:creator>` : ''}
    <dc:language>de</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="css" href="style.css" media-type="text/css"/>
    ${items.map((it) => `<item id="${it.id}" href="${it.href}" media-type="application/xhtml+xml"/>`).join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${items.map((it) => `<itemref idref="${it.id}"/>`).join('\n    ')}
  </spine>
</package>`,
  )
  return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' })
}
