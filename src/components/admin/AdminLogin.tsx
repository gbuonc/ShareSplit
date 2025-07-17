import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { handleNavigation } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'

export default function AdminLogin() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const { error } = isSignUp 
        ? await signUp(email, password)
        : await signIn(email, password)

      if (error) {
        setError(error.message)
      } else {
        handleNavigation('/admin', navigate)
      }
    } catch {
      setError(t('auth.errors.unexpected'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <Card className="relative">
          <CardHeader className="text-center pt-8">
            {/* Circular Logo Placeholder */}
            <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center absolute left-1/2 -translate-x-1/2 -top-10 margin-y-12">
              <span className="text-primary-foreground font-bold text-2xl">S</span>
            </div>
            <CardTitle className="text-2xl">
              {t(isSignUp ? 'auth.signUp' : 'auth.signIn')}
            </CardTitle>
            <CardDescription>
              {t(isSignUp ? 'auth.signUpDescription' : 'auth.signInDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('common.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">{t('common.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  required
                />
              </div>

              {error && (
                <div className="text-sm text-destructive text-center">
                  {error}
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full"
                disabled={loading}
              >
                {loading 
                  ? t('common.loading')
                  : t(isSignUp ? 'auth.signUp' : 'auth.signIn')}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsSignUp(!isSignUp)}
              >
                {t(isSignUp ? 'auth.alreadyHaveAccount' : 'auth.dontHaveAccount')}
              </Button>
            </div>

            <div className="mt-4 text-center">
              <Link 
                to="/" 
                className="text-sm text-muted-foreground hover:underline inline-flex items-center gap-1"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('common.backToHome')}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
} 