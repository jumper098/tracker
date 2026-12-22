import { useEffect, useMemo, useState } from 'react'
import PlayerAvatar from './PlayerAvatar'
import { badgesFor } from '../lib/looks'

const profitOf = s => (Number(s.cash_out) || 0) - (Number(s.buy_in) || 0)
const eur = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('de-DE') + ' €'
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })

export function wrappedStats(name, year, sessions, tournaments) {
  const ys = sessions.filter(s => s.date.startsWith(year))
  const mine = ys.filter(s => s.player_name.trim() === name).sort((a, b) => a.date.localeCompare(b.date))
  if (!mine.length) return null
  const nightsAll = new Set(ys.map(s => s.date)).size
  const total = mine.reduce((a, s) => a + profitOf(s), 0)
  const wins = mine.filter(s => profitOf(s) > 0).length
  const totals = {}
  ys.forEach(s => { const k = s.player_name.trim(); totals[k] = (totals[k] || 0) + profitOf(s) })
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1])
  const rank = ranking.findIndex(([n]) => n === name) + 1
  const best = mine.reduce((m, s) => profitOf(s) > profitOf(m) ? s : m, mine[0])
  const worst = mine.reduce((m, s) => profitOf(s) < profitOf(m) ? s : m, mine[0])
  const byMonth = {}; mine.forEach(s => { const m = +s.date.slice(5, 7); byMonth[m] = (byMonth[m] || 0) + 1 })
  const favMonth = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0]
  let streak = 0, bestStreak = 0
  mine.forEach(s => { if (profitOf(s) > 0) { streak++; bestStreak = Math.max(bestStreak, streak) } else streak = 0 })
  const rebuys = mine.reduce((a, s) => a + (s.rebuy_count || 0), 0)
  // Duelle am selben Abend
  const byDate = {}; ys.forEach(s => (byDate[s.date] ||= []).push(s))
  const duel = {}
  mine.forEach(s => (byDate[s.date] || []).forEach(o => {
    const on = o.player_name.trim(); if (on === name) return
    duel[on] ||= { n: 0, me: 0, them: 0 }; duel[on].n++
    if (profitOf(s) > profitOf(o)) duel[on].me++; else if (profitOf(s) < profitOf(o)) duel[on].them++
  }))
  const buddy = Object.entries(duel).sort((a, b) => b[1].n - a[1].n)[0]
  const nemesis = Object.entries(duel).filter(([, d]) => d.n >= 3).sort((a, b) => (b[1].them - b[1].me) - (a[1].them - a[1].me))[0]
  const swings = mine.map(profitOf)
  const avgAbs = swings.reduce((a, v) => a + Math.abs(v), 0) / swings.length
  const winRate = wins / mine.length
  const attend = mine.length / nightsAll
  const type = winRate >= 0.6 && total > 0 ? { n: 'Der Hai', d: 'Du schwimmst ruhig mit und frisst am Ende alle anderen.', i: '🦈' }
    : rebuys / mine.length >= 1 ? { n: 'Der Zocker', d: 'Aufgeben ist keine Option. Noch ein Rebuy geht immer.', i: '🎲' }
    : avgAbs >= 60 ? { n: 'Die Achterbahn', d: 'Bei dir gibt es nur ganz oben oder ganz unten.', i: '🎢' }
    : attend >= 0.75 ? { n: 'Der Stammgast', d: 'Ohne dich fängt kein Abend an.', i: '🪑' }
    : avgAbs < 25 ? { n: 'Der Fels', d: 'Ruhig, kontrolliert, kaum aus der Ruhe zu bringen.', i: '🪨' }
    : { n: 'Der Allrounder', d: 'Von allem etwas, und immer für eine Überraschung gut.', i: '🃏' }
  const tw = tournaments.filter(t => String(t.date).startsWith(year) && (t.results || []).some(r => r.name === name && r.place === 1)).length
  return { year, name, nights: mine.length, nightsAll, total, wins, winRate, rank, players: ranking.length, best, worst, favMonth, bestStreak, rebuys, buddy, nemesis, type, tw,
    badges: badgesFor(name, sessions, tournaments).size }
}

const BG = [
  'radial-gradient(circle at 20% 10%, #2E7A52 0, transparent 55%), linear-gradient(160deg, #123524, #05140C)',
  'radial-gradient(circle at 80% 20%, #6B4FD6 0, transparent 55%), linear-gradient(160deg, #241446, #0B0617)',
  'radial-gradient(circle at 30% 80%, #C9A84C 0, transparent 50%), linear-gradient(160deg, #2A2211, #0E0B05)',
  'radial-gradient(circle at 70% 30%, #E2332A 0, transparent 50%), linear-gradient(160deg, #3E1019, #120408)',
  'radial-gradient(circle at 20% 30%, #2FA8E0 0, transparent 50%), linear-gradient(160deg, #102A44, #050C16)',
  'radial-gradient(circle at 80% 80%, #FF4FD8 0, transparent 45%), linear-gradient(160deg, #3A1340, #0F0512)',
]

// Jahresrueckblick im Story-Format: antippen = weiter, links antippen = zurueck
export default function Wrapped({ stats, avatars, onClose }) {
  const [i, setI] = useState(0)
  const s = stats
  const slides = useMemo(() => {
    const out = [
      { k: 'intro', body: <>
        <PlayerAvatar name={s.name} avatars={avatars} size={96} gap="rgba(0,0,0,.4)" />
        <div className="wr-kicker" style={{ marginTop: 22 }}>{s.name}, das war</div>
        <div className="wr-huge">Dein Pokerjahr {s.year}</div>
        <div className="wr-sub">Tippe, um weiterzumachen</div></> },
      { k: 'nights', body: <>
        <div className="wr-kicker">Du warst dabei an</div>
        <div className="wr-huge">{s.nights} Abenden</div>
        <div className="wr-sub">von {s.nightsAll} Abenden im Jahr. Das sind {Math.round(s.nights / s.nightsAll * 100)} %.</div>
        {s.favMonth && <div className="wr-pill">Dein Pokermonat: {MONTHS[s.favMonth[0] - 1]} mit {s.favMonth[1]} Abenden</div>}</> },
      { k: 'total', body: <>
        <div className="wr-kicker">Unterm Strich</div>
        <div className="wr-huge" style={{ color: s.total >= 0 ? '#7BD8A0' : '#F19B8F' }}>{eur(s.total)}</div>
        <div className="wr-sub">Damit bist du Platz {s.rank} von {s.players}.</div>
        <div className="wr-pill">{s.wins} von {s.nights} Abenden im Plus</div></> },
      { k: 'best', body: <>
        <div className="wr-kicker">Dein bester Abend</div>
        <div className="wr-huge" style={{ color: '#7BD8A0' }}>{eur(profitOf(s.best))}</div>
        <div className="wr-sub">am {fmt(s.best.date)}</div>
        <div className="wr-kicker" style={{ marginTop: 34 }}>Und der Abend, über den wir nicht reden</div>
        <div className="wr-big" style={{ color: '#F19B8F' }}>{eur(profitOf(s.worst))}</div>
        <div className="wr-sub">am {fmt(s.worst.date)}</div></> },
    ]
    if (s.buddy) out.push({ k: 'rival', body: <>
      <div className="wr-kicker">Am öftesten am Tisch mit</div>
      <PlayerAvatar name={s.buddy[0]} avatars={avatars} size={80} gap="rgba(0,0,0,.4)" />
      <div className="wr-big" style={{ marginTop: 12 }}>{s.buddy[0]}</div>
      <div className="wr-sub">{s.buddy[1].n} gemeinsame Abende. Du lagst {s.buddy[1].me}-mal vorne, {s.buddy[0]} {s.buddy[1].them}-mal.</div>
      {s.nemesis && s.nemesis[1].them > s.nemesis[1].me && <div className="wr-pill">Dein Angstgegner: {s.nemesis[0]} ({s.nemesis[1].me}:{s.nemesis[1].them})</div>}</> })
    out.push({ k: 'facts', body: <>
      <div className="wr-kicker">Ein paar Fakten</div>
      <div className="wr-grid">
        <div><b>{s.bestStreak}</b><span>Abende Siegesserie</span></div>
        <div><b>{s.rebuys}</b><span>Rebuys gekauft</span></div>
        <div><b>{s.badges}</b><span>Abzeichen</span></div>
        <div><b>{s.tw}</b><span>Turniersiege</span></div>
      </div></> })
    out.push({ k: 'type', body: <>
      <div className="wr-kicker">Dein Spielertyp {s.year}</div>
      <div style={{ fontSize: 72, margin: '10px 0' }}>{s.type.i}</div>
      <div className="wr-huge">{s.type.n}</div>
      <div className="wr-sub">{s.type.d}</div></> })
    out.push({ k: 'outro', body: <>
      <div className="wr-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <PlayerAvatar name={s.name} avatars={avatars} size={48} gap="#0D2B1A" />
          <div style={{ textAlign: 'left' }}><div className="wr-kicker" style={{ margin: 0 }}>All In Poker · {s.year}</div><div className="wr-big" style={{ fontSize: 26 }}>{s.name}</div></div>
        </div>
        <div className="wr-grid" style={{ marginTop: 16 }}>
          <div><b style={{ color: s.total >= 0 ? '#7BD8A0' : '#F19B8F' }}>{eur(s.total)}</b><span>Ergebnis</span></div>
          <div><b>#{s.rank}</b><span>Platz</span></div>
          <div><b>{s.nights}</b><span>Abende</span></div>
          <div><b>{s.type.i}</b><span>{s.type.n}</span></div>
        </div>
      </div>
      <div className="wr-sub" style={{ marginTop: 16 }}>Mach einen Screenshot und teil ihn in der Gruppe.</div>
      {navigator.share && <button className="btn-gold" style={{ marginTop: 14 }} onClick={e => { e.stopPropagation(); navigator.share({ title: 'Mein Pokerjahr ' + s.year, text: `Mein Pokerjahr ${s.year}: ${eur(s.total)}, Platz ${s.rank}, ${s.nights} Abende. Spielertyp: ${s.type.n} ${s.type.i}` }).catch(() => {}) }}>Teilen</button>}</> })
    return out
  }, [s, avatars])

  useEffect(() => {
    const t = setTimeout(() => setI(x => Math.min(x + 1, slides.length - 1)), 7000)
    return () => clearTimeout(t)
  }, [i, slides.length])

  const tap = e => {
    const left = e.clientX < window.innerWidth * 0.3
    if (left) setI(Math.max(0, i - 1)); else if (i < slides.length - 1) setI(i + 1); else onClose()
  }

  return (
    <div className="wr" style={{ background: BG[i % BG.length] }} onClick={tap}>
      <div className="wr-bars">{slides.map((_, k) => <span key={k}><i style={{ width: k < i ? '100%' : k === i ? undefined : 0, animation: k === i ? 'wrFill 7s linear forwards' : 'none' }} /></span>)}</div>
      <button className="wr-x" aria-label="Schließen" onClick={e => { e.stopPropagation(); onClose() }}>✕</button>
      <div key={i} className="wr-slide">{slides[i].body}</div>
    </div>
  )
}
