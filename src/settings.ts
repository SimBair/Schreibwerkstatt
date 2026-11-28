import { useEffect, useState } from 'react'

/** Geräte-Einstellungen (pro Gerät gespeichert, z. B. iPad anders als PC) */
export interface Settings {
  theme: 'auto' | 'light' | 'dark' | 'sepia'
  font: 'serif' | 'sans' | 'mono'
  fontSize: number
  width: 'narrow' | 'normal' | 'wide'
  typewriter: boolean
}

const DEFAULTS: Settings = { theme: 'auto', font: 'serif', fontSize: 19, width: 'normal', typewriter: false }
const KEY = 'settings'
const listeners = new Set<(s: Settings) => void>()

function read(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return DEFAULTS
  }
}

let current = read()

export function applySettings(s: Settings = current) {
  current = s
  const root = document.documentElement
  if (s.theme === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', s.theme)
  const fonts = {
    serif: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif",
    sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    mono: "'SF Mono', Menlo, Consolas, 'Courier New', monospace",
  }
  root.style.setProperty('--editor-font', fonts[s.font])
  root.style.setProperty('--editor-size', s.fontSize + 'px')
  root.style.setProperty('--editor-width', { narrow: '620px', normal: '760px', wide: '960px' }[s.width])
  const meta = document.querySelector('meta[name="theme-color"]')
  const isDark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  meta?.setAttribute('content', isDark ? '#23211e' : s.theme === 'sepia' ? '#e9dcc3' : '#efebe4')
}

export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* egal */
  }
  applySettings(current)
  listeners.forEach((l) => l(current))
}

export function useSettings(): Settings {
  const [s, setS] = useState(current)
  useEffect(() => {
    listeners.add(setS)
    return () => {
      listeners.delete(setS)
    }
  }, [])
  return s
}
