import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ShortItem = { id: string; title: string; rentAmount: number };

type ShortlistState = {
  items: ShortItem[];
  hydrated: boolean;
  has: (id: string) => boolean;
  toggle: (item: ShortItem) => void;
  remove: (id: string) => void;
  setHydrated: () => void;
};

export const useShortlist = create<ShortlistState>()(
  persist(
    (set, get) => ({
      items: [],
      hydrated: false,
      has: (id) => get().items.some((item) => item.id === id),
      toggle: (item) =>
        set((state) => {
          const exists = state.items.some((entry) => entry.id === item.id);
          const items = exists
            ? state.items.filter((entry) => entry.id !== item.id)
            : [...state.items, item].slice(0, 12);
          return { items };
        }),
      remove: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "hostelfinder-shortlist",
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
