import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import {
  Camera, MapPin, Search, CheckCircle2, ArrowRight,
  Zap, ShieldCheck, Users, TrendingUp, Clock,
  AlertTriangle, Droplets, Trash2, Lightbulb, Construction,
  TreePine, Phone, Wifi, ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LanguageContext';
import { getComplaints } from '../services/api';
import { getLocalizedProblemType, getLocalizedStatus, getLocalizedAuthorityBody } from '../utils/departments';
import { SkeletonBlock } from '../components/Skeletons';
import {
  pageTransition,
  fadeUpItem,
  staggerContainer,
  buttonFeedback,
  cardHover,
  CIVIC_EASE,
} from '../utils/motion';

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();

  const [previewData, setPreviewData] = useState({
    loading: true,
    total: 0,
    resolved: 0,
    pending: 0,
    recent: [],
  });

  useEffect(() => {
    let active = true;
    getComplaints()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const sorted = [...list].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
        setPreviewData({
          loading: false,
          total: list.length,
          resolved: list.filter((c) => c.status === 'Resolved').length,
          pending: list.filter((c) => c.status !== 'Resolved').length,
          recent: sorted.slice(0, 2),
        });
      })
      .catch(() => {
        if (!active) return;
        setPreviewData((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  const workflowSteps = [
    { icon: Camera,       title: t('howItWorks.step1Title'), desc: t('howItWorks.step1Desc') },
    { icon: Zap,          title: t('howItWorks.step2Title'), desc: t('howItWorks.step2Desc') },
    { icon: MapPin,       title: t('howItWorks.step3Title'), desc: t('howItWorks.step3Desc') },
    { icon: Users,        title: t('howItWorks.step4Title'), desc: t('howItWorks.step4Desc') },
    { icon: Clock,        title: t('howItWorks.step5Title'), desc: t('howItWorks.step5Desc') },
    { icon: CheckCircle2, title: t('howItWorks.step6Title'), desc: t('howItWorks.step6Desc') },
  ];

  const categories = [
    { icon: Construction, label: t('categories.potholes'),     dept: 'road' },
    { icon: Trash2,       label: t('categories.garbage'),      dept: 'sanitation' },
    { icon: Droplets,     label: t('categories.drainage'),     dept: 'water' },
    { icon: Lightbulb,    label: t('categories.streetlights'), dept: 'electricity' },
    { icon: Droplets,     label: t('categories.waterSupply'),  dept: 'water' },
    { icon: TreePine,     label: t('categories.parks'),        dept: 'general' },
    { icon: Phone,        label: t('categories.utilities'),    dept: 'electricity' },
    { icon: Wifi,         label: t('categories.other'),        dept: 'general' },
  ];

  const features = [
    { icon: Zap,         title: t('features.feat1Title'), desc: t('features.feat1Desc') },
    { icon: ShieldCheck, title: t('features.feat2Title'), desc: t('features.feat2Desc') },
    { icon: MapPin,      title: t('features.feat3Title'), desc: t('features.feat3Desc') },
    { icon: TrendingUp,  title: t('features.feat4Title'), desc: t('features.feat4Desc') },
  ];

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen bg-[var(--color-canvas)]"
    >
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="pt-22 sm:pt-24 lg:pt-28 pb-12 sm:pb-16">
        <div className="civic-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left — copy + actions */}
            <motion.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="lg:col-span-7 max-w-2xl"
            >
              {/* Badge */}
              <motion.div
                variants={fadeUpItem}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-5 bg-[var(--color-brand-050)] text-[var(--color-brand-700)] border border-[#C5E8D8]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-brand-700)]" />
                <span>{t('hero.badge')}</span>
              </motion.div>

              {/* Headline */}
              <motion.h1
                variants={fadeUpItem}
                className="font-display font-bold leading-[1.1] tracking-[-0.03em] text-[var(--color-text)] mb-4"
                style={{ fontSize: 'var(--text-hero)' }}
              >
                {t('hero.titlePart1')}{' '}
                <span className="text-[var(--color-brand-700)]">{t('hero.titlePart2')}</span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                variants={fadeUpItem}
                className="text-sm sm:text-base leading-relaxed text-[var(--color-text-muted)] max-w-xl mb-7"
              >
                {t('hero.subtitle')}
              </motion.p>

              {/* CTAs */}
              <motion.div variants={fadeUpItem} className="flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  {...buttonFeedback}
                  onClick={() => navigate(user ? '/submit' : '/signup')}
                  className="civic-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-5 sm:px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] shadow-sm w-full sm:w-auto"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{t('hero.reportCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </motion.button>
                <motion.button
                  type="button"
                  {...buttonFeedback}
                  onClick={() => navigate('/dashboard')}
                  className="civic-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-5 sm:px-6 py-2.5 rounded-xl text-sm font-semibold bg-white border border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-brand-600)] hover:bg-[var(--color-brand-050)]/40 w-full sm:w-auto"
                >
                  <Search className="w-4 h-4 shrink-0 text-[var(--color-brand-700)]" />
                  <span>{t('hero.dashboardCta')}</span>
                </motion.button>
              </motion.div>

              {/* Trust strip */}
              <motion.div
                variants={fadeUpItem}
                className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-7 text-xs text-[var(--color-text-subtle)]"
              >
                {[t('hero.free'), t('hero.noForms'), t('hero.supports13')].map((item, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-brand-600)] shrink-0" />
                    <span>{item}</span>
                  </span>
                ))}
              </motion.div>
            </motion.div>

            {/* Right — live platform registry preview card (md+ / responsive) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.08, ease: CIVIC_EASE }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl overflow-hidden border border-[var(--color-border)] bg-white p-5 sm:p-6 shadow-sm space-y-4">
                {/* Mini header */}
                <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--color-brand-700)]">
                      <span className="text-white font-display text-xs font-bold">CR</span>
                    </div>
                    <span className="font-display text-sm font-bold text-[var(--color-text)]">
                      Civic Reporter
                    </span>
                  </div>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-[var(--color-success-soft)] text-[var(--color-success)] hover:bg-emerald-100 transition-colors duration-150"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    {t('home.liveRegistry', 'Live Registry')}
                  </Link>
                </div>

                {/* Live stat row */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {previewData.loading ? (
                    [1, 2, 3].map((idx) => (
                      <div key={idx} className="rounded-xl p-3 bg-[var(--color-surface-muted)] flex flex-col items-center gap-1.5">
                        <SkeletonBlock className="h-6 w-10 rounded" />
                        <SkeletonBlock className="h-3 w-14 rounded" />
                      </div>
                    ))
                  ) : (
                    [
                      { label: t('home.reported', 'Reported'), value: previewData.total },
                      { label: t('home.resolved', 'Resolved'), value: previewData.resolved },
                      { label: t('home.active', 'Active'),   value: previewData.pending },
                    ].map((s) => (
                      <div key={s.label} className="rounded-xl p-3 text-center bg-[var(--color-surface-muted)] border border-gray-100">
                        <div className="font-display text-lg sm:text-xl font-bold tabular-nums text-[var(--color-text)]">
                          {s.value}
                        </div>
                        <div className="text-[11px] font-medium mt-0.5 text-[var(--color-text-subtle)]">
                          {s.label}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Real recent reports feed (no dummy data) */}
                <div className="space-y-2.5">
                  {previewData.loading ? (
                    [1, 2].map((idx) => (
                      <div key={idx} className="rounded-xl p-3.5 flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-canvas)]">
                        <SkeletonBlock className="w-10 h-10 rounded-lg shrink-0" />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <SkeletonBlock className="h-3.5 w-36 max-w-full rounded" />
                          <SkeletonBlock className="h-3 w-28 max-w-full rounded" />
                        </div>
                        <SkeletonBlock className="h-5 w-14 rounded-full shrink-0" />
                      </div>
                    ))
                  ) : previewData.recent.length > 0 ? (
                    previewData.recent.map((c) => {
                      const isResolved = c.status === 'Resolved';
                      const targetId = c.id || c._id;
                      return (
                        <button
                          key={targetId}
                          type="button"
                          onClick={() => navigate(`/details/${targetId}`)}
                          className="w-full text-left rounded-xl p-3.5 flex items-start gap-3 border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-brand-600)] hover:bg-emerald-50/30 transition-all duration-150 focus-visible:outline-none"
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isResolved
                                ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                                : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                            }`}
                          >
                            {isResolved ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[var(--color-text)] truncate capitalize">
                              {getLocalizedProblemType(c.problemType, t) || c.problemType || t('submit.unclassified', 'Civic Issue')}
                            </div>
                            <div className="text-[11px] mt-0.5 text-[var(--color-text-muted)] truncate">
                              {getLocalizedAuthorityBody(c.authorityBody, t) || c.locationAddress || t('home.routedDefault', 'Routed to local authority')}
                            </div>
                          </div>
                          <span
                            className={`tag shrink-0 ${
                              isResolved
                                ? 'tag-resolved'
                                : c.status === 'In Progress'
                                  ? 'tag-progress'
                                  : 'tag-pending'
                            }`}
                          >
                            {getLocalizedStatus(c.status || 'Pending', t)}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="rounded-xl p-4 text-center border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)]">
                      <p className="text-xs font-medium text-[var(--color-text-muted)]">
                        {t('home.connectFeed', 'Connect to the live dashboard to browse municipal reports across wards.')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--color-text-subtle)]">
                  <span>{t('home.liveFeed', 'Real-time municipal issue feed')}</span>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--color-brand-700)] hover:underline"
                  >
                    {t('home.exploreFeed', 'Explore feed')} <ChevronRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────── */}
      <section className="py-12 sm:py-16 bg-white border-t border-[var(--color-border)]">
        <div className="civic-container">
          <div className="mb-8 sm:mb-10 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest mb-1.5 text-[var(--color-brand-600)]">
              {t('home.howBadge', 'How It Works')}
            </p>
            <h2
              className="font-display font-bold mb-2 text-[var(--color-text)] tracking-[-0.02em]"
              style={{ fontSize: 'var(--text-h2)' }}
            >
              {t('howItWorks.title')}
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              {t('howItWorks.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {workflowSteps.map((step, i) => (
              <motion.div
                key={i}
                whileHover={cardHover}
                className="relative p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] h-full transition-colors duration-150 hover:border-[#B4D8CA]"
              >
                <div className="flex items-center gap-3 mb-3.5">
                  <span className="text-xs font-mono font-bold tabular-nums text-[var(--color-brand-700)] bg-[var(--color-brand-050)] rounded-md px-2 py-0.5 border border-[#D4ECE1]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--color-brand-050)]">
                    <step.icon className="w-4 h-4 text-[var(--color-brand-700)]" />
                  </div>
                </div>
                <h3 className="font-display text-sm sm:text-[15px] font-bold mb-1.5 text-[var(--color-text)]">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CATEGORIES ───────────────────────────────────────── */}
      <section className="py-12 sm:py-16 bg-[var(--color-canvas)] border-t border-[var(--color-border)]">
        <div className="civic-container">
          <div className="mb-8 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest mb-1.5 text-[var(--color-brand-600)]">
              {t('home.scopeBadge', 'Infrastructure Scope')}
            </p>
            <h2
              className="font-display font-bold mb-2 text-[var(--color-text)] tracking-[-0.02em]"
              style={{ fontSize: 'var(--text-h2)' }}
            >
              {t('categories.title')}
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              {t('categories.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {categories.map((cat, i) => (
              <motion.button
                key={i}
                type="button"
                whileHover={cardHover}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.15, ease: CIVIC_EASE }}
                onClick={() => navigate(`/dashboard?dept=${cat.dept}`)}
                className="w-full min-h-[54px] flex items-center gap-3 px-4 py-3.5 rounded-xl border border-[var(--color-border)] bg-white hover:border-[var(--color-brand-600)] text-left shadow-xs focus-visible:outline-none group"
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[var(--color-brand-050)] group-hover:bg-[var(--color-brand-700)] transition-colors duration-150">
                  <cat.icon className="w-4 h-4 text-[var(--color-brand-700)] group-hover:text-white transition-colors duration-150" />
                </div>
                <span className="text-xs sm:text-[13px] font-semibold leading-snug text-[var(--color-text)] min-w-0 break-words flex-1">
                  {cat.label}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[var(--color-brand-700)] shrink-0 transition-colors duration-150" />
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* ── PLATFORM FEATURES ─────────────────────────────────── */}
      <section className="py-12 sm:py-16 bg-white border-t border-[var(--color-border)]">
        <div className="civic-container">
          <div className="mb-8 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest mb-1.5 text-[var(--color-brand-600)]">
              {t('home.capabilitiesBadge', 'Platform Capabilities')}
            </p>
            <h2
              className="font-display font-bold mb-2 text-[var(--color-text)] tracking-[-0.02em]"
              style={{ fontSize: 'var(--text-h2)' }}
            >
              {t('features.title')}
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              {t('features.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {features.map((f, i) => (
              <motion.div
                key={i}
                whileHover={cardHover}
                className="flex items-start gap-4 p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] transition-colors duration-150 hover:border-[#B4D8CA]"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--color-brand-050)] border border-[#D4ECE1]">
                  <f.icon className="w-4.5 h-4.5 text-[var(--color-brand-700)]" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-[15px] font-bold mb-1 text-[var(--color-text)]">
                    {f.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                    {f.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BAND ─────────────────────────────────────────── */}
      <section className="py-12 sm:py-16 bg-[var(--color-brand-800)] border-t border-[var(--color-brand-950)]">
        <div className="civic-container">
          <div className="max-w-2xl mx-auto text-center">
            <h2
              className="font-display font-bold text-white mb-3 tracking-[-0.02em]"
              style={{ fontSize: 'var(--text-h2)' }}
            >
              {t('hero.titlePart1')}
            </h2>
            <p className="text-xs sm:text-sm mb-7 leading-relaxed text-white/80 max-w-lg mx-auto">
              {t('hero.subtitle')}
            </p>
            <motion.button
              type="button"
              {...buttonFeedback}
              onClick={() => navigate(user ? '/submit' : '/signup')}
              className="civic-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl text-sm font-semibold bg-white text-[var(--color-brand-800)] hover:bg-emerald-50 shadow-sm"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>{t('hero.reportCta')}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </motion.button>
            {!user && (
              <p className="mt-4 text-xs text-white/60">
                {t('home.freeAccount', 'Free account required.')}{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-white hover:underline font-semibold"
                >
                  {t('home.signInPrompt', 'Already have one? Sign in')}
                </button>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────── */}
      <footer className="py-6 bg-white border-t border-[var(--color-border)]">
        <div className="civic-container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md flex items-center justify-center bg-[var(--color-brand-700)]">
              <span className="text-white font-display text-xs font-bold">C</span>
            </div>
            <span className="font-display text-sm font-bold text-[var(--color-text)]">
              Civic Reporter
            </span>
            <span className="text-xs text-[var(--color-text-subtle)]">
              © {new Date().getFullYear()}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[var(--color-text-muted)]">
            <button type="button" onClick={() => navigate('/dashboard')} className="hover:text-[var(--color-brand-700)] hover:underline transition-colors">
              {t('nav.dashboard')}
            </button>
            <button type="button" onClick={() => navigate('/login')} className="hover:text-[var(--color-brand-700)] hover:underline transition-colors">
              {t('nav.login')}
            </button>
            <button type="button" onClick={() => navigate('/authority/login')} className="hover:text-[var(--color-brand-700)] hover:underline transition-colors">
              {t('nav.admin')}
            </button>
          </div>
        </div>
      </footer>
    </motion.div>
  );
};

export default Home;
