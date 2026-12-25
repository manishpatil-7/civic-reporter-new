import { motion, AnimatePresence } from 'framer-motion';
import { ScanSearch, Sparkles } from 'lucide-react';
import { useState, useEffect } from 'react';
import { CIVIC_EASE } from '../utils/motion';

const aiSteps = [
  'Analyzing image...',
  'Detecting issue...',
  'Evaluating severity...',
  'Generating complaint...',
];

/**
 * Civic Clarity AI & process loader aligned with emerald/white visual language.
 */
const Loader = ({ text, compact = false }) => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (text) return;
    const interval = setInterval(() => {
      setStepIndex((prev) => (prev + 1 < aiSteps.length ? prev + 1 : prev));
    }, 2000);
    return () => clearInterval(interval);
  }, [text]);

  const displayText = text || aiSteps[stepIndex];

  return (
    <div
      className={`flex flex-col items-center justify-center ${
        compact ? 'p-4 space-y-4' : 'p-6 sm:p-8 space-y-6'
      }`}
    >
      <div
        className={`relative flex items-center justify-center ${
          compact ? 'w-16 h-16' : 'w-24 h-24'
        }`}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 7, ease: 'linear' }}
          className="absolute inset-0 rounded-full border border-dashed border-emerald-300"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }}
          className="absolute inset-1.5 rounded-full border-2 border-t-emerald-700 border-r-emerald-200 border-b-emerald-600/30 border-l-transparent"
        />
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center relative z-10">
          <ScanSearch className="w-6 h-6 text-emerald-700" aria-hidden="true" />
        </div>
      </div>

      <div className="flex flex-col items-center space-y-1.5 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={displayText}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: CIVIC_EASE }}
            className="flex items-center gap-2 text-base sm:text-lg font-display font-semibold text-gray-900"
          >
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{displayText}</span>
          </motion.div>
        </AnimatePresence>

        <p className="text-[11px] text-gray-400 font-mono tracking-widest uppercase">
          Processing request
        </p>
      </div>
    </div>
  );
};

export default Loader;
