import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { db } from '../lib/supabase'
import { showToast } from './Toast'
import { activeNick, lastNightResult } from '../lib/nicks'

// Eingabe-Fenster: Nickname vorschlagen (mode 'vorschlag') oder als Sieger vergeben (mode 'sieger')
export function NickSheet({ target, mode = 'vorschlag', onClose }) {
  const { players, reloadNicknames } = useAuth()
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const t = players.find(p => p.name === target)

  async function send() {
    const v = nick.trim()
    if (!v) { showToast('⚠ Bitte einen Nickname eingeben'); return }
    setBusy(true)
    const { error } = mode === 'sieger'
      ? await db.rpc('winner_nickname', { p_nick: v })
      : await db.rpc('propose_nickname', { p_target: t?.id, p_nick: v })
    setBusy(false)
    if (error) { showToast('⚠ ' + error.message); return }
    await reloadNicknames()
    showToast(mode === 'sieger' ? `✓ ${target} heißt jetzt „${v}“` : `✓ Vorschlag an ${target} geschickt`)
    onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 680, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={onClose}>
      <div className="card" style={{ width: '100%', maxWidth: 360, padding: 22 }} onClick={e => e.stopPropagation()}>
        <div className="section-label" style={{ margin: 0 }}>{mode === 'sieger' ? '🏆 Sieger-Recht' : 'Nickname vorschlagen'}</div>
        <div className="font-display" style={{ fontSize: '1.25rem', margin: '4px 0 6px' }}>für {target}</div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14 }}>
          {mode === 'sieger' ? 'Gilt sofort, bis zum nächsten Abend. Alle sehen ihn klein unter dem Namen.' : `${target} muss den Vorschlag erst annehmen. Danach sehen ihn alle klein unter dem Namen.`}
        </div>
        <input className="input-field" value={nick} onChange={e => setNick(e.target.value.slice(0, 24))} maxLength={24} autoFocus placeholder="z. B. Der Bluff-König"
          onKeyDown={e => e.key === 'Enter' && send()} aria-label="Nickname" />
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: 4 }}>{nick.length}/24</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Abbrechen</button>
          <button className="btn-gold" style={{ flex: 1 }} onClick={send} disabled={busy}>{busy ? '…' : mode === 'sieger' ? 'Vergeben' : 'Vorschlagen'}</button>
        </div>
      </div>
    </div>
  )
}

// Im Ich-Tab: Sieger-Recht, offene Vorschlaege fuer mich, mein aktueller Nickname
export function NickInbox({ sessions }) {
  const { me, players, nicknames, reloadNicknames } = useAuth()
  const [sheet, setSheet] = useState(null)
  if (!me) return null
  const nameOf = id => players.find(p => p.id === id)?.name || 'Jemand'
  const open = nicknames.filter(n => n.target === me.id && n.kind === 'vorschlag' && n.status === 'offen')
  const mine = activeNick(nicknames, me.id)
  const last = lastNightResult(sessions)
  const canName = last && last.winners.includes(me.name) && last.loser !== me.name
  const given = canName && nicknames.find(n => n.kind === 'sieger' && n.night === last.night && n.author === me.id)

  async function respond(id, accept) {
    const { error } = await db.rpc('respond_nickname', { p_id: id, p_accept: accept })
    if (error) { showToast('⚠ ' + error.message); return }
    await reloadNicknames()
    showToast(accept ? '✓ Nickname angenommen' : 'Vorschlag abgelehnt')
  }
  async function clear() {
    const { error } = await db.rpc('clear_my_nickname')
    if (error) { showToast('⚠ ' + error.message); return }
    await reloadNicknames()
    showToast('Nickname entfernt')
  }

  if (!canName && !open.length && !mine) return null
  return (
    <>
      {sheet && <NickSheet target={sheet.target} mode={sheet.mode} onClose={() => setSheet(null)} />}
      {canName && (
        <div className="nick-card winner">
          <span style={{ fontSize: 26 }}>🏆</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 600 }}>{given ? `${last.loser} heißt „${given.nick}“` : 'Du hast den letzten Abend gewonnen!'}</span>
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {given ? 'Bis zum nächsten Abend. Du kannst ihn noch ändern.' : `Gib ${last.loser} bis zum nächsten Abend einen Nickname.`}
            </span>
          </span>
          <button className="btn-gold" style={{ padding: '8px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }} onClick={() => setSheet({ target: last.loser, mode: 'sieger' })}>{given ? 'Ändern' : 'Vergeben'}</button>
        </div>
      )}
      {open.map(n => (
        <div key={n.id} className="nick-card">
          <span style={{ fontSize: 22 }}>🏷️</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 600 }}>„{n.nick}“</span>
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Nickname-Vorschlag von {nameOf(n.author)}</span>
          </span>
          <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.78rem' }} onClick={() => respond(n.id, false)} aria-label="Ablehnen">✕</button>
          <button className="btn-gold" style={{ padding: '8px 12px', fontSize: '0.78rem' }} onClick={() => respond(n.id, true)}>Annehmen</button>
        </div>
      ))}
      {mine && (
        <div className="nick-card">
          <span style={{ fontSize: 22 }}>🏷️</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{mine.kind === 'sieger' ? `Vom Sieger ${nameOf(mine.author)}, bis zum nächsten Abend` : `Dein Nickname, von ${nameOf(mine.author)}`}</span>
            <span style={{ display: 'block', fontWeight: 600, marginTop: 2 }}>„{mine.nick}“</span>
          </span>
          {mine.kind === 'vorschlag' && <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.75rem' }} onClick={clear}>Entfernen</button>}
        </div>
      )}
    </>
  )
}
