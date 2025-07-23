import { Shield } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/empty-state'

export default function NewAdminPage() {
  const { t } = useTranslation()

  const handleCreateRoom = () => {
    console.log('Create Room clicked')
    // Add your action here
  }

  return (
    <div className="h-full flex items-center justify-center">
      <EmptyState
        icon={Shield}
        title={t('newPages.admin.title')}
        description={t('newPages.admin.description')}
        actionLabel={t('newPages.admin.action')}
        onAction={handleCreateRoom}
      />
    </div>
  )
} 