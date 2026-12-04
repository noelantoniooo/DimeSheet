import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './App'
import { ProProvider } from './features/pro/ProProvider'
import { UpgradeSheet } from './features/pro/UpgradeSheet'
import { requestPersistentStorage } from './lib/storage'
import './index.css'

// Ask the browser to keep our local database durable (survives restarts, not
// auto-evicted). Fire-and-forget — never blocks the app.
void requestPersistentStorage()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ProProvider>
      <RouterProvider router={router} />
      <UpgradeSheet />
    </ProProvider>
  </React.StrictMode>,
)
