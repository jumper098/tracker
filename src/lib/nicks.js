// Nicknames: aktiver Nickname pro Spieler
// Sieger-Nickname gilt bis zum naechsten Abend (night == letzter Abend), sonst der angenommene Vorschlag.
let latestNight = null
export const setLatestNight = d => { latestNight = d }
export const getLatestNight = () => latestNight

export function activeNick(nicknames = [], playerId) {
  if (!playerId) return null
  const mine = nicknames.filter(n => n.target === playerId && n.status === 'angenommen')
  const winner = mine.filter(n => n.kind === 'sieger' && n.night === latestNight).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  if (winner) return winner
  return mine.filter(n => n.kind === 'vorschlag').sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null
}

// Gewinner und Letzter des letzten Abends
export function lastNightResult(sessions = []) {
  if (!sessions.length) return null
  const night = sessions.reduce((m, s) => (s.date > m ? s.date : m), sessions[0].date)
  const rows = sessions.filter(s => s.date === night).map(s => ({ name: s.player_name, profit: (Number(s.cash_out) || 0) - (Number(s.buy_in) || 0) }))
  if (rows.length < 2) return null
  const top = Math.max(...rows.map(r => r.profit))
  const loser = [...rows].sort((a, b) => a.profit - b.profit || a.name.localeCompare(b.name))[0]
  return { night, winners: rows.filter(r => r.profit === top).map(r => r.name), loser: loser.name }
}
