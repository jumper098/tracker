import { useState, useEffect } from 'react'
import { db } from './lib/supabase'
import { useAvatars } from './hooks/useAvatars'
import { Toast, showToast } from './components/Toast'
import TabBar from './components/TabBar'
import LoginScreen from './components/LoginScreen'
import ProfileMenu from './components/ProfileMenu'
import { AuthProvider, useAuth } from './context/AuthContext'
import Eintrag from './pages/Eintrag'
import Sessions from './pages/Sessions'
import Rangliste from './pages/Rangliste'
import Grafik from './pages/Grafik'
import Awards from './pages/Awards'
import Turnier from './pages/Turnier'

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
  const { players: playerRows, me, guest, reloadPlayers } = useAuth()
  const [tab, setTab] = useState(() => localStorage.getItem('poker_tab') || 'eintrag')
  const [sessions, setSessions] = useState([])
  const [seatingHistory, setSeatingHistory] = useState([])
  const [tournaments, setTournaments] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('connecting')
  const { avatars, uploadAvatar, deleteAvatar } = avatarApi

  // Die Seiten arbeiten weiter mit Namen. Die Liste kommt jetzt aus der Datenbank
  // und ist damit auf jedem Handy gleich.
  const players = playerRows.map(p => p.name)

  function handleTabChange(newTab) {
    localStorage.setItem('poker_tab', newTab)
    setTab(newTab)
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
    const { data, error } = await db.from('poker_sessions').select('*').order('date', { ascending: false })
    const { data: seatingData } = await db.from('seating_history').select('*').order('created_at', { ascending: false })
    if (seatingData) setSeatingHistory(seatingData)
    if (error) { setStatus('error'); return }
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

  const pages = { eintrag: Eintrag, sessions: Sessions, rangliste: Rangliste, grafik: Grafik, awards: Awards, turnier: Turnier }
  const PageComponent = pages[tab]

  return (
    <div>
      {/* Status */}
      <div style={{
        position: 'fixed', top: '10px', right: '10px', zIndex: 200,
        display: 'flex', alignItems: 'center', gap: '6px',
        background: 'rgba(20,20,22,0.95)', border: '1px solid rgba(201,168,76,0.2)',
        borderRadius: '20px', padding: '7px 12px',
        fontFamily: 'Cinzel, serif', fontSize: '0.65rem', letterSpacing: '0.1em',
      }}>
        <div style={{
          width: '7px', height: '7px', borderRadius: '50%',
          background: status === 'connected' ? '#4ade80' : status === 'error' ? '#f87171' : '#C9A84C',
          animation: status === 'connecting' ? 'pulse 1s infinite' : 'none',
        }} />
        <span style={{ color: 'var(--text-muted)' }}>
          {status === 'connected' ? 'LIVE' : status === 'error' ? 'OFFLINE' : '…'}
        </span>
      </div>

      <ProfileMenu
        sessions={sessions}
        avatars={avatars}
        onUploadAvatar={uploadAvatar}
        onDeleteAvatar={deleteAvatar}
        onRename={renamePlayer}
      />

      {guest && !me && (
        <div style={{
          position: 'fixed', bottom: 'calc(70px + env(safe-area-inset-bottom))', left: '50%', transform: 'translateX(-50%)',
          zIndex: 150, background: 'rgba(20,20,22,0.95)', border: '1px solid rgba(201,168,76,0.25)',
          borderRadius: 20, padding: '6px 14px', fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap',
        }}>
          Gastmodus: nur ansehen
        </div>
      )}

      <div style={{ minHeight: '100vh' }}>
        {loading ? <Loading /> : (
          <PageComponent
            sessions={sessions}
            tournaments={tournaments}
            seatingHistory={seatingHistory}
            players={players}
            avatars={avatars}
            onSessionAdded={loadSessions}
            onRefresh={loadAll}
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
