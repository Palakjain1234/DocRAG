import { useChatStore } from '@/stores/chatStore'
import api from '@/lib/axios'

// Shape Mongo message docs into the view model the components expect:
// assistant messages carry `retrieval` built from sources + retrievalMetrics.
const toViewModel = (m) => {
  if (m.role !== 'assistant' || (!m.sources && !m.retrievalMetrics)) return m
  return {
    ...m,
    retrieval: {
      allChunks: m.sources || [],
      totalRetrieved: m.retrievalMetrics?.totalRetrieved ?? (m.sources || []).length,
      usedInPrompt: m.retrievalMetrics?.usedInPrompt,
      latencyMs: m.retrievalMetrics?.latencyMs
    }
  }
}

export const useChat = (docId) => {
  const store = useChatStore()

  const loadHistory = async () => {
    const r = await api.get(`/api/v1/chat/${docId}/history`)
    store.setMessages(docId, (r.data.data || []).map(toViewModel))
  }

  const sendMessage = async (question) => {
    if (!docId) return
    store.addMessage(docId, { role: 'user', content: question, _id: `local-${Date.now()}` })
    store.setIsStreaming(true)
    store.setPendingRetrieval(null)

    const finish = async () => {
      es.close()
      store.clearStreaming()
      // Reload from the server so the final answer + metrics come from MongoDB.
      await loadHistory()
    }

    const es = new EventSource(
      `/api/v1/chat/${docId}/message?question=${encodeURIComponent(question)}`,
      { withCredentials: true }
    )

    es.onmessage = (e) => {
      let data
      try { data = JSON.parse(e.data) } catch { return }
      if (data.type === 'metrics') {
        store.setPendingRetrieval(data.retrieval)
      } else if (data.type === 'token') {
        store.appendStreamToken(data.token)
      } else if (data.type === 'error') {
        finish()
        store.addMessage(docId, {
          role: 'assistant',
          content: `Something went wrong: ${data.message || 'chat failed'}`,
          _id: `err-${Date.now()}`
        })
      } else if (data.type === 'done') {
        finish()
      }
    }
    es.onerror = async () => {
      await finish()
      store.addMessage(docId, {
        role: 'assistant',
        content: 'Connection to the server was lost. Please try again.',
        _id: `err-${Date.now()}`
      })
    }
  }

  const clearHistory = async () => {
    await api.delete(`/api/v1/chat/${docId}/history`)
    store.setMessages(docId, [])
  }

  return {
    messages: store.messages[docId] || [],
    streamingMessage: store.streamingMessage,
    isStreaming: store.isStreaming,
    sendMessage,
    loadHistory,
    clearHistory
  }
}
