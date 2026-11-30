export const KERALA_CENTRE = { lat: 10.8505, lng: 76.2711 };

export const KERALA_CITY_CENTROIDS = {
  kochi: { lat: 9.9312, lng: 76.2673 },
  ernakulam: { lat: 9.9312, lng: 76.2673 },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  trivandrum: { lat: 8.5241, lng: 76.9366 },
  kozhikode: { lat: 11.2588, lng: 75.7804 },
  calicut: { lat: 11.2588, lng: 75.7804 },
  thrissur: { lat: 10.5276, lng: 76.2144 },
  kollam: { lat: 8.8932, lng: 76.6141 },
  kottayam: { lat: 9.5916, lng: 76.5222 },
  kannur: { lat: 11.8745, lng: 75.3704 },
  palakkad: { lat: 10.7867, lng: 76.6548 },
  alappuzha: { lat: 9.4981, lng: 76.3388 },
  malappuram: { lat: 11.051, lng: 76.0711 },
  pathanamthitta: { lat: 9.2648, lng: 76.787 },
  idukki: { lat: 9.8497, lng: 76.9715 },
  wayanad: { lat: 11.6854, lng: 76.132 },
  kasaragod: { lat: 12.4996, lng: 74.9869 },
};

export const geoJsonToLatLng = (location) => {
  const coords = location?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

export const cityCentroid = (city) => {
  const key = String(city || '').trim().toLowerCase();
  return KERALA_CITY_CENTROIDS[key] || null;
};

export const resolveKeralaPoint = ({ pickedPoint, city }) => pickedPoint || cityCentroid(city) || KERALA_CENTRE;

export const haversineMeters = (from, to) => {
  if (!from || !to) return null;
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

export const formatDistance = (meters) => {
  if (!Number.isFinite(meters)) return 'Unknown';
  if (meters >= 1000) return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)} km`;
  return `${Math.round(meters)} m`;
};
