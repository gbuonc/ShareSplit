import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { AuthProvider } from '@/contexts/AuthContext'
import HomePage from '@/components/HomePage'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import AdminDashboard from '@/components/admin/AdminDashboard'
import AdminLogin from '@/components/admin/AdminLogin'
import RoomDetail from '@/components/admin/RoomDetail'
import AdminLayout from '@/components/admin/AdminLayout'
import { PWASessionBridge } from '@/components/ui/pwa-session-bridge'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ParticipantProvider>
        <AuthProvider>
          <BrowserRouter>
            <PWASessionBridge />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/access/:token" element={<ParticipantAccess />} />
              <Route path="/room" element={<ParticipantRoom />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="room/:roomId" element={<RoomDetail />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ParticipantProvider>
    </QueryClientProvider>
  )
}

export default App
