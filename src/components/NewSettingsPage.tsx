import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { UserProfile } from '@/components/ui/user-profile'
import { LanguageSelector } from '@/components/ui/language-selector'
import { ThemeSwitcher } from '@/components/ui/theme-switcher'
import AdminLogin from '@/components/admin/AdminLogin'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Globe, Sun } from 'lucide-react'

export default function NewSettingsPage() {
  const { t } = useTranslation()
  const [showLoginModal, setShowLoginModal] = useState(false)

  const handleLoginClick = () => {
    setShowLoginModal(true)
  }

  const handleSignupClick = () => {
    setShowLoginModal(true)
  }

  return (
    <div className="min-h-full pb-6">
      {/* User Profile Section */}
      <UserProfile 
        onLoginClick={handleLoginClick}
        onSignupClick={handleSignupClick}
      />

      {/* Settings List */}
      <div className="px-4 py-6 space-y-6">
        {/* Preferences Section */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold px-1">
            {t('settings.preferences')}
          </h2>
          
          <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Language Setting */}
            <div className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                  <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    {t('settings.language')}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t('settings.languageDescription')}
                  </p>
                </div>
              </div>
              <LanguageSelector className="w-32" />
            </div>

            <Separator className="mx-4" />

            {/* Theme Setting */}
            <div className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                  <Sun className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    {t('settings.theme')}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t('settings.themeDescription')}
                  </p>
                </div>
              </div>
              <ThemeSwitcher />
            </div>
          </div>
        </div>

        {/* About Section */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 px-1">
            {t('settings.about')}
          </h2>
          
          <div className="bg-card rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* App Version */}
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">S</span>
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    ShareSplit
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Version 1.0.0
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Login Modal */}
      <Dialog open={showLoginModal} onOpenChange={setShowLoginModal}>
        <DialogContent className="p-0 mt-10 border-none">
          <AdminLogin onSuccess={() => setShowLoginModal(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
} 