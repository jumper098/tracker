import { useMemo, useState } from 'react'
import Avatar from '../components/Avatar'
import PlayerAvatar, { PlayerNick } from '../components/PlayerAvatar'
import { NickInbox } from '../components/Nicknames'
import LookEditor from '../components/LookEditor'
import Wrapped, { wrappedStats } from '../components/Wrapped'
import { backCss, backClass, badgeName, FRAMES, BACKS, badgesFor, plusNights, isUnlocked } from '../lib/looks'
import { useAuth } from '../context/AuthContext'
import { ACHIEVEMENTS } from '../lib/achievements'

// "Ich": der eigene Player Pass. Damit sich das Einloggen lohnt, stehen hier
// die eigenen Zahlen im Vordergrund: Ergebnis, Kurve, Form, Rekorde, Abzeichen.
const profitOf = s => (s.cash_out || 0) - (s.buy_in || 0)
const euro = (n, sign = true) => (sign && n > 0 ? '+' : n < 0 ? '−' : '') +
  Math.abs(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
const euro0 = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('de-DE') + ' €'
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })

export default function Ich({ sessions, tournaments = [], avatars, onOpenSettings }) {
  const { me, guest, leaveGuest, signOut } = useAuth()
  const years = useMemo(() => [...new Set(sessions.map(s => s.date.slice(0, 4)))].sort((a, b) => b - a), [sessions])
  const [range, setRange] = useState(() => years[0] || 'all')
  const [view, setView] = useState('uebersicht')
  const [lookOpen, setLookOpen] = useState(false)
  const [wrapOpen, setWrapOpen] = useState(false)

  if (!me) {
    return (
      <div style={{ padding: '24px 16px', maxWidth: 600, margin: '0 auto' }}>
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <div className="font-display" style={{ fontSize: 22, marginBottom: 8 }}>Dein Player Pass</div>
          <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>Wähl dein Profil, dann siehst du hier deine Kurve, deine Rekorde und deine Abzeichen.</p>
          {guest && <button className="btn-gold" onClick={leaveGuest}>Profil wählen</button>}
        </div>
      </div>
    )
  }

  const name = me.name
  const wrapYear = years[0]
  const wrap = wrapYear ? wrappedStats(name, wrapYear, sessions, tournaments) : null
  const mineAll = sessions.filter(s => s.player_name.trim() === name).sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)))
  const inRange = s => range === 'all' || s.date.startsWith(range)
  const mine = mineAll.filter(inRange)
  const all = sessions.filter(inRange)

  const total = mine.reduce((a, s) => a + profitOf(s), 0)
  const wins = mine.filter(s => profitOf(s) > 0).length
  const winRate = mine.length ? Math.round(wins / mine.length * 100) : 0
  const avg = mine.length ? total / mine.length : 0
  const best = mine.reduce((m, s) => profitOf(s) > (m ? profitOf(m) : -Infinity) ? s : m, null)
  const worst = mine.reduce((m, s) => profitOf(s) < (m ? profitOf(m) : Infinity) ? s : m, null)
  let streak = 0, bestStreak = 0
  mine.forEach(s => { if (profitOf(s) > 0) { streak++; bestStreak = Math.max(bestStreak, streak) } else streak = 0 })
  const form = mine.slice(-8).map(s => profitOf(s) > 0 ? 'W' : profitOf(s) < 0 ? 'L' : '–')
  const rebuys = mine.reduce((a, s) => a + (s.rebuy_count || 0), 0)

  // Platz in der Rangliste (gleicher Zeitraum)
  const totals = {}
  all.forEach(s => { const k = s.player_name.trim(); totals[k] = (totals[k] || 0) + profitOf(s) })
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1])
  const rank = ranking.findIndex(([n]) => n === name) + 1
  const ahead = rank > 1 ? ranking[rank - 2] : null

  // Kurve: kumulierter Gewinn
  let run = 0
  const curve = [0, ...mine.map(s => (run += profitOf(s)))]

  // Turniere
  const myT = tournaments.filter(t => (range === 'all' || String(t.date).startsWith(range)) && (t.players || []).some(p => (p.name || p) === name))
  const tWins = myT.filter(t => (t.results || []).some(r => r.name === name && r.place === 1)).length

  // Rivale: gegen wen spiele ich am oefteren am selben Abend, und wer liegt oefter vorne?
  const byDate = {}
  all.forEach(s => { (byDate[s.date] ||= []).push(s) })
  const duel = {}
  mine.forEach(s => (byDate[s.date] || []).forEach(o => {
    const on = o.player_name.trim(); if (on === name) return
    duel[on] ||= { me: 0, them: 0 }
    if (profitOf(s) > profitOf(o)) duel[on].me++; else if (profitOf(s) < profitOf(o)) duel[on].them++
  }))
  const rival = Object.entries(duel).sort((a, b) => (b[1].me + b[1].them) - (a[1].me + a[1].them))[0]

  // Abzeichen (gleiche Logik wie die Abzeichen-Seite)
  const statsMap = {}
  all.forEach(s => {
    const k = s.player_name.trim()
    statsMap[k] ||= { sessions: 0, profit: 0, wins: 0, losses: 0, buyin: 0 }
    statsMap[k].sessions++; statsMap[k].profit += profitOf(s); statsMap[k].buyin += s.buy_in
    if (profitOf(s) > 0) statsMap[k].wins++
    if (profitOf(s) < 0) statsMap[k].losses++
  })
  const badges = ACHIEVEMENTS.filter(a => !a.meta).map(a => {
    let holders = []
    try { holders = a.holders(statsMap, all, tournaments) || [] } catch { holders = [] }
    return { ...a, unlocked: holders.includes(name) }
  })
  const unlocked = badges.filter(b => b.unlocked)

  const firstDate = mineAll[0]?.date
  const rangeLabel = range === 'all' ? 'Allzeit' : 'Saison ' + range

  return (
    <div style={{ padding: '4px 16px 20px', maxWidth: 600, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <NickInbox sessions={sessions} />
      {/* Player Pass */}
      {wrapOpen && wrap && <Wrapped stats={wrap} avatars={avatars} onClose={() => setWrapOpen(false)} />}
      {wrap && (
        <button onClick={() => setWrapOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', borderRadius: 22, border: '1px solid rgba(232,201,122,.35)', cursor: 'pointer', textAlign: 'left',
          background: 'radial-gradient(circle at 90% 0%, rgba(255,79,216,.35), transparent 50%), radial-gradient(circle at 0% 100%, rgba(47,168,224,.3), transparent 55%), linear-gradient(145deg, #241446, #0B0617)', color: '#F3EBD6', fontFamily: 'Inter, sans-serif' }}>
          <span style={{ fontSize: 30 }}>✦</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', fontWeight: 600, color: 'rgba(243,235,214,.7)' }}>Jahresrückblick</span>
            <span className="font-display" style={{ display: 'block', fontSize: 20, marginTop: 2 }}>Dein Pokerjahr {wrap.year}</span>
          </span>
          <span style={{ fontSize: 22 }}>›</span>
        </button>
      )}
      {lookOpen && <LookEditor sessions={sessions} tournaments={tournaments} avatars={avatars} onClose={() => setLookOpen(false)} />}
      <section className={'hero ' + backClass(me.look?.back, me.name)} style={{ padding: '20px 20px 16px', '--hero': backCss(me.look?.back, me.name) }} aria-label="Dein Player Pass">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="section-label" style={{ margin: 0, color: 'var(--text-muted)' }}>Dein Player Pass</span>
          <select aria-label="Zeitraum" value={range} onChange={e => setRange(e.target.value)} style={{
            background: 'rgba(232,201,122,.14)', color: 'var(--gold)', border: '1px solid rgba(232,201,122,.35)', borderRadius: 10,
            padding: '5px 8px', font: "600 12px 'Inter', sans-serif", letterSpacing: '.06em',
          }}>
            {years.map(y => <option key={y} value={y}>Saison {y}</option>)}
            <option value="all">Allzeit</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ position: 'relative', flexShrink: 0, lineHeight: 0 }}>
            <PlayerAvatar name={name} avatars={avatars} size={72} gap="rgba(0,0,0,.35)" />
            {rank > 0 && <span style={{ position: 'absolute', right: -6, bottom: -4, background: 'linear-gradient(135deg, #F2D68C, #C9A84C)', color: '#1A1400', borderRadius: 10, padding: '2px 7px', font: "700 12px 'Inter', sans-serif" }}>#{rank}</span>}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
            <PlayerNick name={name} style={{ fontSize: 14, marginTop: 2 }} />
            {me.look?.title && <span className="player-title" style={{ marginTop: 6 }}>{badgeName(me.look.title)}</span>}
            {firstDate && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Im Club seit {fmtDate(firstDate)}</div>}
          </div>
        </div>

        <div style={{ marginTop: 18, fontSize: 12, color: 'var(--text-muted)', letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 600 }}>Ergebnis · {rangeLabel}</div>
        <div className="num" style={{ fontSize: 46, lineHeight: 1.05, marginTop: 2, color: total >= 0 ? '#F3EBD6' : 'var(--neg)' }}>{euro(total)}</div>

        <Curve values={curve} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, borderTop: '1px solid rgba(232,201,122,.2)', paddingTop: 12, marginTop: 6, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {mine.length} Abende{ahead ? <> · <b style={{ color: '#F3EBD6', fontWeight: 600 }}>{euro0(ahead[1] - total).replace('+', '')}</b> bis Platz {rank - 1}</> : rank === 1 ? ' · Spitze!' : ''}
          </div>
          <div style={{ display: 'flex', gap: 4 }} aria-label="Form der letzten Abende">
            {form.map((f, i) => (
              <span key={i} style={{ width: 20, height: 22, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', font: "700 10px 'Inter', sans-serif",
                background: f === 'W' ? 'rgba(123,216,160,.18)' : f === 'L' ? 'rgba(241,155,143,.18)' : 'rgba(255,255,255,.08)',
                color: f === 'W' ? '#7BD8A0' : f === 'L' ? '#F19B8F' : 'var(--text-muted)' }}>{f}</span>
            ))}
          </div>
        </div>
      </section>
      {/* Dein Look: eigene, grosse Karte unter dem Player Pass */}
      {(() => {
        const owned = badgesFor(name, sessions, tournaments)
        const ym = new Date().toISOString().slice(0, 7)
        const ctx = { owned, wins: plusNights(name, sessions), name, monthPlayed: sessions.some(s => s.player_name === name && String(s.date || '').startsWith(ym)) }
        const all = [...FRAMES, ...BACKS]
        // gleich gezaehlt wie im Fenster "Look anpassen": Rahmen + Kartenruecken + Titel
        const open = all.filter(x => isUnlocked(x, ctx)).length + owned.size
        const total = all.length + ACHIEVEMENTS.length
        return (
          <button onClick={() => setLookOpen(true)} className={backClass(me.look?.back, me.name)} aria-label="Look anpassen"
            style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 18px', borderRadius: 22, cursor: 'pointer', textAlign: 'left', width: '100%',
              background: 'linear-gradient(90deg, rgba(0,0,0,.45), rgba(0,0,0,.15)), ' + backCss(me.look?.back, me.name),
              border: '1px solid rgba(232,201,122,.55)', boxShadow: '0 14px 30px -16px rgba(0,0,0,.7)', color: '#F3EBD6', fontFamily: 'Inter, sans-serif' }}>
            <PlayerAvatar name={name} avatars={avatars} size={56} gap="rgba(0,0,0,.35)" />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 600, color: 'rgba(243,235,214,.75)', whiteSpace: 'nowrap' }}>Rahmen · Rücken · Titel</span>
              <span className="font-display" style={{ display: 'block', fontSize: 21, marginTop: 2, color: '#F3EBD6' }}>Dein Look</span>
              <span style={{ display: 'block', marginTop: 8, height: 5, borderRadius: 3, background: 'rgba(255,255,255,.14)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: Math.round(open / total * 100) + '%', background: 'linear-gradient(90deg, #C9A84C, #F2D68C)' }} />
              </span>
              <span style={{ display: 'block', marginTop: 5, fontSize: 12, color: 'rgba(243,235,214,.8)', whiteSpace: 'nowrap' }}>{open} von {total} freigeschaltet</span>
            </span>
            <span style={{ padding: '9px 14px', borderRadius: 999, background: 'linear-gradient(135deg, #F2D68C, #C9A84C)', color: '#1A1407', font: "700 13px 'Inter', sans-serif", whiteSpace: 'nowrap' }}>Anpassen</span>
          </button>
        )
      })()}

      <div className="seg" role="tablist" style={{ margin: 0 }}>
        {[['uebersicht', 'Übersicht'], ['abzeichen', `Abzeichen · ${unlocked.length}`], ['verlauf', 'Verlauf']].map(([id, l]) => (
          <button key={id} role="tab" aria-selected={view === id} className={view === id ? 'on' : ''} onClick={() => setView(id)}>{l}</button>
        ))}
      </div>

      {view === 'uebersicht' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10 }}>
            <Tile label="Gespielt" value={mine.length} sub="Abende im Zeitraum" />
            <Tile label="Siegquote" value={winRate + ' %'} sub={`${wins} im Plus`} />
            <Tile label="Ø Ergebnis" value={euro0(avg)} sub="pro Abend" tone={avg} />
            <Tile label="Beste Serie" value={bestStreak} sub="Abende in Folge im Plus" />
            <Tile label="Bester Abend" value={best ? euro0(profitOf(best)) : '–'} sub={best ? fmtDate(best.date) : ''} tone={best ? profitOf(best) : 0} />
            <Tile label="Härtester Abend" value={worst ? euro0(profitOf(worst)) : '–'} sub={worst ? fmtDate(worst.date) : ''} tone={worst ? profitOf(worst) : 0} />
            <Tile label="Turniere" value={myT.length} sub={tWins ? `${tWins}× gewonnen` : 'noch kein Sieg'} />
            <Tile label="Rebuys" value={rebuys} sub={mine.length ? `${(rebuys / mine.length).toFixed(1).replace('.', ',')} pro Abend` : ''} />
          </div>
          {rival && (
            <div className="card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar name={rival[0]} avatars={avatars} size={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="section-label" style={{ marginBottom: 2 }}>Dein Rivale</div>
                <div style={{ fontWeight: 600 }}>{rival[0]}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{rival[1].me + rival[1].them} gemeinsame Abende · du : {rival[0]}</div>
              </div>
              <div className="num" style={{ fontSize: 30 }}>{rival[1].me}:{rival[1].them}</div>
            </div>
          )}
        </>
      )}

      {view === 'abzeichen' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
          {[...badges].sort((a, b) => b.unlocked - a.unlocked).map(b => (
            <div key={b.id} className={`badge-card ${b.unlocked ? 'unlocked' : 'locked'}`}>
              <div className="badge-icon" aria-hidden="true">{b.icon}</div>
              <div className="badge-name">{b.name}</div>
              <div className="badge-desc">{b.desc || b.description || ''}</div>
            </div>
          ))}
        </div>
      )}

      {view === 'verlauf' && (
        <div className="card" style={{ padding: '6px 16px' }}>
          {mine.length === 0 && <div className="empty-state">Noch keine Abende in diesem Zeitraum.</div>}
          {[...mine].reverse().map(s => (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 0', borderBottom: '1px solid rgba(var(--fg-rgb),.07)' }}>
              <span style={{ flex: 1, fontSize: 14 }}>{fmtDate(s.date)}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.buy_in} € rein</span>
              <span className="num" style={{ fontSize: 18, minWidth: 80, textAlign: 'right', color: profitOf(s) > 0 ? 'var(--pos)' : profitOf(s) < 0 ? 'var(--neg)' : 'var(--text-muted)' }}>{euro0(profitOf(s))}</span>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}

function Tile({ label, value, sub, tone }) {
  const color = tone > 0 ? 'var(--pos)' : tone < 0 ? 'var(--neg)' : 'var(--text-primary)'
  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{label}</div>
      <div className="num" style={{ fontSize: 32, lineHeight: 1.15, color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', minHeight: 16 }}>{sub}</div>
    </div>
  )
}

// Animierte Gewinnkurve (zeichnet sich beim Oeffnen)
function Curve({ values }) {
  if (values.length < 3) return <div style={{ height: 24 }} />
  const w = 320, h = 90, pad = 4
  const mn = Math.min(...values), mx = Math.max(...values)
  const pts = values.map((v, i) => [pad + i * (w - 2 * pad) / (values.length - 1), pad + (mx - v) * (h - 2 * pad) / ((mx - mn) || 1)])
  const line = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')
  const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z`
  const zeroY = pad + (mx - 0) * (h - 2 * pad) / ((mx - mn) || 1)
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', margin: '10px 0 4px', overflow: 'visible' }}>
      <defs>
        <linearGradient id="ichArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8C97A" stopOpacity=".32" />
          <stop offset="1" stopColor="#E8C97A" stopOpacity="0" />
        </linearGradient>
      </defs>
      {mn < 0 && mx > 0 && <line x1="0" x2={w} y1={zeroY} y2={zeroY} stroke="rgba(243,235,214,.25)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
      <path className="pp-area" d={area} fill="url(#ichArea)" />
      <path className="pp-line" d={line} fill="none" stroke="#E8C97A" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle className="pp-dot" cx={last[0]} cy={last[1]} r="4" fill="#E8C97A" />
    </svg>
  )
}
