import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { updateComplaintStatus } from '../../services/authorityApi';
import api from '../../services/api';
import FadeImage from '../../components/FadeImage';
import { ComplaintDetailsSkeleton } from '../../components/Skeletons';
import { pageTransition } from '../../utils/motion';

const AuthorityComplaintDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState(null);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchDetail = async () => {
      try {
        const res = await api.get(`/complaints/${id}`);
        if (!active) return;
        setComplaint(res.data);
        setStatus(res.data.status);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const handleUpdateStatus = async () => {
    try {
      setUpdating(true);
      await updateComplaintStatus(id, status);
      toast.success('Status updated successfully');
      navigate('/authority/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]">
        <div className="civic-container max-w-4xl pt-3">
          <ComplaintDetailsSkeleton />
        </div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="min-h-screen pt-28 px-4 text-center bg-[var(--color-canvas)]">
        <div className="max-w-md mx-auto p-8 rounded-2xl border border-[var(--color-border)] bg-white shadow-sm">
          <h2 className="font-display text-lg font-bold text-gray-900 mb-2">Complaint Not Found</h2>
          <button
            type="button"
            onClick={() => navigate('/authority/dashboard')}
            className="mt-2 px-4 py-2 rounded-lg bg-[var(--color-brand-700)] text-white text-sm font-semibold"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      <div className="civic-container max-w-4xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 mb-5 px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-white text-xs font-semibold text-gray-700 hover:border-[var(--color-brand-600)] shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>

        <div className="p-5 sm:p-7 rounded-2xl border border-[var(--color-border)] bg-white shadow-sm space-y-6">
          <div>
            <h1
              className="font-display font-bold text-gray-900 capitalize mb-1.5"
              style={{ fontSize: 'var(--text-h1)' }}
            >
              {complaint.problemType}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[var(--color-brand-700)] shrink-0" />
              <span>{complaint.location?.address || complaint.locationAddress || 'Location not provided'}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
              <FadeImage
                src={complaint.imageUrl}
                alt={complaint.problemType || 'Issue evidence'}
                containerClassName="w-full h-full"
                className="w-full h-full object-cover"
                crossOrigin="anonymous"
              />
            </div>

            <div className="space-y-4 p-4 rounded-xl border border-gray-200 bg-gray-50/70">
              <div>
                <label htmlFor="authority-status" className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                  Update Resolution Status
                </label>
                <select
                  id="authority-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="civic-input w-full rounded-xl p-3 text-sm font-semibold"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleUpdateStatus}
                disabled={updating || status === complaint.status}
                className="civic-btn w-full min-h-[44px] bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl shadow-xs cursor-pointer"
              >
                {updating ? 'Updating...' : 'Update Status'}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-gray-700 mb-2">
                Description
              </h3>
              <p className="p-4 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 leading-relaxed">
                {complaint.description}
              </p>
            </div>

            {complaint.formalLetter && (
              <div>
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-gray-700 mb-2">
                  Formal Petition Letter
                </h3>
                <pre className="p-4 sm:p-5 rounded-xl border border-gray-200 bg-gray-50 whitespace-pre-wrap font-serif text-sm text-gray-800 leading-relaxed">
                  {complaint.formalLetter}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default AuthorityComplaintDetail;
