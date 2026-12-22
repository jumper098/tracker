import { useState, useEffect } from 'react'
import { setCrownHolder } from './lib/looks'
import { crownHolder } from './lib/potm'
import { setLatestNight } from './lib/nicks'
import { db, fetchAll } from './lib/supabase'
import { useAvatars } from './hooks/useAvatars'
import { Toast, showToast } from './components/Toast'
import TabBar from './components/TabBar'
import ThemeToggle from './components/ThemeToggle'
import LoginScreen from './components/LoginScreen'
import InstallHint from './components/InstallHint'
import DailyGreeting from './components/DailyGreeting'
import LookEditor from './components/LookEditor'
import ProfileMenu from './components/ProfileMenu'
import { AuthProvider, useAuth } from './context/AuthContext'
import Eintrag from './pages/Eintrag'
import Sessions from './pages/Sessions'
import Rangliste from './pages/Rangliste'
import Grafik from './pages/Grafik'
import Awards from './pages/Awards'
import Turnier from './pages/Turnier'
import Ich from './pages/Ich'

// Alte Tab-Namen (gespeichert oder von Seiten aufgerufen) auf die 3 neuen Bereiche abbilden
const OLD_TAB = { eintrag: 'tisch', turnier: 'tisch', sessions: 'abende', grafik: 'rangliste', awards: 'rangliste' }
const SUB_OF = { eintrag: 1, turnier: 1, rangliste: 1, grafik: 1, awards: 1 }
const SUBS = {
  tisch: [['eintrag', 'Cash-Abend'], ['turnier', 'Turnier']],
  rangliste: [['rangliste', 'Rangliste'], ['grafik', 'Statistik'], ['awards', 'Abzeichen']],
}
const HEAD = {
  tisch: { eyebrow: 'All In · Poker Club', title: 'Tisch' },
  abende: { eyebrow: 'Alle Abende', title: 'Abende' },
  rangliste: { eyebrow: 'Saison & Allzeit', title: 'Rangliste' },
  ich: { eyebrow: 'Dein Profil', title: 'Ich' },
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  )
}

// Ohne Login (oder Gastmodus) sieht man nur die Profilauswahl
function AuthGate() {
  const { ready, me, guest } = useAuth()
  const avatarApi = useAvatars()

  if (!ready) return <Loading />
  if (!me && !guest) {
    return (
      <>
        <LoginScreen avatars={avatarApi.avatars} />
        <Toast />
        <GlobalStyles />
      </>
    )
  }
  return <MainApp avatarApi={avatarApi} />
}

function MainApp({ avatarApi }) {
  const { players: playerRows, me, guest, reloadPlayers, signOut } = useAuth()
  // Gastmodus: Knoepfe mit data-write ausblenden (siehe index.css)
  useEffect(() => { document.documentElement.classList.toggle('guest', !!guest && !me) }, [guest, me])
  // 3 Bereiche statt 6. Alte gespeicherte Tabs werden umgeleitet.
  const [tab, setTab] = useState(() => OLD_TAB[localStorage.getItem('poker_tab')] || localStorage.getItem('poker_tab') || 'tisch')
  const [sub, setSub] = useState(() => ({
    tisch: localStorage.getItem('poker_sub_tisch') || 'eintrag',
    rangliste: localStorage.getItem('poker_sub_rangliste') || 'rangliste',
  }))
  const [sessions, setSessions] = useState([])
  const [seatingHistory, setSeatingHistory] = useState([])
  const [tournaments, setTournaments] = useState([])
  const [lookOpen, setLookOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [status, setStatus] = useState('connecting')
  const { avatars, uploadAvatar, deleteAvatar } = avatarApi

  // Die Seiten arbeiten weiter mit Namen. Die Liste kommt jetzt aus der Datenbank
  // und ist damit auf jedem Handy gleich.
  const players = playerRows.map(p => p.name)

  function handleTabChange(newTab) {
    const t = OLD_TAB[newTab] || newTab
    localStorage.setItem('poker_tab', t)
    setTab(t)
    if (SUB_OF[newTab]) pickSub(t, newTab)
    window.scrollTo(0, 0)
  }
  function pickSub(t, page) {
    localStorage.setItem('poker_sub_' + t, page)
    setSub(prev => ({ ...prev, [t]: page }))
  }

  useEffect(() => {
    loadAll()
    // Läuft ein Turnier, direkt in den Turnier-Tab springen
    db.from('live_tournament').select('id').eq('id', 'current').maybeSingle()
      .then(({ data }) => { if (data) handleTabChange('turnier') })
    const channel = db.channel('poker_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poker_sessions' }, loadSessions)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poker_tournaments' }, loadTournaments)
      .subscribe()
    return () => db.removeChannel(channel)
  }, [])

  async function loadAll() {
    setLoading(true)
    await Promise.all([loadSessions(), loadTournaments()])
    setLoading(false)
    setStatus('connected')
  }

  async function loadSessions() {
    const { data, error } = await fetchAll('poker_sessions', '*', q => q.order('date', { ascending: false }))
    const { data: seatingData } = await db.from('seating_history').select('*').order('created_at', { ascending: false })
    if (seatingData) setSeatingHistory(seatingData)
    if (error) { setStatus('error'); return }
    setCrownHolder(crownHolder(data || []))
    setLatestNight((data || []).reduce((m, s) => (s.date > m ? s.date : m), '') || null)
    setSessions(data || [])
    // Neue Namen aus Sessions legt die Datenbank selbst als Spieler an
    reloadPlayers()
  }

  async function loadTournaments() {
    const { data, error } = await db.from('poker_tournaments').select('*').order('date', { ascending: false })
    if (!error) setTournaments(data || [])
  }

  // Umbenennen: Datenbank (Spieler + alle Sessions) per RPC, danach das Profilbild mitnehmen
  async function renamePlayer(player, newName) {
    if (!newName || newName === player.name) return true
    const { error } = await db.rpc('rename_player', { p_player: player.id, p_name: newName })
    if (error) { showToast('⚠ ' + error.message); return false }

    const oldName = player.name
    const { data: files } = await db.storage.from('poker-photos').list('avatars')
    const match = (files || []).find(f => decodeURIComponent(f.name.replace(/\.[^.]+$/, '')) === oldName)
    if (match) {
      const ext = match.name.split('.').pop()
      const oldPath = `avatars/${match.name}`
      const newPath = `avatars/${encodeURIComponent(newName)}.${ext}`
      const { data: urlData } = db.storage.from('poker-photos').getPublicUrl(oldPath)
      const blob = await (await fetch(urlData.publicUrl)).blob()
      await db.storage.from('poker-photos').upload(newPath, blob, { upsert: true, contentType: blob.type })
      await db.storage.from('poker-photos').remove([oldPath])
    }

    await Promise.all([reloadPlayers(), loadSessions()])
    showToast('✓ ' + oldName + ' → ' + newName)
    return true
  }

  const pages = { ich: Ich, eintrag: Eintrag, sessions: Sessions, rangliste: Rangliste, grafik: Grafik, awards: Awards, turnier: Turnier }
  const pageId = tab === 'abende' ? 'sessions' : tab === 'ich' ? 'ich' : (sub[tab] || 'eintrag')
  const PageComponent = pages[pageId] || Eintrag
  const head = HEAD[tab] || HEAD.tisch

  return (
    <div>
      <header className="topbar">
        <ProfileMenu
          sessions={sessions}
          tournaments={tournaments}
          onOpenLook={() => setLookOpen(true)}
          avatars={avatars}
          onUploadAvatar={uploadAvatar}
          onDeleteAvatar={deleteAvatar}
          onRename={renamePlayer}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          onAvatarClick={() => handleTabChange('ich')}
        />
        <div className="title">
          <div className="live-dot">
            <i style={{ background: status === 'connected' ? 'var(--pos)' : status === 'error' ? 'var(--neg)' : 'var(--gold)', animation: status === 'connecting' ? 'pulse 1s infinite' : 'none' }} />
            {status === 'connected' ? head.eyebrow : status === 'error' ? 'Offline' : 'Verbinde …'}
          </div>
          <h1>{head.title}</h1>
        </div>
        {tab === 'ich' && me ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="icon-btn" aria-label="Profil einstellen" title="Profil einstellen" onClick={() => setSettingsOpen(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>
            </button>
            <button className="icon-btn" aria-label="Abmelden" title="Abmelden" onClick={signOut}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7"/><path d="M13 4v16l6-2V6l-6-2z"/><circle cx="15.5" cy="12" r=".6" fill="currentColor"/></svg>
            </button>
          </div>
        ) : <ThemeToggle />}
      </header>
      <InstallHint button={false} />
      <DailyGreeting sessions={sessions} tournaments={tournaments} avatars={avatars} onOpenLook={() => setLookOpen(true)} />
      {lookOpen && <LookEditor sessions={sessions} tournaments={tournaments} avatars={avatars} onClose={() => setLookOpen(false)} />}

      {SUBS[tab] && (
        <div className="seg" role="tablist">
          {SUBS[tab].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={pageId === id} className={pageId === id ? 'on' : ''} onClick={() => pickSub(tab, id)}>{label}</button>
          ))}
        </div>
      )}

      {guest && !me && (
        <div style={{
          position: 'fixed', bottom: 'calc(84px + env(safe-area-inset-bottom))', left: '50%', transform: 'translateX(-50%)',
          zIndex: 150, background: 'rgba(20,20,22,0.95)', border: '1px solid rgba(201,168,76,0.25)',
          borderRadius: 20, padding: '6px 14px', fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap',
        }}>
          Gastmodus: nur ansehen
        </div>
      )}

      <div style={{ minHeight: '100vh', paddingBottom: 90 }}>
        {loading ? <Loading /> : (
          <PageComponent
            sessions={sessions}
            tournaments={tournaments}
            seatingHistory={seatingHistory}
            players={players}
            avatars={avatars}
            onSessionAdded={loadSessions}
            onRefresh={loadAll}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </div>

      <TabBar active={tab} onChange={handleTabChange} />
      <Toast />
      <GlobalStyles />
    </div>
  )
}

function Loading() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: '16px' }}>
      <div style={{ fontSize: '2rem', animation: 'spin 1s linear infinite' }}>♠</div>
      <div className="font-display" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', letterSpacing: '0.2em' }}>LADEN…</div>
      <GlobalStyles />
    </div>
  )
}

function GlobalStyles() {
  return (
    <style>{`
      @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.4 } }
      @keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
    `}</style>
  )
}
