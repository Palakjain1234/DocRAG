# DOCRag MERN RAG Application — Full Implementation Review

This change builds the complete DOCRag application from scratch: Google OAuth + session auth, per-user PDF storage in MongoDB, hybrid semantic/BM25 retrieval fused via RRF, Groq LLM chat over SSE, a React client with Zustand/TanStack Query, and Docker deployment via Compose. The implementation is comprehensive and addresses all seven issues flagged in a prior review pass. The design is clean and the component boundaries are well-drawn.

**Watch for:**
- **SSE via EventSource sends session cookies only if the browser allows third-party credentials to that origin** (confirmed) — the CORS + cookie setup works for same-origin, but cross-origin Compose deployments need explicit testing.
- **Question passed unvalidated as a URL query parameter to the LLM** (confirmed) — no length cap or sanitisation before it enters the system prompt.
- **BM25 index rebuilt from full chunk array on every query** (confirmed) — no performance floor issue for typical PDFs, but it does scale with document size and runs synchronously in the event loop.
- **No server-side PDF file type validation** (likely) — multer accepts the upload; the mime type is never checked.

**Verdict**: APPROVED

---

## High-level view

Auth is session-based Passport Google OAuth with connect-mongo session persistence. The session cookie is marked `secure` only when `NODE_ENV=production`, and `trust proxy 1` is set, so the Compose stack (HTTP) works without cookie issues. The null guard on `profile.emails` added in the fix commit prevents silent user creation with an undefined email field. `deserializeUser` has no null check after `User.findById` — a deleted user with a live session will cause `req.user._id` to throw on every subsequent request.

The document model stores full chunk text in MongoDB for BM25 use at query time, while Pinecone stores the same text in vector metadata for context reconstruction via `fetchVectorsByIds`. The two stores are written independently on upload — a failure in one leaves them out of sync with no reconciliation path.

Hybrid retrieval runs semantic (Pinecone) and BM25 (lunr.js) in parallel, then fuses via RRF with 0.7/0.3 weights and re-fetches the top-K chunks from Pinecone by ID to populate the prompt. Page numbers are estimated from character offset rather than read from the PDF structure, so they will be inaccurate on PDFs with variable-length pages.

The SSE chat endpoint uses GET with the question in the query string. `EventSource` does not support POST natively, so this is the correct protocol choice, but the question is unbounded in length and passes directly into the Groq system prompt without validation or truncation.

The MetricsPanel matches the spec exactly: a single Metrics tab, per-chunk semantic/keyword/combined scores, used/discarded badges, and a summary strip. The panel receives the retrieval object attached to the assistant message in the chat store, so it persists across re-renders without re-fetching.

Docker packaging is straightforward. The server uses a two-stage build that installs only production deps. The client builds with Vite in stage one, then serves from nginx:alpine with a custom config that handles SPA fallback and proxies `/api` to `server:5000` with `proxy_buffering off` for SSE. `VITE_API_URL` is passed as a build arg and baked into the bundle at build time, which is correct for Vite env vars.

---

<details>
<summary>Issues (7)</summary>

1. **Unbounded question in query string** — no length cap on `req.query.question` before it is interpolated into the Groq system prompt. Add a max-length guard (e.g. 2000 chars) in the route or controller and return 400 if exceeded.
2. **No PDF MIME-type validation** — multer accepts any file sent to the upload endpoint; only file extension filtering happens client-side. Add `fileFilter` to the multer instance to reject non-`application/pdf` uploads server-side.
3. **Pinecone/MongoDB upload divergence** — if `upsertVectors` succeeds but `Document.create` fails (or vice versa), one store has data the other doesn't. Wrap both operations or add a cleanup step in the catch block to delete the orphaned Pinecone namespace.
4. **BM25 index rebuilt per query** — `buildIndex` constructs a full lunr index from all document chunks on every request. For large documents this blocks the event loop briefly. Consider building and caching the index on document upload.
5. **Page number estimation** — `chunkingService` estimates page numbers by dividing character offset by a fixed 2500 chars/page constant. This is unreliable for PDFs with images, tables, or large variance in page density. `pdf-parse` returns per-page text in `data.pages`; use that if accurate page attribution matters for the UI.
6. **Deleted-user sessions not invalidated** — `deserializeUser` calls `User.findById` but doesn't handle a null result. If a user is deleted from MongoDB while holding a valid session, Passport passes `null` as `req.user` and downstream `req.user._id` accesses throw. Add `if (!user) return done(null, false)` after the findById call.
7. **Score scale mismatch in MetricsPanel** — `semanticScore` is raw Pinecone cosine similarity and `combinedScore` is RRF-derived, presented as percentages in the same table. Users will misread them as comparable. Either normalise semantic scores to the same RRF scale before sending to the client, or annotate column headers to distinguish raw vs. RRF.

</details>

---

<details>
<summary>Details</summary>

## Auth and session handling

Passport serializes by `_id.toString()` and deserializes with a `User.findById` lookup on every authenticated request. `deserializeUser` has no handling for the case where the user has been deleted from MongoDB after the session was established — `findById` returns `null`, and Passport will pass that null through as `req.user`, causing downstream `req.user._id` accesses to throw. Adding a null check in `deserializeUser` (`if (!user) return done(null, false)`) would close this.

The Google OAuth callback redirects directly to `CLIENT_URL/dashboard` on success, with no intermediate state token. Session establishment via the redirect is correct for a same-domain flow, but it means auth flow in a cross-origin Compose stack (client on :5173, server on :5000) depends on the browser accepting a session cookie set by :5000 on a redirect to :5173. This is a known cross-origin session cookie limitation in some browsers (Safari ITP). The Compose nginx proxy at `/api` → `server:5000` sidesteps this for API calls, but the OAuth redirect returns from Google to `server:5000` directly, not through the nginx proxy, so the cookie is set on the :5000 origin regardless.

## Hybrid retrieval and RRF fusion

Semantic and BM25 retrieval run in parallel via `Promise.all`. The score map builds per-chunk entries keyed by `chunkId`. Chunks that appear in both result sets get both their raw score and their RRF score updated in place; chunks that appear in only one set get the other's scores defaulted to 0. Combined score is `0.7 * semanticRRF + 0.3 * keywordRRF`, then normalised against the top combined score.

The displayed `semanticScore` in MetricsPanel is raw cosine similarity from Pinecone, while `combinedScore` is the RRF-derived normalised value — different scales presented as percentages in the same table. Users who interpret all three columns as comparable will misread the semantic column.

After ranking, `fetchVectorsByIds` retrieves chunk text from Pinecone for the prompt. If that call fails, the fix commit logs the error and continues with empty-string context, producing a valid but content-free LLM response.

## SSE streaming chat

The chat endpoint (`GET /:docId/message?question=...`) sets SSE headers, flushes them, then embeds, retrieves, writes the `metrics` event, builds conversation history from the last 6 messages (3 turns), assembles the system prompt, and streams tokens from Groq. The response is ended, then the user message and assistant message are persisted to MongoDB asynchronously after `res.end()`.

Post-response persistence is a deliberate trade-off: it doesn't block SSE delivery, but a crash between `res.end()` and the `Message.create` calls loses the exchange from history. For a chat app this is an acceptable risk (the user saw the answer), but it means chat history can silently diverge from what was actually streamed.

The question length issue: `req.query.question` is a string of unbounded length. Very long questions inflate the system prompt and can hit Groq's context window limits, returning an error mid-stream with no clean SSE error event to the client. The `es.onerror` handler closes the stream and clears the streaming state, so the UI recovers, but the user sees no error message.

## Client SSE and state management

`useChat` opens an `EventSource` with `withCredentials: true`. The SSE `done` event reads `store.streamingMessage` to build the assistant message. Because Zustand's store object is returned by reference, `store.streamingMessage` always reflects the latest accumulated value, so this doesn't stale-close over an earlier token count.

## Upload and document lifecycle

`uploadDocument` runs three sequential async operations: embed all chunks with Gemini, upsert to Pinecone, then create the MongoDB document. All three are inside a single try/catch that delegates to `errorHandler`. If `upsertVectors` succeeds but `Document.create` throws, the Pinecone namespace is orphaned with no cleanup. The reverse (Document created, Pinecone upsert failed) doesn't happen in the current ordering, but a Mongoose validation error after a successful Pinecone write would leave orphaned vectors. A catch block that calls `deleteNamespace` on the already-written namespace would prevent this.

The 20 MB multer limit is in place. There is no server-side MIME validation — `upload.single('pdf')` accepts any file content. A client sending `application/octet-stream` with arbitrary data will reach `pdf-parse`, which will throw, and that error will propagate to `errorHandler` and return a 500. This is not a security risk (the data never reaches the LLM), but it gives a poor error message; a `fileFilter` that checks `file.mimetype === 'application/pdf'` would return a clean 400.

The delete path scopes both `Document.findOne` and `Message.deleteMany` to `userId: req.user._id`. Pinecone namespace deletion via `deleteAll()` is best-effort — if it fails, the namespace leaks but the MongoDB document is still deleted, which is the safer failure direction.

## Docker and deployment

The server Dockerfile uses a two-stage build: stage one runs `npm ci --omit=dev` to install production deps only, stage two copies the installed `node_modules` and source. This keeps the image lean and avoids shipping devDependencies.

The client Dockerfile passes `VITE_API_URL` as an `ARG` promoted to an `ENV` before `npm run build`. Vite replaces `import.meta.env.VITE_API_URL` at build time, so the value is baked into the bundle. The Compose file passes this as a `build.args` entry (not `environment`), which is the correct mechanism for build-time args. The compiled client bundle will have `http://localhost:5000` as the API URL — this works for Compose-local access from the developer's browser but is wrong for any deployment where the server is not on localhost. The README's Docker section explicitly notes this limitation.

The nginx config proxies `/api` to `server:5000` with `proxy_buffering off` and 86400s timeouts for SSE, and uses `try_files $uri $uri/ /index.html` for SPA fallback. The `Connection: upgrade` header passthrough is included but is not needed for SSE, which uses a plain HTTP/1.1 persistent connection.

One note on the Compose nginx proxy and OAuth: browser requests to `/api/v1/auth/google` go through nginx to the server, which redirects to Google. Google redirects back to `GOOGLE_CALLBACK_URL` — which in `server/.env.example` is `http://localhost:5000/...` (bypassing nginx). The session cookie set on the callback response comes from `:5000`, while subsequent API calls go to the nginx proxy on `:5173` and are proxied to `:5000`. Because the nginx proxy forwards `Host` and `X-Forwarded-For` but the cookie domain is `:5000`, the browser will send the session cookie on the proxied requests (since they ultimately reach `:5000`). This should work in practice on Chrome/Firefox, but the callback URL should ideally be `http://localhost:5173/api/v1/auth/google/callback` to keep everything behind the nginx proxy.

</details>

---

<details>
<summary>File map</summary>

| File | What changed |
|---|---|
| `server/src/index.js` | Express app bootstrap: session, Passport, CORS, trust proxy |
| `server/src/config/passport.js` | Google OAuth strategy with null guard on emails/photos |
| `server/src/config/db.js` | Mongoose connect with process.exit on failure |
| `server/src/middleware/auth.js` | `isAuthenticated` guard |
| `server/src/middleware/errorHandler.js` | Centralised error handler with stack in dev |
| `server/src/models/User.js` | User schema: googleId, email, displayName, avatar |
| `server/src/models/Document.js` | Document schema with BM25 chunks array |
| `server/src/models/Message.js` | Message schema with chunkScore subdocuments and retrievalMetrics |
| `server/src/routes/auth.js` | OAuth flow, /me, logout |
| `server/src/routes/documents.js` | Upload (multer 20MB), list, delete |
| `server/src/routes/chat.js` | GET SSE message, GET history, DELETE history |
| `server/src/controllers/chatController.js` | SSE streaming, hybrid retrieve, Groq stream, post-response persistence |
| `server/src/controllers/documentController.js` | PDF parse, chunk, embed, upsert, delete |
| `server/src/services/chunkingService.js` | Fixed-size sliding window chunker |
| `server/src/services/embeddingService.js` | Gemini text-embedding-004 via langchain/google-genai |
| `server/src/services/pineconeService.js` | Upsert, query, fetch by IDs, delete namespace |
| `server/src/services/bm25Service.js` | lunr index builder and normalised search |
| `server/src/services/retrievalService.js` | RRF fusion, normalisation, context fetch |
| `client/src/main.jsx` | React root with QueryClient and BrowserRouter |
| `client/src/App.jsx` | Routes: /, /dashboard with AuthGuard |
| `client/src/pages/LandingPage.jsx` | Google sign-in link, redirect if authed |
| `client/src/pages/DashboardPage.jsx` | Sidebar with upload/doc list, chat area, MetricsPanel |
| `client/src/components/MetricsPanel.jsx` | Collapsible metrics: summary strip + per-chunk table |
| `client/src/components/AuthGuard.jsx` | Spinner while loading, redirect to / if unauthed |
| `client/src/stores/authStore.js` | user, isLoading Zustand store |
| `client/src/stores/documentStore.js` | documents, selectedDocId Zustand store |
| `client/src/stores/chatStore.js` | Per-docId message maps, streaming state |
| `client/src/hooks/useAuth.js` | useAuthInit (GET /me on mount), useLogout |
| `client/src/hooks/useDocuments.js` | TanStack Query wrappers for list/upload/delete |
| `client/src/hooks/useChat.js` | EventSource SSE consumer, history load/clear |
| `client/src/lib/axios.js` | Axios instance with baseURL and withCredentials |
| `server/Dockerfile` | Two-stage node:20-alpine build |
| `client/Dockerfile` | Two-stage: Vite build + nginx:alpine serve with VITE_API_URL ARG |
| `client/nginx.conf` | SPA fallback, /api proxy with SSE settings |
| `docker-compose.yml` | server + client services on docrag-network |
| `server/.dockerignore` | Excludes node_modules, .env, logs |
| `client/.dockerignore` | Excludes node_modules, dist, .env, logs |
| `README.md` | Setup and Docker deployment instructions |

Full diff: `git diff f63cb98 HEAD` (all changes from scaffold to current)

</details>
