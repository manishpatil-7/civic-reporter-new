import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, MapPin } from 'lucide-react';
import { getAuthorityStats, getAuthorityComplaints } from '../../services/authorityApi';
import Badge from '../../components/Badge';
import FadeImage from '../../components/FadeImage';
import EmptyState from '../../components/EmptyState';
import { StatsGridSkeleton, ComplaintListSkeleton } from '../../components/Skeletons';
import { pageTransition, cardHover } from '../../utils/motion';

const AuthorityDashboard = () => {
  const [stats, setStats] = useState({ total: 0, open: 0, inProgress: 0, resolved: 0 });
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('');
  const [authFilter, setAuthFilter] = useState('');
  const navigate = useNavigate();

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const fetchDashboard = async () => {
      if (hasLoadedRef.current) setRefreshing(true);
      try {
        const [statsRes, compRes] = await Promise.all([
          getAuthorityStats(),
          getAuthorityComplaints(filter, authFilter),
        ]);
        if (!active) return;
        hasLoadedRef.current = true;
        setStats(statsRes.data);
        setComplaints(Array.isArray(compRes.data) ? compRes.data : []);
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.removeItem('authorityToken');
          navigate('/authority/login');
        }
        console.error(err);
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    fetchDashboard();
    return () => {
      active = false;
    };
  }, [filter, authFilter, navigate]);

  const isInitialLoad = loading && complaints.length === 0;

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      <div className="civic-container">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pt-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-brand-600)] mb-1">
              Municipal Operations Desk
            </p>
            <h1
              className="font-display font-bold tracking-[-0.02em] text-gray-900"
              style={{ fontSize: 'var(--text-h1)' }}
            >
              Authority Dashboard
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('authorityToken');
              navigate('/authority/login');
            }}
            className="self-start sm:self-auto inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>

        {/* KPI Cards */}
        {isInitialLoad ? (
          <StatsGridSkeleton count={4} className="mb-6" />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
            {[
              { label: 'Total Complaints', value: stats.total,      color: 'text-gray-900' },
              { label: 'Open',             value: stats.open,       color: 'text-amber-700' },
              { label: 'In Progress',      value: stats.inProgress, color: 'text-sky-700' },
              { label: 'Resolved',         value: stats.resolved,   color: 'text-emerald-700' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-4 rounded-xl border bg-white border-[var(--color-border)] shadow-xs"
              >
                <p className={`kpi-value tabular-nums ${stat.color}`}>{stat.value}</p>
                <p className="kpi-label mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6 p-3 rounded-xl border border-[var(--color-border)] bg-white shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {['', 'Pending', 'In Progress', 'Resolved', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((f) => (
              <button
                key={f || 'all'}
                type="button"
                onClick={() => setFilter(f)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  filter === f
                    ? 'bg-[var(--color-brand-700)] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                }`}
              >
                {f === '' ? 'All Status' : f.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:border-l lg:border-gray-200 lg:pl-3">
            {[
              { id: '', label: 'All Authorities' },
              { id: 'municipal_corporation', label: 'Municipal Corp' },
              { id: 'municipal_council', label: 'Municipal Council' },
              { id: 'gram_panchayat', label: 'Gram Panchayat' },
            ].map((a) => (
              <button
                key={a.id || 'all-auth'}
                type="button"
                onClick={() => setAuthFilter(a.id)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  authFilter === a.id
                    ? 'bg-[var(--color-brand-700)] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        {/* Complaint Cards Grid */}
        {isInitialLoad ? (
          <ComplaintListSkeleton count={6} gridClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" />
        ) : complaints.length === 0 ? (
          <EmptyState
            heading="No complaints assigned"
            message="No complaints match the current status or jurisdiction filter."
            ctaText={filter || authFilter ? 'Reset filters' : undefined}
            ctaAction={
              filter || authFilter
                ? () => {
                    setFilter('');
                    setAuthFilter('');
                  }
                : undefined
            }
          />
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 transition-opacity duration-200 ${
              refreshing ? 'opacity-70' : 'opacity-100'
            }`}
          >
            {complaints.map((c) => (
              <motion.div
                key={c._id}
                whileHover={cardHover}
                className="border border-[var(--color-border)] bg-white rounded-xl overflow-hidden flex flex-col shadow-xs hover:border-[#B4D8CA] transition-colors"
              >
                <div className="aspect-[16/10] w-full bg-gray-100 overflow-hidden">
                  <FadeImage
                    src={c.imageUrl}
                    alt={c.problemType}
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h3 className="font-display font-bold text-sm sm:text-base leading-snug text-gray-900 capitalize min-w-0">
                      {c.problemType}
                    </h3>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge>{c.status}</Badge>
                      <Badge>{c.authorityType?.replace('_', ' ') || 'Unknown'}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-4 flex-1 flex items-start gap-1.5 line-clamp-2">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gray-400" />
                    <span>{c.location?.address || `${c.area || ''}, ${c.city || ''}`}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/authority/complaints/${c._id}`)}
                    className="w-full min-h-[38px] py-2 px-3 rounded-lg bg-[var(--color-brand-050)] hover:bg-[var(--color-brand-700)] text-[var(--color-brand-800)] hover:text-white border border-[#D4ECE1] transition-colors text-xs font-semibold cursor-pointer"
                  >
                    View &amp; Update Status
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default AuthorityDashboard;
