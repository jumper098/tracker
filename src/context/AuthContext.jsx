import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { db } from '../lib/supabase'

// Login pro Spieler: jeder Spieler ist ein Supabase-Auth-User.
// Die E-Mail ist intern und wird nie angezeigt, die 6-stellige PIN ist das Passwort.
const AuthContext = createContext(null)
const GUEST_KEY = 'poker_guest'

export function playerEmail(playerId) {
  return `p-${playerId}@allin-poker.app`
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [players, setPlayers] = useState([])   // Zeilen aus public.players
  const [ready, setReady] = useState(false)
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST_KEY) === '1')

  const loadPlayers = useCallback(async () => {
    const { data } = await db.from('players').select('id, name, user_id, is_admin').order('name')
    if (data) setPlayers(data)
    return data || []
  }, [])

  useEffect(() => {
    let alive = true
    Promise.all([
      db.auth.getSession().then(({ data }) => { if (alive) setSession(data.session) }),
      loadPlayers(),
    ]).finally(() => { if (alive) setReady(true) })

    const { data: sub } = db.auth.onAuthStateChange((_event, s) => setSession(s))
    const channel = db.channel('players_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, loadPlayers)
      .subscribe()
    return () => { alive = false; sub.subscription.unsubscribe(); db.removeChannel(channel) }
  }, [loadPlayers])

  const me = session ? players.find(p => p.user_id === session.user.id) || null : null

  function leaveGuest() { localStorage.removeItem(GUEST_KEY); setGuest(false) }
  function enterGuest() { localStorage.setItem(GUEST_KEY, '1'); setGuest(true) }

  async function signIn(player, pin) {
    const { error } = await db.auth.signInWithPassword({ email: playerEmail(player.id), password: pin })
    if (error) throw new Error(/invalid/i.test(error.message) ? 'PIN falsch' : error.message)
    leaveGuest()
  }

  // Erstes Mal: Auth-User anlegen und mit dem Spielerprofil verknüpfen
  async function claim(player, code, pin) {
    const email = playerEmail(player.id)
    let { error } = await db.auth.signUp({ email, password: pin })
    if (error && /already/i.test(error.message)) {
      // Account existiert schon (z.B. Abbruch nach dem Anlegen): mit der PIN einloggen
      ;({ error } = await db.auth.signInWithPassword({ email, password: pin }))
      if (error) throw new Error('Für dieses Profil gibt es schon eine PIN')
    } else if (error) {
      throw new Error(error.message)
    }
    const { error: rpcError } = await db.rpc('claim_player', { p_player: player.id, p_code: code })
    if (rpcError) {
      await db.auth.signOut()
      throw new Error(rpcError.message)
    }
    await loadPlayers()
    leaveGuest()
  }

  async function changePin(newPin) {
    const { error } = await db.auth.updateUser({ password: newPin })
    if (error) throw new Error(error.message)
  }

  async function signOut() {
    await db.auth.signOut()
    leaveGuest()
  }

  const value = {
    ready, session, players, me, guest,
    isAdmin: !!me?.is_admin,
    loggedIn: !!me,
    reloadPlayers: loadPlayers,
    signIn, claim, changePin, signOut, enterGuest, leaveGuest,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
