import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import HomePage from '@/components/HomePage'
import RoomDetail from '@/components/admin/RoomDetail'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantWelcome from '@/components/participant/ParticipantWelcome'
import { NotFoundPage } from '@/components/404'

// New components for testing layouts
import NewLayout from '@/components/NewLayout'
import NewAdminPage from '@/components/NewAdminPage'
import NewSettingsPage from '@/components/NewSettingsPage'
import NewHomePage from './components/NewHomePage'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ParticipantProvider>
          <ThemeProvider>
            <Router>
              <Routes>
                <Route path="/" element={<NewLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="newhome" element={<NewHomePage />} />
                  <Route path="welcome" element={<ParticipantWelcome />} />
                  <Route path="admin" element={<NewAdminPage />} />
                  <Route path="admin/room/:roomId" element={<RoomDetail />} />
                  <Route path="room" element={<ParticipantRoom />} />
                  <Route path="access/:token" element={<ParticipantAccess />} />
                  <Route path="settings" element={<NewSettingsPage />} />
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
