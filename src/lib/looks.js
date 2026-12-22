import { ACHIEVEMENTS } from './achievements'

// Freischaltbare Looks. Jeder Look haengt an einem Abzeichen (unlock = Abzeichen-ID).
// unlock: Abzeichen-ID (String) | { wins: n } = n Abende im Plus | { crown: true } = aktueller Kronen-Traeger
export const BACK_STEPS = { raute: 5, samt: 20, marmor: 30, nordlicht: 40, carbon: 50 }
export const WIN_STEPS = { chip: 10, suits: 15, glanz: 25, blitz: 35, diamantkrone: 45 }
export const FRAMES = [
  { id: 'gold', name: 'Gold', unlock: null },
  { id: 'chip', name: 'Pokerchip', unlock: { wins: WIN_STEPS.chip } },
  { id: 'suits', name: 'Kartenfarben', unlock: { wins: WIN_STEPS.suits } },
  { id: 'glanz', name: 'Goldglanz', unlock: { wins: WIN_STEPS.glanz } },
  { id: 'blitz', name: 'Blitz', unlock: { wins: WIN_STEPS.blitz } },
  { id: 'diamantkrone', name: 'Diamantkrone', unlock: { wins: WIN_STEPS.diamantkrone } },
  { id: 'krone', name: 'Monatskrone', unlock: { crown: true } },
  { id: 'hattrick', name: 'Hat Trick', unlock: 'hat_trick' },
  { id: 'badbeat', name: 'Bad Beat', unlock: 'bad_beat' },
  { id: 'lorbeer', name: 'Lorbeer', unlock: 'tourney_winner' },
  { id: 'smaragd', name: 'Smaragd', unlock: 'veteran' },
  { id: 'obsidian', name: 'Obsidian', unlock: 'iron_wallet' },
  { id: 'feuer', name: 'Feuer', unlock: 'big_winner' },
  { id: 'royal', name: 'Royal', unlock: 'potm_1' },
  { id: 'champion', name: 'Champion', unlock: 'tourney_winner' },
  { id: 'diamant', name: 'Diamant', unlock: 'profit_emperor' },
  { id: 'neon', name: 'Neon', unlock: 'legend' },
]

// Kronen-Traeger (Spieler des Monats des letzten Monats). App setzt ihn nach dem Laden der Abende.
let crownName = null
export const setCrownHolder = name => { crownName = name }
export const getCrownHolder = () => crownName

// Abende im Plus (Allzeit)
export const plusNights = (name, sessions = []) => sessions.filter(s => s.player_name === name && (Number(s.cash_out) || 0) - (Number(s.buy_in) || 0) > 0).length

// ctx: { owned: Set, wins: Zahl, name }
export function isUnlocked(item, ctx) {
  const u = item.unlock
  if (!u) return true
  if (typeof u === 'string') return ctx.owned.has(u)
  if (u.wins) return ctx.wins >= u.wins
  if (u.crown) return !!ctx.name && ctx.name === crownName
  if (u.season) return u.season === nowMonth() && !!ctx.monthPlayed
  return false
}
export function lockHint(item, ctx) {
  const u = item.unlock
  if (!u) return ''
  if (typeof u === 'string') return badgeName(u)
  if (u.wins) { const left = u.wins - ctx.wins; return left === 1 ? 'noch 1 Abend im Plus' : `noch ${left} Abende im Plus` }
  if (u.crown) return 'nur der Spieler des Monats'
  if (u.season) return u.season === nowMonth() ? `einmal im ${MONTHS[u.season - 1]} mitspielen` : `nur im ${MONTHS[u.season - 1]}`
  return ''
}

// Wodurch ein Look frei wurde (fuer freigeschaltete Kacheln)
export function unlockReason(item) {
  const u = item.unlock
  if (!u) return 'Startlook'
  if (typeof u === 'string') { const a = ACHIEVEMENTS.find(x => x.id === u); return a ? `${a.icon} ${badgeName(u)}` : '' }
  if (u.wins) return `${u.wins} Abende im Plus`
  if (u.crown) return '👑 Spieler des Monats'
  if (u.season) return `${u.season === 12 ? '❄️' : '🎃'} Im ${MONTHS[u.season - 1]} gespielt`
  return ''
}

export const BACKS = [
  { id: 'filz', name: 'Filz', unlock: null, css: 'linear-gradient(145deg, #1F5A3C 0%, #123524 50%, #0D2B1A 100%)' },
  { id: 'bordeaux', name: 'Bordeaux', unlock: 'first_win', css: 'linear-gradient(145deg, #6B1E2C 0%, #3E1019 55%, #240810 100%)' },
  { id: 'mitternacht', name: 'Mitternacht', unlock: 'night_owl', css: 'linear-gradient(145deg, #1D2B4F 0%, #121A33 55%, #0A0F1F 100%)' },
  { id: 'karo', name: 'Karo', unlock: 'comeback', css: 'repeating-linear-gradient(45deg, rgba(232,201,122,.07) 0 2px, transparent 2px 18px), repeating-linear-gradient(-45deg, rgba(232,201,122,.07) 0 2px, transparent 2px 18px), linear-gradient(145deg, #1F5A3C, #0D2B1A)' },
  { id: 'goldlack', name: 'Goldlack', unlock: 'profit_king', css: 'radial-gradient(circle at 85% 0%, rgba(242,214,140,.35), transparent 45%), linear-gradient(145deg, #2A2211 0%, #17130A 60%, #0E0B05 100%)' },
  { id: 'violett', name: 'Royal', unlock: 'potm_3', css: 'radial-gradient(circle at 10% 0%, rgba(180,140,255,.35), transparent 50%), linear-gradient(145deg, #3A2560 0%, #20133A 60%, #120A22 100%)' },
  { id: 'sternen', name: 'Sternenhimmel', unlock: 'collector_80', css: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 45% 70%, #F2D68C, transparent), radial-gradient(1px 1px at 85% 60%, #fff, transparent), radial-gradient(1px 1px at 10% 80%, #fff, transparent), linear-gradient(160deg, #101935 0%, #05070F 100%)' },
  // Abende im Plus
  { id: 'raute', name: 'Klassik', unlock: { wins: BACK_STEPS.raute },
    css: 'repeating-linear-gradient(45deg, rgba(243,235,214,.13) 0 1px, transparent 1px 11px), repeating-linear-gradient(-45deg, rgba(243,235,214,.13) 0 1px, transparent 1px 11px), linear-gradient(145deg, #8A2230 0%, #5C1420 55%, #3A0B14 100%)' },
  { id: 'samt', name: 'Samt', unlock: { wins: BACK_STEPS.samt },
    css: 'radial-gradient(circle, rgba(232,201,122,.30) 0 1.5px, transparent 2.5px) 0 0 / 22px 22px, radial-gradient(circle, transparent 6px, rgba(232,201,122,.13) 7px, transparent 8.5px) 11px 11px / 22px 22px, radial-gradient(ellipse at 25% 0%, rgba(255,255,255,.14), transparent 60%), linear-gradient(145deg, #4F1440 0%, #2C0A26 60%, #1A0516 100%)' },
  { id: 'marmor', name: 'Marmor', unlock: { wins: BACK_STEPS.marmor },
    css: 'linear-gradient(115deg, transparent 38%, rgba(232,201,122,.55) 39%, rgba(232,201,122,.15) 40.5%, transparent 41.5%), linear-gradient(160deg, transparent 63%, rgba(232,201,122,.38) 63.5%, transparent 64.6%), linear-gradient(70deg, transparent 12%, rgba(232,201,122,.22) 12.4%, transparent 13.2%), radial-gradient(ellipse at 75% 25%, rgba(255,255,255,.10), transparent 60%), linear-gradient(145deg, #34343A 0%, #1E1E22 55%, #121214 100%)' },
  { id: 'nordlicht', name: 'Nordlicht', unlock: { wins: BACK_STEPS.nordlicht }, anim: 'nordlicht',
    css: 'radial-gradient(1px 1px at 15% 75%, rgba(255,255,255,.7), transparent), radial-gradient(1px 1px at 60% 85%, rgba(255,255,255,.6), transparent), radial-gradient(1px 1px at 88% 65%, rgba(255,255,255,.6), transparent), linear-gradient(180deg, #0A2433 0%, #061620 60%, #030C12 100%)' },
  { id: 'carbon', name: 'Carbon', unlock: { wins: BACK_STEPS.carbon }, anim: 'streak',
    css: 'linear-gradient(27deg, #161616 5px, transparent 5px) 0 5px / 20px 20px, linear-gradient(207deg, #161616 5px, transparent 5px) 10px 0 / 20px 20px, linear-gradient(27deg, #242424 5px, transparent 5px) 0 10px / 20px 20px, linear-gradient(207deg, #242424 5px, transparent 5px) 10px 5px / 20px 20px, linear-gradient(90deg, #1C1C1C 10px, transparent 10px) 0 0 / 20px 20px, linear-gradient(#1E1E1E 25%, #191919 25%, #191919 50%, transparent 50%, transparent 75%, #262626 75%, #262626) 0 0 / 20px 20px, #121212' },
  // Erfolge
  { id: 'casino', name: 'Casinolichter', unlock: 'tourney_winner', anim: 'lights',
    css: 'radial-gradient(ellipse at 50% 120%, rgba(232,60,60,.35), transparent 60%), linear-gradient(145deg, #3A0A12 0%, #22060B 60%, #120306 100%)' },
  { id: 'muenzen', name: 'Goldregen', unlock: 'big_winner', anim: 'coins',
    css: 'radial-gradient(ellipse at 50% 110%, rgba(242,214,140,.25), transparent 60%), linear-gradient(160deg, #2E2410 0%, #1A1407 60%, #0F0B04 100%)' },
  { id: 'phoenix', name: 'Phönix', unlock: 'comeback', anim: 'embers',
    css: 'radial-gradient(ellipse 70% 90% at 50% 130%, rgba(255,120,30,.55), rgba(200,40,20,.25) 45%, transparent 70%), linear-gradient(180deg, #1C0A06 0%, #2E0E06 70%, #45160A 100%)' },
  { id: 'gewitter', name: 'Gewitter', unlock: 'bad_beat', anim: 'rain',
    css: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 40 80\'%3E%3Cpath d=\'M24 0 L10 36 L20 36 L8 80 L32 28 L21 28 L30 0 Z\' fill=\'%23E6ECFF\' fill-opacity=\'.55\'/%3E%3C/svg%3E") no-repeat 82% 40% / 22px 44px, radial-gradient(ellipse at 80% 0%, rgba(160,175,210,.28), transparent 55%), linear-gradient(180deg, #1C2230 0%, #121722 60%, #0A0D14 100%)' },
  { id: 'tisch', name: 'Pokertisch', unlock: 'night_owl',
    css: 'radial-gradient(circle at 14% 28%, #C9343A 0 5px, #F3EBD6 5px 6px, #C9343A 6px 8px, transparent 8.5px), radial-gradient(circle at 18% 72%, #1F1F1F 0 5px, #E8C97A 5px 6px, #1F1F1F 6px 8px, transparent 8.5px), radial-gradient(circle at 90% 30%, #2B5FB8 0 5px, #F3EBD6 5px 6px, #2B5FB8 6px 8px, transparent 8.5px), radial-gradient(ellipse 92% 80% at 50% 50%, #1D6A44 0 58%, #144A30 66%, #5A3A1E 67.5%, #3A2412 80%, #241507 100%)' },
  { id: 'stein', name: 'Grauer Stein', unlock: 'nit',
    css: 'radial-gradient(circle at 20% 30%, rgba(255,255,255,.06) 0 6px, transparent 7px), radial-gradient(circle at 70% 60%, rgba(0,0,0,.25) 0 9px, transparent 10px), radial-gradient(circle at 45% 80%, rgba(255,255,255,.05) 0 4px, transparent 5px), radial-gradient(circle at 85% 20%, rgba(0,0,0,.2) 0 5px, transparent 6px), linear-gradient(145deg, #5A5A58 0%, #454543 50%, #343432 100%)' },
  // Nur auf Zeit
  { id: 'monatsgold', name: 'Monatsgold', unlock: { crown: true }, anim: 'streak',
    css: 'radial-gradient(circle at 85% 0%, rgba(255,215,120,.55), transparent 55%), linear-gradient(145deg, #6B4E12 0%, #3E2C08 55%, #201604 100%)' },
  { id: 'schnee', name: 'Schnee', unlock: { season: 12 }, anim: 'snow',
    css: 'radial-gradient(ellipse at 50% 140%, rgba(220,235,255,.30), transparent 60%), linear-gradient(180deg, #13243F 0%, #0C1830 60%, #081022 100%)' },
  { id: 'kuerbis', name: 'Kürbisse', unlock: { season: 10 },
    css: 'radial-gradient(ellipse 9% 13% at 14% 88%, #E8741C 0 80%, transparent 82%), radial-gradient(ellipse 6% 9% at 26% 92%, #D9651A 0 80%, transparent 82%), radial-gradient(ellipse 8% 11% at 88% 90%, #E8741C 0 80%, transparent 82%), radial-gradient(circle at 85% 18%, rgba(255,226,150,.55) 0 14px, transparent 16px), linear-gradient(180deg, #2A1438 0%, #1F0F2A 60%, #160A12 100%)' },
]

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
const nowMonth = () => new Date().getMonth() + 1
// Darf dieser Kartenruecken gerade gezeigt werden? (Monatsgold nur beim Spieler des Monats, Saison nur im Monat)
function backFor(id, who) {
  const b = BACKS.find(x => x.id === id) || BACKS[0]
  const u = b.unlock
  if (u?.crown && who && who !== crownName) return BACKS[0]
  if (u?.season && u.season !== nowMonth()) return BACKS[0]
  return b
}
export const backCss = (id, who) => backFor(id, who).css
// CSS-Klasse fuer animierte Kartenruecken (Bewegung liegt in einer eigenen Ebene, nur transform/opacity)
export const backClass = (id, who) => { const b = backFor(id, who); return b.anim ? 'back-anim back-' + b.anim : '' }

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
