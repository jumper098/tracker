import { useEffect, useState } from 'react'
import { db } from '../lib/supabase'

const SUN = <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
const MOON = <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>

export function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

// save=true: Wahl auch im Profil (Konto) speichern, damit sie auf jedem Geraet gilt
export function setTheme(t, save = true) {
  document.documentElement.dataset.theme = t
  localStorage.setItem('poker_theme', t)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', '#10291C')
  window.dispatchEvent(new CustomEvent('poker-theme', { detail: t }))
  if (save) {
    db.auth.getSession().then(({ data }) => {
      if (data.session && data.session.user.user_metadata?.theme !== t) db.auth.updateUser({ data: { theme: t } })
    }).catch(() => {})
  }
}

// Sonne / Mond: wechselt sofort zwischen Elfenbein (hell) und Filz & Gold (dunkel)
export default function ThemeToggle() {
  const [theme, setT] = useState(getTheme)
  useEffect(() => {
    const on = e => setT(e.detail)
    window.addEventListener('poker-theme', on)
    return () => window.removeEventListener('poker-theme', on)
  }, [])
  function pick(t) { setTheme(t); setT(t) }
  return (
    <div className="pill" role="group" aria-label="Hell oder Dunkel">
      <button aria-label="Hell" aria-pressed={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => pick('light')}>{SUN}</button>
      <button aria-label="Dunkel" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => pick('dark')}>{MOON}</button>
    </div>
  )
}
