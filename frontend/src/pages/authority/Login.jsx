import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Mail, Lock, AlertCircle } from 'lucide-react';
import { authorityLogin } from '../../services/authorityApi';
import { pageTransition, accordionMotion } from '../../utils/motion';

const AuthorityLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authorityLogin(email, password);
      localStorage.setItem('authorityToken', res.data.token);
      localStorage.setItem('authorityUser', JSON.stringify(res.data.authority));
      navigate('/authority/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen flex items-center justify-center bg-[var(--color-canvas)] pt-20 pb-12 px-4"
    >
      <div className="p-6 sm:p-8 rounded-2xl border border-[var(--color-border)] bg-white shadow-sm w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-[var(--color-brand-050)] border border-[#D4ECE1] items-center justify-center mb-3.5">
            <ShieldCheck className="w-6 h-6 text-[var(--color-brand-700)]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-gray-900 tracking-tight">
            Authority Portal
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            Sign in with your municipal officer credentials
          </p>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              variants={accordionMotion}
              initial="initial"
              animate="animate"
              exit="exit"
              className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-xl mb-5 text-xs sm:text-sm flex items-center gap-2.5 overflow-hidden"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="authority-email" className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5">
              Official Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="authority-email"
                type="email"
                required
                placeholder="officer@municipality.gov.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="civic-input w-full rounded-xl pl-10 pr-4 py-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="authority-password" className="block text-xs sm:text-sm font-semibold text-gray-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="authority-password"
                type="password"
                required
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="civic-input w-full rounded-xl pl-10 pr-4 py-3 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="civic-btn w-full min-h-[46px] bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl shadow-xs cursor-pointer mt-2"
          >
            {loading ? 'Signing in...' : 'Login as Authority'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-gray-100 text-center">
          <Link to="/login" className="text-xs text-gray-500 hover:text-[var(--color-brand-700)] font-medium">
            ← Back to Citizen Login
          </Link>
        </div>
      </div>
    </motion.div>
  );
};

export default AuthorityLogin;
