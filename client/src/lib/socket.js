import { io } from 'socket.io-client';

const getSocketUrl = () => {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return process.env.NEXT_PUBLIC_SOCKET_URL.replace(/\/+$/, '');
  }

  let apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl && typeof window !== 'undefined') {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    apiUrl = isLocal ? 'http://localhost:5000/api' : 'https://server-jhza.vercel.app/api';
  }

  return (apiUrl || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
};

const getStoredToken = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('auth-storage');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.state?.token || null;
    }
  } catch {
    return null;
  }
  return null;
};

let socketInstance = null;

export const isSocketSupported = () => {
  if (typeof window === 'undefined') return false;
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return true;
  if (window.location.hostname.includes('vercel.app')) return false;
  const target = getSocketUrl();
  // Relative /api proxy or Vercel Serverless Functions do not host persistent WebSockets
  if (!target || target.startsWith('/')) return false;
  return !target.includes('vercel.app');
};

export const getSocketClient = () => {
  if (typeof window === 'undefined' || !isSocketSupported()) return null;

  const token = getStoredToken();
  if (socketInstance) {
    if (token && socketInstance.auth?.token !== token) {
      socketInstance.auth = { token };
      if (socketInstance.connected) {
        socketInstance.disconnect().connect();
      }
    }
    return socketInstance;
  }

  socketInstance = io(getSocketUrl(), {
    withCredentials: true,
    auth: { token },
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });

  return socketInstance;
};

export const disconnectSocketClient = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
