# Backlog: TalentLens

- **Created:** 2026-11-07, at the end of Stage B (Day 18 merged with Day 23)
- **Why this file:** the work for Day 21 and Day 22 was tracked only in the "Open questions and follow-ups" of `ai-log.md`, which the owner maintains by hand. This file collects it in one place so nothing is lost. Tick an item when it is done and name the commit; never delete an item, mark it "Dropped" with a reason.

Related: `specs.md` (IDs), `decisions.md` (D-xx), `architecture.md` (the pre-deployment checklist at the end).

---

## Day 21: testing and fixes

- [x] **Clear filters focus.** After Clear filters inside the open filter container, focus drops to the page body; it should stay inside the panel (S4-B32, S6-B21, NFR-22). Both the candidate list and a version's candidate list. (Done 2026-11-10, not committed: the container's Clear filters keeps focus on itself after the remount, as Apply does; the Clear filters of "No candidates match" moves focus to Filters, as the inline one does. Tests in `CandidateListPage.test.tsx` and `VersionDetailsPage.test.tsx`.)
- [x] **Flaky public-page test.** "closed: the same card for an unknown or malformed token" (`frontend/src/features/applications/components/PublicApplicationPage.test.tsx`, the `it.each` at about line 579) failed twice with no captured message. It passed in the full run of 2026-11-07 (64 files, 1244 tests). Find the cause before relying on it. (Done 2026-11-10, not committed. Cause: `OutcomeBlock` moved focus in a `useEffect`, which React runs in a later task (`setImmediate`); `findByRole` returns after a `setTimeout(0)`, and Node does not fix the order of the two, so the test sometimes read the focus while it was still on the body. Fix: `useLayoutEffect`, so the focus moves in the commit that shows the heading. New test "closed / success: focus is on the h1 as soon as it is in the page" reads the focus when the heading is inserted (it fails with `useEffect`); the file passed 5 runs out of 5.)
- [ ] **Focus moved in a passive effect elsewhere** (found with the flaky test): `Dialog` initial focus, `RoleForm` pending focus, `ApplicationForm` summary focus, and the `AppShell` drawer use `useEffect`; a test that reads the focus right after a `findBy` can race the same way. Check whether any test does, and whether `useLayoutEffect` is wanted there.
- [ ] **Test mocks: "once" answers leak between tests.** `src/test/setup.ts` calls `vi.clearAllMocks()`, which in Vitest 4 keeps unused `mockResolvedValueOnce` answers; a test that leaves one shifts the answers of the next test (for example the module-level `fetchMock` in `PublicApplicationPage.test.tsx`). Consider `vi.resetAllMocks()` or a reset in the files with module-level mocks.
- [ ] **Possible slow loops in a test.** `frontend/src/app/(recruiter)/roles/[roleId]/history/[versionNumber]/VersionDetailsWithComparison.test.tsx`, lines 97 to 113 (the S7-AC2 tick loop with a `findByText` per step, and the S7-AC3 test): check whether they are slow and whether it can be made faster without weakening it (as done for the two RoleForm tests in `d201b58`).
- [ ] **Narrator pass for every new pattern** (NFR-21): the sidebar with its peek and drawer, the tabs of Candidate details, toasts, the Filters button and container, the error summaries of the role form and the public form, the score ring's name and count-up, the comparison's score strip, Top match and Rank descriptions, Show all and Show details.
- [ ] **Other browsers and a real phone** (NFR-3, NFR-4): Firefox, Safari, Edge, and a real phone, for every Stage B screen (architecture checklist items 16 and 17).
- [ ] **Bar colours by eye with real data:** the applications bar at 38 / 50, 45 / 50, and Full, on the dashboard row and on the role page link card.
- [x] **S2-AC10 test:** a role that is both Paused and Full shows Paused. Today a role page test covers the link card only (`RolePage.test.tsx`, "shows Paused for a role that is paused and full (S2-AC10)"); the test must also cover the dashboard row and the sidebar, then tick S2-AC10. (Done 2026-11-10, not committed: tests in `RolesDashboard.test.tsx` and `RecruiterShell.test.tsx`; S2-AC10 ticked.)
- [ ] **Look at the count-up in the built app** (`npm run build`, then the page in a browser) to finish S5-AC29: the ring fill and the number run together over 2.4s with `--tl-ease-ring` and end at the score.
- [ ] **834 sticky check:** at 834 px, the Create role action strip and the floating action bar stay where the design puts them while the page scrolls.
- [ ] **Paused callout in Edit role:** check its copy against the design.
- [ ] **Mixed `eval-v1` and `eval-v2` comparison popup:** compare candidates whose evaluations come from both prompts; check the gaps (chip and plain items, S7-B22) and the strengths.
- [x] **Long email in a comparison column** wraps in the middle of the address and misaligns the pills; break before the "@" with a `<wbr>`. (Done 2026-11-10, not committed: a `<wbr>` before the "@", and `overflow-wrap: anywhere` in place of `word-break: break-all`, so a part breaks inside only when it is wider than the card. Test in `ComparisonDialog.test.tsx`; still to look at by eye in the browser.)
- [ ] **NFR-27 request id:** decide (architecture checklist item 18): add a request id to the error handler and the log lines, or accept the gap and change NFR-27.
- [ ] **Yellow mark** seen once in the invalid-address state of the candidate list; check again in a clean browser profile (it may come from an extension).
- [ ] **Full backend suite before deployment** (about 55 to 60 minutes; the last full run, at `622fd15` on 2026-10-29, was 535 passed in 58 min 49 s without the two real OpenAI tests).
- [ ] **Load-error states still use `role="alert"`** (found in the CR-2 batch, not changed): `ListLoadError`, `RolePageError`, `RolesStates`, `HistoryStateCard isAlert` (two users), `CandidateEvaluations`, the public page's role error. They replace a loading state, so an alert may be right; decide in the Narrator pass, with CR-8.
- [ ] **Missing `app/error.tsx` (CR-14, rest):** an exception thrown while a page renders falls through to Next.js's own error screen, outside the shell. Decide whether an `error.tsx` with the generic message and Retry is wanted (NFR-26, `System Pages.dc.html` "Something went wrong"); UI-AC1 needs the error states either way. (The `NotFoundPage.tsx` part of this item is done: architecture v1.24, section 10.)
- [ ] **UI-AC1 and UI-AC11:** the Not found and session-check one-h1 tests now exist (`NotFoundPage.test.tsx`, `RecruiterSession.test.tsx`). UI-AC11 stays on hold: the h1 of the Not found pages (`PageNotFound`, `RoleNotFound`, `CandidateNotFound`, through `StateBlock`) is in the h2 style, not the page-title style (specs v2.18). UI-AC1 still needs the error states. (Updated 2026-11-10: UI-AC11 ticked, see the next item. UI-AC1: `app/(recruiter)/RecruiterLayout.test.tsx` covers the load-error and not-found states of every recruiter page inside the shell; UI-AC1 stays on hold for the missing `app/error.tsx` above and for a test that Log in, Sign up, and the public page have no shell.)
- [x] **Not found h1 in the page-title style (code):** give `StateBlock`'s page-heading variant (`isPageHeading`) the page-title style (`--tl-font-title` at the `--tl-title-*` sizes, as `PageHeader`), so the h1 of `PageNotFound`, `RoleNotFound`, and `CandidateNotFound` matches `docs/design/System Pages.dc.html`; add a test of the style, then tick UI-AC11. (Done 2026-11-10, not committed: the title font, accent, 600, at `--tl-title-size-sm` (30 px) at every width, not `PageHeader`'s 40 / 36 / 30, because the design board draws this h1 at 30 px and the other state h1s are 30 px too. Test `components/StateBlock.test.tsx`.)
- [ ] **State h1 size against UI-B10:** UI-B10 says the h1 is "at the `--tl-title-*` sizes"; the state h1s (Not found, the load errors, Candidate details and evaluation states) are 30 px at every width, and `System Pages.dc.html` draws 30 px with 26 px on phone (not a token). Decide whether UI-B10 should name the state size, and whether the phone size gets a token.
- [ ] **Stale comment:** `components/NotFoundStates.tsx` says `CandidateNotFound` is also used for a missing evaluation (S6-B15), but `EvaluationPage` shows its own "Evaluation not found".
- [x] **S4-AC29 test (code):** a backend test that combines the fit label filter and the score filter with a score sort (`score_desc` and `score_asc`) in `backend/tests/candidates/test_candidates_api.py`, then tick S4-AC29 (specs v2.18 hold note). (Done 2026-11-10, not committed: `test_fit_and_score_filters_combine_with_both_score_sorts`; S4-AC29 ticked.)
- [ ] **Lookalike characters in the CV markers:** the marker removal (D-84, CR-21) covers letter case, whitespace, underscores, and invisible format characters, but not lookalikes from other forms or scripts, such as full-width `＜＜＜` or a Cyrillic letter in place of a Latin one (`<<<СV_TEXT>>>`). Decide whether to fold them (Unicode NFKC and a confusables map) and whether that needs a new prompt label (step 1 of "How to add a prompt version").

## Day 22: cleanup

Frontend code that works but is duplicated or stale. Nothing here changes behaviour; each step keeps the tests green.

- [ ] **Duplicate state-card components:** `ListStateCard`, `RolePageStates`, `DetailsStateCard`, the state card inside `EvaluationPage`, `HistoryStateCard`, and the public `OutcomeBlock`. The shared `StateBlock` and `NotFoundStates` still use the old serif alias (now part of the `Dialog.module.css` item below).
- [ ] `RoleStates.tsx` versus `RolePageStates.tsx` (both have "This role couldn’t be loaded"); `RoleNotFound` exists twice.
- [ ] `RolePage.module.css` is used only by Edit role.
- [ ] The bar colour rule is written twice, in `RoleRow` and in `PublicLinkCard`.
- [ ] `CandidateRows.module.css` versus `CandidateTable.module.css`, and `ListPagination` versus `Pagination`.
- [ ] `FilterRow` versus the count row of `ListHeader`.
- [ ] The open, Apply-focus, and Clear-focus logic of the filter container is duplicated in the candidate list and in a version's candidate list.
- [ ] The `.inlineClear` styles.
- [ ] `initialsOf` copies (`DetailsHeader.tsx`, `EvaluationPage.tsx`): move to `lib/initials.ts`.
- [ ] `EvaluationResult.tsx`: move its type into `EvaluationCards`, remove `SCORE_TICKS` and its test.
- [ ] Unused `History.module.css` classes (`.notes`, `.note`, `.noteIconBox`). (Corrected 2026-11-09, CR-20: `dateAtTime` in `labels.ts` was listed here by mistake; it is used by `VersionsListPage.tsx` and `VersionDetailsPage.tsx` and stays.)
- [ ] The deprecated icon alias `History` (now `RotateCcwClock` in lucide-react) in `VersionCandidateRows`, `HistoryMarker`, `EvaluationPage`, `EvaluationPanel`, and `RoleDetails`.
- [ ] The AI-estimate chip styles are written in three places.
- [ ] `Dialog.module.css` still uses `--tl-font-serif`, and its radius and border differ from the design (10px against 22px, `--tl-border` against `--tl-card-edge`). The retired serif alias goes with this item in `StateBlock.module.css` too (its `.title`, for the headings that are not the page h1; the page h1 is the Day 21 item); then remove `--tl-font-serif` from `tokens.css` once no file uses it (added 2026-11-09).
- [ ] `--tl-page-margin-sm` is used only by the comparison.
- [ ] The public form's local Choose PDF and Remove pills, local inputs, and `FieldMessage` duplicate the shared `Button` and `FormField`.
- [ ] The summary and notice styles of the public form duplicate those of `RoleForm`.
- [ ] Comments in `copy.ts` and `labels.ts` still name old design boards.
- [ ] **Session check design:** the session check has the design's hidden h1 "Checking your session" (UI-B10) but still lacks the design's static lockup (`docs/design/System Pages.dc.html`, D-77).
- [ ] **Frontend refactors F1 to F4** from the Day 17 audit: F1 `isNotFound()` in `lib/api/errors.ts` (the same check is written about ten times), F2 the list views reuse `LoadState`, F3 the list-address code copied between the candidate list and the version candidates (decide on the three-times rule), F4 a `useRoleSave` hook out of `RoleForm`. Not F5 (the refresh timers, S4-B6, S4-B19, S4-B27, S4-E24, D-56). Measure the frontend functions again first, because the redesign changed the screens.

## Day 24: deployment

- [ ] **Start-up check of the AI time limit against the lease:** add a check in `core/config.py` that `EVALUATION_MAX_ATTEMPTS × AI_CALL_TIMEOUT_SECONDS + (EVALUATION_MAX_ATTEMPTS − 1) × AI_RETRY_DELAY_SECONDS` (122 s today) stays below `CLAIM_LEASE_SECONDS` (150 s), and that the app refuses to start otherwise. It matters if Render overrides `CLAIM_LEASE_SECONDS` or `AI_RETRY_DELAY_SECONDS` (architecture section 8, step 6 of "Request"; CR-5). Add it to the deployment checklist.
- [ ] **OpenAI billing of a cancelled request:** check whether OpenAI bills a request that we cancel on our side (the per-attempt `asyncio.timeout`, CR-5, or a worker stop). The code review could not tell.

## Other open items

- [ ] **`docs/drafts/`** (`day18-ai-log-draft.md`, `day18-design-brief.md`, `day18-prompts-this-chat.md`): commit or delete. The ai-log draft has `[fill]` and `[check]` markers.
- [ ] **Extra design files** not in git: `docs/design/Canvas.dc.html`, `Comparison Options.dc.html`, `Title Font Options.dc.html`, `docs/design/screenshots/`, `docs/design/uploads/`: commit or delete.
- [ ] **Stale design texts, to regenerate in Claude Design** (not edited by hand, `architecture.md` section 10, "Stale design-file texts"): the header of `tokens/talentlens-tokens.css` still says "v3.1"; `readme.md` is partly stale (title "v3.1", no Page Header in the index, fonts, the logo section, the `--tl-border-control` value); the Version Details and Public Application Form boards differ from the build where D-80 to D-83 decided so.
- [ ] **OpenAI key:** a key without a 7-day expiry, with a monthly spending cap (NFR-19, D-11) and a price check of the model (architecture checklist items 8 and 12).
- [ ] **Production settings:** `WORKER_ENABLED`, the content security policy (checklist item 11), the Supabase Data API off and the Auth rate limits, a keep-warm plan (items 2 and 13), the forwarded-IP header (item 9), the Render memory limit (items 1 and 6).
- [ ] **Delete test accounts and test applications** before sharing the public link.
- [ ] **Claude Design moves to Claude on 14 December 2026:** download the final design project before then.
