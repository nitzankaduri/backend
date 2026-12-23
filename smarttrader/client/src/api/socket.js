import { io } from 'socket.io-client';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export function connectMarketSocket({ onPriceUpdate, onAlertTriggered }) {
  const socket = io(API_BASE_URL, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
  });

  if (onPriceUpdate) socket.on('price:update', onPriceUpdate);
  if (onAlertTriggered) socket.on('alert:triggered', onAlertTriggered);

  return () => {
    socket.disconnect();
  };
}
