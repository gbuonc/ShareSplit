import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Header } from '@/components/ui/header'
import LoadingView from '../ui/loading-view'

export default function AdminLayout() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && !user) {
      navigate('/admin/login')
    }
  }, [user, loading, navigate])

  if (loading) {
    return (
      <LoadingView />
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-full">
      <Header showAdminActions={true} />
      <main className="container mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
} 