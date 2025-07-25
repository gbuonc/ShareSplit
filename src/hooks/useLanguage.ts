import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { PreferencesContext } from '@/contexts/preferences';

export function useLanguage() {
  const context = useContext(PreferencesContext);
  const { i18n } = useTranslation();
  
  if (context === undefined) {
    throw new Error('useLanguage must be used within a PreferencesProvider');
  }

  // Get supported languages, filtering out 'cimode' and handling undefined/false case
  const supportedLanguages = i18n.options.supportedLngs 
    ? i18n.options.supportedLngs.filter((lng: string) => lng !== 'cimode')
    : [];

  return {
    currentLanguage: context.currentLanguage,
    setLanguage: context.setLanguage,
    isLoading: context.loading,
    supportedLanguages
  };
} 