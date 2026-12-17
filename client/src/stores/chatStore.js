import { create } from 'zustand'
export const useChatStore = create((set) => ({
  messages: {},
  streamingMessage: '',
  pendingRetrieval: null,
  isStreaming: false,
  setMessages: (docId, msgs) => set((s) => ({ messages: { ...s.messages, [docId]: msgs } })),
  addMessage: (docId, msg) => set((s) => ({
    messages: { ...s.messages, [docId]: [...(s.messages[docId] || []), msg] }
  })),
  appendStreamToken: (token) => set((s) => ({ streamingMessage: s.streamingMessage + token })),
  setPendingRetrieval: (retrieval) => set({ pendingRetrieval: retrieval }),
  setIsStreaming: (v) => set({ isStreaming: v }),
  clearStreaming: () => set({ streamingMessage: '', isStreaming: false }),
  finishStreamingMessage: (docId, assistantMsg) => set((s) => ({
    messages: { ...s.messages, [docId]: [...(s.messages[docId] || []), assistantMsg] },
    streamingMessage: '',
    isStreaming: false,
    pendingRetrieval: null
  }))
}))
