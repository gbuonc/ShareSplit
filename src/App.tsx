import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { AuthProvider } from '@/contexts/AuthContext'
import HomePage from '@/components/HomePage'
import RoomsPage from '@/components/RoomsPage'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import AdminDashboard from '@/components/admin/AdminDashboard'
import AdminLogin from '@/components/admin/AdminLogin'
import RoomDetail from '@/components/admin/RoomDetail'
import AdminLayout from '@/components/admin/AdminLayout'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function ResetApp() {
  const navigate = useNavigate();
  useEffect(() => {
    // Clear localStorage and sessionStorage
    localStorage.clear();
    sessionStorage.clear();
    // Clear all caches
    if ('caches' in window) {
      caches.keys().then(names => Promise.all(names.map(name => caches.delete(name))));
    }
    // Unregister all service workers
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(regs => {
        regs.forEach(reg => reg.unregister());
      });
    }
    // Redirect to homepage after a short delay
    setTimeout(() => navigate('/', { replace: true }), 500);
  }, [navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="text-lg">Resetting app data...</div>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ParticipantProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/access/:token" element={<ParticipantAccess />} />
              <Route path="/room" element={<ParticipantRoom />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="room/:roomId" element={<RoomDetail />} />
              </Route>
              <Route path="/reset" element={<ResetApp />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ParticipantProvider>
    </QueryClientProvider>
  )
}

export default App
