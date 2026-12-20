import { useState } from 'react'

const SUN = <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
const MOON = <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>

export function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(t) {
  document.documentElement.dataset.theme = t
  localStorage.setItem('poker_theme', t)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', t === 'light' ? '#F6F1E6' : '#0B0F0C')
}

// Sonne / Mond: wechselt sofort zwischen Elfenbein (hell) und Filz & Gold (dunkel)
export default function ThemeToggle() {
  const [theme, setT] = useState(getTheme)
  function pick(t) { setTheme(t); setT(t) }
  return (
    <div className="pill" role="group" aria-label="Hell oder Dunkel">
      <button aria-label="Hell" aria-pressed={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => pick('light')}>{SUN}</button>
      <button aria-label="Dunkel" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => pick('dark')}>{MOON}</button>
    </div>
  )
}
