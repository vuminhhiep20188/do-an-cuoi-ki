import { create } from 'zustand';
import api from '../services/api';

interface WishlistState {
  ids: string[];      // productId đang yêu thích
  loading: boolean;

  /** Tải danh sách id từ server (gọi khi đã login) */
  fetchIds: () => Promise<void>;
  /** Toggle: nếu đã thích thì bỏ, chưa thích thì thêm */
  toggle: (productId: string) => Promise<void>;
  /** Kiểm tra nhanh */
  isLiked: (productId: string) => boolean;
  /** Xoá toàn bộ khi logout */
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>((set, get) => ({
  ids: [],
  loading: false,

  fetchIds: async () => {
    try {
      set({ loading: true });
      const res = await api.get('/wishlist/ids');
      // API trả về mảng string[] hoặc { data: string[] }
      const ids = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      set({ ids });
    } catch {
      // không login hoặc lỗi → giữ rỗng
    } finally {
      set({ loading: false });
    }
  },

  toggle: async (productId) => {
    const { ids } = get();
    const liked = ids.includes(productId);

    // Optimistic
    set({ ids: liked ? ids.filter((id) => id !== productId) : [...ids, productId] });

    try {
      if (liked) {
        await api.delete(`/wishlist/${productId}`);
      } else {
        await api.post(`/wishlist/${productId}`, {});
      }
    } catch {
      // Revert on error
      set({ ids: liked ? [...get().ids, productId] : get().ids.filter((id) => id !== productId) });
    }
  },

  isLiked: (productId) => get().ids.includes(productId),

  clear: () => set({ ids: [] }),
}));
