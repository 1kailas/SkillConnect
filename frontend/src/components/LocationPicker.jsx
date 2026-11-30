import { useEffect, useRef, useState } from 'react';
import { FiMapPin } from 'react-icons/fi';
import toast from 'react-hot-toast';
import LocationMap from './LocationMap';

const Kerala_CENTRE = { lat: 10.8505, lng: 76.2711 };

const LocationPicker = ({ onLocationSelect, initialLocation, label = 'Select Location' }) => {
  const [location, setLocation] = useState(initialLocation || Kerala_CENTRE);
  const [address, setAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (initialLocation && Number.isFinite(initialLocation.lat) && Number.isFinite(initialLocation.lng)) {
      setLocation(initialLocation);
    }
  }, [initialLocation?.lat, initialLocation?.lng]);

  useEffect(() => () => {
    clearTimeout(debounceRef.current);
    abortRef.current?.abort();
  }, []);

  const notify = (point, details = {}) => {
    if (onLocationSelect) {
      onLocationSelect({ ...point, ...details });
    }
  };

  const reverseGeocode = (point) => {
    clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    debounceRef.current = setTimeout(async () => {
      abortRef.current = new AbortController();
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${point.lat}&lon=${point.lng}`,
          {
            signal: abortRef.current.signal,
            headers: { 'accept-language': 'en' },
          }
        );
        const data = await response.json();
        const fullAddress = data.display_name || '';
        setAddress(fullAddress || 'Address unavailable for this point');
        notify(point, {
          address: fullAddress,
          city: data.address?.city || data.address?.town || data.address?.village || data.address?.county || '',
          state: data.address?.state || '',
          country: data.address?.country || '',
        });
      } catch (error) {
        if (error.name !== 'AbortError') {
          setAddress('Address lookup unavailable; coordinates saved');
          notify(point);
        }
      } finally {
        setIsLoading(false);
      }
    }, 450);
  };

  const handleLocationSelect = (newLocation) => {
    setLocation(newLocation);
    setIsLoading(true);
    notify(newLocation);
    reverseGeocode(newLocation);
  };

  const getCurrentLocation = () => {
    if ('geolocation' in navigator) {
      setIsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          handleLocationSelect({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        () => {
          toast.error('Unable to retrieve location. Please select your location on the map.');
          setIsLoading(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
      );
    } else {
      toast.error('Geolocation is not supported by your browser');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="label mb-0">{label}</label>
        <button
          type="button"
          onClick={getCurrentLocation}
          disabled={isLoading}
          className="min-h-[44px] text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1 px-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
        >
          <FiMapPin className="w-4 h-4" aria-hidden="true" />
          {isLoading ? 'Getting location...' : 'Use my location'}
        </button>
      </div>

      <LocationMap
        center={[location.lat, location.lng]}
        zoom={13}
        markers={[{ lat: location.lat, lng: location.lng, kind: 'site' }]}
        onLocationSelect={handleLocationSelect}
        height="300px"
      />

      {address && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <FiMapPin className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-900">Selected Location</p>
              <p className="text-xs text-slate-600 mt-1">{address}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationPicker;
