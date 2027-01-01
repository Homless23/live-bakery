import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../api';

export function useSocket({ room, tableId, sessionToken, handlers = {} }) {
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const token = localStorage.getItem('smartqr_token');
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: token ? { token } : undefined,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (handlersRef.current.connect) handlersRef.current.connect();
      if (room === 'kitchen') {
        socket.emit('join_kitchen', { token });
      } else if (room === 'staff') {
        socket.emit('join_staff', { token });
      } else if (room === 'table' && tableId && sessionToken) {
        socket.emit('join_table', { tableId, sessionToken });
      }
    });

    socket.on('disconnect', () => {
      if (handlersRef.current.disconnect) handlersRef.current.disconnect();
    });

    const events = [
      'new_order',
      'status_update',
      'stock_update',
      'waiter_call',
      'bill_request',
    ];

    events.forEach((evt) => {
      socket.on(evt, (payload) => {
        if (handlersRef.current[evt]) {
          handlersRef.current[evt](payload);
        }
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [room, tableId, sessionToken]);

  return socketRef;
}
