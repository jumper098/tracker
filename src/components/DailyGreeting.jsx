import { useEffect, useState } from 'react'
import PlayerAvatar from './PlayerAvatar'
import { useAuth } from '../context/AuthContext'
import { badgesFor, badgeName } from '../lib/looks'
import { ACHIEVEMENTS } from '../lib/achievements'
import { isStandalone } from './InstallHint'

const profitOf = s => (Number(s.cash_out) || 0) - (Number(s.buy_in) || 0)
const eur = n => Math.abs(Math.round(n)).toLocaleString('de-DE') + ' €'
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

function snapshot(name, sessions, tournaments) {
  const season = sessions.length ? sessions.reduce((m, s) => s.date > m ? s.date : m, '').slice(0, 4) : String(new Date().getFullYear())
  const totals = {}
  sessions.filter(s => s.date.startsWith(season)).forEach(s => { const k = s.player_name.trim(); totals[k] = (totals[k] || 0) + profitOf(s) })
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1])
  const idx = ranking.findIndex(([n]) => n === name)
  return {
    day: today(), season, rank: idx + 1, players: ranking.length,
    profit: totals[name] || 0, gap: idx > 0 ? ranking[idx - 1][1] - ranking[idx][1] : 0,
    nights: new Set(sessions.map(s => s.date)).size,
    badges: [...badgesFor(name, sessions, tournaments)],
  }
}

const greet = () => { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend' }

// Persoenliche Begruessung, nur beim ersten Oeffnen am Tag
export default function DailyGreeting({ sessions, tournaments, avatars, onOpenLook }) {
  const { me } = useAuth()
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!me || !sessions.length) return
    const key = 'poker_greet_' + me.id
    let prev = null
    try { prev = JSON.parse(localStorage.getItem(key) || 'null') } catch {}
    if (prev && prev.day === today()) return
    const now = snapshot(me.name, sessions, tournaments)
    localStorage.setItem(key, JSON.stringify(now))
    const show = () => setData({ prev, now })
    // Nicht gleichzeitig mit dem Install-Hinweis
    if (isStandalone() || sessionStorage.getItem('poker_install_hint_seen')) { show(); return }
    window.addEventListener('poker-install-closed', show, { once: true })
    return () => window.removeEventListener('poker-install-closed', show)
  }, [me?.id, sessions.length])

  if (!data || !me) return null
  const { prev, now } = data
  const items = []
  const newBadges = prev ? now.badges.filter(b => !prev.badges.includes(b)) : []
  const newNights = prev ? now.nights - prev.nights : 0

  if (now.rank > 0) {
    let t = `Du bist Platz ${now.rank} von ${now.players} in der Saison ${now.season}`
    if (prev && prev.season === now.season && prev.rank && prev.rank !== now.rank) t += prev.rank > now.rank ? ` – ${prev.rank - now.rank} nach oben!` : ` (vorher ${prev.rank})`
    items.push({ icon: now.rank === 1 ? '👑' : '📈', text: t })
    if (now.rank > 1) items.push({ icon: '🎯', text: `Noch ${eur(now.gap)} bis Platz ${now.rank - 1}` })
  } else {
    items.push({ icon: '♠', text: `In der Saison ${now.season} warst du noch nicht dabei. Zeit für einen Abend!` })
  }
  if (newNights > 0) items.push({ icon: '🗓', text: newNights === 1 ? 'Seit deinem letzten Besuch gab es einen neuen Abend' : `Seit deinem letzten Besuch gab es ${newNights} neue Abende` })
  newBadges.forEach(id => { const a = ACHIEVEMENTS.find(x => x.id === id); items.push({ icon: a?.icon || '⭐', text: `Neues Abzeichen: ${badgeName(id)}`, hot: true }) })
  if (!prev) items.push({ icon: '✦', text: `Du hast ${now.badges.length} Abzeichen. Damit schaltest du Rahmen, Kartenrücken und Titel frei.`, hot: true })

  const close = () => setData(null)
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 660, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={close}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, background: 'var(--sheet)', border: '1px solid var(--border)', borderRadius: '26px 26px 0 0', padding: '10px 18px calc(22px + env(safe-area-inset-bottom))' }}>
        <div style={{ width: 40, height: 5, borderRadius: 3, background: 'rgba(var(--fg-rgb),0.18)', margin: '0 auto 16px' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <PlayerAvatar name={me.name} avatars={avatars} size={52} gap="var(--sheet)" />
          <div>
            <div className="section-label" style={{ margin: 0 }}>{greet()}</div>
            <div className="font-display" style={{ fontSize: '1.5rem', color: 'var(--text-primary)' }}>{me.name}</div>
          </div>
        </div>
        <div className="list-card" style={{ marginBottom: 16 }}>
          {items.map((it, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--border)' : 'none', background: it.hot ? 'rgba(var(--gold-rgb),0.08)' : 'transparent' }}>
              <span style={{ fontSize: 18, width: 24, textAlign: 'center' }}>{it.icon}</span>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>{it.text}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {(newBadges.length > 0 || !prev) && <button className="btn-ghost" style={{ flex: 1 }} onClick={() => { close(); onOpenLook && onOpenLook() }}>✦ Look anpassen</button>}
          <button className="btn-gold" style={{ flex: 1 }} onClick={close}>Los geht's</button>
        </div>
      </div>
    </div>
  )
}
