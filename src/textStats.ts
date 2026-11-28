/** Schätzungen für Seiten und Lesezeit */
export const WORDS_PER_NORMSEITE = 250 // ca. 1.800 Zeichen
export const WORDS_PER_BOOKPAGE = 300 // Taschenbuch
export const READING_WPM = 230

export function pageInfo(words: number) {
  const norm = words / WORDS_PER_NORMSEITE
  const book = words / WORDS_PER_BOOKPAGE
  const minutes = words / READING_WPM
  return {
    norm: Math.max(words ? 0.1 : 0, Math.round(norm * 10) / 10),
    book: Math.ceil(book),
    reading: formatMinutes(minutes),
  }
}

export function formatMinutes(min: number): string {
  if (min < 1) return min > 0 ? '< 1 Min.' : '0 Min.'
  if (min < 60) return `${Math.round(min)} Min.`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h} Std. ${m} Min.` : `${h} Std.`
}

/** einfache Wortzählung für HTML (für Ersetzungen außerhalb des Editors) */
export function countWords(html: string): number {
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  return (text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length
}
