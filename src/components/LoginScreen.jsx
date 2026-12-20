import { useEffect, useMemo, useState } from 'react'
import Avatar from './Avatar'
import { db } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

// Profil-Login wie bei Netflix: Avatar antippen, PIN eingeben.
// Beim ersten Mal übernimmt man sein Profil mit dem Einladungscode und legt eine PIN fest.
export default function LoginScreen({ avatars }) {
  const { players, signIn, claim, enterGuest } = useAuth()
  const [counts, setCounts] = useState({})
  const [showAll, setShowAll] = useState(false)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState(null)

  useEffect(() => {
    db.from('poker_sessions').select('player_id').then(({ data }) => {
      const c = {}
      ;(data || []).forEach(r => { c[r.player_id] = (c[r.player_id] || 0) + 1 })
      setCounts(c)
    })
  }, [])

  const sorted = useMemo(() => [...players].sort((a, b) =>
    (!!b.user_id - !!a.user_id) || ((counts[b.id] || 0) - (counts[a.id] || 0)) || a.name.localeCompare(b.name)
  ), [players, counts])

  // Stammspieler zuerst, Einmal-Gäste erst nach "Alle Spieler"
  const regulars = sorted.filter(p => p.user_id || (counts[p.id] || 0) >= 5)
  const list = showAll
    ? sorted.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    : regulars

  if (picked) {
    return <PinPanel player={picked} avatars={avatars} onBack={() => setPicked(null)} signIn={signIn} claim={claim} />
  }

  return (
    <div style={{ minHeight: '100dvh', padding: '48px 18px 32px', maxWidth: 520, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div style={{ fontSize: '2.6rem', lineHeight: 1 }}>♠</div>
        <div className="font-display" style={{ fontSize: '1.15rem', letterSpacing: '0.25em', color: 'var(--gold)', marginTop: 6 }}>ALL IN</div>
        <div className="font-display" style={{ fontSize: '0.8rem', letterSpacing: '0.18em', color: 'var(--text-muted)', marginTop: 18 }}>WER BIST DU?</div>
      </div>

      {showAll && (
        <input className="input-field" placeholder="Name suchen…" value={search}
          onChange={e => setSearch(e.target.value)} style={{ marginBottom: 16 }} autoFocus />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(86px, 1fr))', gap: '18px 10px' }}>
        {list.map(p => (
          <button key={p.id} onClick={() => setPicked(p)} style={{
            background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 0,
          }}>
            <div style={{ position: 'relative' }}>
              <Avatar name={p.name} avatars={avatars} size={68} />
              {!p.user_id && (
                <span style={{
                  position: 'absolute', bottom: -4, right: -4, background: 'var(--surface-raised)',
                  border: '1px solid rgba(201,168,76,0.4)', borderRadius: 10, fontSize: '0.6rem',
                  padding: '1px 5px', color: 'var(--gold)', fontFamily: 'Cinzel, serif',
                }}>NEU</span>
              )}
            </div>
            <span style={{ fontSize: '0.95rem', maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 32 }}>
        <button className="btn-ghost" onClick={() => { setShowAll(!showAll); setSearch('') }}>
          {showAll ? 'Nur Stammspieler' : `Alle Spieler (${players.length})`}
        </button>
        <button onClick={enterGuest} style={{
          background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer',
          fontSize: '0.9rem', padding: 8, textDecoration: 'underline',
        }}>
          Nur zuschauen (Gast)
        </button>
      </div>
    </div>
  )
}

function PinPanel({ player, avatars, onBack, signIn, claim }) {
  const isNew = !player.user_id
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const pinOk = /^\d{6}$/.test(pin)

  async function submit() {
    setError('')
    if (!pinOk) { setError('Die PIN hat 6 Ziffern'); return }
    if (isNew && !code.trim()) { setError('Einladungscode fehlt'); return }
    if (isNew && pin !== pin2) { setError('Die PINs stimmen nicht überein'); return }
    setBusy(true)
    try {
      if (isNew) await claim(player, code, pin)
      else await signIn(player, pin)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const pinInput = (value, set, placeholder, autoFocus) => (
    <input className="input-field" type="password" inputMode="numeric" autoComplete="off"
      maxLength={6} placeholder={placeholder} value={value} autoFocus={autoFocus}
      onChange={e => set(e.target.value.replace(/\D/g, '').slice(0, 6))}
      onKeyDown={e => e.key === 'Enter' && submit()}
      style={{ textAlign: 'center', fontSize: '1.6rem', letterSpacing: '0.5em', marginBottom: 12 }} />
  )

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ width: '100%', maxWidth: 360, padding: '32px 26px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <Avatar name={player.name} avatars={avatars} size={92} />
        </div>
        <div style={{ fontSize: '1.4rem', marginBottom: 4 }}>{player.name}</div>
        <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 22 }}>
          {isNew ? 'Profil übernehmen und eine 6-stellige PIN festlegen' : 'PIN eingeben'}
        </div>

        {isNew && (
          <input className="input-field" placeholder="Einladungscode" value={code}
            onChange={e => setCode(e.target.value)} autoFocus autoCapitalize="characters"
            style={{ textAlign: 'center', marginBottom: 12 }} />
        )}
        {pinInput(pin, setPin, isNew ? 'Neue PIN' : '••••••', !isNew)}
        {isNew && pinInput(pin2, setPin2, 'PIN wiederholen', false)}

        {error && <div style={{ color: '#e74c3c', fontSize: '0.85rem', marginBottom: 12 }}>✕ {error}</div>}

        <button className="btn-gold" style={{ width: '100%' }} onClick={submit} disabled={busy}>
          {busy ? '…' : isNew ? '♠ Profil übernehmen' : '♠ Einloggen'}
        </button>
        <button className="btn-ghost" style={{ width: '100%', marginTop: 10 }} onClick={onBack} disabled={busy}>
          ← Anderer Spieler
        </button>
        {!isNew && (
          <div style={{ marginTop: 18, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            PIN vergessen? Der Admin kann dein Profil zurücksetzen.
          </div>
        )}
      </div>
    </div>
  )
}
