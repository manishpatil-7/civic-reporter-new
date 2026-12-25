import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SUPPORTED_LANGUAGES, translations } from '../translations';

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [currentLanguage, setCurrentLanguageState] = useState(() => {
    const saved = localStorage.getItem('civic_reporter_lang');
    return saved && translations[saved] ? saved : 'en';
  });

  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [hasChosenLanguage, setHasChosenLanguage] = useState(true);

  const currentLangObj = SUPPORTED_LANGUAGES.find(l => l.code === currentLanguage) || SUPPORTED_LANGUAGES[0];
  const isRTL = currentLangObj.dir === 'rtl';

  useEffect(() => {
    document.documentElement.lang = currentLanguage;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    localStorage.setItem('civic_reporter_lang', currentLanguage);
  }, [currentLanguage, isRTL]);

  const setLanguage = useCallback((code) => {
    if (translations[code]) {
      setCurrentLanguageState(code);
      localStorage.setItem('civic_reporter_lang', code);
      localStorage.setItem('civic_reporter_lang_selected', 'true');
      setHasChosenLanguage(true);
    }
  }, []);

  const changeLanguage = setLanguage;

  /**
   * Helper function to translate a key using dot notation (e.g. 'hero.titlePart1')
   */
  const t = useCallback((keyPath, fallback = '') => {
    if (!keyPath) return fallback;

    const resolveKey = (obj, path) => {
      return path.split('.').reduce((prev, curr) => {
        return prev && prev[curr] !== undefined ? prev[curr] : undefined;
      }, obj);
    };

    // 1. Try current language
    const currentDict = translations[currentLanguage];
    let val = resolveKey(currentDict, keyPath);
    if (val !== undefined) return val;

    // 2. Fall back to English
    const enDict = translations.en;
    val = resolveKey(enDict, keyPath);
    if (val !== undefined) return val;

    // 3. Fall back to supplied fallback or raw key
    return fallback || keyPath;
  }, [currentLanguage]);

  return (
    <LanguageContext.Provider
      value={{
        language: currentLanguage,
        currentLanguage,
        setLanguage,
        changeLanguage,
        t,
        languages: SUPPORTED_LANGUAGES,
        currentLangObj,
        isRTL,
        showLanguageModal,
        setShowLanguageModal,
        hasChosenLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
};
