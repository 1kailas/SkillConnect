import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { postHiringLocation, updateHiringSharing } from '../services/hiringService';
import { subscribeSharedPosition } from '../lib/geolocationShare';

const geoErrorMessage = (error) => {
  if (error?.code === 1) return 'Location permission denied. Enable location access in your browser to share live location.';
  if (error?.code === 2) return 'Your position is currently unavailable. Check GPS/network and try again.';
  if (error?.code === 3) return 'Location request timed out. Try again when GPS signal is stronger.';
  return 'Unable to read your current location.';
};

export const useLocationSharing = ({ hiring, enabled, onHiringEnded }) => {
  const hiringId = hiring?._id;
  const [sharing, setSharing] = useState(Boolean(enabled));
  const [lastSentAt, setLastSentAt] = useState(null);
  const [error, setError] = useState(null);
  const [currentPosition, setCurrentPosition] = useState(null);
  const watchRef = useRef(null);
  const lastPostRef = useRef(0);
  const lastPointRef = useRef(null);

  const stopWatch = useCallback(() => {
    if (watchRef.current) watchRef.current();
    watchRef.current = null;
  }, []);

  const disableSharing = useCallback(async ({ silent = false } = {}) => {
    stopWatch();
    setSharing(false);
    if (!hiringId) return;
    try {
      await updateHiringSharing(hiringId, false);
      if (!silent) toast.success('Live location sharing stopped');
    } catch (err) {
      if (err.response?.status === 409) onHiringEnded?.();
    }
  }, [hiringId, onHiringEnded, stopWatch]);

  const handleGeoError = useCallback(async (geoError) => {
    const message = geoErrorMessage(geoError);
    setError(message);
    toast.error(message);
    stopWatch();
    setSharing(false);
    if (hiringId) await updateHiringSharing(hiringId, false).catch(() => {});
  }, [hiringId, stopWatch]);

  const postPosition = useCallback(async (position) => {
    if (!hiringId) return;
    const now = Date.now();
    if (now - lastPostRef.current < 8000) return;
    const point = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
      heading: Number.isFinite(position.coords.heading) ? position.coords.heading : undefined,
    };
    const previous = lastPointRef.current;
    if (previous && Math.abs(previous.lat - point.lat) < 0.00001 && Math.abs(previous.lng - point.lng) < 0.00001 && now - lastPostRef.current < 30000) {
      return;
    }
    lastPostRef.current = now;
    try {
      const response = await postHiringLocation(hiringId, point);
      if (!response.throttled) {
        lastPointRef.current = point;
        setCurrentPosition(point);
        setLastSentAt(new Date().toISOString());
        setError(null);
      }
    } catch (err) {
      if (err.response?.status === 409) {
        stopWatch();
        setSharing(false);
        toast.error('This hiring is no longer active, so live sharing has stopped');
        onHiringEnded?.();
      }
    }
  }, [hiringId, onHiringEnded, stopWatch]);

  const startWatch = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser');
      toast.error('Geolocation is not supported by this browser');
      return false;
    }
    if (!window.isSecureContext) {
      toast('Live location requires HTTPS in production. localhost is allowed.', { icon: 'i' });
    }
    stopWatch();
    watchRef.current = subscribeSharedPosition({
      onPosition: postPosition,
      onError: handleGeoError,
    });
    return true;
  }, [handleGeoError, postPosition, stopWatch]);

  const enableSharing = useCallback(async () => {
    if (!hiringId) return;
    try {
      await updateHiringSharing(hiringId, true);
      if (startWatch()) {
        setSharing(true);
        toast.success('Live location sharing enabled. Keep this page open while sharing.');
      }
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error('Location sharing is only available while this hiring is active');
        onHiringEnded?.();
      } else {
        toast.error(err.response?.data?.message || 'Unable to enable location sharing');
      }
      setSharing(false);
    }
  }, [hiringId, onHiringEnded, startWatch]);

  useEffect(() => {
    if (enabled && hiring?.status === 'active' && watchRef.current === null) {
      if (startWatch()) setSharing(true);
    }
    if (!enabled || hiring?.status !== 'active') {
      stopWatch();
      setSharing(false);
    }
    return stopWatch;
  }, [enabled, hiring?.status, startWatch, stopWatch]);

  return { sharing, enableSharing, disableSharing, lastSentAt, error, currentPosition };
};

export default useLocationSharing;
