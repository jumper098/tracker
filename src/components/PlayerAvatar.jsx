import { useContext } from 'react'
import Avatar from './Avatar'
import { AuthContext } from '../context/AuthContext'
import { badgeName } from '../lib/looks'

// Look eines Spielers (Rahmen, Kartenruecken, Titel) aus der Spielerliste
export function useLook(name) {
  const ctx = useContext(AuthContext)
  const p = ctx?.players?.find(x => x.name === name)
  return p?.look || {}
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
