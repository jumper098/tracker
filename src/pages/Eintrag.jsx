import { useState, useEffect, useRef } from 'react'
import { db } from '../lib/supabase'
import { formatEuroSign } from '../lib/helpers'
import { showToast } from '../components/Toast'
import Avatar from '../components/Avatar'
import { calcYearBadges } from '../lib/badges'

// ─── Spieler des Monats ───────────────────────────────────────────────────────
const RANK_COLORS = ['#C9A84C', '#94a3b8', '#cd7f32']
const RANK_BG = ['rgba(var(--gold-rgb),0.12)', 'rgba(148,163,184,0.08)', 'rgba(205,127,50,0.08)']
const RANK_BORDER = ['rgba(var(--gold-rgb),0.4)', 'rgba(148,163,184,0.2)', 'rgba(205,127,50,0.2)']
const RANK_MEDAL = ['🥇', '🥈', '🥉']

function calcMonthRanking(sessions, yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number)
  const ms = sessions.filter(s => { const d = new Date(s.date); return d.getFullYear() === year && d.getMonth() + 1 === month })
  if (ms.length === 0) return []
  const st = {}
  ms.forEach(s => {
    if (!st[s.player_name]) st[s.player_name] = { name: s.player_name, sessions: 0, profit: 0, wins: 0, bestSession: -Infinity, totalRebuys: 0 }
    const p = st[s.player_name], profit = s.cash_out - s.buy_in
    p.sessions++; p.profit += profit; if (profit > 0) p.wins++
    if (profit > p.bestSession) p.bestSession = profit
    p.totalRebuys += (s.rebuy_count || 0)
  })
  const pool = Object.values(st)
  if (pool.length === 0) return []
  const profits = pool.map(p => p.profit)
  const maxP = Math.max(...profits), minP = Math.min(...profits), range = maxP - minP || 1
  return pool.map(p => {
    const profitScore = ((p.profit - minP) / range) * 40
    const winScore    = (p.wins / p.sessions) * 30
    const sessScore   = Math.min(p.sessions / 6, 1) * 20
    const bestScore   = Math.max(0, Math.min(p.bestSession / 100, 1)) * 5
    const rebuyBonus  = (1 - Math.min(p.totalRebuys / p.sessions, 1)) * 5
    return { ...p, profitScore, winScore, sessScore, bestScore, rebuyBonus, score: profitScore + winScore + sessScore + bestScore + rebuyBonus, qualified: p.sessions >= 2 }
  }).sort((a, b) => a.qualified !== b.qualified ? (a.qualified ? -1 : 1) : b.score - a.score)
}

function calcPlayerOfMonth(sessions, yearMonth) {
  const ranking = calcMonthRanking(sessions, yearMonth)
  return ranking.find(p => p.qualified) || ranking[0] || null
}

function getMonthLabel(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number)
  return `${['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][month-1]} ${year}`
}

function RankingModal({ sessions, yearMonth, avatars, onClose }) {
  const ranking = calcMonthRanking(sessions, yearMonth)
  const qualified = ranking.filter(p => p.qualified)
  const unqualified = ranking.filter(p => !p.qualified)
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.88)', display:'flex', alignItems:'flex-end', justifyContent:'center', zIndex:600 }}
      onClick={onClose}>
      <div style={{ width:'100%', maxWidth:'480px', maxHeight:'88vh', overflowY:'auto', borderRadius:'20px 20px 0 0', background:'var(--bg)', border:'1px solid rgba(var(--gold-rgb),0.2)', padding:'24px 20px 40px' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'20px' }}>
          <div>
            <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.9rem', color:'var(--gold)', fontWeight:700 }}>📊 MONATSRANGLISTE</div>
            <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginTop:'2px' }}>{getMonthLabel(yearMonth)}</div>
          </div>
          <button onClick={onClose} style={{ background:'rgba(var(--fg-rgb),0.06)', border:'1px solid rgba(var(--fg-rgb),0.1)', borderRadius:'8px', color:'var(--text-muted)', padding:'6px 12px', cursor:'pointer', fontSize:'0.8rem' }}>✕</button>
        </div>
        <div style={{ marginBottom:'20px', padding:'14px', borderRadius:'12px', background:'rgba(var(--fg-rgb),0.03)', border:'1px solid rgba(var(--fg-rgb),0.07)' }}>
          <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.55rem', color:'rgba(var(--gold-rgb),0.5)', letterSpacing:'0.15em', marginBottom:'10px' }}>BEWERTUNGSKRITERIEN</div>
          {[
            { label:'Gesamtprofit im Monat', pts:'40 Pkt', color:'var(--pos)' },
            { label:'Winrate (Gewinn-Sessions)', pts:'30 Pkt', color:'#a78bfa' },
            { label:'Anzahl Sessions', pts:'20 Pkt', color:'#60a5fa' },
            { label:'Bestes Einzelergebnis', pts:'5 Pkt', color:'#fbbf24' },
            { label:'Wenig Rebuys (Bonus)', pts:'5 Pkt', color:'#f472b6' },
          ].map(c => (
            <div key={c.label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'6px' }}>
              <span style={{ fontSize:'0.72rem', color:'var(--text-muted)' }}>{c.label}</span>
              <span style={{ fontFamily:'Cinzel,serif', fontSize:'0.7rem', color:c.color, flexShrink:0, marginLeft:'8px' }}>{c.pts}</span>
            </div>
          ))}
          <div style={{ borderTop:'1px solid rgba(var(--fg-rgb),0.06)', marginTop:'8px', paddingTop:'8px', display:'flex', justifyContent:'space-between' }}>
            <span style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Mind. 2 Sessions für Wertung</span>
            <span style={{ fontFamily:'Cinzel,serif', fontSize:'0.72rem', color:'var(--gold)' }}>= 100 Pkt</span>
          </div>
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
          {qualified.map((p, i) => (
            <div key={p.name} style={{ padding:'12px 14px', borderRadius:'12px', background:RANK_BG[i]||'rgba(var(--fg-rgb),0.02)', border:`1px solid ${RANK_BORDER[i]||'rgba(var(--fg-rgb),0.06)'}` }}>
              <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'8px' }}>
                <span style={{ fontSize:'1.1rem', flexShrink:0 }}>{RANK_MEDAL[i]||`${i+1}.`}</span>
                <Avatar name={p.name} avatars={avatars} size={32} />
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:'0.9rem', color:RANK_COLORS[i]||'var(--text-primary)', fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</div>
                  <div style={{ fontSize:'0.6rem', color:'var(--text-muted)' }}>{p.sessions} Sessions · {Math.round(p.wins/p.sessions*100)}% Winrate</div>
                </div>
                <div style={{ fontFamily:'Cinzel,serif', fontSize:'1rem', color:RANK_COLORS[i]||'var(--text-primary)', fontWeight:700, flexShrink:0 }}>{p.score.toFixed(1)}</div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:'4px' }}>
                {[
                  { label:'Profit', val:(p.profit>=0?'+':'')+p.profit.toFixed(0)+'€', color:'var(--pos)' },
                  { label:'Win%', val:Math.round(p.wins/p.sessions*100)+'%', color:'#a78bfa' },
                  { label:'Sessions', val:p.sessions+'×', color:'#60a5fa' },
                  { label:'Best', val:(p.bestSession>=0?'+':'')+p.bestSession.toFixed(0)+'€', color:'#fbbf24' },
                  { label:'Rebuys', val:p.totalRebuys+'×', color:'#f472b6' },
                ].map(s => (
                  <div key={s.label} style={{ textAlign:'center', padding:'4px 2px', borderRadius:'6px', background:'rgba(var(--fg-rgb),0.05)' }}>
                    <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.65rem', color:s.color }}>{s.val}</div>
                    <div style={{ fontSize:'0.45rem', color:'rgba(var(--fg-rgb),0.3)', marginTop:'1px' }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {unqualified.length > 0 && (
            <>
              <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.5rem', color:'rgba(var(--fg-rgb),0.15)', letterSpacing:'0.15em', margin:'4px 0 2px 2px' }}>NICHT QUALIFIZIERT (&lt;2 Sessions)</div>
              {unqualified.map(p => (
                <div key={p.name} style={{ display:'flex', alignItems:'center', gap:'10px', padding:'9px 12px', borderRadius:'10px', background:'rgba(var(--fg-rgb),0.02)', border:'1px solid rgba(var(--fg-rgb),0.05)', opacity:0.5 }}>
                  <Avatar name={p.name} avatars={avatars} size={26} />
                  <div style={{ flex:1, fontSize:'0.8rem', color:'var(--text-muted)' }}>{p.name}</div>
                  <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.75rem', color:'var(--text-muted)' }}>{p.score.toFixed(1)} Pkt</div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function PlayerOfMonth({ sessions, avatars }) {
  const [modalYM, setModalYM] = useState(null)
  const [showAllPast, setShowAllPast] = useState(false)
  const now = new Date()
  const currentYM = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`
  const ranking = calcMonthRanking(sessions, currentYM)
  const top3 = ranking.filter(p => p.qualified).slice(0, 3)
  const pastMonths = [...new Set(sessions.map(s => s.date.slice(0,7)))].filter(m => m !== currentYM).sort((a,b) => b.localeCompare(a))

  if (top3.length === 0 && pastMonths.length === 0) return null

  const [winner, ...rest] = top3
  const pastShown = showAllPast ? pastMonths : pastMonths.slice(0, 4)
  const Crown = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7.5l4.5 4 4.5-6.5 4.5 6.5 4.5-4-2 11H5l-2-11z"/></svg>
  )

  return (
    <div style={{ marginBottom:'24px' }}>
      <div className="card" style={{ padding:0, marginBottom:'20px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, padding:'18px 18px 0' }}>
          <span style={{ width:36, height:36, borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center', background:'rgba(var(--gold-rgb),0.14)', color:'var(--gold)' }}><Crown size={18} /></span>
          <div style={{ flex:1 }}>
            <div className="section-label" style={{ margin:0 }}>Spieler des Monats</div>
            <div className="font-display" style={{ fontSize:'1.05rem', color:'var(--text-primary)', marginTop:2 }}>{getMonthLabel(currentYM)}</div>
          </div>
        </div>
        {top3.length === 0 ? (
          <div style={{ padding:'18px', fontSize:'0.85rem', color:'var(--text-muted)' }}>Noch niemand qualifiziert. Ab 2 Abenden im Monat geht's in die Wertung.</div>
        ) : (
          <>
            {/* Sieger im Rampenlicht */}
            <button onClick={() => setModalYM(currentYM)} style={{ display:'flex', alignItems:'center', gap:14, width:'calc(100% - 24px)', margin:'14px 12px 6px', padding:'14px', borderRadius:18, cursor:'pointer', textAlign:'left', fontFamily:'Inter, sans-serif', color:'var(--text-primary)', background:'linear-gradient(135deg, rgba(var(--gold-rgb),0.16), rgba(var(--gold-rgb),0.04))', border:'1px solid rgba(var(--gold-rgb),0.32)' }}>
              <span className="ring r1"><span><Avatar name={winner.name} avatars={avatars} size={56} /></span></span>
              <span style={{ flex:1, minWidth:0 }}>
                <span style={{ display:'flex', alignItems:'center', gap:6, color:'var(--gold)', fontSize:'0.72rem', fontWeight:600, letterSpacing:'.12em', textTransform:'uppercase' }}><Crown size={12} /> Führt</span>
                <span style={{ display:'block', fontSize:'1.15rem', fontWeight:600, marginTop:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{winner.name}</span>
                <span style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:8 }}>
                  <span className="chip" style={{ color: winner.profit >= 0 ? 'var(--pos)' : 'var(--neg)' }}>{(winner.profit>=0?'+':'')+winner.profit.toFixed(0)} €</span>
                  <span className="chip">{winner.sessions} Abende</span>
                  <span className="chip">{Math.round(winner.wins/winner.sessions*100)} % im Plus</span>
                </span>
              </span>
              <span style={{ textAlign:'right', flexShrink:0 }}>
                <span className="num" style={{ display:'block', fontSize:'1.7rem', color:'var(--gold)', lineHeight:1 }}>{winner.score.toFixed(1)}</span>
                <span style={{ display:'block', fontSize:'0.62rem', color:'var(--text-muted)', letterSpacing:'.14em', marginTop:4 }}>PUNKTE</span>
              </span>
            </button>
            {rest.map((p, i) => (
              <button key={p.name} className="list-row" onClick={() => setModalYM(currentYM)} style={{ padding:'10px 18px' }}>
                <span className={'rank-dot r' + (i + 2)}>{i + 2}</span>
                <Avatar name={p.name} avatars={avatars} size={36} />
                <span style={{ flex:1, minWidth:0 }}>
                  <span style={{ display:'block', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</span>
                  <span style={{ display:'block', fontSize:'0.75rem', color:'var(--text-muted)', marginTop:1 }}>
                    <span style={{ color: p.profit >= 0 ? 'var(--pos)' : 'var(--neg)' }}>{(p.profit>=0?'+':'')+p.profit.toFixed(0)} €</span> · {p.sessions} Abende · {Math.round(p.wins/p.sessions*100)} %
                  </span>
                </span>
                <span className="num" style={{ fontSize:'1.15rem', color:'var(--text-primary)' }}>{p.score.toFixed(1)}</span>
              </button>
            ))}
            <div style={{ borderTop:'1px solid var(--border)', marginTop:6 }}>
              <button className="link-btn" onClick={() => setModalYM(currentYM)}>Ganze Monatswertung <span aria-hidden="true">›</span></button>
            </div>
          </>
        )}
      </div>
      {pastMonths.length > 0 && (
        <div>
          <div className="section-label" style={{ paddingLeft:4 }}>Vergangene Sieger</div>
          <div className="list-card">
            {pastShown.map(ym => {
              const w = calcPlayerOfMonth(sessions, ym)
              if (!w) return null
              return (
                <button key={ym} className="list-row" onClick={() => setModalYM(ym)}>
                  <Avatar name={w.name} avatars={avatars} size={34} />
                  <span style={{ flex:1, minWidth:0 }}>
                    <span style={{ display:'block', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{w.name}</span>
                    <span style={{ display:'block', fontSize:'0.75rem', color:'var(--text-muted)', marginTop:1 }}>{getMonthLabel(ym)}</span>
                  </span>
                  <span style={{ color:'var(--gold)', opacity:0.8 }}><Crown size={15} /></span>
                  <span aria-hidden="true" style={{ color:'var(--text-muted)', fontSize:'1.1rem' }}>›</span>
                </button>
              )
            })}
            {pastMonths.length > 4 && (
              <div style={{ borderTop:'1px solid var(--border)' }}>
                <button className="link-btn" onClick={() => setShowAllPast(!showAllPast)}>{showAllPast ? 'Weniger anzeigen' : `Alle ${pastMonths.length} Monate`}</button>
              </div>
            )}
          </div>
        </div>
      )}
      {modalYM && <RankingModal sessions={sessions} yearMonth={modalYM} avatars={avatars} onClose={() => setModalYM(null)} />}
      <style>{`
        @keyframes crownFloat { 0%,100%{transform:translateY(0px) rotate(-5deg)} 50%{transform:translateY(-4px) rotate(5deg)} }
        @keyframes ringRotate { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
      `}</style>
    </div>
  )
}

// ─── Live Session ────────────────────────────────────────────────────────────
// Event-basiertes System: Jede Aktion wird als eigenes Event gespeichert.
// Beim Laden werden alle Events zu einem State zusammengeführt.
// Dadurch können mehrere Geräte gleichzeitig schreiben ohne sich zu überschreiben.

function applyEvents(meta, events) {
  // Reconstruct session state from meta + list of events
  if (!meta) return null
  const players = meta.players.map(name => ({
    name,
    buyin: meta.buyin,
    rebuys: [],
    addons: [],
    cashout: null,
    lateJoin: false,
  }))
  const playerMap = {}
  players.forEach(p => { playerMap[p.name] = p })

  events.forEach(ev => {
    switch (ev.type) {
      case 'rebuy':
        if (playerMap[ev.player]) playerMap[ev.player].rebuys.push(ev.amount)
        break
      case 'addon':
        if (playerMap[ev.player]) playerMap[ev.player].addons.push(ev.amount)
        break
      case 'undo_addon':
        if (playerMap[ev.player] && playerMap[ev.player].addons.length > 0)
          playerMap[ev.player].addons = playerMap[ev.player].addons.slice(0, -1)
        break
      case 'cashout':
        if (playerMap[ev.player]) playerMap[ev.player].cashout = ev.amount
        break
      case 'uncashout':
        if (playerMap[ev.player]) playerMap[ev.player].cashout = null
        break
      case 'add_player':
        if (!playerMap[ev.player]) {
          const p = { name: ev.player, buyin: ev.buyin ?? meta.buyin, rebuys: [], addons: [], cashout: null, lateJoin: true }
          playerMap[ev.player] = p
        }
        break
      case 'undo_rebuy':
        if (playerMap[ev.player] && playerMap[ev.player].rebuys.length > 0)
          playerMap[ev.player].rebuys = playerMap[ev.player].rebuys.slice(0, -1)
        break
      case 'remove_player':
        delete playerMap[ev.player]
        break
    }
  })
  return { ...meta, players: Object.values(playerMap) }
}

function LiveSession({ players, avatars = {}, sessions = [], onEnd, onBack }) {
  const [session, setSession] = useState(null)
  const [view, setView] = useState('setup')
  const sessionRef = useRef(null)
  const timerRef = useRef(null)
  const [elapsed, setElapsed] = useState(0)
  const metaRef = useRef(null)   // session meta (name, date, buyin, startedAt, players[])
  const eventsRef = useRef([])   // all events

  const today = new Date().toISOString().split('T')[0]
  const [sName, setSName] = useState('Poker Abend')
  const [sDate, setSDate] = useState(today)
  const [sBuyin, setSBuyin] = useState('20')
  const [sPlayers, setSPlayers] = useState([])

  const [rebuyModal, setRebuyModal] = useState(null)
  const [rebuyAmount, setRebuyAmount] = useState('')
  const [addonModal, setAddonModal] = useState(null)
  const [addonAmount, setAddonAmount] = useState('')
  const [cashoutModal, setCashoutModal] = useState(null)
  const [cashoutValue, setCashoutValue] = useState('')
  const [addPlayerModal, setAddPlayerModal] = useState(false)
  const [addPlayerName, setAddPlayerName] = useState('')
  const [removeConfirm, setRemoveConfirm] = useState(null)
  const [endConfirm, setEndConfirm] = useState(false)
  const [seatDrawModal, setSeatDrawModal] = useState(false)
  const [seatResult, setSeatResult] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const [seatConfirmClose, setSeatConfirmClose] = useState(false)
  const [seatSaved, setSeatSaved] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)

  function rebuildSession() {
    const s = applyEvents(metaRef.current, eventsRef.current)
    sessionRef.current = s
    setSession(s ? { ...s } : null)
    return s
  }

  // Load existing session on mount
  useEffect(() => {
    async function load() {
      try {
        const { data: metaRow } = await db.from('live_session').select('data').eq('id', 'current').single()
        if (!metaRow?.data?.meta) return
        const { data: evRows } = await db.from('live_session_events').select('*').order('created_at', { ascending: true })
        metaRef.current = metaRow.data.meta
        eventsRef.current = (evRows || []).map(r => r.event)
        const s = rebuildSession()
        if (s) { setView('live'); startTimer(s.startedAt) }
      } catch (_) {}
    }
    load()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [])

  // Realtime: listen for new events from other devices
  useEffect(() => {
    const channel = db.channel('live_events_rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_session_events' }, payload => {
        const ev = payload.new?.event
        if (!ev) return
        eventsRef.current = [...eventsRef.current, ev]
        rebuildSession()
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'live_session_events' }, () => {
        // Events cleared = session ended or reset
        eventsRef.current = []
        rebuildSession()
      })
      .subscribe()
    return () => db.removeChannel(channel)
  }, [])

  function startTimer(startedAt) {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
  }

  function formatElapsed(secs) {
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    const s = secs % 60
    if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
  }

  // Write a single event to DB — safe for concurrent writes
  async function pushEvent(ev) {
    eventsRef.current = [...eventsRef.current, ev]
    rebuildSession()
    try {
      await db.from('live_session_events').insert({ event: ev, created_at: new Date().toISOString() })
    } catch (e) {
      showToast('⚠ Sync-Fehler: ' + e.message)
    }
  }

  function startSession() {
    if (!sName || !sBuyin || sPlayers.length < 2) {
      showToast('⚠ Name, Buy-In und mind. 2 Spieler erforderlich'); return
    }
    const meta = {
      name: sName, date: sDate,
      buyin: parseFloat(sBuyin),
      startedAt: Date.now(),
      players: sPlayers,
    }
    metaRef.current = meta
    eventsRef.current = []
    rebuildSession()
    setView('live')
    startTimer(meta.startedAt)
    db.from('live_session').upsert(
      { id: 'current', data: { meta }, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    ).then(() => showToast('♠ Session gestartet!'))
  }

  function addRebuy(playerName, amount) {
    const amt = parseFloat(amount)
    if (isNaN(amt) || amt <= 0) { showToast('⚠ Ungültiger Betrag'); return }
    pushEvent({ type: 'rebuy', player: playerName, amount: amt, ts: Date.now() })
    setRebuyModal(null); setRebuyAmount('')
    showToast(`↺ Rebuy für ${playerName}: ${amt}€`)
  }

  function addAddon(playerName, amount) {
    const amt = parseFloat(amount)
    if (isNaN(amt) || amt <= 0) { showToast('⚠ Ungültiger Betrag'); return }
    pushEvent({ type: 'addon', player: playerName, amount: amt, ts: Date.now() })
    setAddonModal(null); setAddonAmount('')
    showToast(`➕ Add-on für ${playerName}: ${amt}€`)
  }

  function undoAddon(playerName) {
    const s = sessionRef.current
    if (!s) return
    const player = s.players.find(p => p.name === playerName)
    if (!player || player.addons.length === 0) { showToast('⚠ Kein Add-on zum Rückgängig machen'); return }
    pushEvent({ type: 'undo_addon', player: playerName, ts: Date.now() })
    showToast(`↩ Add-on für ${playerName} rückgängig`)
  }

  function setCashout(playerName, value) {
    const amount = parseFloat(value)
    if (isNaN(amount) || amount < 0) { showToast('⚠ Ungültiger Betrag'); return }
    pushEvent({ type: 'cashout', player: playerName, amount, ts: Date.now() })
    setCashoutModal(null); setCashoutValue('')
    showToast(`✓ Cash-Out für ${playerName}: ${amount}€`)
  }

  function removeCashout(playerName) {
    pushEvent({ type: 'uncashout', player: playerName, ts: Date.now() })
  }

  function undoRebuy(playerName) {
    const s = sessionRef.current
    if (!s) return
    const player = s.players.find(p => p.name === playerName)
    if (!player || player.rebuys.length === 0) { showToast('⚠ Kein Rebuy zum Rückgängig machen'); return }
    pushEvent({ type: 'undo_rebuy', player: playerName, ts: Date.now() })
    showToast(`↩ Rebuy für ${playerName} rückgängig`)
  }

  function removePlayer(playerName) {
    pushEvent({ type: 'remove_player', player: playerName, ts: Date.now() })
    setRemoveConfirm(null)
    showToast(`✓ ${playerName} entfernt`)
  }

  function addPlayer() {
    if (!addPlayerName) return
    const s = sessionRef.current
    if (!s) return
    if (s.players.find(p => p.name === addPlayerName)) {
      showToast('⚠ Spieler bereits dabei'); return
    }
    pushEvent({ type: 'add_player', player: addPlayerName, buyin: s.buyin, ts: Date.now() })
    // Add to seat result if exists
    if (seatResult) {
      const nextSeat = Math.max(...seatResult.map(p => p.seat)) + 1
      setSeatResult(prev => [...(prev||[]), { name: addPlayerName, seat: nextSeat, dealer: false }])
      setSeatSaved(false)
    }
    setAddPlayerModal(false); setAddPlayerName('')
    showToast(`✓ ${addPlayerName} ist dazugekommen`)
  }

  function drawSeats() {
    const s = sessionRef.current
    if (!s) return
    setSeatDrawModal(true)
    const isFirstDraw = !seatResult
    if (isFirstDraw) setDrawing(true)
    setSeatResult(null)
    setDragIdx(null)
    const timeout = isFirstDraw ? 1200 : 0
    setTimeout(() => {
      const shuffled = [...s.players.map(p => p.name)].sort(() => Math.random() - 0.5)
      const dealerIdx = Math.floor(Math.random() * shuffled.length)
      setSeatResult(shuffled.map((name, i) => ({ name, seat: i + 1, dealer: i === dealerIdx })))
      setDrawing(false)
    }, timeout)
  }

  async function saveSeatOrder() {
    const s = sessionRef.current
    if (!s || !seatResult) return
    try {
      await db.from('seating_history').insert({
        session_date: s.date,
        session_name: s.name,
        seats: seatResult,
        created_at: new Date().toISOString()
      })
      setSeatSaved(true)
      setSeatDrawModal(false)
      showToast('✓ Sitzordnung gespeichert!')
    } catch (e) { showToast('⚠ Fehler: ' + e.message) }
  }

  function handleDragSeat(fromIdx, toIdx) {
    if (fromIdx === toIdx || !seatResult) return
    const updated = [...seatResult]
    // Swap seats
    const tmp = updated[fromIdx].seat
    updated[fromIdx] = { ...updated[fromIdx], seat: updated[toIdx].seat }
    updated[toIdx] = { ...updated[toIdx], seat: tmp }
    // Re-sort by seat number
    updated.sort((a, b) => a.seat - b.seat)
    setSeatResult(updated)
    setSeatSaved(false)
  }

  async function endSession() {
    const s = sessionRef.current
    if (!s) return
    const missing = s.players.filter(p => p.cashout === null).map(p => p.name)
    if (missing.length > 0) { showToast(`⚠ Cash-Out fehlt: ${missing.join(', ')}`); return }
    const durationSeconds = Math.floor((Date.now() - s.startedAt) / 1000)
    const inserts = s.players.map(p => {
      const addons = p.addons || []
      const rebuySum = p.rebuys.reduce((a, r) => a + r, 0)
      const addonSum = addons.reduce((a, r) => a + r, 0)
      return {
        date: s.date, player_name: p.name, buy_in: p.buyin + rebuySum + addonSum,
        cash_out: p.cashout, rebuys: rebuySum,
        rebuy_count: p.rebuys.length, addons: addonSum, addon_count: addons.length,
        session_name: s.name, session_duration: durationSeconds,
      }
    })
    let { error } = await db.from('poker_sessions').insert(inserts)
    if (error && /addon/i.test(error.message || '')) {
      // Spalten addons/addon_count fehlen noch in der DB: ohne sie speichern (Add-ons stecken trotzdem im Buy-In)
      const fallback = inserts.map(({ addons, addon_count, ...rest }) => rest)
      ;({ error } = await db.from('poker_sessions').insert(fallback))
      if (!error) showToast('⚠ Add-on-Spalten fehlen in der Datenbank, Add-ons nur im Buy-In gespeichert')
    }
    if (error) { showToast('Fehler: ' + error.message); return }
    await db.from('live_session_events').delete().neq('id', 0)
    await db.from('live_session').delete().eq('id', 'current')
    if (timerRef.current) clearInterval(timerRef.current)
    showToast('✓ Session gespeichert!')
    onEnd()
  }

  // ── SETUP VIEW ──────────────────────────────────────────────────────────────
  if (view === 'setup') return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'20px' }}>
        <button onClick={onBack} className="btn-ghost" style={{ padding:'8px 14px', fontSize:'0.75rem' }}>← Zurück</button>
        <div className="font-display" style={{ fontSize:'0.9rem', color:'var(--gold)' }}>LIVE SESSION</div>
      </div>

      <div className="card" style={{ marginBottom:'16px' }}>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Session Name</label>
          <input className="input-field" value={sName} onChange={e => setSName(e.target.value)} placeholder="Poker Abend" />
        </div>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Datum</label>
          <input className="input-field" type="date" value={sDate} onChange={e => setSDate(e.target.value)}
            style={{ width:'100%', colorScheme:'inherit', boxSizing:'border-box' }} />
        </div>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Buy-In (€) — gilt für alle</label>
          <input className="input-field" type="number" value={sBuyin} onChange={e => setSBuyin(e.target.value)}
            placeholder="20" min="0" step="0.5" />
        </div>
      </div>

      <div className="card" style={{ marginBottom:'16px' }}>
        <div className="font-display" style={{ fontSize:'0.72rem', color:'var(--gold)', marginBottom:'12px' }}>
          SPIELER AUSWÄHLEN ({sPlayers.length})
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:'8px' }}>
          {[...players].sort((a, b) => {
            const countA = sessions.filter(s => s.player_name === a).length
            const countB = sessions.filter(s => s.player_name === b).length
            return countB - countA
          }).map(name => {
            const sel = sPlayers.includes(name)
            const count = sessions.filter(s => s.player_name === name).length
            return (
              <button key={name} onClick={() => setSPlayers(prev => sel ? prev.filter(p => p !== name) : [...prev, name])}
                style={{ display:'flex', alignItems:'center', gap:'7px', padding:'7px 14px', borderRadius:'20px', cursor:'pointer', fontSize:'0.85rem',
                  border:`1px solid ${sel ? 'rgba(var(--gold-rgb),0.6)' : 'rgba(var(--fg-rgb),0.1)'}`,
                  background: sel ? 'rgba(var(--gold-rgb),0.15)' : 'transparent',
                  color: sel ? 'var(--gold)' : 'var(--text-muted)' }}>
                <Avatar name={name} avatars={avatars} size={22} />
                {sel ? '✓ ' : ''}{name}
                <span style={{ fontSize:'0.6rem', color: sel ? 'rgba(var(--gold-rgb),0.6)' : 'rgba(var(--fg-rgb),0.2)' }}>{count}×</span>
              </button>
            )
          })}
        </div>
      </div>

      <button className="btn-gold" style={{ width:'100%', fontSize:'1rem', padding:'16px' }} onClick={startSession}>
        ▶ SESSION STARTEN
      </button>
    </div>
  )

  // ── LIVE VIEW ───────────────────────────────────────────────────────────────
  async function refreshSession() {
    try {
      const { data: metaRow } = await db.from('live_session').select('data').eq('id', 'current').single()
      if (!metaRow?.data?.meta) return
      const { data: evRows } = await db.from('live_session_events').select('*').order('created_at', { ascending: true })
      metaRef.current = metaRow.data.meta
      eventsRef.current = (evRows || []).map(r => r.event)
      rebuildSession()
      showToast('✓ Aktualisiert')
    } catch (_) { showToast('⚠ Fehler beim Aktualisieren') }
  }

  if (!session) return null
  const totalPot = session.players.reduce((s, p) => s + p.buyin + p.rebuys.reduce((a,r) => a+r, 0) + (p.addons || []).reduce((a,r) => a+r, 0), 0)
  const allCashedOut = session.players.every(p => p.cashout !== null)
  const cashoutSum = session.players.reduce((s, p) => s + (p.cashout || 0), 0)
  const diff = cashoutSum - totalPot
  const yearBadges = calcYearBadges(sessions)

  return (
    <div>
      {/* Header */}
      <div className="hero" style={{ marginBottom:'14px', padding:'16px 18px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'10px' }}>
          <div>
            <div className="font-display" style={{ fontSize:'0.8rem', color:'var(--gold)' }}>{session.name}</div>
            <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginTop:'2px' }}>{session.date}</div>
          </div>
          <div style={{ textAlign:'center' }}>
            <div style={{ fontFamily:'Cinzel,serif', fontSize:'1.4rem', color:'var(--pos)', letterSpacing:'0.05em' }}>
              ⏱ {formatElapsed(elapsed)}
            </div>
            <div style={{ fontSize:'0.6rem', color:'var(--text-muted)' }}>LAUFZEIT</div>
          </div>
          <div style={{ textAlign:'right' }}>
            <div className="font-display" style={{ fontSize:'1rem', color:'var(--gold)' }}>{totalPot}€</div>
            <div style={{ fontSize:'0.6rem', color:'var(--text-muted)' }}>GESAMTPOT</div>
          </div>
        </div>
        <div style={{ display:'flex', gap:'8px', alignItems:'stretch' }}>
          <div style={{ flex:1, display:'flex', flexDirection:'column', gap:'8px' }}>
            <button onClick={() => setAddPlayerModal(true)}
              style={{ width:'100%', padding:'11px', borderRadius:'10px', border:'1px solid rgba(96,165,250,0.35)', background:'rgba(96,165,250,0.08)', color:'#60a5fa', fontFamily:'Cinzel,serif', fontSize:'0.8rem', letterSpacing:'0.08em', cursor:'pointer' }}>
              + SPIELER HINZUFÜGEN
            </button>
            <button onClick={() => seatResult ? setSeatDrawModal(true) : drawSeats()}
              style={{ width:'100%', padding:'11px', borderRadius:'10px', border:'1px solid rgba(167,139,250,0.35)', background:'rgba(167,139,250,0.08)', color:'#a78bfa', fontFamily:'Cinzel,serif', fontSize:'0.8rem', letterSpacing:'0.08em', cursor:'pointer' }}>
              {seatResult ? '🎲 SITZORDNUNG ANZEIGEN' : '🎲 PLÄTZE & DEALER AUSLOSEN'}
            </button>
          </div>
          <button onClick={refreshSession}
            style={{ width:'56px', flexShrink:0, borderRadius:'10px', border:'1px solid rgba(var(--pos-rgb),0.35)', background:'rgba(var(--pos-rgb),0.08)', color:'var(--pos)', fontSize:'1.8rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}
            title="Aktualisieren">
            ↻
          </button>
        </div>
      </div>

      {/* Player cards */}
      {session.players.map(p => {
        const addons = p.addons || []
        const totalBuyin = p.buyin + p.rebuys.reduce((a,r) => a+r, 0) + addons.reduce((a,r) => a+r, 0)
        const profit = p.cashout !== null ? p.cashout - totalBuyin : null
        const hasCashout = p.cashout !== null
        const seatInfo = seatResult?.find(s => s.name === p.name)
        return (
          <div key={p.name} className="card" style={{ marginBottom:'10px', padding:'16px',
            border:`1px solid ${hasCashout ? 'rgba(var(--pos-rgb),0.3)' : 'rgba(var(--fg-rgb),0.08)'}`,
            background: hasCashout ? 'rgba(var(--pos-rgb),0.05)' : undefined }}>

            {/* Top row: Avatar + Name + Info */}
            <div style={{ display:'flex', alignItems:'center', gap:'12px', marginBottom:'12px' }}>
              <Avatar name={p.name} avatars={avatars} size={48} />
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:'6px', flexWrap:'wrap', marginBottom:'4px' }}>
                  <span style={{ fontWeight:700, fontSize:'1.05rem' }}>{p.name}</span>
                  {(yearBadges[p.name] || []).map((b, i) => (
                    <div key={i} style={{ display:'flex', flexDirection:'column', alignItems:'center', lineHeight:1, gap:'2px' }}>
                      <span style={{ fontSize:'0.75rem' }}>{b.emoji}</span>
                      <span style={{ fontSize:'0.5rem', color:'var(--text-muted)', fontFamily:'Cinzel,serif', fontWeight:600 }}>{b.year}</span>
                    </div>
                  ))}
                  {p.lateJoin && <span style={{ fontSize:'0.6rem', color:'#60a5fa', background:'rgba(96,165,250,0.12)', border:'1px solid rgba(96,165,250,0.3)', borderRadius:'4px', padding:'1px 6px' }}>LATE</span>}
                  {seatInfo && <span style={{ fontSize:'0.6rem', fontFamily:'Cinzel,serif', color: seatInfo.dealer ? 'var(--gold)' : '#a78bfa', background: seatInfo.dealer ? 'rgba(var(--gold-rgb),0.15)' : 'rgba(167,139,250,0.12)', border:`1px solid ${seatInfo.dealer ? 'rgba(var(--gold-rgb),0.4)' : 'rgba(167,139,250,0.3)'}`, borderRadius:'4px', padding:'1px 7px' }}>
                    {seatInfo.dealer ? '🃏 ' : ''}Sitzplatz {seatInfo.seat}
                  </span>}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
                  <span style={{ fontSize:'0.85rem', color:'var(--text-muted)' }}>Buy-In: <span style={{ color:'var(--text-primary)', fontWeight:600 }}>{totalBuyin}€</span></span>
                  {p.rebuys.length > 0 && <span style={{ fontSize:'0.8rem', color:'#f472b6', fontWeight:600 }}>{p.rebuys.length}× Rebuy</span>}
                  {addons.length > 0 && <span style={{ fontSize:'0.8rem', color:'#fb923c', fontWeight:600 }}>{addons.length}× Add-on</span>}
                  {hasCashout && (
                    <span style={{ fontSize:'0.85rem', fontFamily:'Cinzel,serif', color: profit > 0 ? 'var(--pos)' : profit < 0 ? 'var(--neg)' : 'var(--text-muted)', fontWeight:700, marginLeft:'auto' }}>
                      {profit > 0 ? '+' : ''}{profit}€
                    </span>
                  )}
                </div>
              </div>
              {hasCashout && (
                <button onClick={() => removeCashout(p.name)}
                  style={{ width:'28px', height:'28px', borderRadius:'50%', border:'1px solid rgba(var(--fg-rgb),0.15)', background:'rgba(var(--fg-rgb),0.05)', color:'var(--text-muted)', fontSize:'0.8rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>✕</button>
              )}
            </div>

            {/* Bottom row: Action buttons full width */}
            <div style={{ display:'flex', gap:'8px' }}>
              {!hasCashout ? (
                <button onClick={() => { setCashoutModal(p.name); setCashoutValue('') }}
                  style={{ flex:2, padding:'9px', borderRadius:'8px', border:'1px solid rgba(var(--pos-rgb),0.45)', background:'rgba(var(--pos-rgb),0.1)', color:'var(--pos)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer', fontWeight:600 }}>
                  💰 Cash-Out
                </button>
              ) : (
                <div style={{ flex:2, padding:'9px', borderRadius:'8px', background:'rgba(var(--pos-rgb),0.06)', border:'1px solid rgba(var(--pos-rgb),0.2)', textAlign:'center', fontFamily:'Cinzel,serif', fontSize:'0.75rem', color:'var(--pos)' }}>
                  ✓ {p.cashout}€
                </div>
              )}
              <button onClick={() => setRebuyModal(p.name)}
                style={{ flex:1, padding:'9px', borderRadius:'8px', border:'1px solid rgba(244,114,182,0.35)', background:'rgba(244,114,182,0.08)', color:'#f472b6', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                + Rebuy
              </button>
              {p.rebuys.length > 0 && (
                <button onClick={() => undoRebuy(p.name)}
                  style={{ padding:'9px 11px', borderRadius:'8px', border:'1px solid rgba(244,114,182,0.2)', background:'rgba(244,114,182,0.04)', color:'rgba(244,114,182,0.5)', fontSize:'0.85rem', cursor:'pointer' }}
                  title="Letzten Rebuy rückgängig">↩</button>
              )}
              <button onClick={() => setAddonModal(p.name)}
                style={{ flex:1, padding:'9px', borderRadius:'8px', border:'1px solid rgba(251,146,60,0.35)', background:'rgba(251,146,60,0.08)', color:'#fb923c', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                + Add-on
              </button>
              {addons.length > 0 && (
                <button onClick={() => undoAddon(p.name)}
                  style={{ padding:'9px 11px', borderRadius:'8px', border:'1px solid rgba(251,146,60,0.2)', background:'rgba(251,146,60,0.04)', color:'rgba(251,146,60,0.5)', fontSize:'0.85rem', cursor:'pointer' }}
                  title="Letztes Add-on rückgängig">↩</button>
              )}
              {!hasCashout && (
                <button onClick={() => setRemoveConfirm(p.name)}
                  style={{ padding:'9px 11px', borderRadius:'8px', border:'1px solid rgba(var(--neg-rgb),0.25)', background:'rgba(var(--neg-rgb),0.05)', color:'var(--neg)', fontSize:'0.85rem', cursor:'pointer' }}>✕</button>
              )}
            </div>
          </div>
        )
      })}

      {/* Pot balance */}
      {allCashedOut && (
        <div style={{ marginBottom:'12px', padding:'12px 16px', borderRadius:'10px',
          background: Math.abs(diff) < 0.01 ? 'rgba(var(--pos-rgb),0.08)' : 'rgba(var(--neg-rgb),0.08)',
          border: `1px solid ${Math.abs(diff) < 0.01 ? 'rgba(var(--pos-rgb),0.3)' : 'rgba(var(--neg-rgb),0.3)'}` }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.8rem' }}>
            <span style={{ color:'var(--text-muted)' }}>Pot: {totalPot}€ · Cash-Outs: {cashoutSum}€</span>
            <span style={{ color: Math.abs(diff) < 0.01 ? 'var(--pos)' : 'var(--neg)', fontFamily:'Cinzel,serif' }}>
              {Math.abs(diff) < 0.01 ? '✓ Ausgeglichen' : `Differenz: ${diff > 0 ? '+' : ''}${diff.toFixed(2)}€`}
            </span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ marginBottom:'12px' }}>
        <button onClick={() => setEndConfirm(true)}
          style={{ width:'100%', padding:'14px', borderRadius:'10px', border:'1px solid rgba(var(--gold-rgb),0.4)', background:'rgba(var(--gold-rgb),0.12)', color:'var(--gold)', fontFamily:'Cinzel,serif', fontSize:'0.8rem', cursor:'pointer', letterSpacing:'0.08em' }}>
          ✓ SESSION BEENDEN
        </button>
      </div>

      {/* Rebuy Modal */}
      {rebuyModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => { setRebuyModal(null); setRebuyAmount('') }}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px', textAlign:'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:'2rem', marginBottom:'8px' }}>↺</div>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'#f472b6', marginBottom:'4px' }}>REBUY</div>
            <div style={{ fontSize:'1rem', marginBottom:'16px' }}>{rebuyModal}</div>
            <label className="section-label">Betrag (€)</label>
            <input className="input-field" type="number" value={rebuyAmount}
              onChange={e => setRebuyAmount(e.target.value)}
              onFocus={e => e.target.select()}
              placeholder={String(session?.buyin || 20)} min="0" step="0.5" autoFocus
              style={{ fontSize:'1.4rem', textAlign:'center', marginBottom:'16px' }} />
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => { setRebuyModal(null); setRebuyAmount('') }}>Abbrechen</button>
              <button onClick={() => addRebuy(rebuyModal, rebuyAmount || session?.buyin)}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(244,114,182,0.4)', background:'rgba(244,114,182,0.12)', color:'#f472b6', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Bestätigen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add-on Modal */}
      {addonModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => { setAddonModal(null); setAddonAmount('') }}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px', textAlign:'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:'2rem', marginBottom:'8px' }}>➕</div>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'#fb923c', marginBottom:'4px' }}>ADD-ON</div>
            <div style={{ fontSize:'1rem', marginBottom:'6px' }}>{addonModal}</div>
            <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginBottom:'16px' }}>Chips nachkaufen, obwohl noch Chips da sind</div>
            <label className="section-label">Betrag (€)</label>
            <input className="input-field" type="number" value={addonAmount}
              onChange={e => setAddonAmount(e.target.value)}
              onFocus={e => e.target.select()}
              placeholder="10" min="0" step="0.5" autoFocus
              style={{ fontSize:'1.4rem', textAlign:'center', marginBottom:'16px' }} />
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => { setAddonModal(null); setAddonAmount('') }}>Abbrechen</button>
              <button onClick={() => addAddon(addonModal, addonAmount)}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(251,146,60,0.4)', background:'rgba(251,146,60,0.12)', color:'#fb923c', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Bestätigen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cash-Out Modal */}
      {cashoutModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => setCashoutModal(null)}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px' }} onClick={e => e.stopPropagation()}>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'var(--pos)', marginBottom:'6px' }}>💰 CASH-OUT</div>
            <div style={{ fontSize:'1rem', marginBottom:'16px' }}>{cashoutModal}</div>
            <label className="section-label">Betrag (€)</label>
            <input className="input-field" type="number" value={cashoutValue}
              onChange={e => setCashoutValue(e.target.value)}
              onFocus={e => e.target.select()}
              placeholder="0" min="0" step="0.5" autoFocus
              style={{ fontSize:'1.4rem', textAlign:'center', marginBottom:'16px' }} />
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => setCashoutModal(null)}>Abbrechen</button>
              <button onClick={() => setCashout(cashoutModal, cashoutValue)}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(var(--pos-rgb),0.4)', background:'rgba(var(--pos-rgb),0.12)', color:'var(--pos)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Bestätigen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Player Modal */}
      {addPlayerModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => setAddPlayerModal(false)}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px' }} onClick={e => e.stopPropagation()}>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'#60a5fa', marginBottom:'16px' }}>+ SPIELER HINZUFÜGEN</div>
            <label className="section-label">Spieler</label>
            <select className="input-field" value={addPlayerName} onChange={e => setAddPlayerName(e.target.value)} style={{ marginBottom:'10px' }}>
              <option value="">— Spieler auswählen —</option>
              {players.filter(p => !session.players.find(sp => sp.name === p)).map(p =>
                <option key={p} value={p}>{p}</option>
              )}
            </select>
            <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginBottom:'16px' }}>
              Buy-In: {session.buyin}€
            </div>
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => setAddPlayerModal(false)}>Abbrechen</button>
              <button onClick={addPlayer}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(96,165,250,0.4)', background:'rgba(96,165,250,0.12)', color:'#60a5fa', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Hinzufügen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Player Confirm */}
      {removeConfirm && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => setRemoveConfirm(null)}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px', textAlign:'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:'2rem', marginBottom:'8px' }}>✕</div>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'var(--neg)', marginBottom:'8px' }}>SPIELER ENTFERNEN?</div>
            <div style={{ fontSize:'1rem', marginBottom:'20px' }}>{removeConfirm}</div>
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => setRemoveConfirm(null)}>Abbrechen</button>
              <button onClick={() => removePlayer(removeConfirm)}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(var(--neg-rgb),0.4)', background:'rgba(var(--neg-rgb),0.1)', color:'var(--neg)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Entfernen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Seat Draw Modal */}
      {seatDrawModal && (() => {
        const n = seatResult ? seatResult.length : 0
        const dealer = seatResult ? seatResult.find(s => s.dealer) : null
        function tryClose() {
          if (seatResult && !seatSaved) { setSeatConfirmClose(true) }
          else { setSeatDrawModal(false); setDragIdx(null) }
        }

        function assignSeat(playerIdx, newSeat) {
          if (!seatResult) return
          const updated = [...seatResult]
          const oldSeat = updated[playerIdx].seat
          // Swap with whoever has newSeat
          const swapIdx = updated.findIndex(p => p.seat === newSeat)
          if (swapIdx !== -1) updated[swapIdx] = { ...updated[swapIdx], seat: oldSeat }
          updated[playerIdx] = { ...updated[playerIdx], seat: newSeat }
          updated.sort((a, b) => a.seat - b.seat)
          setSeatResult(updated)
          setSeatSaved(false)
          setDragIdx(null)
        }

        return (
          <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.92)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'16px' }}>

            {seatConfirmClose && (
              <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10, padding:'24px' }}>
                <div className="card" style={{ maxWidth:'300px', width:'100%', padding:'24px', textAlign:'center' }}>
                  <div style={{ fontSize:'1.5rem', marginBottom:'8px' }}>⚠️</div>
                  <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.85rem', color:'var(--gold)', marginBottom:'8px' }}>SITZORDNUNG VERWERFEN?</div>
                  <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginBottom:'20px' }}>Die Sitzordnung wurde noch nicht gespeichert.</div>
                  <div style={{ display:'flex', gap:'10px' }}>
                    <button className="btn-ghost" style={{ flex:1 }} onClick={() => setSeatConfirmClose(false)}>Zurück</button>
                    <button onClick={() => { setSeatConfirmClose(false); setSeatDrawModal(false); setDragIdx(null) }}
                      style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(var(--neg-rgb),0.4)', background:'rgba(var(--neg-rgb),0.1)', color:'var(--neg)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                      Verwerfen
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="card" style={{ maxWidth:'380px', width:'100%', padding:'24px', maxHeight:'92vh', overflowY:'auto' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' }}>
                <div className="font-display" style={{ fontSize:'1rem', color:'#a78bfa', letterSpacing:'0.12em' }}>🎲 PLÄTZE & DEALER</div>
                <button onClick={tryClose} style={{ background:'rgba(var(--fg-rgb),0.06)', border:'1px solid rgba(var(--fg-rgb),0.1)', borderRadius:'8px', color:'var(--text-muted)', padding:'5px 10px', cursor:'pointer', fontSize:'0.8rem' }}>✕</button>
              </div>

              {drawing ? (
                <div style={{ textAlign:'center', padding:'32px 0' }}>
                  <div style={{ fontSize:'2.5rem', animation:'spin 0.4s linear infinite' }}>🎲</div>
                  <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.75rem', color:'var(--text-muted)', marginTop:'12px', letterSpacing:'0.1em' }}>WIRD AUSGELOST…</div>
                  <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
                </div>
              ) : seatResult ? (
                <>
                  {/* Poker Table — SVG + HTML avatar overlays */}
                  <div style={{ position:'relative', width:'100%', maxWidth:'320px', margin:'0 auto 16px' }}>
                    <svg viewBox="0 0 320 320" style={{ width:'100%', display:'block' }}>
                          <ellipse cx="160" cy="160" rx="130" ry="130" fill="#1a3a1a" stroke="#2d5a2d" strokeWidth="3"/>
                          <ellipse cx="160" cy="160" rx="114" ry="114" fill="#1e4620" stroke="#3a7a3a" strokeWidth="1.5"/>
                          <ellipse cx="160" cy="160" rx="148" ry="148" fill="none" stroke="#4a3000" strokeWidth="14"/>
                          <text x="160" y="166" textAnchor="middle" fontSize="24" fill="rgba(var(--fg-rgb),0.07)" fontFamily="serif">♠</text>
                          {seatResult.map((p, i) => {
                            const angle = (2 * Math.PI * i / n) - Math.PI / 2
                            const px = 160 + 116 * Math.cos(angle)
                            const py = 160 + 116 * Math.sin(angle)
                            const isDealer = p.dealer
                            const labelX = 160 + 153 * Math.cos(angle)
                            const labelY = 160 + 153 * Math.sin(angle)
                            return (
                              <g key={p.name}>
                                {/* Ring around avatar */}
                                <circle cx={px} cy={py} r="20"
                                  fill="transparent"
                                  stroke={isDealer ? 'var(--gold)' : 'rgba(167,139,250,0.7)'}
                                  strokeWidth={isDealer ? 3 : 2}/>
                                {/* Seat number badge */}
                                <circle cx={px+14} cy={py+14} r="9" fill={isDealer ? 'var(--gold)' : '#5b21b6'} stroke="#0a0a0c" strokeWidth="1.5"/>
                                <text x={px+14} y={py+15} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="900" fill={isDealer ? '#000' : '#fff'} fontFamily="serif">{p.seat}</text>
                                {/* Dealer chip */}
                                {isDealer && (
                                  <>
                                    <circle cx={px-14} cy={py-14} r="9" fill="#C9A84C" stroke="#8a6a00" strokeWidth="1.5"/>
                                    <text x={px-14} y={py-14} textAnchor="middle" dominantBaseline="middle" fontSize="7" fill="#000" fontWeight="900">D</text>
                                  </>
                                )}
                                {/* Name */}
                                <text x={labelX} y={labelY} textAnchor="middle" dominantBaseline="middle"
                                  fontSize="10" fill={isDealer ? '#f5d885' : 'rgba(var(--fg-rgb),0.95)'}
                                  fontWeight="700" fontFamily="sans-serif">
                                  {p.name.length > 8 ? p.name.slice(0,7)+'…' : p.name}
                                </text>
                              </g>
                            )
                          })}
                        </svg>
                        {/* HTML avatar overlays — rendered on top of SVG */}
                        {seatResult.map((p, i) => {
                          const angle = (2 * Math.PI * i / n) - Math.PI / 2
                          // Convert SVG coords to % of container
                          const pxRaw = 160 + 116 * Math.cos(angle)
                          const pyRaw = 160 + 116 * Math.sin(angle)
                          const left = `${(pxRaw / 320) * 100}%`
                          const top = `${(pyRaw / 320) * 100}%`
                          return (
                            <div key={p.name} style={{ position:'absolute', left, top, transform:'translate(-50%,-50%)', width:'36px', height:'36px', borderRadius:'50%', overflow:'hidden', pointerEvents:'none' }}>
                              <Avatar name={p.name} avatars={avatars} size={36} />
                            </div>
                          )
                        })}
                  </div>

                  {dealer && (
                    <div style={{ textAlign:'center', marginBottom:'14px', padding:'7px 14px', borderRadius:'10px', background:'rgba(var(--gold-rgb),0.1)', border:'1px solid rgba(var(--gold-rgb),0.3)' }}>
                      <span style={{ fontFamily:'Cinzel,serif', fontSize:'0.75rem', color:'var(--gold)' }}>🃏 DEALER: {dealer.name} — Sitzplatz {dealer.seat}</span>
                    </div>
                  )}

                  {/* Save button right under dealer line */}
                  {!seatSaved ? (
                    <button onClick={saveSeatOrder}
                      style={{ width:'100%', padding:'10px', borderRadius:'10px', border:'1px solid rgba(var(--pos-rgb),0.4)', background:'rgba(var(--pos-rgb),0.12)', color:'var(--pos)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer', letterSpacing:'0.08em', marginBottom:'12px' }}>
                      💾 SITZORDNUNG SPEICHERN
                    </button>
                  ) : (
                    <div style={{ textAlign:'center', padding:'8px', borderRadius:'10px', background:'rgba(var(--pos-rgb),0.08)', border:'1px solid rgba(var(--pos-rgb),0.2)', color:'var(--pos)', fontFamily:'Cinzel,serif', fontSize:'0.7rem', marginBottom:'12px' }}>
                      ✓ Gespeichert
                    </div>
                  )}

                  {/* Up/Down arrow seat editor */}
                  <div style={{ fontFamily:'Cinzel,serif', fontSize:'0.55rem', color:'rgba(var(--fg-rgb),0.3)', letterSpacing:'0.15em', marginBottom:'8px' }}>SITZORDNUNG ANPASSEN</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:'6px', marginBottom:'14px' }}>
                    {[...seatResult].sort((a,b) => a.seat - b.seat).map((p, idx, arr) => (
                      <div key={p.name} style={{ display:'flex', alignItems:'center', gap:'10px', padding:'8px 12px', borderRadius:'10px',
                        background: p.dealer ? 'rgba(var(--gold-rgb),0.08)' : 'rgba(var(--fg-rgb),0.03)',
                        border: `1px solid ${p.dealer ? 'rgba(var(--gold-rgb),0.25)' : 'rgba(var(--fg-rgb),0.07)'}` }}>
                        {/* Seat number */}
                        <div style={{ width:'28px', height:'28px', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, background: p.dealer ? 'rgba(var(--gold-rgb),0.2)' : 'rgba(167,139,250,0.15)', border:`1px solid ${p.dealer ? 'rgba(var(--gold-rgb),0.5)' : 'rgba(167,139,250,0.4)'}`, fontFamily:'Cinzel,serif', fontSize:'0.8rem', fontWeight:700, color: p.dealer ? 'var(--gold)' : '#a78bfa' }}>
                          {p.seat}
                        </div>
                        <Avatar name={p.name} avatars={avatars} size={30} />
                        <div style={{ flex:1, fontSize:'0.88rem', color: p.dealer ? 'var(--gold)' : 'var(--text-primary)', fontWeight: p.dealer ? 600 : 400, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          {p.dealer ? '🃏 ' : ''}{p.name}
                        </div>
                        {/* Up/Down arrows */}
                        <div style={{ display:'flex', flexDirection:'column', gap:'3px', flexShrink:0 }}>
                          <button onClick={() => { if (idx > 0) assignSeat(seatResult.findIndex(s => s.name === p.name), arr[idx-1].seat) }}
                            disabled={idx === 0}
                            style={{ width:'28px', height:'26px', borderRadius:'6px', border:'1px solid rgba(var(--fg-rgb),0.12)', background:'rgba(var(--fg-rgb),0.04)', color: idx === 0 ? 'rgba(var(--fg-rgb),0.15)' : 'var(--text-primary)', fontSize:'0.9rem', cursor: idx === 0 ? 'default' : 'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                            ▲
                          </button>
                          <button onClick={() => { if (idx < arr.length-1) assignSeat(seatResult.findIndex(s => s.name === p.name), arr[idx+1].seat) }}
                            disabled={idx === arr.length-1}
                            style={{ width:'28px', height:'26px', borderRadius:'6px', border:'1px solid rgba(var(--fg-rgb),0.12)', background:'rgba(var(--fg-rgb),0.04)', color: idx === arr.length-1 ? 'rgba(var(--fg-rgb),0.15)' : 'var(--text-primary)', fontSize:'0.9rem', cursor: idx === arr.length-1 ? 'default' : 'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                            ▼
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
                <div style={{ display:'flex', gap:'8px' }}>
                  <button className="btn-ghost" style={{ flex:1 }} onClick={tryClose}>Schließen</button>
                  <button onClick={() => { setDragIdx(null); drawSeats() }}
                    style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(167,139,250,0.4)', background:'rgba(167,139,250,0.12)', color:'#a78bfa', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                    🎲 Nochmal
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

            {/* End Confirm Modal */}
      {endConfirm && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => setEndConfirm(false)}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px', textAlign:'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:'2rem', marginBottom:'8px' }}>♠</div>
            <div className="font-display" style={{ fontSize:'0.85rem', color:'var(--gold)', marginBottom:'8px' }}>SESSION BEENDEN?</div>
            {session.players.filter(p => p.cashout === null).length > 0 && (
              <div style={{ fontSize:'0.8rem', color:'var(--neg)', marginBottom:'12px' }}>
                ⚠ Cash-Out fehlt: {session.players.filter(p => p.cashout === null).map(p => p.name).join(', ')}
              </div>
            )}
            <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:'24px' }}>
              {session.players.length} Spieler · {totalPot}€ Pot
            </div>
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => setEndConfirm(false)}>Abbrechen</button>
              <button onClick={() => { setEndConfirm(false); endSession() }}
                style={{ flex:1, padding:'13px', borderRadius:'10px', border:'1px solid rgba(var(--gold-rgb),0.4)', background:'rgba(var(--gold-rgb),0.12)', color:'var(--gold)', fontFamily:'Cinzel,serif', fontSize:'0.75rem', cursor:'pointer' }}>
                ✓ Speichern
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Manual Entry ────────────────────────────────────────────────────────────
function ManualEntry({ players, onSessionAdded }) {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [player, setPlayer] = useState('')
  const [buyin, setBuyin] = useState('')
  const [cashout, setCashout] = useState('')
  const [rebuys, setRebuys] = useState([])
  const [showRebuyDialog, setShowRebuyDialog] = useState(false)
  const [rebuyAmounts, setRebuyAmounts] = useState(['20', '0'])
  const [loading, setLoading] = useState(false)

  const totalBuyin = parseFloat(buyin || 0) + rebuys.reduce((s, r) => s + r, 0)
  const profit = parseFloat(cashout || 0) - totalBuyin
  const showPreview = buyin !== '' && cashout !== ''

  function openRebuyDialog() { setRebuyAmounts(['20', '0']); setShowRebuyDialog(true) }
  function confirmRebuy() {
    const newRebuys = rebuyAmounts.map(r => parseFloat(r)).filter(r => !isNaN(r) && r > 0)
    if (newRebuys.length > 0) setRebuys(prev => [...prev, ...newRebuys])
    setShowRebuyDialog(false)
  }
  function removeRebuy(i) { setRebuys(rebuys.filter((_, idx) => idx !== i)) }

  async function handleSubmit() {
    if (!date || !player || buyin === '' || cashout === '') {
      showToast('⚠ Bitte alle Felder ausfüllen'); return
    }
    setLoading(true)
    const rebuyTotal = rebuys.reduce((s, r) => s + r, 0)
    const { error } = await db.from('poker_sessions').insert([{
      date, player_name: player, buy_in: totalBuyin,
      cash_out: parseFloat(cashout), rebuys: rebuyTotal, rebuy_count: rebuys.length,
    }])
    setLoading(false)
    if (error) { showToast('Fehler: ' + error.message); return }
    showToast('✓ Eintrag gespeichert!')
    setPlayer(''); setBuyin(''); setCashout(''); setRebuys([])
    onSessionAdded()
  }

  return (
    <div>
      <div className="font-display" style={{ fontSize:'0.72rem', color:'var(--text-muted)', letterSpacing:'0.12em', marginBottom:'12px' }}>
        MANUELLER EINTRAG
      </div>
      <div className="card" style={{ marginBottom:'16px' }}>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Datum</label>
          <input className="input-field" type="date" value={date} onChange={e => setDate(e.target.value)}
            style={{ width:'100%', colorScheme:'inherit', boxSizing:'border-box' }} />
        </div>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Spieler</label>
          <select className="input-field" value={player} onChange={e => setPlayer(e.target.value)}>
            <option value="">— Spieler auswählen —</option>
            {players.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div style={{ marginBottom:'14px' }}>
          <label className="section-label">Buy-In (€)</label>
          <input className="input-field" type="number" placeholder="0.00" step="0.01" min="0"
            value={buyin} onChange={e => setBuyin(e.target.value)} />
        </div>
        {rebuys.length > 0 && (
          <div style={{ marginBottom:'12px' }}>
            <label className="section-label">Rebuys ({rebuys.length}×)</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:'6px' }}>
              {rebuys.map((r, i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:'6px', background:'rgba(244,114,182,0.08)', border:'1px solid rgba(244,114,182,0.3)', borderRadius:'20px', padding:'4px 10px 4px 12px' }}>
                  <span style={{ fontFamily:'Cinzel,serif', fontSize:'0.8rem', color:'#f472b6' }}>{r.toFixed(2)}€</span>
                  <button onClick={() => removeRebuy(i)} style={{ background:'none', border:'none', color:'rgba(244,114,182,0.6)', cursor:'pointer', fontSize:'0.85rem', padding:0 }}>✕</button>
                </div>
              ))}
            </div>
          </div>
        )}
        <button onClick={openRebuyDialog} className="btn-ghost" style={{ width:'100%', marginBottom:'14px', fontSize:'0.7rem', borderColor:'rgba(244,114,182,0.3)', color:'#f472b6' }}>
          + REBUY HINZUFÜGEN
        </button>
        <div style={{ marginBottom:'16px' }}>
          <label className="section-label">Cash-Out (€)</label>
          <input className="input-field" type="number" placeholder="0.00" step="0.01" min="0"
            value={cashout} onChange={e => setCashout(e.target.value)} />
        </div>
        {showPreview && (
          <div style={{ background:'rgba(var(--fg-rgb),0.05)', borderRadius:'10px', padding:'14px 16px', marginBottom:'16px', display:'flex', justifyContent:'space-between', alignItems:'center', border:'1px solid rgba(var(--gold-rgb),0.1)' }}>
            <div>
              <div className="section-label" style={{ marginBottom:'2px' }}>Total Buy-In</div>
              <div style={{ color:'var(--text-primary)' }}>{totalBuyin.toFixed(2)} €</div>
            </div>
            <div style={{ textAlign:'right' }}>
              <div className="section-label" style={{ marginBottom:'2px' }}>Profit / Verlust</div>
              <div className={`font-display ${profit > 0 ? 'profit-pos' : profit < 0 ? 'profit-neg' : 'profit-neu'}`}
                style={{ fontSize:'1.1rem' }}>{formatEuroSign(profit)}</div>
            </div>
          </div>
        )}
        <button className="btn-gold" style={{ width:'100%' }} onClick={handleSubmit} disabled={loading}>
          {loading ? '…' : '♠ Eintrag speichern'}
        </button>
      </div>

      {showRebuyDialog && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:500, padding:'20px' }}
          onClick={() => setShowRebuyDialog(false)}>
          <div className="card" style={{ maxWidth:'320px', width:'100%', padding:'24px' }} onClick={e => e.stopPropagation()}>
            <div className="font-display" style={{ fontSize:'0.9rem', color:'#f472b6', marginBottom:'16px' }}>🔄 REBUY HINZUFÜGEN</div>
            {rebuyAmounts.map((amt, i) => (
              <div key={i} style={{ marginBottom:'10px' }}>
                <label className="section-label">Rebuy {rebuys.length + i + 1} (€)</label>
                <input className="input-field" type="text" inputMode="decimal" placeholder="0" value={amt}
                  onChange={e => setRebuyAmounts(prev => prev.map((v, idx) => idx === i ? e.target.value : v))}
                  onFocus={e => e.target.select()} autoFocus={i === 0} style={{ textAlign:'center', fontSize:'1.1rem' }} />
              </div>
            ))}
            <button className="btn-ghost" style={{ width:'100%', marginBottom:'12px', fontSize:'0.68rem' }}
              onClick={() => setRebuyAmounts(prev => [...prev, ''])}>+ Noch einen</button>
            <div style={{ display:'flex', gap:'10px' }}>
              <button className="btn-ghost" style={{ flex:1 }} onClick={() => setShowRebuyDialog(false)}>Abbrechen</button>
              <button className="btn-gold" style={{ flex:1, borderColor:'rgba(244,114,182,0.5)', background:'rgba(244,114,182,0.15)', color:'#f472b6' }} onClick={confirmRebuy}>✓</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main Eintrag ─────────────────────────────────────────────────────────────
export default function Eintrag({ players, avatars = {}, sessions = [], onSessionAdded }) {
  const [mode, setMode] = useState('home') // home | live | manual
  const [hasLive, setHasLive] = useState(false)

  // Check if live session exists
  useEffect(() => {
    db.from('live_session').select('id').eq('id', 'current').single()
      .then(({ data }) => { if (data) setHasLive(true) })
      .catch(() => {})
  }, [])

  if (mode === 'live') return (
    <div style={{ padding: '8px 16px 20px', maxWidth: 600, margin: '0 auto' }}>
      <LiveSession
        players={players}
        avatars={avatars}
        sessions={sessions}
        onEnd={() => { setHasLive(false); setMode('home'); onSessionAdded() }}
        onBack={() => setMode('home')}
      />
    </div>
  )

  if (mode === 'manual') return (
    <div style={{ padding: '8px 16px 20px', maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'20px' }}>
        <button onClick={() => setMode('home')} className="btn-ghost" style={{ padding:'8px 14px', fontSize:'0.75rem' }}>← Zurück</button>
        <div className="font-display" style={{ fontSize:'0.9rem', color:'var(--gold)' }}>MANUELLER EINTRAG</div>
      </div>
      <ManualEntry players={players} onSessionAdded={() => { onSessionAdded(); setMode('home') }} />
    </div>
  )

  // Home
  return (
    <div style={{ padding: '8px 16px 20px', maxWidth: 600, margin: '0 auto' }}>
      {/* Laufender Abend */}
      {hasLive && (
        <button onClick={() => setMode('live')} className="card" style={{ width:'100%', display:'flex', alignItems:'center', gap:12, padding:'14px 16px', marginBottom:12, cursor:'pointer', textAlign:'left', border:'1px solid rgba(var(--pos-rgb),0.35)', fontFamily:'Inter, sans-serif', color:'var(--text-primary)' }}>
          <span className="live-ping" />
          <span style={{ flex:1, minWidth:0 }}>
            <span style={{ display:'block', fontWeight:600, fontSize:'0.95rem' }}>Abend läuft</span>
            <span style={{ display:'block', fontSize:'0.78rem', color:'var(--text-muted)', marginTop:2 }}>Tippe, um weiterzumachen</span>
          </span>
          <span style={{ padding:'8px 14px', borderRadius:12, background:'rgba(var(--pos-rgb),0.15)', color:'var(--pos)', fontWeight:600, fontSize:'0.8rem' }}>Fortsetzen</span>
        </button>
      )}

      {/* Hauptknopf: Live-Abend starten */}
      <button onClick={() => setMode('live')} className="hero start-btn" style={{ marginBottom: 28 }}>
        <span style={{ flex:1, minWidth:0 }}>
          <span className="section-label" style={{ display:'block', margin:0 }}>Cash-Abend</span>
          <span className="font-display" style={{ display:'block', fontSize:'1.45rem', fontWeight:500, color:'#F3EBD6', marginTop:6, lineHeight:1.15 }}>{hasLive ? 'Live-Abend öffnen' : 'Live-Abend starten'}</span>
          <span style={{ display:'block', fontSize:'0.82rem', color:'rgba(243,235,214,.72)', marginTop:6 }}>Spieler wählen, Buy-ins und Rebuys live mitschreiben</span>
        </span>
        <span className="play-orb" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>
        </span>
      </button>

      <div className="section-label" style={{ paddingLeft: 4 }}>Hall of Fame</div>
      <PlayerOfMonth sessions={sessions} avatars={avatars} />
    </div>
  )
}
