import { describe, it, expect, beforeEach } from 'vitest';
import { useChatStore } from '../stores/chatStore.js';

beforeEach(() => {
  useChatStore.setState({
    messages: {},
    streamingMessage: '',
    isStreaming: false,
    pendingRetrieval: null
  });
});

describe('chatStore', () => {
  it('addMessage appends to the correct docId key', () => {
    const { addMessage } = useChatStore.getState();
    addMessage('doc1', { role: 'user', content: 'hello' });
    addMessage('doc1', { role: 'assistant', content: 'hi' });
    const messages = useChatStore.getState().messages;
    expect(messages['doc1']).toHaveLength(2);
    expect(messages['doc1'][0].content).toBe('hello');
    expect(messages['doc1'][1].content).toBe('hi');
  });

  it('appendStreamToken concatenates tokens', () => {
    const { appendStreamToken } = useChatStore.getState();
    appendStreamToken('Hello');
    appendStreamToken(' world');
    expect(useChatStore.getState().streamingMessage).toBe('Hello world');
  });

  it('clearStreaming resets streamingMessage and isStreaming', () => {
    useChatStore.setState({ streamingMessage: 'partial text', isStreaming: true });
    useChatStore.getState().clearStreaming();
    const state = useChatStore.getState();
    expect(state.streamingMessage).toBe('');
    expect(state.isStreaming).toBe(false);
  });

  it('finishStreamingMessage adds message to docId and resets stream state', () => {
    useChatStore.setState({ streamingMessage: 'full answer', isStreaming: true });
    useChatStore.getState().finishStreamingMessage('doc2', { role: 'assistant', content: 'full answer' });
    const state = useChatStore.getState();
    expect(state.messages['doc2']).toHaveLength(1);
    expect(state.messages['doc2'][0].content).toBe('full answer');
    expect(state.streamingMessage).toBe('');
    expect(state.isStreaming).toBe(false);
  });

  it('setPendingRetrieval stores the retrieval object', () => {
    const retrieval = { totalRetrieved: 3, latencyMs: 50 };
    useChatStore.getState().setPendingRetrieval(retrieval);
    expect(useChatStore.getState().pendingRetrieval).toEqual(retrieval);
  });
});
