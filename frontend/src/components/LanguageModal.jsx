import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Check, X, Sparkles } from 'lucide-react';
import { useTranslation } from '../context/LanguageContext';
import { modalBackdropMotion, modalDialogMotion } from '../utils/motion';

const LanguageModal = () => {
  const {
    showLanguageModal,
    setShowLanguageModal,
    currentLanguage,
    setLanguage,
    languages,
    t,
    currentLangObj,
  } = useTranslation();

  if (!showLanguageModal) return null;

  const handleSelectLanguage = (code) => setLanguage(code, true);

  const handleConfirm = () => {
    setLanguage(currentLanguage, true);
    setShowLanguageModal(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
        <motion.div
          variants={modalBackdropMotion}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={() => setShowLanguageModal(false)}
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
        />

        <motion.div
          variants={modalDialogMotion}
          initial="initial"
          animate="animate"
          exit="exit"
          className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 p-5 sm:p-8 z-10 my-6"
        >
          <button
            type="button"
            onClick={() => setShowLanguageModal(false)}
            className="civic-btn absolute top-4 right-4 p-2 rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
            aria-label="Close language modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-2 pr-8">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                CivicTech Language Selector
              </span>
              <h2 className="text-lg sm:text-2xl font-heading font-bold text-gray-900 leading-tight">
                {t('modal.title', 'Choose Your Preferred Language')}
              </h2>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-gray-500 mb-5 mt-1">
            {t(
              'modal.subtitle',
              'Select your preferred regional language to use the Civic Reporter portal.'
            )}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto pr-1 py-1 custom-scrollbar">
            {languages.map((lang) => {
              const isSelected = currentLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleSelectLanguage(lang.code)}
                  className={`civic-btn relative flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/15'
                      : 'bg-white border-gray-200 text-gray-700 hover:border-emerald-300 hover:bg-emerald-50/40'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-sm sm:text-base font-bold leading-tight truncate">
                      {lang.nativeName}
                    </div>
                    <div className="text-[11px] text-gray-400 font-medium truncate mt-0.5">
                      {lang.name}
                    </div>
                  </div>

                  {isSelected ? (
                    <div className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </div>
                  ) : (
                    <div className="w-4 h-4 rounded-full border border-gray-300 shrink-0 opacity-50" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 mt-6 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => {
                setLanguage('en', true);
                setShowLanguageModal(false);
              }}
              className="w-full sm:w-auto px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
            >
              {t('modal.dismiss', 'Keep English')}
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              className="civic-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-xl shadow-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {t('modal.continue', 'Continue with')} {currentLangObj?.nativeName || 'Selected'}
              </span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default LanguageModal;
