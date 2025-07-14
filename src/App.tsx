import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ParticipantProvider } from '@/contexts/ParticipantContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { Suspense, lazy, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import HomePage from '@/components/HomePage'
import RoomsPage from '@/components/RoomsPage'
import ParticipantAccess from '@/components/participant/ParticipantAccess'
import ParticipantRoom from '@/components/participant/ParticipantRoom'
import ParticipantWelcome from '@/components/participant/ParticipantWelcome'
import { isDesktopDevice } from '@/lib/device'
import { ComingSoonPage } from '@/components/ComingSoonPage'
import { NotFoundPage } from '@/components/404'

// Lazy load admin components
const AdminDashboard = lazy(() => import('@/components/admin/AdminDashboard'))
const AdminLogin = lazy(() => import('@/components/admin/AdminLogin'))
const RoomDetail = lazy(() => import('@/components/admin/RoomDetail'))
const AdminLayout = lazy(() => import('@/components/admin/AdminLayout'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Enable for mobile - refetch when user returns to app
      refetchOnWindowFocus: true,
      // Retry once on failure, but not for network errors that might be temporary
      retry: (failureCount, error) => {
        // Don't retry for 4xx errors (client errors)
        if (error && typeof error === 'object' && 'status' in error) {
          const status = (error as { status: number }).status
          if (status >= 400 && status < 500) return false
        }
        // Retry up to 2 times for other errors
        return failureCount < 2
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000), // Exponential backoff
      // Default stale time - individual queries can override
      staleTime: 1000 * 60, // 1 minute default
      // Garbage collection time
      gcTime: 1000 * 60 * 5, // 5 minutes
      // Don't refetch in background to save mobile battery
      refetchIntervalInBackground: false,
      // Refetch on network reconnect (important for mobile)
      refetchOnReconnect: true,
    },
    mutations: {
      // Retry mutations once for network errors
      retry: 1,
      retryDelay: 1000,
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

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="text-lg">Loading...</div>
      </div>
    </div>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ParticipantProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={isDesktopDevice() ? <ComingSoonPage /> : <HomePage />} />
              <Route path="/rooms" element={isDesktopDevice() ? <ComingSoonPage /> : <RoomsPage />} />
              <Route path="/access/:token" element={isDesktopDevice() ? <ComingSoonPage /> : <ParticipantAccess />} />
              <Route path="/welcome" element={isDesktopDevice() ? <ComingSoonPage /> : <ParticipantWelcome />} />
              <Route path="/room" element={isDesktopDevice() ? <ComingSoonPage /> : <ParticipantRoom />} />
              <Route path="/admin/login" element={
                isDesktopDevice() ? <ComingSoonPage /> :
                <Suspense fallback={<LoadingFallback />}>
                  <AdminLogin />
                </Suspense>
              } />
              <Route path="/admin" element={
                isDesktopDevice() ? <ComingSoonPage /> :
                <Suspense fallback={<LoadingFallback />}>
                  <AdminLayout />
                </Suspense>
              }>
                <Route index element={
                  isDesktopDevice() ? <ComingSoonPage /> :
                  <Suspense fallback={<LoadingFallback />}>
                    <AdminDashboard />
                  </Suspense>
                } />
                <Route path="room/:roomId" element={
                  isDesktopDevice() ? <ComingSoonPage /> :
                  <Suspense fallback={<LoadingFallback />}>
                    <RoomDetail />
                  </Suspense>
                } />
              </Route>
              <Route path="/reset" element={isDesktopDevice() ? <ComingSoonPage /> : <ResetApp />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ParticipantProvider>
    </QueryClientProvider>
  )
}

export default App
