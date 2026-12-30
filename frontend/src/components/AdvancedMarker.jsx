import { useEffect, useRef } from 'react';

/**
 * AdvancedMarker — wraps google.maps.marker.AdvancedMarkerElement using native DOM events ('gmp-click', 'dragend').
 */
const AdvancedMarker = ({ map, position, draggable, onDragEnd, onClick, icon, title }) => {
  const markerRef = useRef(null);
  const onClickRef = useRef(onClick);
  const onDragEndRef = useRef(onDragEnd);

  onClickRef.current = onClick;
  onDragEndRef.current = onDragEnd;

  useEffect(() => {
    if (!map || !position || !window.google?.maps?.marker?.AdvancedMarkerElement) return;

    let content = undefined;
    if (icon) {
      const img = document.createElement('img');
      img.src = icon;
      img.width = 32;
      img.height = 32;
      img.style.cursor = 'pointer';
      content = img;
    }

    const hasClick = typeof onClickRef.current === 'function';
    const isDraggable = Boolean(draggable);

    const marker = new window.google.maps.marker.AdvancedMarkerElement({
      map,
      position,
      gmpDraggable: isDraggable,
      gmpClickable: hasClick,
      title: title || '',
      ...(content ? { content } : {}),
    });

    const handleClick = () => {
      onClickRef.current?.();
    };

    const handleDragEnd = () => {
      onDragEndRef.current?.({
        latLng: {
          lat: () => marker.position.lat,
          lng: () => marker.position.lng,
        },
      });
    };

    if (hasClick) {
      marker.addEventListener('gmp-click', handleClick);
    }

    if (isDraggable && typeof onDragEndRef.current === 'function') {
      marker.addEventListener('gmp-dragend', handleDragEnd);
    }

    markerRef.current = marker;

    return () => {
      if (markerRef.current) {
        if (hasClick) markerRef.current.removeEventListener('gmp-click', handleClick);
        if (isDraggable) markerRef.current.removeEventListener('gmp-dragend', handleDragEnd);
        markerRef.current.map = null;
        markerRef.current = null;
      }
    };
  }, [map, position?.lat, position?.lng, draggable, icon, title]);

  return null;
};

export default AdvancedMarker;
