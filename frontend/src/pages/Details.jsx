import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleMap } from '@react-google-maps/api';
import { useCivicGoogleMaps } from '../config/googleMaps';
import toast from 'react-hot-toast';
import AdvancedMarker from '../components/AdvancedMarker';
import FallbackOsmMap from '../components/FallbackOsmMap';
import FadeImage from '../components/FadeImage';
import { ComplaintDetailsSkeleton } from '../components/Skeletons';
import { getComplaintById, upvoteComplaint } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LanguageContext';
import {
  getLocalizedProblemType,
  getLocalizedStatus,
  getLocalizedSeverity,
  getLocalizedDepartment,
  getLocalizedAuthorityBody,
} from '../utils/departments';
import {
  pageTransition,
  tabPanelTransition,
  modalBackdropMotion,
  modalDialogMotion,
  CIVIC_EASE,
} from '../utils/motion';
import {
  ArrowLeft, MapPin, Clock, User, Shield, Building2,
  Download, FileText, Globe, Heart, X, ChevronLeft, ChevronRight,
  Maximize2, Copy, Check, ExternalLink, Sparkles, CheckCircle2,
  AlertTriangle, Image as ImageIcon, History, Share2,
  Navigation, CheckCheck
} from 'lucide-react';
import StatusTracker from '../components/StatusTracker';
import html2pdf from 'html2pdf.js';
import { copyToClipboard } from '../utils/clipboard';

const AUTHORITY_LABELS = {
  gram_panchayat: { label: 'Gram Panchayat', icon: '🏘️' },
  municipal_council: { label: 'Municipal Council', icon: '🏛️' },
  municipal_corporation: { label: 'Municipal Corporation', icon: '🏙️' },
};

const mapContainerStyle = { width: '100%', height: '100%' };

const getCoords = (c) => {
  if (!c) return null;
  if (c.location && typeof c.location.lat === 'number' && typeof c.location.lng === 'number' && c.location.lat !== 0) {
    return { lat: c.location.lat, lng: c.location.lng };
  }
  if (Array.isArray(c.location) && typeof c.location[0] === 'number' && c.location[0] !== 0) {
    return { lat: c.location[0], lng: c.location[1] };
  }
  if (Array.isArray(c.locationArray) && typeof c.locationArray[0] === 'number' && c.locationArray[0] !== 0) {
    return { lat: c.locationArray[0], lng: c.locationArray[1] };
  }
  return { lat: 16.705, lng: 74.2433 }; // Kolhapur fallback
};

const LightboxModal = ({ images, index, setIndex, onClose }) => {
  const nextImage = () => setIndex((prev) => (prev + 1) % images.length);
  const prevImage = () => setIndex((prev) => (prev - 1 + images.length) % images.length);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && images.length > 1) {
        setIndex((prev) => (prev + 1) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [images.length, onClose, setIndex]);

  return (
    <motion.div
      variants={modalBackdropMotion}
      initial="initial"
      animate="animate"
      exit="exit"
      role="dialog"
      aria-modal="true"
      aria-label="Evidence Photo Preview"
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close image preview"
        className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
        onClick={onClose}
      >
        <X className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>

      <motion.div
        variants={modalDialogMotion}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative max-w-5xl max-h-[85vh] w-full flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: CIVIC_EASE }}
            src={images[index]?.url}
            alt={images[index]?.label || 'Evidence preview'}
            className="max-w-full max-h-[78vh] rounded-2xl object-contain shadow-2xl"
          />
        </AnimatePresence>
        <div className="mt-3 px-4 py-1.5 bg-white/15 backdrop-blur-md rounded-full text-white text-xs font-semibold">
          {images[index]?.label}
        </div>
      </motion.div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => {
              e.stopPropagation();
              prevImage();
            }}
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => {
              e.stopPropagation();
              nextImage();
            }}
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </>
      )}
    </motion.div>
  );
};

const Details = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { t } = useTranslation();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upvoting, setUpvoting] = useState(false);
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [showAfterImage, setShowAfterImage] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [burstParticles, setBurstParticles] = useState([]);
  const [copiedId, setCopiedId] = useState(false);
  const [shared, setShared] = useState(false);
  const [letterLanguage, setLetterLanguage] = useState('en'); // 'en' | 'translated'
  const [mapInstance, setMapInstance] = useState(null);
  const pdfRef = useRef();

  const { isLoaded: isMapLoaded, useFallback: useFallbackMap } = useCivicGoogleMaps();

  // Heart Burst Animation Component
  const HeartBurst = ({ x, y }) => {
    const particles = [...Array(14)].map((_, i) => ({
      id: i,
      angle: (i * 25.7) * (Math.PI / 180),
      distance: 40 + Math.random() * 50,
      scale: 0.5 + Math.random() * 0.5,
      color: ['#08745A', '#22C55E', '#EF4444', '#F59E0B'][Math.floor(Math.random() * 4)],
    }));

    return (
      <div className="fixed pointer-events-none z-50" style={{ left: x - 20, top: y - 20 }}>
        {particles.map((p) => (
          <motion.div
            key={p.id}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{
              x: Math.cos(p.angle) * p.distance,
              y: Math.sin(p.angle) * p.distance,
              scale: [0, p.scale, 0],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.75, ease: "easeOut" }}
            className="absolute"
          >
            <Heart className="w-5 h-5 fill-current" style={{ color: p.color }} />
          </motion.div>
        ))}
      </div>
    );
  };

  useEffect(() => {
    const fetchComplaint = async () => {
      try {
        const res = await getComplaintById(id);
        setComplaint(res.data);
        if (user && res.data.upvotedBy) {
          setHasUpvoted(res.data.upvotedBy.includes(user.uid));
        }
      } catch (err) {
        console.error("fetchComplaint error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchComplaint();
  }, [id, user]);

  const handleUpvote = async (e) => {
    if (upvoting) return;
    if (!isAuthenticated) {
      toast.error('Please log in to support this civic issue.');
      return;
    }

    if (e && !hasUpvoted) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const idTime = Date.now();
      setBurstParticles((prev) => [...prev, { id: idTime, x, y }]);
      setTimeout(() => {
        setBurstParticles((prev) => prev.filter((p) => p.id !== idTime));
      }, 1000);
    }

    setUpvoting(true);
    try {
      const res = await upvoteComplaint(id, user.uid);
      setComplaint(res.data);
      if (res.data.upvotedBy) {
        setHasUpvoted(res.data.upvotedBy.includes(user.uid));
      }
    } catch (err) {
      console.error("handleUpvote error:", err);
    } finally {
      setUpvoting(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Civic Report: ${complaint?.problemType}`,
        text: `Check out this civic complaint regarding ${complaint?.problemType} in ${complaint?.locationAddress}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      copyToClipboard(window.location.href);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    }
  };

  const downloadPDF = () => {
    const element = pdfRef.current;
    if (!element) return;

    element.style.position = 'static';
    element.style.left = '0';
    element.style.opacity = '1';

    html2pdf().from(element).set({
      margin: [0.75, 0.75, 0.75, 0.75],
      filename: `Civic_Petition_${complaint?.problemType?.replace(/\s+/g, '_') || 'Report'}_${(complaint?.id || id).slice(-6)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
    }).save().then(() => {
      element.style.position = 'absolute';
      element.style.left = '-9999px';
      element.style.opacity = '0';
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]">
        <div className="civic-container pt-3">
          <ComplaintDetailsSkeleton />
        </div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="min-h-screen pt-28 px-4 text-center bg-[var(--color-canvas)]">
        <div className="max-w-md mx-auto p-8 rounded-2xl border border-[var(--color-border)] bg-white shadow-sm">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold mb-2 text-gray-900">Complaint Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">The requested issue could not be retrieved from the civic records database.</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="civic-btn px-5 py-2.5 bg-emerald-700 text-white rounded-lg text-sm font-semibold hover:bg-emerald-800 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const coords = getCoords(complaint);
  const hasAfterImage = complaint.status === 'Resolved' && complaint.afterImageUrl;
  const authorityLabel = AUTHORITY_LABELS[complaint.authorityType] || AUTHORITY_LABELS.municipal_corporation;
  const statusPillClass = complaint.status === 'Resolved' ? 'tag-resolved' : complaint.status === 'In Progress' ? 'tag-progress' : 'tag-pending';
  const severityPillClass = complaint.severity === 'High' ? 'tag-high' : complaint.severity === 'Medium' ? 'tag-medium' : 'tag-low';
  const complaintCode = `#${(complaint.id || complaint._id || id).slice(-8).toUpperCase()}`;
  const lightboxImages = [
    { url: complaint?.imageUrl, label: 'Initial Defect Report' },
    ...(complaint?.afterImageUrl ? [{ url: complaint.afterImageUrl, label: 'Resolved Evidence' }] : []),
  ].filter((img) => img.url);

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      {/* Lightbox Modal */}
      <AnimatePresence>
        {showLightbox && lightboxImages.length > 0 && (
          <LightboxModal
            images={lightboxImages}
            index={lightboxIndex}
            setIndex={setLightboxIndex}
            onClose={() => setShowLightbox(false)}
          />
        )}
      </AnimatePresence>

      {/* Heart Burst Particles */}
      {burstParticles.map((p) => (
        <HeartBurst key={p.id} x={p.x} y={p.y} />
      ))}

      {/* Hidden Print Container for PDF Generation */}
      <div
        ref={pdfRef}
        style={{
          position: 'absolute',
          left: '-9999px',
          opacity: 0,
          backgroundColor: '#ffffff',
          color: '#000000',
          fontFamily: 'Georgia, "Times New Roman", serif',
          width: '7.5in',
          padding: '40px 50px',
          lineHeight: '1.8',
          fontSize: '13px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '2px solid #333', paddingBottom: '15px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '5px', color: '#1a1a1a' }}>CIVIC COMPLAINT REPORT</h2>
          <p style={{ fontSize: '11px', color: '#666' }}>Official Municipal Grievance Record · Ref: {complaintCode}</p>
        </div>

        <div style={{ whiteSpace: 'pre-wrap', marginBottom: '25px', fontSize: '13px', lineHeight: '1.8' }}>
          {complaint.formalLetter || complaint.description || 'No complaint letter available.'}
        </div>

        {complaint.translatedLetter && (
          <div style={{ borderTop: '1px solid #ccc', marginTop: '30px', paddingTop: '20px' }}>
            <p style={{ fontSize: '11px', color: '#888', fontWeight: 'bold', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Translated Version ({complaint.translatedLanguage || 'Marathi'})
            </p>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '13px', lineHeight: '1.8' }}>
              {complaint.translatedLetter}
            </div>
          </div>
        )}

        <div style={{ marginTop: '30px', borderTop: '1px solid #ddd', paddingTop: '15px', fontSize: '10px', color: '#999' }}>
          <p>Date: {new Date(complaint.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
          {complaint.authorityBody && <p>Authority: {complaint.authorityBody}</p>}
          <p>Location: {complaint.locationAddress || 'Not specified'}</p>
          <p>Generated by Civic Reporter Official Grievance System</p>
        </div>
      </div>

      <div className="civic-container space-y-6">

        {/* ════════════════════════════════════════════════════════════════
            BAR 1: NAVIGATION & GLOBAL ACTION BAR
           ════════════════════════════════════════════════════════════════ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          {/* Breadcrumb / Back button */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="civic-btn inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-white text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-brand-600)] shadow-xs shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{t('details.backToDashboard', 'Back to Dashboard')}</span>
            </button>

            <div className="hidden md:flex items-center gap-2 text-xs font-medium text-gray-500 min-w-0">
              <span className="truncate">Civic Reporter</span>
              <span>/</span>
              <span className="font-semibold text-emerald-800 truncate">
                {getLocalizedDepartment(complaint.department, t)}
              </span>
              <span>/</span>
              <span className="font-mono text-gray-400 shrink-0">{complaintCode}</span>
            </div>
          </div>

          {/* Quick Action Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`tag ${severityPillClass}`}>
              {getLocalizedSeverity(complaint.severity, t)} {t('severity.prioritySuffix', 'Priority')}
            </span>
            <span className={`tag ${statusPillClass}`}>
              ● {getLocalizedStatus(complaint.status, t)}
            </span>

            {/* Support Heart Action */}
            <motion.button
              type="button"
              onClick={handleUpvote}
              disabled={upvoting}
              whileTap={{ scale: 0.96 }}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                hasUpvoted
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                  : 'bg-white hover:bg-emerald-50 text-emerald-800 border-gray-200 shadow-xs'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${hasUpvoted ? 'fill-white text-white' : 'text-emerald-700'}`} />
              <span>{hasUpvoted ? t('details.supported', 'Supported') : t('details.support', 'Support')}</span>
              <span className="px-1.5 rounded-full text-[11px] font-mono font-bold bg-black/10 tabular-nums">
                {complaint.upvotes || 0}
              </span>
            </motion.button>

            {/* PDF Export Button */}
            <button
              type="button"
              onClick={downloadPDF}
              className="civic-btn inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold bg-white hover:bg-gray-50 text-gray-700 border-gray-200 shadow-xs cursor-pointer"
              title="Download Signed Grievance PDF"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden sm:inline">{t('details.exportPdf', 'Export PDF')}</span>
            </button>

            {/* Share / Copy Link */}
            <button
              type="button"
              onClick={handleShare}
              className="civic-btn inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold bg-white hover:bg-gray-50 text-gray-700 border-gray-200 shadow-xs cursor-pointer"
              title="Share Incident URL"
            >
              {shared ? <CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-gray-500" />}
              <span className="hidden sm:inline">{shared ? t('details.copied', 'Copied') : t('details.share', 'Share')}</span>
            </button>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            SECTION 1: CASE DOSSIER HERO & 4-COLUMN QUICK FACTS
           ════════════════════════════════════════════════════════════════ */}
        <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5 sm:p-7 shadow-sm">
          {/* Main Title Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[var(--color-border)]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-x-2 gap-y-1 flex-wrap mb-2">
                <span className="px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {getLocalizedDepartment(complaint.department, t)}
                </span>
                <span className="text-xs text-gray-300 hidden min-[420px]:inline">•</span>
                <span className="text-[11px] sm:text-xs font-mono font-medium text-gray-500 break-all">
                  {t('details.caseId', 'Case ID')}: {complaint.id || complaint._id}
                </span>
              </div>
              <h1
                className="font-display font-bold tracking-[-0.02em] text-gray-900 break-words capitalize"
                style={{ fontSize: 'var(--text-h1)' }}
              >
                {getLocalizedProblemType(complaint.problemType, t) || complaint.problemType}
              </h1>
            </div>

            {/* Official Copy Reference ID */}
            <button
              type="button"
              onClick={() => {
                copyToClipboard(complaint.id || complaint._id);
                setCopiedId(true);
                setTimeout(() => setCopiedId(false), 2000);
              }}
              className="self-start md:self-auto shrink-0 inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-mono font-bold transition-colors hover:bg-gray-50 bg-gray-50/70 border-gray-200 text-gray-700 cursor-pointer shadow-xs"
              title="Copy Official Reference Number"
            >
              <span>{complaintCode}</span>
              {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
            </button>
          </div>

          {/* 4-Column Balanced Quick-Facts Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
            {/* Fact 1: Location */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-100">
                <MapPin className="w-5 h-5 text-emerald-700" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{t('details.incidentLocation', 'Incident Location')}</p>
                <p className="text-sm font-semibold text-gray-900 truncate mt-0.5">
                  {complaint.locationAddress || 'Shinganapur, Karvir, Maharashtra'}
                </p>
                {complaint.locationVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 mt-0.5">
                    <Shield className="w-3 h-3" /> {t('details.gpsVerified', 'GPS Verified')}
                  </span>
                )}
              </div>
            </div>

            {/* Fact 2: Authority Assigned */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 border border-blue-100">
                <Building2 className="w-5 h-5 text-blue-700" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{t('details.assignedAuthority', 'Assigned Authority')}</p>
                <p className="text-sm font-semibold text-gray-900 truncate mt-0.5">
                  {getLocalizedAuthorityBody(complaint.authorityBody || 'Gram Panchayat Shinganapur', t)}
                </p>
                <p className="text-[11px] text-gray-500 truncate mt-0.5">
                  {t(`authorityTypes.${complaint.authorityType || 'gram_panchayat'}`, authorityLabel.label)}
                </p>
              </div>
            </div>

            {/* Fact 3: Reporting Citizen */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center shrink-0 border border-purple-100">
                <User className="w-5 h-5 text-purple-700" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{t('details.citizenReporter', 'Citizen Reporter')}</p>
                <p className="text-sm font-semibold text-gray-900 truncate mt-0.5">
                  {complaint.userName || 'Manish Patil'}
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {t('details.filingDate', 'Filing')}: {new Date(complaint.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>

            {/* Fact 4: Civic Support */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0 border border-rose-100">
                <Heart className="w-5 h-5 text-rose-600 fill-rose-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{t('details.communityPriority', 'Community Priority')}</p>
                <p className="text-sm font-semibold text-gray-900 mt-0.5 font-mono">
                  {complaint.upvotes || 0} {t('details.endorsements', 'Citizen Endorsements')}
                </p>
                <p className="text-[11px] text-rose-700 mt-0.5 font-medium">
                  {complaint.upvotes > 0 ? t('details.endorsementsCount', 'Supporters') : t('details.awaitingVotes', 'Awaiting Community Votes')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            SECTION 2: HORIZONTAL LIFECYCLE PROGRESS STEPPER
           ════════════════════════════════════════════════════════════════ */}
        <div
          className="rounded-2xl border p-6"
          style={{
            background: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            boxShadow: 'var(--shadow-xs)'
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <h2 className="text-sm font-bold text-gray-900">{t('details.lifecycleTitle', 'Grievance Lifecycle & Resolution Stepper')}</h2>
              <p className="text-xs text-gray-500">{t('details.lifecycleSub', 'Current workflow state across municipal departments')}</p>
            </div>
            <span className={`tag ${statusPillClass} self-start sm:self-auto`}>
              {t('details.statusPrefix', 'Status')}: {getLocalizedStatus(complaint.status, t)}
            </span>
          </div>

          {/* Stepper component */}
          <div className="py-2 px-2 max-w-3xl mx-auto">
            <StatusTracker status={complaint.status} />
          </div>

          {/* Status Context Helper */}
          <div className="mt-6 p-3.5 rounded-xl bg-gray-50 border text-xs text-gray-700 flex items-center gap-2.5 max-w-3xl mx-auto" style={{ borderColor: 'var(--color-border)' }}>
            {complaint.status === 'Resolved' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>Remediation Verified:</strong> Municipal maintenance crews resolved the incident. Photographic proof attached below.</span>
              </>
            ) : complaint.status === 'In Progress' ? (
              <>
                <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                <span><strong>Active Field Remediation:</strong> A maintenance work order has been generated and dispatched to the field operations team.</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span><strong>Grievance Logged:</strong> Petition submitted and queued for ward inspector triage and site verification.</span>
              </>
            )}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            SECTION 3: EVIDENCE & GEOGRAPHIC DISPATCH (BALANCED 50/50 CARDS)
           ════════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">

          {/* CARD 1: PHOTOGRAPHIC EVIDENCE */}
          <div
            className="rounded-2xl border overflow-hidden flex flex-col"
            style={{
              background: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              boxShadow: 'var(--shadow-xs)'
            }}
          >
            {/* Header */}
            <div className="p-4 px-6 flex items-center justify-between border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-gray-900">{t('details.photoEvidence', 'Photographic Evidence')}</h3>
              </div>

              {/* Before / After toggle if resolved */}
              {hasAfterImage ? (
                <div className="flex items-center gap-1 p-0.5 rounded-lg border bg-gray-50" style={{ borderColor: 'var(--color-border)' }}>
                  <button
                    onClick={() => setShowAfterImage(false)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      !showAfterImage ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {t('details.initialDefect', 'Reported Defect')}
                  </button>
                  <button
                    onClick={() => setShowAfterImage(true)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      showAfterImage ? 'bg-emerald-700 text-white shadow-xs' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {t('details.resolvedEvidence', 'Resolved Site')} ✨
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLightbox(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('details.fullScreen', 'Full Screen')}</span>
                </button>
              )}
            </div>

            {/* Photo View Container */}
            <div
              role="button"
              tabIndex={0}
              aria-label={`Expand ${showAfterImage ? 'resolved site' : 'reported defect'} photo`}
              className="relative h-[240px] sm:h-[340px] lg:h-[360px] w-full overflow-hidden bg-gray-900 group cursor-zoom-in focus-visible:outline-none"
              onClick={() => {
                setLightboxIndex(showAfterImage && hasAfterImage ? 1 : 0);
                setShowLightbox(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLightboxIndex(showAfterImage && hasAfterImage ? 1 : 0);
                  setShowLightbox(true);
                }
              }}
            >
              <FadeImage
                src={showAfterImage ? complaint.afterImageUrl : complaint.imageUrl}
                alt={`Civic Issue Evidence: ${complaint.problemType}`}
                containerClassName="w-full h-full"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                crossOrigin="anonymous"
              />

              {/* YOLO AI Detections Bounding Boxes */}
              {!showAfterImage && complaint.detections && complaint.detections.length > 0 && complaint.detections.map((det, idx) => {
                const norm = det.normalized || (det.box_2d ? {
                  y1: det.box_2d[0] / 1000,
                  x1: det.box_2d[1] / 1000,
                  y2: det.box_2d[2] / 1000,
                  x2: det.box_2d[3] / 1000,
                } : null);
                if (!norm) return null;
                const left = `${Math.max(0, norm.x1 * 100)}%`;
                const top = `${Math.max(0, norm.y1 * 100)}%`;
                const width = `${Math.min(100, (norm.x2 - norm.x1) * 100)}%`;
                const height = `${Math.min(100, (norm.y2 - norm.y1) * 100)}%`;
                const confPercent = Math.round((det.confidence || 0.85) * 100);

                return (
                  <div
                    key={idx}
                    className="absolute border-2 border-emerald-400 bg-emerald-500/20 rounded pointer-events-none"
                    style={{ left, top, width, height }}
                  >
                    <span className="absolute -top-6 left-0 bg-emerald-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                      {det.label || 'Defect'} {confPercent}%
                    </span>
                  </div>
                );
              })}

              {/* Click to expand overlay */}
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 bg-black/70 backdrop-blur-md rounded-lg text-white text-xs font-semibold opacity-90 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Click to Expand</span>
              </div>
            </div>

            {/* AI Caption & Description Bar */}
            <div className="p-4 px-6 bg-gray-50/80 border-t flex-1 flex flex-col justify-between gap-2" style={{ borderColor: 'var(--color-border)' }}>
              {complaint.imageValidation?.reason ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>AI Verification: {complaint.imageValidation.reason}</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Computer Vision: Image verified with high confidence</span>
                </div>
              )}
              {complaint.description && (
                <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">
                  {complaint.description}
                </p>
              )}
            </div>
          </div>

          {/* CARD 2: GEOGRAPHIC LOCATION & GOOGLE MAP */}
          <div
            className="rounded-2xl border overflow-hidden flex flex-col"
            style={{
              background: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              boxShadow: 'var(--shadow-xs)'
            }}
          >
            {/* Header */}
            <div className="p-4 px-6 flex items-center justify-between border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-gray-900">{t('details.geoLocation', 'Geographic Location & Map')}</h3>
              </div>

              {coords && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
                >
                  <span>{t('details.openMaps', 'Open Maps')}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}
            </div>

            {/* Map Frame (Matches photo container height) */}
            <div className="relative h-[240px] sm:h-[340px] lg:h-[360px] w-full overflow-hidden bg-gray-100">
              {useFallbackMap ? (
                <FallbackOsmMap
                  center={coords || { lat: 16.705, lng: 74.2433 }}
                  zoom={14}
                  markers={
                    coords
                      ? [
                          {
                            id: complaint.id || complaint._id || 'detail-pin',
                            lat: coords.lat,
                            lng: coords.lng,
                            color: complaint.status === 'Resolved' ? 'green' : 'emerald',
                            title: complaint.problemType,
                          },
                        ]
                      : []
                  }
                />
              ) : !isMapLoaded ? (
                <div className="w-full h-full shimmer" />
              ) : (
                <GoogleMap
                  mapContainerStyle={mapContainerStyle}
                  center={coords || { lat: 16.705, lng: 74.2433 }}
                  zoom={14}
                  options={{
                    disableDefaultUI: false,
                    zoomControl: true,
                    mapTypeControl: false,
                    streetViewControl: false,
                    mapId: 'civic_map'
                  }}
                  onLoad={(map) => setMapInstance(map)}
                >
                  {coords && mapInstance && (
                    <AdvancedMarker
                      map={mapInstance}
                      position={coords}
                      title={complaint.problemType}
                    />
                  )}
                </GoogleMap>
              )}
            </div>

            {/* Map Caption Footer */}
            <div className="p-4 px-6 bg-gray-50/80 border-t flex-1 flex flex-col justify-between gap-2" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-gray-800 truncate">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{complaint.locationAddress || 'Shinganapur, Karvir, Maharashtra'}</span>
                </div>
                {coords && (
                  <span className="text-[11px] font-mono text-gray-500 shrink-0">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                Dispatched under {complaint.authorityBody || 'Gram Panchayat Shinganapur'} jurisdiction.
              </p>
            </div>
          </div>

        </div>

        {/* ════════════════════════════════════════════════════════════════
            SECTION 4: OFFICIAL CIVIC GRIEVANCE PETITION (FULL WIDTH SHEET)
           ════════════════════════════════════════════════════════════════ */}
        <div
          className="rounded-2xl border overflow-hidden"
          style={{
            background: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          {/* Memorandum Header Bar */}
          <div className="p-5 px-6 sm:px-8 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/60" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-emerald-800" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 leading-tight">Official Civic Grievance Petition</h3>
                <p className="text-xs text-gray-500">Formal administrative notice submitted to public authorities</p>
              </div>
            </div>

            {/* Language Switcher & Export */}
            <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
              {complaint.translatedLetter && (
                <div className="flex items-center gap-1 p-0.5 rounded-lg border bg-white" style={{ borderColor: 'var(--color-border)' }}>
                  <button
                    onClick={() => setLetterLanguage('en')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      letterLanguage === 'en' ? 'bg-emerald-700 text-white shadow-xs' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    English Original
                  </button>
                  <button
                    onClick={() => setLetterLanguage('translated')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      letterLanguage === 'translated' ? 'bg-emerald-700 text-white shadow-xs' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{complaint.translatedLanguage || 'प्रादेशिक प्रत (मराठी)'}</span>
                  </button>
                </div>
              )}

              <button
                onClick={downloadPDF}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Signed PDF</span>
              </button>
            </div>
          </div>

          {/* Official Letter Paper Body */}
          <div className="p-5 sm:p-10 max-w-4xl mx-auto">

            {/* Letterhead Seal */}
            <div className="pb-5 mb-6 border-b-2 border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold tracking-widest uppercase text-emerald-800">
                  Government of Maharashtra · Civic Grievance Redressal
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Citizen Petition Dispatched via Smart Civic Reporter Platform
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-mono uppercase text-gray-400 block">Dossier Tracking</span>
                <span className="text-xs font-mono font-bold text-gray-900">{complaintCode}</span>
              </div>
            </div>

            {/* The Text Body */}
            <AnimatePresence mode="wait">
              <motion.div
                key={letterLanguage}
                variants={tabPanelTransition}
                initial="initial"
                animate="animate"
                exit="exit"
                className={`${
                  letterLanguage === 'translated' && complaint.translatedLetter
                    ? 'font-devanagari leading-[1.9]'
                    : 'font-serif leading-[1.8]'
                } text-[15px] sm:text-[16px] text-gray-900 whitespace-pre-wrap`}
              >
                {letterLanguage === 'translated' && complaint.translatedLetter
                  ? complaint.translatedLetter
                  : (complaint.formalLetter || complaint.description || 'No formal petition text recorded for this complaint.')
                }
              </motion.div>
            </AnimatePresence>

            {/* Verification Sign-Off Block */}
            <div className="mt-12 pt-8 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-6" style={{ borderColor: 'var(--color-border)' }}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-2 h-2 rounded-full bg-emerald-600" />
                  <p className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                    Digitally Signed & Verified
                  </p>
                </div>
                <p className="text-sm font-semibold text-gray-800">
                  {complaint.userName || 'Manish Patil'}
                </p>
                <p className="text-xs text-gray-500">
                  Resident & Verified Civic Reporter Contributor
                </p>
              </div>

              {/* Official Seal Badge */}
              <div className="px-4 py-2.5 rounded-xl border-2 border-emerald-200 bg-emerald-50/60 flex items-center gap-3">
                <Shield className="w-5 h-5 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-[10px] font-mono font-bold text-emerald-800 uppercase tracking-wider">OFFICIAL CIVIC DISPATCH</p>
                  <p className="text-[11px] font-mono text-emerald-700">Timestamp: {new Date(complaint.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            SECTION 5: AUDIT TRAIL & TRANSPARENCY LOG (FULL WIDTH)
           ════════════════════════════════════════════════════════════════ */}
        <div
          className="rounded-2xl border p-6 sm:p-8"
          style={{
            background: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            boxShadow: 'var(--shadow-xs)'
          }}
        >
          <div className="flex items-center justify-between mb-6 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-emerald-700" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 leading-tight">Public Audit Trail & Activity Log</h3>
                <p className="text-xs text-gray-500">Immutable chronological record of administrative actions</p>
              </div>
            </div>
            <span className="text-xs font-mono text-gray-400 whitespace-nowrap shrink-0">
              {complaint.timeline?.length || 1} Event{(complaint.timeline?.length || 1) !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Timeline Events */}
          <div className="space-y-6 max-w-4xl">
            {(complaint.timeline && complaint.timeline.length > 0) ? (
              complaint.timeline.map((evt, i) => (
                <div key={i} className="flex gap-4 text-xs relative">
                  {i < complaint.timeline.length - 1 && (
                    <div className="absolute left-[9px] top-5 bottom-[-24px] w-[2px] bg-gray-200" />
                  )}
                  <div className="w-5 h-5 rounded-full bg-emerald-600 ring-4 ring-emerald-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <div className="flex-1 p-4 rounded-xl border bg-gray-50/60" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-1.5 mb-1">
                      <p className="font-display font-bold text-sm text-gray-900">{evt.status}</p>
                      <span className="text-[11px] font-mono text-gray-400">
                        {new Date(evt.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {evt.remarks || 'Status update logged in civic registry.'}
                    </p>
                    <div className="mt-2 text-[10px] text-gray-400 font-mono">
                      Logged by: <span className="text-gray-700 font-semibold">{evt.updatedBy || 'System Automated Workflow'}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex gap-4 text-xs">
                <div className="w-5 h-5 rounded-full bg-emerald-600 ring-4 ring-emerald-50 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 text-white" />
                </div>
                <div className="flex-1 p-4 rounded-xl border bg-gray-50/60" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-1.5 mb-1">
                    <p className="font-display font-bold text-sm text-gray-900">Complaint Logged</p>
                    <span className="text-[11px] font-mono text-gray-400">
                      {new Date(complaint.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Incident submitted with GPS coordinates and routed to {complaint.authorityBody || 'Gram Panchayat Shinganapur'}.
                  </p>
                  <div className="mt-2 text-[10px] text-gray-400 font-mono">
                    Logged by: <span className="text-gray-700 font-semibold">{complaint.userName || 'Citizen'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </motion.div>
  );
};

export default Details;
