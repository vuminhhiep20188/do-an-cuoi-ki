import { create } from 'zustand';
import api from '../services/api';

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  isRead: boolean;
  createdAt: string;
}

interface NotificationState {
  items: AppNotification[];
  unreadCount: number;
  loading: boolean;

  /** Tải danh sách thông báo từ server */
  fetchNotifications: () => Promise<void>;
  /** Thêm thông báo mới từ WebSocket (đẩy lên đầu) */
  addRealtimeNotification: (notif: AppNotification) => void;
  /** Đánh dấu một thông báo đã đọc */
  markAsRead: (id: string) => Promise<void>;
  /** Đánh dấu tất cả đã đọc */
  markAllAsRead: () => Promise<void>;
  /** Xoá một thông báo */
  remove: (id: string) => Promise<void>;
  /** Xoá toàn bộ khi logout */
  clear: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  items: [],
  unreadCount: 0,
  loading: false,

  fetchNotifications: async () => {
    try {
      set({ loading: true });
      const [listRes, countRes] = await Promise.all([
        api.get('/notifications/me?limit=30'),
        api.get('/notifications/me/unread-count'),
      ]);
      const items: AppNotification[] = listRes.data?.items || listRes.data || [];
      const unreadCount: number = countRes.data?.count ?? 0;
      set({ items, unreadCount });
    } catch {
      // không login hoặc lỗi
    } finally {
      set({ loading: false });
    }
  },

  addRealtimeNotification: (notif) => {
    set((state) => ({
      items: [notif, ...state.items].slice(0, 50), // giữ tối đa 50
      unreadCount: state.unreadCount + 1,
    }));
  },

  markAsRead: async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      set((state) => ({
        items: state.items.map((n) => (n._id === id ? { ...n, isRead: true } : n)),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch { }
  },

  markAllAsRead: async () => {
    try {
      await api.put('/notifications/me/read-all');
      set((state) => ({
        items: state.items.map((n) => ({ ...n, isRead: true })),
        unreadCount: 0,
      }));
    } catch { }
  },

  remove: async (id) => {
    const notif = get().items.find((n) => n._id === id);
    try {
      await api.delete(`/notifications/${id}`);
      set((state) => ({
        items: state.items.filter((n) => n._id !== id),
        unreadCount: notif && !notif.isRead
          ? Math.max(0, state.unreadCount - 1)
          : state.unreadCount,
      }));
    } catch { }
  },

  clear: () => set({ items: [], unreadCount: 0 }),
}));
