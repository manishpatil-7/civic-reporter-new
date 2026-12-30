import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, useInView, animate, AnimatePresence } from 'framer-motion';
import { GoogleMap, InfoWindowF } from '@react-google-maps/api';
import { useCivicGoogleMaps } from '../config/googleMaps';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useTranslation } from '../context/LanguageContext';
import { getLocalizedProblemType, getLocalizedStatus, getLocalizedSeverity } from '../utils/departments';
import AdvancedMarker from '../components/AdvancedMarker';
import FallbackOsmMap from '../components/FallbackOsmMap';
import { getComplaints } from '../services/api';
import ComplaintCard from '../components/ComplaintCard';
import EmptyState from '../components/EmptyState';
import {
  StatsGridSkeleton,
  ComplaintListSkeleton,
  MapPanelSkeleton,
} from '../components/Skeletons';
import {
  pageTransition,
  fadeUpItem,
  staggerContainer,
  tabPanelTransition,
  CIVIC_EASE,
} from '../utils/motion';
import {
  Layers, Clock, CheckCircle2, AlertTriangle, Map as MapIcon,
  Zap, Construction, Trash2, Lightbulb, Droplets, ChevronRight,
  LayoutGrid, RefreshCw
} from 'lucide-react';

const mapContainerStyle = { width: '100%', height: '100%' };
const defaultCenter = { lat: 20.5937, lng: 78.9629 };

/* ── Department config ───────────────────────────────────────── */
const DEPT_CONFIG = [
  {
    id: 'road',
    labelKey: 'dashboard.roadsDept',
    shortKey: 'dashboard.roadsShort',
    label: 'Road & Infrastructure',
    shortLabel: 'Roads',
    icon: Construction,
    accent: '#B54708',
    bg: '#FEF6EE',
    border: '#F9DBAF',
    keys: ['pothole', 'road', 'road damage', 'crack', 'asphalt'],
  },
  {
    id: 'sanitation',
    labelKey: 'dashboard.sanitationDept',
    shortKey: 'dashboard.sanitationShort',
    label: 'Sanitation & Waste',
    shortLabel: 'Sanitation',
    icon: Trash2,
    accent: '#08745A',
    bg: '#E8F6F0',
    border: '#B8E5D2',
    keys: ['garbage', 'waste', 'sanitation', 'litter', 'dumping', 'trash'],
  },
  {
    id: 'electricity',
    labelKey: 'dashboard.electricityDept',
    shortKey: 'dashboard.electricityShort',
    label: 'Electricity & Lighting',
    shortLabel: 'Electricity',
    icon: Lightbulb,
    accent: '#7A3DB8',
    bg: '#F5F0FF',
    border: '#D9C5FA',
    keys: ['streetlight', 'street light', 'electricity', 'power', 'light', 'pole'],
  },
  {
    id: 'water',
    labelKey: 'dashboard.waterDept',
    shortKey: 'dashboard.waterShort',
    label: 'Water & Drainage',
    shortLabel: 'Water',
    icon: Droplets,
    accent: '#1570EF',
    bg: '#EFF8FF',
    border: '#B2DDFF',
    keys: ['water', 'drainage', 'flood', 'sewage', 'pipe', 'drain'],
  },
  {
    id: 'general',
    labelKey: 'dashboard.generalDept',
    shortKey: 'dashboard.generalShort',
    label: 'General Issues',
    shortLabel: 'General',
    icon: AlertTriangle,
    accent: '#344054',
    bg: '#F9FAFB',
    border: '#EAECF0',
    keys: [],
  },
];

function getDeptId(problemType = '', department = '') {
  const dept = (department || '').toLowerCase().trim();
  if (dept && !dept.includes('general')) {
    if (dept.includes('road') || dept.includes('infrastructure')) return 'road';
    if (dept.includes('sanitation') || dept.includes('waste')) return 'sanitation';
    if (dept.includes('electric') || dept.includes('light')) return 'electricity';
    if (dept.includes('water') || dept.includes('sewage') || dept.includes('drain')) return 'water';
  }
  const pt = (problemType || '').toLowerCase().trim();
  for (const cfg of DEPT_CONFIG) {
    if (cfg.id === 'general') continue;
    if (cfg.keys.some((k) => pt.includes(k))) return cfg.id;
  }
  return 'general';
}

const SEV_ORDER = { High: 3, Medium: 2, Low: 1 };

/* ── Animated counter ───────────────────────────────────────── */
const AnimatedCounter = ({ value, duration = 0.65 }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!isInView) return;
    const ctrl = animate(0, value, {
      duration,
      ease: CIVIC_EASE,
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => ctrl.stop();
  }, [isInView, value, duration]);
  return <span ref={ref}>{display}</span>;
};

/* ── KPI Card ───────────────────────────────────────────────── */
const KpiCard = ({ value, label, icon: Icon }) => (
  <motion.div
    variants={fadeUpItem}
    className="rounded-xl border border-[var(--color-border)] bg-white p-3.5 sm:p-4 flex flex-col min-[390px]:flex-row items-start min-[390px]:items-center gap-2 min-[390px]:gap-3 shadow-xs"
  >
    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 bg-[var(--color-brand-050)]">
      <Icon className="w-4 h-4 text-[var(--color-brand-700)]" />
    </div>
    <div className="min-w-0">
      <p className="kpi-value leading-none tabular-nums">
        <AnimatedCounter value={value} />
      </p>
      <p className="kpi-label mt-1 leading-tight">{label}</p>
    </div>
  </motion.div>
);

/* ── Department Section ─────────────────────────────────────── */
const DeptSection = ({ dept, complaints, t }) => {
  const cfg = DEPT_CONFIG.find((d) => d.id === dept) || DEPT_CONFIG[DEPT_CONFIG.length - 1];
  const Icon = cfg.icon;

  return (
    <motion.section
      variants={tabPanelTransition}
      initial="initial"
      animate="animate"
      exit="exit"
      className="mb-8 last:mb-0"
    >
      {/* Dept header */}
      <div
        className="flex items-center gap-3 mb-4 pb-3 border-b"
        style={{ borderColor: cfg.border }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
        >
          <Icon className="w-4 h-4" style={{ color: cfg.accent }} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--color-text)] truncate">
            {t(cfg.labelKey, cfg.label)}
          </h2>
        </div>
        <span
          className="text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums shrink-0"
          style={{ background: cfg.bg, color: cfg.accent, border: `1px solid ${cfg.border}` }}
        >
          {complaints.length} {complaints.length === 1 ? t('dashboard.issueUnit', 'issue') : t('dashboard.issuesUnit', 'issues')}
        </span>
      </div>

      {/* Cards grid — compact 3-col on desktop matching skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {complaints.map((c) => (
          <ComplaintCard key={c._id || c.id} complaint={c} />
        ))}
      </div>
    </motion.section>
  );
};

/* ── Main Dashboard ─────────────────────────────────────────── */
const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDept = searchParams.get('dept');

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeDept, setActiveDept] = useState(
    initialDept && DEPT_CONFIG.some((d) => d.id === initialDept) ? initialDept : 'all'
  );
  const [severityFilter, setSeverityFilter] = useState('All');
  const [mobileView, setMobileView] = useState('feed'); // 'feed' | 'map' (< lg)
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [mapInstance, setMapInstance] = useState(null);

  const { isLoaded, useFallback: useFallbackMap } = useCivicGoogleMaps();

  const handleRefreshDashboard = useCallback(() => {
    setRefreshing(true);
    getComplaints()
      .then((res) => setComplaints(Array.isArray(res.data) ? res.data : []))
      .catch(console.error)
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    getComplaints()
      .then((res) => {
        if (active) setComplaints(Array.isArray(res.data) ? res.data : []);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectDept = (deptId) => {
    setActiveDept(deptId);
    if (deptId === 'all') {
      searchParams.delete('dept');
    } else {
      searchParams.set('dept', deptId);
    }
    setSearchParams(searchParams, { replace: true });
  };

  /* ── Filter by severity before grouping/sorting ─────────────── */
  const filteredComplaints = useMemo(() => {
    if (severityFilter === 'All') return complaints;
    return complaints.filter((c) => c.severity === severityFilter);
  }, [complaints, severityFilter]);

  /* ── Group & sort complaints by department ────────────────── */
  const grouped = useMemo(() => {
    const map = {};
    for (const dept of DEPT_CONFIG) map[dept.id] = [];

    for (const c of filteredComplaints) {
      const id = getDeptId(c.problemType, c.department);
      map[id].push(c);
    }

    for (const id of Object.keys(map)) {
      map[id].sort((a, b) => {
        const sevDiff = (SEV_ORDER[b.severity] || 2) - (SEV_ORDER[a.severity] || 2);
        if (sevDiff !== 0) return sevDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }
    return map;
  }, [filteredComplaints]);

  /* Departments that actually have complaints */
  const activeDepts = useMemo(
    () => DEPT_CONFIG.filter((d) => (grouped[d.id] || []).length > 0),
    [grouped]
  );

  /* Complaints shown on map (respect department + severity filter) */
  const mapComplaints = useMemo(() => {
    if (activeDept === 'all') return filteredComplaints;
    return grouped[activeDept] || [];
  }, [activeDept, filteredComplaints, grouped]);

  /* Stats */
  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const highPriorityCount = complaints.filter(
    (c) => c.severity === 'High' && c.status !== 'Resolved'
  ).length;

  const onMapLoad = useCallback(
    (map) => {
      if (mapComplaints.length > 0 && window.google) {
        const bounds = new window.google.maps.LatLngBounds();
        mapComplaints.forEach((c) => {
          if (c.location?.lat) bounds.extend({ lat: c.location.lat, lng: c.location.lng });
        });
        if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 48 });
      }
    },
    [mapComplaints]
  );

  const isInitialLoad = loading && complaints.length === 0;

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      <div className="civic-container">
        {/* ── PAGE HEADER ────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pt-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                {t('dashboard.liveBadge', 'Live Data · Real-time updates')}
              </span>
            </div>
            <h1
              className="font-display font-bold tracking-[-0.02em] text-[var(--color-text)]"
              style={{ fontSize: 'var(--text-h1)' }}
            >
              {t('dashboard.title', 'City Dashboard')}
            </h1>
            <p className="text-sm mt-1 text-[var(--color-text-muted)]">
              {t('dashboard.subtitle', 'Live civic complaints grouped by municipal department and severity.')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefreshDashboard}
            disabled={refreshing}
            className="civic-btn self-start sm:self-auto inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-lg border border-[var(--color-border)] bg-white hover:border-[var(--color-brand-600)] text-xs font-semibold text-[var(--color-text)] shadow-xs disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[var(--color-brand-700)] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? t('dashboard.refreshing', 'Refreshing...') : t('dashboard.refresh', 'Refresh Data')}</span>
          </button>
        </div>

        {/* ── KPI STRIP ──────────────────────────────────────── */}
        {isInitialLoad ? (
          <StatsGridSkeleton count={4} className="mb-6" />
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6"
          >
            <KpiCard value={complaints.length} label={t('dashboard.totalIssues', 'Total Issues')} icon={Layers} />
            <KpiCard value={resolvedCount}      label={t('dashboard.resolved', 'Resolved')}     icon={CheckCircle2} />
            <KpiCard value={pendingCount}       label={t('dashboard.pending', 'Pending')}      icon={Clock} />
            <KpiCard value={inProgressCount}    label={t('dashboard.inProgress', 'In Progress')}  icon={Zap} />
          </motion.div>
        )}

        {/* Priority alert */}
        <AnimatePresence>
          {!isInitialLoad && highPriorityCount > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: CIVIC_EASE }}
              className="mb-6 flex items-center gap-3 px-4 py-3 rounded-xl border border-[#F5A09B] bg-[var(--color-danger-soft)]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--color-danger)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--color-danger)]">
                {highPriorityCount}{' '}
                {highPriorityCount === 1
                  ? t('dashboard.highPrioritySingular', 'high-priority issue requires immediate attention')
                  : t('dashboard.highPriorityPlural', 'high-priority issues require immediate attention')}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── MOBILE VIEW SWITCHER (< lg) ───────────────────────── */}
        <div className="flex lg:hidden p-1 rounded-xl border border-[var(--color-border)] bg-white mb-5 shadow-xs">
          {[
            { id: 'feed', label: `${t('dashboard.issuesCountPrefix', 'Issues')} (${filteredComplaints.length})`, icon: LayoutGrid },
            { id: 'map',  label: t('dashboard.heatmapView', 'Heatmap View'), icon: MapIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mobileView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileView(tab.id)}
                className={`relative flex-1 flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                  active ? 'text-[var(--color-brand-800)]' : 'text-[var(--color-text-muted)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dashboard-mobile-tab"
                    transition={{ duration: 0.2, ease: CIVIC_EASE }}
                    className="absolute inset-0 rounded-lg bg-[var(--color-brand-050)] border border-[#C5E8D8]"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                <span className="relative z-10 truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── MAIN GRID: STICKY MAP + DEPARTMENT FEED ──────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Map panel — sticky on lg+ */}
          <div
            className={`lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 ${
              mobileView === 'map' ? 'block' : 'hidden lg:block'
            }`}
          >
            {isInitialLoad ? (
              <MapPanelSkeleton heightClass="h-72 lg:h-80" />
            ) : (
              <div className="rounded-xl border border-[var(--color-border)] bg-white overflow-hidden shadow-sm">
                <div className="p-4 flex items-center justify-between gap-2 border-b border-[var(--color-border)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapIcon className="w-4 h-4 text-[var(--color-brand-700)] shrink-0" />
                    <span className="font-display text-sm font-bold text-[var(--color-text)] truncate">
                      {t('dashboard.issueHeatmap', 'Issue Heatmap')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] font-medium text-[var(--color-text-subtle)] shrink-0">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />{t('dashboard.done', 'Done')}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />{t('dashboard.med', 'Med')}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />{t('dashboard.high', 'High')}</span>
                  </div>
                </div>

                <div className="h-72 lg:h-80 relative">
                  {useFallbackMap ? (
                    <FallbackOsmMap
                      center={defaultCenter}
                      zoom={12}
                      fitToMarkers
                      markers={mapComplaints
                        .filter((c) => c.location?.lat && c.location?.lng)
                        .map((c) => ({
                          id: c._id || c.id,
                          lat: c.location.lat,
                          lng: c.location.lng,
                          color:
                            c.status === 'Resolved'
                              ? 'green'
                              : c.severity === 'High'
                                ? 'red'
                                : 'amber',
                          title: c.problemType,
                          data: c,
                        }))}
                      onMarkerClick={(m) => setSelectedMarker(m.data)}
                    >
                      {selectedMarker && (
                        <div className="absolute top-3 left-3 right-12 max-w-[230px] rounded-xl bg-white/95 backdrop-blur-xs border border-gray-200 shadow-lg p-3 font-sans">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-gray-900 text-xs capitalize m-0 truncate">
                              {getLocalizedProblemType(selectedMarker.problemType, t)}
                            </p>
                            <button
                              type="button"
                              onClick={() => setSelectedMarker(null)}
                              className="text-gray-400 hover:text-gray-700 text-xs leading-none px-1"
                              aria-label="Close popup"
                            >
                              ×
                            </button>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-0.5 mb-2">
                            {getLocalizedSeverity(selectedMarker.severity, t)} · {getLocalizedStatus(selectedMarker.status, t)}
                          </p>
                          <button
                            type="button"
                            onClick={() => navigate(`/details/${selectedMarker.id || selectedMarker._id}`)}
                            className="text-[11px] font-semibold text-emerald-700 hover:underline"
                          >
                            {t('dashboard.openCase', 'Open case dossier →')}
                          </button>
                        </div>
                      )}
                    </FallbackOsmMap>
                  ) : !isLoaded ? (
                    <div className="w-full h-full shimmer" />
                  ) : (
                    <GoogleMap
                      mapContainerStyle={mapContainerStyle}
                      center={defaultCenter}
                      zoom={12}
                      options={{
                        disableDefaultUI: true,
                        zoomControl: true,
                        gestureHandling: 'cooperative',
                        mapId: 'civic_map',
                      }}
                      onLoad={(map) => {
                        setMapInstance(map);
                        onMapLoad(map);
                      }}
                    >
                      {mapInstance &&
                        mapComplaints.map((c) => {
                          const icon =
                            c.status === 'Resolved'
                              ? 'https://maps.google.com/mapfiles/ms/icons/green-dot.png'
                              : c.severity === 'High'
                                ? 'https://maps.google.com/mapfiles/ms/icons/red-dot.png'
                                : 'https://maps.google.com/mapfiles/ms/icons/yellow-dot.png';
                          return (
                            c.location?.lat && (
                              <AdvancedMarker
                                key={c._id || c.id}
                                map={mapInstance}
                                position={{ lat: c.location.lat, lng: c.location.lng }}
                                icon={icon}
                                onClick={() => setSelectedMarker(c)}
                              />
                            )
                          );
                        })}

                      {selectedMarker && selectedMarker.location?.lat && (
                        <InfoWindowF
                          position={{
                            lat: selectedMarker.location.lat,
                            lng: selectedMarker.location.lng,
                          }}
                          onCloseClick={() => setSelectedMarker(null)}
                        >
                          <div className="p-1.5 font-sans min-w-[165px]">
                            <p className="font-bold text-gray-900 text-xs capitalize m-0">
                              {getLocalizedProblemType(selectedMarker.problemType, t)}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5 mb-2">
                              {getLocalizedSeverity(selectedMarker.severity, t)} · {getLocalizedStatus(selectedMarker.status, t)}
                            </p>
                            <button
                              type="button"
                              onClick={() => navigate(`/details/${selectedMarker.id || selectedMarker._id}`)}
                              className="text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              {t('dashboard.openCase', 'Open case dossier →')}
                            </button>
                          </div>
                        </InfoWindowF>
                      )}
                    </GoogleMap>
                  )}
                </div>

                {/* Department mini-legend */}
                {activeDepts.length > 0 && (
                  <div className="p-3 space-y-1 border-t border-[var(--color-border)]">
                    <p className="text-[10px] font-bold uppercase tracking-wider px-2 pb-1 text-[var(--color-text-subtle)]">
                      {t('dashboard.activeDepts', 'Active Departments')}
                    </p>
                    {activeDepts.map((dept) => {
                      const Icon = dept.icon;
                      const isActive = activeDept === dept.id;
                      return (
                        <button
                          key={dept.id}
                          type="button"
                          onClick={() => {
                            handleSelectDept(isActive ? 'all' : dept.id);
                            setMobileView('feed');
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors duration-150 text-left hover:bg-gray-50"
                          style={{
                            background: isActive ? dept.bg : undefined,
                            border: `1px solid ${isActive ? dept.border : 'transparent'}`,
                          }}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: dept.accent }} />
                          <span className="text-xs font-medium flex-1 text-[var(--color-text)] truncate">
                            {t(dept.labelKey, dept.label)}
                          </span>
                          <span className="text-[11px] font-bold tabular-nums shrink-0" style={{ color: dept.accent }}>
                            {(grouped[dept.id] || []).length}
                          </span>
                          <ChevronRight className="w-3 h-3 text-[var(--color-text-subtle)] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Issue feed — department sections */}
          <div
            className={`lg:col-span-7 xl:col-span-8 min-w-0 ${
              mobileView === 'feed' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Responsive filter toolbar: Departments + Severity */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-5">
              {/* Dept filter pills */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleSelectDept('all')}
                  className="flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 border cursor-pointer"
                  style={{
                    background: activeDept === 'all' ? 'var(--color-brand-700)' : '#ffffff',
                    color: activeDept === 'all' ? '#ffffff' : 'var(--color-text-muted)',
                    borderColor: activeDept === 'all' ? 'var(--color-brand-700)' : 'var(--color-border)',
                  }}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('dashboard.allDepts', 'All Departments')}</span>
                </button>
                {activeDepts.map((dept) => {
                  const Icon = dept.icon;
                  const active = activeDept === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => handleSelectDept(active ? 'all' : dept.id)}
                      className="flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 border cursor-pointer"
                      style={{
                        background: active ? dept.bg : '#ffffff',
                        color: active ? dept.accent : 'var(--color-text-muted)',
                        borderColor: active ? dept.border : 'var(--color-border)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{t(dept.shortKey, dept.shortLabel)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Severity filter pills */}
              <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--color-border)] bg-white self-start xl:self-auto shrink-0">
                {['All', 'High', 'Medium', 'Low'].map((sev) => {
                  const isActive = severityFilter === sev;
                  return (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors duration-150 ${
                        isActive
                          ? 'bg-[var(--color-brand-700)] text-white'
                          : 'text-[var(--color-text-muted)] hover:bg-gray-100'
                      }`}
                    >
                      {getLocalizedSeverity(sev, t)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content */}
            {isInitialLoad ? (
              <ComplaintListSkeleton
                count={6}
                showSectionHeader
                gridClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
              />
            ) : activeDept !== 'all' ? (
              displayedLength(grouped[activeDept]) === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  heading={t('dashboard.noMatchingTitle', 'No matching issues')}
                  message={t('dashboard.noMatchingMsg', 'No complaints match the current department and severity filter.')}
                  ctaText={t('dashboard.resetFilters', 'Reset filters')}
                  ctaAction={() => {
                    handleSelectDept('all');
                    setSeverityFilter('All');
                  }}
                />
              ) : (
                <AnimatePresence mode="wait">
                  <DeptSection
                    key={`${activeDept}-${severityFilter}`}
                    dept={activeDept}
                    complaints={grouped[activeDept] || []}
                    t={t}
                  />
                </AnimatePresence>
              )
            ) : activeDepts.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                heading={
                  severityFilter === 'All'
                    ? t('dashboard.noIssuesTitle', 'No issues reported')
                    : `${t('dashboard.noSevIssuesPrefix', 'No')} ${getLocalizedSeverity(severityFilter, t)} ${t('dashboard.noSevIssuesSuffix', 'severity issues')}`
                }
                message={
                  severityFilter === 'All'
                    ? t('dashboard.noIssuesMsg', 'The city is clean! No complaints have been submitted yet.')
                    : t('dashboard.noSevIssuesMsg', 'Try selecting a different severity filter or reset all filters.')
                }
                ctaText={severityFilter !== 'All' ? t('dashboard.showAllSev', 'Show all severities') : undefined}
                ctaAction={severityFilter !== 'All' ? () => setSeverityFilter('All') : undefined}
              />
            ) : (
              <AnimatePresence mode="wait">
                <div key={severityFilter}>
                  {activeDepts.map((dept) => (
                    <DeptSection
                      key={dept.id}
                      dept={dept.id}
                      complaints={grouped[dept.id]}
                      t={t}
                    />
                  ))}
                </div>
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

function displayedLength(arr) {
  return Array.isArray(arr) ? arr.length : 0;
}

export default Dashboard;
