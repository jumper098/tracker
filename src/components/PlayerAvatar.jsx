import { useContext } from 'react'
import Avatar from './Avatar'
import { AuthContext } from '../context/AuthContext'
import { badgeName, backCss, backClass, getCrownHolder } from '../lib/looks'
import { activeNick } from '../lib/nicks'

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
  return name => ({ ...(rows.find(x => x.name === name)?.look || {}), who: name })
}

// Kartenruecken als Hintergrund einer Spielerzeile/-karte (nur wenn gewaehlt).
// Setzt helle Schriftfarben lokal, damit es auch im hellen Design lesbar bleibt.
export function backStyle(look) {
  if (!look?.back) return null
  return {
    background: 'linear-gradient(90deg, rgba(0,0,0,.30), rgba(0,0,0,.10)), ' + backCss(look.back, look.who),
    color: '#F3EBD6',
    '--text-primary': '#F3EBD6',
    '--text-muted': 'rgba(243,235,214,.68)',
    '--pos': '#7FD8A0',
    '--neg': '#F08A80',
  }
}

// Klasse fuer bewegte Kartenruecken (leer, wenn keiner gewaehlt oder er sich nicht bewegt)
export const backAnim = look => look?.back ? backClass(look.back, look.who) : ''

// Verzierungen um den Rahmen: kreisende Symbole oder eine Krone
const ORBIT = { suits: ['♠', '♥', '♦', '♣'], hattrick: ['🔥', '🔥', '🔥'], lorbeer: ['✦', '✦', '✦', '✦', '✦'] }
const CROWN = { krone: '👑', diamantkrone: '👑', blitz: '⚡' }

// Avatar mit dem freigeschalteten Rahmen des Spielers
export default function PlayerAvatar({ name, avatars, size = 40, frame, gap = 'var(--bg)' }) {
  const look = useLook(name)
  let f = frame || look.frame || 'gold'
  // Die Monatskrone traegt nur der aktuelle Spieler des Monats
  if (f === 'krone' && !frame && name !== getCrownHolder()) f = 'gold'
  const pad = size >= 50 ? 3 : 2
  const deco = size >= 30
  const orbit = deco && ORBIT[f]
  const crown = deco && CROWN[f]
  return (
    <span className={'frame frame-' + f} style={{ padding: pad, position: 'relative' }}>
      <span style={{ padding: pad, background: gap }}><Avatar name={name} avatars={avatars} size={size} /></span>
      {orbit && (
        <span className={'frame-orbit orbit-' + f} aria-hidden="true">
          {orbit.map((c, i) => (
            <span key={i} style={{ transform: `rotate(${i * 360 / orbit.length}deg) translateY(-${size / 2 + pad * 2 + 1}px) rotate(-${i * 360 / orbit.length}deg)`, fontSize: Math.max(11, Math.round(size * 0.27)) }}>{c}</span>
          ))}
        </span>
      )}
      {crown && <span className={'frame-crown crown-' + f} aria-hidden="true" style={{ fontSize: Math.round(size * 0.34) }}>{crown}</span>}
    </span>
  )
}

export function PlayerTitle({ name, style }) {
  const look = useLook(name)
  if (!look.title) return null
  return <span className="player-title" style={style}>{badgeName(look.title)}</span>
}

// Nickname klein unter dem echten Namen
export function PlayerNick({ name, style }) {
  const ctx = useContext(AuthContext)
  const p = ctx?.players?.find(x => x.name === name)
  const n = activeNick(ctx?.nicknames, p?.id)
  if (!n) return null
  return <span className={'player-nick' + (n.kind === 'sieger' ? ' sieger' : '')} style={style} title={n.kind === 'sieger' ? 'Vom Sieger des letzten Abends' : 'Nickname'}>{n.kind === 'sieger' ? '🏆 ' : ''}„{n.nick}“</span>
}
