// Spieler des Monats: Wertung und Sieger (auch fuer die Kronen-Rahmen)

export function calcMonthRanking(sessions, yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number)
  const ms = sessions.filter(s => { const d = new Date(s.date); return d.getFullYear() === year && d.getMonth() + 1 === month })
  if (ms.length === 0) return []
  const st = {}
  ms.forEach(s => {
    if (!st[s.player_name]) st[s.player_name] = { name: s.player_name, sessions: 0, profit: 0, wins: 0, bestSession: -Infinity, totalRebuys: 0 }
    const p = st[s.player_name], profit = s.cash_out - s.buy_in
    p.sessions++; p.profit += profit; if (profit > 0) p.wins++
    if (profit > p.bestSession) p.bestSession = profit
    p.totalRebuys += (s.rebuy_count || 0)
  })
  const pool = Object.values(st)
  if (pool.length === 0) return []
  const profits = pool.map(p => p.profit)
  const maxP = Math.max(...profits), minP = Math.min(...profits), range = maxP - minP || 1
  return pool.map(p => {
    const profitScore = ((p.profit - minP) / range) * 40
    const winScore    = (p.wins / p.sessions) * 30
    const sessScore   = Math.min(p.sessions / 6, 1) * 20
    const bestScore   = Math.max(0, Math.min(p.bestSession / 100, 1)) * 5
    const rebuyBonus  = (1 - Math.min(p.totalRebuys / p.sessions, 1)) * 5
    return { ...p, profitScore, winScore, sessScore, bestScore, rebuyBonus, score: profitScore + winScore + sessScore + bestScore + rebuyBonus, qualified: p.sessions >= 2 }
  }).sort((a, b) => a.qualified !== b.qualified ? (a.qualified ? -1 : 1) : b.score - a.score)
}

export function calcPlayerOfMonth(sessions, yearMonth) {
  const ranking = calcMonthRanking(sessions, yearMonth)
  return ranking.find(p => p.qualified) || ranking[0] || null
}


// Kronen-Traeger: Spieler des Monats des letzten abgeschlossenen Monats mit Abenden
export function crownHolder(sessions = []) {
  const now = new Date()
  const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const months = [...new Set(sessions.map(s => String(s.date).slice(0, 7)))].filter(m => m < cur).sort().reverse()
  for (const m of months) { const w = calcPlayerOfMonth(sessions, m); if (w) return w.name }
  return null
}
