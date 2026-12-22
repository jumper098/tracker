import { useEffect, useState } from 'react'

// Erklaert beim ersten Besuch, wie man die Seite als App auf den Home-Bildschirm legt.
// Danach bleibt oben links ein kleiner Knopf, um die Anleitung wieder zu oeffnen.
const SEEN_KEY = 'poker_install_hint_seen'

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

function platform() {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

const Share = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: '-4px' }}>
    <path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
)
const Plus = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" style={{ verticalAlign: '-4px' }}>
    <rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" />
  </svg>
)
const Dots = () => <b style={{ fontSize: 18, lineHeight: 1 }}>⋮</b>

// button=false: nur das Popup (in der App), ohne den Knopf "Als App speichern"
export default function InstallHint({ button = true }) {
  const [open, setOpen] = useState(false)
  const [deferred, setDeferred] = useState(null)
  const standalone = isStandalone()
  const pf = platform()

  useEffect(() => {
    if (standalone) return
    // Im Browser bei jedem Oeffnen zeigen (pro Besuch einmal), in der Home-Bildschirm-App nie
    if (!sessionStorage.getItem(SEEN_KEY)) setOpen(true)
    const onPrompt = e => { e.preventDefault(); setDeferred(e) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [standalone])

  if (standalone) return button ? <span /> : null

  function close() { sessionStorage.setItem(SEEN_KEY, '1'); setOpen(false); window.dispatchEvent(new Event('poker-install-closed')) }
  async function install() {
    deferred.prompt()
    await deferred.userChoice.catch(() => null)
    setDeferred(null); close()
  }

  const steps = {
    ios: [
      <>Tippe unten in Safari auf <b>Teilen</b> <Share /></>,
      <>Scrolle etwas nach unten und wähle <b>Zum Home-Bildschirm</b> <Plus /></>,
      <>Oben rechts auf <b>Hinzufügen</b> tippen. Fertig!</>,
    ],
    'ios-other': [
      <>Tippe auf <b>Teilen</b> <Share /> (neben der Adresszeile)</>,
      <>Wähle <b>Zum Home-Bildschirm</b> <Plus /></>,
      <>Klappt es nicht, öffne die Seite in <b>Safari</b> und mach es dort.</>,
    ],
    android: [
      <>Tippe oben rechts in Chrome auf das Menü <Dots /></>,
      <>Wähle <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b></>,
      <>Mit <b>Installieren</b> bestätigen. Fertig!</>,
    ],
    desktop: [
      <>Öffne die Seite am besten auf deinem Handy.</>,
      <>iPhone: in Safari <b>Teilen</b> <Share /> → <b>Zum Home-Bildschirm</b></>,
      <>Android: in Chrome Menü <Dots /> → <b>App installieren</b></>,
    ],
  }[pf]

  return (
    <>
      {button && <button onClick={() => setOpen(true)} style={{
        display: 'flex', alignItems: 'center', gap: 6, minHeight: 38, padding: '0 12px', borderRadius: 14,
        background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--gold)',
        font: "600 13px 'Inter', sans-serif", cursor: 'pointer',
      }}>
        <Plus /> Als App speichern
      </button>}

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={close} style={{
          position: 'fixed', inset: 0, zIndex: 700, background: 'rgba(0,0,0,.55)', display: 'flex',
          alignItems: 'flex-end', justifyContent: 'center', padding: 12,
        }}>
          <div className="card" onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 460, padding: 22, marginBottom: 'env(safe-area-inset-bottom)', background: 'var(--sheet)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
              <img src="./apple-touch-icon.png" alt="" width="56" height="56" style={{ borderRadius: 14, boxShadow: 'var(--shadow)' }} />
              <div>
                <div className="section-label" style={{ marginBottom: 2 }}>Tipp</div>
                <h2 id="install-title" className="font-display" style={{ fontSize: 21, lineHeight: 1.15 }}>Hol dir All In als App</h2>
              </div>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 14 }}>
              Dann startet der Tracker mit einem Tipp vom Home-Bildschirm, im Vollbild und ohne Adresszeile.
            </p>

            {deferred ? (
              <button className="btn-gold" style={{ width: '100%', minHeight: 50 }} onClick={install}>Jetzt installieren</button>
            ) : (
              <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {steps.map((s, i) => (
                  <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 15 }}>
                    <span style={{
                      width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'linear-gradient(135deg, #F2D68C, #C9A84C)', color: '#1A1400', font: "700 13px 'Inter', sans-serif",
                    }}>{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            )}

            <button className="btn-ghost" style={{ width: '100%', minHeight: 46, marginTop: 18 }} onClick={close}>Verstanden</button>
          </div>
        </div>
      )}
    </>
  )
}
