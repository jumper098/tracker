import { ACHIEVEMENTS } from './achievements'

// Freischaltbare Looks. Jeder Look haengt an einem Abzeichen (unlock = Abzeichen-ID).
export const FRAMES = [
  { id: 'gold', name: 'Gold', unlock: null },
  { id: 'smaragd', name: 'Smaragd', unlock: 'veteran' },
  { id: 'obsidian', name: 'Obsidian', unlock: 'iron_wallet' },
  { id: 'feuer', name: 'Feuer', unlock: 'big_winner' },
  { id: 'royal', name: 'Royal', unlock: 'potm_1' },
  { id: 'champion', name: 'Champion', unlock: 'tourney_winner' },
  { id: 'diamant', name: 'Diamant', unlock: 'profit_emperor' },
  { id: 'neon', name: 'Neon', unlock: 'legend' },
]

export const BACKS = [
  { id: 'filz', name: 'Filz', unlock: null, css: 'linear-gradient(145deg, #1F5A3C 0%, #123524 50%, #0D2B1A 100%)' },
  { id: 'bordeaux', name: 'Bordeaux', unlock: 'first_win', css: 'linear-gradient(145deg, #6B1E2C 0%, #3E1019 55%, #240810 100%)' },
  { id: 'mitternacht', name: 'Mitternacht', unlock: 'night_owl', css: 'linear-gradient(145deg, #1D2B4F 0%, #121A33 55%, #0A0F1F 100%)' },
  { id: 'karo', name: 'Karo', unlock: 'comeback', css: 'repeating-linear-gradient(45deg, rgba(232,201,122,.07) 0 2px, transparent 2px 18px), repeating-linear-gradient(-45deg, rgba(232,201,122,.07) 0 2px, transparent 2px 18px), linear-gradient(145deg, #1F5A3C, #0D2B1A)' },
  { id: 'goldlack', name: 'Goldlack', unlock: 'profit_king', css: 'radial-gradient(circle at 85% 0%, rgba(242,214,140,.35), transparent 45%), linear-gradient(145deg, #2A2211 0%, #17130A 60%, #0E0B05 100%)' },
  { id: 'violett', name: 'Royal', unlock: 'potm_3', css: 'radial-gradient(circle at 10% 0%, rgba(180,140,255,.35), transparent 50%), linear-gradient(145deg, #3A2560 0%, #20133A 60%, #120A22 100%)' },
  { id: 'sternen', name: 'Sternenhimmel', unlock: 'collector_80', css: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 45% 70%, #F2D68C, transparent), radial-gradient(1px 1px at 85% 60%, #fff, transparent), radial-gradient(1px 1px at 10% 80%, #fff, transparent), linear-gradient(160deg, #101935 0%, #05070F 100%)' },
]

export const backCss = id => (BACKS.find(b => b.id === id) || BACKS[0]).css

const profitOf = s => (Number(s.cash_out) || 0) - (Number(s.buy_in) || 0)

// IDs aller Abzeichen, die name (Allzeit) freigeschaltet hat
export function badgesFor(name, sessions = [], tournaments = []) {
  const statsMap = {}
  sessions.forEach(s => {
    const k = s.player_name.trim()
    statsMap[k] ||= { sessions: 0, profit: 0, wins: 0, losses: 0, buyin: 0 }
    statsMap[k].sessions++; statsMap[k].profit += profitOf(s); statsMap[k].buyin += s.buy_in
    if (profitOf(s) > 0) statsMap[k].wins++
    if (profitOf(s) < 0) statsMap[k].losses++
  })
  const out = new Set()
  ACHIEVEMENTS.forEach(a => {
    if (a.meta) return
    let h = []
    try { h = a.holders(statsMap, sessions, tournaments) || [] } catch { h = [] }
    if (h.includes(name)) out.add(a.id)
  })
  // Sammler-Abzeichen (meta) aus dem Anteil ableiten
  const total = ACHIEVEMENTS.filter(a => !a.meta).length
  if (out.size >= total * 0.5) out.add('collector_80')
  if (out.size >= total) out.add('collector_100')
  return out
}

export const badgeName = id => {
  const a = ACHIEVEMENTS.find(x => x.id === id)
  if (!a) return ''
  return a.name.toLowerCase().replace(/(^|\s)(\S)/g, (m, sp, c) => sp + c.toUpperCase())
}
