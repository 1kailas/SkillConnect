import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { FiAlertTriangle, FiMapPin, FiNavigation, FiRadio } from 'react-icons/fi';
import toast from 'react-hot-toast';
import LocationMap from './LocationMap';
import LoadingSpinner from './LoadingSpinner';
import { getHiringLocation } from '../services/hiringService';
import createSocket from '../lib/socket';
import { formatDistance, haversineMeters } from '../utils/location';

const LiveTrackingMap = ({ hiring, hiringId, height = '420px' }) => {
  const id = hiringId || hiring?._id;
  const [locationState, setLocationState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [connected, setConnected] = useState(false);
  const [, setClock] = useState(0);
  const socketRef = useRef(null);

  const loadLocation = useCallback(async ({ quiet = false } = {}) => {
    if (!id) return;
    try {
      if (!quiet) setLoading(true);
      const response = await getHiringLocation(id);
      setLocationState(response.data);
      setUnavailable(false);
    } catch (error) {
      if ([403, 404].includes(error.response?.status)) {
        setUnavailable(true);
      } else if (!quiet) {
        toast.error(error.response?.data?.message || 'Unable to load live location');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLocationState(null);
    setUnavailable(false);
    loadLocation();
  }, [loadLocation]);

  useEffect(() => {
    if (!id || unavailable) return undefined;
    const socket = createSocket({ reconnection: true });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-hiring', id, (ack) => {
        if (!ack?.success) setUnavailable((current) => current || false);
      });
      loadLocation({ quiet: true });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('hiring-location', (payload) => {
      if (String(payload?.hiringId) !== String(id)) return;
      setLocationState((current) => {
        if (!current) return current;
        const point = payload.point || payload.trailPoint;
        return {
          ...current,
          sharingEnabled: true,
          lastLocation: payload.location,
          trail: [...(current.trail || []), ...(point ? [point] : [])].slice(-100),
          stale: false,
          distanceToSiteMeters: haversineMeters(payload.location, current.workLocation),
        };
      });
    });
    socket.on('hiring-sharing', (payload) => {
      if (String(payload?.hiringId) !== String(id)) return;
      setLocationState((current) => current ? {
        ...current,
        sharingEnabled: payload.enabled,
        ...(payload.enabled ? {} : { lastLocation: null, trail: [] }),
      } : current);
      if (!payload.enabled) toast('Worker stopped sharing location');
    });

    return () => {
      socket.emit('leave-hiring', id);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [id, unavailable, loadLocation]);

  useEffect(() => {
    if (!id) return undefined;
    const poll = setInterval(() => {
      if (!socketRef.current?.connected) loadLocation({ quiet: true });
    }, 20000);
    const clock = setInterval(() => setClock((value) => value + 1), 10000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [id, loadLocation]);

  const status = locationState?.status || hiring?.status;
  const sharingEnabled = locationState?.sharingEnabled ?? hiring?.sharingEnabled;
  const lastLocation = locationState?.lastLocation ?? hiring?.lastLocation;
  const trail = locationState?.trail ?? hiring?.trail ?? [];
  const workLocation = locationState?.workLocation ?? hiring?.workLocation;
  const stale = locationState?.stale;

  const markers = useMemo(() => {
    const result = [];
    if (lastLocation) {
      result.push({
        id: 'worker', lat: lastLocation.lat, lng: lastLocation.lng, kind: 'worker',
        popup: { title: 'Worker live location', description: `Accuracy ${lastLocation.accuracy ? `${Math.round(lastLocation.accuracy)} m` : 'unknown'}` },
      });
    }
    if (workLocation) {
      result.push({
        id: 'site', lat: workLocation.lat, lng: workLocation.lng, kind: 'site',
        popup: { title: 'Work site', description: workLocation.address || workLocation.city || 'Hiring work site' },
      });
    }
    return result;
  }, [lastLocation, workLocation]);

  const positions = (trail || []).map((point) => [point.lat, point.lng]);
  const emptyMessage = unavailable
    ? 'Live tracking is unavailable for this hiring.'
    : status !== 'active'
      ? 'Hiring is not active.'
      : !sharingEnabled
        ? 'Location sharing is off.'
        : !lastLocation
          ? "Worker hasn't shared location yet."
          : null;

  if (loading && !locationState) return <LoadingSpinner text="Loading live tracking..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-2 text-sm font-medium ${connected ? 'text-emerald-700' : 'text-amber-700'}`}>
          <FiRadio aria-hidden="true" /> {connected ? 'Live socket connected' : 'Polling fallback active'}
        </span>
        {lastLocation?.updatedAt && (
          <span className="text-sm text-slate-600">
            Updated {formatDistanceToNow(new Date(lastLocation.updatedAt), { addSuffix: true })}
          </span>
        )}
      </div>

      {stale && lastLocation && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          <FiAlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
          Location is stale. The worker may be offline or may have closed the sharing page.
        </div>
      )}

      {emptyMessage ? (
        <div className="card text-center py-10">
          <FiMapPin className="w-12 h-12 mx-auto text-slate-300 mb-3" aria-hidden="true" />
          <h3 className="font-semibold text-slate-900">{emptyMessage}</h3>
          <p className="text-sm text-slate-600 mt-1">The work site remains visible below when available.</p>
        </div>
      ) : null}

      <LocationMap
        center={workLocation ? [workLocation.lat, workLocation.lng] : [10.8505, 76.2711]}
        markers={markers}
        polylines={positions.length > 1 ? [{ positions, color: '#2563eb' }] : []}
        circles={lastLocation?.accuracy ? [{ center: [lastLocation.lat, lastLocation.lng], radius: lastLocation.accuracy, color: '#2563eb' }] : []}
        fitToMarkers
        fitKey={`${id}-${lastLocation ? 'worker' : 'empty'}`}
        height={height}
        interactive={false}
      />

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="card !p-4">
          <div className="flex items-center gap-2 text-sm text-slate-600"><FiNavigation aria-hidden="true" /> Distance to site</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{formatDistance(locationState?.distanceToSiteMeters ?? haversineMeters(lastLocation, workLocation))}</div>
        </div>
        <div className="card !p-4">
          <div className="text-sm text-slate-600">Trail points</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{(trail || []).length}</div>
        </div>
      </div>
    </div>
  );
};

export default LiveTrackingMap;
