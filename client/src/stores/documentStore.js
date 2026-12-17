import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useDocumentStore = create(
  persist(
    (set) => ({
      documents: [],
      selectedDocId: null,
      setDocuments: (documents) => set({ documents }),
      addDocument: (doc) => set((s) => ({ documents: [doc, ...s.documents] })),
      removeDocument: (id) => set((s) => ({
        documents: s.documents.filter(d => d._id !== id),
        selectedDocId: s.selectedDocId === id ? null : s.selectedDocId
      })),
      setSelectedDocId: (id) => set({ selectedDocId: id })
    }),
    {
      name: 'docrag-document-store',
      // Only persist the selected doc id — document list is always reloaded from server
      partialize: (state) => ({ selectedDocId: state.selectedDocId })
    }
  )
)
