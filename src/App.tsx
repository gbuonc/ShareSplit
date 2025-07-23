import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import OldHomePage from '@/components/OldHomePage'
import RoomDetail from '@/components/admin/RoomDetail'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantWelcome from '@/components/participant/ParticipantWelcome'
import { NotFoundPage } from '@/components/404'

// New components for testing layouts
import AppLayout from '@/components/AppLayout'
import AdminPage from '@/components/AdminPage'
import SettingsPage from '@/components/SettingsPage'
import HomePage from './components/HomePage'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ParticipantProvider>
          <ThemeProvider>
            <Router>
              <Routes>
                <Route path="/" element={<AppLayout />}>
                  <Route index element={<OldHomePage />} />
                  <Route path="newhome" element={<HomePage />} />
                  <Route path="welcome" element={<ParticipantWelcome />} />
                  <Route path="admin" element={<AdminPage />} />
                  <Route path="admin/room/:roomId" element={<RoomDetail />} />
                  <Route path="room" element={<ParticipantRoom />} />
                  <Route path="access/:token" element={<ParticipantAccess />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Router>
          </ThemeProvider>
        </ParticipantProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
