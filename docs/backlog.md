# Backlog: TalentLens

- **Created:** 2026-11-07, at the end of Stage B (Day 18 merged with Day 23)
- **Why this file:** the work for Day 21 and Day 22 was tracked only in the "Open questions and follow-ups" of `ai-log.md`, which the owner maintains by hand. This file collects it in one place so nothing is lost. Tick an item when it is done and name the commit; never delete an item, mark it "Dropped" with a reason.

Related: `specs.md` (IDs), `decisions.md` (D-xx), `architecture.md` (the pre-deployment checklist at the end).

---

## Day 21: testing and fixes

- [ ] **Clear filters focus.** After Clear filters inside the open filter container, focus drops to the page body; it should stay inside the panel (S4-B32, S6-B21, NFR-22). Both the candidate list and a version's candidate list.
- [ ] **Flaky public-page test.** "closed: the same card for an unknown or malformed token" (`frontend/src/features/applications/components/PublicApplicationPage.test.tsx`, the `it.each` at about line 579) failed twice with no captured message. It passed in the full run of 2026-11-07 (64 files, 1244 tests). Find the cause before relying on it.
- [ ] **Possible slow loops in a test.** `frontend/src/app/(recruiter)/roles/[roleId]/history/[versionNumber]/VersionDetailsWithComparison.test.tsx`, lines 97 to 113 (the S7-AC2 tick loop with a `findByText` per step, and the S7-AC3 test): check whether they are slow and whether it can be made faster without weakening it (as done for the two RoleForm tests in `d201b58`).
- [ ] **Narrator pass for every new pattern** (NFR-21): the sidebar with its peek and drawer, the tabs of Candidate details, toasts, the Filters button and container, the error summaries of the role form and the public form, the score ring's name and count-up, the comparison's score strip, Top match and Rank descriptions, Show all and Show details.
- [ ] **Other browsers and a real phone** (NFR-3, NFR-4): Firefox, Safari, Edge, and a real phone, for every Stage B screen (architecture checklist items 16 and 17).
- [ ] **Bar colours by eye with real data:** the applications bar at 38 / 50, 45 / 50, and Full, on the dashboard row and on the role page link card.
- [ ] **S2-AC10 test:** a role that is both Paused and Full shows Paused. Today a role page test covers the link card only (`RolePage.test.tsx`, "shows Paused for a role that is paused and full (S2-AC10)"); the test must also cover the dashboard row and the sidebar, then tick S2-AC10.
- [ ] **Look at the count-up in the built app** (`npm run build`, then the page in a browser) to finish S5-AC29: the ring fill and the number run together over 2.4s with `--tl-ease-ring` and end at the score.
- [ ] **834 sticky check:** at 834 px, the Create role action strip and the floating action bar stay where the design puts them while the page scrolls.
- [ ] **Paused callout in Edit role:** check its copy against the design.
- [ ] **Mixed `eval-v1` and `eval-v2` comparison popup:** compare candidates whose evaluations come from both prompts; check the gaps (chip and plain items, S7-B22) and the strengths.
- [ ] **Long email in a comparison column** wraps in the middle of the address and misaligns the pills; break before the "@" with a `<wbr>`.
- [ ] **NFR-27 request id:** decide (architecture checklist item 18): add a request id to the error handler and the log lines, or accept the gap and change NFR-27.
- [ ] **Yellow mark** seen once in the invalid-address state of the candidate list; check again in a clean browser profile (it may come from an extension).
- [ ] **Full backend suite before deployment** (about 55 to 60 minutes; the last full run, at `622fd15` on 2026-10-29, was 535 passed in 58 min 49 s without the two real OpenAI tests).
- [ ] **Load-error states still use `role="alert"`** (found in the CR-2 batch, not changed): `ListLoadError`, `RolePageError`, `RolesStates`, `HistoryStateCard isAlert` (two users), `CandidateEvaluations`, the public page's role error. They replace a loading state, so an alert may be right; decide in the Narrator pass, with CR-8.
- [ ] **CR-14, rest:** no `app/error.tsx` (NFR-26 generic message with Retry) yet; decide whether it is wanted. Architecture section 10 lists `not-found.tsx` only; add `NotFoundPage.tsx` and the rule that a `/roles` address gets the shell and any other address gets none.
- [ ] **Session check design:** the build now has the design's hidden h1 "Checking your session" (UI-AC11) but not the static lockup of `System Pages.dc.html`.
- [ ] **UI-AC1 and UI-AC11:** the Not found and session-check one-h1 tests now exist (`NotFoundPage.test.tsx`, `RecruiterSession.test.tsx`); the owner decides whether to tick UI-AC11. UI-AC1 still needs the error states.

## Day 22: cleanup

Frontend code that works but is duplicated or stale. Nothing here changes behaviour; each step keeps the tests green.

- [ ] **Duplicate state-card components:** `ListStateCard`, `RolePageStates`, `DetailsStateCard`, the state card inside `EvaluationPage`, `HistoryStateCard`, and the public `OutcomeBlock`. The shared `StateBlock` and `NotFoundStates` still use the old serif alias.
- [ ] `RoleStates.tsx` versus `RolePageStates.tsx` (both have "This role couldn’t be loaded"); `RoleNotFound` exists twice.
- [ ] `RolePage.module.css` is used only by Edit role.
- [ ] The bar colour rule is written twice, in `RoleRow` and in `PublicLinkCard`.
- [ ] `CandidateRows.module.css` versus `CandidateTable.module.css`, and `ListPagination` versus `Pagination`.
- [ ] `FilterRow` versus the count row of `ListHeader`.
- [ ] The open, Apply-focus, and Clear-focus logic of the filter container is duplicated in the candidate list and in a version's candidate list.
- [ ] The `.inlineClear` styles.
- [ ] `initialsOf` copies (`DetailsHeader.tsx`, `EvaluationPage.tsx`): move to `lib/initials.ts`.
- [ ] `EvaluationResult.tsx`: move its type into `EvaluationCards`, remove `SCORE_TICKS` and its test.
- [ ] Unused `History.module.css` classes (`.notes`, `.note`, `.noteIconBox`) and `dateAtTime` in `labels.ts`.
- [ ] The deprecated icon alias `History` (now `RotateCcwClock` in lucide-react) in `VersionCandidateRows`, `HistoryMarker`, `EvaluationPage`, `EvaluationPanel`, and `RoleDetails`.
- [ ] The AI-estimate chip styles are written in three places.
- [ ] `Dialog.module.css` still uses `--tl-font-serif`, and its radius and border differ from the design (10px against 22px, `--tl-border` against `--tl-card-edge`).
- [ ] `--tl-page-margin-sm` is used only by the comparison.
- [ ] The public form's local Choose PDF and Remove pills, local inputs, and `FieldMessage` duplicate the shared `Button` and `FormField`.
- [ ] The summary and notice styles of the public form duplicate those of `RoleForm`.
- [ ] Comments in `copy.ts` and `labels.ts` still name old design boards.
- [ ] **Frontend refactors F1 to F4** from the Day 17 audit: F1 `isNotFound()` in `lib/api/errors.ts` (the same check is written about ten times), F2 the list views reuse `LoadState`, F3 the list-address code copied between the candidate list and the version candidates (decide on the three-times rule), F4 a `useRoleSave` hook out of `RoleForm`. Not F5 (the refresh timers, S4-B6, S4-B19, S4-B27, S4-E24, D-56). Measure the frontend functions again first, because the redesign changed the screens.

## Other open items

- [ ] **`docs/drafts/`** (`day18-ai-log-draft.md`, `day18-design-brief.md`, `day18-prompts-this-chat.md`): commit or delete. The ai-log draft has `[fill]` and `[check]` markers.
- [ ] **Extra design files** not in git: `docs/design/Canvas.dc.html`, `Comparison Options.dc.html`, `Title Font Options.dc.html`, `docs/design/screenshots/`, `docs/design/uploads/`: commit or delete.
- [ ] **Stale design texts, to regenerate in Claude Design** (not edited by hand, `architecture.md` section 10, "Stale design-file texts"): the header of `tokens/talentlens-tokens.css` still says "v3.1"; `readme.md` is partly stale (title "v3.1", no Page Header in the index, fonts, the logo section, the `--tl-border-control` value); the Version Details and Public Application Form boards differ from the build where D-80 to D-83 decided so.
- [ ] **OpenAI key:** a key without a 7-day expiry, with a monthly spending cap (NFR-19, D-11) and a price check of the model (architecture checklist items 8 and 12).
- [ ] **Production settings:** `WORKER_ENABLED`, the content security policy (checklist item 11), the Supabase Data API off and the Auth rate limits, a keep-warm plan (items 2 and 13), the forwarded-IP header (item 9), the Render memory limit (items 1 and 6).
- [ ] **Delete test accounts and test applications** before sharing the public link.
- [ ] **Claude Design moves to Claude on 14 December 2026:** download the final design project before then.
