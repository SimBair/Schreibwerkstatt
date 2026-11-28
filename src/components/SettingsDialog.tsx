import { setSettings, useSettings, type Settings } from '../settings'
import Modal from './Modal'

function Seg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}

export default function SettingsDialog({ onClose }: { onClose: () => void }) {
  const s = useSettings()
  return (
    <Modal title="Darstellung" onClose={onClose}>
      <div className="settings">
        <label>
          <span>Farbschema</span>
          <Seg<Settings['theme']>
            value={s.theme}
            onChange={(theme) => setSettings({ theme })}
            options={[
              ['auto', 'Automatisch'],
              ['light', 'Hell'],
              ['sepia', 'Sepia'],
              ['dark', 'Dunkel'],
            ]}
          />
        </label>
        <label>
          <span>Schrift im Editor</span>
          <Seg<Settings['font']>
            value={s.font}
            onChange={(font) => setSettings({ font })}
            options={[
              ['serif', 'Serif'],
              ['sans', 'Sans'],
              ['mono', 'Schreibmaschine'],
            ]}
          />
        </label>
        <label>
          <span>Schriftgröße: {s.fontSize} px</span>
          <input
            type="range"
            min={14}
            max={28}
            value={s.fontSize}
            onChange={(e) => setSettings({ fontSize: Number(e.target.value) })}
          />
        </label>
        <label>
          <span>Zeilenbreite</span>
          <Seg<Settings['width']>
            value={s.width}
            onChange={(width) => setSettings({ width })}
            options={[
              ['narrow', 'Schmal'],
              ['normal', 'Normal'],
              ['wide', 'Breit'],
            ]}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={s.typewriter} onChange={(e) => setSettings({ typewriter: e.target.checked })} />
          <span>Schreibmaschinen-Modus (aktuelle Zeile bleibt in der Mitte)</span>
        </label>
        <p className="muted small-text">Diese Einstellungen gelten nur für dieses Gerät.</p>
      </div>
    </Modal>
  )
}
