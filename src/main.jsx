import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Testumgebung: nur aktiv, wenn VITE_ENV_LABEL beim Build gesetzt ist (Repo tracker-test).
// Auf der Live-Seite ist die Variable leer, dort aendert sich nichts.
const ENV_LABEL = import.meta.env.VITE_ENV_LABEL
if (ENV_LABEL) {
  // Live- und Test-Seite liegen beide auf jumper098.github.io und teilen sich deshalb
  // den localStorage. Alle Keys der Test-Seite bekommen ein Praefix, damit sie die
  // Spielerliste der Live-Seite nicht ueberschreiben.
  const prefix = 'test__'
  const proto = Object.getPrototypeOf(window.localStorage)
  const { getItem, setItem, removeItem } = proto
  proto.getItem = function (key) { return getItem.call(this, prefix + key) }
  proto.setItem = function (key, value) { return setItem.call(this, prefix + key, value) }
  proto.removeItem = function (key) { return removeItem.call(this, prefix + key) }

  document.title = '[' + ENV_LABEL + '] ' + document.title
  const badge = document.createElement('div')
  badge.textContent = ENV_LABEL
  badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:99999;' +
    'background:#f59e0b;color:#1a1a1a;font:700 11px sans-serif;letter-spacing:.08em;' +
    'padding:3px 10px;border-radius:999px;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.4)'
  document.body.appendChild(badge)
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
