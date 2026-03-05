/* ============================================================
   FILE: OwnerApp.jsx
   PURPOSE: Entry point component for the Owner interface.
            Wraps the OwnerLayout which contains sidebar navigation,
            top navbar, and content routing for all owner modules.
   ============================================================ */

import { OwnerLayout } from './OwnerLayout'

// Root component for the Owner route — renders the full layout
export function OwnerApp() {
  return <OwnerLayout />
}
