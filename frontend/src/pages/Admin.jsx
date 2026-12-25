import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';
import { 
  ShieldCheck, CheckCircle2, Clock, AlertTriangle, MapPin, 
  User, X, Users, Trash2, Shield, Check, XCircle, 
  BarChart3, Map, FileText, RefreshCw, Download,
  TrendingUp, Activity, Filter, Search, Mail, Copy,
  Camera, UploadCloud
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { 
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { GoogleMap, InfoWindowF } from '@react-google-maps/api';
import { useCivicGoogleMaps } from '../config/googleMaps';
import AdvancedMarker from '../components/AdvancedMarker';
import FallbackOsmMap from '../components/FallbackOsmMap';
import FadeImage from '../components/FadeImage';
import html2pdf from 'html2pdf.js';
import PDFReport from '../components/Admin/PDFReport';
import { copyToClipboard } from '../utils/clipboard';
import {
  getComplaints,
  getUsers,
  getAdminRequests,
  updateComplaint,
  deleteComplaint,
  promoteUser,
  demoteUser,
  approveAdminRequest,
  rejectAdminRequest,
  sendComplaintEmail,
  updateUserReputation,
  uploadImage
} from '../services/api';
import Badge from '../components/Badge';
import {
  StatsGridSkeleton,
  ChartCardSkeleton,
  AdminTableSkeleton,
  MapPanelSkeleton,
  UserProfileSkeleton,
} from '../components/Skeletons';
import {
  pageTransition,
  tabPanelTransition,
  modalBackdropMotion,
  modalDialogMotion,
  CIVIC_EASE,
} from '../utils/motion';

const STATUS_COLORS = { 'Pending': '#D97706', 'In Progress': '#0284C7', 'Resolved': '#08745A' };

// Animated Counter Component
const AnimatedCounter = ({ value, duration = 0.6 }) => {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(count, value, {
      duration,
      ease: CIVIC_EASE,
    });
    return controls.stop;
  }, [value, count, duration]);

  useEffect(() => {
    return rounded.on("change", (v) => setDisplayValue(v));
  }, [rounded]);

  return <span>{displayValue.toLocaleString()}</span>;
};

// Stat Card Component — Civic Clarity version
const StatCard = ({ value, label, icon: Icon, color }) => {
  const colorConfig = {
    emerald: { bg: 'var(--color-brand-050)',    icon: 'var(--color-brand-700)' },
    blue:    { bg: 'var(--color-info-soft)',    icon: 'var(--color-info)' },
    amber:   { bg: 'var(--color-warning-soft)', icon: 'var(--color-warning)' },
    red:     { bg: 'var(--color-danger-soft)',  icon: 'var(--color-danger)' },
  };
  const cfg = colorConfig[color] || colorConfig.emerald;

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between mb-2.5">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: cfg.bg }}
        >
          <Icon className="w-4 h-4" style={{ color: cfg.icon }} />
        </div>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/80" />
      </div>
      <p className="kpi-value tabular-nums text-[var(--color-text)]">
        <AnimatedCounter value={value} />
      </p>
      <p className="kpi-label mt-0.5 truncate">{label}</p>
    </div>
  );
};

// Map details
const mapContainerStyle = { width: '100%', height: '100%' };
const defaultCenter = { lat: 20.5937, lng: 78.9629 };

const Admin = () => {
  const { userData } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'complaints' | 'flagged' | 'map' | 'users'
  
  // Complaints State
  const [complaints, setComplaints] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [loadingComplaints, setLoadingComplaints] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState(null); // 'resolve', 'verification', 'remark'
  const [modalTarget, setModalTarget] = useState(null);
  const [modalInput, setModalInput] = useState(''); // afterUrl or remark

  // Users State
  const [users, setUsers] = useState([]);
  const [adminRequests, setAdminRequests] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedMapMarker, setSelectedMapMarker] = useState(null);
  const [adminMapInstance, setAdminMapInstance] = useState(null);
  
  // PDF Reference
  const pdfRef = useRef();
  const [printingComplaint, setPrintingComplaint] = useState(null);

  // Resolve image upload state
  const [resolveFile, setResolveFile] = useState(null);
  const [resolvePreview, setResolvePreview] = useState(null);
  const [resolveUploading, setResolveUploading] = useState(false);
  const resolveInputRef = useRef(null);
  const resolveCameraRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);

  const severityValue = { High: 3, Medium: 2, Low: 1 };

  const { isLoaded, useFallback: useFallbackMap } = useCivicGoogleMaps();

  const fetchComplaints = async () => {
    try {
      const res = await getComplaints();
      const sorted = res.data.sort((a, b) => {
        const valA = severityValue[a.severity] || severityValue[a.severity?.charAt(0).toUpperCase() + a.severity?.slice(1)] || 2;
        const valB = severityValue[b.severity] || severityValue[b.severity?.charAt(0).toUpperCase() + b.severity?.slice(1)] || 2;
        if (valA !== valB) {
          return valB - valA;
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
      setComplaints(sorted);
    } catch (err) {
      console.error("fetchComplaints error:", err);
      toast.error('Failed to load complaints');
    } finally {
      setLoadingComplaints(false);
    }
  };

  const fetchUsersData = async () => {
    setLoadingUsers(true);
    try {
      const [usersRes, reqsRes] = await Promise.all([
        getUsers(),
        getAdminRequests()
      ]);
      setUsers(usersRes.data);
      setAdminRequests(reqsRes.data);
    } catch (err) {
      console.error("fetchUsersData error:", err);
      toast.error('Failed to load users data');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
    fetchUsersData();
  }, []);

  // --- Complaints Actions ---

  const handleStatusChange = async (id, currentStatus, newStatus) => {
    if (currentStatus === newStatus) return;
    
    if (newStatus === 'Resolved') {
      setModalTarget({ id, currentStatus, newStatus });
      setModalType('resolve');
      setModalInput('');
      setResolveFile(null);
      setResolvePreview(null);
      setModalOpen(true);
      return;
    }

    try {
      await updateComplaint(id, { status: newStatus });
      toast.success(`Status updated to ${newStatus}`);
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const handleResolveFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setResolveFile(file);
    setResolvePreview(URL.createObjectURL(file));
  };

  const submitModal = async () => {
    if (!modalTarget) return;
    try {
      if (modalType === 'resolve') {
        let afterImageUrl = '';
        if (resolveFile) {
          setResolveUploading(true);
          toast.loading('Uploading evidence image...', { id: 'resolve-upload' });
          try {
            const uploadRes = await uploadImage(resolveFile);
            afterImageUrl = uploadRes.data.imageUrl;
            toast.success('Image uploaded!', { id: 'resolve-upload' });
          } catch (uploadErr) {
            toast.error('Image upload failed. Resolving without image.', { id: 'resolve-upload' });
          } finally {
            setResolveUploading(false);
          }
        }
        const res = await updateComplaint(modalTarget.id, {
          status: 'Resolved',
          afterImageUrl: afterImageUrl || '',
        });
        if (res.data && res.data.emailSent === false) {
          toast.error(`Issue marked as Resolved, but email failed: ${res.data.emailError || 'SMTP Error'}`, { id: 'resolve-status', duration: 6000 });
        } else {
          toast.success('Issue marked as Resolved ✅', { id: 'resolve-status' });
        }
        setResolveFile(null);
        setResolvePreview(null);
      } else if (modalType === 'verification') {
        await updateComplaint(modalTarget.id, {
          verificationStatus: modalTarget.newVerification,
          adminRemarks: modalInput || `Verification status overridden to ${modalTarget.newVerification}`
        });
        toast.success('Verification updated overrides saved.');
      } else if (modalType === 'remark') {
         await updateComplaint(modalTarget.id, {
           adminRemarks: modalInput
         });
         toast.success('Remark added to timeline!');
      }
      setModalOpen(false);
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to process modal action');
    }
  };

  const openVerificationModal = (c, newStatus) => {
    setModalTarget({ id: c.id || c._id, newVerification: newStatus });
    setModalType('verification');
    setModalInput('');
    setModalOpen(true);
  };
  
  const openRemarkModal = (c) => {
      setModalTarget({ id: c.id || c._id });
      setModalType('remark');
      setModalInput('');
      setModalOpen(true);
  };

  const openLetterModal = (c) => {
      setModalTarget({ 
        formalLetter: c.formalLetter, 
        translatedLetter: c.translatedLetter, 
        language: c.translatedLanguage,
        id: c.id || c._id
      });
      setModalType('letter');
      setModalOpen(true);
  };

  const handleDeleteComplaint = async (id) => {
    if (!window.confirm("Delete this complaint? This cannot be undone.")) return;
    try {
      await deleteComplaint(id);
      toast.success("Complaint deleted successfully");
      fetchComplaints();
    } catch (err) {
      toast.error("Failed to delete complaint");
    }
  };

  // Mark as Spam + update reputation
  const handleMarkSpam = async (complaint) => {
    if (!window.confirm(`Mark this complaint as SPAM? This will penalize the user's reputation.`)) return;
    try {
      await updateComplaint(complaint.id || complaint._id, {
        verificationStatus: 'Spam',
        adminRemarks: 'Marked as spam by admin'
      });
      // Update user reputation
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'spam');
        } catch {}
      }
      toast.success('Complaint marked as spam \u26a0\ufe0f');
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to mark as spam');
    }
  };

  // Approve complaint + update reputation
  const handleApproveComplaint = async (complaint) => {
    try {
      await updateComplaint(complaint.id || complaint._id, {
        verificationStatus: 'Verified',
        spamStatus: 'clean',
        adminRemarks: 'Verified by admin'
      });
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'valid');
        } catch {}
      }
      toast.success('Complaint verified \u2705');
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to verify complaint');
    }
  };

  // Reject complaint + update reputation
  const handleRejectComplaint = async (complaint) => {
    try {
      await updateComplaint(complaint.id || complaint._id, {
        verificationStatus: 'Rejected',
        adminRemarks: 'Rejected by admin'
      });
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'rejected');
        } catch {}
      }
      toast.success('Complaint rejected');
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to reject complaint');
    }
  };

  const handleSendEmail = async (complaint) => {
    let targetEmail = complaint.userEmail;
    if (!targetEmail) {
      targetEmail = window.prompt("No user email is associated with this complaint. Please enter an email address to send the resolution to:");
      if (!targetEmail) return;
    } else {
      if (!window.confirm(`Send resolution email to ${targetEmail}?`)) return;
    }
    
    toast.loading('Sending email...', { id: 'email-toast' });
    try {
      await sendComplaintEmail(complaint.id || complaint._id, { emailType: 'resolved', targetEmail });
      toast.success(`Email sent successfully to ${targetEmail}!`, { id: 'email-toast' });
    } catch (err) {
      toast.error('Failed to send email', { id: 'email-toast' });
    }
  };

  const downloadPDF = (complaint) => {
    setPrintingComplaint(complaint);
    toast.loading('Generating PDF...', { id: 'pdf-toast' });
    
    setTimeout(() => {
      const element = pdfRef.current;
      const opt = {
        margin:       10,
        filename:     `Complaint_${complaint.id || complaint._id}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      html2pdf().from(element).set(opt).save().then(() => {
        toast.success('PDF Downloaded!', { id: 'pdf-toast' });
        setPrintingComplaint(null);
      }).catch(err => {
        toast.error('Failed to generate PDF', { id: 'pdf-toast' });
        setPrintingComplaint(null);
      });
    }, 1000); // 1 second buffer for images to render
  };

  // --- Users Actions ---

  const handlePromote = async (uid, name) => {
    if (!window.confirm(`Promote ${name} to Admin?`)) return;
    try { await promoteUser(uid); toast.success(`${name} is now an Admin`); fetchUsersData(); } catch (err) { toast.error("Failed"); }
  };
  const handleDemote = async (uid, name) => {
    if (uid === userData?.uid) return toast.error("You cannot demote yourself.");
    if (!window.confirm(`Demote Admin ${name} to Citizen?`)) return;
    try { await demoteUser(uid); toast.success(`${name} is now a Citizen`); fetchUsersData(); } catch (err) { toast.error("Failed"); }
  };
  const handleApproveRequest = async (uid, name) => {
    try { await approveAdminRequest(uid); toast.success(`${name}'s request approved`); fetchUsersData(); } catch (err) { toast.error('Failed'); }
  };
  const handleRejectRequest = async (uid, name) => {
    try { await rejectAdminRequest(uid); toast.success(`${name}'s request rejected`); fetchUsersData(); } catch (err) { toast.error('Failed'); }
  };

  // --- Analytics Data Prep ---
  const statusCounts = [
    { name: 'Pending', value: complaints.filter(c => c.status === 'Pending').length },
    { name: 'In Progress', value: complaints.filter(c => c.status === 'In Progress').length },
    { name: 'Resolved', value: complaints.filter(c => c.status === 'Resolved').length },
  ];

  const priorityCounts = [
    { name: 'High', value: complaints.filter(c => c.severity === 'High').length },
    { name: 'Medium', value: complaints.filter(c => c.severity === 'Medium').length },
    { name: 'Low', value: complaints.filter(c => c.severity === 'Low').length },
  ];

  const flaggedComplaints = complaints.filter(c => 
    c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious'
  );

  const spamComplaints = complaints.filter(c => 
    c.spamStatus === 'spam' || c.verificationStatus === 'Spam'
  );


  const navTabs = [
    { id: 'dashboard',  icon: BarChart3,     label: 'Dashboard' },
    { id: 'complaints', icon: AlertTriangle,  label: 'Complaints' },
    { id: 'flagged',    icon: Shield,         label: 'Flagged' },
    { id: 'map',        icon: Map,            label: 'Map Clustering' },
    { id: 'users',      icon: Users,          label: 'Access Control' },
  ];

  const filteredComplaints = complaints.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    const idStr = String(c.id || c._id || '').toLowerCase();
    const typeStr = String(c.problemType || '').toLowerCase();
    const emailStr = String(c.userEmail || '').toLowerCase();
    const matchesSearch = !q || idStr.includes(q) || typeStr.includes(q) || emailStr.includes(q);
    const matchesStatus = filterStatus === 'All' || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const isInitialLoad = loadingComplaints && complaints.length === 0;
  const isInitialUsersLoad = loadingUsers && users.length === 0;

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-12 bg-[var(--color-canvas)]"
    >
      <div className="civic-container flex flex-col lg:flex-row gap-6 items-start">

      {/* Hidden Print Container for PDF */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        {printingComplaint && <PDFReport ref={pdfRef} complaint={printingComplaint} />}
      </div>

      {/* ── SIDEBAR (Sticky on lg+, compact horizontal bar below lg) ── */}
      <aside className="w-full lg:w-60 shrink-0 lg:sticky lg:top-20 rounded-2xl overflow-hidden flex flex-col shadow-sm border border-[#0C4A39]/20">
        {/* Sidebar header — dark emerald */}
        <div className="p-4 lg:p-5 lg:pb-4 bg-[#0C4A39]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-white/12">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-white leading-tight truncate">
                  Admin Portal
                </h2>
                <p className="text-[11px] text-white/55 truncate">Civic Operations</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                fetchComplaints();
                fetchUsersData();
              }}
              title="Refresh admin records"
              aria-label="Refresh admin records"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingComplaints ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Quick stats in sidebar header */}
          <div className="grid grid-cols-2 gap-2 mt-3.5">
            <div className="rounded-lg p-2.5 bg-white/10">
              <p className="font-display text-base sm:text-lg font-bold text-white tabular-nums leading-none">
                {complaints.length}
              </p>
              <p className="text-[10px] mt-1 text-white/60">Total Issues</p>
            </div>
            <div className="rounded-lg p-2.5 bg-white/10">
              <p className="font-display text-base sm:text-lg font-bold tabular-nums leading-none text-[#86EFAC]">
                {complaints.length > 0 ? Math.round((statusCounts[2].value / complaints.length) * 100) : 0}%
              </p>
              <p className="text-[10px] mt-1 text-white/60">Resolved</p>
            </div>
          </div>
        </div>

        {/* Nav items: horizontal scrollable bar below lg, vertical sidebar on lg+ */}
        <nav
          aria-label="Admin Portal Sections"
          className="p-2 lg:p-3 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar bg-[#0F5544]"
        >
          {navTabs.map(({ id, icon: Icon, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative shrink-0 lg:w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer ${
                  active ? 'text-white font-semibold' : 'text-white/65 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-nav-active-pill"
                    transition={{ duration: 0.2, ease: CIVIC_EASE }}
                    className="absolute inset-0 rounded-lg bg-white/15"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 relative z-10" />
                <span className="lg:flex-1 text-left whitespace-nowrap relative z-10">{label}</span>
                {id === 'users' && adminRequests.length > 0 && (
                  <span className="relative z-10 text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-red-500 text-white tabular-nums">
                    {adminRequests.length}
                  </span>
                )}
                {id === 'flagged' && flaggedComplaints.length > 0 && (
                  <span className="relative z-10 text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-amber-500 text-white tabular-nums">
                    {flaggedComplaints.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Admin identity footer */}
        <div className="hidden lg:block p-3 pt-2.5 bg-[#0C4A39] border-t border-white/10">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 bg-white/15">
              {userData?.displayName?.[0] || userData?.name?.[0] || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {userData?.displayName || userData?.name || 'Admin'}
              </p>
              <p className="text-[10px] truncate text-white/50">
                {userData?.email || 'admin@civic.gov'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN CONTENT ─────────────────────────────────────── */}
      <main className="flex-1 w-full min-w-0 space-y-6">
        <AnimatePresence mode="wait">

          {/* ── TAB: DASHBOARD ──────────────────────────────── */}
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div>
                <h1
                  className="font-display font-bold tracking-[-0.02em] text-[var(--color-text)]"
                  style={{ fontSize: 'var(--text-h1)' }}
                >
                  Analytics Overview
                </h1>
                <p className="text-xs sm:text-sm mt-0.5 text-[var(--color-text-muted)]">
                  Real-time status breakdown and priority distribution across all jurisdictions.
                </p>
              </div>

              {isInitialLoad ? (
                <StatsGridSkeleton
                  count={6}
                  columns="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6"
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
                  {[
                    { value: complaints.length,        label: 'Total Issues',  icon: Activity,     color: 'emerald' },
                    { value: statusCounts[0].value,    label: 'Pending',       icon: Clock,        color: 'amber'   },
                    { value: statusCounts[1].value,    label: 'In Progress',   icon: TrendingUp,   color: 'blue'    },
                    { value: statusCounts[2].value,    label: 'Resolved',      icon: CheckCircle2, color: 'emerald' },
                    { value: flaggedComplaints.length, label: 'Flagged',       icon: AlertTriangle,color: 'amber'   },
                    { value: spamComplaints.length,    label: 'Spam',          icon: Shield,       color: 'red'     },
                  ].map(({ value, label, icon, color }) => (
                    <StatCard key={label} value={value} label={label} icon={icon} color={color} />
                  ))}
                </div>
              )}

              {!isInitialLoad && complaints.length > 0 && (
                <div className="rounded-xl border border-[var(--color-border)] bg-white p-4 sm:p-5 flex flex-wrap items-center gap-4 sm:gap-6 shadow-xs">
                  <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
                    <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#E6F9F1" strokeWidth="3" />
                      <circle
                        cx="18" cy="18" r="15.9155" fill="none"
                        stroke="#08745A" strokeWidth="3"
                        strokeDasharray={`${Math.round((statusCounts[2].value / complaints.length) * 100)} 100`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums text-[var(--color-brand-700)]">
                      {Math.round((statusCounts[2].value / complaints.length) * 100)}%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[var(--color-text)]">Resolution Rate</p>
                    <p className="text-xs mt-0.5 text-[var(--color-text-muted)]">
                      {statusCounts[2].value} of {complaints.length} complaints resolved
                    </p>
                  </div>
                  <div className="sm:ml-auto flex flex-wrap gap-3 sm:gap-4 text-xs text-[var(--color-text-muted)]">
                    <span><b className="text-[#B42318] tabular-nums">{complaints.filter(c => c.severity === 'High').length}</b> High</span>
                    <span><b className="text-[#946200] tabular-nums">{complaints.filter(c => c.severity === 'Medium').length}</b> Medium</span>
                    <span><b className="text-[#18734E] tabular-nums">{complaints.filter(c => c.severity === 'Low').length}</b> Low</span>
                  </div>
                </div>
              )}

              {isInitialLoad ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <ChartCardSkeleton />
                  <ChartCardSkeleton />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="p-5 rounded-xl border border-[var(--color-border)] bg-white shadow-xs flex flex-col h-[290px] sm:h-[310px]">
                    <div className="mb-3">
                      <h3 className="font-display text-sm font-bold text-[var(--color-text)]">Complaints by Status</h3>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Distribution across workflow stages</p>
                    </div>
                    <div className="flex-1 min-h-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={statusCounts} cx="50%" cy="50%" innerRadius={52} outerRadius={78} paddingAngle={4} dataKey="value" stroke="none">
                            {statusCounts.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.name] || '#6B7280'} />
                            ))}
                          </Pie>
                          <RechartsTooltip contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #E4E8E5', borderRadius: '8px', color: '#17231F', fontSize: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl border border-[var(--color-border)] bg-white shadow-xs flex flex-col h-[290px] sm:h-[310px]">
                    <div className="mb-3">
                      <h3 className="font-display text-sm font-bold text-[var(--color-text)]">Priority Distribution</h3>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Severity breakdown of all complaints</p>
                    </div>
                    <div className="flex-1 min-h-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={priorityCounts} barSize={38}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#F0F4F1" vertical={false} />
                          <XAxis dataKey="name" stroke="#8A9490" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                          <YAxis stroke="#8A9490" tick={{ fontSize: 12 }} allowDecimals={false} axisLine={false} tickLine={false} />
                          <RechartsTooltip contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #E4E8E5', borderRadius: '8px', color: '#17231F', fontSize: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                            {priorityCounts.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.name === 'High' ? '#B42318' : entry.name === 'Medium' ? '#946200' : '#08745A'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB: COMPLAINTS */}
          {activeTab === 'complaints' && (
            <motion.div
              key="complaints"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div>
                <h1
                  className="font-display font-bold tracking-[-0.02em] text-[var(--color-text)]"
                  style={{ fontSize: 'var(--text-h1)' }}
                >
                  Complaint Moderation
                </h1>
                <p className="text-xs sm:text-sm mt-0.5 text-[var(--color-text-muted)]">
                  Review, update status, and manage all submitted complaints.
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[var(--color-border)] bg-white shadow-sm">
                <div className="p-4 border-b border-[var(--color-border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative w-full md:w-72">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Search className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      aria-label="Search complaints by ID, category, or email"
                      placeholder="Search by ID, issue, or email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="civic-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar">
                    <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0 mr-1" />
                    {['All', 'Pending', 'In Progress', 'Resolved'].map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setFilterStatus(filter)}
                        className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap font-semibold transition-colors duration-150 cursor-pointer ${
                          filterStatus === filter
                            ? 'bg-[var(--color-brand-700)] text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>

                {isInitialLoad ? (
                  <AdminTableSkeleton rows={5} />
                ) : filteredComplaints.length === 0 ? (
                  <div className="p-10 text-center text-sm text-gray-500">
                    {complaints.length === 0 ? 'No complaints submitted yet.' : 'No complaints match your current search and filter.'}
                  </div>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50/80 text-[11px] font-bold tracking-wider uppercase text-gray-600">
                            <th className="py-3.5 pl-5 pr-3">Issue Details</th>
                            <th className="py-3.5 px-3 text-center">Verification</th>
                            <th className="py-3.5 px-3 text-center">Status</th>
                            <th className="py-3.5 px-3 text-center">Timeline</th>
                            <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {filteredComplaints.map((c) => {
                            const cid = c.id || c._id;
                            return (
                              <tr
                                key={cid}
                                className="hover:bg-gray-50/70 transition-colors"
                                style={{
                                  borderLeft: `3px solid ${
                                    c.severity === 'High'
                                      ? '#B42318'
                                      : c.severity === 'Medium'
                                        ? '#946200'
                                        : '#08745A'
                                  }`,
                                }}
                              >
                                <td className="py-3.5 pl-4 pr-3 max-w-[300px]">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <FadeImage
                                      src={c.imageUrl}
                                      alt={c.problemType || 'Issue photo'}
                                      containerClassName="w-11 h-11 rounded-lg border border-gray-200 shrink-0"
                                      className="w-full h-full object-cover"
                                      crossOrigin="anonymous"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="font-display font-bold text-sm text-gray-900 truncate capitalize">
                                        {c.problemType}
                                      </p>
                                      <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                                        <span className="truncate max-w-[140px]">
                                          {c.userEmail || 'No Email'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            copyToClipboard(cid);
                                            setCopiedId(cid);
                                            setTimeout(() => setCopiedId(null), 2000);
                                          }}
                                          className="inline-flex items-center gap-1 font-mono px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 hover:border-gray-300 text-gray-700 cursor-pointer"
                                          title="Copy Full Complaint ID"
                                        >
                                          #{String(cid).slice(-6)}
                                          {copiedId === cid ? (
                                            <Check className="w-3 h-3 text-emerald-600" />
                                          ) : (
                                            <Copy className="w-3 h-3 text-gray-400" />
                                          )}
                                        </button>
                                      </div>
                                      <span
                                        className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                          c.severity === 'High'
                                            ? 'bg-red-50 text-red-700 border border-red-200'
                                            : c.severity === 'Medium'
                                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        }`}
                                      >
                                        {c.severity} Priority
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-center">
                                  <div className="flex flex-col items-center justify-center gap-1.5">
                                    <Badge>{c.verificationStatus || 'Unknown'}</Badge>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openVerificationModal(c, 'Approved manually')}
                                        title="Approve verification"
                                        aria-label="Approve verification"
                                        className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded cursor-pointer transition-colors"
                                      >
                                        <Check className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openVerificationModal(c, 'Rejected manually')}
                                        title="Reject verification"
                                        aria-label="Reject verification"
                                        className="p-1 bg-red-50 hover:bg-red-100 text-red-600 rounded cursor-pointer transition-colors"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-center">
                                  <select
                                    aria-label={`Change status for ${c.problemType}`}
                                    value={c.status}
                                    onChange={(e) => handleStatusChange(cid, c.status, e.target.value)}
                                    className="text-xs font-semibold rounded-lg px-2.5 py-1.5 outline-none cursor-pointer bg-[var(--color-brand-050)] text-[var(--color-brand-800)] border border-[#B8E5D2]"
                                  >
                                    <option value="Pending">Pending</option>
                                    <option value="In Progress">In Progress</option>
                                    <option value="Resolved">Resolved</option>
                                  </select>
                                </td>

                                <td className="py-3.5 px-3 text-center">
                                  <div className="flex flex-col items-center">
                                    <p className="text-xs font-medium text-gray-600 tabular-nums">
                                      {c.timeline?.length || 0} Event{(c.timeline?.length || 0) !== 1 ? 's' : ''}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => openRemarkModal(c)}
                                      className="text-[11px] font-semibold text-[var(--color-brand-700)] hover:underline mt-0.5 cursor-pointer"
                                    >
                                      + Add Remark
                                    </button>
                                  </div>
                                </td>

                                <td className="py-3.5 pl-3 pr-5 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSendEmail(c)}
                                      className="p-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-700 hover:text-white rounded-lg transition-colors cursor-pointer"
                                      title="Send Resolution Email"
                                      aria-label="Send Resolution Email"
                                    >
                                      <Mail className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openLetterModal(c)}
                                      className="p-2 bg-gray-100 text-gray-700 hover:bg-gray-800 hover:text-white rounded-lg transition-colors cursor-pointer"
                                      title="View Formal Letter"
                                      aria-label="View Formal Letter"
                                    >
                                      <FileText className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComplaint(cid)}
                                      className="p-2 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-lg transition-colors cursor-pointer"
                                      title="Delete Complaint"
                                      aria-label="Delete Complaint"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden divide-y divide-gray-100">
                      {filteredComplaints.map((c) => {
                        const cid = c.id || c._id;
                        return (
                          <div
                            key={cid}
                            className="p-4 space-y-3"
                            style={{
                              borderLeft: `3px solid ${
                                c.severity === 'High'
                                  ? '#B42318'
                                  : c.severity === 'Medium'
                                    ? '#946200'
                                    : '#08745A'
                              }`,
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <FadeImage
                                src={c.imageUrl}
                                alt={c.problemType || 'Issue'}
                                containerClassName="w-14 h-14 rounded-xl border border-gray-200 shrink-0"
                                className="w-full h-full object-cover"
                                crossOrigin="anonymous"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-display font-bold text-sm text-gray-900 capitalize truncate">
                                    {c.problemType}
                                  </p>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                                      c.severity === 'High'
                                        ? 'bg-red-50 text-red-700'
                                        : c.severity === 'Medium'
                                          ? 'bg-amber-50 text-amber-800'
                                          : 'bg-emerald-50 text-emerald-800'
                                    }`}
                                  >
                                    {c.severity}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                  {c.userEmail || 'No Email'}
                                </p>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      copyToClipboard(cid);
                                      setCopiedId(cid);
                                      setTimeout(() => setCopiedId(null), 2000);
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-700"
                                  >
                                    #{String(cid).slice(-6)}
                                    {copiedId === cid ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-gray-400" />}
                                  </button>
                                  <Badge>{c.verificationStatus || 'Unknown'}</Badge>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                              <select
                                aria-label={`Change status for ${c.problemType}`}
                                value={c.status}
                                onChange={(e) => handleStatusChange(cid, c.status, e.target.value)}
                                className="text-xs font-semibold rounded-lg px-2.5 py-1.5 outline-none bg-[var(--color-brand-050)] text-[var(--color-brand-800)] border border-[#B8E5D2]"
                              >
                                <option value="Pending">Pending</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Resolved">Resolved</option>
                              </select>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openRemarkModal(c)}
                                  className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-gray-100 text-gray-700"
                                >
                                  + Remark
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openLetterModal(c)}
                                  className="p-2 bg-gray-100 text-gray-700 rounded-lg"
                                  aria-label="View Letter"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendEmail(c)}
                                  className="p-2 bg-emerald-50 text-emerald-700 rounded-lg"
                                  aria-label="Send Email"
                                >
                                  <Mail className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComplaint(cid)}
                                  className="p-2 bg-red-50 text-red-600 rounded-lg"
                                  aria-label="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB: FLAGGED COMPLAINTS (Moderation Panel) */}
          {activeTab === 'flagged' && (
            <motion.div
              key="flagged"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-xl border border-amber-200 shadow-xs">
                <h1 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2 text-gray-900">
                  <Shield className="w-5 h-5 text-red-600 shrink-0" />
                  <span>Flagged Complaints Moderation</span>
                </h1>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs px-3 py-1 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                    {flaggedComplaints.length} Flagged
                  </span>
                  <span className="text-xs px-3 py-1 rounded-full bg-red-50 text-red-700 font-bold border border-red-200">
                    {spamComplaints.length} Spam
                  </span>
                </div>
              </div>

              {isInitialLoad ? (
                <AdminTableSkeleton rows={3} />
              ) : flaggedComplaints.length === 0 ? (
                <div className="p-10 text-center rounded-2xl border border-[var(--color-border)] bg-white shadow-xs">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3 opacity-80" />
                  <h3 className="font-display text-lg font-bold mb-1 text-gray-900">All Clear</h3>
                  <p className="text-sm text-gray-500">No flagged complaints requiring moderation.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {flaggedComplaints.map((c) => (
                    <div
                      key={c.id || c._id}
                      className="rounded-2xl border border-amber-200 bg-white overflow-hidden shadow-sm p-4 sm:p-6"
                    >
                      <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                        <div className="relative w-full sm:w-28 h-40 sm:h-28 rounded-xl overflow-hidden shrink-0 border border-gray-200">
                          <FadeImage
                            src={c.imageUrl}
                            alt={c.problemType || 'Flagged evidence'}
                            containerClassName="w-full h-full"
                            className="w-full h-full object-cover"
                            crossOrigin="anonymous"
                          />
                          <div className="absolute top-2 right-2 px-2 py-0.5 bg-red-600 text-[9px] font-bold rounded text-white">
                            FLAGGED
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 w-full">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <h4 className="font-display font-bold text-base sm:text-lg text-gray-900 truncate capitalize">
                              {c.problemType}
                            </h4>
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold shrink-0 ${
                                c.severity === 'High'
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : c.severity === 'Medium'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {c.severity}
                            </span>
                          </div>

                          <p className="text-xs mb-3 line-clamp-2 text-gray-600">{c.description}</p>

                          <div className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 mb-3">
                            <p className="text-[11px] font-bold text-red-700 uppercase tracking-wider mb-0.5">
                              Flag Reason
                            </p>
                            <p className="text-xs sm:text-sm text-red-900 font-medium">
                              {c.flagReason || 'No reason specified'}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 text-xs">
                            <div
                              className={`p-2.5 rounded-lg border ${
                                c.imageValidation?.isValid === false
                                  ? 'bg-red-50 border-red-200'
                                  : 'bg-emerald-50 border-emerald-200'
                              }`}
                            >
                              <p className="font-semibold text-gray-500 mb-0.5">Image Valid</p>
                              <p className={`font-bold ${c.imageValidation?.isValid === false ? 'text-red-700' : 'text-emerald-800'}`}>
                                {c.imageValidation?.isValid === false ? 'No' : 'Verified'}
                              </p>
                            </div>

                            <div
                              className={`p-2.5 rounded-lg border ${
                                c.locationVerified
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : 'bg-amber-50 border-amber-200'
                              }`}
                            >
                              <p className="font-semibold text-gray-500 mb-0.5">Location</p>
                              <p className={`font-bold ${c.locationVerified ? 'text-emerald-800' : 'text-amber-800'}`}>
                                {c.locationVerified ? 'Verified' : `${c.locationDistance || 0} km away`}
                              </p>
                            </div>

                            <div
                              className={`p-2.5 rounded-lg border ${
                                c.categoryMatch?.matches === false
                                  ? 'bg-red-50 border-red-200'
                                  : 'bg-emerald-50 border-emerald-200'
                              }`}
                            >
                              <p className="font-semibold text-gray-500 mb-0.5">Category</p>
                              <p className={`font-bold ${c.categoryMatch?.matches === false ? 'text-red-700' : 'text-emerald-800'}`}>
                                {c.categoryMatch?.matches === false ? 'Mismatch' : 'Match'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-3 text-xs text-gray-500">
                            <User className="w-3.5 h-3.5" />
                            <span>{c.userName || 'Anonymous'}</span>
                            <span>•</span>
                            <span className="truncate">{c.userEmail || 'No email'}</span>
                            <span>•</span>
                            <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 mt-4 pt-4 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => handleApproveComplaint(c)}
                          className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-700 hover:text-white border border-emerald-200 transition-colors font-semibold text-xs sm:text-sm cursor-pointer"
                        >
                          <Check className="w-4 h-4" /> Accept
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRejectComplaint(c)}
                          className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-600 hover:text-white border border-amber-200 transition-colors font-semibold text-xs sm:text-sm cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" /> Reject
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMarkSpam(c)}
                          className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-600 hover:text-white border border-red-200 transition-colors font-semibold text-xs sm:text-sm cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4" /> Mark Spam
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteComplaint(c.id || c._id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gray-100 text-gray-600 hover:bg-red-100 hover:text-red-700 border border-gray-200 transition-colors cursor-pointer"
                          title="Delete"
                          aria-label="Delete flagged complaint"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB: MAP CLUSTERING */}
          {activeTab === 'map' && (
            <motion.div
              key="map"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-4 rounded-xl border border-[var(--color-border)] shadow-xs">
                <h1 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2 text-gray-900">
                  <MapPin className="w-5 h-5 text-[var(--color-brand-700)]" />
                  <span>Map Validation & Clustering</span>
                </h1>
                <span className="text-xs font-medium text-gray-500">
                  Showing {complaints.filter((c) => c.location?.lat).length} geo-tagged reports
                </span>
              </div>

              {useFallbackMap ? (
                <div className="rounded-2xl overflow-hidden border border-[var(--color-border)] bg-white shadow-sm h-[380px] sm:h-[500px] relative">
                  <FallbackOsmMap
                    center={defaultCenter}
                    zoom={5}
                    fitToMarkers
                    markers={complaints
                      .filter((c) => c.location?.lat && c.location?.lng)
                      .map((c) => ({
                        id: c.id || c._id,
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
                    onMarkerClick={(m) => setSelectedMapMarker(m.data)}
                  >
                    {selectedMapMarker && (
                      <div className="absolute top-3 left-3 max-w-[230px] rounded-xl bg-white/95 backdrop-blur-xs border border-gray-200 shadow-lg p-3 text-gray-900">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="font-bold text-sm capitalize truncate">{selectedMapMarker.problemType}</p>
                          <button
                            type="button"
                            onClick={() => setSelectedMapMarker(null)}
                            className="text-gray-400 hover:text-gray-700 text-xs leading-none px-1"
                            aria-label="Close popup"
                          >
                            ×
                          </button>
                        </div>
                        <p className="text-xs text-gray-600 truncate">{selectedMapMarker.locationAddress}</p>
                        <div className="mt-2 text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 inline-block">
                          {selectedMapMarker.status}
                        </div>
                      </div>
                    )}
                  </FallbackOsmMap>
                </div>
              ) : !isLoaded ? (
                <MapPanelSkeleton heightClass="h-[380px] sm:h-[500px]" />
              ) : (
                <div className="rounded-2xl overflow-hidden border border-[var(--color-border)] bg-white shadow-sm h-[380px] sm:h-[500px] relative">
                  <GoogleMap
                    mapContainerStyle={mapContainerStyle}
                    center={defaultCenter}
                    zoom={5}
                    options={{ disableDefaultUI: false, zoomControl: true, mapId: 'civic_map' }}
                    onLoad={(map) => setAdminMapInstance(map)}
                  >
                    {adminMapInstance &&
                      complaints.map((c) => {
                        if (!c.location || !c.location.lat) return null;
                        return (
                          <AdvancedMarker
                            key={c.id || c._id}
                            map={adminMapInstance}
                            position={{ lat: c.location.lat, lng: c.location.lng }}
                            onClick={() => setSelectedMapMarker(c)}
                          />
                        );
                      })}
                    {selectedMapMarker && (
                      <InfoWindowF
                        position={{ lat: selectedMapMarker.location.lat, lng: selectedMapMarker.location.lng }}
                        onCloseClick={() => setSelectedMapMarker(null)}
                      >
                        <div className="p-2 text-gray-900 max-w-[200px]">
                          <p className="font-bold text-sm mb-1 capitalize">{selectedMapMarker.problemType}</p>
                          <p className="text-xs text-gray-600 truncate">{selectedMapMarker.locationAddress}</p>
                          <div className="mt-2 text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 inline-block">
                            {selectedMapMarker.status}
                          </div>
                        </div>
                      </InfoWindowF>
                    )}
                  </GoogleMap>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB: USERS */}
          {activeTab === 'users' && (
            <motion.div
              key="users"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div>
                <h1
                  className="font-display font-bold tracking-[-0.02em] text-[var(--color-text)]"
                  style={{ fontSize: 'var(--text-h1)' }}
                >
                  User Access Management
                </h1>
                <p className="text-xs sm:text-sm mt-0.5 text-[var(--color-text-muted)]">
                  Approve administrator requests and manage user roles across the platform.
                </p>
              </div>

              {adminRequests.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-amber-950 mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-700" />
                    <span>Pending Admin Requests ({adminRequests.length})</span>
                  </h3>
                  <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {adminRequests.map((req) => (
                      <div key={req.id} className="bg-white p-3.5 rounded-xl flex items-center justify-between gap-2 border border-amber-200 shadow-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-gray-900 truncate">{req.name}</p>
                          <p className="text-xs text-gray-500 truncate">{req.email}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(req.uid, req.name)}
                            className="p-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-700 hover:text-white rounded-lg transition-colors cursor-pointer"
                            aria-label="Approve admin request"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(req.uid, req.name)}
                            className="p-2 bg-gray-100 text-gray-600 hover:bg-red-600 hover:text-white rounded-lg transition-colors cursor-pointer"
                            aria-label="Reject admin request"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isInitialUsersLoad ? (
                <UserProfileSkeleton rows={5} />
              ) : (
                <div className="rounded-2xl overflow-hidden border border-[var(--color-border)] bg-white shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50/80 text-[11px] font-bold tracking-wider uppercase text-gray-600">
                          <th className="py-3.5 pl-5 pr-3">User</th>
                          <th className="py-3.5 px-3">Role</th>
                          <th className="py-3.5 pl-3 pr-5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {users.map((u) => (
                          <tr key={u.id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="py-3.5 pl-5 pr-3 max-w-[240px]">
                              <p className="font-bold text-sm text-gray-900 truncate">
                                {u.name || 'Anonymous User'}
                              </p>
                              <p className="text-xs text-gray-500 truncate">{u.email}</p>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold rounded-full ${
                                  u.role === 'admin'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {u.role === 'admin' ? 'Admin' : 'Citizen'}
                              </span>
                            </td>
                            <td className="py-3.5 pl-3 pr-5 text-right">
                              {u.role === 'admin' ? (
                                <button
                                  type="button"
                                  onClick={() => handleDemote(u.uid, u.name)}
                                  disabled={u.uid === userData?.uid}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 text-gray-700 hover:bg-amber-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Demote
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handlePromote(u.uid, u.name)}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--color-brand-050)] text-[var(--color-brand-800)] hover:bg-[var(--color-brand-700)] hover:text-white border border-[#B8E5D2] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Make Admin
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Multipurpose Action Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            variants={modalBackdropMotion}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              variants={modalDialogMotion}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className={`p-5 sm:p-7 rounded-2xl w-full ${
                modalType === 'letter' ? 'max-w-2xl' : 'max-w-md'
              } space-y-5 border border-[var(--color-border)] bg-white shadow-xl`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg sm:text-xl font-bold text-gray-900">
                  {modalType === 'resolve' && 'Resolve Issue'}
                  {modalType === 'verification' && 'Override Verification'}
                  {modalType === 'remark' && 'Add Timeline Remark'}
                  {modalType === 'letter' && 'Formal Complaint Letter'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modalType === 'resolve' && (
                <>
                  <p className="text-sm text-gray-600">
                    Upload or capture a photo showing the resolved issue as evidence.
                  </p>

                  <input
                    ref={resolveInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleResolveFileChange}
                    className="hidden"
                  />
                  <input
                    ref={resolveCameraRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleResolveFileChange}
                    className="hidden"
                  />

                  {resolvePreview ? (
                    <div className="relative w-full rounded-xl overflow-hidden border border-gray-200 group">
                      <img src={resolvePreview} alt="Evidence" className="w-full h-48 object-cover" />
                      <button
                        type="button"
                        aria-label="Remove resolution photo"
                        onClick={() => {
                          setResolveFile(null);
                          setResolvePreview(null);
                        }}
                        className="absolute top-2.5 right-2.5 bg-black/70 text-white p-2 rounded-full hover:bg-red-600 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 bg-emerald-700 text-[11px] font-bold rounded-full text-white flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Evidence Ready
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <button
                        type="button"
                        onClick={() => resolveInputRef.current?.click()}
                        className="w-full border-2 border-dashed border-gray-300 hover:border-emerald-600 hover:bg-emerald-50/40 rounded-xl p-6 sm:p-8 flex flex-col items-center justify-center cursor-pointer transition-colors group"
                      >
                        <div className="p-3 bg-emerald-50 rounded-full mb-2.5">
                          <UploadCloud className="w-7 h-7 text-emerald-700" />
                        </div>
                        <p className="text-sm font-semibold text-gray-800">Click to browse files</p>
                        <p className="text-xs mt-1 text-gray-500">JPG, PNG up to 10MB</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => resolveCameraRef.current?.click()}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--color-brand-050)] text-[var(--color-brand-800)] rounded-xl border border-[#B8E5D2] hover:bg-emerald-100 transition-colors font-semibold text-sm cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Take Photo with Camera</span>
                      </button>
                    </div>
                  )}
                </>
              )}

              {modalType === 'verification' && (
                <>
                  <p className="text-sm text-gray-600">
                    Add an optional remark for overriding status to <b>{modalTarget?.newVerification}</b>.
                  </p>
                  <textarea
                    value={modalInput}
                    onChange={(e) => setModalInput(e.target.value)}
                    placeholder="Reason for override..."
                    className="civic-input w-full rounded-xl px-4 py-3 resize-none h-24 text-sm"
                  />
                </>
              )}

              {modalType === 'remark' && (
                <>
                  <p className="text-sm text-gray-600">
                    This remark will be visible in the complaint timeline and public dossier.
                  </p>
                  <textarea
                    value={modalInput}
                    onChange={(e) => setModalInput(e.target.value)}
                    placeholder="Enter details..."
                    className="civic-input w-full rounded-xl px-4 py-3 resize-none h-24 text-sm"
                  />
                </>
              )}

              {modalType === 'letter' && (
                <div className="p-4 sm:p-6 rounded-xl border border-gray-200 bg-gray-50 max-h-[60vh] overflow-y-auto custom-scrollbar">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed font-serif text-gray-800">
                    {modalTarget?.formalLetter || 'No letter was generated for this issue.'}
                  </div>
                  {modalTarget?.translatedLetter && (
                    <div className="mt-5 pt-5 border-t border-gray-200">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                        Translated Version ({modalTarget?.language || 'Regional'})
                      </p>
                      <div className="whitespace-pre-wrap text-sm leading-relaxed font-devanagari text-gray-800">
                        {modalTarget?.translatedLetter}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                {modalType !== 'letter' && (
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="flex-1 min-h-[42px] py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                {modalType !== 'letter' ? (
                  <button
                    type="button"
                    onClick={submitModal}
                    disabled={resolveUploading}
                    className="civic-btn flex-1 min-h-[42px] py-2.5 rounded-xl bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] text-white text-sm font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {resolveUploading ? 'Uploading...' : 'Confirm'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => downloadPDF(modalTarget)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="flex-1 min-h-[42px] py-2.5 rounded-xl font-bold text-sm bg-gray-100 text-gray-800 hover:bg-gray-200 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      </div>
    </motion.div>
  );
};

export default Admin;