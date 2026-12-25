import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sendOTP, verifyOTP } from '../services/api';
import {
  UserPlus, Mail, Lock, User, AlertCircle, Eye, EyeOff,
  ShieldCheck, ArrowLeft, RefreshCw, Leaf
} from 'lucide-react';
import toast from 'react-hot-toast';
import { pageTransition, tabPanelTransition, accordionMotion, CIVIC_EASE } from '../utils/motion';

/* ---- Password Strength ---- */
const PasswordStrength = ({ password }) => {
  const getStrength = (pwd) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[!@#$%^&*]/.test(pwd)) score++;
    return score;
  };
  const strength = getStrength(password);
  const levels = [
    { label: 'Weak',   color: 'bg-red-500',    width: '25%' },
    { label: 'Fair',   color: 'bg-amber-500',   width: '50%' },
    { label: 'Good',   color: 'bg-yellow-400',  width: '75%' },
    { label: 'Strong', color: 'bg-emerald-500', width: '100%' },
  ];
  if (password.length === 0) return null;
  const level = levels[Math.max(0, strength - 1)] || levels[0];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-gray-500">Password strength</span>
        <span className={`text-xs font-medium ${
          strength <= 1 ? 'text-red-500' : strength === 2 ? 'text-amber-500' : strength === 3 ? 'text-yellow-600' : 'text-emerald-600'
        }`}>{level.label}</span>
      </div>
      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${level.color}`}
          initial={{ width: 0 }}
          animate={{ width: level.width }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </motion.div>
  );
};

/* ---- Signup Component ---- */
const Signup = () => {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  // OTP states
  const [step, setStep] = useState(1); // 1 = form, 2 = OTP verify
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const otpRefs = useRef([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown(p => p - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Please enter your name.');
    if (!email.trim()) return setError('Please enter your email.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');

    setOtpSending(true);
    try {
      await sendOTP(email, name);
      toast.success('OTP sent to your email!');
      setStep(2);
      setCountdown(300);
      setTimeout(() => otpRefs.current[0]?.focus(), 300);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
    }
  };

  const handleVerifyAndSignup = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) return setError('Please enter the complete 6-digit OTP.');
    setError('');
    setOtpVerifying(true);
    try {
      const verifyRes = await verifyOTP(email, otpString);
      if (!verifyRes.data.verified) {
        setError('Invalid OTP. Please try again.');
        setOtpVerifying(false);
        return;
      }
      await signup(name, email, password);
      toast.success('Account created successfully!');
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || err.code;
      const messages = {
        'auth/email-already-in-use': 'This email is already registered.',
        'auth/invalid-email': 'Invalid email address.',
        'auth/weak-password': 'Password is too weak.',
      };
      setError(messages[msg] || msg || 'Signup failed. Please try again.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleResendOTP = async () => {
    if (countdown > 0) return;
    setOtpSending(true);
    setError('');
    try {
      await sendOTP(email, name);
      toast.success('New OTP sent!');
      setCountdown(300);
      setOtp(['', '', '', '', '', '']);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen flex bg-[var(--color-canvas)] pt-16"
    >
      {/* Left Side - Value Prop & Social Proof */}
      <div className="hidden lg:flex w-1/2 bg-[var(--color-brand-800)] p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-700/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[460px] h-[460px] bg-emerald-950/35 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

        <div className="relative z-10 pt-4">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-14">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-xs">
              <Leaf className="w-5 h-5 text-[var(--color-brand-700)]" />
            </div>
            <span className="font-display text-xl font-bold text-white tracking-tight">Civic Reporter</span>
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: CIVIC_EASE }}
          >
            <h1 className="font-display text-4xl xl:text-5xl font-bold text-white leading-[1.15] tracking-[-0.025em] mb-5">
              Real impact. <br /> Better neighborhoods.
            </h1>
            <p className="text-emerald-100/90 text-base xl:text-lg max-w-md leading-relaxed">
              Report civic issues instantly, track their progress, and build a better community together with transparency and accountability.
            </p>
          </motion.div>
        </div>

        {/* Trust Stats Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08, ease: CIVIC_EASE }}
          className="relative z-10 bg-white/10 backdrop-blur-md border border-white/20 p-6 rounded-2xl max-w-sm"
        >
          <div className="flex items-center gap-4 mb-3.5">
            <div className="w-11 h-11 bg-yellow-400/20 rounded-xl flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <div className="font-display text-xl font-bold text-white">Join Civic Clarity</div>
              <p className="text-emerald-100 text-xs flex items-center gap-1 mt-0.5">
                Verified Citizen Reporting
              </p>
            </div>
          </div>
          <p className="text-emerald-50/90 text-sm italic leading-relaxed">
            &ldquo;We are making our city cleaner and safer, one verified report at a time.&rdquo;
          </p>
        </motion.div>
      </div>

      {/* Right Side - Signup Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 md:p-12">
        <div className="w-full max-w-md">
          <div className="bg-white border border-[var(--color-border)] rounded-2xl shadow-sm p-5 sm:p-8">

          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex w-12 h-12 bg-[var(--color-brand-050)] border border-[#D4ECE1] rounded-2xl items-center justify-center mb-3.5">
              {step === 1 ? (
                <Leaf className="w-6 h-6 text-[var(--color-brand-700)]" />
              ) : (
                <ShieldCheck className="w-6 h-6 text-[var(--color-brand-700)]" />
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-gray-900 mb-1">
              {step === 1 ? 'Create account' : 'Verify your email'}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)] break-words">
              {step === 1
                ? 'Join Civic Reporter — help make your city better'
                : `Enter the 6-digit OTP sent to ${email}`}
            </p>
          </div>

          {/* Error */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                variants={accordionMotion}
                initial="initial"
                animate="animate"
                exit="exit"
                className="bg-red-50 border border-red-200 rounded-xl p-3.5 mb-5 flex items-center gap-3 overflow-hidden"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <p className="text-xs sm:text-sm text-red-800">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Step 1 & Step 2 with crisp transition */}
          <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.form
              key="signup-step1"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              onSubmit={handleSendOTP}
              className="space-y-4 sm:space-y-5"
            >
              {/* Name */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5" htmlFor="name">Full name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                    placeholder="Your full name"
                    className="civic-input w-full pl-10 pr-4 py-3 rounded-xl text-sm"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5" htmlFor="email">Email address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="civic-input w-full pl-10 pr-4 py-3 rounded-xl text-sm"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5" htmlFor="password">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    placeholder="Minimum 6 characters"
                    className="civic-input w-full pl-10 pr-11 py-3 rounded-xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PasswordStrength password={password} />
              </div>

              <button
                type="submit"
                disabled={otpSending}
                className="civic-btn w-full min-h-[46px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-xs cursor-pointer"
              >
                {otpSending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Continue with OTP</span>
                  </>
                )}
              </button>
            </motion.form>
          )}

          {/* Step 2: OTP Verification — fits cleanly down to 320px */}
          {step === 2 && (
            <motion.div
              key="signup-step2"
              variants={tabPanelTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div>
                <p className="text-xs sm:text-sm text-gray-600 text-center mb-4">
                  Enter the 6-digit code we sent to{' '}
                  <span className="font-semibold text-gray-900 break-all">{email}</span>
                </p>
                <div className="flex justify-center gap-1.5 sm:gap-2">
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={el => (otpRefs.current[index] = el)}
                      type="text"
                      inputMode="numeric"
                      aria-label={`OTP digit ${index + 1}`}
                      maxLength={1}
                      value={digit}
                      onChange={e => handleOtpChange(index, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(index, e)}
                      onPaste={index === 0 ? handleOtpPaste : undefined}
                      className="w-9 h-11 sm:w-11 sm:h-12 text-center text-base sm:text-lg font-bold text-gray-900 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-[var(--color-brand-600)] focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    />
                  ))}
                </div>
              </div>

              {countdown > 0 && (
                <p className="text-center text-xs sm:text-sm text-gray-500">
                  Resend OTP in <span className="font-semibold text-emerald-700 tabular-nums">{formatTime(countdown)}</span>
                </p>
              )}

              {countdown === 0 && (
                <button
                  type="button"
                  onClick={handleResendOTP}
                  disabled={otpSending}
                  className="flex items-center justify-center gap-2 w-full py-2 text-sm text-emerald-700 hover:text-emerald-800 font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Resend OTP</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleVerifyAndSignup}
                disabled={otpVerifying || otp.join('').length !== 6}
                className="civic-btn w-full min-h-[46px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-xs cursor-pointer"
              >
                {otpVerifying ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify &amp; Create Account</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setStep(1); setError(''); setOtp(['','','','','','']); }}
                className="flex items-center justify-center gap-1.5 w-full text-sm text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to registration</span>
              </button>
            </motion.div>
          )}
          </AnimatePresence>

          {/* Footer */}
          {step === 1 && (
            <div className="mt-6 pt-5 border-t border-gray-100 text-center">
              <p className="text-sm text-gray-500">
                Already have an account?{' '}
                <Link to="/login" className="text-[var(--color-brand-700)] hover:underline font-semibold whitespace-nowrap">
                  Sign in
                </Link>
              </p>
            </div>
          )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Signup;
