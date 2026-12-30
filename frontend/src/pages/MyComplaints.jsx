import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LanguageContext';
import { getComplaintsByUser } from '../services/api';
import { getLocalizedStatus } from '../utils/departments';
import ComplaintCard from '../components/ComplaintCard';
import EmptyState from '../components/EmptyState';
import {
  SkeletonBlock,
  StatsGridSkeleton,
  ComplaintListSkeleton,
} from '../components/Skeletons';
import {
  pageTransition,
  staggerContainer,
  fadeUpItem,
  tabPanelTransition,
  CIVIC_EASE,
} from '../utils/motion';
import { Inbox, Search, SearchX, PlusCircle } from 'lucide-react';

const STATUS_TABS = ['All', 'Pending', 'In Progress', 'Resolved'];

const MyComplaints = () => {
  const { user, userData } = useAuth();
  const { t } = useTranslation();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    let active = true;
    const fetchMyComplaints = async () => {
      if (!user) return;
      try {
        const res = await getComplaintsByUser(user.uid);
        if (active) setComplaints(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error('Error fetching my complaints:', err);
        if (active) setError(t('myComplaints.loadError', 'Failed to load your complaints. Please try again.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchMyComplaints();
    return () => {
      active = false;
    };
  }, [user]);

  const filteredComplaints = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!query) return true;
      const cid = String(c.id || c._id || '').toLowerCase();
      const type = String(c.problemType || '').toLowerCase();
      const addr = String(c.locationAddress || '').toLowerCase();
      return cid.includes(query) || type.includes(query) || addr.includes(query);
    });
  }, [complaints, searchTerm, statusFilter]);

  const totalCount = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const progressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      <div className="civic-container">
        {/* ── PAGE HEADER ───────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pt-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-brand-600)] mb-1">
              {t('myComplaints.registryLabel', 'Citizen Grievance Registry')}
            </p>
            <h1
              className="font-display font-bold tracking-[-0.02em] text-[var(--color-text)]"
              style={{ fontSize: 'var(--text-h1)' }}
            >
              {t('myComplaints.title', 'My Complaints')}
            </h1>
            <p className="text-sm mt-1 text-[var(--color-text-muted)]">
              {t('myComplaints.subtitle', 'Track issues reported by {name}.').replace(
                '{name}',
                userData?.name || t('myComplaints.yourAccount', 'your account')
              )}
            </p>
          </div>

          <Link
            to="/submit"
            className="civic-btn self-start sm:self-auto inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] text-white text-xs sm:text-sm font-semibold shadow-xs"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>{t('myComplaints.reportNew', 'Report New Issue')}</span>
          </Link>
        </div>

        {/* ── KPI STRIP ─────────────────────────── */}
        {loading && complaints.length === 0 ? (
          <StatsGridSkeleton count={4} className="mb-6" />
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6"
          >
            {[
              { label: t('myComplaints.totalFiled', 'Total Filed'), value: totalCount,    color: 'var(--color-text)' },
              { label: t('statuses.pending', 'Pending'),            value: pendingCount,  color: 'var(--color-warning)' },
              { label: t('statuses.inProgress', 'In Progress'),     value: progressCount, color: 'var(--color-info)' },
              { label: t('statuses.resolved', 'Resolved'),          value: resolvedCount, color: 'var(--color-success)' },
            ].map((s) => (
              <motion.div
                key={s.label}
                variants={fadeUpItem}
                className="p-4 rounded-xl border border-[var(--color-border)] bg-white shadow-xs"
              >
                <div className="kpi-value tabular-nums" style={{ color: s.color }}>
                  {s.value}
                </div>
                <div className="kpi-label mt-1">{s.label}</div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* ── COMPACT SEARCH & STATUS TOOLBAR ──── */}
        {!loading && complaints.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 bg-white p-3 rounded-xl border border-[var(--color-border)] shadow-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-subtle)] pointer-events-none" />
              <input
                type="text"
                aria-label={t('myComplaints.searchPlaceholder', 'Search complaints')}
                className="civic-input w-full pl-9 pr-3 py-2 text-sm rounded-lg"
                placeholder={t('myComplaints.searchPlaceholder', 'Search by case ID, issue type, or location...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {STATUS_TABS.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                      active
                        ? 'text-white'
                        : 'text-[var(--color-text-muted)] hover:bg-gray-100'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mycomplaints-status-pill"
                        transition={{ duration: 0.18, ease: CIVIC_EASE }}
                        className="absolute inset-0 rounded-lg bg-[var(--color-brand-700)]"
                      />
                    )}
                    <span className="relative z-10">{getLocalizedStatus(status, t)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── CONTENT ───────────────────────────── */}
        {loading && complaints.length === 0 ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-14 w-full rounded-xl" />
            <ComplaintListSkeleton
              count={3}
              gridClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
            />
          </div>
        ) : error ? (
          <div className="p-5 rounded-xl border border-[#F5A09B] bg-[var(--color-danger-soft)] text-sm text-[var(--color-danger)]">
            {error}
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={Inbox}
            heading={t('myComplaints.emptyTitle', 'No complaints yet')}
            message={t('myComplaints.emptyMsg', "You haven't reported any civic issues yet. File your first complaint to track progress.")}
            ctaText={t('myComplaints.emptyCta', 'Report Issue')}
            ctaHref="/submit"
          />
        ) : filteredComplaints.length === 0 ? (
          <EmptyState
            icon={SearchX}
            heading={t('myComplaints.noMatchTitle', 'No matches found')}
            message={
              searchTerm
                ? t('myComplaints.noMatchSearch', 'No complaints match "{query}" under the {status} filter.')
                    .replace('{query}', searchTerm)
                    .replace('{status}', getLocalizedStatus(statusFilter, t))
                : t('myComplaints.noMatchStatus', 'You have no complaints marked "{status}".').replace(
                    '{status}',
                    getLocalizedStatus(statusFilter, t)
                  )
            }
            ctaText={t('myComplaints.clearFilters', 'Clear filters')}
            ctaAction={() => {
              setSearchTerm('');
              setStatusFilter('All');
            }}
          />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={statusFilter}
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4"
            >
              {filteredComplaints.map((complaint) => (
                <ComplaintCard
                  key={complaint.id || complaint._id}
                  complaint={complaint}
                  showStepLabel
                />
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </motion.div>
  );
};

export default MyComplaints;
