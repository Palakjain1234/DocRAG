# Review: Multi-document chat feature

## Evidence summary

Reviewed two commits (`fb2ce7f` + `75e3f73`) against HEAD~2 as the base.  
Recorded test results: 26 server tests passed, 20 client tests passed.  
10 files changed: 516 insertions, 7 deletions.

---

## Requirement checklist

### Backend

| Requirement | File / Location | Status |
|---|---|---|
| `docId` optional (default null) | `Message.js:11` | ✓ |
| `multiDocIds` array field | `Message.js:12` | ✓ |
| `docName` in `chunkScoreSchema` | `Message.js:7` | ✓ |
| `isMultiDoc` in `retrievalMetrics` sub-schema | `Message.js:22` | ✓ |
| GET `/api/v1/chat/multi/message` exists | `multiChat.js:6`, `app.js:33` | ✓ |
| 400 when `docIds` missing | `multiChatController.js:26–28` | ✓ |
| 400 when fewer than 2 or more than 10 docIds | `multiChatController.js:30–32` | ✓ |
| Embeds question once | `multiChatController.js:51` | ✓ |
| Namespaces queried in parallel | `multiChatController.js:54–56` | ✓ |
| RRF fusion 70/30 | `multiChatController.js:111` | ✓ |
| Top 5 promptChunks | `multiChatController.js:117` | ✓ |
| SSE events: metrics (isMultiDoc:true), token, done/error | `multiChatController.js:131–138, 185–196` | ✓ |
| Message saved with `docId:null` and `multiDocIds` array | `multiChatController.js:206–215` | ✓ |
| `retrievalMetrics.isMultiDoc: true` persisted | `multiChatController.js:214` | ✓ |
| GET `/api/v1/chat/multi/history` returns messages sorted asc | `multiChatController.js:221–232` | ✓ |
| DELETE `/api/v1/chat/multi/history` deletes matching messages | `multiChatController.js:234–245` | ✓ |
| multiChat routes registered before `/:docId` chat routes | `app.js:33–34` | ✓ |
| Existing `GET /api/v1/chat/:docId/message` not broken | `chatController.js` unchanged | ✓ |
| 2 new server tests: 400 missing docIds, 400 single docId | `api.test.js:125–136` | ✓ |

### Frontend

| Requirement | File / Location | Status |
|---|---|---|
| `multiDocStore.js`: checkedDocIds Set, multiMode, toggleChecked, setMultiMode, clearMulti | `multiDocStore.js:1–12` | ✓ |
| `useMultiChat.js` mirrors `useChat.js` structure, uses `/multi` endpoints | `useMultiChat.js` | ✓ |
| `MetricsPanel` accepts `isMultiDoc`; shows Doc column when true | `MetricsPanel.jsx:4,33,43` | ✓ |
| `MetricsPanel` hides Doc column when false/undefined | `MetricsPanel.jsx:33,43` (conditional render) | ✓ |
| DashboardPage: checkboxes on document rows | `DashboardPage.jsx:84–90` | ✓ |
| DashboardPage: banner when 2+ checked | `DashboardPage.jsx:102–109` | ✓ |
| DashboardPage: multi-doc chat mode with header showing doc names | `DashboardPage.jsx:113–117` | ✓ |
| DashboardPage: back link | `DashboardPage.jsx:118–123` | ✓ |
| DashboardPage passes `isMultiDoc` to `MetricsPanel` | `DashboardPage.jsx:133, 190` | ✓ |
| 2 new client tests: Doc column shown/hidden | `MetricsPanel.test.jsx:60–74` | ✓ |

### Non-regression

| Requirement | Evidence |
|---|---|
| All 24 existing server tests still pass | Commit message: 26 total (24+2) all passed |
| All 18 existing client tests still pass | Commit message: 20 total (18+2) all passed |

---

## Notable implementation details verified

**Route ordering**: `app.use('/api/v1/chat/multi', multiChatRoutes)` appears on line 33, one line before `app.use('/api/v1/chat', chatRoutes)` on line 34. The `/multi` prefix is unambiguous and Express matches it before the generic chat mount point, so no path conflict.

**`finish`/`es` closure ordering in `useMultiChat.js`**: `finish` is declared before `es` via `const`, but `finish` only *executes* after `es` is assigned. JavaScript closures capture the variable binding, so `es` is defined in scope when `finish` runs. This is correct.

**`isMultiDoc` operator precedence**: `m.retrievalMetrics?.isMultiDoc ?? (m.multiDocIds?.length ?? 0) > 0` evaluates as `... ?? ((m.multiDocIds?.length ?? 0) > 0)` because `>` binds tighter than `??`. The fallback correctly returns a boolean.

**History query correctness**: Both `sendMultiMessage` and `getMultiChatHistory` sort docIds before the `$all`/`$size` query, matching what was stored. This ensures cross-order invariance for history lookups.

**`Document.find` ordering vs `Promise.all` ordering**: The controller iterates `docs.map(doc => queryVectors(...))` and `docs.forEach(doc => searchBM25(...))`. Both use the same `docs` array, so semantic results at index `idx` are correctly attributed to `docs[idx]`. No cross-labeling possible.

---

## Blockers

None.
