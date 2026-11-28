import { useState } from 'react'
import { TEMPLATES } from '../templates'
import Modal from './Modal'

export default function NewProjectDialog({
  onCreate,
  onClose,
}: {
  onCreate: (title: string, templateId: string) => void
  onClose: () => void
}) {
  const [title, setTitle] = useState('')
  const [tpl, setTpl] = useState('blank')
  return (
    <Modal title="Neues Projekt" onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          onCreate(title.trim(), tpl)
          onClose()
        }}
      >
        <label className="field">
          <span>Titel</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mein Roman" />
        </label>
        <p className="field-label">Struktur</p>
        <div className="template-grid">
          {TEMPLATES.map((t) => (
            <button
              type="button"
              key={t.id}
              className={`template-card${tpl === t.id ? ' active' : ''}`}
              onClick={() => setTpl(t.id)}
            >
              <strong>{t.name}</strong>
              <span className="muted small-text">{t.description}</span>
            </button>
          ))}
        </div>
        <p className="muted small-text">
          Die Vorlage legt Ordner und Szenen mit kurzen Hinweisen in der Synopsis an. Du kannst alles danach frei
          ändern. Die Ordner Figuren, Orte, Weltenbau und Notizen sind immer dabei.
        </p>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="primary" disabled={!title.trim()}>
            Anlegen
          </button>
        </div>
      </form>
    </Modal>
  )
}
