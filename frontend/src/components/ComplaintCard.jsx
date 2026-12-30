import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ThumbsUp, MapPin, Clock, ExternalLink, ImageOff } from 'lucide-react';
import StatusTracker from './StatusTracker';
import FadeImage from './FadeImage';
import { useTranslation } from '../context/LanguageContext';
import { getLocalizedProblemType, getLocalizedStatus, getLocalizedSeverity } from '../utils/departments';
import { CIVIC_EASE, TIMINGS } from '../utils/motion';

const statusTag = (status) => {
  const map = {
    Pending: 'tag tag-pending',
    'In Progress': 'tag tag-progress',
    Resolved: 'tag tag-resolved',
    Escalated: 'tag tag-critical',
  };
  return map[status] || 'tag tag-pending';
};

const priorityTag = (severity) => {
  const map = { High: 'tag tag-high', Medium: 'tag tag-medium', Low: 'tag tag-low' };
  return map[severity] || 'tag tag-medium';
};

const ComplaintCard = ({ complaint, showStepLabel = false }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const localizedProblem = getLocalizedProblemType(complaint.problemType, t) || complaint.problemType;
  const localizedStatus = getLocalizedStatus(complaint.status || 'Pending', t);
  const localizedSeverity = getLocalizedSeverity(complaint.severity || 'Medium', t);

  const displayAddress =
    complaint.locationAddress ||
    complaint.location?.address ||
    (complaint.location && Array.isArray(complaint.location)
      ? `${complaint.location[0]?.toFixed?.(2) || 'N/A'}, ${complaint.location[1]?.toFixed?.(2) || 'N/A'}`
      : 'Location recorded');

  const cardId = complaint.id || complaint._id;

  const fallbackPlaceholder = (
    <div
      className="w-full h-full flex items-center justify-center text-center flex-col gap-1.5 px-4"
      style={{ background: 'var(--color-surface-muted)' }}
    >
      <div className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-2xs">
        <ImageOff className="w-4 h-4" style={{ color: 'var(--color-text-subtle)' }} />
      </div>
      <span className="text-xs font-medium line-clamp-1" style={{ color: 'var(--color-text-muted)' }}>
        {localizedProblem || t('submit.unclassified', 'Civic Issue')}
      </span>
    </div>
  );

  return (
    <motion.article
      onClick={() => navigate(`/details/${cardId}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/details/${cardId}`);
        }
      }}
      role="button"
      tabIndex={0}
      whileHover={{ y: -2, transition: { duration: TIMINGS.card, ease: CIVIC_EASE } }}
      className="relative group cursor-pointer h-full focus:outline-none rounded-xl"
    >
      <div
        className="relative h-full overflow-hidden rounded-xl border transition-all duration-200 flex flex-col bg-white group-hover:border-emerald-300/90 group-hover:shadow-md"
        style={{
          borderColor: 'var(--color-border)',
          boxShadow: 'var(--shadow-xs)',
          transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
        }}
      >
        {/* Fixed 16:10 image container prevents stretched or distorted aspect ratios */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100 shrink-0">
          <FadeImage
            src={complaint.imageUrl}
            alt={`Civic issue: ${complaint.problemType}`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            fallback={fallbackPlaceholder}
          />

          {/* Top-right status badge */}
          <div className="absolute top-2.5 right-2.5 flex gap-1.5 z-10">
            <span className={statusTag(complaint.status)}>
              {localizedStatus}
            </span>
          </div>

          {/* Subtle view indicator on hover */}
          <div className="absolute bottom-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
            <div className="bg-white/95 backdrop-blur-xs rounded-full p-1.5 shadow-sm border border-gray-200">
              <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--color-brand-700)' }} />
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 flex flex-col flex-1 gap-2.5">
          {/* Title + Severity */}
          <div className="flex items-start justify-between gap-2.5">
            <h3 className="text-sm font-display font-bold leading-snug truncate capitalize min-w-0" style={{ color: 'var(--color-text)' }}>
              {localizedProblem}
            </h3>
            <span className={`${priorityTag(complaint.severity)} shrink-0`}>
              {localizedSeverity}
            </span>
          </div>

          {/* Status Progress */}
          <StatusTracker status={complaint.status} compact showLabel={showStepLabel} />

          {/* Footer — location + date + upvote pill */}
          <div className="mt-auto pt-2.5 flex items-center justify-between gap-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-2.5 text-xs min-w-0 flex-1" style={{ color: 'var(--color-text-subtle)' }}>
              <span className="flex items-center gap-1 min-w-0 flex-1">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-700/80" />
                <span className="truncate">{displayAddress}</span>
              </span>
              <span className="flex items-center gap-1 shrink-0 tabular-nums">
                <Clock className="w-3 h-3 shrink-0" />
                {new Date(complaint.createdAt).toLocaleDateString()}
              </span>
            </div>

            <div
              className="flex items-center gap-1 px-2 py-1 rounded-md border transition-colors duration-150 group-hover:border-emerald-300 group-hover:bg-emerald-50 shrink-0"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}
            >
              <ThumbsUp className="w-3 h-3" style={{ color: 'var(--color-brand-700)' }} />
              <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--color-text)' }}>
                {complaint.upvotes || 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
};

export default ComplaintCard;
