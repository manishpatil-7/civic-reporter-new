import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle, FileText, MapPin, Building2, Download,
  CheckCircle2, Globe, Shield, ScanLine, Cpu, ArrowRight,
  ArrowLeft, Copy, Check, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import UploadBox from '../components/UploadBox';
import LocationDetector from '../components/LocationDetector';
import DuplicateModal from '../components/DuplicateModal';
import FadeImage from '../components/FadeImage';
import { SkeletonBlock, SubmitAnalysisSkeleton } from '../components/Skeletons';
import { analyzeImage, uploadImage, createComplaint, checkDuplicate, detectAuthority, translateLetter, checkCanSubmit, extractLocationFromImage, reverseGeocodeLocation } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/LanguageContext';
import useUserLocation from '../hooks/useLocation';
import exifr from 'exifr';
import {
  DEPARTMENTS,
  getDepartment,
  getDefaultProblemTypeForDepartment,
  isPresetProblemType,
  buildLiveFormalLetter,
  getLocalizedDepartment,
  getLocalizedProblemType,
  getCanonicalProblemType,
} from '../utils/departments';
import { GoogleMap } from '@react-google-maps/api';
import { useCivicGoogleMaps } from '../config/googleMaps';
import AdvancedMarker from '../components/AdvancedMarker';
import FallbackOsmMap from '../components/FallbackOsmMap';
import html2pdf from 'html2pdf.js';
import { copyToClipboard } from '../utils/clipboard';
import {
  pageTransition,
  tabPanelTransition,
  accordionMotion,
  CIVIC_EASE,
} from '../utils/motion';

const mapContainerStyle = { width: '100%', height: '100%' };
const defaultCenter = { lat: 20.5937, lng: 78.9629 }; // India center fallback

// Supported Indian languages for translation
const LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
];

const AUTHORITY_TYPES = [
  { value: "gram_panchayat", label: "Gram Panchayat", icon: "🏘️", title: "The Sarpanch" },
  { value: "municipal_council", label: "Municipal Council", icon: "🏛️", title: "The Chief Officer" },
  { value: "municipal_corporation", label: "Municipal Corporation", icon: "🏙️", title: "The Municipal Commissioner" },
];

const Submit = () => {
  const navigate = useNavigate();
  const { userData } = useAuth();
  const { language, t } = useTranslation();
  const location = useUserLocation();

  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateResults, setDuplicateResults] = useState([]);
  const [complaintEmbedding, setComplaintEmbedding] = useState(null);
  const [formData, setFormData] = useState({
    problemType: '',
    severity: 'Medium',
    description: '',
    formalLetter: '',
    department: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [finalImageUrl, setFinalImageUrl] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [markerPos, setMarkerPos] = useState(null);
  const [submittedId, setSubmittedId] = useState(null);
  const [copied, setCopied] = useState(false);

  // Image validation state
  const [imageValidation, setImageValidation] = useState(null);
  const [rateLimitError, setRateLimitError] = useState(null);
  const [reputationBlocked, setReputationBlocked] = useState(false);

  // Authority detection state
  const [authorityInfo, setAuthorityInfo] = useState(null);
  const [authorityLoading, setAuthorityLoading] = useState(false);
  const [authorityOverride, setAuthorityOverride] = useState('');

  // Translation state
  const [selectedLanguage, setSelectedLanguage] = useState(language || 'en');
  const [translatedLetter, setTranslatedLetter] = useState('');
  const [translating, setTranslating] = useState(false);
  const [letterManuallyEdited, setLetterManuallyEdited] = useState(false);
  const [translationStale, setTranslationStale] = useState(false);

  // Compose updated letter using current live state
  const composeLetterForState = useCallback(
    ({ problemType, severity, department, nextAuthority = authorityInfo }) =>
      buildLiveFormalLetter({
        userName: userData?.name || 'Concerned Citizen',
        locationAddress: nextAuthority?.displayAddress || location.address || '',
        authorityInfo: nextAuthority,
        problemType,
        department,
        severity,
        detectionCount: aiData?.detectionCount || 1,
        detectedDefects: aiData?.detectedDefects || [],
      }),
    [authorityInfo, userData?.name, location.address, aiData]
  );

  // Handle language translation
  const handleTranslate = useCallback(async (langCode, optionalText = null) => {
    if (!langCode) return;
    setSelectedLanguage(langCode);
    if (langCode === 'en') {
      setTranslatedLetter('');
      setTranslationStale(false);
      return;
    }
    const letterToTranslate = optionalText || formData.formalLetter;
    if (!letterToTranslate) return;

    setTranslating(true);
    try {
      const res = await translateLetter(letterToTranslate, langCode);
      if (res?.data?.translatedText) {
        setTranslatedLetter(res.data.translatedText);
        setTranslationStale(false);
      }
    } catch (err) {
      console.error('Translation failed:', err);
      toast.error('Translation failed. Please try again.');
    } finally {
      setTranslating(false);
    }
  }, [formData.formalLetter]);

  // Sync selectedLanguage whenever app language changes
  useEffect(() => {
    if (language && language !== selectedLanguage) {
      handleTranslate(language);
    }
  }, [language, selectedLanguage, handleTranslate]);

  // Auto-translate letter if formalLetter is present and non-English is selected
  useEffect(() => {
    if (formData.formalLetter && selectedLanguage && selectedLanguage !== 'en' && !translatedLetter && !translating) {
      handleTranslate(selectedLanguage, formData.formalLetter);
    }
  }, [formData.formalLetter, selectedLanguage, translatedLetter, translating, handleTranslate]);

  // EXIF location detection state
  const [exifStatus, setExifStatus] = useState('idle'); // 'idle' | 'detecting' | 'found' | 'not_found' | 'error'
  const [exifSource, setExifSource] = useState('');
  const [exifAddress, setExifAddress] = useState(null);
  const [locationSource, setLocationSource] = useState('BROWSER_GPS');

  const [mapInstance, setMapInstance] = useState(null);

  const { isLoaded, useFallback: useFallbackMap } = useCivicGoogleMaps();

  const pdfRef = useRef();

  // Auto-detect location on mount
  useEffect(() => {
    location.detectLocation();
  }, []);

  useEffect(() => {
    if (location.lat && location.lng) {
      setMapCenter({ lat: location.lat, lng: location.lng });
      setMarkerPos({ lat: location.lat, lng: location.lng });
      // Auto-detect authority when location is available
      handleDetectAuthority(location.lat, location.lng);
    }
  }, [location.lat, location.lng]);

  // Detect authority from coordinates
  const handleDetectAuthority = async (lat, lng) => {
    setAuthorityLoading(true);
    try {
      const knownUrbanWards = [
        'shahupuri', 'rajarampuri', 'laxmipuri', 'tarabai park', 'kasba bawada', 'kasaba bawada', 'bawada',
        'raman mala', 'ramanmala', 'phulewadi', 'rankala', 'shivaji peth', 'nagala park',
        'ruikar colony', 'kadamwadi', 'line bazar', 'pratibha nagar', 'dabholkar corner',
        'cbs', 'dasara chowk', 'bindu chowk', 'new palace', 'temblaiwadi', 'subhashnagar'
      ];
      const res = await detectAuthority(lat, lng);
      let data = res.data;
      const checkText = `${data?.authorityBody || ''} ${data?.displayAddress || ''}`.toLowerCase();
      const isUrban = knownUrbanWards.some(w => checkText.includes(w));
      const isRural = !isUrban && (lng < 74.205 || lng > 74.260 || lat < 16.670 || lat > 16.735);
      if (isRural && data) {
        const bodyVillage = (data.authorityBody || '')
          .replace(/^Gram\s+Panchayat\s+/i, '')
          .replace(/^Municipal\s+Corporation\s+/i, '')
          .replace(/^Municipal\s+Council\s+/i, '')
          .replace(/,?\s*(?:in\s+)?pune\s+division\b/gi, '')
          .trim();
        const displayVillage = (data.displayAddress || '').split(',')[0].trim();
        const candidateVillage = (bodyVillage && !/^(?:kolhapur|pune|unnamed|local village)$/i.test(bodyVillage))
          ? bodyVillage
          : (displayVillage && !/^(?:kolhapur|pune|unnamed|local village)$/i.test(displayVillage))
          ? displayVillage
          : 'Local Village';
        data = {
          ...data,
          authorityType: 'gram_panchayat',
          authorityTitle: 'The Sarpanch',
          authorityBody: `Gram Panchayat ${candidateVillage}`,
          letterHeader: `To,\nThe Sarpanch,\nGram Panchayat ${candidateVillage},\nDistrict Kolhapur, Maharashtra`,
        };
      }
      setAuthorityInfo(data);
      setAuthorityOverride(data.authorityType);
      setFormData((prev) => {
        if (letterManuallyEdited || !prev.formalLetter) return prev;
        if (selectedLanguage !== 'en') setTranslationStale(true);
        return {
          ...prev,
          formalLetter: buildLiveFormalLetter({
            userName: userData?.name || 'Concerned Citizen',
            locationAddress: data?.displayAddress || location.address || '',
            authorityInfo: data,
            problemType: prev.problemType,
            department: prev.department,
            severity: prev.severity,
            detectionCount: aiData?.detectionCount || 1,
            detectedDefects: aiData?.detectedDefects || [],
          }),
        };
      });
    } catch (err) {
      console.error('Authority detection failed:', err);
    } finally {
      setAuthorityLoading(false);
    }
  };

  // Handle authority type override
  const handleAuthorityOverride = (newType) => {
    setAuthorityOverride(newType);
    if (authorityInfo) {
      const selected = AUTHORITY_TYPES.find(a => a.value === newType);
      const rawPlace = authorityInfo.address?.village || authorityInfo.address?.suburb || authorityInfo.address?.town || authorityInfo.address?.city || 'Kolhapur';
      const cleanP = rawPlace.replace(/,?\s*(?:in\s+)?pune\s+division\b/gi, '').replace(/\bdivision\b/gi, '').trim();
      
      let authorityBody = '';
      if (newType === 'municipal_corporation') {
        const knownCorps = ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad', 'Solapur', 'Kolhapur', 'Amravati', 'Navi Mumbai', 'Pimpri-Chinchwad'];
        const matchedCorp = knownCorps.find((c) => c.toLowerCase() === cleanP.toLowerCase());
        authorityBody = `Municipal Corporation ${matchedCorp || 'Kolhapur'}`;
      } else if (newType === 'gram_panchayat') {
        const vName = (cleanP.toLowerCase() === 'kolhapur' || cleanP.toLowerCase() === 'pune' || !cleanP)
          ? 'Local Village'
          : cleanP;
        authorityBody = `Gram Panchayat ${vName}`;
      } else if (newType === 'municipal_council') {
        authorityBody = `Municipal Council ${cleanP}`;
      } else {
        authorityBody = `${selected.label} ${cleanP}`;
      }
      
      const updatedInfo = {
        ...authorityInfo,
        authorityType: newType,
        authorityTitle: selected.title,
        authorityBody,
        confidence: 100, // User manually confirmed
        detectionMethod: 'manual_override',
      };
      
      // Regenerate letter header
      const addr = authorityInfo.address || {};
      let letterHeader;
      if (newType === 'gram_panchayat') {
        const talukaLine = addr.taluka ? `Taluka ${addr.taluka},\n` : '';
        const districtLine = addr.district ? `District ${addr.district}` : 'District Kolhapur';
        const stateLine = addr.state ? `, ${addr.state}` : ', Maharashtra';
        letterHeader = `To,\n${selected.title},\n${authorityBody},\n${talukaLine}${districtLine}${stateLine}`;
      } else {
        const districtLine = addr.district ? `\nDistrict ${addr.district}` : '\nDistrict Kolhapur';
        const stateLine = addr.state ? `, ${addr.state}` : ', Maharashtra';
        letterHeader = `To,\n${selected.title},\n${authorityBody},${districtLine}${stateLine}`;
      }
      updatedInfo.letterHeader = letterHeader;
      
      setAuthorityInfo(updatedInfo);
      if (!letterManuallyEdited) {
        if (selectedLanguage !== 'en') setTranslationStale(true);
        setFormData((prev) => ({
          ...prev,
          formalLetter: composeLetterForState({
            problemType: prev.problemType,
            severity: prev.severity,
            department: prev.department,
            nextAuthority: updatedInfo,
          }),
        }));
      }
    }
  };

  // Helper to sanitize any error message before displaying to user (prevents technical leaks)
  const sanitizeReason = (text) => {
    if (!text) return "Please upload a clear photo of an outdoor civic infrastructure issue.";
    if (
      /https?:\/\/|google|generative|error|exception|stack|503|429|500|syntax|json|undefined|null|status\s*code/i.test(
        text
      )
    ) {
      return "Image verification was unable to confirm an outdoor civic issue. Please upload a clear photo of the issue.";
    }
    return text;
  };

  const handleUpload = async (uploadedFile, url) => {
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setPreview(url);
    setImageValidation(null);
    setRateLimitError(null);
    setExifStatus('idle');
    setStep(2);
    
    try {
      // Check reputation before proceeding
      if (userData?.uid) {
        try {
          const repRes = await checkCanSubmit(userData.uid);
          if (!repRes.data.canSubmit) {
            setReputationBlocked(true);
            toast.error('Your account has been restricted due to too many invalid complaints.', { duration: 5000 });
            setStep(1);
            return;
          }
        } catch {}
      }

      // ✅ EXIF LOCATION EXTRACTION — CLIENT-SIDE FIRST (most reliable on mobile)
      // Parse EXIF directly from the File object in the browser.
      // This is critical because mobile browsers may strip EXIF during HTTP upload.
      setExifStatus('detecting');
      const exifPromise = (async () => {
        try {
          // Step 1: Try client-side EXIF parsing (instant, works on mobile)
          console.log('📍 Attempting client-side EXIF parse...');
          const exif = await exifr.parse(uploadedFile, {
            gps: true,
            tiff: true,
            xmp: true,
            iptc: true,
          }).catch(() => null);

          if (exif) {
            console.log('📍 Client EXIF keys:', Object.keys(exif).join(', '));
          }

          // Check for GPS coordinates in client-side EXIF
          if (exif && exif.latitude != null && exif.longitude != null) {
            const lat = exif.latitude;
            const lng = exif.longitude;
            console.log(`✅ CLIENT-SIDE EXIF GPS found: ${lat}, ${lng}`);

            // Reverse geocode to get structured address
            let address = { state: '', district: '', city: '', area: '', fullAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}` };
            try {
              const geoRes = await reverseGeocodeLocation(lat, lng);
              address = geoRes.data;
            } catch (geoErr) {
              console.warn('📍 Reverse geocode failed, using coords only:', geoErr.message);
            }

            setExifStatus('found');
            setExifSource('EXIF_GPS');
            setExifAddress(address);
            setLocationSource('EXIF_GPS');

            const newPos = { lat, lng };
            setMapCenter(newPos);
            setMarkerPos(newPos);
            handleDetectAuthority(lat, lng);

            toast.success('📍 Location detected from photo!', { duration: 3000 });
            return; // Done — no need for server fallback
          }

          // Step 2: Client didn't find GPS — try server-side (checks Plus Code, Address, etc.)
          console.log('📍 No client-side GPS, trying server extraction...');
          try {
            const serverRes = await extractLocationFromImage(uploadedFile);
            const serverData = serverRes.data;
            console.log('📍 Server EXIF result:', serverData);

            if (serverData.found) {
              setExifStatus('found');
              setExifSource(serverData.source);
              setExifAddress(serverData.address);
              setLocationSource(serverData.source);

              const newPos = { lat: serverData.latitude, lng: serverData.longitude };
              setMapCenter(newPos);
              setMarkerPos(newPos);
              handleDetectAuthority(serverData.latitude, serverData.longitude);

              toast.success('📍 Location detected from photo!', { duration: 3000 });
              return;
            }
          } catch (serverErr) {
            console.warn('📍 Server extraction failed:', serverErr.message);
          }

          // Step 3: Nothing found anywhere — fallback
          setExifStatus('not_found');
          setLocationSource('BROWSER_GPS');
          console.log('📍 No EXIF location — using browser GPS fallback');
        } catch (err) {
          console.error('📍 EXIF extraction error:', err);
          setExifStatus('error');
          setLocationSource('BROWSER_GPS');
        }
      })();

      // Ensure browser location is available for AI context
      let locationAddress = location.address || '';
      if (!locationAddress && !location.loading) {
        try {
          await location.detectLocation();
          await new Promise(r => setTimeout(r, 500));
        } catch {}
        locationAddress = location.address || '';
      }

      // Use the detected authority info if available
      const userName = userData?.name || '';
      const res = await analyzeImage(uploadedFile, { userName, locationAddress, authorityInfo });
      const data = res.data;

      setAiData(data);
      setFinalImageUrl(data.imageUrl);

      // ✅ IMAGE VALIDATION CHECK
      if (data.imageValidation && !data.imageValidation.isValid) {
        setImageValidation(data.imageValidation);
        toast.error(`❌ Invalid image: ${sanitizeReason(data.imageValidation.reason)}`, { duration: 6000 });
        setStep(1);
        return;
      }
      setImageValidation(data.imageValidation);

      setLetterManuallyEdited(false);
      setTranslationStale(false);
      // Show toast if AI returned a fallback response (API quota/key issue)
      if (data.aiFallback) {
        const initDept = getDepartment(data.problemType || 'other');
        toast('⚠️ AI analysis temporarily unavailable. A template complaint has been generated: please review and edit.', { icon: '🤖', duration: 6000 });
        setFormData({
          problemType: data.problemType || 'other',
          severity: data.severity || 'Medium',
          formalLetter:
            data.formalLetter ||
            composeLetterForState({
              problemType: data.problemType || 'other',
              severity: data.severity || 'Medium',
              department: initDept,
            }),
          description: data.description || 'AI unavailable: please describe the issue manually',
          department: initDept,
        });
      } else if (
        data.problemType === "None" ||
        (data.confidence || 0) < 0.5 ||
        !data.problemType
      ) {
        toast('⚠️ AI is not confident. Please select problem manually.', { icon: '🤔' });
        setFormData({
          problemType: '',
          severity: 'Medium',
          description: data.description || 'Issue reported manually',
          formalLetter: data.formalLetter || '',
          department: 'General Municipal Department',
        });
      } else {
        setFormData({
          problemType: data.problemType,
          severity: data.severity,
          formalLetter: data.formalLetter,
          description: data.description || "Issue reported by user",
          department: getDepartment(data.problemType),
        });
      }

      // If a non-English language is selected, auto-translate immediately
      if (selectedLanguage && selectedLanguage !== 'en' && data.formalLetter) {
        handleTranslate(selectedLanguage, data.formalLetter);
      }

      // Wait for EXIF to finish before duplicates check (uses the best location)
      await exifPromise.catch(() => {});

      // ✅ AI-based duplicate detection using semantic similarity
      try {
        const locationData = {
          state: exifAddress?.state || authorityInfo?.address?.state || '',
          district: exifAddress?.district || authorityInfo?.address?.district || '',
          city: exifAddress?.city || authorityInfo?.address?.city || authorityInfo?.address?.town || '',
          area: exifAddress?.area || authorityInfo?.address?.village || authorityInfo?.address?.suburb || '',
        };
        const dupeRes = await checkDuplicate(
          data.problemType,
          data.description || '',
          locationData
        );
        
        // Store the embedding for later use during submission (avoids recomputation)
        if (dupeRes.data.embedding) {
          setComplaintEmbedding(dupeRes.data.embedding);
        }

        if (dupeRes.data.duplicate && dupeRes.data.similarComplaints?.length > 0) {
          setDuplicateResults(dupeRes.data.similarComplaints);
          setDuplicateWarning(true);
          setShowDuplicateModal(true);
          // Don't block — user can still proceed from the modal
        } else {
          setDuplicateWarning(null);
          setDuplicateResults([]);
        }
      } catch (dupeErr) {
        console.warn('Duplicate check failed (non-blocking):', dupeErr.message);
        setDuplicateWarning(null);
      }

      setAnalysisError(null);
      setStep(3);
    } catch (err) {
      console.error("Image analysis error:", err);
      setAnalysisError('Unable to complete automatic AI analysis right now. You can retry or review details manually.');
      toast.error('Unable to complete image analysis. Please retry or continue manually.');
      setStep(1);
    }
  };

  const handleManualContinue = () => {
    setAnalysisError(null);
    setLetterManuallyEdited(false);
    setTranslationStale(false);
    setAiData((prev) => prev || { aiFallback: true, confidence: 0 });
    setFormData((prev) => {
      const nextDept = prev.department || getDepartment(prev.problemType) || 'General Municipal Department';
      return {
        problemType: prev.problemType || '',
        severity: prev.severity || 'Medium',
        description: prev.description || '',
        department: nextDept,
        formalLetter:
          prev.formalLetter ||
          composeLetterForState({
            problemType: prev.problemType || 'Civic Infrastructure Issue',
            severity: prev.severity || 'Medium',
            department: nextDept,
          }),
      };
    });
    setStep(3);
  };

  const handleProblemTypeChange = (rawInput) => {
    const canonicalProblem = getCanonicalProblemType(rawInput, t);
    const nextDept = getDepartment(canonicalProblem || rawInput);
    if (!letterManuallyEdited && selectedLanguage !== 'en') setTranslationStale(true);
    setFormData((prev) => ({
      ...prev,
      problemType: canonicalProblem || rawInput,
      department: nextDept,
      formalLetter: letterManuallyEdited
        ? prev.formalLetter
        : composeLetterForState({
            problemType: canonicalProblem || rawInput,
            severity: prev.severity,
            department: nextDept,
          }),
    }));
  };

  const handleSeverityChange = (nextSeverity) => {
    if (!letterManuallyEdited && selectedLanguage !== 'en') setTranslationStale(true);
    setFormData((prev) => ({
      ...prev,
      severity: nextSeverity,
      formalLetter: letterManuallyEdited
        ? prev.formalLetter
        : composeLetterForState({
            problemType: prev.problemType,
            severity: nextSeverity,
            department: prev.department,
          }),
    }));
  };

  const handleDepartmentChange = (nextDept) => {
    if (!letterManuallyEdited && selectedLanguage !== 'en') setTranslationStale(true);
    setFormData((prev) => {
      const shouldSyncProblemType =
        isPresetProblemType(prev.problemType) &&
        getDepartment(prev.problemType) !== nextDept;
      const nextProblemType = shouldSyncProblemType
        ? getDefaultProblemTypeForDepartment(nextDept)
        : prev.problemType;

      return {
        ...prev,
        department: nextDept,
        problemType: nextProblemType,
        formalLetter: letterManuallyEdited
          ? prev.formalLetter
          : composeLetterForState({
              problemType: nextProblemType,
              severity: prev.severity,
              department: nextDept,
            }),
      };
    });
  };

  const onMarkerDragEnd = useCallback((e) => {
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    setMarkerPos({ lat, lng });
    // Re-detect authority for new position
    handleDetectAuthority(lat, lng);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setRateLimitError(null);
    setSubmitError(null);
    try {
      let resolvedImageUrl = finalImageUrl;
      if (!resolvedImageUrl || (!resolvedImageUrl.startsWith('http://') && !resolvedImageUrl.startsWith('https://'))) {
        if (file) {
          try {
            const uploadRes = await uploadImage(file);
            if (uploadRes.data?.imageUrl) {
              resolvedImageUrl = uploadRes.data.imageUrl;
              setFinalImageUrl(resolvedImageUrl);
            }
          } catch (uploadErr) {
            console.warn('Fallback Cloudinary upload failed:', uploadErr);
          }
        }
      }

      const canonicalProblem = getCanonicalProblemType(formData.problemType, t) || formData.problemType;
      const dataToSubmit = {
        ...formData,
        problemType: canonicalProblem,
        priority: formData.severity === 'High' ? 30 : formData.severity === 'Low' ? 10 : 20,
        imageUrl: resolvedImageUrl || preview,
        userId: userData?.uid || '',
        userName: userData?.name || 'Anonymous',
        userEmail: userData?.email || '',
        location: {
          lat: markerPos?.lat || location.lat || 0,
          lng: markerPos?.lng || location.lng || 0,
          address: authorityInfo?.displayAddress || location.address || 'User Specified Location',
        },
        state: exifAddress?.state || authorityInfo?.address?.state || '',
        district: exifAddress?.district || authorityInfo?.address?.district || '',
        city: exifAddress?.city || authorityInfo?.address?.city || authorityInfo?.address?.town || '',
        area: exifAddress?.area || authorityInfo?.address?.village || authorityInfo?.address?.suburb || '',
        authorityType: authorityInfo?.authorityType || 'municipal_corporation',
        authorityBody: authorityInfo?.authorityBody || '',
        locationSource: locationSource || 'BROWSER_GPS',
        translatedLetter: translatedLetter || '',
        translatedLanguage: selectedLanguage !== 'en' ? selectedLanguage : '',
        // Pass validation data to backend
        imageValidation: imageValidation || {},
        detections: imageValidation?.detections || [],
        // Pass user's actual GPS for location verification
        userLocation: {
          lat: location.lat || 0,
          lng: location.lng || 0,
        },
        // Pass embedding from duplicate check (avoids recomputation)
        embedding: complaintEmbedding || [],
      };
      const res = await createComplaint(dataToSubmit);
      setSubmittedId(res.data?._id || res.data?.id || 'CMP-10X');
      setShowDuplicateModal(false);
      setStep(4);
    } catch (err) {
      console.error(err);
      if (err.response?.status === 429) {
        setRateLimitError(err.response.data);
        setSubmitError(err.response.data.message || 'Daily submission limit reached.');
        toast.error(`⛔ Rate limit: ${err.response.data.message}`, { duration: 5000 });
      } else {
        const msg = err.response?.data?.message || 'Submission failed. All your entered details have been preserved — please retry.';
        setSubmitError(msg);
        toast.error('Failed to submit complaint');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const downloadPDF = () => {
    const element = pdfRef.current;
    if (!element) return;
    
    // Make visible for rendering
    element.style.position = 'static';
    element.style.left = '0';
    element.style.opacity = '1';
    
    html2pdf().from(element).set({
      margin: [0.75, 0.75, 0.75, 0.75],
      filename: `Complaint_${formData.problemType || 'Report'}_${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
    }).save().then(() => {
      // Hide back after rendering
      element.style.position = 'absolute';
      element.style.left = '-9999px';
      element.style.opacity = '0';
    });
  };

  // Get confidence color
  const getConfidenceColor = (conf) => {
    if (conf >= 80) return { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' };
    if (conf >= 60) return { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' };
    return { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' };
  };

  const steps = [t('submit.step1', 'Upload Photo'), t('submit.step2', 'AI Analysis'), t('submit.step3', 'Review & Submit')];

  // Refined Civic Stepper
  const Stepper = () => (
    <div className="flex items-center justify-center mb-8 sm:mb-10">
      <div className="inline-flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-2xl border border-[var(--color-border)] bg-white shadow-xs max-w-full overflow-x-auto no-scrollbar">
        {steps.map((s, idx) => {
          const num = idx + 1;
          const isActive = step === num;
          const isCompleted = step > num;

          return (
            <div key={s} className="flex items-center shrink-0">
              <div
                className={`relative flex items-center justify-center px-3 sm:px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-[var(--color-brand-700)] text-white shadow-xs'
                    : isCompleted
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-gray-50 text-gray-500 border border-transparent'
                }`}
              >
                {isCompleted ? (
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                    <span className="hidden sm:inline">{s}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {num}
                    </span>
                    <span className={isActive ? 'inline' : 'hidden sm:inline'}>{s}</span>
                  </span>
                )}
              </div>

              {idx < steps.length - 1 && (
                <div className="w-4 sm:w-10 h-0.5 mx-1 sm:mx-2 bg-gray-200 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: isCompleted ? 1 : 0 }}
                    transition={{ duration: 0.25, ease: CIVIC_EASE }}
                    style={{ originX: 0 }}
                    className="h-full bg-emerald-600 rounded-full"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // AI Scanning State + Structured Review Skeleton Preview
  const AIScanningAnimation = () => {
    const stages = [
      'Checking photo clarity and civic relevance',
      'Inspecting EXIF coordinates & nearby reports',
      'Drafting formal municipal petition letter',
    ];
    const [stageIdx, setStageIdx] = useState(0);

    useEffect(() => {
      const timer = setInterval(() => {
        setStageIdx((prev) => (prev + 1 < stages.length ? prev + 1 : prev));
      }, 1800);
      return () => clearInterval(timer);
    }, []);

    return (
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center gap-6">
          <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-2xl overflow-hidden shadow-sm border border-gray-200 shrink-0 bg-gray-900">
            {preview && <img src={preview} className="w-full h-full object-cover opacity-90" alt="Analyzing uploaded photo" />}
            <motion.div
              className="absolute left-0 right-0 h-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
              animate={{ top: ['4%', '96%', '4%'] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
            />
            <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-emerald-400" />
            <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-emerald-400" />
            <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-emerald-400" />
            <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-emerald-400" />
          </div>

          <div className="flex-1 min-w-0 text-center md:text-left space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              <Cpu className="w-3.5 h-3.5 text-emerald-700" />
              <span>AI Civic Verification Active</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-gray-900">
              Analyzing Evidence & Jurisdiction...
            </h2>
            <div className="space-y-2 pt-1">
              {stages.map((label, idx) => (
                <div key={label} className="flex items-center justify-center md:justify-start gap-2.5 text-xs sm:text-sm">
                  {idx < stageIdx ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : idx === stageIdx ? (
                    <ScanLine className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-gray-300 shrink-0" />
                  )}
                  <span className={idx <= stageIdx ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Matched Step 3 skeleton so content pops in cleanly without layout jump */}
        <SubmitAnalysisSkeleton />
      </div>
    );
  };

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen pt-20 pb-14 bg-[var(--color-canvas)]"
    >
      <div className="civic-container max-w-5xl">
      {/* Hidden PDF Container — always in DOM, positioned offscreen */}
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
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '5px', color: '#1a1a1a' }}>FORMAL COMPLAINT</h2>
          <p style={{ fontSize: '11px', color: '#666' }}>Civic Issue Report: Civic Reporter</p>
        </div>
        
        <div style={{ whiteSpace: 'pre-wrap', marginBottom: '25px', fontSize: '13px', lineHeight: '1.8' }}>
          {formData.formalLetter || 'No complaint letter generated.'}
        </div>

        {translatedLetter && (
          <>
            <div style={{ borderTop: '1px solid #ccc', marginTop: '30px', paddingTop: '20px' }}>
              <p style={{ fontSize: '11px', color: '#888', fontWeight: 'bold', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                {LANGUAGES.find(l => l.code === selectedLanguage)?.name || 'Translation'} Version
              </p>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: '13px', lineHeight: '1.8' }}>
                {translatedLetter}
              </div>
            </div>
          </>
        )}

        <div style={{ marginTop: '30px', borderTop: '1px solid #ddd', paddingTop: '15px', fontSize: '10px', color: '#999' }}>
          <p>Date: {new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
          <p>Issue: {formData.problemType || 'Civic Issue'} | Severity: {formData.severity || 'Medium'} | Department: {formData.department || 'General Municipal Department'}</p>
          {authorityInfo && <p>Authority: {authorityInfo.authorityBody}</p>}
          <p>Location: {authorityInfo?.displayAddress || location.address || 'Not specified'}</p>
          <p>Generated by Smart Civic Reporter</p>
        </div>
      </div>

      {/* Enhanced Progress Stepper */}
      {step < 4 && <Stepper />}

      {step === 1 && (
        <div>
          <div className="text-center mb-6 sm:mb-8">
            <h1
              className="font-display font-bold mb-2 text-gray-900 tracking-[-0.02em]"
              style={{ fontSize: 'var(--text-h1)' }}
            >
              {t('submit.title')}
            </h1>
            <p className="text-sm sm:text-base text-gray-600 max-w-xl mx-auto">
              Upload a photo, and our AI will inspect, route, and prepare your formal petition.
            </p>
          </div>

          {/* Analysis failure recovery card preserving selected photo */}
          {analysisError && (
            <div className="max-w-xl mx-auto mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h4 className="font-display text-sm sm:text-base font-bold text-amber-950">
                  Automatic Analysis Interrupted
                </h4>
                <p className="text-xs sm:text-sm text-amber-900 mt-1">{analysisError}</p>
                {preview && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {file && (
                      <button
                        type="button"
                        onClick={() => handleUpload(file)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-brand-700)] text-white text-xs font-semibold hover:bg-[var(--color-brand-800)] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry Analysis
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleManualContinue}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                    >
                      Enter Details Manually <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Image Validation Error Banner */}
          {imageValidation && !imageValidation.isValid && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-5 flex items-start space-x-4"
            >
              <AlertCircle className="w-7 h-7 text-red-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-lg font-bold text-red-500">❌ Invalid Image Detected</h4>
                <p className="text-sm text-red-700 mt-1 font-medium">{sanitizeReason(imageValidation.reason)}</p>
                {imageValidation.detectedContent && !/unverified|null|undefined/i.test(imageValidation.detectedContent) && (
                  <p className="text-xs text-red-600/80 mt-2 font-medium">Detected: {sanitizeReason(imageValidation.detectedContent)}</p>
                )}
                <p className="text-xs text-gray-500 mt-3">Please upload a valid civic issue image (pothole, garbage, broken streetlight, drainage, etc.)</p>
              </div>
            </motion.div>
          )}

          {/* Rate Limit Error Banner */}
          {rateLimitError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-6 bg-orange-500/10 border border-orange-500/30 rounded-2xl p-5 flex items-start space-x-4"
            >
              <AlertCircle className="w-7 h-7 text-orange-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-lg font-bold text-orange-600">⛔ Daily Limit Reached</h4>
                <p className="text-sm text-orange-900 mt-1 font-medium">{rateLimitError.message}</p>
                <p className="text-xs text-gray-600 mt-2">You have submitted {rateLimitError.currentCount}/{rateLimitError.dailyLimit} complaints today. Try again tomorrow.</p>
              </div>
            </motion.div>
          )}

          {/* Reputation Block Banner */}
          {reputationBlocked && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-5 flex items-start space-x-4"
            >
              <AlertCircle className="w-7 h-7 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-lg font-bold text-red-600">🚫 Account Restricted</h4>
                <p className="text-sm text-red-900 mt-1 font-medium">Your account has been restricted due to too many invalid or spam complaints.</p>
                <p className="text-xs text-gray-600 mt-2">Contact admin to restore your submission privileges.</p>
              </div>
            </motion.div>
          )}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="upload"
            variants={tabPanelTransition}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <UploadBox onUpload={handleUpload} initialPreview={preview} />
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="loading"
            variants={tabPanelTransition}
            initial="initial"
            animate="animate"
            exit="exit"
            className="mt-4"
          >
            <AIScanningAnimation />
          </motion.div>
        )}

        {step === 3 && (
          <motion.form
            key="form"
            variants={tabPanelTransition}
            initial="initial"
            animate="animate"
            exit="exit"
            onSubmit={handleSubmit}
            className="p-5 sm:p-8 rounded-2xl max-w-4xl mx-auto space-y-6 bg-white border border-[var(--color-border)] shadow-sm"
          >
            {/* Duplicate warning banner — opens the detailed modal */}
            {duplicateWarning && duplicateResults.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex items-start space-x-4 mb-6 shadow-lg shadow-amber-500/5 cursor-pointer hover:bg-amber-500/15 transition-all"
                onClick={() => setShowDuplicateModal(true)}
              >
                <AlertCircle className="w-7 h-7 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                <div className="flex-1">
                  <h4 className="text-lg font-bold text-amber-700">⚠️ {duplicateResults.length} {t('submit.similarFound', 'Similar Complaint(s) Found')}</h4>
                  <p className="text-sm text-amber-900 mt-1 font-medium">
                    Our AI detected existing reports that match yours ({duplicateResults[0]?.similarityPercent}% similarity). Help avoid duplicates by supporting them.
                  </p>
                  <button 
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setShowDuplicateModal(true); }}
                    className="inline-flex items-center space-x-2 mt-3 px-4 py-2 bg-amber-500/20 text-amber-900 hover:bg-amber-500/30 rounded-xl transition-all font-semibold text-sm cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t('submit.reviewUpvote', 'Review & Upvote Existing')}</span>
                  </button>
                </div>
              </motion.div>
            )}

            {/* Top Analysis Header */}
            <div className="flex flex-col md:flex-row gap-5 pb-6 border-b border-gray-200">
              <div className="w-full md:w-56 aspect-[16/10] md:aspect-auto md:h-36 rounded-xl overflow-hidden border border-gray-200 relative shrink-0 bg-gray-100">
                <FadeImage
                  src={preview}
                  alt="Uploaded civic evidence"
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 right-2 px-2 py-0.5 bg-white/95 text-[11px] font-bold rounded-md text-emerald-800 border border-emerald-200 shadow-xs">
                  {t('submit.evidence', 'Evidence')}
                </div>
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className={`font-display text-xl sm:text-2xl font-bold tracking-tight ${aiData?.aiFallback ? 'text-amber-700' : 'text-emerald-800'}`}>
                      {aiData?.aiFallback ? t('submit.manualTemplate', 'Manual Review Template') : t('submit.aiComplete', 'AI Analysis Complete')}
                    </h2>
                    {aiData?.aiFallback && (
                      <p className="text-xs sm:text-sm text-amber-800 mt-1 flex items-center gap-1.5 font-medium">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{t('submit.aiUnavailableHint', 'AI temporarily unavailable — please review and edit the details below')}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('submit.changePhoto', 'Change Photo')}
                  </button>
                </div>

                {aiData && (
                  <div className="space-y-2.5">
                    <div className="p-3.5 rounded-xl border bg-gray-50 border-gray-200 flex flex-col">
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-[11px] text-gray-500 font-bold tracking-wide uppercase">
                          {t('submit.confidenceScore', 'Confidence Score')}
                        </span>
                        <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          {Math.round((aiData.confidence || 0) * 100)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.round((aiData.confidence || 0) * 100)}%` }}
                          transition={{ duration: 0.35, ease: CIVIC_EASE }}
                          className="h-full bg-emerald-600 rounded-full"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {getLocalizedProblemType(formData.problemType, t) || t('submit.unclassified', 'Unclassified Issue')}
                      </span>
                      <span
                        className={`tag ${
                          formData.severity === 'High'
                            ? 'tag-high'
                            : formData.severity === 'Low'
                              ? 'tag-low'
                              : 'tag-medium'
                        }`}
                      >
                        {formData.severity === 'High'
                          ? t('submit.sevBadgeHigh', 'High Severity')
                          : formData.severity === 'Low'
                            ? t('submit.sevBadgeLow', 'Low Severity')
                            : t('submit.sevBadgeMedium', 'Medium Severity')}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                        <Building2 className="w-3 h-3 text-emerald-700 shrink-0" />
                        <span>{getLocalizedDepartment(formData.department, t)}</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ===== AUTHORITY DETECTION SECTION ===== */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-700 flex items-center gap-2 uppercase tracking-wider">
                <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t('submit.authority')}</span>
              </label>

              {authorityLoading ? (
                <div className="p-4 rounded-xl border bg-gray-50 border-gray-200 space-y-2">
                  <SkeletonBlock className="h-4 w-48 max-w-full rounded" />
                  <SkeletonBlock className="h-3 w-72 max-w-full rounded" />
                </div>
              ) : authorityInfo ? (
                <div className="space-y-3">
                  {/* Authority Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border bg-emerald-50 border-emerald-200">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <span className="text-2xl shrink-0">
                        {AUTHORITY_TYPES.find(a => a.value === authorityInfo.authorityType)?.icon || '🏛️'}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-emerald-950 text-sm break-words">
                          {authorityInfo.authorityBody}
                        </p>
                        <p className="text-xs text-emerald-800 font-medium break-words">
                          {authorityInfo.authorityTitle} • {authorityInfo.displayAddress}
                        </p>
                      </div>
                    </div>
                    <div className="self-start sm:self-auto px-3 py-1 rounded-full text-xs font-bold bg-white text-emerald-800 border border-emerald-200 shrink-0 tabular-nums">
                      {authorityInfo.confidence}% {t('submit.matchBadge', 'Match')}
                    </div>
                  </div>

                  {/* Manual Override */}
                  <div className="space-y-1.5">
                    <span className="block text-xs text-gray-500 font-medium">
                      {t('submit.wrongJurisdiction', 'Incorrect jurisdiction? Select authority level:')}
                    </span>
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
                      {AUTHORITY_TYPES.map(({ value, label, icon }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => handleAuthorityOverride(value)}
                          className={`flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors border cursor-pointer ${
                            authorityOverride === value
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs'
                              : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <span className="shrink-0">{icon}</span>
                          <span className="truncate">{t(`authorityTypes.${value}`, label)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {authorityInfo.confidence < 70 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-900 font-medium">
                        Low confidence detection. Please verify the selected authority type above.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl border text-xs sm:text-sm bg-gray-50 border-gray-200 text-gray-600 font-medium">
                  Location needed to detect authority. Drag the map pin or enable browser GPS.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              {/* Left Column: Metadata & Map */}
              <div className="space-y-5">
                <div>
                  <LocationDetector
                    status={exifStatus}
                    source={exifSource}
                    address={exifAddress}
                    onManualSelect={() => {
                      if (location.lat && location.lng) {
                        setMapCenter({ lat: location.lat, lng: location.lng });
                        setMarkerPos({ lat: location.lat, lng: location.lng });
                        handleDetectAuthority(location.lat, location.lng);
                      }
                      setExifStatus('not_found');
                      setLocationSource('MANUAL');
                      toast('Drag the marker to set location manually', { icon: '📍' });
                    }}
                  />

                  <label className="text-xs font-bold text-gray-700 mb-2 mt-4 flex items-center gap-2 uppercase tracking-wider">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    <span>{t('submit.exactLocation', 'Exact Location')}</span>
                  </label>
                  <div className="bg-gray-50 rounded-2xl border border-gray-200 overflow-hidden relative h-[240px] sm:h-[300px]">
                    {useFallbackMap ? (
                      <FallbackOsmMap
                        center={markerPos || mapCenter}
                        zoom={15}
                        interactivePin
                        markers={
                          markerPos
                            ? [
                                {
                                  id: 'submit-pin',
                                  lat: markerPos.lat,
                                  lng: markerPos.lng,
                                  color: 'emerald',
                                  title: 'Selected issue location (drag or click map to adjust)',
                                },
                              ]
                            : []
                        }
                        onPinChange={({ lat, lng }) =>
                          onMarkerDragEnd({
                            latLng: { lat: () => lat, lng: () => lng },
                          })
                        }
                      />
                    ) : !isLoaded ? (
                      <div className="w-full h-full shimmer" />
                    ) : (
                      <GoogleMap
                        mapContainerStyle={mapContainerStyle}
                        center={mapCenter}
                        zoom={15}
                        options={{ disableDefaultUI: true, zoomControl: true, mapId: 'civic_map' }}
                        onLoad={(map) => setMapInstance(map)}
                      >
                        {markerPos && mapInstance && <AdvancedMarker map={mapInstance} position={markerPos} draggable={true} onDragEnd={onMarkerDragEnd} />}
                      </GoogleMap>
                    )}
                    <div className="absolute top-3 left-3 right-3 z-20 bg-white/95 backdrop-blur-xs p-2.5 rounded-xl border border-gray-200 shadow-xs flex items-start gap-2 text-gray-900 pointer-events-none">
                      <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span className="flex-1 min-w-0 font-semibold text-xs line-clamp-2">
                        {authorityInfo?.displayAddress || location.address || t('submit.dragPinHint', 'Drag marker to adjust location')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                      {t('submit.problemType')}
                    </label>
                    <input
                      type="text"
                      required
                      className="civic-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                      value={getLocalizedProblemType(formData.problemType, t)}
                      onChange={(e) => handleProblemTypeChange(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                      {t('submit.severity')}
                    </label>
                    <select
                      aria-label={t('submit.severity', 'Issue severity')}
                      className="civic-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                      value={formData.severity}
                      onChange={(e) => handleSeverityChange(e.target.value)}
                    >
                      <option value="Low">{t('submit.sevLow', 'Low - Not Urgent')}</option>
                      <option value="Medium">{t('submit.sevMedium', 'Medium - Needs Attention')}</option>
                      <option value="High">{t('submit.sevHigh', 'High - Emergency')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 mb-1.5 flex items-center gap-2 uppercase tracking-wider">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    <span>{t('submit.department')}</span>
                  </label>
                  <select
                    aria-label={t('submit.department', 'Suggested municipal department')}
                    className="civic-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-white"
                    value={formData.department || 'General Municipal Department'}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.value} value={dept.value}>
                        {t(`departments.${dept.translationKey}`, dept.label)}
                      </option>
                    ))}
                    {formData.department &&
                      !DEPARTMENTS.some((d) => d.value === formData.department) && (
                        <option value={formData.department}>{formData.department}</option>
                      )}
                  </select>
                </div>
              </div>

              {/* Right Column: Formal Letter + Language */}
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <label className="text-xs font-bold text-gray-700 flex items-center gap-2 uppercase tracking-wider">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>{t('submit.formalComplaint')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={downloadPDF}
                    className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border border-emerald-200 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('submit.downloadPdf', 'Download PDF')}</span>
                  </button>
                </div>

                {/* English Letter */}
                <div className="bg-gray-50 text-gray-900 p-4 sm:p-5 rounded-xl border border-gray-200 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-emerald-600" />
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wider">
                      {t('submit.englishDoc', 'English Document')}
                    </p>
                    {letterManuallyEdited && (
                      <button
                        type="button"
                        onClick={() => {
                          setLetterManuallyEdited(false);
                          if (selectedLanguage !== 'en') setTranslationStale(true);
                          setFormData((prev) => ({
                            ...prev,
                            formalLetter: composeLetterForState({
                              problemType: prev.problemType,
                              severity: prev.severity,
                              department: prev.department,
                            }),
                          }));
                        }}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        {t('submit.syncFields', 'Sync with fields')}
                      </button>
                    )}
                  </div>
                  <textarea
                    value={formData.formalLetter || ''}
                    onChange={(e) => {
                      setLetterManuallyEdited(true);
                      setFormData({ ...formData, formalLetter: e.target.value });
                    }}
                    rows="9"
                    className="w-full bg-transparent border-none text-sm font-serif text-gray-900 resize-y leading-relaxed focus:outline-none"
                  />
                </div>

                {/* Language Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs text-gray-600 font-bold uppercase tracking-wider whitespace-nowrap">
                      {t('submit.translateTo')}
                    </span>
                  </div>
                  <select
                    aria-label="Translate formal letter to regional language"
                    value={selectedLanguage}
                    onChange={(e) => handleTranslate(e.target.value)}
                    className="civic-input flex-1 rounded-lg px-3 py-2 text-sm font-semibold"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.nativeName} ({lang.name})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Translated Letter */}
                <AnimatePresence>
                  {selectedLanguage !== 'en' && (
                    <motion.div
                      variants={accordionMotion}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="overflow-hidden"
                    >
                      <div className="bg-[#fdfdfd] text-gray-800 p-4 sm:p-5 rounded-xl border border-gray-200 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-600" />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2">
                            <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wider">
                              {LANGUAGES.find(l => l.code === selectedLanguage)?.nativeName || ''} {t('submit.documentSuffix', 'Document')}
                            </p>
                            {translationStale && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                {t('submit.letterUpdated', 'Letter updated')}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={translating}
                            onClick={() => handleTranslate(selectedLanguage, formData.formalLetter)}
                            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {translating ? t('submit.translating', 'Translating letter...') : t('submit.retranslate', 'Re-translate')}
                          </button>
                        </div>
                        {translating ? (
                          <div className="space-y-2.5 py-3">
                            <SkeletonBlock className="h-3.5 w-full rounded" />
                            <SkeletonBlock className="h-3.5 w-11/12 rounded" />
                            <SkeletonBlock className="h-3.5 w-4/5 rounded" />
                            <SkeletonBlock className="h-3.5 w-9/12 rounded" />
                          </div>
                        ) : (
                          <textarea
                            value={translatedLetter}
                            onChange={(e) => setTranslatedLetter(e.target.value)}
                            rows="7"
                            placeholder={`${LANGUAGES.find(l => l.code === selectedLanguage)?.nativeName || ''} ${t('submit.documentSuffix', 'Document')}...`}
                            className="font-devanagari w-full bg-transparent border-none text-sm text-gray-900 resize-y leading-relaxed focus:outline-none"
                          />
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {submitError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs sm:text-sm text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="font-medium">{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`civic-btn w-full min-h-[48px] py-3.5 rounded-xl text-sm sm:text-base font-bold flex items-center justify-center gap-2 text-white transition-colors ${
                isSubmitting
                  ? 'bg-gray-400 cursor-not-allowed'
                  : duplicateWarning
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] shadow-sm'
              }`}
            >
              {isSubmitting
                ? (t('common.loading') || 'Submitting to Authority...')
                : duplicateWarning
                  ? t('submit.submitNewBtn', 'Submit New Complaint')
                  : (t('submit.submitBtn') || 'Submit Official Complaint')}
            </button>

            <DuplicateModal
              isOpen={showDuplicateModal}
              onClose={() => setShowDuplicateModal(false)}
              similarComplaints={duplicateResults}
              onSubmitAnyway={() => {
                setShowDuplicateModal(false);
                const fakeEvent = { preventDefault: () => {} };
                handleSubmit(fakeEvent);
              }}
              isSubmitting={isSubmitting}
            />
          </motion.form>
        )}

        {/* Status Step 4: Success Screen */}
        {step === 4 && (
          <motion.div
            key="success"
            variants={tabPanelTransition}
            initial="initial"
            animate="animate"
            exit="exit"
            className="bg-white border border-[var(--color-border)] shadow-sm p-6 sm:p-10 rounded-2xl max-w-xl mx-auto text-center"
          >
            <div className="w-16 h-16 mx-auto mb-5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-700" />
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold mb-2 text-gray-900">
              {t('submit.submittedTitle', 'Submitted Successfully')}
            </h2>
            <p className="text-sm sm:text-base text-gray-600 mb-6">
              {t('submit.submittedSubtitle', 'Your grievance has been logged and dispatched to the designated civic body.')}
            </p>

            {authorityInfo && (
              <div className="border rounded-xl p-4 mb-4 text-left bg-gray-50 border-gray-200">
                <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">
                  {t('submit.addressedTo', 'Complaint Addressed To')}
                </p>
                <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span>{AUTHORITY_TYPES.find(a => a.value === authorityInfo.authorityType)?.icon}</span>
                  <span>{authorityInfo.authorityBody}</span>
                </p>
              </div>
            )}

            <div className="border rounded-2xl p-4 sm:p-5 text-left mb-7 bg-white border-gray-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3.5 mb-3.5">
                <span className="text-gray-500 font-bold uppercase tracking-wider text-xs">
                  {t('submit.complaintId', 'Complaint ID')}
                </span>
                <div className="inline-flex items-center border rounded-lg overflow-hidden bg-gray-50 border-gray-200 max-w-full">
                  <div className="px-3 py-1.5 font-mono text-xs sm:text-sm font-bold text-emerald-800 break-all select-all">
                    #{submittedId}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        copyToClipboard(submittedId);
                        toast.success('Complaint ID copied to clipboard!', { position: 'bottom-center' });
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      } catch {
                        toast.error('Failed to copy. Please select text manually.');
                      }
                    }}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 transition-colors flex items-center justify-center border-l border-gray-200 cursor-pointer shrink-0"
                    title="Copy Complaint ID"
                    aria-label="Copy Complaint ID"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-emerald-700" />}
                  </button>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-xs sm:text-sm">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-gray-700 leading-relaxed font-medium break-words">
                  {authorityInfo?.displayAddress || location.address || 'User Specified Location'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex-1 min-h-[44px] py-2.5 px-5 rounded-xl font-semibold text-sm border bg-white hover:bg-gray-50 text-gray-800 border-gray-200 cursor-pointer transition-colors"
              >
                {t('submit.viewDashboard', 'View Dashboard')}
              </button>

              <button
                type="button"
                onClick={() => navigate('/my-complaints')}
                className="civic-btn flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl font-semibold text-sm bg-[var(--color-brand-700)] hover:bg-[var(--color-brand-800)] text-white cursor-pointer"
              >
                <span>{t('submit.trackStatus', 'Track Status')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default Submit;
