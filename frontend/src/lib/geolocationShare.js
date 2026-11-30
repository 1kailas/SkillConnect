let watchId = null;
let lastPosition = null;
const subscribers = new Set();

const stopSharedWatch = () => {
  if (watchId !== null && 'geolocation' in navigator) {
    navigator.geolocation.clearWatch(watchId);
  }
  watchId = null;
};

export const subscribeSharedPosition = ({ onPosition, onError }) => {
  const subscriber = { onPosition, onError };
  subscribers.add(subscriber);

  if (watchId === null && 'geolocation' in navigator) {
    watchId = navigator.geolocation.watchPosition(
      (position) => {
      lastPosition = position;
      subscribers.forEach((entry) => entry.onPosition(position));
    },
      (error) => subscribers.forEach((entry) => entry.onError(error)),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }

  if (lastPosition) {
    setTimeout(() => {
      if (subscribers.has(subscriber)) onPosition(lastPosition);
    }, 0);
  }

  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0) stopSharedWatch();
  };
};

export const sharedGeoSubscriberCount = () => subscribers.size;
