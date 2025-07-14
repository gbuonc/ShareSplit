import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import HomePage from '@/components/HomePage'
import RoomDetail from '@/components/admin/RoomDetail'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantWelcome from '@/components/participant/ParticipantWelcome'
import { NotFoundPage } from '@/components/404'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ParticipantProvider>
          <Router>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/room/:roomId" element={<RoomDetail />} />
              <Route path="/room" element={<ParticipantRoom />} />
              <Route path="/access/:token" element={<ParticipantAccess />} />
              <Route path="/welcome" element={<ParticipantWelcome />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Router>
        </ParticipantProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
