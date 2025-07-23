import { Home } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/empty-state'

export default function NewHomePage() {
  const { t } = useTranslation()

  const handleGetStarted = () => {
    console.log('Get Started clicked')
    // Add your action here
  }

  return (
    <div className="h-full flex items-center justify-center">
      <EmptyState
        icon={Home}
        title={t('newPages.home.title')}
        description={t('newPages.home.description')}
        actionLabel={t('newPages.home.action')}
        onAction={handleGetStarted}
      />
    </div>
  )
} 