import { useEffect, useMemo, useState } from 'react'
import PlayerAvatar from './PlayerAvatar'
import CardPad from './CardPad'
import Avatar from './Avatar'
import ThemeToggle from './ThemeToggle'
import InstallHint from './InstallHint'
import { fetchAll } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

// Profil-Login wie bei Netflix: Avatar antippen und drin sein.
// Nur Profile mit eigener PIN (z.B. der Admin) fragen nach der PIN.
const CACHE_KEY = 'poker_login_order'
function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') } catch { return null }
}

export default function LoginScreen({ avatars }) {
  const { players, signIn, enterGuest } = useAuth()
  // Letzte Zaehlung aus dem Speicher: Liste steht sofort in der richtigen Reihenfolge
  const cached = readCache()
  const [counts, setCounts] = useState(cached?.c || {})
  const [recent, setRecent] = useState(cached?.r || {})
  const [ready, setReady] = useState(!!cached)
  const [showAll, setShowAll] = useState(false)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  async function pick(p) {
    setError('')
    if (p.has_pin) { setPicked(p); return }
    setBusyId(p.id)
    try { await signIn(p) } catch (e) {
      setBusyId(null)
      // Sicherheitsnetz: Profil hat doch einen Code (Schloss fehlt in der DB) -> Code abfragen
      if (/invalid/i.test(e.message)) { setPicked({ ...p, has_pin: true }); return }
      setError(p.name + ': ' + e.message)
    }
  }

  // Sortierung nach Aktivitaet: Abende der letzten 3 Monate, danach Abende insgesamt
  useEffect(() => {
    fetchAll('poker_sessions', 'id, player_id, date').then(({ data, error }) => {
      if (error) { setReady(true); return }
      const since = new Date(); since.setMonth(since.getMonth() - 3)
      const sinceStr = since.getFullYear() + '-' + String(since.getMonth() + 1).padStart(2, '0') + '-' + String(since.getDate()).padStart(2, '0')
      const c = {}, r = {}
      ;(data || []).forEach(row => {
        c[row.player_id] = (c[row.player_id] || 0) + 1
        if (row.date >= sinceStr) r[row.player_id] = (r[row.player_id] || 0) + 1
      })
      setCounts(c); setRecent(r); setReady(true)
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ c, r })) } catch {}
    })
  }, [])

  const sorted = useMemo(() => [...players].sort((a, b) =>
    ((recent[b.id] || 0) - (recent[a.id] || 0)) || ((counts[b.id] || 0) - (counts[a.id] || 0)) || a.name.localeCompare(b.name)
  ), [players, counts, recent])

  // Stammspieler zuerst, Einmal-Gäste erst nach "Alle Spieler"
  const regulars = sorted.filter(p => p.user_id || (recent[p.id] || 0) > 0 || (counts[p.id] || 0) >= 5)
  const list = showAll
    ? sorted.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    : regulars

  if (picked) {
    return <PinPanel player={picked} avatars={avatars} onBack={() => setPicked(null)} signIn={signIn} />
  }

  return (
    <div style={{ minHeight: '100dvh', padding: 'calc(18px + env(safe-area-inset-top)) 18px 32px', maxWidth: 520, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}><InstallHint /><ThemeToggle /></div>
      <div style={{ textAlign: 'center', marginBottom: 26 }}>
        <div aria-hidden="true" className="hero" style={{ width: 64, height: 64, borderRadius: 22, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, color: '#E8C97A' }}>♠</div>
        <div className="section-label" style={{ marginTop: 16, marginBottom: 4 }}>All In · Poker Club</div>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 400, letterSpacing: '0.03em' }}>Wer spielt <b style={{ fontWeight: 700, color: 'var(--gold)' }}>heute?</b></h1>
      </div>

      <button onClick={enterGuest} className="guest-btn">
        <span aria-hidden="true" style={{ fontSize: 22 }}>👀</span>
        <span style={{ flex: 1, textAlign: 'left' }}>
          <span style={{ display: 'block', fontWeight: 600, fontSize: '0.98rem' }}>Nur schauen</span>
          <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Ohne Profil reinschauen: Abende, Rangliste, Statistik</span>
        </span>
        <span aria-hidden="true" style={{ color: 'var(--gold)', fontSize: '1.2rem' }}>›</span>
      </button>
      <div className="section-label" style={{ margin: '22px 0 10px 4px' }}>Oder dein Profil antippen</div>

      {showAll && (
        <input className="input-field" placeholder="Name suchen…" value={search}
          onChange={e => setSearch(e.target.value)} style={{ marginBottom: 16 }} autoFocus />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(98px, 1fr))', gap: 10 }}>
        {(!ready || !players.length) && Array.from({ length: 9 }, (_, i) => (
          <div key={'sk' + i} aria-hidden="true" style={{
            height: 112, borderRadius: 20, background: 'var(--surface)', border: '1px solid var(--border)',
            animation: 'skPulse 1.4s ease-in-out infinite',
          }} />
        ))}
        {ready && players.length > 0 && list.map(p => (
          <button key={p.id} onClick={() => pick(p)} disabled={!!busyId} style={{
            opacity: busyId && busyId !== p.id ? 0.4 : 1,
            background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, boxShadow: 'var(--shadow)',
            cursor: 'pointer', color: 'var(--text-primary)', fontFamily: 'Inter, sans-serif',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '14px 4px 12px',
          }}>
            <div style={{ position: 'relative' }}>
              <PlayerAvatar name={p.name} avatars={avatars} size={60} gap="var(--surface)" />
              {p.has_pin && (
                <span style={{
                  position: 'absolute', bottom: -2, right: -2, background: 'var(--surface-raised)',
                  border: '1px solid rgba(var(--gold-rgb),0.4)', borderRadius: '50%', fontSize: '0.65rem',
                  width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>🔒</span>
              )}
              {busyId === p.id && (
                <span style={{
                  position: 'absolute', inset: 0, borderRadius: '50%', background: 'rgba(0,0,0,0.55)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)',
                }}><span style={{ animation: 'spin 1s linear infinite' }}>♠</span></span>
              )}
            </div>
            <span style={{ fontSize: '0.95rem', maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
          </button>
        ))}
      </div>

      {error && <div style={{ color: 'var(--neg)', fontSize: '0.85rem', textAlign: 'center', marginTop: 20 }}>✕ {error}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 32 }}>
        <button className="btn-ghost" onClick={() => { setShowAll(!showAll); setSearch('') }}>
          {showAll ? 'Nur Stammspieler' : `Alle Spieler (${players.length})`}
        </button>
      </div>
    </div>
  )
}

function PinPanel({ player, avatars, onBack, signIn }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(code = pin) {
    setError('')
    if (!/^\d{4,6}$/.test(code)) { setError('Der Code hat 4 Ziffern'); return }
    setBusy(true)
    try { await signIn(player, code) } catch (e) { setError(e.message); setBusy(false) }
  }

  // Bei 4 Ziffern direkt pruefen. Aeltere, laengere PINs: einfach weitertippen und ✓ druecken.
  function change(v) {
    setError('')
    setPin(v)
    if (v.length === 4) submit(v)
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ width: '100%', maxWidth: 360, padding: '28px 22px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
          <Avatar name={player.name} avatars={avatars} size={76} />
        </div>
        <div style={{ fontSize: '1.3rem', marginBottom: 2 }}>{player.name}</div>
        <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 16 }}>🔒 Code eingeben</div>

        <CardPad value={pin} onChange={change} onSubmit={() => submit()} max={6} dots={4} busy={busy} error={!!error} />

        <div style={{ minHeight: 22, marginTop: 12 }}>
          {error && <div style={{ color: 'var(--neg)', fontSize: '0.85rem' }}>✕ {error}</div>}
        </div>

        <button className="btn-ghost" style={{ width: '100%', marginTop: 6 }} onClick={onBack} disabled={busy}>
          ← Anderer Spieler
        </button>
        <div style={{ marginTop: 14, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Code vergessen? Der Admin kann dein Profil zurücksetzen.
        </div>
      </div>
    </div>
  )
}
