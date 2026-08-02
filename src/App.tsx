import { createHashRouter } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Home } from './routes/Home'
import { Season } from './routes/Season'
import { TeamDetail } from './routes/TeamDetail'
import { GameSetup } from './routes/GameSetup'
import { LiveGame } from './routes/LiveGame'
import { BoxScore } from './routes/BoxScore'
import { Settings } from './routes/Settings'
import { Help } from './routes/Help'

// Hash routing (#/…) so the app works from file:// (Electron) and the
// Capacitor WebView without any server-side rewrite rules.
export const router = createHashRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Home /> },
      { path: 'season/:seasonId', element: <Season /> },
      { path: 'season/:seasonId/team/:teamId', element: <TeamDetail /> },
      { path: 'season/:seasonId/game/new', element: <GameSetup /> },
      { path: 'game/:gameId', element: <LiveGame /> },
      { path: 'game/:gameId/box', element: <BoxScore /> },
      { path: 'settings', element: <Settings /> },
      { path: 'help', element: <Help /> },
    ],
  },
])
