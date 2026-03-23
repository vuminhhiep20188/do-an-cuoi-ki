import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../services/api';

export interface CartItem {
  productId: string;
  productName: string;
  sku: string;
  price: number;
  quantity: number;
  image?: string;
}

interface CartState {
  items: CartItem[];
  subtotal: number;
  syncing: boolean;

  setItems: (items: CartItem[], subtotal?: number) => void;
  addItem: (item: CartItem) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;

  /** Gọi ngay sau khi đăng nhập thành công: merge guest cart lên server rồi tải về */
  mergeAndInit: () => Promise<void>;
  /** Tải giỏ hàng từ server (khi đã login, không cần merge) */
  fetchServerCart: () => Promise<void>;

  getTotal: () => number;
  getCount: () => number;
}

const isLoggedIn = (): boolean => {
  try {
    const raw = localStorage.getItem('perfume-auth');
    if (!raw) return false;
    return !!JSON.parse(raw)?.state?.accessToken;
  } catch {
    return false;
  }
};

const calcSubtotal = (items: CartItem[]) =>
  items.reduce((s, i) => s + i.price * i.quantity, 0);

// Chuẩn hoá items từ server (productId có thể là ObjectId)
const normalizeItems = (items: any[]): CartItem[] =>
  (items || []).map((i) => ({
    productId: i.productId?._id?.toString() ?? i.productId?.toString() ?? i.productId,
    productName: i.productName,
    sku: i.sku,
    price: i.price,
    quantity: i.quantity,
    image: i.image,
  }));

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      subtotal: 0,
      syncing: false,

      setItems: (items, subtotal) =>
        set({ items, subtotal: subtotal ?? calcSubtotal(items) }),

      // ─── addItem ───────────────────────────────────────────────────────────
      addItem: async (newItem) => {
        // Optimistic
        set((state) => {
          const existing = state.items.find((i) => i.productId === newItem.productId);
          const items = existing
            ? state.items.map((i) =>
                i.productId === newItem.productId
                  ? { ...i, quantity: i.quantity + newItem.quantity }
                  : i,
              )
            : [...state.items, newItem];
          return { items, subtotal: calcSubtotal(items) };
        });

        if (!isLoggedIn()) return;
        try {
          set({ syncing: true });
          const res = await api.post('/cart/items', {
            productId: newItem.productId,
            quantity: newItem.quantity,
          });
          const cart = res.data;
          get().setItems(normalizeItems(cart.items), cart.subtotal);
        } catch { /* giữ optimistic */ } finally {
          set({ syncing: false });
        }
      },

      // ─── updateQuantity ────────────────────────────────────────────────────
      updateQuantity: async (productId, quantity) => {
        // Optimistic
        set((state) => {
          const items =
            quantity <= 0
              ? state.items.filter((i) => i.productId !== productId)
              : state.items.map((i) => (i.productId === productId ? { ...i, quantity } : i));
          return { items, subtotal: calcSubtotal(items) };
        });

        if (!isLoggedIn()) return;
        try {
          set({ syncing: true });
          const res = await api.put(`/cart/items/${productId}`, { quantity });
          const cart = res.data;
          get().setItems(normalizeItems(cart.items), cart.subtotal);
        } catch { } finally {
          set({ syncing: false });
        }
      },

      // ─── removeItem ────────────────────────────────────────────────────────
      removeItem: async (productId) => {
        // Optimistic
        set((state) => {
          const items = state.items.filter((i) => i.productId !== productId);
          return { items, subtotal: calcSubtotal(items) };
        });

        if (!isLoggedIn()) return;
        try {
          set({ syncing: true });
          const res = await api.delete(`/cart/items/${productId}`);
          const cart = res.data;
          get().setItems(normalizeItems(cart.items), cart.subtotal);
        } catch { } finally {
          set({ syncing: false });
        }
      },

      // ─── clearCart ─────────────────────────────────────────────────────────
      clearCart: async () => {
        set({ items: [], subtotal: 0 });
        if (!isLoggedIn()) return;
        try { await api.delete('/cart'); } catch { }
      },

      // ─── mergeAndInit ──────────────────────────────────────────────────────
      mergeAndInit: async () => {
        const guestItems = get().items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        }));
        try {
          set({ syncing: true });
          const res = await api.post('/cart/merge', { items: guestItems });
          const cart = res.data;
          get().setItems(normalizeItems(cart.items), cart.subtotal);
        } catch {
          await get().fetchServerCart();
        } finally {
          set({ syncing: false });
        }
      },

      // ─── fetchServerCart ───────────────────────────────────────────────────
      fetchServerCart: async () => {
        if (!isLoggedIn()) return;
        try {
          set({ syncing: true });
          const res = await api.get('/cart');
          const cart = res.data;
          get().setItems(normalizeItems(cart.items), cart.subtotal);
        } catch { } finally {
          set({ syncing: false });
        }
      },

      getTotal: () => calcSubtotal(get().items),
      getCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    { name: 'perfume-cart' },
  ),
);
