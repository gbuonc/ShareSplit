import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import AdminLayout from '@/components/admin/AdminLayout'
import AdminLogin from '@/components/admin/AdminLogin'
import AdminDashboard from '@/components/admin/AdminDashboard'
import RoomDetail from '@/components/admin/RoomDetail'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import HomePage from '@/components/HomePage'

function App() {
  return (
    <AuthProvider>
      <ParticipantProvider>
        <Router>
          <div className="min-h-screen bg-background">
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/access/:token" element={<ParticipantAccess />} />
              <Route path="/room" element={<ParticipantRoom />} />
              
              {/* Admin routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="rooms/:roomId" element={<RoomDetail />} />
              </Route>
            </Routes>
          </div>
        </Router>
      </ParticipantProvider>
    </AuthProvider>
  )
}

export default App
