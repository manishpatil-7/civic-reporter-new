import { motion } from 'framer-motion';
import { Inbox } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fadeUpItem, buttonFeedback } from '../utils/motion';

/**
 * Standardized empty state card with Civic Clarity styling and subtle motion.
 */
const EmptyState = ({
  icon: Icon = Inbox,
  heading = 'No results found',
  message = 'Try adjusting your filters or search terms.',
  ctaText,
  ctaAction,
  ctaHref,
}) => {
  const isInternal = typeof ctaHref === 'string' && ctaHref.startsWith('/');
  const buttonClass =
    'civic-btn inline-flex items-center justify-center min-h-[40px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm rounded-lg shadow-xs focus-visible:outline-none';

  return (
    <motion.div
      variants={fadeUpItem}
      initial="initial"
      animate="animate"
      className="p-6 sm:p-8 max-w-md mx-auto text-center border border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center bg-white shadow-xs"
    >
      <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center justify-center mb-4 text-emerald-700">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base sm:text-lg font-bold mb-1.5 tracking-tight text-gray-900">
        {heading}
      </h3>
      <p className="text-xs sm:text-sm text-gray-500 max-w-xs mx-auto mb-5 leading-relaxed">
        {message}
      </p>

      {ctaText &&
        (ctaHref ? (
          isInternal ? (
            <Link to={ctaHref} className={buttonClass}>
              {ctaText}
            </Link>
          ) : (
            <a href={ctaHref} className={buttonClass}>
              {ctaText}
            </a>
          )
        ) : ctaAction ? (
          <motion.button
            type="button"
            onClick={ctaAction}
            {...buttonFeedback}
            className={buttonClass}
          >
            {ctaText}
          </motion.button>
        ) : null)}
    </motion.div>
  );
};

export default EmptyState;
