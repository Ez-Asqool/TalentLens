# AI Log: TalentLens

How AI was used to build this project, and where human judgment changed the result. This file is the evidence for the case study (Day 27) and for the claim "disciplined AI-assisted engineering". It is written by the owner, during the work, not reconstructed later.

## How to use this file

1. After every AI session, add **one entry** to the log (template below). Five to eight lines. Write it the same day.
2. Every time you **correct, reject, or fix** something the AI produced, add a row to the **Corrections** table. These rows are the most valuable part of the log.
3. Keep the full text of prompts in the **Prompt archive** at the end, and refer to them from the entries. Do not paste long prompts into entries.
4. Never write secrets (API keys, connection strings) or candidate data in this file.

**Tools used:** Claude (chat) for specs, architecture, and review; Claude Code for building; Claude Design for the design system and screens.

---

## Entry template

```markdown
### Day N: short title (YYYY-MM-DD)
- **Tool:** Claude chat / Claude Code / Claude Design
- **Goal:** what I wanted, in one line (spec or decision IDs if any)
- **Prompt:** name of the prompt in the archive (or "conversation")
- **AI produced:** what came out, in one line
- **I checked:** how I verified it (tests, build, screenshots, reading the diff, comparing with the spec)
- **I changed or rejected:** what I corrected, and why (also add rows to the Corrections table)
- **Result:** commit hash or file name
- **Lesson:** what I would do differently next time (optional)
```

---

## Log

> Entries for Days 3 to 8 are first drafts from the work history. Check them against your own memory and correct anything that does not match what happened.

### Day 1: product brief
- _To fill in (what AI helped with, what I decided myself)._

### Day 2: V1 scope
- _To fill in._

### Day 3: feature specs (2026-10-04)
- **Tool:** Claude chat
- **Goal:** Seven specs with stable IDs for behaviors, acceptance criteria, edge cases, and non-functional requirements (`specs.md`)
- **AI produced:** Draft specs, a constants table, a traceability table
- **I checked:** Read each spec against `v1-scope.md`; asked for a review of all four documents together
- **I changed or rejected:** Added scope items that the specs required (role limit, edit conflicts, consent, repeated applications, stuck evaluations); fixed IDs and wording so every behavior and criterion is traceable
- **Result:** `docs/specs.md`, `docs/v1-scope.md`
- **Lesson:** A cross-document review catches contradictions that one document alone never shows

### Day 4: architecture (2026-10-04 to 10-06)
- **Tool:** Claude chat
- **Goal:** Decide the architecture one decision at a time (D-29 to D-40), then check the Day 4 checklist
- **AI produced:** Options with trade-offs for hosting, auth, tables, storage, queue, PDF, language check, AI layer, rate limit, structure
- **I checked:** Asked "why" and for alternatives before each choice; asked for a plain explanation when I did not know a technique (SQLAlchemy Core); asked for official sources for the AI model
- **I changed or rejected:** Chose the in-memory limiter against the AI's recommendation (D-37, weaknesses documented); chose ORM plus explicit SQL because I know the ORM (D-39); asked why CVs are not stored on the server (D-32)
- **Result:** `docs/architecture.md`, `docs/decisions.md` (D-29 to D-40)
- **Lesson:** The Day 4 checklist found a real gap: screens and user flows were missing. They became sections 11 to 13

### Day 5: repository and setup (2026-10-06)
- **Tool:** Claude chat, Claude Code
- **Goal:** Repository, initialized apps, env structure, README skeleton
- **Prompt:** "Initialize front end APP", "Initialize back-end app" (archive)
- **AI produced:** A Next.js app, a FastAPI app with `/health` and one test, `.env.example` files, `.gitignore`, `CLAUDE.md`, a README draft
- **I checked:** Read Claude Code's plan before saying yes; `lint`, `build`, `pytest`, and `ruff` passed; checked `git status` before committing
- **I changed or rejected:** My prompt said "no `src/` folder" but the architecture says `frontend/src/`; Claude Code followed the document and told me. It also removed a generated `.gitignore` that would have hidden `.env.example`
- **Result:** commits "chore: initialize frontend and backend apps"
- **Lesson:** Make Claude Code restate the plan and wait for "yes". It caught my own mistake before any file was created

### Day 6: design system and Roles dashboard (2026-10-07)
- **Tool:** Claude chat, Claude Design, Claude Code
- **Goal:** A design direction, a design system, the app shell, and the Roles dashboard with mock data (S2-B1, S2-AC9, S2-AC27)
- **Prompt:** "Design system prompt", "Roles dashboard design", "Scaffold frontend" (archive)
- **AI produced:** Design system page and tokens, the Roles screen design, then the scaffold and the screen in code
- **I checked:** Compared the design files with the tokens (found four raw colors and an extra font); read Claude Code's plan and its six open questions; lint, type-check, and build; reviewed the folder tree against section 10
- **I changed or rejected:** Chose emerald and brass over burgundy (red reads as a warning); kept "Weak match" neutral, not red; no border on the "Full" label; the design's "Disable or delete a role" text was wrong (only deleting frees a slot); spec wins over design for "N left"; shimmer duration became a token
- **Result:** commit "feat(frontend): scaffold app shell and roles dashboard with mock data"
- **Lesson:** A design page and its code drift apart quickly. Tokens in one place, and a rule against raw values, keep them together

### Day 7: clean foundation (2026-10-13)
- **Tool:** Claude chat, Claude Code
- **Goal:** Remove junk, fix unclear names, make the structure match section 10, commit a clean baseline
- **Prompt:** "Day 7 audit" (audit only, no edits, then restate the plan and wait for "yes")
- **AI produced:** An audit in seven tables (junk files, tracked files that should be ignored, unclear names, structure differences, `.gitignore`, temporary code, stale docs), then the fixes after my answers to A to G
- **I checked:** Read the audit before approving; answered each open decision myself; after the changes: `lint`, `build`, `pytest`, `ruff check`, `ruff format --check`, and `git status` from the repository root
- **I changed or rejected:** No lint rule for feature imports yet (one feature only, so it would be dead config); kept the default favicon and the design file names; fixed the two wrong examples in `docs/design/readme.md`; `.gitattributes` with `eol=lf`
- **Result:** commit "chore: clean baseline" (`8a07f12`)
- **Lesson:** An audit that changes nothing, followed by a decision list, is faster than fixing as you go. The audit found a bug in my own `.gitignore` (see Corrections)

### Day 8: Supabase setup (2026-10-14)
- **Tool:** Claude chat
- **Goal:** Create the Supabase project and configure it for Spec 1 (S1-B1, S1-B2, D-30, D-44)
- **Prompt:** conversation
- **AI produced:** Step-by-step setup: project, Auth settings, signing keys, token lifetime, API keys, database connection, `.env` files
- **I checked:** A screenshot at every step. In the dashboard: email confirmation off, minimum password length 8, one ES256 signing key, access token lifetime 1800 s. The `.env` files by variable names only
- **I changed or rejected:** Kept the Sydney region instead of re-creating the project (Render will be matched to it, to verify); the Session pooler for `DATABASE_URL` because the direct connection is IPv6 only; secret keys only in `backend/.env`
- **Result:** settings recorded in `architecture.md` section 4 and D-44
- **Lesson:** A guess on the checklist ("legacy or new signing keys?") became a fact in two minutes once the dashboard was open

### Day 8: Spec 1, authentication (2026-10-14 to 10-18)
- **Tool:** Claude chat, Claude Design, Claude Code
- **Goal:** Spec 1 (Auth). Backend token verification first (Stage A). The Login and Sign up screens designed before they were built (Stage B). Manual checks against the real Supabase project
- **Prompt:** "Spec 1 prompt" in two stages and the follow-up prompts (see the archive and the open questions)
- **AI produced:** Stage A: `core/auth.py` (ES256 tokens verified locally with a cached JWKS), `core/config.py`, one error body shape, `GET /me`, CORS, D-44. Design: both screens with every state at desktop and mobile. Stage B: the two screens, the session guard, `lib/api`, `lib/supabase`, 83 frontend tests
- **I checked:** Read Claude Code's plan and answered its nine questions before it wrote anything; read `auth.py`, `config.py`, `redirects.ts`, `client.ts`, `session.ts`, `api.ts` and the doc diffs myself; checked the design screenshots against the spec; then ran the checks against the real project: sign up, duplicate email, reload, protected pages, redirect after login, password minimum, a real token against `/me`, CORS, logout then refresh, and the network tab (the password goes only to Supabase)
- **I changed or rejected:** Stale-keys rule (keep the cached keys when a refresh fails; 503 only if no key was ever cached); `/signup` and not `/sign-up`; `supabase-js` only, no form library, Vitest 4 (D-45); added the control height and spinner duration tokens, and answered the other non-token values one by one; the message "Enter your password." is an assumption the spec does not define; the design keeps the password after an unexpected error but S1-E7 clears it, so the spec won
- **Result:** commits `99bf693` (design), `e6f1127`, `e87a785`, `fe291b8`, `a66ef98`, `668ca7c`, `ed98152`, `2c237e5`, `0d51259`. Backend 55 tests, frontend 83 tests, lint and build clean
- **Lesson:** Tests that fake the clock and Supabase cannot find clock problems. One check with a real token found the `iat` bug (see Corrections)

### Day 8: password rules on Sign up (2026-10-18)
- **Tool:** Claude chat, Claude Design, Claude Code
- **Goal:** Stronger Sign up passwords, after "12345678" was accepted (D-46, S1-B11 to S1-B15, S1-AC18 to S1-AC25, S1-E14 to S1-E20)
- **Prompt:** "Day 8: password rules" prompts and answers (see the archive)
- **AI produced:** Spec 1 versions 1.2 and 1.3 and D-46; a live checklist design that is hidden until the first character; the checklist component, the form changes and 90 new frontend tests (83 to 173); 44 throwaway checks against the real project
- **I checked:** The Supabase dashboard setting; the design screenshots against the spec; `git grep` in the design files for the hidden screen-reader description and the wording; read `passwordRules.ts`, `validation.ts` and `authErrors.ts` myself; `git status` before every commit; then by hand in the browser (S1-AC19) and a login with the old weak-password account (S1-AC21)
- **I changed or rejected:** The form sends no request when a rule is unmet and Supabase stays the second line of defence; the Sign up button stays enabled; the checklist stays hidden until the user types; the design's wording wins over the spec ("number", the short field error); after `weak_password` the password is cleared (S1-E20 corrected); `validation_failed` stays on the email field; both password errors disappear as soon as the password is fixed (S1-B15, my addition: "Password is too long." too); the screen-reader announcement in the design was added to the spec (S1-B14); the symbol checks use an existing account's email, so no user is created (see Corrections)
- **Result:** commits `74ed7a9` (design), `c1df89c` (docs), `4e73ba6` (code), `e11039d` (docs). Frontend 173 tests, lint, type check and build clean. 44 checks, all as expected, no 429
- **Lesson:** A rule can be proved on the real server without creating any data: Supabase checks the password before it looks up the email, so an existing account's email is enough, once two control calls prove the order

### Day 9: Spec 2, roles and criteria (2026-10-19)
- **Tool:** Claude chat, Claude Design, Claude Code
- **Goal:** Spec 2: create, edit, view, switch, regenerate the link of, and delete a role, with versioned criteria (S2-B1 to S2-B16, S2-AC1 to S2-AC29)
- **Prompt:** "Spec 2 design" (Claude Design), "Spec 2 prompt", "Stage A answers", "Stage B answers", "Delete dialog and S1-AC13" (see the archive)
- **AI produced:** Design: the Role form (create and edit), the Role page and the dialogs, then eight revisions. Stage A: roles and role_versions tables with a hand-reviewed migration, the endpoints under `/roles`, versioning, the edit-conflict check, token regeneration, the English-only check, 125 backend tests. Stage B: the four routes, the form, the page, the dialogs, toasts and the switch, 294 frontend tests, and a smoke test in a real browser (89 of 90 checks)
- **I checked:** The design against the spec and against the routes in `architecture.md` section 11 (found a wrong link path); the copy table and the list of assumptions in the design; `git status` before every commit; Claude Code's plan at each stage before saying yes; then all 12 steps of its manual check list by hand, with my own account
- **I changed or rejected:** No second Supabase project or local Postgres for tests: the development project is used, and tests create their own rows under random user ids and delete only those (D-48); Full means N >= max as the spec says, not "N = max" as in the design (S2-B9, S2-E12); the design's "N left" and "Last edited" extras on the Role page were removed; role titles need not be unique and the candidate count includes every stored candidate (D-47); plain `useEffect` loaders for data fetching (D-49); new design tokens only in the app, not in the design tokens file; the Delete dialog for 0 candidates now says "No candidates have applied to this role." because S2-B10 requires the count to be stated
- **Result:** commits `14e4754` (design), `c356994` (Stage A), `0bd513e` (Stage B). Spec 2 is at v1.5. 21 of 29 Spec 2 criteria are ticked. The rest need Spec 3 (candidates and the closed page) or Spec 5
- **Lesson:** Real data cannot produce every state (a Full role, a role with 38 candidates), so the smoke test used a mocked API for those and said which states were real and which mocked. A short list of steps I run by hand on my own account still found nothing the tests had missed, but it is the only check that uses real credentials

### Day 10: Spec 3 design, the public application page (2026-10-20)
- **Tool:** Claude chat, Claude Design
- **Goal:** the public page `/apply/[token]` (S3-AC18, S3-AC25, S3-AC26), and a help line under the Description field of the Role form
- **Prompt:** "Spec 3 design" (Claude Design; not archived word for word, see the follow-ups), "Role form, Description help line" and "accented letters in names" (see the archive)
- **AI produced:** The Public Application Form and Screens files: every state (loading, form, errors, rate limited, success, closed), the copy table, the assumptions, then a second round that improved the part showing the role's information (title block, "About this role", plain-text description with paragraphs and bullets, "Apply now" on narrow screens, a very long description with a sticky form)
- **I checked:** The zip file by file: only two new files were copied (the zip also held older files that would have overwritten fixed ones); no old `/r/` link, no raw colors, the refinement items present; the design against the spec (S3-AC24 says "José" is accepted, but the design's name check refused accented letters)
- **I changed or rejected:** The name rule in the design was wrong, so Claude Design was asked to fix it; the description formatting rules were recorded as D-50 so the Role form hint, the public page and the tests use one rule
- **Result:** commits `e77a885` (delete-dialog line in the design files) and `9c02a15` (Spec 3 design and the hint line); the name-rule correction is still to be copied into the repository
- **Lesson:** When one screen shows text typed on another (the role description), write the rule once in the spec and a decision, before designing either screen

### Day 10: Spec 2 follow-up, the Description hint, specs v1.6 (2026-10-20)
- **Tool:** Claude chat, Claude Code
- **Goal:** S2-B17, S2-AC30, S3-B11, S3-B12, D-50
- **Prompt:** "Spec 2 follow-up, version 1.6" (see the archive)
- **AI produced:** The new spec items, D-50, the hint line under the Description field (with its `aria-describedby`), 4 new tests (298 in total), clean lint and build
- **I checked:** Its plan before saying yes; the six files with `git status` before the commit
- **I changed or rejected:** Claude Code asked for the Day number and a Trade-off sentence; it also noted that the code uses a different color variable for helper text than the design, and kept the code's, which is correct because the other helpers already use it
- **Result:** commit `f35b4b4`. Spec at v1.6

### Day 10: Spec 3, Stage A, the backend (2026-10-20)
- **Tool:** Claude chat, Claude Code
- **Goal:** S3-B1 to S3-B9, S3-E1 to S3-E26, and the parts of Spec 2 that needed candidates (S2-AC12, AC13, AC15, AC29)
- **Prompt:** "Spec 3 Stage A" and "Stage A, my decisions after the plan" (see the archive)
- **AI produced:** Migration 0002 (candidates, file_cleanup), PDF checks in a child process that is killed on timeout, a local English check, private CV storage through plain HTTP calls, the cleaner for orphan files, an in-memory rate limiter, the two public endpoints, 82 new tests (207 in total), and a real check on the development project
- **I checked:** Its plan stopped on two contradictions in my own documents, which I decided; the list of ticked and unticked criteria; `git status` before the commit
- **I changed or rejected:** A failure of the language detector gives the generic error, never the English-only message (S3-E26, D-51); the name rule is strict and HTML in a name is rejected, so S3-AC17 was corrected (D-51); pymupdf 2.0 was not taken, one day after its release; four criteria that need Spec 4 (a delete action for candidates) stay unticked
- **Result:** commit `5587376`. Spec at v1.7
- **Lesson:** The AI found two contradictions between my brief and my own documents before writing any code. The full test suite now takes about 20 minutes because every test goes through the network to the database: a fast and a slow group are needed

### Day 10: Spec 3, Stage B, the frontend (2026-10-20)
- **Tool:** Claude chat, Claude Code
- **Goal:** the public page built from the design, with the rules of S3-B11 and S3-B12, and S3-AC2, AC9, AC17, AC18, AC24 to AC28
- **Prompt:** "Spec 3 Stage B" and "Stage B, my decisions after the plan" (see the archive)
- **AI produced:** The route outside the sign-in guard, the form, the description renderer that uses only text nodes, the error mapping, 90 new tests (388 in total), four new app-only tokens, and a smoke test in a real browser at 1280, 834 and 390 with generated PDFs
- **I checked:** Its plan and three disagreements; then I ran its manual list myself with fake test PDFs I had generated (English, Arabic, over 5 MB, a text file named .pdf): all steps passed, and a screen reader (Narrator) read every field and error. The phone test waits until the app is deployed
- **I changed or rejected:** The spec decides where the design differs (a bullet line must start with "- ", no leading spaces; the email shape follows the backend); a state the spec did not define (the role information failing to load) was added to the spec (v1.8); my instruction that the honeypot is always sent empty was wrong, and Claude Code kept the real value so a bot that fills it is caught
- **Result:** commit `89a026c`. Spec at v1.8. Not ticked: S3-AC12, AC16 and the display part of AC17 (they need Spec 4), S3-B10, S3-E17, S3-E18 (Spec 5)
- **Lesson:** A successful submission took about 21 seconds from my machine, against the 5-second target (NFR-7). The cause looks like network round trips to the remote database, so it must be measured on Render


---

## Corrections

Things the AI got wrong, or where I overruled it. One row each. Category: `spec mismatch`, `wrong fact`, `over-engineering`, `security`, `process`, `design`, `my own mistake`.

| Day | Tool | What went wrong | Category | How it was found | Fix |
|---|---|---|---|---|---|
| 4 | Chat | A wrong requirement ID was cited as the reason for a migrations rule | spec mismatch | Review of all documents | Replaced with "Architecture rule" |
| 4 | Chat | The architecture used columns where decision D-09 said JSONB | spec mismatch | Cross-document review | Aligned the architecture with D-09 |
| 4 | Chat | A helper table (`file_cleanup`) had no owner in the structure | spec mismatch | I asked to explain a change | Owner added: `core/file_cleanup.py` |
| 4 | Chat | First model price figures came from a third-party article (official page was down) | wrong fact | The assistant disclosed it; I asked for verification | Checked the official model page |
| 4 | Chat | Day 4 checklist: no screens list and no user flows | spec mismatch | I asked for the checklist review | Added sections 11 to 13 |
| 5 | Chat (my prompt) | Prompt said "no `src/` folder" but the architecture says `src/` | my own mistake | Claude Code compared with the document | Followed the document |
| 5 | Claude Code | A generated `frontend/.gitignore` would hide `.env.example` | process | Claude Code noticed | Not copied; root `.gitignore` used |
| 5 | Me | Ran `git add .` from `docs/`, so only one file was committed | my own mistake | Checked GitHub | Re-ran from the repository root |
| 6 | Chat | `CLAUDE.md` said "commit after each step" and "do not commit unless asked" | spec mismatch | Re-read before sending | Kept only "commit only when asked" |
| 6 | Claude Design | Claimed "no new colors or fonts", but four raw colors and one font were used | design | I searched the file | Mapped to tokens, font dropped |
| 6 | Claude Design | "Maximum reached" text told the user to disable a role; disabling does not free a slot | spec mismatch | Claude Code compared with S2-B3 | New text: delete a role |
| 6 | Claude Design | "90% full" rule instead of the spec's remaining-count rule | spec mismatch | Claude Code compared with the spec | Added `ROLE_NEARLY_FULL_REMAINING` and S2-AC27 |
| 6 | Claude Code | Stopped the dev server with `taskkill /IM node.exe`, which kills every Node process | process | Its own report | New rule in `CLAUDE.md` |
| 6 | Claude Code | Date month names depended on the browser language ("Sept") | spec mismatch | Its report, then I checked NFR-2 | Fixed month list |
| 7 | Chat | The `.gitignore` I wrote used `/coverage` and `/build`, which match only the repository root, so `frontend/coverage/` and `frontend/build/` were not ignored | wrong fact | Claude Code audit, checked with `git check-ignore` | Changed to `coverage/` and `build/`; added `dist/` and `.eslintcache` |
| 7 | Claude Code | Mock user email `amara.osei@northwind.studio` looked like a real person's address | security | Claude Code audit | Replaced with `recruiter@example.com` (reserved domain) |
| 7 | Claude Code | The mock email comment cited S1-B4, which is about the session persisting, not about showing an email | spec mismatch | Claude Code audit | Comment now says the email display comes from the dashboard design |
| 7 | Claude Design | `docs/design/readme.md` examples said "Upload CVs" (recruiters do not upload, D-07) and "10 MB" (the limit is 5 MB) | spec mismatch | Claude Code audit | Changed to "Create role" and "5 MB" |
| 7 | Chat | `architecture.md` section 10 lagged behind the code (`styles/`, the full docs list, "written later" notes) | spec mismatch | Claude Code audit | Updated section 10 (version 1.5) |
| 7 | Chat | `case-study.md` still said "D-14 if adopted" although D-14 is decided | process | Claude Code audit | Fixed lines 9 and 53 |
| 8 | Chat | My Spec 1 prompt used `/sign-up` but `architecture.md` section 11 says `/signup` | spec mismatch | I re-checked the routes against section 11 | Prompt corrected to `/signup` |
| 8 | Chat | The Stage A prompt told Claude Code to read the Login design in `docs/design/`, which did not exist yet | process | Re-read before sending | Sentence removed for Stage A; the screens were designed first, then built in Stage B |
| 8 | Claude Design | The Login and Sign up design centered the card with `justify-content: center` plus `overflow: auto`, which cuts off the top on short screens; it also used raw values and a sample email that looks like a real person's | design | My review of the design file | Safe centering; each missing token added or rejected (D-45); sample replaced by `recruiter@example.com` |
| 8 | Claude Design | Re-downloading the design zip overwrote two Day 7 fixes: `readme.md` came back with "Upload CVs" and "10 MB", and `--tl-dur-shimmer` was missing from the tokens file while `motion.css` still uses it. Two stale files (old tokens without the `--tl-` prefix, `fonts.css`) came with it | process | `git diff` before committing | Both files restored with `git restore`; the stale files and an empty `Canvas.dc.html` were not committed; Claude Design asked to fix its own copy |
| 8 | Claude Code | The `?next=` check accepted a path with a tab after the first slash. Browsers drop the tab, so it becomes `//evil.example` and the user would be sent to another site (open redirect). Its tests covered only the common cases | security | I read `redirects.ts` myself | Control characters and whitespace are rejected and the parsed origin is checked, with tests (`fe291b8`) |
| 8 | Chat | I approved "clock leeway 0" for all token time checks. It applied to `iat` too, so a token used right after sign-in was rejected as "issued in the future": my PC's clock was about 4 s behind Supabase. All tests passed because they use one local clock | my own mistake | A real token checked against `/me` gave 401 straight after sign-up and 200 after 6 s | `iat` is no longer checked; `exp`, `iss`, `aud`, `sub` stay strict; a test with `iat` 60 s in the future; D-44 and architecture 1.8 (`2c237e5`, `0d51259`) |
| 8 | Chat | My Spec 1 had only a minimum length for passwords, so "12345678" was accepted. My earlier Check A tested only the length, so it could not show the gap | my own mistake | I typed an 8-digit password by hand and Sign up accepted it | D-46 and Spec 1 v1.2 and v1.3: length plus four character classes, enforced by Supabase Auth and by the form (`4e73ba6`) |
| 8 | Chat | The first S1-E17 example (36 "é" and nothing else is 72 bytes, accepted) fails the character rules before the length limit matters | spec mismatch | My review of `specs.md` | Example changed to "Aa1!" plus 34 "é" (72 bytes, accepted) and plus 35 "é" (74 bytes, rejected) |
| 8 | Chat | The spec's field error was a long sentence and said "digit"; the design said "Password must meet all the requirements below." and "number" | spec mismatch | I compared the design screenshots and files with the spec before committing | The design wording wins; the long sentence stays only as the hidden description for screen readers |
| 8 | Chat | I told Claude Code to write in S1-E20 that the checklist shows every line as met, but the same spec clears the password after `weak_password` (S1-E7), so every line is not met | my own mistake | Claude Code stopped and asked which behavior to build | The password is cleared and the checklist shows every line not met; S1-E20 corrected |
| 8 | Chat | I wrote that `validation_failed` goes to the unexpected-error state, but Stage B maps it to the email field, because Supabase also uses that code for a badly formatted email | wrong fact | Claude Code asked | Email mapping kept; the code is never mapped to "Password is too long." |
| 8 | Claude Code | Its check plan split the 32 symbols over three throwaway users, which cannot prove each symbol, and it planned to read my dashboard's rate limit, which it cannot see | process | My review of its plan | The checks use the email of an existing account, so no user is created (44 requests, one every 15 s, stop on 429), after two control calls prove the order of Supabase's checks |
| 9 | Claude Design | The public link was shown as `https://apply.talentlens.example/r/<token>`, but `architecture.md` section 11 says the public page is `/apply/[token]` on the app's own domain | spec mismatch | I checked the routes against section 11 | Design changed to `/apply/{token}`; the older export `Role Screens.dc.html` still had `/r/`, so it was not copied into the repo |
| 9 | Claude Design | The Role page counter showed "N left" and the page showed a "Last edited" line. "N left" is defined only for dashboard rows (S2-B1, S2-AC27), and the spec has no "last edited" data | spec mismatch | My review of the screens | Both removed ("Created" only) |
| 9 | Claude Design | The "Link copied" toast told the user where to share the link, which does not fit the toast wording rule (D-15) | design | My review | Neutral text: "The link is on your clipboard." |
| 9 | Claude Design | The Regenerate dialog described only one case, but applications can be on or off when the link is regenerated | spec mismatch | My review against S2-B8 | Both cases are stated: "Applications stay turned on / off. Regenerating doesn't change this setting." |
| 9 | Chat | My instruction for the 0-candidate Delete dialog left the evaluations and CV files lines in the list, although none can exist | my own mistake | Claude Design asked | Both lines removed for 0 candidates |
| 9 | Claude Design | The 0-candidate Delete dialog did not state the candidate count, but S2-B10 asks the confirmation to state how many candidates will be deleted | spec mismatch | I read the dialog on screen during my manual check | One line added: "No candidates have applied to this role." The design files still need the same text |
| 9 | Chat | I proposed a second free Supabase project for tests. The free plan has two projects, and the second is needed for production | my own mistake | I asked why tests could not use the existing project | The existing project is the development project and runs the tests (D-48); production gets the second project at deployment |
| 9 | Chat | I proposed that tests reset the tables on each run, which would delete roles I create by hand | over-engineering | I asked why anything must be deleted each time | Each test uses random fake user ids and deletes only its own rows; a guard refuses to run unless `APP_ENV=development` |
| 9 | Claude Design | Role page and form text and states followed "Full means N = max", but the spec says Full is N >= max because the maximum can be lowered below the count | spec mismatch | Claude Code compared with S2-B9 and S2-E12 | The spec wins in the code and the status texts |
| 9 | Claude Code | Two edits saved at the same moment gave 404 instead of 409: the save that waited for the lock re-read its join to the current version and found no row | spec mismatch | A concurrency test | The role row is locked first, then the version is read; 409 as S2-B12 says |
| 9 | Claude Code | The smoke test found that the Delete dialog's grey overlay covered only the content area, the Role page was 1120 px wide instead of 1200 px, "Minimum experience" wrapped onto two lines, and a new custom criterion did not receive focus | design | The browser smoke test and the component tests | All four fixed; the label column is now 136 px (approved) |
| 9 | Claude Code | To check that the two servers pointed at each other it parsed `backend/.env` and printed true or false for one variable, which my rule forbids | security | Its own disclosure | No value was shown; the rule was repeated in the next prompt |
| 9 | Me | I called Claude Code's browser check a "manual check". Claude Code can open a real browser, look at the screens and compare them with the design, which is a different check from the one I do with my own account | process | I pointed out the difference | Both are done: a visual smoke test with one throwaway user, and a manual list for me |
| 10 | Claude Design | The public page prototype refused accented letters in names ("José" would fail), but S3-AC24 and S3-E13 accept them | spec mismatch | Claude Code's plan for the backend rules, then my comparison with the spec | The spec wins in the code; Claude Design was asked to correct both files; the corrected files still need copying into the repository |
| 10 | Chat | My Stage A brief said a language-detector error gives the English-only message, but D-34 and `architecture.md` section 7 say it gives the generic error. It also said the name rule allows only Latin letters, which contradicts S3-AC17 ("a name containing HTML is stored as given") | spec mismatch | Claude Code stopped and asked before coding | D-34 followed (S3-E26 added); strict name rule, S3-AC17 corrected (D-51) |
| 10 | Chat | I swapped the labels of the two `TODO` markers left by Spec 2 (the candidate count and the file cleanup) | my own mistake | Claude Code's plan | It replaced both; nothing else changed |
| 10 | Chat | I told Claude Code the honeypot field must always be sent empty. That would let a bot that fills the field pass as a person | my own mistake | Claude Code's report | The real value of the hidden field is sent; the server treats a filled one as a bot |
| 10 | Claude Code | The real-environment check used the Supabase service key and the database connection through the settings loader, and deleted the role through a service function instead of over HTTP, which my rules did not allow. No value was printed | security | Its own report | Rule repeated in the next prompt: those scripts never use the secret key or DATABASE_URL |
| 10 | Claude Code | The rate limiter does not count an attempt that it refuses itself, while S3-B1 says every attempt counts. It changed the wording in `architecture.md` section 9 | spec mismatch | Its report | Accepted: an IP is blocked for an hour after its last counted attempt; the wording in section 9 matches the code |
| 10 | Claude Design | The design has no state for the role information failing to load, and its prototype treats a bullet line with leading spaces as a bullet, while S3-B11 says the line must start with "- " | spec mismatch | Claude Code's plan for Stage B | The spec decides; the new state was added to Spec 3 (v1.8); the design still has no frame for it |

---

## Prompt patterns that worked

- **Restate and wait.** "Restate the task in a few lines and wait for my yes before changing anything." It surfaces wrong assumptions before any file is changed.
- **Stop on contradiction.** "If documents disagree, stop and report it." Claude Code stopped twice on real contradictions (token files, `src/` folder).
- **Report what is not covered.** Every task ends with: covered IDs, uncovered IDs, assumptions, and what could not be checked.
- **One spec per session.** Small, scoped tasks, and no new libraries without a yes.
- **Check what the AI claims.** "No new colors" and "all checks done" were not fully true. Searching the files took two minutes.
- **Real-environment checks with throwaway scripts.** "Create one throwaway user, print only status codes and true or false, never a key or token, delete the script." It found the clock bug that 55 automated tests could not.
- **Read the security code yourself.** Reading one short file (`redirects.ts`) found an open redirect that a passing test suite did not.
- **Prove a rule on the real server without creating data.** "Use an existing account's email. Supabase checks the password before it looks up the email, so a valid password answers `user_already_exists` and an invalid one `weak_password`. Run two control calls first." 44 calls, one symbol at a time, no users.
- **Compare the design with the spec before committing it.** `git grep` showed that the design and the spec disagreed on wording ("number" and "digit", the field error) and showed that the hidden screen-reader description exists.
- **Check the real library, not only raw HTTP.** The 44 checks used raw requests, so one more throwaway call through the installed `supabase-js` proved that `weak_password` reaches the form's error mapping.
- **Tests that never wipe data.** "Each test creates its own rows under random fake user ids and deletes only those." The suite can run against the development database while my own roles stay untouched, and a guard (`APP_ENV=development`) stops it from running anywhere else.
- **Say which states were real and which were mocked.** A browser smoke test with a throwaway user covers real data; states that real data cannot produce yet (a Full role, 38 candidates) use a mocked API, and the report names each one.
- **Give the AI a real-browser look at its own screens.** A visual smoke test at 1280, 834 and 390 found four layout and focus bugs that 294 component tests passed over.
- **Read the dialog on screen.** I read the Delete dialog by hand and saw that it did not state the candidate count, which the spec requires.
- **Let the AI list contradictions before it codes.** "If documents disagree, stop and report it." Claude Code stopped on two contradictions in my own brief (detector failure message, the name rule against S3-AC17) that I would not have seen in its code.
- **Make test files for the manual check.** I generated fake files (an English PDF, an Arabic PDF, a PDF over 5 MB, a text file named .pdf) so the manual list could be run without using real CVs.
- **Ask what a real-environment check could not prove.** The report said the first run of the check stopped and which part was done with a second script, and which line of output was lost. That made the ticks honest.

## Rejected or postponed AI suggestions

| Day | Suggestion | Decision | Why |
|---|---|---|---|
| 4 | Database-backed rate limiter | Rejected (in-memory kept, D-37) | Simpler for V1; weaknesses documented |
| 4 | SQLAlchemy Core only | Rejected (ORM plus explicit SQL, D-39) | Easier for me to maintain |
| 6 | Burgundy accent | Rejected | Reads as a warning |
| 6 | Dark theme | Postponed | Doubles design and test work |
| 7 | Lint rule that blocks imports between features | Postponed until the second feature exists | One feature only; a rule with nothing to check is dead config |
| 7 | Rename design files that have spaces in their names | Rejected | They are the design tool's export names, and other files refer to them |
| 7 | Replace the default favicon | Postponed | No logo yet; a brand decision, not cleanup |
| 8 | Move the Supabase project to a closer region | Rejected for now | Free plan and the project already exists; the Render region will be chosen to match, latency to verify |
| 8 | `@supabase/ssr` and a form library | Rejected (D-45) | The session lives in the browser (D-40) and each form has two fields |
| 8 | Vitest 5 | Postponed | It needs `@types/node` 22 and the project pins 20; Vitest 4 works with both |
| 8 | A setting for clock leeway on token checks | Rejected | Not checking `iat` is simpler; `exp` stays strict with no leeway |
| 8 | Turn the Supabase Data API off completely | Postponed | Optional hardening; new tables are not exposed and RLS is on |
| 8 | Disable the Sign up button until the password is valid | Rejected | The user would not learn why, and a screen reader user would get no message. The button stays enabled; the form shows the checklist and the error after a failed submit (S1-B11) |
| 8 | A common-password list, and Supabase's leaked-password check | Rejected for V1 (D-46) | A list is one more thing to maintain in the browser and Supabase cannot enforce it; the leaked-password check needs the Pro plan |
| 8 | Three throwaway users to test the 32 symbols | Rejected | An existing account's email proves each symbol and creates no user |
| 9 | A second Supabase project, a local PostgreSQL, or a bundled Postgres for the tests | Rejected (D-48) | The free plan has two projects and the second is for production; the development project runs the tests with their own fake users |
| 9 | Tests that reset the tables on every run | Rejected | They would delete the roles I create by hand; each test removes only its own rows |
| 9 | Turning the statement cache on for the database connection (about 3 times faster tests) | Postponed | It breaks if the URL ever switches to the transaction pooler; the pooler mode is chosen when the production project is created |
| 9 | Role titles must be unique per recruiter | Rejected (D-47, S2-E6) | The spec allows two roles with the same title |
| 9 | End-to-end tests of whole flows | Postponed | Useful before delivery; unit, component and smoke tests cover Spec 2 |
| 10 | A detector error gives the English-only message | Rejected (D-51, S3-E26) | A crash is not the same as "this CV is not English"; it gives the generic error and never accepts |
| 10 | Markdown rendering for the role description | Rejected (D-50) | It adds an XSS risk and a dependency; three plain rules are enough for V1 |
| 10 | Relax the name rule to "letters only" like the role text | Rejected (D-51) | The spec's table is stricter for names, and HTML in a name has no use |
| 10 | Starlette's `UploadFile` for the CV upload | Rejected by Claude Code | It writes files over 1 MB to disk, which breaks "never on disk"; a streaming parser in memory is used |
| 10 | pymupdf 2.0 | Postponed | Released one day earlier as a new major version; 1.28.2 is used |
| 10 | Lingua's low-accuracy mode | Postponed (note only) | Measured memory is small; kept as a fallback if Render's 512 MB is too tight |
| 10 | A phone test on a real device now | Postponed to the deployment | The app only runs on my computer; the 390 px browser view was checked instead |
| 10 | Splitting the backend tests into a fast and a slow group | Postponed | Needed (the suite takes about 20 minutes), but it is a separate small task after Spec 3 |

## Open questions and follow-ups

- Frontend libraries: all decided (forms and tests in D-45, data fetching in D-49)
- Items to verify when the services are set up: `architecture.md`, last section (among them the Render region next to Supabase in Sydney, the Supabase pooler mode for production, and the production deployment steps in item 15)
- Fill in Days 1 and 2
- Add to the prompt archive the verbatim Spec 1 prompt and my nine answers to Claude Code's Stage A plan (the later prompts are archived below)
- Uvicorn's access log: done in Spec 3 (turned off in code and with `--no-access-log` in the start command)
- Not done yet: turning the Supabase Data API off completely, and a review of the Auth rate-limit settings
- Check the Sign up checklist with a screen reader (the automated tests cover the logic only)
- Delete the test accounts in the Supabase dashboard when they are no longer needed, including the smoke-test user of Day 9 (`tl-smoke-c1c4bd83@example.com`) if it is not deleted yet
- Criteria still open after Spec 3: S2-AC8 and S2-AC18 (evaluations, Spec 5); S2-AC16, S2-AC17 and S3-AC12 (they need the candidate delete action of Spec 4); S3-AC16 (another recruiter) and the display part of S3-AC17 (Spec 4); S3-B10, S3-E17, S3-E18 (Spec 5); S1-AC10 (candidate and file parts) and S1-AC13 (a signed-in user's token)
- Copy the two corrected Claude Design files (name rule: accented letters) into `docs/design` and commit them
- Ask Claude Design for a frame of the state "the role information could not be loaded" and to change its prototype so a bullet line must start with "- " or "• " with no leading spaces (S3-B11)
- Add to the prompt archive the verbatim Claude Design prompts for Spec 3 (the first design prompt and the refinement round); only the two small ones are archived below
- Measure the speed of an application and of loading the role on Render (NFR-7: 5 seconds); from my machine a submission took about 21 seconds. Check on Render too: the forwarded IP header (item 9), the memory use of lingua and PyMuPDF (item 6), and the real phone test of the public page
- Split the backend tests into a fast group and a slow group (the full suite takes about 20 minutes)
- Add to the prompt archive the verbatim Claude Design prompts for Spec 2 (the first design prompt and the eight revisions); only the Claude Code prompts and the link fix are archived below
- Known limit: the leave-without-saving dialog cannot catch the browser Back button (S2-E21 is partly covered)
- Check the Role form and the dialogs with a screen reader (the tests cover ARIA attributes and live regions only). The public application page was checked with Narrator on 2026-10-20
- Case study (Day 27): use the Corrections table as its "human corrections" section

---

## Prompt archive

Full text of the prompts, kept as written. Entries above refer to them by name.

````text
initialize front end APP prompt:

Task: initialize the frontend app only. Nothing else.

First read CLAUDE.md, then docs/architecture.md section 10 (frontend structure and the "Frontend" rules). Then restate in 3 to 5 lines what you are going to do, and wait for my "yes" before running anything.

What to do:
1. Create a Next.js app in the existing `frontend/` folder: App Router, TypeScript, ESLint. No `src/` folder (the structure in section 10 puts `app/`, `features/`, `components/`, `lib/` at the frontend root; if section 10 says otherwise, follow section 10 and tell me). Use npm.
2. Do NOT add any UI, styling, data-fetching, form, or test library. Those are still open decisions. Tailwind: do not enable it unless section 10 says so; if you are unsure, ask me.
3. Keep the default home page as it is. Do not create `features/`, `components/`, `lib/`, or route groups yet. 
4. Make sure `frontend/.env.example` stays as I provided it (do not overwrite it) and that `.env*` files are ignored by git, except `.env.example`.
5. Remove only the clearly unneeded boilerplate if there is any (for example a duplicate .gitignore inside frontend/ that conflicts with the root one). Tell me what you removed.

Verify:
- `npm run lint` passes.
- `npm run build` passes.
- `npm run dev` starts, and http://localhost:3000 returns the default page (check with curl, then stop the server).

Do not commit. At the end, report: the exact commands you ran, the list of files created at the top level of frontend/, the versions of Next.js, React, and Node, and anything that surprised you.




Initialize back-end app prompt:
Task: initialize the backend app only. Nothing else.

First read CLAUDE.md, then docs/architecture.md section 10 (Backend tree, Rules, Tests) and section 3 (hosting: Render free, single process). Then restate in 4 to 6 lines what you are going to do, list anything you are unsure about, and wait for my "yes" before running anything. If section 10 and this prompt disagree, follow section 10 and tell me.

What to do (in the existing `backend/` folder):
1. Check which Python is installed and tell me the version. Create a virtual environment in `backend/.venv` (it must stay git-ignored).
2. Create `backend/pyproject.toml` (dependencies and tool settings, as section 10 says). Use plain pip with the venv. Do not introduce uv, poetry, or another package manager without asking me.
3. Install only: `fastapi` and `uvicorn[standard]` as runtime dependencies. For development, propose `pytest` and `httpx` (for testing through an async HTTP client, as section 10 says) and a linter/formatter (for example `ruff`). List them in your plan and wait for my answer. Do not install anything else (no SQLAlchemy, asyncpg, alembic, openai, pymupdf, lingua, supabase). Those come with their own specs.
4. Create only these files: `backend/app/__init__.py` and `backend/app/main.py`. `main.py` creates the FastAPI app and has one endpoint, `GET /health`, returning `{"status": "ok"}`. No worker loop, no settings, no routers, no CORS yet.
5. Add one test, `backend/tests/test_health.py`, that calls `/health` through an async HTTP client and checks the response. Do not create the feature folders, `core/`, `integrations/`, or `migrations/`. That is the Day 6 scaffold.
6. Leave `backend/.env.example` exactly as it is. Do not create a real `.env`.
7. Pin versions the normal way for the project (lower bound or exact, tell me which you chose and why). Tell me how to recreate the environment from scratch (the exact commands).

Verify:
- The test passes.
- The linter passes (if we chose one).
- `uvicorn app.main:app --reload` started from `backend/` serves `GET http://localhost:8000/health` (check with curl, then stop the server and confirm the port is free).
- `git status` shows no `.venv`, no `.env`, no `__pycache__`, and `git check-ignore -v` confirms `.venv/`, `.env`, `__pycache__/` are ignored while `backend/.env.example` is not.

Do not commit. At the end report: the exact commands you ran, the files created, the Python version and the versions of the packages you installed, and anything that surprised you (for example anything a tool created that I did not ask for).













Day 6: 
create  design  System prompt:

Create the DESIGN SYSTEM for "TalentLens", an AI candidate evaluation workspace used by recruiters. English-only, left-to-right, desktop-first (the public application page must also work well on mobile). This is a work tool that recruiters use for hours, so it must feel calm, refined, and trustworthy, with a quiet luxury character. Not flashy, not a generic SaaS template.

DIRECTION: "Ivory & Emerald", editorial. Warm ivory canvas, deep ink text, one deep emerald accent, and a small touch of brass used sparingly (thin rules, small details). Generous whitespace, low density, clear hierarchy. Thin borders and very soft shadows. No glassmorphism, no gradients on surfaces, no heavy shadows, no neon, no large rounded "bubble" shapes, no stock illustrations.

COLOR TOKENS (starting values, you may adjust a little if contrast requires it):
- canvas #FAF7F2; surface #FFFFFF; surface-alt #F3EEE5; border #E4DDD0
- ink #1C1B19; ink-muted #5F5A52
- accent (emerald) #0F5A46; accent-hover #0B4636; accent-tint #E3F0EA
- brass #A8843A (decoration only: rules, small marks; never for text); brass-text #7A5C1E; brass-tint #F4EBD6
- error #A63A2B (errors only); error-tint a light version
- stone tint #ECE8E0 for neutral labels
Provide focus ring style (visible, accent-based), disabled and hover states. All text must meet WCAG AA contrast. Never use color alone to carry meaning.

SEMANTIC USE:
- Fit labels, each with text AND an icon: "Strong match" (emerald tint, emerald text), "Possible match" (brass tint, brass-text), "Weak match" (stone neutral). No red for Weak. Red is only for errors.
- Candidate status labels: Processing (with subtle progress animation), Evaluated, Failed (error tone), Applications open / disabled / full for roles.

TYPOGRAPHY:
- Headings: an elegant serif from Google Fonts (suggest Fraunces or Cormorant Garamond; choose one and justify).
- Body and UI: a clean sans from Google Fonts (suggest Inter or Source Sans 3).
- Numbers in tables and scores: tabular figures.
- Provide a type scale (display, h1 to h4, body, small, caption, overline) with sizes, weights, line heights, and letter spacing.

LAYOUT TOKENS: an 8px spacing scale, content max widths, a restrained radius scale (small radii, around 6 to 10px, no pill buttons except for labels), a 3-level elevation scale with very soft shadows, and a responsive grid.

MOTION (important, the app should feel smooth and polished, but never slow):
- Define motion tokens: durations (press 90ms, hover and micro 180ms, dropdown 200ms, dialog and page 280ms, success 600ms) and easings (standard ease-out cubic-bezier(0.16, 1, 0.3, 1); snappy cubic-bezier(0.4, 0, 0.2, 1)). No bouncy or overshooting springs except an optional very subtle one for success confirmation.
- Animate only transform and opacity (no width, height, margin, or top/left animations).
- Specify: button hover/press, card and row hover lift (1 to 2px with soft shadow), dialog enter/exit (fade plus 8px rise), dropdowns, page-load staggered fade-in for lists (30 to 40ms stagger, capped), the "Processing" status pulse, a skeleton shimmer for loading, a score count-up when an evaluation result appears, tab/selection indicators that slide, and toasts.
- Respect prefers-reduced-motion: replace movement with instant or opacity-only changes.
- Motion must explain system state or give feedback. No decorative looping animations.

COMPONENTS to design, each with all states (default, hover, focus, active, disabled, loading, error where relevant):
- Page layout (app shell with a quiet top bar or slim sidebar, page header with title and actions)
- Button (primary, secondary, quiet/text, destructive; sizes; loading)
- Form field (text input, textarea, number, checkbox, file upload with PDF drop zone; label, helper, error)
- Tag/chip list editor (for required skills, preferred skills, custom criteria)
- Dialog (confirm, destructive confirm) with focus trap
- State blocks: loading skeleton, empty state, error state
- Pagination; filter and sort bar
- Data table (candidate list: name, status, score, fit label, years, date) with selectable rows and a sticky header
- Status label; fit label
- Criteria view (read-only list of the criteria of one version)
- Evaluation result (score shown prominently with a refined ring or bar, summary, strengths, gaps, interview focus)
- Comparison view (2 to 4 candidates side by side)
- Plain-text display (for extracted CV text, readable, with a calm monospace or serif-sans treatment)
- Toast

DELIVERABLE: a design system page showing color tokens, typography scale, spacing, radius, elevation, motion tokens (with small live demos), and every component with its states. Light theme only. Also give the tokens in a form I can copy into code (CSS custom properties). Keep everything in English.



roles design bage prompt and layout:







# scaffold the frontend structure, the app shell, and the Roles dashboard screen as a static screen with mock data:


Task (Day 6, frontend only): scaffold the frontend structure, the app shell, and the Roles dashboard screen as a static screen with mock data. No backend, no API calls, no auth.

First read CLAUDE.md, then v1-scope.md, specs.md, decisions.md, and architecture.md (especially section 10 frontend structure, section 11 screen 5, section 13 components, D-40, D-42). Then read the design in docs/design/: open "Roles Dashboard.dc.html" and "TalentLens Design System.dc.html" and the tokens in docs/design/tokens/. The spec for this screen is Spec 2 (S2-B1, S2-AC9, S2-AC27, the "UI states" table, and S2-B3 for the maximum roles message). Then restate in 6 to 10 lines what you will build and which decisions you need from me, and wait for my "yes" before changing anything.

What to build:
1. Base folders from architecture.md section 10 inside frontend/src/: app/ with route groups (auth), (public), (recruiter); features/; components/; lib/api, lib/supabase, lib/constants.ts. Create only the folders and files this task needs. Empty folders are not needed; do not create placeholder files for features we are not building yet. Tell me what you left out.
2. Tokens: bring the design tokens into the app (one place, for example src/styles/tokens). Fonts: Cormorant Garamond (headings, 23px and up) and Source Sans 3 (body). Use Next.js's built-in font support if it fits; tell me how you did it. Do not hard-code any color, font, or duration. If the design shows a value that is not a token (I found raw values such as #C9C0B0, #D6CEBF, #E9DCB9, #EFEAE1 and an IBM Plex Mono toast font), do not copy it: map it to the nearest token or list it for me to decide.
3. App shell in (recruiter)/layout: the top bar from the design (wordmark, "Roles" with the sliding underline, the user's email on the right with a menu containing "Log out", sticky, mobile menu button). For now the email is mock data and "Log out" does nothing yet, marked clearly with a comment that names the spec ID of logout.
4. The Roles dashboard at /roles, using the components of the design: page header, roles list rows (title, created date, status label with icon and word, counter N / max with the slim bar, "N left" per ROLE_NEARLY_FULL_REMAINING), the "N of MAX_ROLES_PER_USER roles" meter, the "Create role" button (disabled with an explanation at the maximum). Shared pieces used by more than one feature go in components/; the roles-specific ones in features/roles/. Constants come from lib/constants.ts with the same names as the specs Constants table.
5. All five states: populated, loading (skeleton), empty, error (with "Try again"), maximum reached. Data comes from a clearly marked mock module that stands in for the API. For viewing the states during development only, a temporary query parameter (for example ?state=empty) is allowed; mark it as dev-only and temporary so it is removed when the real API is connected.
6. Motion exactly as D-42 and the design: only transform and opacity, the motion tokens, the staggered row entrance (capped), hover lift, skeleton shimmer, sliding nav indicator, and prefers-reduced-motion support.
7. Accessibility: keyboard navigation, visible focus ring, labels, semantic landmarks, the status never carried by color alone.

Constraints:
- Styling: use the CSS approach that needs no new library (for example CSS Modules with the tokens as CSS custom properties). The styling library is an open decision, so do not install one.
- Icons: the design uses Lucide. That is a new dependency. Propose lucide-react with one line of reason and the alternative, and wait for my answer before installing it.
- Do not add any other package. No test library yet (open decision); rely on type-check, lint, build, and manual checks.
- Do not build login, sign-up, route protection, or any real data fetching. Do not change the docs.
- English only. Follow section 5 "Code quality" of CLAUDE.md.

Verify: npm run lint and npm run build pass; npm run dev serves /roles; walk through all five states and the three widths (desktop 1280, tablet 834, mobile 390), the keyboard focus order, and reduced motion. If you cannot look at the page, say exactly what you could not check so I can check it myself.

Do not commit. Report: the files created, which spec IDs are covered (S2-B1, S2-AC9, S2-AC27, and the UI states), what you did not cover, the non-token values you found, the decisions I need to make, and anything that differs from the design.


Day 8: Spec 1 Stage B "continue" message:

Continue with Stage B (frontend). Stage A is accepted. My answers and decisions:

1. Open questions
   - Test library: approved. Vitest + React Testing Library + jsdom, devDependencies with exact pins. Use them for form validation, error mapping and the redirect logic.
   - @supabase/supabase-js only (not @supabase/ssr). No form library. Exact pins.
   - Routes are /login and /signup. signOut uses { scope: 'local' }.
   - I will add NEXT_PUBLIC_API_URL to frontend/.env.local myself. You add only the name (no value) to frontend/.env.example.
   - Apply EMAIL_MAX_LENGTH as a client-side limit on the email field (I have not verified that Supabase enforces 254).

2. Token decisions (my answers to the design's list of non-token values)
   - A literal 1px is allowed for borders and hairlines.
   - Add these tokens in BOTH docs/design/tokens/talentlens-tokens.css and src/styles/tokens.css: --tl-dur-spin: 900ms, --tl-control-h: 40px, --tl-control-h-lg: 48px. Before adding the control heights, check whether the existing Button and field components already define heights; reuse them if they do, and tell me.
   - For label and button font weight, use what the existing Button component already uses (no new token). Reuse the existing Button (primary and secondary) instead of restyling it.
   - Verify that every other var(--tl-*) the design uses exists in the token files (for example --tl-width-form, --tl-rise, --tl-focus-halo, --tl-focus-outline, --tl-focus-offset, --tl-border-control, --tl-ink-disabled, --tl-text-on-accent, --tl-body-lg-size, --tl-bp-lg, --tl-dur-dialog, --tl-dur-micro). List any that is missing and ask me; do not invent values.

3. Motion: the spinner rotation uses transform and is allowed, but under prefers-reduced-motion it must stop and still show a loading state (a static icon with the "Logging in" / "Signing up" label for screen readers). "Enter your password." is a field error for an empty password on Log in that the spec does not define: keep it and list it as an assumption.

4. Layout: do not copy the design's justify-content:center together with overflow:auto (it clips the top on short screens). Use safe vertical centering.

5. Icons: lucide-react (circle-alert, triangle-alert, clock, info, refresh-cw, loader-circle). Do not use the unpkg CDN from the design files.

6. Copy: use the copy table in "Auth Screens.dc.html". Do not copy the example email amara.osei@northwind.studio; use recruiter@example.com wherever an example is needed.

7. Accessibility: compute the WCAG AA contrast numbers for error text on the error tint, the "Log in" link inside the error banner, and the helper text, and report them to me before changing any color. Use role="status" for the notice and role="alert" for errors, aria-describedby for field errors, and move focus to the first invalid field after a failed submit.

8. S1-AC17: reuse the Roles dashboard empty state. Keep the Roles mock for Spec 2.

9. Rules: do not commit. Do not print, log or copy values from backend/.env or frontend/.env.local. When done, stop and report: files changed, tests, lint, build, covered and uncovered S1 IDs, assumptions, the doc diff separate from the code diff, and the exact steps for the checks I run myself (S1-AC1, S1-AC5, S1-AC16).




Day 8: follow-up after Stage B (redirect hardening and JWKS):

Context: Spec 1 Stage A is committed; Stage B (frontend) is done but not committed. Two small follow-ups before I commit. Do not commit.

1. Frontend, open redirect hardening in features/auth/redirects.ts (safeNextPath). A value such as "/\t/evil.example" (decoded from ?next=/%09/evil.example) passes the current checks, but browsers remove tabs and newlines when they parse a URL, so it becomes "//evil.example" and Next.js would navigate to another site. Reject any next that contains control characters (U+0000 to U+001F, U+007F) or whitespace. As a second check, parse it with new URL(next, "http://localhost") and accept it only if the origin stays "http://localhost", and return pathname + search + hash from the parsed URL instead of the raw string. Add tests for: /%09/evil.example, /%0a/evil.example, /%0d/evil.example, "/ /evil", //evil, /\evil, https://evil, javascript:alert(1), a normal /roles?state=populated (must pass), and /login and /signup (must go to the dashboard).

2. Backend, two small changes in core/auth.py, with tests:
   - In JwksCache._refresh_if_allowed: if a refresh succeeds but returns no usable ES256 keys while keys are already cached, keep the cached keys and log a warning (names only, no values), like a failed refresh. Keep the 503 only for "no key was ever cached".
   - In verify_access_token: also catch AttributeError when reading the sub claim, so a non-string sub gives the same 401.
   Update D-44 and architecture section 4 by one line only if the described behavior changes.

Run all tests, lint and build for both apps, and report.




Day 8: Spec 1 checks against the real project (throwaway scripts):

Run three Spec 1 checks against my real Supabase project and my running local backend (http://localhost:8000, already running in my terminal). Do not start another backend.

Rules:
- Use only frontend/.env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL). Do not read or open backend/.env. Do not use any secret key or DATABASE_URL.
- Write the check as a throwaway script in the OS temp folder, outside the repo, and delete it when done. Do not change or add any file in the repo. Do not commit.
- The script reads the values from the env file by itself. Never print, log, echo or copy any key, token, refresh token, password or URL value, not in the terminal, not in your reply. Print only status codes, error codes, and true/false results.
- Create at most one throwaway user, with the email <owner>+s1check@gmail.com and a random password generated inside the script (never printed). I will delete it in the dashboard afterwards. Do not use my existing users.

Check A (password minimum on Supabase, S1-AC4): sign up with a 7-character password using a different email, <owner>+short@gmail.com. Expect HTTP 422 with error code weak_password and no user created. Report the status and error code. If it returns 200, tell me immediately so I can delete that user.

Check B (real token against my backend, S1-AC15, S1-B9, NFR-18):
1. Create the throwaway user through the Supabase signup endpoint and keep its session in memory.
2. GET /me with that access token. Expect 200 and a body of exactly {"user_id": "<uuid>"}. Compare the user_id with the "sub" claim of the access token (decode the payload yourself) and report only true or false.
3. GET /me without a token. Expect 401 with the body {"error": {"code": "not_authenticated", ...}} and a WWW-Authenticate: Bearer header. Report status, code, and whether the header is present.
4. GET /me with the access token changed in its last character. Expect 401.
5. CORS: send a preflight (OPTIONS /me with Access-Control-Request-Method: GET and Access-Control-Request-Headers: authorization) with Origin: http://localhost:3000, and again with Origin: http://evil.example. Report whether Access-Control-Allow-Origin equals the origin, for each case (expected: yes for localhost:3000, no header for the evil origin).

Check C (logout and refresh token, S1-AC16, S1-B10): sign in again as the throwaway user, keep the refresh token in memory, call POST /auth/v1/logout?scope=local with its access token (this is what signOut({ scope: "local" }) does), then try to use the refresh token to get a new session. Expect HTTP 400 (for example refresh_token_not_found). Report the status and error code. A 200 means the check failed.

At the end, delete the script and report a table: check, expected, actual, pass or fail. Also list the exact emails of the users you created. Confirm that you printed no secret value.




Day 8: fix for the iat clock problem:

Decision: use your recommended option. Stop checking iat in the backend (PyJWT verify_iat False). Keep exp, iss, aud and sub strict, with no leeway. Do not add a leeway setting.

Order:
1. Before changing code, prove the cause. Create one more throwaway user with the email <owner>+s1check2@gmail.com (random password, never printed), wait 6 seconds, then GET /me with its access token. Expect 200 and a user_id equal to the sub. If it is still 401, change nothing: call verify_access_token from a script with the real JWKS and print only the exception class name, then report.
2. If the cause is confirmed, make the change in core/auth.py. Add a test that a token whose iat is 60 seconds in the future is accepted. The existing tests (expired token and the others) must stay green.
3. Update D-44 and architecture section 4: exp is checked with no leeway, and iat is not checked because the clocks of Supabase and the backend can differ by a few seconds. Add to the trade-off that a token issued "in the future" is accepted, which is not a security risk because exp still limits its life. Bump the architecture version.
4. Re-run Check B2 against the real project, with the same fresh user, immediately after sign up (no waiting). Expect 200 and a matching user_id.
Same rules as before: use only frontend/.env.local, print no secret value, delete the temporary scripts, do not commit. Report a short table and list the users you created.




Day 8: commit and push after the iat fix:

Good. Now:
1. Stop the backend you started (PID 17740) by PID only, and do not touch any other process.
2. Commit in two commits, without docs/ai-log.md:
   a. the code fix: backend/app/core/auth.py and backend/tests/core/test_auth.py, message "fix(auth): do not check iat, clocks can differ by seconds".
   b. the docs: docs/decisions.md and docs/architecture.md (version 1.8), message "docs: D-44 iat is not checked".
3. Run the full backend and frontend test, lint and build checks, confirm the working tree is clean except for docs/ai-log.md, then push main to origin and report the commit hashes.



Day 8: password rules, answers to Claude Code's documents plan:

Confirmed, with these changes. Update the documents only. Do not commit.

1. "Password is too long." on submit, not while typing: confirmed.
2. After a weak_password answer the form clears the password: confirmed.
3. Symbol line wording: use the design's wording, "One symbol (for example ! @ # $)", not "such as ! ? @ #". Update the spec text (S1-B12 and the UI states row) to match.

4. No request when the password is invalid. Make it explicit:
   a. S1-B11: on Sign up, if any password rule is unmet, the form does not call Supabase at all (no network request). It shows the field error, shows the checklist in the error tone, and moves focus to the password field. The Sign up button stays enabled (it is never disabled because of the password rules). Supabase's own check stays as the second line of defence for direct calls.
   b. S1-AC18: add "and no request is sent to Supabase" to the expectation.
   c. In the frontend plan, add the test: with a mocked Supabase client, submitting each invalid password (one missing type per case, 7 characters, 73 bytes) must leave signUp uncalled.

5. Change the throwaway plan for the positive checks. Splitting the 32 symbols across 3 users proves nothing about each symbol. Instead, test with the email of an EXISTING account and create no user: Supabase validates the password before it looks up the email, so a valid password should answer user_already_exists and an invalid one should answer weak_password (or validation_failed), and no user is created. First verify that order with two control calls: a known weak password (expect weak_password, not user_already_exists) and a known valid password (expect user_already_exists). If the order holds, test all 32 symbols one by one (each as the only symbol in an otherwise valid password), the negative cases, and the 72 and 73 byte cases the same way. If it does not hold, fall back to at most 3 users in total. Use the email of my existing test account: test1@gmail.com. Pace the requests and stop on a 429 (Supabase limits sign-up requests per IP), and say in the plan how many requests you will send.

Update the docs where these change them (the plan and, if mentioned, checklist item 3). Report only what you changed.




Day 8: password rules, review fixes to the documents:

Review of the three documents: approved, with these fixes. Documents only. Do not commit.

1. S1-E17: the example is wrong (36 "é" alone fails the lowercase, uppercase, digit and symbol rules before the limit matters). Use: "Aa1!" followed by 34 "é" is 72 bytes and is accepted; "Aa1!" followed by 35 "é" is 74 bytes and is rejected with "Password is too long." Check the same example anywhere else it appears (specs.md, architecture.md, D-46).

2. Field error wording: the design uses "Password must meet all the requirements below." Use this as the field error text in S1-B11, S1-AC18, S1-AC23, S1-E20 and the UI states table (replace the long sentence). Keep the long sentence "At least 8 characters, with a lowercase letter, an uppercase letter, a digit, and a symbol." only as the hidden description in S1-B13. In S1-E20 add one line: the checklist shows every line as met while the error says "below"; accepted because this case only happens when the Supabase settings and the constants differ.

3. Build the number 8 from PASSWORD_MIN_LENGTH everywhere it is written as text (the hidden description in S1-B13, the checklist line in the UI states row). Say once in S1-B12 that every text with the number is built from the constant.

4. Rate limit in the throwaway plan: you cannot read the Auth rate limits page of my dashboard, so do not plan around a value you cannot see. Use a fixed pace instead: one request every 15 seconds (44 requests, about 11 minutes), stop on the first 429, and report how many requests were sent. Update the plan in architecture.md checklist item 3 and the frontend plan accordingly.

5. Report only what you changed.




Day 8: password rules, wording alignment (the design wins):

Small wording alignment, documents only. Do not commit.

The design files now exist and use these user-facing texts. Make specs.md match them exactly (the design wins):
1. Checklist line: "One number (0-9)" instead of "One digit (0-9)" (S1-B12 and the UI states row).
2. Hidden description in S1-B13: "Password must have at least `PASSWORD_MIN_LENGTH` characters, a lowercase letter, an uppercase letter, a number and a symbol." (instead of the current sentence). It is built from the constant, as agreed.
3. Keep "digit" only as the name of the character set in the rules and constants (the set is still 0123456789). User-facing texts say "number".
4. Check architecture.md and D-46 for user-facing texts that say "digit" and align them the same way. Do not change set names.
Report only what you changed.




Day 8: password rules, frontend implementation:

Implement the Sign up password rules in the frontend (Spec 1 v1.2, D-46). Documents are committed: read docs/specs.md (Spec 1: S1-B11 to S1-B13, S1-AC4, S1-AC18 to S1-AC23, S1-E14 to S1-E20, the constants and the character sets), docs/decisions.md (D-46), docs/architecture.md (section 4 and checklist item 3), and the design files docs/design/Auth Screen.dc.html and docs/design/Auth Screens.dc.html (visual reference for the checklist, its states and its texts). If a document contradicts another, or the design contradicts the spec, stop and tell me. The plan you gave earlier is approved with the details below. Do not commit.

1. Constants (frontend/src/lib/constants.ts): add PASSWORD_MAX_LENGTH = 72 and PASSWORD_REQUIRED_CHARACTER_SETS as four exact strings copied from the spec. Unit test: the symbol string has exactly 32 unique characters and equals the ASCII punctuation characters (char codes 33-47, 58-64, 91-96, 123-126).

2. Validation, Sign up only: the minimum counts characters (code points, not UTF-16 units); the maximum counts UTF-8 bytes with TextEncoder; each set passes if the password contains at least one of its characters (no regular expressions, no Unicode classes); the password is never trimmed. Log in keeps only the "required" check and shows no rules.

3. Submit behavior (S1-B11, S1-AC18, S1-AC22): if any rule is unmet, do NOT call Supabase at all. Show the field error "Password must meet all the requirements below.", show the checklist in the error tone, and move focus to the password field. A password over 72 bytes shows "Password is too long." and also sends nothing. The Sign up button stays enabled (it is only disabled while a request runs).

4. Supabase errors: weak_password on Sign up shows the same field error, clears the password and keeps the email (S1-AC23, S1-E20). validation_failed is NOT mapped to "Password is too long." (it falls into the unexpected-error state). A weak-password notice in a login response is ignored (S1-E19).

5. Checklist component in features/auth/, following the design: five lines with texts built from the constants (the minimum length number comes from PASSWORD_MIN_LENGTH, never a literal), an icon plus visually hidden "met" or "not met" text on each line (never color alone), hidden until the first character is typed, hidden again when the field is emptied, shown after a failed submit even if the field is empty (S1-B12, S1-B13). The Sign up password field always has the visually hidden description from S1-B13 linked with aria-describedby; the checklist is linked only while visible; Log in has neither. Update on every change, including paste and autofill (S1-E18). Use existing tokens and lucide-react only. If the design needs a token that does not exist, list it and ask; do not invent values. Respect prefers-reduced-motion.

6. Tests (Vitest + Testing Library, no network): S1-AC18 (one missing set per case, 7 characters), S1-AC19, S1-AC22, S1-AC23, S1-E14 to S1-E18 and S1-E20. With a mocked Supabase client, every invalid password must leave signUp uncalled; also check that the button stays enabled and that focus lands on the password field. Include "Aa1!" + 34 "é" (72 bytes, accepted) and "Aa1!" + 35 "é" (74 bytes, rejected).

7. Throwaway checks against my real Supabase project, exactly as written in architecture.md checklist item 3: use only frontend/.env.local, never open backend/.env, no secret key, no DATABASE_URL. The script lives in the OS temp folder, outside the repo, and is deleted afterwards. Print only status codes, error codes and true/false, never a key, token or URL. Use the existing account test1@gmail.com (no user is created, and its password must not be changed). Run the 2 control calls first and stop if either fails. Then the 32 symbols, the 8 negative cases and the 72/73-byte cases: 44 requests in total, one every 15 seconds, stop on the first 429. If the order of Supabase's checks does not hold, do not create users: stop and tell me, so I can approve the 3-user fallback. If a symbol is rejected or a negative case is accepted, tell me which one, since it means the dashboard setting was not saved or the symbol set differs.

8. Rules: do not read, print or copy values from backend/.env or frontend/.env.local. Do not touch docs/ai-log.md or docs/design. Do not kill processes by name (PID only). If you change a document, report it separately from the code.

When done, stop and report: files changed (code and docs separately), tests, lint, build, covered and uncovered S1 IDs, assumptions, the table of throwaway checks (expected / actual / pass or fail), and the exact steps for the checks I do myself (S1-AC19 visually, S1-AC21 with test1@gmail.com).




Day 8: password rules, my answers to Claude Code's questions during the implementation:

S1-E20 (the checklist after weak_password), typed as "Other":
Option 1 confirmed: clear the password, keep the email, show the checklist in the error tone with every line "not met", together with the field error. The contradiction came from my earlier instruction. Correct S1-E20 in specs.md now: remove the sentence about the checklist showing every line as met and the "below" remark, and write instead: "The S1-B11 message is shown as the field error; the form keeps the email and clears the password, as in S1-E7. The checklist is shown in the error tone with every line not met, because the field is empty (S1-B13). This case only happens when the Supabase settings and the constants differ." Check that S1-AC23 and the UI states row do not repeat the old sentence. Report this document change separately from the code, and continue with the implementation.

validation_failed on Sign up: "Keep email mapping" (chosen from the list).

The screen-reader announcement that is in the design but not in the spec, typed as "Other":
Build it, as in the design copy table. Because behavior must be in the spec first, add it to specs.md yourself (do not only propose it), with the next free IDs and no renumbering: S1-B14 for the announcement (a polite live region on Sign up only; it speaks when the password field loses focus and on submit, never on every keystroke; the texts come from the design copy table, and the total number of requirements in "{n} of 5" is computed from the rules, not written as a literal), and S1-AC24 for the check. Update the traceability row for Spec 1 and the version line. Do not touch other IDs. Report this document change separately from the code.

When the field error disappears, typed as "Other":
Follow the design: after a failed submit, the checklist stays in the error tone and updates live, and the field error "Password must meet all the requirements below." disappears as soon as all rules are met. One addition: "Password is too long." must also disappear as soon as the password is within PASSWORD_MAX_LENGTH bytes, so a stale error is never shown while the password is valid. Add this to specs.md yourself with the next free IDs (a behavior line and an acceptance criterion; no renumbering), update the traceability row and the version line, and report the document change separately from the code.




Day 8: password rules, record the check results:

Record the check results in the documents. Documents only. Do not commit.
1. architecture.md: in checklist item 3, mark the symbol set check and the 72/73-byte check as done on 2026-10-18 with the real results (44 requests, no 429, all as expected, controls confirmed that Supabase checks the password before the email). Remove the "To verify" mark from the symbol set in section 4 and say it was verified against the project. Bump the version.
2. specs.md and D-46: if either still says the symbol set or the limit is "to be verified", update it the same way. Do not change rules or IDs.
Report only what you changed.




Day 8: password rules, check the real supabase-js error:

One more small step, then stop. Do not commit.

1. authErrors.ts: also map an AuthApiError whose code is "weak_password" to { kind: "weakPassword" } (in addition to isAuthWeakPasswordError), so the mapping does not depend on which error class the library throws. Add a unit test for it.

2. One throwaway check with the real installed @supabase/supabase-js (not raw HTTP), against my real project: call signUp with the existing account test1@gmail.com and the weak password "12345678" (no user is created, the account is not changed), pass the error through authFailureFrom, and print only the error class name, the error code, the status and the resulting kind. Expected kind: weakPassword. Same rules as before: only frontend/.env.local, no backend/.env, nothing secret printed, the script lives in the OS temp folder, outside the repo, and is deleted afterwards. If the kind is not weakPassword, fix the mapping and repeat once.

3. Run npm test, lint, tsc and build again. Report only: what changed, the check result, the test counts.

Day 9: Spec 2, fix for the public link in the design (Claude Design):

One more fix. The public link in the designs must match the real route of the app: /apply/<token> on the app's own domain (not a separate "apply." subdomain and not /r/). Replace https://apply.talentlens.example/r/k7Q2mX9pR4 with https://talentlens.example/apply/k7Q2mX9pR4 everywhere: the role page in every state, the link card, the copy table and the assumptions list. Change nothing else. Then check on screen the eight changes from my previous message and the 0-candidate delete dialog, and tell me what you saw (especially the spacing under "Custom criteria (optional)" and that no text overflows in the long link on mobile 390).




Day 9: Spec 2 prompt (Claude Code, Stage A then Stage B):

Task: implement Spec 2 (Roles and criteria) from docs/specs.md (v1.4). Work in two stages: Stage A = backend, Stage B = frontend. Do Stage A fully, report, and wait for my "yes" before Stage B.

Before writing any code:
1. Read, in full: docs/specs.md (Spec 2, plus the constants table and the parts of Spec 1 it depends on), docs/decisions.md, docs/architecture.md (sections on data model, API, routes, security, frontend structure), and the existing code of auth (backend token verification, frontend auth feature).
2. For Stage B, the design is the visual contract: docs/design/Role Form.dc.html, docs/design/Role Page.dc.html, docs/design/Roles and Criteria Screens.dc.html (its Copy table and "Assumptions" list are part of the contract), plus the existing docs/design/Roles Dashboard.dc.html and the tokens in docs/design/tokens/talentlens-tokens.css. Use CSS Modules with --tl-* tokens (D-43). Do not copy design HTML; rebuild it as React components. Do not touch docs/ai-log.md (it is mine).
3. Restate your plan for Stage A (files, migrations, endpoints, tests, which IDs each covers) and wait for my "yes". If anything in specs, decisions, architecture or the design contradicts itself, stop and ask before building on it.

Two small decisions to record first as D-47 in docs/decisions.md and as new IDs appended to Spec 2 in specs.md (append only, never renumber, bump the version to v1.5, add a changelog line):
- Role titles do not need to be unique per recruiter.
- The candidate count (dashboard row, role page counter, delete dialog, MAX applications check) counts every stored candidate, including those still being evaluated.
Add them as a business rule (S2-B..), an edge case (S2-E..) and one acceptance criterion each.

Stage A (backend):
- Alembic migrations for roles and role_versions (follow architecture.md). Real DATABASE_URL connection test deferred from earlier specs happens here: verify the app connects and migrations run against the real Supabase Postgres, printing only success or failure and error class, never the URL.
- Ownership enforced in every query (a recruiter never sees or changes another's role; another's role returns the same "not found" as a missing one).
- Endpoints for: list roles (dashboard data incl. "N left" rule from S2-B1), create (MAX_ROLES_PER_USER, new roles start with applications disabled), get role, edit (with versioning rules S2-B4 on normalized content, edit-conflict detection S2-B12), enable/disable applications, regenerate public token (S2-B8, old token stops working at once), delete with confirmation count (S2-B10, deletes versions, candidates, evaluations and CV files; if candidates or storage do not exist yet, implement the part that exists and tell me what is deferred).
- Validation exactly as the Spec 2 table: trimming, case-insensitive duplicate skills and criteria names, skill in only one of the two lists, English-only check (letters from any non-Latin script fail; accented Latin passes) with the exact message from the spec, all limits from the constants (no magic numbers).
- Error body format {"error": {"code","message"}} as already used.
- Public token: random, unguessable, unique, replaced on regeneration; the public page route is /apply/[token] (Spec 3 builds the page; here only the token and the role state).
- Backend tests for every rule above, including ownership, versioning, conflict, limits, token regeneration.

Stage B (frontend), after my "yes":
- Routes: /roles (connect the existing dashboard to real data), /roles/new, /roles/[roleId], /roles/[roleId]/edit, plus the Candidates and History links (those pages themselves come later).
- Role form (create and edit), Role page, the dialogs (leave with unsaved changes, delete role with the 38/1/0 candidate variants, regenerate link), toasts, switch, loading, error and not-found states, exactly as in the design and its Copy table. Save is disabled in Edit until something changed. The public link shown is {app origin}/apply/{token}.
- Accessibility as the design states: focus rules in dialogs, live announcements, error summary.
- Frontend tests for validation, form behavior, dialogs, version note, edit conflict and role page states.

Rules that stay in force:
- Secrets only in backend/.env. Never print, log or copy values from backend/.env or frontend/.env.local. Only .env.example files are committed. NEXT_PUBLIC_ variables never hold secrets.
- Any throwaway check script reads only frontend/.env.local if it needs anything, lives in the OS temp folder outside the repo, is deleted afterwards, prints only status codes, error codes and true/false, and creates no more than the throwaway users I approve. Do not use the Supabase secret key or DATABASE_URL in such scripts (the single DATABASE_URL connection test above runs inside the backend, not in a script that prints it).
- Do not commit unless I ask. Never kill processes by name, only by PID.
- No secrets or candidate data in docs.

When each stage finishes, report: what was built, tests run and results, the Spec 2 IDs covered and not covered (S2-B, S2-AC, S2-E, NFR), anything deferred and why, and any place where you had to guess. Tick Spec 2 acceptance criteria only when proven (by test or by a real check), and tick S1-AC10 and S1-AC13 once Spec 2 proves them; leave S1-AC11 for Spec 3.




Day 9: Spec 2, answer to the Stage A plan:

yes. Decision: no second Supabase project and no local Postgres. The current Supabase project is the development project, and tests run against it. A separate production project will be created at deployment time (free plan: 2 projects, so the second slot is reserved for production). Record this as D-48, including the free-plan reason.

Changes to the plan:
1. Add APP_ENV to the settings (values: development, production; required, no default). Guard: the test setup must refuse to run unless APP_ENV is exactly "development". On refusal it prints only "Tests run only when APP_ENV=development." and exits. Add APP_ENV=development to .env.example. I have added APP_ENV=development to backend/.env myself; do not read, print or log other values from it.
2. Tests never reset or wipe tables. Each test creates its own rows under random fake user ids (new UUID per test or per test class, never a real user's id) and deletes only the rows it created when it finishes (through the cascade from roles). Real roles created by hand in the development project must never be touched or counted by any test.
3. Because of point 2, the manual role for the S1-AC13 browser-key check can be created at any time; tests and the check do not interfere.
4. Keep the generic 422 validation_failed, but add a `fields` list to the error body: each item has the field path and a rule code only (for example "required_skills" and "english_only"), never the submitted value. The D-44 error shape stays {"error": {"code","message"}} plus this optional `fields`. Record this in architecture.
5. The per-user lock must be pg_advisory_xact_lock (transaction level), because the Supabase pooler is in transaction mode.
6. Tests run over the network: keep database round trips small and do not run the full suite in a loop.
7. Document in architecture.md what must happen at production deployment: new Supabase project, alembic upgrade head only (never the tests), APP_ENV=production on Render, and repeat the Auth settings (password option, redirect URLs) there. Add it to the checklist as a "To verify" item.

Your other choices are accepted: reordering custom criteria counts as a change, a letter-case change in a skill counts as a change, and Full means N >= max (follow the spec, S2-B9 and S2-E12; the design only says Full means applications = maximum, so note this for the Stage B work).




Day 9: Spec 2, answer to the Stage B plan (with the visual smoke test):

yes. Decisions:
1. Data fetching: plain useEffect loaders through lib/api, no new library. Record as D-49.
2. Add --tl-width-dialog, --tl-width-toast and --tl-focus-halo-error to the app's token file only (frontend), NOT to docs/design/tokens (that file is regenerated by Claude Design). For the other non-token values use the nearest existing token or follow the dashboard (mobile margin 16px via --tl-space-2 is accepted). Note these choices in architecture.md next to the token notes.
3. The extra copy you proposed is accepted as written (failed switch/regenerate/delete, clipboard blocked, invalid/required fallback messages). Record the browser Back button limit of the leave guard as a known limitation in your final report and mark S2-E21 as partly covered if that is accurate.
4. Create and Save land on the role page with the toast. Accepted.
5. The Candidates and History links stay and lead to the default 404 for now. Do not build those pages.

Checks, in two parts:
A. Visual smoke test, done by you in a real browser, besides the unit tests:
- Account: you may create ONE throwaway Supabase user for this (random email, strong random password kept only in memory or in the OS temp folder outside the repo, never printed, never committed). Do not log in with my account and never ask me for my password or tokens. If email confirmation or another setting blocks creating the user, stop and tell me what blocks it (without printing values); do not work around it.
- Browser: prefer a temporary Playwright setup in the OS temp folder, outside the repo. If it would need a new dependency inside the repo, ask me first. Start dev servers as needed and stop them by PID only.
- Take screenshots, look at them, and compare with docs/design (Role Form.dc.html, Role Page.dc.html, Roles and Criteria Screens.dc.html): /roles, /roles/new (empty, with field errors, with the error summary, with a long skill list), /roles/[roleId] (Disabled, Accepting, loading, not found), /roles/[roleId]/edit (no changes, criteria changed, conflict if you can produce it), and the three dialogs (leave, delete, regenerate), at widths 1280, 834 and 390.
- The real backend always reports 0 candidates for now, so the Full state, N > max, and the delete dialog variants with 38 and 1 candidates cannot come from real data: check those with the API mocked in the browser (route interception), and say clearly which states were real and which were mocked.
- Check: no text overflow or horizontal scroll, the long public link wraps correctly on 390, spacing under "Custom criteria (optional)", focus goes into dialogs and returns, keyboard-only use of the skill editor and the switch, reduced motion.
- Clean up: through the app's own Delete, remove every role you created; delete your temp files; tell me the throwaway user's email so I can delete that user in the Supabase dashboard. Never print or save its password.
- Report what you saw: what matches the design, what differs, and what you fixed. List anything you could not check and why.
B. A short manual check list for me (steps and expected results, in plain language) that I will run myself with my own account after the build.

Go ahead and build it. Do not commit. Report as agreed: built, tests and results (lint, test, build), the smoke test findings, S2 IDs covered and not covered, deferred items, and every place you guessed.




Day 9: Spec 2, Delete dialog line and the S1-AC13 browser-key check:

Manual check done by me: all 12 steps passed. Two things now. Do not commit.

1. Small copy change in the Delete dialog, 0-candidate variant only: add one plain line above "This can't be undone." (inside or just under the body, wherever it fits the design without adding a new list item): "No candidates have applied to this role." The 1 and 38+ variants stay as they are. Update the Copy table notes in architecture.md or the Stage B notes if the design copy is referenced there, add a test for this line, and tell me which design file text is now out of sync (I will ask Claude Design to update it).

2. S1-AC13 browser-key check. I left at least one role in the development database. Read S1-AC13 in docs/specs.md and check what it requires. Do what can be proven without my credentials: a throwaway script in the OS temp folder, outside the repo, that reads only frontend/.env.local (project URL and the public anon key; do not open backend/.env, do not use the secret key or DATABASE_URL), calls the Supabase REST API for the roles and role_versions tables with the anon key and no user token, and prints only status codes and the number of rows returned (expected: no rows, or a permission error), never any data. Then delete the script. If the criterion also needs a signed-in user's token or the storage part, say what is left and why; do not ask me for my password. Tick S1-AC13 only for the part that is proven, as you did for the other criteria, and note what remains.

Also: tick the Spec 2 criteria I verified by hand and add a "(manual, checked 2026-10-19)" note to those I covered by hand (AC11 copy link, AC19 not found), and, if the S1-AC10 role part is fully proven now, update its note.

Reminder of the rule: do not open or parse backend/.env beyond what the settings loader does, not even to print true/false.

Report briefly when done.


Day 10: Role form, Description help line (Claude Design):

Small copy addition to the Role form (create and edit), under the Description field only.

Under the existing helper text of the Description field ("20 to 5,000 characters."), add a second helper line in the same helper style: "A blank line starts a new paragraph. Start a line with “- ” for a bullet." Keep the existing note ("Shown publicly on the application page.") and the counter (from 4,500) exactly as they are. Do not change any other field, state or file.

Apply it in both places:
1. Role Form.dc.html: the Description field in every state (empty, filled, error, create and edit).
2. Roles and Criteria Screens.dc.html: the Copy table row "Role form / Description" (add the new helper line) and the assumptions list (one line: the two helper lines are separate lines so the character-count helper stays short).

Check on screen at 1280 and 390 that the helper lines wrap well and the error message and the counter still read clearly together. Re-export the same files. Do not touch the Public Application files.




Day 10: Spec 2 follow-up, version 1.6 (Claude Code):

Task: Spec 2 follow-up, version 1.6. Small change: a formatting hint under the Description field of the Role form, plus the rule that defines how the public page will show the description (built later, in Spec 3).

Read first: CLAUDE.md, docs/specs.md (Spec 2, Spec 3, Conventions), docs/decisions.md, docs/design/Role Form.dc.html (the Description field, element id descFormat), and the Copy row "Role form / Description" in docs/design/Roles and Criteria Screens.dc.html.

Before changing anything, restate your plan in a short list and wait for my "yes".

PART 1 - docs (append only, never renumber):
1. docs/specs.md header: Version 1.6, Date 2026-10-20, and put 1.5 into "Previous" with a one-line summary of 1.6 (Spec 2: Description formatting hint, S2-B17, S2-AC30; Spec 3: how the description is shown, S3-B11, S3-B12, S3-AC27, S3-AC28; D-50).
2. Spec 2, Behavior: add S2-B17 after S2-B16:
   "The role form shows a formatting hint under the Description field, below its length helper: 'A blank line starts a new paragraph. Start a line with “- ” for a bullet.' The description is stored exactly as typed. S3-B11 defines how the public page shows it."
3. Spec 2, Acceptance criteria: add S2-AC30 (unchecked):
   "The Description field of the role form (create and edit) shows the formatting hint as a separate line under its length helper, and the hint stays visible when the field has an error or the character counter is shown"
4. Spec 3, Behavior: add after S3-B10:
   "S3-B11 The public page shows the role description as plain text, never as HTML or markdown. A blank line starts a new paragraph. A line that starts with '- ' or '• ' is a bullet item, and consecutive bullet lines form one list. Every other line break is kept. No headings, bold, links, or numbering are detected, and tags or markdown typed by the recruiter appear as literal characters."
   "S3-B12 Layout of the public page: on desktop the description and the form are side by side and the form stays in view while a long description scrolls. On tablet and mobile the form comes after the description, and an 'Apply now' button near the title moves focus to the form."
5. Spec 3, Acceptance criteria: add (unchecked)
   "S3-AC27 A description with paragraphs, '- ' bullet lines, '• ' bullet lines, and single line breaks is shown as separate paragraphs, one bullet list per run of bullet lines, and kept line breaks. A description containing '<b>x</b>' and '**x**' shows those characters literally"
   "S3-AC28 A description of the maximum length (ROLE_DESCRIPTION_MAX_LENGTH) is shown in full; on desktop the form stays in view while scrolling, and on tablet and mobile the 'Apply now' button moves focus to the form"
6. docs/decisions.md: add D-50 "The role description is plain text with three simple rules (blank line = paragraph, '- ' or '• ' = bullet, other line breaks kept); no markdown or HTML. Reason: the recruiter needs basic structure for a readable public page, and a markup renderer would add XSS risk and a dependency for no V1 value (S3-AC17). Rejected: markdown rendering; plain text with all line breaks collapsed." Follow the file's existing D-entry format exactly.
7. Traceability table: add the new IDs to the matching existing rows (S2-B17/S2-AC30 with the role create/edit row; S3-B11, S3-B12, S3-AC27, S3-AC28 with the public application page rows). Do not create new rows unless no row fits; tell me which rows you touched.
8. Do not touch docs/ai-log.md.

PART 2 - code (frontend only):
- Add the hint to the Description field of the Role form (create and edit), matching Role Form.dc.html: a separate muted helper line (id descFormat) below the existing length helper, text exactly: A blank line starts a new paragraph. Start a line with “- ” for a bullet.  (use the curly quotes as written)
- Add its id to the field's aria-describedby. It must stay visible with the error state and with the counter (from 4,500).
- Put the text in the existing copy/constants place used for the other helper texts; no new design tokens expected. If you need a value that is not a token, stop and tell me.
- Add or update tests (S2-AC30): hint shown in create and edit, linked by aria-describedby, still shown when the field has an error and when the counter shows.
- No backend change.

Checks: frontend tests, lint, build must pass. Tick S2-AC30 in docs/specs.md only after the test proves it; S3 criteria stay unchecked.

Rules (unchanged): never print, log or copy values from backend/.env or frontend/.env.local, and do not open them. Do not commit; I commit from the repo root. Do not kill processes by name.

Final report: files changed, tests run with counts, which IDs are covered and which are not (S2-AC30 covered; S2-B17 covered; S3 IDs belong to Spec 3), and the traceability rows touched.

My answer to its plan: yes. Use Day 10 and your Trade-off sentence. Go ahead.




Day 10: Spec 3 Stage A, backend (Claude Code):

Task: Spec 3 (Public application form), Stage A: backend only. Stage B (frontend) comes in a separate prompt after I approve Stage A.

Read first, in this order: CLAUDE.md, docs/specs.md (Spec 3 in full, Shared rules/Constants/Conventions, Spec 2 B9/B10/B16, NFR section), docs/architecture.md (Sections 3, 5, 6, 7, 9, 10, and the checklist at the end), docs/decisions.md (at least D-10, D-13, D-15, D-21, D-31 to D-38, D-44, D-47, D-48, D-50). Then look at how backend/app/roles/ is built and follow the same five-file pattern, error body, test setup and migration style. Find the TODO(S3-B7) and TODO(S3-B8) markers left by Spec 2.

Before changing anything, restate your plan as a short list, including: the endpoints you will add (paths, methods, request and response shapes, error codes), the migration, the new dependencies, and anything the specs or architecture leave open. Then wait for my "yes". If you find a contradiction between documents, stop and tell me instead of choosing.

SCOPE (Stage A)
1. Migration 0002 (Alembic): table candidates exactly as in architecture Section 5 (including its queue columns, so Spec 5 does not have to alter this table; status starts as processing), and the file_cleanup table. Unique (role_id, normalized email). Cascade from roles to candidates. RLS on, no policies, like migration 0001. The evaluations table belongs to Spec 5, not here.
2. integrations/pdf_reader.py: PyMuPDF inside a short-lived child process that the backend kills when PDF_PROCESSING_TIMEOUT_SECONDS runs out; MAX_CONCURRENT_PDF_JOBS limit; the check order, text cleaning and null/control character removal of architecture Section 7. Never load the PDF in the main process.
3. integrations/language.py: lingua-py, detector built at start-up, English accepted only at MIN_ENGLISH_CONFIDENCE or higher; a detector error rejects with the English-only message (S3-E25).
4. integrations/storage.py: private bucket cvs, path <role_id>/<uuid4>.pdf generated by the backend, upload, delete. Use the privileged key only from settings.
5. core/file_cleanup.py and the cleaner: file_cleanup rows for new uploads (delete_after about 10 minutes ahead), copy-before-delete when a candidate or role is deleted, immediate delete attempt after commit, retry at start-up and every FILE_CLEANUP_INTERVAL_MINUTES (Section 6). Wire the role delete of Spec 2 to it: replace TODO(S3-B8) so deleting a role removes its candidates and queues their CV files.
6. applications/: rate_limit.py (in-memory, per IP, APPLICATIONS_PER_IP_PER_HOUR in the last hour, atomic check-and-count, MAX_TRACKED_IPS, sweep, nothing stored or logged), IP taken from the forwarded header only from the entry added by Render's proxy (implement it behind one small function and a setting, and add a line to the architecture checklist item for Render as "to verify at first deploy"). Public endpoints with no login: (a) get role info by token (title and description only, never criteria, never anything else), (b) submit application (multipart: name, email, consent, honeypot, one file). Follow the order of checks in Section 9 exactly. Closed page: unknown/malformed token, disabled, full, deleted, regenerated link must give the same status and body, with no role title. Honeypot filled: success answer, nothing stored, counted by the rate limit. Duplicate email: success answer, nothing stored. Read the upload in chunks and stop at MAX_CV_SIZE_MB; more than one file is rejected as a whole with the exact message in S3-E9; the file is never written to disk; the original file name is never used or returned. The final step is one transaction that locks the role row, re-checks open and not full (count includes every candidate in any status, S2-B16), re-checks the email, inserts the candidate (name, normalized lowercase email, consent_at, consent text version, cv_path, extracted text), and removes the file_cleanup row; if the re-check fails, remove the file and answer as closed or as success-duplicate. Name rule: Latin letters, accented allowed, spaces, hyphens, apostrophes, periods (reuse core/latin_script.py). Response is sent right away; do not start any evaluation (Spec 5 is not built, candidates stay processing).
7. Replace TODO(S3-B7) so the candidate count used by the dashboard, role page and delete confirmation is the real count (any status).
8. Errors: use the existing error body {"error": {"code", "message"}}, plus the optional "fields" list on 422 (rule codes only, never the submitted value). Use distinct error codes for each CV problem so the frontend can show the exact messages of the design (docs/design/Public Application Screens.dc.html, Copy table): missing, more than one file, too large, not a PDF, not English, too many pages, password-protected or damaged, too little text, timed out. Server messages must be the spec's exact English texts where the spec gives them. Never put a file name, stack trace or provider text in an answer.
9. uvicorn must run with access logs off (D-37) and no IP, email, name or CV text may reach any log (NFR-27). Check the logging setup and the start command / docs.

DEPENDENCIES
Python 3.13: check that pymupdf and lingua-language-detector (and python-multipart, and a Supabase Storage client or plain httpx calls) install and work on 3.13 before using them. Propose each new dependency with its reason and wait for my approval inside your plan. Tell me the memory impact of lingua on Render (512 MB) if you can measure it, and propose the low-accuracy fallback only as a note.

TESTS (all against the development Supabase project, D-48: APP_ENV=development required; random fake user ids; each test deletes only its own rows and its own storage files)
- Generate test PDFs in the tests (English, Arabic, French, English with "Arabic (native)" line, scanned/image-only, encrypted, damaged, 11 pages, tiny text, oversize, renamed non-PDF, 0 bytes, slow file via a test hook for the timeout).
- Cover every Spec 3 acceptance criterion that can be proven at API level, plus S3-E1 to S3-E25 where backend-testable. Concurrency tests for S3-AC14 and S3-AC15 with real simultaneous requests. S3-AC16: no row or endpoint reveals a storage address without the owning recruiter; stored path has the system-generated shape. S3-AC17: HTML/script in name, email and CV text stored as given.
- Role delete removes candidates and queues/removes CV files; full role accepts again after a candidate is deleted; regenerated link closes the old one.
- At least one real upload + cleanup test against the real cvs bucket, and fakes elsewhere to keep the suite fast.
- Existing 125 backend tests must still pass.

REAL-ENVIRONMENT CHECK (like Spec 2): one throwaway script in the OS temp folder, outside the repo, reading only frontend/.env.local, using at most 1 throwaway user (never my account, never ask for my password or tokens). It creates a role through the API, enables applications, submits one valid generated PDF over HTTP to the public endpoint, checks the database count and that a file exists in the bucket (counts and status codes only), then deletes the role through the API and checks the file is gone. It prints only status codes, error codes, counts and true/false, and is deleted afterwards. I delete the throwaway user in the Supabase dashboard.

DOCS
- Update docs/specs.md checkboxes only for criteria whose ENTIRE text you proved by a passing test (or the real check). Leave the rest and list what remains. Spec 3 criteria that are about the page itself (S3-AC2, AC18, AC25, AC26, AC27, AC28, parts of AC9) belong to Stage B. S3-B10, S3-E17, S3-E18 depend on Spec 5: do not build them, report them as not covered.
- Also tick S2-AC12, AC13, AC15 to AC18 and AC29 only if fully proven, and say which parts need the UI.
- If you add an architecture detail or a new setting, update docs/architecture.md and .env.example (names only, no values). Do not touch docs/ai-log.md.

SECURITY RULES (unchanged and strict)
- Never print, log, copy or open values from backend/.env or frontend/.env.local, except as the single allowed use above. Do not open or parse backend/.env beyond what the settings loader does (not even to print true/false). If a new variable is needed, add its name to the settings class and .env.example and tell me the NAME so I add the value myself.
- Never put the Supabase secret key, DATABASE_URL, passwords or the OpenAI key anywhere except backend/.env. No secrets or candidate data in docs, tests, logs or commits.
- Tests never run unless APP_ENV=development. Never touch production.
- Do not commit; I commit from the repo root. Never kill processes by name (PID only).

FINAL REPORT: files added/changed, migration summary, new dependencies and versions, tests run with counts, covered IDs and uncovered IDs (and why), the exact error codes and endpoint shapes Stage B needs, what the real check printed, and anything I must do (new variable names, bucket settings).




Day 10: Spec 3 Stage A, my decisions after the plan:

yes, with these decisions.

C1: follow D-34. Low confidence gives cv_not_english. A detector exception gives the generic error (500). It never accepts. Add this as a new edge case S3-E26 in docs/specs.md.

C2: option (a), the strict name rule. Allowed characters: Latin letters including accented ones (é, ü, ñ, ø, and so on; this is required by S3-AC24 and S3-E13, "José O'Brien-Smith" must be accepted), spaces, hyphens, the apostrophes ' and ’, and periods. At least one letter is required. Anything else (digits, <, >, symbols, non-Latin letters) gets the english_only rule and the message "Please enter your name using English letters." Note: the design copy note in Public Application Screens says accented letters are refused. That note is wrong. The spec is the source of truth; follow the spec and tell me in your report that the design note needs a fix.
Because of this rule, correct S3-AC17 (a correction of the existing text, no renumbering) to: "An email or CV text containing HTML or script is stored as given and is never executed or rendered as markup. A name containing HTML characters is rejected by the name rule." Also keep S3-E14 and the validation table as they are.

Docs work for these decisions (append only):
- docs/specs.md version 1.7 (header: put 1.6 in "Previous" with its text, one-line summary of 1.7: S3-AC17 corrected, S3-E26 added, D-51), date 2026-10-20. Add S3-E26 after S3-E25: "The language detector itself fails (an internal error, not low confidence) | A generic error is shown, nothing is stored, and the CV is never accepted". Add S3-E26 to the traceability rows that already list S3-E25 or the English-only rows, and tell me which rows you touched.
- docs/decisions.md: add D-51 in the existing format (Day 10): name rule is strict and HTML in a name is rejected rather than stored as given; S3-AC17 corrected; a language-detector failure gives the generic error and never accepts (clarifies D-34). Alternatives: relaxing the name rule to letters-only like S2-B14. Also the Case study candidates row, marked "No".

Answers to your other questions:
- The two TODO labels: replace both, as you said.
- Dependencies: yes to pymupdf==1.28.2 (not 2.0), lingua-language-detector==2.2.0, python-multipart==0.0.32. No storage SDK, httpx only.
- Settings: yes to FORWARDED_PROXY_HOPS, APPLICATION_FIELDS_MAX_BYTES, STORAGE_TIMEOUT_SECONDS, PDF_JOB_MEMORY_LIMIT_MB, plus the existing ones you listed. Add the new ones to docs/architecture.md (tuning tables) and to .env.example, names only. Keep the "to verify on Render" marks (checklist items 6 and 9). Add --no-access-log to the CLAUDE.md command and to checklist item 14 as you proposed.
- CONSENT_TEXT_VERSION = "2026-10-20" is fine, backend-owned.
- S2-AC16, S2-AC17 and S3-AC12: test them by deleting the row directly, but leave them unticked until Spec 4 provides the delete action. Say so in the report.
- Streaming multipart parse and the over-cap answer order you described: approved.
- SUPABASE_SERVICE_ROLE_KEY: I will check backend/.env myself for the variable name and tell you only if the name is different. Do not open the file. If the variable is missing at runtime, the settings loader error is enough; tell me the NAME only. The private bucket cvs exists (private, 5 MB limit, application/pdf, no policies).

Go ahead with Stage A. All the security rules and the final report format from the first brief still apply.




Day 10: Spec 3 Stage B, frontend (Claude Code):

Task: Spec 3 (Public application form), Stage B: frontend. The backend (Stage A) is built, tested and committed. Do not change backend code, except to tell me if you find a real bug (stop and report it, do not fix it silently).

Read first: CLAUDE.md, docs/specs.md (Spec 3 in full, versions 1.6 and 1.7 changes, Constants, Conventions, NFR sections on accessibility and privacy), docs/architecture.md (Sections 4 error codes, 9, 11 routes, 12 Flow 2, 13 components), docs/decisions.md (D-15, D-21, D-37, D-42, D-43, D-49, D-50, D-51), docs/design/Public Application Form.dc.html and docs/design/Public Application Screens.dc.html (every frame, the Copy table, the Assumptions, Not defined, and Non-token values lists), backend/app/applications/ (router.py, schemas.py, validation.py, form_reading.py) for the exact request and error shapes, and the existing frontend (routes, features/roles, lib/api, lib/latinScript.ts, lib/useLoader.ts, components, tokens, the constants test that reads the Constants table of docs/specs.md).

Before changing anything, restate your plan in a short list and wait for my "yes". If the design, the spec and the backend disagree, stop and tell me instead of choosing.

BACKEND CONTRACT (from Stage A, verify against the code)
- GET /public/roles/{token} -> 200 {"title","description"}. 404 role_closed = the closed page. URL-encode the token.
- POST /public/roles/{token}/applications, multipart with this exact field order: name, email, consent ("true"), website (honeypot, always sent empty), then one file field cv. Text fields MUST come before the file. 202 {"status":"received"} is the same for a real success, a duplicate email and a honeypot hit.
- Errors (body {"error":{"code","message"}}): 429 rate_limited; 404 role_closed; 422 validation_failed with "fields" (name: required/english_only/too_short/too_long; email: required/invalid/too_long; consent: required; body: invalid); 422 cv_missing, cv_too_many_files, cv_not_pdf, cv_protected_or_damaged, cv_too_many_pages, cv_too_little_text, cv_unreadable, cv_not_english; 413 cv_too_large; 500 internal_error; 503 service_unavailable.
- The browser sends the form directly to the FastAPI address (the existing API base URL variable), never through a Next.js route or the Vercel proxy (architecture Section 6). No auth header, no cookies. Check CORS for the public endpoints with the local frontend origin; if it is wrong, tell me.

SCOPE
1. Route /apply/[token] on the app's own domain, outside the recruiter shell and outside the signed-in route guard. It has its own header (wordmark "TalentLens", not a link), as in the design. Browser tab title is "Apply" in every state, including the closed page; the role title is never in the tab or in metadata. Keep the page metadata neutral. Propose in your plan whether to add noindex (my suggestion: yes).
2. States exactly as in the design: loading skeleton, closed page, apply (title, About this role, description, form), field errors with the summary that takes focus, every CV error, submitting, rate limited (brass notice, not red), unexpected error with Try again, success. Success and closed replace the whole page below the wordmark; focus moves to the heading. If the role closes while the candidate is filling the form, the POST answer 404 role_closed shows the closed page and the entered data is discarded. Success text: "Application received" and "Thank you for applying for {role title}. You can close this page." where the title comes from the earlier GET.
3. Description display (S3-B11, D-50): a small pure function turns the text into blocks (blank line = new paragraph; a line starting with "- " or "• " = bullet; consecutive bullet lines = one list; every other line break kept; no headings, bold, links or numbering). Render only as React text nodes: never dangerouslySetInnerHTML, never a markdown library. <b>x</b> and **x** appear as literal characters (S3-AC17, S3-AC27). Layout per S3-B12 and the design: desktop 12 columns (text 6, one empty, form 5), sticky form card, tablet and mobile single column with the "Apply now" button that moves focus to the form heading "Apply for this role", and the "Ready to apply?" lead-in. Long description frame A06 must work.
4. Form: Full name, Email, CV, consent checkbox, honeypot, Submit. Copy exactly from the design Copy table (all messages, including "Submit application" and "Submitting"). Consent text exactly as in the design (S3-AC26: AI processing, the recruiter decides, data kept until the recruiter deletes it). Desktop drop area, Choose PDF button on tablet and mobile, drag highlight, chosen file row with Remove, file name wraps, red outline when the server refused the file; choose-time errors clear the file, server CV errors keep the file row. Browser checks at choose or drop time: more than one file, not a PDF (.pdf or application/pdf), larger than MAX_CV_SIZE_MB (read it from the constants like the other limits). Everything else is decided by the server.
5. Client-side validation mirrors the backend (read backend/app/applications/validation.py and mirror its exact rules, as you did for roles): name 2 to 100, Latin letters INCLUDING ACCENTED letters, spaces, hyphens, apostrophes (' and ’) and periods, at least one letter. "José O'Brien-Smith" must be accepted (S3-AC24, S3-E13). The design prototype's regex refuses accented letters; that is a known design mistake, the spec wins. Email basic shape. Consent required. Errors show after the first Submit, then update live. Map server codes to the design messages: email too_long maps to "Enter a valid email address, like name@example.com."; cv_too_large shows the size message with the file name from the browser state (the server never returns a file name); network failure or 500/503 shows the unexpected-error notice with Try again, which resubmits the same data.
6. Honeypot: field name "website", invisible to people and to screen readers (off-screen, aria-hidden, tabIndex -1, autoComplete="off", no label), always sent empty, so autofill must not fill it.
7. Accessibility: labels, aria-describedby for helpers and errors, aria-invalid, role=checkbox semantics as in the design, polite live announcements ("{file name} chosen." and so on), summary with role=alert that takes focus, focus visible, reduced motion respected, only transform and opacity animations, touch targets at 48px on tablet and mobile.
8. Design system: tokens only (--tl-*). Non-token values from the design's list that really need a value (checkbox 18px, 20px mobile margin, 27em measure, and so on): if the app already has an app-only token for the same idea, reuse it; otherwise add the smallest set of new app-only tokens in the same way as --tl-width-dialog, and list them in your report. Reuse existing components (Toast not needed here; Dialog not needed). Do not touch docs/design/.
9. Public link: confirm that the link shown on the role page matches this route and the real app origin variable.

TESTS (frontend)
- Pure functions: description to blocks (all rules, plus literal tags), name and email validation (including accented names, Arabic name rejected, digits and "<" rejected), error-code to message mapping, browser file checks.
- Component tests for every state of the design, field and CV errors with aria-describedby and aria-invalid, summary focus, honeypot attributes and that it is sent empty, FormData field order (text fields before cv), no request goes through a Next.js route, success after 202, closed page after 404 on POST, rate limited notice, retry.
- The existing 298 frontend tests must still pass. Run lint and build.

BROWSER SMOKE TEST (you do this, with the real running app, a visual check)
- Use at most ONE throwaway user, created through the normal sign-up flow with a clearly fake email; never my account, never ask for my password or tokens. Do not use the Supabase secret key or DATABASE_URL anywhere in the check, and do not read backend/.env. Throwaway scripts (for example to generate test PDFs with PyMuPDF from the backend environment) live in the OS temp folder, outside the repo, print only status codes, error codes, counts and true/false, and are deleted afterwards.
- Create a role in the UI, turn applications on, open the public link (signed out, in a clean state) at 1280, 834 and 390 wide. Check: layout against the design (title block, About this role, description rules, sticky form, Apply now on narrow screens, long description), every client-side error, an English PDF success, an Arabic PDF refused with "Only English CVs are accepted. Please upload your CV in English.", a PDF over 5 MB, a renamed non-PDF, two files, a closed link (disabled role and a regenerated link), the rate-limited notice (this uses attempts from this machine; if you hit the limit, say so), and the unexpected error (for example with the backend stopped). Then delete the role through the app UI and check the public link now shows the closed page.
- Report this as a smoke test, separate from the manual checklist for me.

DOCS
- Tick in docs/specs.md only criteria whose ENTIRE text you proved: candidates are S3-AC2, AC9, AC17 (UI part), AC18, AC24 (visible message), AC25, AC26, AC27, AC28, and S1-AC11 if the public page part is proven. Leave the rest and say what remains. S3-AC16 (another recruiter) and S3-AC12 wait for Spec 4. S3-B10, S3-E17, S3-E18 depend on Spec 5: report as not covered.
- Update docs/architecture.md only if you add something (a new token, a new component). Do not touch docs/ai-log.md or docs/design/.

SECURITY RULES (unchanged and strict)
- Never print, log, copy or open values from backend/.env or frontend/.env.local, except that throwaway scripts may read frontend/.env.local for the public keys only. No secrets, emails, names or CV content in logs, tests, docs or commits.
- NEXT_PUBLIC_ variables never hold secrets.
- Do not commit; I commit from the repo root. Never kill processes by name (PID only).

FINAL REPORT: files added and changed; tests run with counts; lint and build result; covered IDs and uncovered IDs with the reason; new tokens or components; the smoke test results (what you saw at each width); any design mismatch you found; and a manual checklist for me (about 10 short steps, including one screen-reader pass and one phone check).




Day 10: Spec 3 Stage B, my decisions after the plan:

yes. Decisions:
1. Email shape: mirror the backend regex, as you proposed.
2. Bullet lines: follow the spec (S3-B11): the line must start with "- " or "• ", no leading whitespace. Add a test that "  - x" stays plain text. I will note the design prototype difference myself.
3. First GET fails (network, 500, 503): approved, a centered block below the wordmark with "Something went wrong" and "Try again" that reloads the role; tab title stays "Apply". Because this state is not in the spec, add one row to the UI states table of Spec 3 in docs/specs.md ("Role info could not be loaded | A generic error block with a retry button; no role title"), bump the header to version 1.8 with a one-line summary, and tell me that the design has no frame for it.
Everything else in your plan is approved, including the four new app-only tokens, noindex, and the lib/api changes. Go ahead. All security rules and the final report format of the brief still apply.




Day 10: accented letters in names (Claude Design):

Small correction in Public Application Screens.dc.html and Public Application Form.dc.html. Names must accept accented Latin letters (for example José, Zoë, Müller, Núñez, Łucja). Do not change any other file or any other text.

1. Public Application Screens: in Assumptions, replace the item that says accented letters are refused with: "English letters for names: Latin letters including accented ones (for example é, ü, ñ), spaces, hyphens, apostrophes and full stops, with at least one letter. Letters from other scripts, digits and other symbols are refused with “Please enter your name using English letters.”"
2. Public Application Form: update the name check in the prototype logic so accented Latin letters pass, and so state "nameEnglish" (E02) shows an Arabic name (for example محمد أحمد) instead of "Łucja Wiśniewska", because Łucja is now valid.
3. Keep the helper "2 to 100 characters, English letters." and every message exactly as it is.

Re-export both files. Do not touch any other file.
````
