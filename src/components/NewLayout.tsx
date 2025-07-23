import { Outlet, useLocation } from 'react-router-dom'
import { BottomNavigation } from '@/components/ui/bottom-navigation'

export default function NewLayout() {
  const location = useLocation()
  
  // Routes that should not show bottom navigation
  const hideBottomNav = [
    '/access',
    '/welcome'
  ]
  
  const shouldShowBottomNav = !hideBottomNav.some(path => 
    location.pathname.startsWith(path)
  )

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      <div className={`flex-1 overflow-y-auto ${shouldShowBottomNav ? 'pb-20' : ''}`}>
        <Outlet />
      </div>
      {shouldShowBottomNav && <BottomNavigation />}
    </div>
  )
} 