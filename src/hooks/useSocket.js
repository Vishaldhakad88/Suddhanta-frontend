import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { addToast } from '../store/uiSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
let socketInstance = null;
export function useSocket() {
    const { accessToken, user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    useEffect(() => {
        if (!accessToken || !user)
            return;
        const url = import.meta.env.VITE_SOCKET_URL || 'https://suddhanta.onrender.com';
        socketInstance = io(url, {
            auth: { token: accessToken },
            transports: ['websocket', 'polling'],
        });
        socketInstance.on('notification:new', (notif) => {
            dispatch(addToast({
                type: 'info',
                message: notif.message ? `${notif.title}: ${notif.message}` : notif.title || 'New Notification',
            }));
            if ('Notification' in window && Notification.permission === 'granted' && notif.title) {
                new Notification(notif.title, { body: notif.message });
            }
        });
        return () => {
            socketInstance?.disconnect();
            socketInstance = null;
        };
    }, [accessToken, user, dispatch]);
    return socketInstance;
}
