import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { loadUserPreferences } from '@/lib/storage';
import type { InitOptions } from 'i18next';

import enTranslations from './locales/en.json';
import itTranslations from './locales/it.json';

const resources = {
  en: {
    translation: enTranslations,
  },
  it: {
    translation: itTranslations,
  },
};

// Custom language detector that uses our storage
const storageDetector = {
  name: 'storage',
  lookup: async () => {
    try {
      const preferences = await loadUserPreferences();
      return preferences.language;
    } catch (error) {
      console.error('Error loading language from storage:', error);
      return undefined;
    }
  },
  cacheUserLanguage: () => {} // No-op as we handle caching ourselves
};

const initOptions: InitOptions = {
  resources,
  fallbackLng: 'en',
  supportedLngs: ['en', 'it'],
  
  // Custom detection configuration
  detection: {
    order: ['storage', 'navigator'],
    caches: [], // Disable browser caching as we use our own storage
  },

  interpolation: {
    escapeValue: false, // React already escapes by default
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init(initOptions);

// Register our custom detector
i18n.services.languageDetector.addDetector(storageDetector);

export default i18n; 