import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { Header } from '@/components/ui/header'
import SwirlingEffectSpinner from '../ui/spinner'

export default function AdminLayout() {
  const { t } = useTranslation()
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && !user) {
      navigate('/admin/login')
    }
  }, [user, loading, navigate])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
        <SwirlingEffectSpinner className="h-16 w-16 mb-4" />
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen">
      <Header showAdminActions={true} />
      
      <main className="container mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
} 