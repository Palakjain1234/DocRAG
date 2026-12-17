import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useMultiDocStore = create(
  persist(
    (set) => ({
      checkedDocIds: new Set(),
      multiMode: false,
      toggleChecked: (id) => set((s) => {
        const next = new Set(s.checkedDocIds)
        if (next.has(id)) next.delete(id); else next.add(id)
        return { checkedDocIds: next }
      }),
      setMultiMode: (val) => set({ multiMode: val }),
      clearMulti: () => set({ checkedDocIds: new Set(), multiMode: false })
    }),
    {
      name: 'docrag-multidoc-store',
      // Set is not JSON-serializable — store as array, rehydrate as Set
      serialize: (state) => JSON.stringify({
        ...state,
        state: {
          ...state.state,
          checkedDocIds: Array.from(state.state.checkedDocIds)
        }
      }),
      deserialize: (str) => {
        const parsed = JSON.parse(str)
        return {
          ...parsed,
          state: {
            ...parsed.state,
            checkedDocIds: new Set(parsed.state.checkedDocIds || [])
          }
        }
      }
    }
  )
)
