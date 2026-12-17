import { useChatStore } from '@/stores/chatStore'
import api from '@/lib/axios'

const toViewModel = (m) => {
  if (m.role !== 'assistant' || (!m.sources && !m.retrievalMetrics)) return m
  return {
    ...m,
    retrieval: {
      allChunks: m.sources || [],
      totalRetrieved: m.retrievalMetrics?.totalRetrieved ?? (m.sources || []).length,
      usedInPrompt: m.retrievalMetrics?.usedInPrompt,
      latencyMs: m.retrievalMetrics?.latencyMs,
      isMultiDoc: m.retrievalMetrics?.isMultiDoc ?? (m.multiDocIds?.length ?? 0) > 0
    }
  }
}

export const useMultiChat = (docIds) => {
  const store = useChatStore()
  const storeKey = docIds.slice().sort().join(',')

  const docIdsQuery = docIds.map(id => 'docIds[]=' + encodeURIComponent(id)).join('&')

  const loadHistory = async () => {
    if (!docIds.length) return
    const r = await api.get(`/api/v1/chat/multi/history?${docIdsQuery}`)
    store.setMessages(storeKey, (r.data.data || []).map(toViewModel))
  }

  const sendMessage = async (question) => {
    if (!docIds.length) return
    store.addMessage(storeKey, { role: 'user', content: question, _id: `local-${Date.now()}` })
    store.setIsStreaming(true)
    store.setPendingRetrieval(null)

    const finish = async () => {
      es.close()
      store.clearStreaming()
      await loadHistory()
    }

    const es = new EventSource(
      `/api/v1/chat/multi/message?question=${encodeURIComponent(question)}&${docIdsQuery}`,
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
        store.addMessage(storeKey, {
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
      store.addMessage(storeKey, {
        role: 'assistant',
        content: 'Connection to the server was lost. Please try again.',
        _id: `err-${Date.now()}`
      })
    }
  }

  const clearHistory = async () => {
    await api.delete(`/api/v1/chat/multi/history?${docIdsQuery}`)
    store.setMessages(storeKey, [])
  }

  return {
    messages: store.messages[storeKey] || [],
    streamingMessage: store.streamingMessage,
    isStreaming: store.isStreaming,
    sendMessage,
    loadHistory,
    clearHistory
  }
}
