/* ============================================================
 * FILE: main.jsx
 * PURPOSE: React DOM entry point that mounts the POS application
 *          into the browser and boots up routing + global styles.
 * ============================================================ */

// ── React DOM bootstrap + router host ──
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

// ── Global styles for base and light-theme variants ──
import './index.css'
import './theme-light.css'

// ── Root application component ──
import App from './App.jsx'

// Mount the React tree into the #root container with strict mode
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
