import { useEffect, useRef, useState } from 'react'

/*
 * Schreib-Sprint: eine feste Zeit konzentriert schreiben. Gezählt werden die
 * heute geschriebenen Wörter dieses Projekts (aus der Tagesstatistik).
 * Ein laufender Sprint übersteht auch ein Neuladen der App.
 */

interface Sprint {
  pid: string
  endAt: number
  minutes: number
  startWords: number
}
interface SprintResult {
  date: number
  minutes: number
  words: number
}

const KEY = 'sprint'
const HISTORY = 'sprint-history'

function load<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(k) || '') as T
  } catch {
    return fallback
  }
}
function store(k: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* egal */
  }
}

function beep() {
  try {
    const ctx = new AudioContext()
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.15, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.2)
    })
  } catch {
    /* kein Ton möglich */
  }
}

export default function SprintTimer({ pid, todayWords }: { pid: string; todayWords: number }) {
  const [sprint, setSprint] = useState<Sprint | null>(() => {
    const s = load<Sprint | null>(KEY, null)
    return s && s.pid === pid ? s : null
  })
  const [now, setNow] = useState(Date.now())
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<SprintResult | null>(null)
  const wordsRef = useRef(todayWords)
  wordsRef.current = todayWords

  useEffect(() => {
    if (!sprint) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [sprint])

  useEffect(() => {
    if (sprint && now >= sprint.endAt) {
      const r = { date: Date.now(), minutes: sprint.minutes, words: Math.max(0, wordsRef.current - sprint.startWords) }
      store(HISTORY, [r, ...load<SprintResult[]>(HISTORY, [])].slice(0, 20))
      store(KEY, null)
      setSprint(null)
      setResult(r)
      beep()
    }
  }, [now, sprint])

  const start = (minutes: number) => {
    const s = { pid, minutes, endAt: Date.now() + minutes * 60000, startWords: todayWords }
    store(KEY, s)
    setSprint(s)
    setNow(Date.now())
    setOpen(false)
  }
  const stop = () => {
    store(KEY, null)
    setSprint(null)
  }

  const left = sprint ? Math.max(0, sprint.endAt - now) : 0
  const mm = String(Math.floor(left / 60000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0')
  const written = sprint ? Math.max(0, todayWords - sprint.startWords) : 0
  const history = load<SprintResult[]>(HISTORY, [])

  return (
    <span className="sprint">
      {sprint ? (
        <button className="sprint-run" onClick={() => setOpen(!open)} title="Sprint läuft" data-menu-toggle>
          ⏱ {mm}:{ss} · +{written}
        </button>
      ) : (
        <button className="ghost" onClick={() => setOpen(!open)} title="Schreib-Sprint starten">
          ⏱
        </button>
      )}
      {open && (
        <div className="popover">
          {sprint ? (
            <>
              <p>
                Noch {mm}:{ss} – bisher <strong>{written}</strong> Wörter.
              </p>
              <button onClick={stop}>Sprint abbrechen</button>
            </>
          ) : (
            <>
              <strong>Schreib-Sprint</strong>
              <p className="muted small-text">Wie lange möchtest du am Stück schreiben?</p>
              <div className="sprint-options">
                {[5, 10, 15, 25, 45, 60].map((m) => (
                  <button key={m} onClick={() => start(m)}>
                    {m} Min.
                  </button>
                ))}
              </div>
              {history.length > 0 && (
                <>
                  <p className="muted small-text">Letzte Sprints</p>
                  <ul className="sprint-history">
                    {history.slice(0, 5).map((h) => (
                      <li key={h.date}>
                        {new Date(h.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}: {h.words}{' '}
                        Wörter in {h.minutes} Min.
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          <button className="link" onClick={() => setOpen(false)}>
            Schließen
          </button>
        </div>
      )}
      {result && (
        <div className="modal-scrim" onClick={() => setResult(null)}>
          <div className="modal sprint-result" onClick={(e) => e.stopPropagation()}>
            <div className="modal-body">
              <div className="big-emoji">🎉</div>
              <h2>Sprint geschafft!</h2>
              <p>
                <strong>{result.words.toLocaleString('de-DE')}</strong> Wörter in {result.minutes} Minuten
                <br />
                <span className="muted">≈ {Math.round(result.words / result.minutes)} Wörter pro Minute</span>
              </p>
              <button className="primary" onClick={() => setResult(null)}>
                Weiter
              </button>
            </div>
          </div>
        </div>
      )}
    </span>
  )
}
