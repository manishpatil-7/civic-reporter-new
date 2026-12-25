import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, ThumbsUp, Plus, X, MapPin, Clock,
  TrendingUp, Shield, ChevronDown, ChevronUp, Sparkles,
  CheckCircle2, Users
} from 'lucide-react';
import { upvoteComplaint } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { modalBackdropMotion, modalDialogMotion, accordionMotion } from '../utils/motion';
import FadeImage from './FadeImage';
import toast from 'react-hot-toast';

const DuplicateModal = ({
  isOpen,
  onClose,
  similarComplaints = [],
  onSubmitAnyway,
  isSubmitting = false,
}) => {
  const { userData } = useAuth();
  const [expandedId, setExpandedId] = useState(null);
  const [upvotingId, setUpvotingId] = useState(null);
  const [upvotedIds, setUpvotedIds] = useState(new Set());
  const [localComplaints, setLocalComplaints] = useState(similarComplaints);

  useEffect(() => {
    setLocalComplaints(similarComplaints);
  }, [similarComplaints]);

  const handleUpvote = async (complaintId) => {
    if (!userData?.uid) {
      toast.error('Please log in to upvote complaints');
      return;
    }

    setUpvotingId(complaintId);
    try {
      const res = await upvoteComplaint(complaintId);
      const updated = res.data;

      setLocalComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId ? { ...c, upvotes: updated.upvotes, upvotedBy: updated.upvotedBy || [] } : c
        )
      );

      const alreadyUpvoted = upvotedIds.has(complaintId);
      if (alreadyUpvoted) {
        setUpvotedIds((prev) => {
          const next = new Set(prev);
          next.delete(complaintId);
          return next;
        });
        toast('Vote removed');
      } else {
        setUpvotedIds((prev) => new Set(prev).add(complaintId));
        toast.success('Thanks for supporting this issue!', { duration: 3000 });
      }
    } catch {
      toast.error('Failed to upvote. Please try again.');
    } finally {
      setUpvotingId(null);
    }
  };

  const hasUserUpvoted = (complaint) =>
    upvotedIds.has(complaint.id) || (complaint.upvotedBy || []).includes(userData?.uid);

  const getSimilarityColor = (percent) => {
    if (percent >= 95) return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' };
    if (percent >= 90) return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700' };
    return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' };
  };

  const getTimeAgo = (dateString) => {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    return 'Just now';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
          <motion.div
            variants={modalBackdropMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            variants={modalDialogMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden z-10"
          >
            {/* Header */}
            <div className="relative p-5 sm:px-7 sm:pt-7 sm:pb-5 border-b border-gray-100 bg-gray-50/70">
              <button
                type="button"
                onClick={onClose}
                className="civic-btn absolute top-4 right-4 w-9 h-9 rounded-full bg-white hover:bg-gray-100 border border-gray-200 flex items-center justify-center cursor-pointer"
                aria-label="Close duplicate modal"
              >
                <X className="w-4 h-4 text-gray-600" />
              </button>

              <div className="flex items-start gap-3.5 pr-10">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-heading font-bold text-gray-900">
                    Similar Issues Found
                  </h2>
                  <p className="text-gray-600 text-xs sm:text-sm leading-relaxed mt-0.5">
                    AI found <span className="text-amber-700 font-bold">{localComplaints.length}</span> similar report{localComplaints.length !== 1 ? 's' : ''}. Support an existing complaint to boost priority.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2.5 bg-blue-50 border border-blue-100 rounded-xl px-3.5 py-2.5">
                <Users className="w-4 h-4 text-blue-700 shrink-0" />
                <p className="text-xs text-blue-900">
                  <span className="font-semibold">Why upvote?</span> Upvoting elevates urgency for municipal officers without splitting attention.
                </p>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 sm:px-7 sm:py-5 space-y-3 custom-scrollbar">
              {localComplaints.map((complaint) => {
                const colors = getSimilarityColor(complaint.similarityPercent);
                const isExpanded = expandedId === complaint.id;
                const userUpvoted = hasUserUpvoted(complaint);
                const isUpvoting = upvotingId === complaint.id;

                return (
                  <div
                    key={complaint.id}
                    className={`rounded-xl border ${colors.border} ${colors.bg} overflow-hidden shadow-2xs`}
                  >
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${colors.text} bg-white border ${colors.border}`}>
                              <Sparkles className="w-3 h-3" />
                              {complaint.similarityPercent}% Match
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-gray-700 bg-white border border-gray-200 capitalize">
                              {complaint.problemType}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-gray-600 bg-white border border-gray-200">
                              {complaint.status}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-gray-800 leading-relaxed line-clamp-2">
                            {complaint.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[11px] text-gray-600 font-medium">
                            {complaint.city && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {complaint.area ? `${complaint.area}, ` : ''}
                                {complaint.city}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {getTimeAgo(complaint.createdAt)}
                            </span>
                            <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                              <TrendingUp className="w-3 h-3" />
                              {complaint.upvotes} upvotes
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleUpvote(complaint.id)}
                          disabled={isUpvoting}
                          className={`civic-btn flex flex-col items-center justify-center gap-1 px-3 py-2.5 rounded-xl font-bold text-xs shrink-0 min-w-[64px] cursor-pointer ${
                            userUpvoted
                              ? 'bg-emerald-700 border border-emerald-700 text-white'
                              : 'bg-white border border-gray-200 text-gray-600 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
                          }`}
                        >
                          {isUpvoting ? (
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : userUpvoted ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <ThumbsUp className="w-4 h-4" />
                          )}
                          <span>{complaint.upvotes}</span>
                        </button>
                      </div>

                      {complaint.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : complaint.id)}
                          className="flex items-center gap-1 text-xs text-gray-600 hover:text-gray-900 mt-2.5 font-medium cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {isExpanded ? 'Hide evidence image' : 'View evidence image'}
                        </button>
                      )}
                    </div>

                    <AnimatePresence>
                      {isExpanded && complaint.imageUrl && (
                        <motion.div
                          variants={accordionMotion}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          className="overflow-hidden border-t border-gray-200/70 bg-white"
                        >
                          <div className="p-3.5">
                            <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-gray-100">
                              <FadeImage
                                src={complaint.imageUrl}
                                alt="Existing complaint evidence"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="p-4 sm:px-7 sm:py-5 border-t border-gray-100 bg-gray-50">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onSubmitAnyway}
                  disabled={isSubmitting}
                  className="civic-btn flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Submit Separate Report</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="civic-btn flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>{upvotedIds.size > 0 ? 'Done Supporting' : 'Close'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default DuplicateModal;
