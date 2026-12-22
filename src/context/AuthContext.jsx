import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { db } from '../lib/supabase'
import { setTheme } from '../components/ThemeToggle'

// Login pro Spieler: jeder Spieler ist ein Supabase-Auth-User.
// Die E-Mail ist intern und wird nie angezeigt. Standard: Profil antippen und drin sein
// (internes Passwort). Wer will, legt eine 4- bis 6-stellige PIN fest, die dann das Passwort ist.
export const AuthContext = createContext(null)
const GUEST_KEY = 'poker_guest'

export function playerEmail(playerId) {
  return `p-${playerId}@allin-poker.app`
}

// Passwort für Profile ohne PIN. Bewusst kein Geheimnis: ohne PIN darf jeder das Profil wählen.
function openPassword(playerId) {
  return `nopin-${playerId}-allin`
}

// PIN (4-6 Ziffern) als Passwort. Supabase verlangt mind. 6 Zeichen, daher mit Profil-ID verlaengert.
function pinPassword(playerId, pin) {
  return `pin-${pin}-${playerId}`
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [players, setPlayers] = useState([])   // Zeilen aus public.players
  const [nicknames, setNicknames] = useState([])
  const [ready, setReady] = useState(false)
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST_KEY) === '1')

  const loadPlayers = useCallback(async () => {
    const { data } = await db.from('players').select('id, name, user_id, is_admin, has_pin, look').order('name')
    if (data) setPlayers(data)
    return data || []
  }, [])

  const loadNicknames = useCallback(async () => {
    const { data, error } = await db.from('nicknames').select('*').neq('status', 'abgelehnt')
    if (!error && data) setNicknames(data)
  }, [])

  useEffect(() => {
    let alive = true
    Promise.all([
      db.auth.getSession().then(({ data }) => { if (alive) setSession(data.session) }),
      loadPlayers(),
      loadNicknames(),
    ]).finally(() => { if (alive) setReady(true) })

    const { data: sub } = db.auth.onAuthStateChange((_event, s) => setSession(s))
    const channel = db.channel('players_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, loadPlayers)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nicknames' }, loadNicknames)
      .subscribe()
    return () => { alive = false; sub.subscription.unsubscribe(); db.removeChannel(channel) }
  }, [loadPlayers, loadNicknames])

  // Hell/Dunkel aus dem Profil uebernehmen (gespeichert im Konto)
  useEffect(() => {
    const t = session?.user?.user_metadata?.theme
    if ((t === 'light' || t === 'dark') && t !== document.documentElement.dataset.theme) setTheme(t, false)
  }, [session])

  const me = session ? players.find(p => p.user_id === session.user.id) || null : null

  function leaveGuest() { localStorage.removeItem(GUEST_KEY); setGuest(false) }
  function enterGuest() { localStorage.setItem(GUEST_KEY, '1'); setGuest(true) }

  // Profil wählen. Mit PIN nur mit der richtigen PIN, sonst direkt.
  async function signIn(player, pin) {
    const email = playerEmail(player.id)
    if (player.has_pin) {
      let { error } = await db.auth.signInWithPassword({ email, password: pinPassword(player.id, pin) })
      // Aeltere 6-stellige PINs waren direkt das Passwort
      if (error && /invalid/i.test(error.message) && pin.length >= 6) {
        ;({ error } = await db.auth.signInWithPassword({ email, password: pin }))
      }
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Code falsch' : error.message)
    } else if (player.user_id) {
      const { error } = await db.auth.signInWithPassword({ email, password: openPassword(player.id) })
      if (error) throw new Error('Login fehlgeschlagen: ' + error.message)
    } else {
      // Erstes Mal: Account anlegen und mit dem Spielerprofil verknüpfen
      let { error } = await db.auth.signUp({ email, password: openPassword(player.id) })
      if (error && /already/i.test(error.message)) {
        ;({ error } = await db.auth.signInWithPassword({ email, password: openPassword(player.id) }))
      }
      if (error) throw new Error(error.message)
      const { error: rpcError } = await db.rpc('claim_player', { p_player: player.id })
      if (rpcError) { await db.auth.signOut(); throw new Error(rpcError.message) }
      await loadPlayers()
    }
    leaveGuest()
  }

  // has_pin in der DB setzen, mit bis zu 3 Versuchen (schlechtes Netz)
  async function markHasPin(has) {
    let last = null
    for (let i = 0; i < 3; i++) {
      const { error } = await db.rpc('set_has_pin', { p_has: has })
      if (!error) return
      last = error
      await new Promise(r => setTimeout(r, 600 * (i + 1)))
    }
    throw new Error(last?.message || 'Speichern fehlgeschlagen')
  }

  // Optionaler Code fuer das eigene Profil. Erst Passwort, dann Schloss in der DB.
  // Klappt das Schloss nicht, wird das Passwort zurueckgesetzt, damit niemand ausgesperrt ist.
  async function setPin(newPin) {
    const { error } = await db.auth.updateUser({ password: pinPassword(me.id, newPin) })
    if (error) throw new Error(error.message)
    try { await markHasPin(true) }
    catch (e) {
      if (!me.has_pin) await db.auth.updateUser({ password: openPassword(me.id) })
      throw new Error('Nicht gespeichert, bitte nochmal versuchen')
    }
    await loadPlayers()
  }

  async function removePin() {
    const { error } = await db.auth.updateUser({ password: openPassword(me.id) })
    if (error) throw new Error(error.message)
    try { await markHasPin(false) }
    catch (e) { throw new Error('Nicht ganz gespeichert, bitte nochmal „Code entfernen“ tippen') }
    await loadPlayers()
  }

  async function signOut() {
    await db.auth.signOut()
    leaveGuest()
  }

  const value = {
    ready, session, players, me, guest, nicknames, reloadNicknames: loadNicknames,
    isAdmin: !!me?.is_admin,
    loggedIn: !!me,
    reloadPlayers: loadPlayers,
    signIn, setPin, removePin, signOut, enterGuest, leaveGuest,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
