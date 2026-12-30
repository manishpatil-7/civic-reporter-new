import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Camera, Home, Map, ShieldAlert, LogIn, LogOut, User,
  Menu, X, FileText, Shield, Bell, Check, Leaf, Globe, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LanguageContext';
import { getNotifications, markNotificationAsRead } from '../services/api';
import { formatLocalizedNotification } from '../utils/departments';
import { NotificationListSkeleton } from './Skeletons';
import { CIVIC_EASE, TIMINGS, dropdownMotion } from '../utils/motion';
import toast from 'react-hot-toast';

const failedNotifUids = new Set();

const Navbar = () => {
  const { user, userData, loading: authLoading, isAdmin, logout } = useAuth();
  const { language, currentLangObj, languages, setLanguage, changeLanguage, t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef(null);
  const mobileDropdownRef = useRef(null);
  const langDropdownRef = useRef(null);
  const notifPollingPausedRef = useRef(false);
  const notifInFlightRef = useRef(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    notifPollingPausedRef.current = Boolean(user?.uid && failedNotifUids.has(user.uid));
    if (authLoading || !user) {
      if (!user) {
        failedNotifUids.clear();
        setNotifications([]);
      }
      return;
    }

    if (notifPollingPausedRef.current) return;

    fetchNotifications(true);
    const interval = setInterval(() => {
      if (!notifPollingPausedRef.current) {
        fetchNotifications(false);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user, authLoading]);

  useEffect(() => {
    setMobileOpen(false);
    setShowNotifications(false);
    setShowLangDropdown(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      const inNotifDesktop = dropdownRef.current && dropdownRef.current.contains(e.target);
      const inNotifMobile = mobileDropdownRef.current && mobileDropdownRef.current.contains(e.target);
      if (!inNotifDesktop && !inNotifMobile) {
        setShowNotifications(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target)) {
        setShowLangDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async (isInitial = false) => {
    if (notifPollingPausedRef.current || notifInFlightRef.current) return;
    notifInFlightRef.current = true;
    if (isInitial) setLoadingNotifications(true);
    try {
      const res = await getNotifications();
      setNotifications(res.data || []);
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        notifPollingPausedRef.current = true;
        if (user?.uid) failedNotifUids.add(user.uid);
      }
    } finally {
      notifInFlightRef.current = false;
      if (isInitial) setLoadingNotifications(false);
    }
  };

  const handleRead = async (id) => {
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      navigate('/');
    } catch (err) {
      console.error(err);
    }
    setMobileOpen(false);
  };

  const closeMobile = () => setMobileOpen(false);

  const DesktopNavItem = ({ to, end = false, icon: Icon, label }) => {
    const isActive = end ? pathname === to : pathname.startsWith(to);
    return (
      <NavLink
        to={to}
        end={end}
        className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
          isActive ? 'text-emerald-800 font-semibold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/70'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="navbar-active-pill"
            transition={{ duration: TIMINGS.card, ease: CIVIC_EASE }}
            className="absolute inset-0 rounded-lg bg-emerald-50 border border-emerald-200/70 -z-10"
          />
        )}
        <Icon className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </NavLink>
    );
  };

  const mobileNavLinkClass = ({ isActive }) =>
    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
      isActive
        ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200/70'
        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
    }`;

  const renderNotificationsMenu = () => (
    <motion.div
      variants={dropdownMotion}
      initial="initial"
      animate="animate"
      exit="exit"
      className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50 origin-top-right"
    >
      <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
        <h3 className="font-semibold text-sm text-gray-900">{t('notifications.title', 'Notifications')}</h3>
        {unreadCount > 0 && (
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            {unreadCount} {t('notifications.newSuffix', 'new')}
          </span>
        )}
      </div>
      <div className="max-h-72 overflow-y-auto custom-scrollbar">
        {loadingNotifications && notifications.length === 0 ? (
          <NotificationListSkeleton count={3} />
        ) : notifications.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-400">
            {t('notifications.empty', 'No notifications yet')}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 flex gap-3 transition-colors duration-150 hover:bg-gray-50 ${!n.read ? 'bg-emerald-50/50' : ''}`}
              >
                <div className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${!n.read ? 'bg-emerald-600' : 'bg-gray-300'}`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm leading-snug ${!n.read ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
                    {formatLocalizedNotification(n.message, t)}
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => handleRead(n.id)}
                    className="p-1 self-start rounded text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                    aria-label={t('notifications.markRead', 'Mark notification as read')}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-white/98 backdrop-blur-md shadow-sm border-b border-gray-200'
          : 'bg-white/95 backdrop-blur-sm border-b border-gray-200/70'
      }`}
    >
      <div className="civic-container-wide h-16 flex items-center justify-between gap-2">
        {/* Brand Logo */}
        <NavLink to="/" className="flex items-center gap-2.5 shrink-0 min-w-0" onClick={closeMobile}>
          <div className="w-8 h-8 bg-emerald-700 rounded-lg flex items-center justify-center shadow-xs shrink-0">
            <Leaf className="w-[18px] h-[18px] text-white" />
          </div>
          <span className="text-base sm:text-lg font-heading font-bold text-gray-900 tracking-tight truncate">
            Civic Reporter
          </span>
        </NavLink>

        {/* Desktop Nav Links (1024px+ to guarantee zero crowding/clipping on 768px) */}
        <div className="hidden lg:flex items-center gap-1">
          <DesktopNavItem to="/" end icon={Home} label={t('nav.home')} />
          <DesktopNavItem to="/dashboard" icon={Map} label={t('nav.dashboard')} />

          {user && (
            <DesktopNavItem to="/my-complaints" icon={FileText} label={t('nav.myComplaints')} />
          )}

          {isAdmin ? (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <DesktopNavItem to="/admin" icon={ShieldAlert} label={t('nav.admin')} />
            </>
          ) : (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <NavLink
                to="/submit"
                onClick={(e) => {
                  if (pathname === '/submit') {
                    e.preventDefault();
                    window.location.reload();
                  }
                }}
                className="civic-btn flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-xs whitespace-nowrap"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{t('nav.report')}</span>
              </NavLink>
            </>
          )}
        </div>

        {/* Desktop Right Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {/* Language Dropdown */}
          <div className="relative" ref={langDropdownRef}>
            <button
              type="button"
              onClick={() => setShowLangDropdown((p) => !p)}
              className="civic-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold shadow-xs whitespace-nowrap cursor-pointer"
              title="Change Language"
              aria-label="Change Language"
              aria-expanded={showLangDropdown}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="font-semibold text-gray-800">{currentLangObj?.nativeName || 'English'}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-150 ${showLangDropdown ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {showLangDropdown && (
                <motion.div
                  variants={dropdownMotion}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50 origin-top-right py-1"
                >
                  <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between bg-gray-50/80">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {t('nav.selectLanguage') || 'Choose Language'}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                      13 Languages
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 custom-scrollbar">
                    {languages.map((lang) => {
                      const isSelected = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (setLanguage) setLanguage(lang.code);
                            else if (changeLanguage) changeLanguage(lang.code);
                            setShowLangDropdown(false);
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2 text-left transition-colors duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50/80 font-bold text-emerald-900 border-l-3 border-emerald-700'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold leading-tight">{lang.nativeName}</span>
                            <span className="text-[10px] text-gray-400 leading-tight">{lang.name}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {user ? (
            <>
              {/* Desktop Notification Bell */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifications((p) => !p)}
                  className="civic-btn relative p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
                  aria-label="Notifications"
                  aria-expanded={showNotifications}
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span
                      className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white"
                      style={{ boxShadow: '0 0 0 2px #fff' }}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                <AnimatePresence>{showNotifications && renderNotificationsMenu()}</AnimatePresence>
              </div>

              {/* User Profile Pill */}
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="civic-btn flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 cursor-pointer"
                title="Go to Dashboard"
              >
                <div className="w-7 h-7 bg-emerald-700 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0">
                  {(userData?.name || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-xs font-semibold text-gray-800 max-w-[100px] truncate leading-tight">
                    {userData?.name || 'User'}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wide flex items-center gap-0.5 ${
                      userData?.role === 'admin' ? 'text-slate-600' : 'text-emerald-700'
                    }`}
                  >
                    {userData?.role === 'admin' ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                    {userData?.role === 'admin' ? 'Admin' : 'Citizen'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="civic-btn flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="font-medium text-xs xl:text-sm">{t('nav.logout')}</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <NavLink
                to="/login"
                className="civic-btn flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{t('nav.login')}</span>
              </NavLink>
              <NavLink
                to="/signup"
                className="civic-btn flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs whitespace-nowrap"
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{t('nav.signup')}</span>
              </NavLink>
            </div>
          )}
        </div>

        {/* Mobile / Tablet Compact Controls (< 1024px) */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          {!isAdmin && (
            <NavLink
              to="/submit"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t('nav.report')}</span>
            </NavLink>
          )}

          {user && (
            <div className="relative" ref={mobileDropdownRef}>
              <button
                type="button"
                onClick={() => setShowNotifications((p) => !p)}
                className="relative p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Notifications"
                aria-expanded={showNotifications}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <AnimatePresence>{showNotifications && renderNotificationsMenu()}</AnimatePresence>
            </div>
          )}

          <button
            type="button"
            className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: TIMINGS.entrance, ease: CIVIC_EASE }}
            className="lg:hidden bg-white border-t border-gray-200 overflow-hidden shadow-md"
          >
            <div className="px-4 py-3 space-y-1 max-h-[calc(100vh-4rem)] overflow-y-auto">
              <NavLink to="/" end className={mobileNavLinkClass} onClick={closeMobile}>
                <Home className="w-4 h-4 shrink-0" />
                <span>{t('nav.home')}</span>
              </NavLink>
              <NavLink to="/dashboard" className={mobileNavLinkClass} onClick={closeMobile}>
                <Map className="w-4 h-4 shrink-0" />
                <span>{t('nav.dashboard')}</span>
              </NavLink>
              {user && (
                <NavLink to="/my-complaints" className={mobileNavLinkClass} onClick={closeMobile}>
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>{t('nav.myComplaints')}</span>
                </NavLink>
              )}
              {isAdmin && (
                <NavLink to="/admin" className={mobileNavLinkClass} onClick={closeMobile}>
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{t('nav.admin')}</span>
                </NavLink>
              )}
              {!isAdmin && (
                <NavLink
                  to="/submit"
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors mt-1"
                  onClick={(e) => {
                    if (pathname === '/submit') {
                      e.preventDefault();
                      window.location.reload();
                    }
                    closeMobile();
                  }}
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{t('nav.report')}</span>
                </NavLink>
              )}

              {/* Language Selector */}
              <div className="pt-2 pb-1">
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 shrink-0">
                    <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{t('nav.selectLanguage') || 'Language'}</span>
                  </div>
                  <select
                    value={language}
                    onChange={(e) => {
                      if (setLanguage) setLanguage(e.target.value);
                      else if (changeLanguage) changeLanguage(e.target.value);
                      closeMobile();
                    }}
                    className="bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-emerald-800 max-w-[140px] focus:outline-none cursor-pointer"
                    aria-label="Select application language"
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2.5 mt-2 border-t border-gray-200">
                {user ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 px-3 py-2">
                      <div className="w-8 h-8 bg-emerald-700 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {(userData?.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{userData?.name || 'User'}</p>
                        <p className="text-xs text-emerald-700 font-medium capitalize">{userData?.role || 'citizen'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <NavLink
                      to="/login"
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 bg-white border border-gray-200 hover:bg-gray-50"
                      onClick={closeMobile}
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>{t('nav.login')}</span>
                    </NavLink>
                    <NavLink
                      to="/signup"
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800"
                      onClick={closeMobile}
                    >
                      <User className="w-4 h-4 shrink-0" />
                      <span>{t('nav.signup')}</span>
                    </NavLink>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
