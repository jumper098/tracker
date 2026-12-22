// Ziffernfeld im Spielkarten-Design: 1-9 im 3x3-Raster, darunter Loeschen, 0 und OK.
// max: wie viele Ziffern hoechstens (Einloggen 6 wegen alter PINs, Festlegen 4).
const SUITS = ['♠', '♥', '♦', '♣']

export default function CardPad({ value, onChange, onSubmit, max = 4, dots = 4, busy = false, error = false }) {
  const shown = Math.max(dots, value.length)
  const press = d => { if (!busy && value.length < max) onChange(value + d) }
  const back = () => { if (!busy) onChange(value.slice(0, -1)) }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

  return (
    <div className="cardpad">
      <div className={'cardpad-dots' + (error ? ' err' : '')} aria-live="polite" aria-label={value.length + ' Ziffern eingegeben'}>
        {Array.from({ length: shown }, (_, i) => <span key={i} className={i < value.length ? 'on' : ''} />)}
      </div>
      <div className="cardpad-grid">
        {keys.map((d, i) => {
          const suit = SUITS[i % 4]
          const red = suit === '♥' || suit === '♦'
          return (
            <button key={d} type="button" className={'pcard' + (red ? ' red' : '')} onClick={() => press(d)} aria-label={d}>
              <span className="pc-corner tl">{suit}</span>
              <span className="pc-num">{d}</span>
              <span className="pc-corner br">{suit}</span>
            </button>
          )
        })}
        <button type="button" className="pcard pcard-act" onClick={back} aria-label="Löschen">⌫</button>
        <button type="button" className="pcard" onClick={() => press('0')} aria-label="0">
          <span className="pc-corner tl">♠</span>
          <span className="pc-num">0</span>
          <span className="pc-corner br">♠</span>
        </button>
        <button type="button" className="pcard pcard-ok" onClick={() => !busy && onSubmit?.()} aria-label="Bestätigen" disabled={busy}>
          {busy ? '…' : '✓'}
        </button>
      </div>
    </div>
  )
}
