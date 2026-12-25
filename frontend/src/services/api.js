import axios from 'axios';
import { auth } from '../config/firebase'; // needed to get the token directly in the interceptor

const API_BASE_URL = import.meta.env.VITE_API_URL || 
  ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost:5000/api' : 'https://civic-reporter-android-app.onrender.com/api');

const api = axios.create({
  baseURL: API_BASE_URL, 
});

// Add interceptor to attach Firebase ID token to every request
api.interceptors.request.use(async (config) => {
  if (auth.currentUser && !config.headers.Authorization) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Allow public endpoints to continue if Firebase token fetch fails
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Retry once with a force-refreshed Firebase ID token on transient 401 expiry
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest._skipAuthRetry &&
      auth.currentUser
    ) {
      originalRequest._retry = true;
      try {
        const freshToken = await auth.currentUser.getIdToken(true);
        const freshAuth = freshToken ? `Bearer ${freshToken}` : null;
        if (freshAuth && originalRequest.headers?.Authorization !== freshAuth) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = freshAuth;
          return api(originalRequest);
        }
      } catch {
        // Fall through to caller error handling
      }
    }
    return Promise.reject(error);
  }
);

// Upload image to Cloudinary
export const uploadImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  return api.post('/upload', formData);
};

// Analyze image with AI — supports userName, locationAddress, authorityInfo, category, problemType
export const analyzeImage = async (file, { userName = '', locationAddress = '', authorityInfo = null, category = '', problemType = '' } = {}) => {
  // Build multipart form data with the image buffer for direct in-memory backend analysis
  const formData = new FormData();
  if (file instanceof File || file instanceof Blob) {
    formData.append('image', file);
  }
  formData.append('userName', userName || '');
  formData.append('locationAddress', locationAddress || '');
  if (authorityInfo) {
    formData.append('authorityInfo', typeof authorityInfo === 'string' ? authorityInfo : JSON.stringify(authorityInfo));
  }
  if (category) formData.append('category', category);
  if (problemType) formData.append('problemType', problemType);

  // Run Cloudinary storage upload and AI vision analysis in parallel to cut latency in half
  const uploadPromise = uploadImage(file).catch((err) => {
    console.warn('Cloudinary upload warning:', err?.message || err);
    return { data: { imageUrl: '' } };
  });

  const aiPromise = api.post('/ai/analyze', formData);

  const [uploadRes, aiRes] = await Promise.all([uploadPromise, aiPromise]);
  const finalImageUrl = uploadRes.data?.imageUrl || aiRes.data?.imageUrl || '';

  // Attach imageUrl to result so Submit page has it
  return { 
    data: { 
      ...aiRes.data, 
      imageUrl: finalImageUrl,
      detections: aiRes.data?.detections || [],
      canReportManually: aiRes.data?.canReportManually ?? true,
    } 
  };
};

// AI-based duplicate detection — uses semantic similarity via embeddings
export const checkDuplicate = async (problemType, description, locationData = {}) => {
  return api.post('/duplicates/check', {
    problemType,
    description,
    state: locationData.state || '',
    district: locationData.district || '',
    city: locationData.city || '',
    area: locationData.area || '',
  });
};

// Complaints CRUD
export const createComplaint = async (complaintData) => {
  return await api.post('/complaints', complaintData);
};

export const updateComplaint = async (id, updateData) => {
  return await api.patch(`/complaints/${id}`, updateData);
};

export const getComplaints = async () => {
  return await api.get('/complaints');
};

export const getComplaintById = async (id) => {
  return await api.get(`/complaints/${id}`);
};

export const getComplaintsByUser = async (userId) => {
  return await api.get(`/complaints/user/${userId}`);
};

export const upvoteComplaint = async (id) => {
  return await api.patch(`/complaints/${id}/upvote`, {});
};

// Send email notification manually (Admin only)
export const sendComplaintEmail = async (id, emailData) => {
  return await api.post(`/complaints/${id}/send-email`, emailData);
};

// Authority detection
export const detectAuthority = async (lat, lng) => {
  return await api.post('/authority/detect', { lat, lng });
};

// Translate complaint letter
export const translateLetter = async (text, targetLanguage) => {
  return await api.post('/ai/translate', { text, targetLanguage });
};

// User Management (Admin / RBAC)
export const getUsers = async () => {
  return await api.get('/users');
};

export const promoteUser = async (uid) => {
  return await api.put(`/users/promote/${uid}`);
};

export const demoteUser = async (uid) => {
  return await api.put(`/users/demote/${uid}`);
};



export const requestAdminAccess = async () => {
  return await api.post('/users/request-admin');
};

export const getAdminRequests = async () => {
  return await api.get('/users/admin-requests');
};

export const approveAdminRequest = async (uid) => {
  return await api.put(`/users/admin-requests/${uid}/approve`);
};

export const rejectAdminRequest = async (uid) => {
  return await api.put(`/users/admin-requests/${uid}/reject`);
};

// --- Notifications ---

export const getNotifications = async () => {
  if (!auth.currentUser) return { data: [] };
  return await api.get('/notifications', { _skipAuthRetry: true });
};

export const markNotificationAsRead = async (id) => {
  return await api.put(`/notifications/${id}/read`);
};

// Complaint specific admin action
export const deleteComplaint = async (id) => {
  return await api.delete(`/complaints/${id}`);
};

// --- AI Category Validation ---
export const validateCategory = async (imageUrl, selectedCategory) => {
  return await api.post('/ai/validate-category', { imageUrl, selectedCategory });
};

// --- Reputation System ---
export const getUserReputation = async (uid) => {
  return await api.get(`/users/reputation/${uid}`);
};

export const updateUserReputation = async (uid, action) => {
  return await api.put(`/users/reputation/${uid}`, { action });
};

export const checkCanSubmit = async (uid) => {
  return await api.get(`/users/can-submit/${uid}`);
};

// --- OTP Verification ---
export const sendOTP = async (email, name) => {
  return await api.post('/otp/send', { email, name });
};

export const verifyOTP = async (email, otp) => {
  return await api.post('/otp/verify', { email, otp });
};

export const checkEmailVerified = async (email) => {
  return await api.get(`/otp/check/${encodeURIComponent(email)}`);
};

// --- Location Extraction from Image EXIF ---
export const extractLocationFromImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  return api.post('/location/extract', formData);
};

export const reverseGeocodeLocation = async (lat, lng) => {
  return api.get(`/location/reverse?lat=${lat}&lng=${lng}`);
};

export default api;
