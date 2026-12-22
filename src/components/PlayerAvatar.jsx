import { useContext } from 'react'
import Avatar from './Avatar'
import { AuthContext } from '../context/AuthContext'
import { badgeName, backCss } from '../lib/looks'

// Look eines Spielers (Rahmen, Kartenruecken, Titel) aus der Spielerliste
export function useLook(name) {
  const ctx = useContext(AuthContext)
  const p = ctx?.players?.find(x => x.name === name)
  return p?.look || {}
}

// Fuer Listen: liefert eine Funktion name -> Look (kein Hook pro Zeile noetig)
export function useLookOf() {
  const ctx = useContext(AuthContext)
  const rows = ctx?.players || []
  return name => rows.find(x => x.name === name)?.look || {}
}

// Kartenruecken als Hintergrund einer Spielerzeile/-karte (nur wenn gewaehlt).
// Setzt helle Schriftfarben lokal, damit es auch im hellen Design lesbar bleibt.
export function backStyle(look) {
  if (!look?.back) return null
  return {
    background: 'linear-gradient(90deg, rgba(0,0,0,.30), rgba(0,0,0,.10)), ' + backCss(look.back),
    color: '#F3EBD6',
    '--text-primary': '#F3EBD6',
    '--text-muted': 'rgba(243,235,214,.68)',
    '--pos': '#7FD8A0',
    '--neg': '#F08A80',
  }
}

// Avatar mit dem freigeschalteten Rahmen des Spielers
export default function PlayerAvatar({ name, avatars, size = 40, frame, gap = 'var(--bg)' }) {
  const look = useLook(name)
  const f = frame || look.frame || 'gold'
  const pad = size >= 50 ? 3 : 2
  return (
    <span className={'frame frame-' + f} style={{ padding: pad }}>
      <span style={{ padding: pad, background: gap }}><Avatar name={name} avatars={avatars} size={size} /></span>
    </span>
  )
}

export function PlayerTitle({ name, style }) {
  const look = useLook(name)
  if (!look.title) return null
  return <span className="player-title" style={style}>{badgeName(look.title)}</span>
}
