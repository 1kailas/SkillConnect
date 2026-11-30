import { io } from 'socket.io-client';

export const getStoredToken = () => {
  try {
    const authStorage = localStorage.getItem('auth-storage');
    const { state } = authStorage ? JSON.parse(authStorage) : {};
    return state?.user?.token || null;
  } catch (_error) {
    return null;
  }
};

export const getSocketUrl = () => (
  import.meta.env.VITE_SOCKET_URL
  || (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin)
);

export const createSocket = (options = {}) => {
  const token = getStoredToken();
  return io(getSocketUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    ...options,
  });
};

export default createSocket;
