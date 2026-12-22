import { useEffect, useState } from 'react'
import ThemeToggle from './ThemeToggle'
import CardPad from './CardPad'
import PlayerAvatar from './PlayerAvatar'
import Avatar, { safeName } from './Avatar'
import { showToast } from './Toast'
import { db } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { FRAMES, BACKS, badgesFor, plusNights, isUnlocked } from '../lib/looks'

// Hat der Spieler noch keinen eigenen Look, obwohl er schon etwas waehlen koennte?
export function needsLook(me, sessions = [], tournaments = []) {
  if (!me) return false
  const l = me.look || {}
  if ((l.frame && l.frame !== 'gold') || (l.back && l.back !== 'filz') || l.title) return false
  const owned = badgesFor(me.name, sessions, tournaments)
  if (owned.size > 0) return true
  const ctx = { owned, wins: plusNights(me.name, sessions), name: me.name }
  return [...FRAMES, ...BACKS].some(x => x.unlock && isUnlocked(x, ctx))
}

// Oben links: eigenes Profil (Avatar, PIN, Abmelden) und die Spielerverwaltung.
// Jeder eingeloggte Spieler darf neue Spieler anlegen. Alles andere an fremden Profilen nur der Admin.
export default function ProfileMenu({ sessions, tournaments = [], onOpenLook, avatars, onUploadAvatar, onDeleteAvatar, onRename, open: openProp, onOpenChange, onAvatarClick }) {
  const { me, isAdmin, guest, players, signOut, leaveGuest, setPin, removePin, reloadPlayers } = useAuth()
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = onOpenChange ?? setOpenState
  const [view, setView] = useState('me') // 'me' | 'players'
  useEffect(() => { if (open) setView('me') }, [open])

  if (guest && !me) {
    return (
      <button onClick={leaveGuest} style={{ ...chipStyle, padding: '8px 14px', borderRadius: 14, fontSize: '0.8rem', fontWeight: 600 }}>Einloggen</button>
    )
  }
  if (!me) return null
  // Rotes Rufzeichen, solange der eingeloggte Spieler kein Profilbild hat (erst wenn Bilder geladen sind)
  const noPic = !!avatars && Object.keys(avatars).length > 0 && !avatars[safeName(me.name)]
  // ... und solange er noch nichts am Profil angepasst hat (Rahmen, Kartenruecken oder Titel)
  const noLook = needsLook(me, sessions, tournaments)
  const alert = noPic || noLook
  const alertLabel = [noPic && 'noch kein Profilbild', noLook && 'noch kein eigener Look'].filter(Boolean).join(', ')

  return (
    <>
      <button aria-label={alert ? 'Mein Profil – ' + alertLabel : 'Mein Profil'}
        onClick={() => { if (onAvatarClick && !alert) onAvatarClick(); else { setOpen(true); setView('me') } }}
        style={{ ...chipStyle, padding: 0, borderRadius: '50%', background: 'none', border: 'none', lineHeight: 0, position: 'relative' }}>
        <PlayerAvatar name={me.name} avatars={avatars} size={38} />
        {alert && <span className="pic-alert" aria-hidden="true">!</span>}
      </button>

      {open && (
        <div style={overlayStyle} onClick={() => setOpen(false)}>
          <div className="card" style={{ maxWidth: 400, width: '100%', padding: 22, maxHeight: '88dvh', overflowY: 'auto' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
              <TabButton active={view === 'me'} onClick={() => setView('me')}>👤 Mein Profil</TabButton>
              <TabButton active={view === 'players'} onClick={() => setView('players')}>👥 Spieler</TabButton>
            </div>

            {view === 'me' ? (
              <MyProfile me={me} isAdmin={isAdmin} sessions={sessions} avatars={avatars} noLook={noLook}
                onOpenLook={onOpenLook ? () => { setOpen(false); onOpenLook() } : null}
                onUploadAvatar={onUploadAvatar} onRename={onRename} setPin={setPin} removePin={removePin}
                onSignOut={async () => { setOpen(false); await signOut() }} />
            ) : (
              <PlayerAdmin players={players} me={me} isAdmin={isAdmin} sessions={sessions} avatars={avatars}
                onUploadAvatar={onUploadAvatar} onDeleteAvatar={onDeleteAvatar} onRename={onRename}
                reloadPlayers={reloadPlayers} />
            )}

            <button className="btn-ghost" style={{ width: '100%', marginTop: 16 }} onClick={() => setOpen(false)}>Schließen</button>
          </div>
        </div>
      )}
    </>
  )
}

function MyProfile({ me, isAdmin, sessions, avatars, noLook, onOpenLook, onUploadAvatar, onRename, setPin, removePin, onSignOut }) {
  const [pinOpen, setPinOpen] = useState(false)
  const [nameEdit, setNameEdit] = useState(null)
  const [pin, setPinValue] = useState('')
  const mine = sessions.filter(s => s.player_id === me.id || s.player_name === me.name)
  const profit = mine.reduce((sum, s) => sum + (s.cash_out - s.buy_in), 0)

  async function savePin() {
    if (!/^\d{4}$/.test(pin)) { showToast('⚠ Der Code hat 4 Ziffern'); return }
    try { await setPin(pin); showToast('✓ Code gespeichert'); setPinOpen(false); setPinValue('') }
    catch (e) { showToast('⚠ ' + e.message) }
  }

  async function dropPin() {
    try { await removePin(); showToast('✓ Code entfernt, Profil ist wieder offen') }
    catch (e) { showToast('⚠ ' + e.message) }
  }

  const noPic = !avatars?.[safeName(me.name)]
  const upload = e => { if (e.target.files[0]) { onUploadAvatar(me.name, e.target.files[0]); e.target.value = '' } }

  return (
    <div style={{ textAlign: 'center' }}>
      {noPic && (
        <label className="pic-hint">
          <span className="pic-alert static" aria-hidden="true">!</span>
          <span style={{ flex: 1, textAlign: 'left' }}>
            <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Du hast noch kein Profilbild</span>
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Tippe hier und lade eins hoch, damit dich alle erkennen.</span>
          </span>
          <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>📷</span>
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={upload} />
        </label>
      )}
      {noLook && onOpenLook && (
        <button className="pic-hint" onClick={onOpenLook} style={{ width: '100%', cursor: 'pointer', font: 'inherit' }}>
          <span className="pic-alert static" aria-hidden="true">!</span>
          <span style={{ flex: 1, textAlign: 'left' }}>
            <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Du hast noch keinen eigenen Look</span>
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Tippe hier und wähle einen Rahmen, Kartenrücken oder Titel. Du hast schon welche freigeschaltet.</span>
          </span>
          <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>✦</span>
        </button>
      )}
      <label style={{ cursor: 'pointer', display: 'inline-block', position: 'relative' }}>
        <Avatar name={me.name} avatars={avatars} size={88} />
        <input type="file" accept="image/*" style={{ display: 'none' }}
          onChange={e => { if (e.target.files[0]) { onUploadAvatar(me.name, e.target.files[0]); e.target.value = '' } }} />
        <span style={{ position: 'absolute', bottom: 0, right: 0, background: 'var(--gold)', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>📷</span>
      </label>
      {nameEdit === null ? (
        <button onClick={() => setNameEdit(me.name)} aria-label="Namen ändern" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px auto 0', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '1.4rem', fontFamily: 'Inter, sans-serif' }}>
          {me.name}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
        </button>
      ) : (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input className="input-field" value={nameEdit} onChange={e => setNameEdit(e.target.value)} autoFocus maxLength={30} aria-label="Neuer Name" />
          <button className="btn-gold" style={{ padding: '10px 16px' }} onClick={async () => { if (await onRename(me, nameEdit.trim())) setNameEdit(null) }}>✓</button>
          <button className="btn-ghost" style={{ padding: '10px 14px' }} onClick={() => setNameEdit(null)}>✕</button>
        </div>
      )}
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>Tippe aufs Bild oder den Namen zum Ändern</div>
      {isAdmin && <div className="font-display" style={{ fontSize: '0.65rem', color: 'var(--gold)', letterSpacing: '0.15em', marginTop: 2 }}>ADMIN</div>}
      <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 6 }}>
        {mine.length} Abende · <span style={{ color: profit >= 0 ? 'var(--pos)' : 'var(--neg)' }}>{profit >= 0 ? '+' : ''}{profit.toFixed(2)} €</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
        <div className="card" style={{ padding: '12px 14px', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>{me.has_pin ? '🔒' : '🔓'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Code fürs Profil</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {me.has_pin ? 'Aktiv: nur mit deinem Code kommt man rein.' : 'Aus: jeder kann dein Profil antippen.'}
                {isAdmin && ' Als Admin brauchst du immer einen.'}
              </div>
            </div>
            {!pinOpen && (
              <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.8rem', whiteSpace: 'nowrap' }} onClick={() => setPinOpen(true)}>
                {me.has_pin ? 'Ändern' : 'Festlegen'}
              </button>
            )}
          </div>
          {pinOpen && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: 6 }}>Neuer Code: 4 Ziffern</div>
              <CardPad value={pin} onChange={setPinValue} onSubmit={savePin} max={4} dots={4} />
              <button className="btn-ghost" style={{ width: '100%', marginTop: 12 }} onClick={() => { setPinOpen(false); setPinValue('') }}>Abbrechen</button>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>Vergessen? Der Admin kann ihn zurücksetzen.</div>
            </div>
          )}
          {me.has_pin && !isAdmin && !pinOpen && (
            <button className="link-btn" style={{ marginTop: 8, padding: '6px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }} onClick={dropPin}>Code entfernen</button>
          )}
        </div>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', marginTop: 4 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Design</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Hell oder Dunkel, gespeichert in deinem Profil</div>
          </div>
          <ThemeToggle />
        </div>
        <button className="btn-danger" style={{ padding: 10 }} onClick={onSignOut}>Abmelden</button>
      </div>
    </div>
  )
}

function PlayerAdmin({ players, me, isAdmin, sessions, avatars, onUploadAvatar, onDeleteAvatar, onRename, reloadPlayers }) {
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState(null)   // player id
  const [renameValue, setRenameValue] = useState('')
  const [mergeInto, setMergeInto] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')

  const countById = {}
  sessions.forEach(s => { countById[s.player_id] = (countById[s.player_id] || 0) + 1 })

  async function addPlayer() {
    const name = newName.trim()
    if (!name) return
    if (players.some(p => p.name.toLowerCase() === name.toLowerCase())) { showToast('⚠ ' + name + ' gibt es schon'); return }
    const { error } = await db.from('players').insert({ name })
    if (error) { showToast('⚠ ' + error.message); return }
    setNewName('')
    await reloadPlayers()
    showToast('✓ ' + name + ' hinzugefügt')
  }

  async function run(fn, okText) {
    setBusy(true)
    const { error } = await fn()
    setBusy(false)
    if (error) { showToast('⚠ ' + error.message); return false }
    await reloadPlayers()
    if (okText) showToast(okText)
    return true
  }

  const canEdit = p => isAdmin || p.id === me.id
  const shown = players.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input className="input-field" placeholder="Neuer Spieler…" value={newName}
          onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addPlayer()} />
        <button className="btn-gold" style={{ padding: '10px 18px', flexShrink: 0 }} onClick={addPlayer}>+</button>
      </div>
      <input className="input-field" placeholder="Suchen…" value={search} onChange={e => setSearch(e.target.value)} style={{ marginBottom: 8 }} />

      {shown.map(p => {
        const count = countById[p.id] || 0
        const isEditing = editing === p.id
        return (
          <div key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid rgba(var(--fg-rgb),0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name={p.name} avatars={avatars} size={38} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '1rem' }}>{p.name} {p.is_admin && <span style={{ color: 'var(--gold)', fontSize: '0.7rem' }}>★</span>}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {count}× gespielt{p.has_pin ? ' · 🔒 PIN' : ''}
                </div>
              </div>
              {canEdit(p) && (
                <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                  onClick={() => { setEditing(isEditing ? null : p.id); setRenameValue(p.name); setMergeInto('') }}>
                  {isEditing ? '✕' : '✏️'}
                </button>
              )}
            </div>

            {isEditing && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10, paddingLeft: 48 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input-field" value={renameValue} onChange={e => setRenameValue(e.target.value)} />
                  <button className="btn-gold" style={{ padding: '8px 12px', flexShrink: 0 }} disabled={busy}
                    onClick={async () => { if (await onRename(p, renameValue.trim())) setEditing(null) }}>✓</button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <label className="btn-ghost" style={{ padding: '6px 10px', fontSize: '0.75rem', cursor: 'pointer' }}>
                    📷 Foto
                    <input type="file" accept="image/*" style={{ display: 'none' }}
                      onChange={e => { if (e.target.files[0]) { onUploadAvatar(p.name, e.target.files[0]); e.target.value = '' } }} />
                  </label>
                  {avatars[safeName(p.name)] && (
                    <button className="btn-ghost" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => onDeleteAvatar(p.name)}>🗑 Foto</button>
                  )}
                  {isAdmin && p.has_pin && p.id !== me.id && (
                    <button className="btn-danger" style={{ padding: '6px 10px', fontSize: '0.75rem' }} disabled={busy}
                      onClick={() => run(() => db.rpc('reset_player_account', { p_player: p.id }), '✓ ' + p.name + ' ist wieder ohne PIN')}>
                      🔑 PIN zurücksetzen
                    </button>
                  )}
                  {isAdmin && count === 0 && p.id !== me.id && (
                    <button className="btn-danger" style={{ padding: '6px 10px', fontSize: '0.75rem' }} disabled={busy}
                      onClick={() => run(() => db.from('players').delete().eq('id', p.id), '✓ ' + p.name + ' gelöscht')}>
                      ✕ Löschen
                    </button>
                  )}
                </div>
                {isAdmin && p.id !== me.id && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select className="input-field" value={mergeInto} onChange={e => setMergeInto(e.target.value)}>
                      <option value="">Zusammenführen mit…</option>
                      {players.filter(o => o.id !== p.id).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                    <button className="btn-danger" style={{ padding: '6px 12px', flexShrink: 0 }} disabled={!mergeInto || busy}
                      onClick={async () => {
                        const target = players.find(o => o.id === mergeInto)
                        if (await run(() => db.rpc('merge_players', { p_from: p.id, p_into: mergeInto }), `✓ ${p.name} → ${target?.name}`)) setEditing(null)
                      }}>⇢</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function TabButton({ active, children, onClick }) {
  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '9px 6px', borderRadius: 10, cursor: 'pointer',
      fontFamily: 'Cinzel, serif', fontSize: '0.72rem', letterSpacing: '0.06em',
      background: active ? 'rgba(var(--gold-rgb),0.18)' : 'transparent',
      border: '1px solid ' + (active ? 'rgba(var(--gold-rgb),0.5)' : 'rgba(var(--gold-rgb),0.15)'),
      color: active ? 'var(--gold)' : 'var(--text-muted)',
    }}>{children}</button>
  )
}

const chipStyle = {
  flexShrink: 0, background: 'var(--surface)', border: '1px solid var(--border)',
  color: 'var(--gold)', cursor: 'pointer', fontFamily: 'Inter, sans-serif',
}

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  zIndex: 500, padding: '20px',
}
