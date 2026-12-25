import { useEffect, useState } from 'react';
import { useJsApiLoader } from '@react-google-maps/api';

export const GOOGLE_MAPS_LIBRARIES = ['marker'];
export const GOOGLE_MAPS_IDS = ['civic_map'];

export const GOOGLE_MAPS_LOADER_OPTIONS = {
  id: 'civic-google-map-script',
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  mapIds: GOOGLE_MAPS_IDS,
  libraries: GOOGLE_MAPS_LIBRARIES,
};

let globalMapAuthFailed = false;
const authFailureListeners = new Set();

function installGmAuthFailureHook() {
  if (typeof window === 'undefined' || window.__civicGmAuthHookInstalled) return;
  window.__civicGmAuthHookInstalled = true;
  const prevHandler = window.gm_authFailure;
  window.gm_authFailure = (...args) => {
    globalMapAuthFailed = true;
    authFailureListeners.forEach((cb) => cb(true));
    if (typeof prevHandler === 'function') {
      try {
        prevHandler(...args);
      } catch {
        // ignore
      }
    }
  };
}

installGmAuthFailureHook();

/**
 * Shared loader hook that automatically detects Google Maps key/quota/auth
 * errors (`window.gm_authFailure` or `loadError`) so views switch cleanly to
 * the OpenStreetMap fallback instead of showing Google's error frame.
 */
export function useCivicGoogleMaps() {
  const [authFailed, setAuthFailed] = useState(globalMapAuthFailed);
  const { isLoaded, loadError } = useJsApiLoader(GOOGLE_MAPS_LOADER_OPTIONS);

  useEffect(() => {
    installGmAuthFailureHook();
    if (globalMapAuthFailed) setAuthFailed(true);
    authFailureListeners.add(setAuthFailed);
    return () => {
      authFailureListeners.delete(setAuthFailed);
    };
  }, []);

  const useFallback = Boolean(
    authFailed || loadError || !GOOGLE_MAPS_LOADER_OPTIONS.googleMapsApiKey
  );

  return { isLoaded, loadError, authFailed, useFallback };
}
