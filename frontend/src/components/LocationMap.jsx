import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap, useMapEvents } from 'react-leaflet';
import { useEffect, useMemo, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});
const defaultIcon = new L.Icon.Default();

const icons = {
  worker: L.divIcon({
    className: 'sc-worker-marker',
    html: '<span class="sc-worker-pulse"></span><span class="sc-worker-dot"></span>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  }),
  site: L.divIcon({
    className: 'sc-site-marker',
    html: '<span class="sc-site-pin"></span>',
    iconSize: [28, 34],
    iconAnchor: [14, 32],
    popupAnchor: [0, -30],
  }),
};

if (typeof document !== 'undefined' && !document.getElementById('sc-map-marker-styles')) {
  const style = document.createElement('style');
  style.id = 'sc-map-marker-styles';
  style.textContent = `
    .sc-worker-marker{position:relative}.sc-worker-dot{position:absolute;inset:5px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 6px rgba(15,23,42,.45)}
    .sc-worker-pulse{position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,.35);animation:sc-marker-pulse 1.8s ease-out infinite}
    .sc-site-pin{display:block;width:26px;height:26px;background:#ea580c;border:3px solid #fff;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);box-shadow:0 2px 8px rgba(15,23,42,.4)}
    @keyframes sc-marker-pulse{0%{transform:scale(.7);opacity:.9}100%{transform:scale(1.9);opacity:0}}
  `;
  document.head.appendChild(style);
}

function ChangeView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

function MapClickHandler({ interactive, onLocationSelect }) {
  useMapEvents({
    click(e) {
      if (interactive && onLocationSelect) {
        onLocationSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

function MapUtilities({ markers, polylines, fitToMarkers, fitKey, center, zoom }) {
  const map = useMap();
  const fittedKeyRef = useRef(null);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!fitToMarkers) return;
    const key = fitKey ?? '__initial-fit';
    if (fittedKeyRef.current === key) return;
    const points = [];
    markers.forEach((marker) => {
      if (Number.isFinite(marker.lat) && Number.isFinite(marker.lng)) points.push([marker.lat, marker.lng]);
    });
    polylines.forEach((line) => {
      (line.positions || []).forEach((point) => points.push(point));
    });
    if (points.length === 0) return;
    fittedKeyRef.current = key;
    if (points.length === 1) {
      map.setView(points[0], Math.max(zoom, 14));
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 });
  }, [map, markers, polylines, fitToMarkers, fitKey, zoom]);

  useEffect(() => {
    if (!fitToMarkers) map.setView(center, zoom);
  }, [center, zoom, fitToMarkers, map]);

  return null;
}

const LocationMap = ({
  center = [10.8505, 76.2711],
  zoom = 13,
  markers = [],
  polylines = [],
  circles = [],
  fitToMarkers = false,
  fitKey,
  onLocationSelect,
  height = '400px',
  interactive = true,
}) => {
  const markerData = useMemo(() => markers.filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lng)), [markers]);

  return (
    <div
      role="region"
      aria-label="Interactive Kerala worker location map"
      style={{ height, width: '100%' }}
      className="rounded-2xl overflow-hidden shadow-medium border border-slate-200/80 bg-slate-100"
    >
      <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }}>
        <MapClickHandler interactive={interactive} onLocationSelect={onLocationSelect} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {!fitToMarkers && <ChangeView center={center} zoom={zoom} />}
        <MapUtilities
          markers={markerData}
          polylines={polylines}
          fitToMarkers={fitToMarkers}
          fitKey={fitKey}
          center={center}
          zoom={zoom}
        />

        {polylines.map((line, index) => (
          <Polyline
            key={`line-${index}`}
            positions={line.positions || []}
            pathOptions={{ color: line.color || '#2563eb', weight: line.weight || 4, dashArray: line.dashArray }}
          />
        ))}
        {circles.map((circle, index) => (
          <Circle
            key={`circle-${index}`}
            center={circle.center}
            radius={circle.radius}
            pathOptions={{ color: circle.color || '#2563eb', weight: 1, fillOpacity: 0.12 }}
          />
        ))}
        {markerData.map((marker, index) => (
          <Marker
            key={marker.id || `${marker.lat}-${marker.lng}-${index}`}
            position={[marker.lat, marker.lng]}
            icon={icons[marker.kind] || defaultIcon}
          >
            {marker.popup && (
              <Popup>
                <div className="p-1.5 min-w-[160px]">
                  <h3 className="font-heading font-bold text-slate-900 text-sm">{marker.popup.title}</h3>
                  {marker.popup.description && <p className="text-xs text-slate-600 mt-1">{marker.popup.description}</p>}
                  {marker.popup.action && (
                    <button
                      type="button"
                      onClick={marker.popup.action}
                      className="mt-2.5 min-h-[36px] w-full text-xs font-semibold bg-primary-700 hover:bg-primary-800 text-white px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      {marker.popup.actionLabel || 'View Details'}
                    </button>
                  )}
                </div>
              </Popup>
            )}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export default LocationMap;
