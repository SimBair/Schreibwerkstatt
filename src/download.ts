/** Datei zum Herunterladen anbieten (funktioniert auch auf dem iPad) */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export const safeFilename = (s: string) => s.replace(/[^\p{L}\p{N} _.,()-]/gu, '').trim() || 'Export'
