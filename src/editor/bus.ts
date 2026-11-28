/*
 * Kleiner Nachrichtenkanal zwischen offenen Editoren und dem Rest der App:
 * - flushAllEditors(): offene Änderungen sofort speichern (z. B. vor Suchen & Ersetzen)
 * - contentReplaced(ids): Editoren dieser Texte laden ihren Inhalt neu
 */
const flushers = new Set<() => void>()
const reloaders = new Set<(ids: Set<string>) => void>()

export function registerFlusher(fn: () => void) {
  flushers.add(fn)
  return () => {
    flushers.delete(fn)
  }
}
export function flushAllEditors() {
  flushers.forEach((f) => f())
}
export function onContentReplaced(fn: (ids: Set<string>) => void) {
  reloaders.add(fn)
  return () => {
    reloaders.delete(fn)
  }
}
export function contentReplaced(ids: Iterable<string>) {
  const s = new Set(ids)
  reloaders.forEach((r) => r(s))
}
