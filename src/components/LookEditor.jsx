import { useMemo, useState } from 'react'
import PlayerAvatar from './PlayerAvatar'
import { useAuth } from '../context/AuthContext'
import { db } from '../lib/supabase'
import { showToast } from './Toast'
import { FRAMES, BACKS, backCss, backClass, badgesFor, badgeName, plusNights, isUnlocked, lockHint, unlockReason } from '../lib/looks'
import { ACHIEVEMENTS } from '../lib/achievements'

const LOCK = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>

// Eigener Look: Rahmen, Kartenruecken und Titel, freigeschaltet ueber Abzeichen
export default function LookEditor({ sessions = [], tournaments = [], avatars, onClose }) {
  const { me, reloadPlayers } = useAuth()
  const [tab, setTab] = useState('frame')
  const [look, setLook] = useState(() => ({ frame: 'gold', back: 'filz', title: '', ...(me?.look || {}) }))
  const [saving, setSaving] = useState(false)
  const owned = useMemo(() => me ? badgesFor(me.name, sessions, tournaments) : new Set(), [me, sessions, tournaments])
  const wins = useMemo(() => me ? plusNights(me.name, sessions) : 0, [me, sessions])
  if (!me) return null

  const ym = new Date().toISOString().slice(0, 7)
  const monthPlayed = sessions.some(s => s.player_name === me.name && String(s.date || '').startsWith(ym))
  const ctx = { owned, wins, name: me.name, monthPlayed }
  const isOpen = item => isUnlocked(item, ctx)
  const titles = ACHIEVEMENTS.filter(a => !a.meta || owned.has(a.id))
  const count = [...FRAMES, ...BACKS].filter(isOpen).length + owned.size

  async function save() {
    setSaving(true)
    const { error } = await db.rpc('set_my_look', { p_look: look })
    setSaving(false)
    if (error) { showToast('⚠ ' + error.message); return }
    await reloadPlayers()
    showToast('✓ Dein Look ist gespeichert')
    onClose()
  }

  const Tile = ({ open, active, onClick, children, label, hint, why }) => (
    <button onClick={open ? onClick : () => showToast('🔒 ' + hint)} aria-pressed={active}
      style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '12px 6px 10px', borderRadius: 16, cursor: 'pointer',
        background: active ? 'rgba(var(--gold-rgb),0.14)' : 'rgba(var(--fg-rgb),0.03)', border: `1px solid ${active ? 'rgba(var(--gold-rgb),0.6)' : 'var(--border)'}`,
        color: 'var(--text-primary)', fontFamily: 'Inter, sans-serif', opacity: open ? 1 : 0.5 }}>
      {children}
      <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{label}</span>
      {open && why && <span style={{ fontSize: '0.64rem', color: 'rgba(var(--gold-rgb),0.85)', textAlign: 'center', lineHeight: 1.2 }}>{why}</span>}
      {!open && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.64rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.2 }}>{LOCK} {hint}</span>}
    </button>
  )

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 650, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, maxHeight: '92dvh', overflowY: 'auto', background: 'var(--sheet)', border: '1px solid var(--border)',
        borderRadius: '26px 26px 0 0', padding: '10px 18px calc(24px + env(safe-area-inset-bottom))' }}>
        <div style={{ width: 40, height: 5, borderRadius: 3, background: 'rgba(var(--fg-rgb),0.18)', margin: '0 auto 14px' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <div className="section-label" style={{ margin: 0 }}>Dein Look</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{wins} Abende im Plus · {count} von {FRAMES.length + BACKS.length + ACHIEVEMENTS.length} freigeschaltet</div>
          </div>
          <button onClick={onClose} aria-label="Schließen" style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(var(--fg-rgb),0.07)', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>✕</button>
        </div>

        {/* Vorschau: so sehen dich die anderen */}
        <div className={'hero ' + backClass(look.back)} style={{ '--hero': backCss(look.back), padding: 18, display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <PlayerAvatar name={me.name} avatars={avatars} size={64} frame={look.frame} gap="rgba(0,0,0,.35)" />
          <div style={{ minWidth: 0 }}>
            <div className="font-display" style={{ fontSize: '1.3rem', color: '#F3EBD6' }}>{me.name}</div>
            {look.title ? <span className="player-title" style={{ marginTop: 6 }}>{badgeName(look.title)}</span>
              : <div style={{ fontSize: '0.78rem', color: 'rgba(243,235,214,.6)', marginTop: 4 }}>Kein Titel gewählt</div>}
          </div>
        </div>

        <div className="seg" role="tablist" style={{ margin: '0 0 14px' }}>
          {[['frame', 'Rahmen'], ['back', 'Kartenrücken'], ['title', 'Titel']].map(([id, l]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: tab === 'title' ? '1fr 1fr' : 'repeat(3, 1fr)', gap: 10 }}>
          {tab === 'frame' && FRAMES.map(f => (
            <Tile key={f.id} open={isOpen(f)} active={look.frame === f.id} onClick={() => setLook({ ...look, frame: f.id })} label={f.name} hint={lockHint(f, ctx)} why={unlockReason(f)}>
              <PlayerAvatar name={me.name} avatars={avatars} size={44} frame={f.id} gap="var(--sheet)" />
            </Tile>
          ))}
          {tab === 'back' && BACKS.map(b => (
            <Tile key={b.id} open={isOpen(b)} active={look.back === b.id} onClick={() => setLook({ ...look, back: b.id })} label={b.name} hint={lockHint(b, ctx)} why={unlockReason(b)}>
              <span className={b.anim ? 'back-anim back-' + b.anim : ''} style={{ width: '100%', height: 50, borderRadius: 10, background: b.css, border: '1px solid rgba(232,201,122,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(232,201,122,.5)', fontSize: 20 }}>♠</span>
            </Tile>
          ))}
          {tab === 'title' && (
            <>
              <Tile open active={!look.title} onClick={() => setLook({ ...look, title: '' })} label="Kein Titel"><span style={{ fontSize: 18 }}>—</span></Tile>
              {titles.map(a => (
                <Tile key={a.id} open={owned.has(a.id)} active={look.title === a.id} onClick={() => setLook({ ...look, title: a.id })} label={badgeName(a.id)} hint={a.desc} why={a.desc}>
                  <span style={{ fontSize: 20 }}>{a.icon}</span>
                </Tile>
              ))}
            </>
          )}
        </div>

        <button className="btn-gold" style={{ width: '100%', marginTop: 18 }} onClick={save} disabled={saving}>{saving ? '…' : 'Look speichern'}</button>
      </div>
    </div>
  )
}
