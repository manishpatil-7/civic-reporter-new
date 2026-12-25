import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, AlertCircle, Eye, EyeOff, Leaf, Star, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { pageTransition, accordionMotion, CIVIC_EASE } from '../utils/motion';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      const messages = {
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/invalid-email': 'Invalid email address.',
        'auth/invalid-credential': 'Invalid email or password.',
        'auth/too-many-requests': 'Too many attempts. Try again later.',
      };
      setError(messages[err.code] || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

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
              <Star className="w-5 h-5 text-yellow-300 fill-yellow-300" />
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="font-display text-2xl font-bold text-white tabular-nums">4.9</span>
                <span className="text-emerald-200 text-xs font-medium">/ 5.0 Citizen Rating</span>
              </div>
              <p className="text-emerald-100 text-xs flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Trusted by Citizens
              </p>
            </div>
          </div>
          <p className="text-emerald-50/90 text-sm italic leading-relaxed">
            &ldquo;This platform completely changed how fast potholes get fixed in our area.&rdquo;
          </p>
        </motion.div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 md:p-12">
        <div className="w-full max-w-md bg-white border border-[var(--color-border)] rounded-2xl shadow-sm p-6 sm:p-8">
          {/* Mobile Header (Hidden on LG) */}
          <div className="lg:hidden text-center mb-6">
            <div className="inline-flex w-12 h-12 bg-[var(--color-brand-050)] border border-[#D4ECE1] rounded-2xl items-center justify-center mb-3">
              <Leaf className="w-6 h-6 text-[var(--color-brand-700)]" />
            </div>
            <p className="font-display text-xl font-bold text-gray-900 tracking-tight">Civic Reporter</p>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mb-1.5">
              Welcome Back
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Sign in to continue to your civic dashboard
            </p>
          </div>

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
                <p className="text-xs sm:text-sm text-red-800 font-medium">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5" htmlFor="email">
                Email address <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[var(--color-brand-700)] transition-colors" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="citizen@example.com"
                  className="civic-input w-full pl-10 pr-4 py-3 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5" htmlFor="password">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[var(--color-brand-700)] transition-colors" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="civic-input w-full pl-10 pr-11 py-3 rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors p-1.5 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="civic-btn w-full min-h-[46px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm sm:text-base shadow-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          <div className="mt-7 text-center space-y-3.5">
            <p className="text-sm text-gray-500">
              Don&apos;t have an account?{' '}
              <Link to="/signup" className="text-[var(--color-brand-700)] hover:underline font-semibold whitespace-nowrap">
                Create one →
              </Link>
            </p>
            <div className="border-t border-gray-100 pt-3.5">
              <Link
                to="/authority/login"
                className="text-xs text-gray-500 hover:text-[var(--color-brand-700)] font-medium transition-colors"
              >
                Authority / Officer login →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Login;
