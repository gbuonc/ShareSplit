import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SlidersVertical, Blocks, ReceiptText } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BottomNavigationProps {
  className?: string
}

export function BottomNavigation({ className }: BottomNavigationProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const navigationItems = [
    {
      path: '/',
      label: t('navbar.home.title'),
      icon: ReceiptText,
    },
    {
      path: '/admin',
      label: t('navbar.admin.title'),
      icon: Blocks,
    },
    {
      path: '/settings',
      label: t('navbar.settings.title'),
      icon: SlidersVertical,
    },
  ]

  return (
    <div className={cn(
      "fixed bottom-0 left-0 right-0 bg-background border-t border-border z-50",
      className
    )}>
      <div className="flex items-center justify-around py-2">
        {navigationItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path || 
                          (item.path !== '/' && location.pathname.startsWith(item.path)) ||
                          (item.path === '/' && location.pathname === '/room')
          
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "flex flex-col items-center justify-center py-2 px-4 rounded-lg transition-colors w-[30%]",
                isActive
                  ? "text-secondary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <Icon className="h-5 w-5 mb-1" strokeWidth={1} absoluteStrokeWidth={true}/>
              <span className="text-xs font-semibold">{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
} 