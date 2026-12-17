import { useEffect, useState } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useDocumentStore } from '@/stores/documentStore'
import { useDocuments, useUploadDocument, useDeleteDocument } from '@/hooks/useDocuments'
import { useLogout } from '@/hooks/useAuth'
import { useChat } from '@/hooks/useChat'
import { useMultiChat } from '@/hooks/useMultiChat'
import { useMultiDocStore } from '@/stores/multiDocStore'
import { useDropzone } from 'react-dropzone'
import MetricsPanel from '@/components/MetricsPanel'
import MarkdownMessage from '@/components/MarkdownMessage'
import { Trash2, FileText, LogOut, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const { user } = useAuthStore()
  const { selectedDocId, setSelectedDocId } = useDocumentStore()
  const { data: documents = [], isLoading } = useDocuments()
  const uploadMutation = useUploadDocument()
  const deleteMutation = useDeleteDocument()
  const logout = useLogout()
  const [input, setInput] = useState('')

  const { checkedDocIds, multiMode, toggleChecked, setMultiMode, clearMulti } = useMultiDocStore()

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    onDrop: ([file]) => file && uploadMutation.mutate(file)
  })

  const chat = useChat(selectedDocId || '')
  const multiChat = useMultiChat([...checkedDocIds])

  useEffect(() => {
    if (selectedDocId) chat.loadHistory()
  }, [selectedDocId])

  useEffect(() => {
    if (multiMode && checkedDocIds.size >= 2) {
      multiChat.loadHistory()
    }
  }, [multiMode, [...checkedDocIds].sort().join(',')])

  const handleSend = async () => {
    if (!input.trim() || !selectedDocId || chat.isStreaming) return
    const q = input
    setInput('')
    chat.sendMessage(q)
  }

  const handleMultiSend = async () => {
    if (!input.trim() || multiChat.isStreaming) return
    const q = input
    setInput('')
    multiChat.sendMessage(q)
  }

  const checkedDocNames = documents
    .filter(doc => checkedDocIds.has(doc._id))
    .map(doc => doc.originalName)

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r flex flex-col">
        <div className="p-4 border-b flex items-center justify-between">
          <span className="font-semibold text-sm">{user?.displayName}</span>
          <button onClick={logout} className="text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>

        {/* Upload zone */}
        <div {...getRootProps()} className={cn('m-3 border-2 border-dashed rounded-lg p-3 text-center cursor-pointer text-sm transition-colors', isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 hover:border-primary/50')}>
          <input {...getInputProps()} />
          <Upload className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
          <span className="text-muted-foreground">{uploadMutation.isPending ? 'Uploading...' : 'Drop PDF here'}</span>
        </div>

        {/* Document list */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? <p className="text-sm text-center text-muted-foreground p-4">Loading...</p> : documents.map(doc => (
            <div
              key={doc._id}
              onClick={() => setSelectedDocId(doc._id)}
              className={cn('flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50 text-sm', selectedDocId === doc._id && 'bg-muted')}
            >
              <input
                type="checkbox"
                className="mr-1 cursor-pointer"
                checked={checkedDocIds.has(doc._id)}
                onChange={e => { e.stopPropagation(); toggleChecked(doc._id) }}
                onClick={e => e.stopPropagation()}
              />
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate flex-1">{doc.originalName}</span>
              <button
                onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(doc._id) }}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        {/* Multi-doc banner */}
        {checkedDocIds.size >= 2 && !multiMode && (
          <div className="p-3 border-t">
            <button
              onClick={() => setMultiMode(true)}
              className="w-full bg-primary text-primary-foreground rounded-lg py-2 text-sm font-medium"
            >
              Chat across {checkedDocIds.size} docs
            </button>
          </div>
        )}
      </aside>

      {/* Chat area */}
      <main className="flex-1 flex flex-col">
        {multiMode ? (
          <>
            <div className="border-b px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-medium">Chatting across: {checkedDocNames.join(', ')}</span>
              <button
                onClick={() => clearMulti()}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                ← Back to single doc
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {multiChat.messages.map(msg => (
                <div key={msg._id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[75%]', msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-2' : 'bg-muted/40 rounded-2xl rounded-tl-sm px-4 py-3 space-y-1')}>
                    {msg.role === 'assistant'
                      ? <MarkdownMessage>{msg.content}</MarkdownMessage>
                      : <p className="whitespace-pre-wrap text-sm">{msg.content}</p>}
                    {msg.role === 'assistant' && msg.retrieval && (
                      <MetricsPanel retrieval={msg.retrieval} isMultiDoc={msg.retrieval?.isMultiDoc} />
                    )}
                  </div>
                </div>
              ))}
              {multiChat.isStreaming && (
                <div className="flex justify-start">
                  <div className="max-w-[70%] space-y-1 bg-muted/40 rounded-2xl rounded-tl-sm px-4 py-2">
                    {multiChat.streamingMessage ? (
                      <>
                        <MarkdownMessage>{multiChat.streamingMessage}</MarkdownMessage>
                        <span className="inline-block animate-pulse text-muted-foreground">|</span>
                      </>
                    ) : (
                      <div className="flex items-center gap-1 py-1" aria-label="Assistant is thinking">
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                        <span className="ml-2 text-xs text-muted-foreground">Reading your documents...</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="border-t p-4 flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleMultiSend()}
                placeholder="Ask something across all selected documents..."
                className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={handleMultiSend}
                disabled={!input.trim() || multiChat.isStreaming}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </>
        ) : !selectedDocId ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">Select a document to start chatting</div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chat.messages.map(msg => (
                <div key={msg._id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[75%]', msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-2' : 'bg-muted/40 rounded-2xl rounded-tl-sm px-4 py-3 space-y-1')}>
                    {msg.role === 'assistant'
                      ? <MarkdownMessage>{msg.content}</MarkdownMessage>
                      : <p className="whitespace-pre-wrap text-sm">{msg.content}</p>}
                    {msg.role === 'assistant' && msg.retrieval && <MetricsPanel retrieval={msg.retrieval} isMultiDoc={msg.retrieval?.isMultiDoc} />}
                  </div>
                </div>
              ))}
              {chat.isStreaming && (
                <div className="flex justify-start">
                  <div className="max-w-[70%] space-y-1 bg-muted/40 rounded-2xl rounded-tl-sm px-4 py-2">
                    {chat.streamingMessage ? (
                      <>
                        <MarkdownMessage>{chat.streamingMessage}</MarkdownMessage>
                        <span className="inline-block animate-pulse text-muted-foreground">|</span>
                      </>
                    ) : (
                      <div className="flex items-center gap-1 py-1" aria-label="Assistant is thinking">
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                        <span className="ml-2 text-xs text-muted-foreground">Reading your document...</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="border-t p-4 flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                placeholder="Ask something about the document..."
                className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || chat.isStreaming}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
