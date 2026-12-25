import { useState, useEffect, useRef, useMemo } from 'react';
import { Plus, Minus, Crosshair } from 'lucide-react';

const TILE_SIZE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
const MAX_LAT = 85.05112878;

function clampLat(lat) {
  return Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
}

function latLngToWorldPx(lat, lng, zoom) {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampLat(lat) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x, y, zoom) {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return {
    lat: clampLat(lat),
    lng: ((((lng + 180) % 360) + 360) % 360) - 180,
  };
}

const PIN_STYLES = {
  green: { fill: '#10B981', stroke: '#065F46' },
  emerald: { fill: '#08745A', stroke: '#044E3C' },
  amber: { fill: '#F59E0B', stroke: '#92400E' },
  red: { fill: '#EF4444', stroke: '#991B1B' },
};

/**
 * Zero-dependency OpenStreetMap Web Mercator slippy map used automatically
 * when Google Maps API quota/auth fails or no key is configured.
 */
const FallbackOsmMap = ({
  center = { lat: 20.5937, lng: 78.9629 },
  zoom = 12,
  markers = [],
  fitToMarkers = false,
  interactivePin = false,
  onMarkerClick,
  onPinChange,
  children,
  className = '',
}) => {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [viewCenter, setViewCenter] = useState(center);
  const [viewZoom, setViewZoom] = useState(
    Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(zoom)))
  );
  const dragRef = useRef(null);
  const pinDragRef = useRef(null);
  const [pinPreview, setPinPreview] = useState(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const validMarkers = useMemo(
    () =>
      markers.filter(
        (m) =>
          m &&
          Number.isFinite(Number(m.lat)) &&
          Number.isFinite(Number(m.lng))
      ),
    [markers]
  );

  const markerKey = useMemo(
    () => validMarkers.map((m) => `${m.id}:${Number(m.lat).toFixed(4)},${Number(m.lng).toFixed(4)}`).join('|'),
    [validMarkers]
  );

  // Sync center when caller explicitly updates center (and not fitting multiple markers)
  useEffect(() => {
    if (!fitToMarkers && center && Number.isFinite(Number(center.lat)) && Number.isFinite(Number(center.lng))) {
      setViewCenter({ lat: Number(center.lat), lng: Number(center.lng) });
    }
  }, [center?.lat, center?.lng, fitToMarkers]);

  const computeFitView = () => {
    if (validMarkers.length === 0) {
      return {
        center: center || { lat: 20.5937, lng: 78.9629 },
        zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(zoom))),
      };
    }
    if (validMarkers.length === 1) {
      return {
        center: { lat: Number(validMarkers[0].lat), lng: Number(validMarkers[0].lng) },
        zoom: Math.max(12, Math.min(15, Math.round(zoom))),
      };
    }
    let minLat = 90;
    let maxLat = -90;
    let minLng = 180;
    let maxLng = -180;
    for (const m of validMarkers) {
      const lat = Number(m.lat);
      const lng = Number(m.lng);
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
    const nextCenter = { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
    const w = Math.max(160, (size.width || 320) - 64);
    const h = Math.max(160, (size.height || 300) - 64);
    let fittedZoom = MIN_ZOOM;
    for (let z = 15; z >= MIN_ZOOM; z--) {
      const nw = latLngToWorldPx(maxLat, minLng, z);
      const se = latLngToWorldPx(minLat, maxLng, z);
      if (Math.abs(se.x - nw.x) <= w && Math.abs(se.y - nw.y) <= h) {
        fittedZoom = z;
        break;
      }
    }
    return { center: nextCenter, zoom: fittedZoom };
  };

  useEffect(() => {
    if (!fitToMarkers || size.width === 0) return;
    const next = computeFitView();
    setViewCenter(next.center);
    setViewZoom(next.zoom);
  }, [fitToMarkers, markerKey, size.width > 0]);

  const width = size.width || 360;
  const height = size.height || 300;
  const centerPx = latLngToWorldPx(viewCenter.lat, viewCenter.lng, viewZoom);
  const topLeftX = centerPx.x - width / 2;
  const topLeftY = centerPx.y - height / 2;
  const maxTileIdx = 2 ** viewZoom;

  const tiles = useMemo(() => {
    const startTx = Math.floor(topLeftX / TILE_SIZE);
    const endTx = Math.floor((topLeftX + width) / TILE_SIZE);
    const startTy = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
    const endTy = Math.min(maxTileIdx - 1, Math.floor((topLeftY + height) / TILE_SIZE));
    const list = [];
    for (let tx = startTx; tx <= endTx; tx++) {
      const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
      for (let ty = startTy; ty <= endTy; ty++) {
        list.push({
          key: `${viewZoom}-${tx}-${ty}`,
          src: `https://tile.openstreetmap.org/${viewZoom}/${wrappedTx}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        });
      }
    }
    return list;
  }, [topLeftX, topLeftY, width, height, viewZoom, maxTileIdx]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('[data-osm-control], [data-osm-marker], [data-osm-popup]')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startCenterPx: latLngToWorldPx(viewCenter.lat, viewCenter.lng, viewZoom),
      moved: 0,
    };
  };

  const handlePointerMove = (e) => {
    if (pinDragRef.current) {
      const dx = e.clientX - pinDragRef.current.startX;
      const dy = e.clientY - pinDragRef.current.startY;
      pinDragRef.current.moved = Math.hypot(dx, dy);
      const nextLatLng = worldPxToLatLng(
        pinDragRef.current.startPinPx.x + dx,
        pinDragRef.current.startPinPx.y + dy,
        viewZoom
      );
      setPinPreview(nextLatLng);
      return;
    }
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    dragRef.current.moved = Math.hypot(dx, dy);
    const nextCenter = worldPxToLatLng(
      dragRef.current.startCenterPx.x - dx,
      dragRef.current.startCenterPx.y - dy,
      viewZoom
    );
    setViewCenter(nextCenter);
  };

  const handlePointerUp = (e) => {
    if (pinDragRef.current) {
      const dx = e.clientX - pinDragRef.current.startX;
      const dy = e.clientY - pinDragRef.current.startY;
      const nextLatLng = worldPxToLatLng(
        pinDragRef.current.startPinPx.x + dx,
        pinDragRef.current.startPinPx.y + dy,
        viewZoom
      );
      pinDragRef.current = null;
      setPinPreview(null);
      if (interactivePin && onPinChange) {
        onPinChange(nextLatLng);
      }
      return;
    }
    if (!dragRef.current) return;
    const { moved } = dragRef.current;
    dragRef.current = null;

    if (interactivePin && moved < 5 && onPinChange && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const clickWorldX = topLeftX + (e.clientX - rect.left);
      const clickWorldY = topLeftY + (e.clientY - rect.top);
      onPinChange(worldPxToLatLng(clickWorldX, clickWorldY, viewZoom));
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
        pinDragRef.current = null;
        setPinPreview(null);
      }}
      className={`relative w-full h-full overflow-hidden select-none bg-[#E9EFEA] ${
        interactivePin ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      } ${className}`}
      style={{ touchAction: 'none' }}
      role="region"
      aria-label="Interactive OpenStreetMap issue view"
    >
      {/* OSM Raster Tiles */}
      {tiles.map((t) => (
        <img
          key={t.key}
          src={t.src}
          alt=""
          width={TILE_SIZE}
          height={TILE_SIZE}
          draggable={false}
          className="absolute pointer-events-none select-none max-w-none"
          style={{ left: t.left, top: t.top, width: TILE_SIZE, height: TILE_SIZE }}
        />
      ))}

      {/* Marker Pins */}
      {validMarkers.map((m) => {
        const displayLat = interactivePin && pinPreview ? pinPreview.lat : Number(m.lat);
        const displayLng = interactivePin && pinPreview ? pinPreview.lng : Number(m.lng);
        const pos = latLngToWorldPx(displayLat, displayLng, viewZoom);
        const left = pos.x - topLeftX;
        const top = pos.y - topLeftY;
        const style = PIN_STYLES[m.color] || PIN_STYLES.emerald;

        return (
          <button
            key={m.id}
            type="button"
            data-osm-marker="true"
            title={m.title || 'View issue location'}
            onPointerDown={(e) => {
              if (!interactivePin) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              pinDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                startPinPx: latLngToWorldPx(displayLat, displayLng, viewZoom),
                moved: 0,
              };
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (onMarkerClick) onMarkerClick(m);
            }}
            className="absolute -translate-x-1/2 -translate-y-full focus:outline-none group z-10"
            style={{ left, top }}
            aria-label={m.title || 'Issue location marker'}
          >
            <svg
              width="26"
              height="34"
              viewBox="0 0 26 34"
              className="drop-shadow-md transition-transform duration-150 group-hover:scale-110"
              aria-hidden="true"
            >
              <path
                d="M13 1C6.373 1 1 6.373 1 13c0 8.5 12 20 12 20s12-11.5 12-20C25 6.373 19.627 1 13 1z"
                fill={style.fill}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <circle cx="13" cy="13" r="4.2" fill="#FFFFFF" stroke={style.stroke} strokeWidth="1.2" />
            </svg>
          </button>
        );
      })}

      {/* Floating Info Popup / Custom Overlay */}
      {children && (
        <div
          data-osm-popup="true"
          className="absolute inset-0 z-20 pointer-events-none [&>*]:pointer-events-auto"
        >
          {children}
        </div>
      )}

      {/* Zoom & Fit Controls */}
      <div
        data-osm-control="true"
        className="absolute right-2.5 bottom-7 z-20 flex flex-col gap-1 bg-white/95 rounded-lg border border-gray-200 shadow-sm p-1"
      >
        <button
          type="button"
          onClick={() => setViewZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
          aria-label="Zoom in"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setViewZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
          aria-label="Zoom out"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        {fitToMarkers && validMarkers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const next = computeFitView();
              setViewCenter(next.center);
              setViewZoom(next.zoom);
            }}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 border-t border-gray-100 pt-1"
            aria-label="Center map on issues"
            title="Fit issues in view"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Attribution */}
      <div
        data-osm-control="true"
        className="absolute left-2 bottom-1.5 z-20 px-2 py-0.5 rounded bg-white/90 border border-gray-200/80 text-[10px] font-medium text-gray-600 shadow-2xs"
      >
        © OpenStreetMap contributors
      </div>
    </div>
  );
};

export default FallbackOsmMap;
