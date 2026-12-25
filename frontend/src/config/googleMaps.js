export const GOOGLE_MAPS_LIBRARIES = ['marker'];
export const GOOGLE_MAPS_IDS = ['civic_map'];

export const GOOGLE_MAPS_LOADER_OPTIONS = {
  id: 'civic-google-map-script',
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  mapIds: GOOGLE_MAPS_IDS,
  libraries: GOOGLE_MAPS_LIBRARIES,
};
