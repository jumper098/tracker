import { useMemo, useState } from 'react'
import Avatar from './Avatar'

// Spielerauswahl fuer Cash-Abend und Turnier: oben nur, wer im letzten halben Jahr
// mindestens 2-mal dabei war (sortiert nach Haeufigkeit), der Rest erst nach "Weitere Spieler".
export default function PlayerPicker({ players, sessions = [], tournaments = [], selected, onToggle, avatars = {}, months = 6, minCount = 2 }) {
  const [showMore, setShowMore] = useState(false)

  const { active, others, recent } = useMemo(() => {
    const since = new Date(); since.setMonth(since.getMonth() - months)
    const sinceStr = since.toISOString().slice(0, 10)
    const recent = {}
    const add = n => { if (n) recent[n] = (recent[n] || 0) + 1 }
    sessions.forEach(s => { if (s.date >= sinceStr) add(s.player_name) })
    tournaments.forEach(t => { if ((t.date || '') >= sinceStr) (t.players || []).forEach(p => add(typeof p === 'string' ? p : p?.name)) })
    const active = players.filter(n => (recent[n] || 0) >= minCount).sort((a, b) => recent[b] - recent[a] || a.localeCompare(b))
    const others = players.filter(n => (recent[n] || 0) < minCount).sort((a, b) => a.localeCompare(b))
    return { active, others, recent }
  }, [players, sessions, tournaments, months, minCount])

  // Ausgewaehlte "weitere" Spieler bleiben sichtbar, auch wenn zugeklappt
  const extraSelected = others.filter(n => selected.includes(n))
  const list = showMore ? [...active, ...others] : [...active, ...extraSelected]

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {list.map(name => {
          const sel = selected.includes(name)
          return (
            <button key={name} onClick={() => onToggle(name)} aria-pressed={sel}
              style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 12px 6px 6px', borderRadius: 20, cursor: 'pointer', fontSize: '0.88rem',
                fontFamily: 'Inter, sans-serif',
                border: `1px solid ${sel ? 'rgba(var(--gold-rgb),0.6)' : 'var(--border)'}`,
                background: sel ? 'rgba(var(--gold-rgb),0.15)' : 'rgba(var(--fg-rgb),0.03)',
                color: sel ? 'var(--gold)' : 'var(--text-primary)' }}>
              <Avatar name={name} avatars={avatars} size={24} />
              {name}
              {sel && <span aria-hidden="true">✓</span>}
            </button>
          )
        })}
        {active.length === 0 && !showMore && (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Im letzten halben Jahr hat niemand gespielt.</div>
        )}
      </div>
      {others.length > 0 && (
        <button className="link-btn" onClick={() => setShowMore(!showMore)} style={{ marginTop: 10, padding: '10px 0 0', justifyContent: 'flex-start' }}>
          {showMore ? 'Weniger anzeigen' : `+ Weitere Spieler (${others.length - extraSelected.length})`}
        </button>
      )}
    </>
  )
}
