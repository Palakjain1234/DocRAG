# Test Suite Review

## Evidence summary

**Commit:** `dfd13de` — "feat: Add Vitest test suite: unit tests for chunking/BM25/retrieval/embedding services, supertest API integration, React component and store tests"

**Recorded test results (from commit message):**
- Server: 24 passed, 0 failed (5 test files)
- Client: 18 passed, 0 failed (3 test files)
- Client build: `vite build` succeeded (1904 modules, 534 kB JS)

---

## Requirement checklist

### 1. server/src/app.js exports Express app; server/src/index.js imports and calls listen only
✅ `server/src/app.js` is a new file containing the full Express setup and exports `app` as default.  
✅ `server/src/index.js` now contains only `import 'dotenv/config'`, `import app`, `import { connectDB }`, and `start()` which calls `connectDB()` then `app.listen(...)`. No application logic remains in index.js.

### 2. server/vitest.config.js with environment: 'node', globals: true
✅ Present. `defineConfig({ test: { environment: 'node', globals: true } })`.

### 3. server/package.json — vitest + supertest in devDependencies, "test" script
✅ `devDependencies` has `"supertest": "^7.0.0"` and `"vitest": "^2.0.0"`.  
✅ `"test": "vitest run"` added to scripts.

### 4. Server test files — all present and covering specified cases
✅ `chunkingService.test.js` — 4 tests: chunk count/overlap math, empty string, short text, pageNumber ordering. Verified against `chunkingService.js` logic (stride = chunkSize − overlap, 2500-char text at stride 800 → starts 0, 800, 1600, 2400 → 4 chunks ✓).  
✅ `bm25Service.test.js` — 5 tests: score range 0–1, top result normalised to 1.0, topK truncation, empty corpus, unmatched query. Verified against lunr-based `searchBM25` which normalises by `maxScore = results[0].score || 1` ✓.  
✅ `embeddingService.test.js` — 4 tests: `embedText` URL/taskType/outputDimensionality, `embedChunks` taskType RETRIEVAL_DOCUMENT, 95-chunk batching → 2 fetch calls (batch size 90), throws on empty values array. Verified against `embeddingService.js` ✓.  
✅ `retrievalService.test.js` — 5 tests: `promptChunks.length ≤ topK`, `used`/`discarded` flags, combinedScore descending order, `latencyMs ≥ 0`, `totalRetrieved = 4` (c1+c2+c3 from semanticMatches plus c4 from keywordMatches = 4 unique). Verified against `retrievalService.js` ✓.  
✅ `api.test.js` — 6 tests: GET `/me` 200, GET `/documents` 200, DELETE `/chat/:docId/history` 200 + `Message.deleteMany` called with correct args, POST `/upload` without file → {400|500} with `success:false`, `isAuthenticated` 401 path via `vi.importActual`, `errorHandler` headersSent branch. All mocks applied before `import app` ✓.

### 5. client/vite.config.js — test: { environment: 'jsdom', globals: true, setupFiles: [...] }
✅ `test` block added with `environment: 'jsdom'`, `globals: true`, `setupFiles: ['./src/test/setup.js']`.

### 6. client/package.json — vitest + @testing-library/react + @testing-library/jest-dom + @testing-library/user-event + jsdom, "test" script
✅ All five packages present in `devDependencies`. `"test": "vitest run"` added to scripts.

### 7. client/src/test/setup.js — imports @testing-library/jest-dom
✅ File contains exactly `import '@testing-library/jest-dom';`.

### 8. Client test files — all present and covering specified cases
✅ `MetricsPanel.test.jsx` — 6 tests: collapsed by default, opens on click (shows Retrieved/Latency), score values rendered as percentages, green badge for `used`, badge for `discarded`, null without prop. Verified against `MetricsPanel.jsx` which applies `bg-green-100 text-green-700` for used chunks ✓.  
✅ `MarkdownMessage.test.jsx` — 7 tests: plain text, bold → `<strong>`, heading → role heading, GFM table th/td, inline code with `font-mono` class, empty string no crash, partial Markdown no crash. Verified against `MarkdownMessage.jsx` which assigns `font-mono` to the inline code path ✓.  
✅ `chatStore.test.js` — 5 tests: `addMessage`, `appendStreamToken`, `clearStreaming`, `finishStreamingMessage`, `setPendingRetrieval`. Verified against `chatStore.js` ✓.

### 9. README.md — ## Testing section
✅ `## Testing` section added with separate `### Server tests` and `### Client tests` bash blocks.

### 10. All tests pass; client build succeeds
✅ Recorded in commit message: server 24/24, client 18/18, build succeeded.

---

## Unintended application source changes

Checked all files under `server/src/` and `client/src/` modified in the diff. Only `server/src/app.js` (new) and `server/src/index.js` (refactored to import from app.js) were changed among application source files. No service, controller, route, middleware, model, or client component files were modified. ✅

---

## Correctness spot-checks

- **index.js listen path unchanged:** `app.listen(process.env.PORT || 5000, ...)` is called inside `start()` after `connectDB()`, identical to the previous implementation. Docker entrypoint and runtime behavior unchanged. ✅
- **app.js session/passport config:** Identical to what was previously in `index.js` — same middleware order, same options. No behavior change. ✅
- **embeddingService "throws on empty" test:** Stubs `fetch` to return `{ embedding: { values: [] } }`. Service checks `values.length !== DIM` (768) → throws. Test correctly expects rejection. ✅
- **retrievalService totalRetrieved = 4:** semanticMatches supply c1, c2, c3; keywordMatches supply c2 (merged) and c4 (new). scoreMap has 4 entries; `allChunks.length = 4`. ✅

## Verdict

No blockers found. All ten requirements are met, no unintended application changes, test logic is correct with respect to the production source, and passing test/build evidence is recorded.
