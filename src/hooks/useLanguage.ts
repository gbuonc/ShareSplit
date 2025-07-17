import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { loadUserPreferences, saveUserPreferences } from '@/lib/storage';

export function useLanguage() {
  const { i18n } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);

  // Load language from storage on mount
  useEffect(() => {
    const loadLanguage = async () => {
      try {
        const preferences = await loadUserPreferences();
        if (preferences.language) {
          await i18n.changeLanguage(preferences.language);
        }
      } catch (error) {
        console.error('Error loading language preference:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadLanguage();
  }, [i18n]);

  // Function to change language
  const setLanguage = useCallback(async (language: string) => {
    try {
      await i18n.changeLanguage(language);
      await saveUserPreferences({ language });
    } catch (error) {
      console.error('Error saving language preference:', error);
    }
  }, [i18n]);

  // Get supported languages, filtering out 'cimode' and handling undefined/false case
  const supportedLanguages = i18n.options.supportedLngs 
    ? i18n.options.supportedLngs.filter((lng: string) => lng !== 'cimode')
    : [];

  return {
    currentLanguage: i18n.language,
    setLanguage,
    isLoading,
    supportedLanguages
  };
} 