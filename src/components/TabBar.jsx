import { useEffect, useState } from 'react'

const I = {
  tisch: <><ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M3 12v2c0 3.3 4 6 9 6s9-2.7 9-6v-2"/></>,
  abende: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></>,
  ich: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  rangliste: <><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/></>,
}

export const TABS = [
  { id: 'tisch', label: 'Tisch' },
  { id: 'abende', label: 'Abende' },
  { id: 'rangliste', label: 'Rangliste' },
  { id: 'ich', label: 'Ich' },
]

export default function TabBar({ active, onChange }) {
  const [hidden, setHidden] = useState(false)

  // Bei offener Tastatur ausblenden
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setHidden(vv.height < window.innerHeight * 0.75)
    vv.addEventListener('resize', update)
    return () => vv.removeEventListener('resize', update)
  }, [])

  if (hidden) return null
  return (
    <nav className="tab-bar" aria-label="Hauptnavigation">
      {TABS.map(t => (
        <button key={t.id} className={`tab-btn ${active === t.id ? 'active' : ''}`} aria-current={active === t.id ? 'page' : undefined} onClick={() => onChange(t.id)}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{I[t.id]}</svg>
          <span>{t.label}</span>
          <span className="dot" aria-hidden="true" />
        </button>
      ))}
    </nav>
  )
}
