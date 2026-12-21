# Decision Log

A running record of the key product and technical decisions for TalentLens: what was decided, what else was considered, why, and what it costs. This file is the raw material for the case study (Day 27), so entries are written when the decision is made, not reconstructed later.

## Case study candidates

| ID | Decision | Case study? |
|---|---|---|
| D-06 | PDF only, extraction behind an interface | Maybe |
| D-07 | Public application link replaces recruiter upload | Yes |
| D-08 | Automatic evaluation, extraction separate from evaluation | Yes |
| D-09 | Versioned role criteria for evaluation history | Yes |
| D-10 | Candidates never see their evaluation | Maybe (fold into D-11) |
| D-11 | Untrusted CV input, privacy, abuse protection | Yes |
| D-12 | Deliberate exclusions from V1 | Yes (short: scope discipline) |
| D-13 | Immediate confirmation, evaluation in the background | Yes |
| D-14 | FastAPI as a separate backend layer, hosted on Render | Yes |
| D-15 | Public form presents itself as a real application | Maybe |
| D-16 | Specs written and implemented in build order | Maybe (process) |
| D-17 | Frontend talks to Supabase Auth directly; data through the backend | Maybe |
| D-18 | Minimal account system | No |
| D-19 | Per-role application cap with a system hard limit | Maybe |
| D-20 | Mandatory criteria, closed by default, permanent role deletion | No |
| D-21 | Duplicate application looks like a success | Maybe (privacy) |
| D-22 | Fit label derived by the system, not chosen by the AI | Yes |
| D-23 | Fixed system prompt; model and prompt version stored internally | Yes |
| D-24 | Comparison happens inside one criteria version | Yes |
| D-25 | Failed evaluations are not records; failed re-evaluation keeps the last result | Maybe |
| D-26 | Candidate list: pagination, filters, and sorting by AI results | No |
| D-27 | CV downloads use short-lived links | No |
| D-28 | English only | Maybe (scope discipline) |
| D-29 | Database-backed queue with an in-process worker | Yes |
| D-30 | Local token verification and ownership enforced in every query | Yes |
| D-31 | Four tables, immutable criteria version rows, rules enforced by the database | Yes |
| D-32 | CVs uploaded through FastAPI into a private Supabase Storage bucket | Yes |
| D-33 | PDFs read with PyMuPDF in a separate, time-limited process | Yes |
| D-34 | English check with lingua-py; a detector error rejects, never accepts | Yes |
| D-35 | AI answer via Structured Outputs, validated again in the backend | Yes |
| D-36 | GPT-5.6 Terra with low reasoning effort | Yes |
| D-37 | Per-IP application limit counted in server memory | Yes |
| D-38 | One repository; backend organized by feature with `core/` and `integrations/` | Yes |
| D-39 | SQLAlchemy ORM for ordinary access, explicit SQL for exact statements (amendment 1: the submission's role lock is an ORM `with_for_update`) | Yes |
| D-40 | Frontend organized by feature, thin routes, one API layer | Yes |
| D-41 | Day 5 setup: pip with exact pins, pytest, httpx, ruff, anyio | No |
| D-42 | Visual direction: Ivory & Emerald, serif headings, calm motion | Yes |
| D-43 | Frontend styling: CSS Modules with design tokens, next/font, lucide-react | No |
| D-44 | ES256 tokens verified locally, no legacy fallback; JWKS cache rules; error body shape | Maybe (fold into D-30) |
| D-45 | Frontend auth: supabase-js only, no form library; tests with Vitest, Testing Library, jsdom | No |
| D-46 | Password rules on Sign up: length and four character classes, enforced by Supabase Auth and the form | Maybe (fold into D-17) |
| D-47 | Role titles need not be unique; the candidate count includes candidates still being evaluated | No |
| D-48 | Tests run against the development Supabase project, isolated by fake user ids; production gets its own project | Maybe |
| D-49 | Frontend data loading with plain effects through `lib/api`, no data library | No |
| D-50 | Role description is plain text with three simple formatting rules; no markdown or HTML | No |
| D-51 | Strict candidate name rule (HTML in a name is rejected); a language detector failure gives the generic error | No |
| D-52 | The consent text states two points; retention is not stated on the page | No |
| D-53 | The CV PDF is shown in an embedded viewer through a signed storage link; the evaluations table is created with Spec 4 | Maybe |
| D-54 | Worker details: stuck check on start and poll only, a switch for local development, a test-only role scope, effort in the prompt version, the cleaner on its own | No |
| D-55 | OpenAI requests are sent with `store=false`; abuse-monitoring logs stay up to 30 days | Maybe (fold into D-11) |
| D-56 | The candidate list refreshes while it is open in a visible tab, not only while a candidate is processing | No |
| D-57 | Comparison not-found rule: the role and version in the address give Not found; a candidate that is not the user's is removed by id only | Maybe (fold into D-30) |
| D-58 | The comparison opens an evaluation in a new tab | No |
| D-59 | Removed candidates leave the selection when the comparison closes | No |
| D-60 | Prompt `eval-v2` sends today's date and sits next to `eval-v1` until the owner switches | Maybe (prompt iteration) |
| D-61 | `eval-v2` is the current prompt from 2026-10-27, after a comparison on five real CVs | Yes (fold into D-60: measured prompt iteration) |
| D-62 | Prompt versions are frozen by fingerprints, listed in a registry, and compared with a read-only tool that is a dry run by default | Maybe (fold into D-60) |
| D-63 | Candidate details is four tabs with `?tab=` in the address | Maybe |
| D-64 | Visual direction "Peach & Orange" with Fira Sans; recruiter pages fill the viewport | Yes |
| D-65 | The score is a ring; its stroke animation is a named exception to the motion rule | Maybe |
| D-66 | The recruiter's full name is asked at Sign up and kept in Supabase `user_metadata` for display only | No |
| D-67 | The interface says "Paused"; the API and database keep `disabled` | No |
| D-68 | Dashboard summary cards from the roles list; Copy link on each row with a toast | No |
| D-69 | Create role and Edit role are one page with a step indicator | Maybe |
| D-70 | Toast rules and placement | No |
| D-71 | App shell: full-width header and a floating collapsible sidebar; back links and breadcrumbs removed | Yes |
| D-72 | The public application form keeps its side-by-side layout from 960 px | No |
| D-73 | Page titles in Bricolage Grotesque in the accent colour, a shared Page Header, no breadcrumbs | Maybe |
| D-74 | Candidate filters are collapsible | No |
| D-75 | History lists versions as separate cards | No |
| D-76 | The comparison dialog is a set of column cards with no winner (superseded by D-78) | Yes (fold into D-78) |
| D-77 | Log in and Sign up show the lens lockup with one short animation | No |
| D-78 | The comparison orders the chosen candidates by score and marks the top match; score strip on tablet and phone | Yes |
| D-79 | Apply keeps the filter container open (differs from the design) | No |
| D-80 | Version details stacks Description, then Criteria (differs from the design) | No |
| D-81 | Read-only criteria in two columns with a custom-criteria grid (differs from the design) | No |
| D-82 | Success and closed states of the public page are cards (differs from the design) | No |
| D-83 | The public form card uses `--tl-shadow-card` only (differs from the design file) | No |
| D-84 | The hardened marker removal keeps the prompt label `eval-v2` (byte-identical for a normal CV) | Maybe (fold into D-60) |
| D-85 | One Copied feedback duration, 2400 ms, for every Copy link button | No |
| D-86 | A shared custom Select replaces the native select | No |
| D-87 | One state block with three levels; Secondary when the action is already next to it | No |
| D-88 | The error pages outside the shell offer only Try again; the global error page draws its own block | No |
| D-89 | The role page's Description card follows the Public link card's height, with Show more and Show less | No |
| D-90 | Production: its own Supabase project, the development OpenAI key, Render free with a keep-warm ping; prepaid AI credit as the spending cap (the ping removed and condition (c) resolved by D-95) | Maybe (deployment trade-offs) |
| D-91 | The honeypot gets a neutral name and password-manager opt-outs after autofill filled "website" in production; a filled honeypot is logged (the text field superseded by D-92) | Maybe (fold into D-11: a production bug from a spam defence) |
| D-92 | The honeypot is a hidden checkbox, after autofill still filled the renamed text field in production (verified once with a real tester, 2026-12-16) | Maybe (fold into D-91) |
| D-93 | The backend stays on Render free with the cron-job.org keep-warm ping after its first failure; Starter stays the exit (Superseded by D-95) | Maybe (fold into D-90: free-tier trade-offs measured in production) |
| D-94 | Production hardening step 3b stays a documented manual step, not an Alembic migration | No |
| D-95 | The backend stays on Render free without the keep-warm ping; cold starts are accepted; Starter is the upgrade path before real customers | Maybe (fold into D-90: reading a host's acceptable-use policy conservatively) |
| D-96 | CSP is enforced in production (was report-only); development stays Report-Only | Maybe (security hardening after a clean report-only period) |
| D-97 | The project is licensed AGPL-3.0 because of PyMuPDF; commercial PyMuPDF licence before paying customers | Maybe (fold into D-33: a dependency's licence decides the project's) |
| D-98 | No monthly OpenAI spending cap; the prepaid credit is the limit (supersedes D-11's planned monthly cap) | Maybe (fold into D-90: cost control with a prepaid balance) |
| D-01..D-05 | Setup and process decisions | No |

**Entry format**

```
## D-XX: <Title>
- Day: <plan day when decided>
- Status: Decided | Open | Superseded by D-XX
- Decision: what we chose
- Alternatives: what else was considered
- Why: the reasoning
- Trade-off: what this costs us
```

---

## D-01: One serious product, not several small ones
- Day: 1
- Status: Decided
- Decision: Build a single end-to-end product for the 30-day plan: an AI Candidate Evaluation Workspace, named **TalentLens**.
- Alternatives: Several smaller demo apps; a different serious workflow product.
- Why: The plan's goal is one portfolio-grade, deployed product. The recruiting workflow (role, criteria, candidates, AI evaluation, comparison, history) is business-relevant and more credible than a shallow demo.
- Trade-off: Depth over breadth; no room for side projects this month.

## D-02: Stack is Next.js + Supabase + OpenAI + Vercel
- Day: 1
- Status: Decided (see D-14 for the backend layer)
- Decision: Use the stack recommended by the plan.
- Alternatives: Staying in the ASP.NET Core / C# ecosystem; a Python-only stack (FastAPI or Streamlit).
- Why: Fast to ship, mostly free tiers, and a Next.js-style product presents well for employability. Supabase covers Postgres, auth, and file storage without building them from scratch.
- Trade-off: Dependency on external services. Supabase free projects pause after inactivity, so the public demo link must be checked before sharing. Vercel Hobby is for non-commercial use only. The AI API is the only real cost, expected to be small with a low-cost model.

## D-03: Target user is recruiters and hiring managers in general
- Day: 1
- Status: Decided
- Decision: Describe the target user broadly ("recruiters and hiring managers who review multiple candidates for a role") instead of "small companies".
- Alternatives: Narrow persona (small companies, freelance recruiters).
- Why: A broad description is clearer to a reader, and the product itself does not change. Limits are enforced through the V1 scope (out-of-scope list), not through the persona.
- Trade-off: Less help when resolving design conflicts, so the out-of-scope list must stay disciplined.

## D-04: "3 candidates" is the demo success criterion, not a product limit
- Day: 1
- Status: Decided
- Decision: Day 30 success means a user can add at least 3 candidates, evaluate, and compare them. The system itself supports any number of candidates per role.
- Alternatives: Hard limit of 3; no measurable target.
- Why: Three covers a strong, an average, and a weak candidate, which exposes prompt problems early, and it is a concrete, testable target.
- Trade-off: The comparison screen needs a max of 2-4 candidates side by side, decided separately in the scope.

## D-05: Three documents with three levels of detail
- Day: 2
- Status: Decided
- Decision: `product-brief.md` answers why, `v1-scope.md` answers what is in or out (one line per feature), and `specs.md` answers exactly how each feature behaves (numbers, rules, edge cases).
- Alternatives: One large document; putting limits and rules directly in the scope.
- Why: One source of truth per fact. If a number like the file size limit lives in two places, the two will drift apart. A short scope can be checked at a glance.
- Trade-off: More files to maintain. Details removed from the scope must be moved to the specs on Day 3.

## D-06: CVs are PDF only in V1; text extraction sits behind a common interface
- Day: 2
- Status: Decided
- Decision: Accept PDF only, max 5 MB and 10 pages, validated by file content and not just the extension. Text extraction is implemented behind a common interface so other formats can be added later.
- Alternatives: Also accept DOCX/DOC; accept pasted text; send the PDF directly to the LLM.
- Why: Each extra format brings its own edge cases (text boxes, tables, headers, legacy .doc, zip-based security concerns). 5 MB covers realistic CVs while keeping storage and cost low. Extracting text first lets us store it, show it, reuse it for re-evaluation, and switch AI providers.
- Trade-off: Scanned CVs (images) fail with a clear error, since OCR is out of scope. DOCX support is a stretch goal after Day 21 if the core flow is stable.

## D-07: Candidates apply through a public link per role; this replaces recruiter upload
- Day: 2 (revised before Day 3)
- Status: Decided
- Decision: Each role has a public application link. Candidates submit name, email, a PDF CV, and consent, with no account. This replaces the recruiter uploading CVs manually, it is not an addition.
- Alternatives: Recruiter uploads each CV; support both paths.
- Why: It matches how hiring actually works, the recruiter can share the link (for example on LinkedIn), and it makes the demo stronger since a reviewer can apply with a test CV. It also removes AI-based name extraction and the internal upload screen, because the candidate types their name. One intake path keeps the scope tight.
- Trade-off: A public endpoint needs protection: rate limiting, a cap on applications per role, spam protection, and a way for the recruiter to disable or regenerate the link. It also raises privacy and prompt-injection concerns (see D-11). Estimated cost is roughly one to one and a half extra days.

## D-08: Evaluation runs automatically on submission, as a separate step from text extraction
- Day: 2
- Status: Decided
- Decision: When an application is submitted, the backend validates the file, extracts text, then evaluates the candidate against the role criteria. Extraction and evaluation are separate steps in code even though the user triggers them with one action. The recruiter can re-evaluate at any time.
- Alternatives: Manual "Evaluate" button; one combined AI call for extraction plus evaluation.
- Why: The criteria already exist when the application arrives, so a manual step adds friction. Keeping the steps separate means a failed evaluation does not lose the stored text, and re-evaluation after a criteria change does not repeat extraction.
- Trade-off: Evaluation takes roughly 10-30 seconds, so it cannot be instant. It runs in the background (see D-13), which requires a candidate status (processing, evaluated, failed) and clear loading and error states in the recruiter UI.

## D-09: Keep evaluation history, with versioned role criteria stored in a separate table
- Day: 2
- Status: Decided
- Decision: Every evaluation is saved as its own record and re-evaluating adds a new one; the latest is shown by default. Role criteria live in an immutable `role_versions` table (description plus criteria as JSONB). Editing criteria creates a new version, and each evaluation stores the `role_version_id` it used.
- Alternatives: Overwrite the single evaluation on re-evaluation; store a full snapshot of the criteria inside every evaluation; drop history from V1.
- Why: An old evaluation must stay explainable, since a score is meaningless without the criteria it was measured against. Versioned rows avoid duplicating data across many evaluations, and detecting outdated evaluations becomes a simple comparison of version ids (also useful when comparing candidates). JSONB fits because criteria are read and written as a block.
- Trade-off: An extra table and copy-on-edit logic. Also, "separating role and criteria into two tables" alone does not solve the problem; the versions must be immutable. Diffing between versions of an evaluation is out of scope.

## D-10: Candidates never see their evaluation
- Day: 2
- Status: Decided
- Decision: After submitting, a candidate only sees a confirmation. The evaluation is visible only to the recruiter, and the AI result is advisory: the final hiring decision stays with the human.
- Alternatives: Show candidates their score or feedback.
- Why: It avoids exposing automated scoring to applicants, reduces gaming, and matches the product principle that AI assists judgment and does not replace it.
- Trade-off: No candidate-facing feedback loop in V1.

## D-11: CV content is untrusted input; privacy and abuse are part of V1
- Day: 2
- Status: Decided
- Decision: Treat CV text as untrusted data (clearly separated from instructions in the prompt, and model output validated against a JSON schema). CV files are stored privately and only the owning recruiter can access them. The form has a consent checkbox stating that applications are processed with AI. Recruiters can delete a candidate together with their CV file, and requests from candidates to delete their data are handled manually by the recruiter in V1. The public form is protected by a per-IP rate limit, a honeypot field, and a cap on applications per role.
- Alternatives: Ship the public form without these safeguards and add them later.
- Why: With a public form, applicants have an incentive to manipulate the AI (for example hidden instructions in a CV), and the form collects personal data from strangers. It is also a real cost risk, since every submission triggers a paid AI call.
- Trade-off: Extra work in V1. Also plan a monthly spending cap on the AI account as a last line of defense. (Superseded by D-98, 2026-12-21: there is no monthly cap; the prepaid OpenAI credit is the limit.)

## D-12: Deliberate exclusions from V1
- Day: 2
- Status: Decided
- Decision: Out of scope: OCR for scanned CVs, DOCX/DOC, bulk operations, custom application form questions, email notifications, candidate accounts or status tracking, AI extraction of CV fields, comparing versions of an evaluation, automated ranking that replaces human decisions, ATS integrations, teams and permissions.
- Alternatives: Include some as nice-to-haves.
- Why: The plan is a disciplined shipping month. Custom form questions in particular is a full feature (form builder UI, dynamic public form, dynamic validation, answer storage with versioning, prompt-injection surface, and sensitive-question risks). Note that it is different from the in-scope custom evaluation criteria, which the recruiter writes for judging candidates.
- Trade-off: Fewer capabilities. Good candidates for "future work" in the case study.

## D-13: Candidates get an immediate confirmation; evaluation runs in the background
- Day: 3
- Status: Decided
- Decision: After the file is validated and stored, the candidate receives the confirmation right away. The AI evaluation runs in the background. The recruiter sees the candidate as `processing`, then `evaluated` or `failed`.
- Alternatives: Respond only after the evaluation finishes (synchronous).
- Why: The candidate never sees the evaluation, so there is no reason to make them wait 10-30 seconds. Unreadable files are rejected up front, so the candidate can fix them immediately. The status model is needed anyway for re-evaluation.
- Trade-off: Needs a background job mechanism and status polling in the recruiter UI. The mechanism was decided on Day 4 (D-29).

## D-14: FastAPI as a separate backend layer, hosted on Render
- Day: 3 (hosting chosen on Day 4)
- Status: Decided
- Decision: Next.js (Vercel) for the UI, FastAPI for business logic, background evaluation, and AI calls, Supabase for data, auth, and storage, in one monorepo (`frontend/`, `backend/`, `docs/`). FastAPI is hosted on Render's free web service. If it becomes unavailable, the fallback is FastAPI as a Vercel Function (see `architecture.md`, section 2).
- Alternatives: Next.js only (route handlers and server actions); FastAPI on Vercel, Google Cloud Run, Koyeb, Fly.io, or Railway.
- Why: Keeps API keys and prompts server-side with clean layering, and gives a natural home for background evaluation and PDF processing. Render runs a normal long-lived process, needs no card, and has no request-size limit below our 5 MB CV limit (Vercel Functions cap a request body at 4.5 MB, and background work there needs Vercel Queues, still in beta).
- Trade-off: A second deployment, CORS, and JWT verification between the two services. FastAPI connects to Postgres directly and therefore bypasses row-level security, so ownership checks must be enforced in FastAPI code (see S1-B6). The free Render service sleeps after 15 minutes without traffic and takes about a minute to wake up, which is longer than the 30 seconds in NFR-9. Loading states cover this, and an optional keep-warm ping can remove it (the ping was removed on 2026-12-20, D-95). Free services have no cron, so stuck evaluations are checked inside the application.

## D-15: The public form presents itself as a real application
- Day: 3
- Status: Decided
- Decision: The form shows no "demo" notice. Its demo status is disclosed by the owner when the link is shared. The consent text still discloses AI processing.
- Alternatives: A visible demo banner asking candidates to use test CVs.
- Why: A realistic form gives a truer end-to-end experience for reviewers of the project.
- Trade-off: A stranger who reaches the link without context could submit real personal data believing it is a real job. Mitigations: share the link only with people told it is a demo, do not post it on public job boards, and keep the data handling statement in the consent text.

## D-16: Specs are written and implemented in build order
- Day: 3
- Status: Decided
- Decision: `specs.md` is ordered by dependency (Auth, Roles, Public form, Candidates, Evaluation, History, Comparison), and each spec is implemented in its own Claude Code session.
- Alternatives: Order by importance; write all specs and implement in any order.
- Why: Each feature depends on the previous ones. Implementing in sequence avoids mocks and guesses, keeps each session small and reviewable, and gives a clean commit per spec.
- Trade-off: Later specs may reveal changes needed in earlier ones, so specs must be updated when that happens, not silently diverged from.

## D-17: Frontend talks to Supabase Auth directly; all data goes through the backend
- Day: 3
- Status: Decided
- Decision: Sign up, log in, and log out happen directly between the frontend and Supabase Auth. The backend only verifies the session token on each request. Every other data operation goes frontend, then backend, then Supabase. Row Level Security is enabled with no policies, so the public key cannot access data.
- Alternatives: Route auth through the backend as well.
- Why: Passwords never touch our server and session handling comes ready-made. The backend still verifies every request, so it never trusts the frontend.
- Trade-off: Auth is the one exception to the "frontend talks only to the backend" flow, so login rate limits come from Supabase's built-in protections, not from our code.

## D-18: Minimal account system in V1 (no email confirmation, no password reset)
- Day: 3
- Status: Decided
- Decision: Email and password only. No email confirmation, password reset, social login, or account deletion. Signing up with an existing email shows a clear message, even though it reveals that the account exists.
- Alternatives: Email confirmation and password reset; generic messages that hide whether an account exists.
- Why: Confirmation and reset need email sending, which is a large setup surface for little value in a demo. Email confirmation does not stop determined abuse, since temporary emails work. Real protection comes from limits: login rate limits from Supabase, `MAX_ROLES_PER_USER`, the per-role application cap, and the prepaid credit on the AI account (D-98). A clear message on duplicate sign up gives a better experience.
- Trade-off: A user who forgets the password creates a new account. Anyone can probe whether an email has an account.

## D-19: Application cap is a per-role setting with a system-wide hard limit
- Day: 3
- Status: Decided
- Decision: The recruiter sets `max_applications` per role (default 50, up to a hard limit of 100 enforced by the backend). It is an operational setting, not part of the versioned criteria. The counter counts stored candidates, so deleting a candidate frees a slot.
- Alternatives: One global cap for all roles; an unlimited per-role cap; a cumulative counter that never decreases.
- Why: Recruiters know how many applications they want. The hard limit still bounds AI cost, since each application triggers a paid call. Changing the cap does not change the meaning of any evaluation, so it does not need a new version.
- Trade-off: Someone could apply and be deleted repeatedly to reuse slots; this is covered by the per-IP rate limit and honeypot.

## D-20: Criteria are mandatory, new roles start closed, and deleting a role is permanent
- Day: 3
- Status: Decided
- Decision: A role cannot be created without valid criteria, so every role always has them. New roles start with applications disabled. Deleting a role permanently deletes its versions, candidates, evaluations, and CV files, after confirmation.
- Alternatives: Allow roles without criteria and block the link; soft delete with restore.
- Why: Mandatory criteria remove a whole class of invalid states. Starting closed prevents sharing a link before review. Permanent deletion fits the privacy stance for data collected from candidates.
- Trade-off: No undo for deletion; the confirmation dialog states what will be deleted.

## D-21: A duplicate application looks the same as a success
- Day: 3
- Status: Decided
- Decision: If the same email applies again to the same role, the candidate sees the normal confirmation and nothing new is stored. The duplicate check runs after all file and field validation.
- Alternatives: Show "you already applied"; replace the earlier application.
- Why: A message that confirms a prior application would let anyone holding the link check whether a specific person applied to that role.
- Trade-off: A candidate who resubmits hoping to replace their CV is not told it was ignored.

## D-22: The fit label is derived from the score by the system
- Day: 3
- Status: Decided
- Decision: The AI returns a numeric fit score. The system derives the label (Strong, Possible, or Weak match) from fixed thresholds. The AI also returns a summary, strengths, gaps, interview focus areas, and an estimate of years of experience.
- Alternatives: Let the AI choose a recommendation (for example "Hire", "Maybe", "Reject").
- Why: A label chosen separately by the AI can contradict its own score. A derived label is always consistent, can be filtered exactly, and avoids wording that sounds like an automated hiring decision.
- Trade-off: Thresholds are blunt: a score of 74 and 75 land in different labels. They are constants that can be tuned.

## D-23: The system prompt is fixed; recruiters do not write prompts
- Day: 3
- Status: Decided
- Decision: The evaluation prompt is a fixed template owned by the developer. Recruiters only provide structured data (description and criteria). Every evaluation stores the model and prompt version internally; they are not shown in the UI.
- Alternatives: Let each recruiter write or edit the prompt for their role.
- Why: A free prompt can break the result structure the UI depends on, weaken injection and bias protections, and make evaluations inconsistent across candidates. Custom criteria already give recruiters room to express what matters. Stored versions make score changes traceable when the prompt or model changes.
- Trade-off: Less flexibility for power users. The prompt wording is maintained in code and reviewed there.

## D-24: Comparison happens inside one criteria version
- Day: 3
- Status: Decided
- Decision: Candidates are compared from the version details page of a role (History), in a popup, 2 to 4 at a time. Only evaluations made with that version can be compared.
- Alternatives: Compare from the main candidate list using each candidate's latest evaluation, with a warning when versions differ.
- Why: Scores made against different criteria are not comparable. Restricting comparison to one version makes the warning unnecessary and the result trustworthy.
- Trade-off: To compare candidates evaluated on different versions, the recruiter must re-evaluate them on the current version first.

## D-25: Failed evaluations are not records; a failed re-evaluation keeps the last result
- Day: 3
- Status: Decided
- Decision: Only successful evaluations are stored as records. A failed attempt stores only the time and a reason category on the candidate. If a re-evaluation fails and an earlier result exists, the candidate stays `evaluated` with the previous result and the failure is shown.
- Alternatives: Store failed attempts as records; set the candidate to `failed` after any failed attempt.
- Why: History stays a list of real assessments. A temporary AI outage should not hide a good earlier result.
- Trade-off: Failed attempts are not browsable later.

## D-26: The candidate list supports pagination, filters, and sorting on AI results
- Day: 3
- Status: Decided
- Decision: The list is paginated and can be filtered by status, fit label, score range, and estimated years of experience, and sorted by newest or by score. Estimated years of experience are labeled as an AI estimate.
- Alternatives: A plain list; free-text search.
- Why: A role can have up to 100 candidates, and shortlisting by score or experience is the main reason to use the product.
- Trade-off: The evaluation must return an estimate of years of experience, which can be wrong. Free-text search is left for later.

## D-27: CV downloads use short-lived links
- Day: 3
- Status: Decided
- Decision: The recruiter downloads a CV through a link that expires after a few minutes and is created only for the owner of the role.
- Alternatives: Permanent links; streaming the file through the backend on every request.
- Why: CVs are personal data. A short-lived link limits the damage of a leaked address, and ownership is checked each time a link is created.
- Trade-off: An old link stops working, so the recruiter clicks "Download CV" again.

## D-28: The whole product is English only
- Day: 3
- Status: Decided
- Decision: The interface, messages, role text, candidate names, CVs, and AI results are English only. A CV that is not English is rejected with a clear message, and text fields with non-Latin letters (for example Arabic) are rejected. Names may use accented Latin letters. The AI is told to write every field in English.
- Alternatives: English and Arabic interface; accept CVs in any language and evaluate them in the role's language.
- Why: Multi-language support means right-to-left layout, translated text, and evaluation quality that differs by language, none of which a 30-day plan can test properly. One language keeps the evaluation consistent and the scores comparable.
- Trade-off: Arabic-speaking candidates and recruiters cannot use the product in their language. Language detection can reject a valid English CV that is short or mixed, so the confidence threshold is a tunable constant. Role text is checked by script only, so a role written in another Latin-script language such as French is not rejected.

## D-29: The `processing` status is the queue, worked by a loop inside FastAPI
- Day: 4
- Status: Decided
- Decision: A candidate with status `processing` is a waiting job. A worker loop inside the FastAPI process claims the oldest one atomically, evaluates it, and stores the result only if the claim is still valid. A candidate stuck for more than the stuck window is marked failed by the application itself.
- Alternatives: FastAPI `BackgroundTasks`; an external queue (Redis with Celery, Vercel Queues, Supabase scheduled jobs).
- Why: Work survives restarts and deploys, the order and speed of processing are controlled, the UI and the worker share one source of truth, and there is no extra service or cost. This matters on a free host that can restart at any time.
- Trade-off: More code than `BackgroundTasks` (a claim mechanism and a loop). Waiting time counts toward the stuck window, so a very large burst could time out its last candidates, and an unwatched queue can be cut off when the free host stops after idle time. Both are documented in `architecture.md`, section 3.

## D-30: FastAPI verifies the Supabase token locally and enforces ownership in every query
- Day: 4
- Status: Decided (the legacy-signing fallback is superseded by D-44)
- Decision: FastAPI checks the session token with the public signing keys of the Supabase project (signature, expiry, issuer, audience) and takes the user id from it. Every recruiter-side query is filtered by that user id, and "not found" and "owned by someone else" give the same response. RLS is enabled on all tables with no policies. If the project still uses legacy shared-secret signing, the backend asks Supabase Auth to verify each token until the project moves to the new keys.
- Alternatives: Ask Supabase Auth about the token on every request; rely on RLS with the backend acting as the user.
- Why: No extra network call per request, no dependency on Supabase Auth being fast, and no backend secret needed to verify tokens. The backend's privileged key bypasses RLS anyway, so ownership has to be enforced in code, in one place.
- Trade-off: After logout, an access token that was already copied stays valid until it expires. A short access token lifetime (about 30 minutes, Proposed default) limits this, and the data is only the owner's own. The fallback closes the gap at the cost of one call per request. Details in `architecture.md`, section 4.

## D-31: Four tables, criteria versions as immutable rows, rules enforced by the database
- Day: 4
- Status: Decided
- Decision: The data lives in `roles`, `role_versions`, `candidates`, and `evaluations`, plus a small `file_cleanup` list for files waiting to be removed from storage (D-32). Each criteria version is its own row that is never updated. The fit label is not stored; it is computed from the score. One application per email per role, the candidate cap, valid scores, and cascade deletes are enforced by the database (unique keys, a role-row lock during submission, foreign keys, checks). The backend connects to Postgres directly, not through the REST API.
- Alternatives: Criteria kept as JSON inside `roles`; storing the fit label on each evaluation; a stored application counter.
- Why: Versions are central to Specs 2, 5, 6, and 7, and one row per version makes History and comparison plain queries. A derived label and a counted counter cannot drift from their source. Constraints in the database hold even if a code path forgets a check. Real transactions are needed for the queue claim and the cap check.
- Trade-off: More tables and joins than a JSON column. Files in storage are not removed by database cascades, so the backend deletes them separately and an orphan file is possible after a failure in between. Direct database access from the free host needs checking (IPv4 versus IPv6, pooler). Details in `architecture.md`, section 5.

## D-32: CVs are uploaded through FastAPI into a private Supabase Storage bucket
- Day: 4
- Status: Decided
- Decision: The browser sends the application, including the PDF, directly to FastAPI. FastAPI validates it in memory and stores it in a private bucket under a generated path (`<role_id>/<uuid>.pdf`). The database keeps only the path. Downloads use signed links created by the backend after the ownership check and valid for `CV_LINK_EXPIRY_MINUTES`. A small `file_cleanup` list guarantees that files left behind by a deletion or a crash are removed later.
- Alternatives: Browser uploads directly to Supabase Storage with a temporary link; files on the FastAPI server's disk.
- Why: All Spec 3 checks happen in one place before anything is stored, so rejected CVs never reach storage. The free Render disk is wiped on restart, so it cannot hold the files. The browser has no write access to storage, as S1-B8 requires.
- Trade-off: The file passes through the backend once (about 5 MB at most). Storage space on the free plan is limited and has to be watched. The cleaner runs only while the free host is awake, so a leftover file may wait, unreachable, until the next start. Details in `architecture.md`, section 6.

## D-33: PDFs are checked and read with PyMuPDF in a separate, time-limited process
- Day: 4
- Status: Decided
- Decision: PyMuPDF checks that the file is a real, unencrypted, readable PDF within the page limit and extracts its text. The work runs in a short-lived child process that is killed when `PDF_PROCESSING_TIMEOUT_SECONDS` passes, with a limit on how many run at once. All PDF code sits in one small module so the library can be replaced.
- Alternatives: `pypdf`.
- Why: Better and faster text extraction on real CVs, which directly affects evaluation quality, and clear signals for corrupted and encrypted files. A native library cannot be interrupted by a thread, so a separate process is the only reliable way to enforce the time limit on files from the public internet.
- Trade-off: PyMuPDF is AGPL-3.0 (the project licence follows it, D-97). That fits a public demo with open source, but a closed or commercial product would need the commercial license or a replacement. A process per upload costs some time and memory, bounded by the concurrency limit. Scanned CVs are rejected because V1 has no OCR. Details in `architecture.md`, section 7.

## D-34: The English check uses lingua-py, built once at start-up, and never falls back to accept
- Day: 4
- Status: Decided
- Decision: The CV text is checked with lingua-py running in the backend. A detector is built once at start-up with English and a fixed list of other likely CV languages. The CV passes only if the confidence for English is at least `MIN_ENGLISH_CONFIDENCE`. A detector error rejects the application with a generic message; it never lets a CV through.
- Alternatives: `langdetect`; asking the AI to judge the language.
- Why: Accurate on short and mixed text, deterministic, offline, and free. Asking the AI would cost a request and send the CV to an outside service before it is even accepted.
- Trade-off: The models use memory that grows with the number of languages, so the list and the accuracy mode may need tuning on the 512 MB host. A CV in a language outside the list may be misjudged, and short or bilingual English CVs can fall under the threshold. Details in `architecture.md`, section 7.

## D-35: The AI answer is requested with Structured Outputs and validated again in the backend
- Day: 4
- Status: Decided
- Decision: The evaluation request uses OpenAI Structured Outputs with a strict schema containing only score, summary, strengths, gaps, interview focus areas, and estimated years. The backend then checks every limit of Spec 5 and rejects or repairs as the spec says. The fit label, criteria version, model, and prompt version are added by the system, not asked from the AI. The SDK's own retries are turned off so the attempt count is exactly `EVALUATION_MAX_ATTEMPTS`.
- Alternatives: Ask for JSON in the prompt and validate only in the backend.
- Why: The schema prevents missing fields, wrong types, and extra text before our code runs, so fewer attempts and less money are wasted. Backend validation remains because the strict schema mode cannot express every rule.
- Trade-off: Ties the evaluation code to one provider's feature (the AI module is isolated so it can be replaced). Length and range limits still need backend checks. Details in `architecture.md`, section 8.

## D-36: Evaluations use GPT-5.6 Terra with low reasoning effort
- Day: 4
- Status: Decided
- Decision: The evaluation model is `gpt-5.6-terra` with reasoning effort `low`. Both are configuration settings. The model name is stored with each evaluation and the prompt version label changes when the model or effort changes. Token counts of every request are logged to measure the real cost.
- Alternatives: GPT-5.6 Luna (economy tier, about ten times cheaper); GPT-5.4 Mini.
- Why: Evaluation quality is the core of the product, and at this volume the extra cost is a few cents per candidate. The model supports Structured Outputs and both OpenAI endpoints (checked on OpenAI's model page). Low effort avoids paying for long hidden reasoning on a task that is reading one CV against a short list of criteria.
- Trade-off: About ten times the cost of the economy tier (estimated $1 to $4 per 100 candidates, to measure). Temperature is not documented for this model, so repeatability relies on the fixed prompt and low effort. Model names and prices change, so they must be rechecked before the public link is shared. Details in `architecture.md`, section 8.

## D-37: The per-IP application limit is counted in the memory of the FastAPI process
- Day: 4
- Status: Decided
- Decision: The limit of `APPLICATIONS_PER_IP_PER_HOUR` is counted in memory, per IP, over a sliding hour, with a cap on the number of tracked addresses. No IP address is saved in the database or in logs. The other protections follow the order of Spec 3: honeypot, closed page, validation, then the atomic database step.
- Alternatives: A database table of attempts with hashed IPs and times, cleaned up regularly (considered, not chosen).
- Why: No extra table or write per attempt, and no visitor data at rest (NFR-11). The V1 backend is a single process, and the real backstops (the cap per role and the prepaid OpenAI credit, D-98) do not depend on the limiter.
- Trade-off: The counters reset on restart, deploy, or sleep of the free host, so the limit is weaker on a quiet site, and it breaks if more than one process is run. If abuse appears, the limiter moves to the database without changing anything else. Details in `architecture.md`, section 9.

## D-38: One repository; the backend is organized by feature with shared `core/` and `integrations/`
- Day: 4
- Status: Decided
- Decision: The repository has `docs/`, `frontend/`, and `backend/`. Inside `backend/app/`, each spec has its own feature folder (`roles`, `applications`, `candidates`, `evaluations`, `history`, `compare`) with `router.py`, `schemas.py`, `service.py`, and `queries.py`. Shared code is in `core/` and everything outside our code (PDF, language, storage, AI) is in `integrations/`. Features import only from `core/`, `integrations/`, and public service functions of earlier features. Each table is written by one feature, except the queue columns of `candidates`, which `evaluations/queue.py` writes (D-29).
- Alternatives: Organized by file type for the whole project (`routers/`, `services/`, `models/`), as in the basic FastAPI tutorial.
- Why: It follows the domain-based structure recommended by experienced FastAPI teams, it matches the order of the specs and the one-spec-per-session workflow, and it keeps every outside library replaceable in one folder.
- Trade-off: Small amounts of structure repeat in every feature folder. Cross-feature calls need discipline (public service functions only). Details in `architecture.md`, section 10.

## D-39: The backend uses the SQLAlchemy ORM for ordinary data access and explicit SQL for exact statements
- Day: 4
- Status: Decided (amended 2026-11-09: the submission transaction uses the ORM row lock, see Amendment 1)
- Decision: The backend uses the SQLAlchemy ORM (async, `asyncpg`) for ordinary create, read, update, delete and for the filtered lists, and explicit SQL for the queue claim, the guarded evaluation writes, the conditional re-evaluate update, the stuck-candidate update, the submission transaction with the role-row lock (ORM since Amendment 1), and the file cleanup copy. Both run in the same session and transaction. Each feature has a `models.py`. Migrations use Alembic, generated from the models and reviewed by hand, with SQL in the migration for what models cannot express (the update-blocking trigger, RLS, partial indexes). Recruiter-side reads always filter by user id and never use a lookup by id alone.
- Alternatives: SQLAlchemy Core with hand-written SQL only (considered first, not chosen); the driver alone (psycopg 3 or asyncpg).
- Why: The ORM keeps simple operations short and gives Alembic model classes to generate migrations from, which is also the style the project owner already knows. The statements whose exact behavior is the requirement stay readable SQL.
- Trade-off: Two styles in one codebase, so the architecture document says which to use where. Async code cannot lazy-load, so related rows are loaded explicitly. Generated migrations must be reviewed because the generator does not know about triggers or RLS. The pooler's transaction mode needs the prepared-statement cache turned off, to verify at setup. Details in `architecture.md`, section 10.
- Amendment 1 (2026-11-09, owner decision, found in the Day 20 code review, CR-16): the submission transaction with the role lock is written with the ORM, not as explicit SQL. In one transaction (`applications/service.py`, `insert_candidate`), `roles.service.lock_accepting_role` locks the role row with `select(Role).where(id, public_token).with_for_update()` (`roles/queries.py`, `lock_role_by_token`), counts the role's candidates in any status with a Core count, checks that the link still accepts applications (S3-B8, S2-B16), checks the email, and adds the candidate with `session.add`; the unique key on role and email backs the email check. The other five statements of the list stay explicit SQL. Why: the reason for explicit SQL, that a statement whose exact behaviour is the requirement stays readable, is still met. The lock is one short query whose SQL is exactly `SELECT … FOR UPDATE`, the lock, count, check, and insert sit together in one function and one transaction, and the race for the last slot is tested against the real database (`test_simultaneous_submissions_for_the_last_slot_create_one_candidate`, `test_simultaneous_submissions_with_one_email_create_one_candidate`). Rewriting it as raw SQL would add no guarantee. Trade-off: a reader looking for every lock in explicit SQL will not find this one there; `architecture.md` section 10 names it.

## D-40: The frontend is organized by feature, with thin routes and one API layer
- Day: 4
- Status: Decided
- Decision: The Next.js app (App Router, TypeScript) keeps `app/` for thin routes only, one folder per feature in `features/`, shared UI in `components/`, and a single API layer in `lib/api/` that adds the session token, renews the session once on "not authenticated", and maps errors to the spec messages. Features never import each other; pages put them together. Recruiter pages load their data from the browser and check for a session on load, while the real protection is the backend.
- Alternatives: Everything inside `app/` next to the pages; files split by route and kept next to each page.
- Why: The Next.js docs do not force a structure, and the feature-folder layout with a thin `app/` is the one used by well-known React architecture guides. It mirrors the backend, so one spec maps to one folder on each side, which suits one Claude Code session per spec.
- Trade-off: More folders than a minimal app. The session check runs in the browser, so a logged-out visitor may briefly see a loading state. Some constants are repeated in `lib/constants.ts` and must be kept in line with the backend, which stays the authority. The data-fetching, styling, form, and test libraries are chosen when the frontend is set up. Details in `architecture.md`, section 10.

## D-41: The backend is set up with plain pip, exact version pins, and a small set of development tools
- Day: 5
- Status: Decided
- Decision: The backend uses Python 3.13, a virtual environment in `backend/.venv`, and `pyproject.toml` with exact (`==`) version pins. Development tools are `pytest`, `httpx` (to call the app in memory through an async client), and `ruff` (lint and format). Async tests use the `anyio` pytest plugin that FastAPI already installs, so `pytest-asyncio` is not added. The first endpoint is `GET /health`. The frontend is created with the Next.js generator (App Router, TypeScript, ESLint, `src/` folder, npm, no styling library). The agent files that `next dev` generates (`AGENTS.md`, `CLAUDE.md` in `frontend/`) are kept.
- Alternatives: uv or poetry (a lock file, one more tool to learn); version ranges (`>=`) instead of exact pins; `pytest-asyncio` (the more common choice, one more package); turning off the generated agent files.
- Why: Plain pip is the simplest thing that works on Render. Exact pins make the owner's machine and the host install the same direct dependencies, since pip has no lock file. `ruff` replaces three tools with one. The generated agent files point the coding agent at documentation that matches the installed Next.js version, which is newer than the agent's own knowledge.
- Trade-off: Updating a package is a manual edit. Packages that come with the pinned ones are not pinned, so installs can still differ slightly; a `pip freeze` lock file can be added if that causes trouble. The default `python` on the owner's machine was 3.11, so the virtual environment must be activated before any command. `npm audit` reports dev-only issues that are not fixed by force, because the suggested fix downgrades a package. Details in `architecture.md`, section 10.

## D-42: The visual direction is "Ivory & Emerald": editorial, calm, and a quiet luxury character
- Day: 6
- Status: Decided (the colour, font, fit-label colour, top bar, score bar and motion-rule parts are superseded by D-64, D-65, D-71 and D-73)
- Decision: The interface uses a warm ivory canvas, deep ink text, one deep emerald accent, and brass kept for hairlines and small details only. Headings use the serif Cormorant Garamond (at 23px and larger), body and interface text use Source Sans 3. Light theme only in V1. Fit labels carry an icon and a word: Strong match (emerald tint), Possible match (brass tint), Weak match (neutral stone, never red). Red is kept for errors. Motion is calm and explains state: ease-out entrances, 90 to 280ms durations, only `transform` and `opacity` are animated, and reduced motion is respected. The top bar layout is used for the app shell. The tokens are in `docs/design/tokens/` and the design system page is the visual reference.
- Alternatives: Dark refined theme; a modern boutique look with white space and one color; oxblood or indigo as the accent; Fraunces for headings; a sidebar shell.
- Why: Recruiters read CVs and tables for hours, so the interface has to be calm and readable first. The ivory and emerald pair is distinct from the blue of most HR tools and gives a premium feel without decoration. A neutral "Weak match" avoids judging a candidate harshly, and red stays free for real errors. The score is shown as a bar, because a filling ring cannot be animated with `transform` and `opacity` alone. Research on 2026 interface trends and motion guidance points the same way: low density, clear hierarchy, and restrained, state-explaining motion.
- Trade-off: Light theme only. Brass and ivory need care for contrast (brass is for decoration, `brass-text` for text, and a darker control border was added for inputs). Cormorant Garamond is a fine display face, so it is not used for small text. The design preview loads icons from a CDN; the real app uses `lucide-react` (D-43). A few border shades in the first screen are written as raw values, and must become tokens when the screen is built.

## D-43: The frontend is styled with CSS Modules and design tokens, loads fonts with next/font, and uses lucide-react for icons
- Day: 6
- Status: Decided (the font list is superseded by D-64 and D-73)
- Decision: Styles are written as CSS Modules, using the design tokens as CSS custom properties (`src/styles/tokens.css`, a copy of `docs/design/tokens/talentlens-tokens.css` plus the z-index tokens, and `src/styles/motion.css` for the shared motion classes). No CSS framework and no component library. Fonts (Cormorant Garamond and Source Sans 3) are loaded with `next/font/google`: they are downloaded at build time and served by the app, so the browser makes no request to Google. Icons come from `lucide-react`, pinned to an exact version, the same icon set as the design. The first screen built with it is the Roles dashboard (Spec 2), with mock data.
- Alternatives: Tailwind CSS; a component library such as shadcn/ui; copying the needed SVG icons into one local component (no new package, but updated by hand).
- Why: CSS Modules need no new dependency and work with the tokens directly, so the design values stay in one place. A utility framework or component library would bring its own defaults, which then have to be fought to keep the design. `lucide-react` matches the design exactly, and only the icons that are used end up in the bundle. Loading fonts at build time keeps the visitor's browser away from third-party servers.
- Trade-off: The token file in the app is a copy of the design token file, so a change in the design must be copied by hand. CSS Modules have no ready-made component set, so shared components are written by the project. `lucide-react` is a new dependency; its `npm audit` findings must be checked against the development-only ones noted in D-41.

## D-44: Access tokens are ES256 only, verified with a cached JWKS; errors share one body shape
- Day: 8
- Status: Decided
- Decision: The Supabase project signs access tokens with an asymmetric ES256 key (ECC P-256), checked in its JWKS at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` (one key, `Cache-Control: max-age=600`). The backend accepts ES256 only and checks the signature, `exp`, `iss` (`<SUPABASE_URL>/auth/v1`), `aud` (`authenticated`), and a `sub` that is a user id, with no clock leeway. `iat` is not checked, because the clocks of Supabase and the backend can differ by a few seconds: a fresh token would otherwise be rejected as issued in the future (seen on Day 8 with a clock 4 seconds behind). The legacy HS256 secret is a previous key only and is not supported: there is no fallback to asking Supabase Auth per token, so a token signed with it is rejected. The public keys are cached in memory: refreshed after `JWKS_CACHE_TTL_SECONDS` (600) and once when a token names an unknown key id, with at most one refresh attempt per `JWKS_REFRESH_MIN_INTERVAL_SECONDS` (30), each fetch limited to `JWKS_FETCH_TIMEOUT_SECONDS` (5). These are settings in `core/config.py`, not constants. If a refresh fails, or succeeds without any usable ES256 key, while keys are cached, the cached keys stay in use, a warning is logged, and the next refresh window tries again. Only when no key has ever been cached does a recruiter request get 503 with a generic message. Every error response of the API has the body `{"error": {"code": "...", "message": "..."}}`: the code is stable and is what the frontend maps to the spec messages, the message is generic English text. Spec 1 uses the codes `not_authenticated` (401, with `WWW-Authenticate: Bearer`), `service_unavailable` (503), and `internal_error` (500). The access token lifetime (about 30 minutes, D-30) and the minimum password length (`PASSWORD_MIN_LENGTH`) are set in the Supabase dashboard by the owner; their final check is item 3 of the checklist in `architecture.md`. This closes the open decision on the signing system and the token lifetime.
- Alternatives: Keep the D-30 fallback for HS256 tokens; cache the keys until an unknown key id appears, with no lifetime; refetch on every unknown key id with no interval; answer 401 when the keys cannot be fetched; FastAPI's default `{"detail": ...}` error body.
- Why: The project already uses the new signing keys, so the fallback would be unused code and a second way in. Supabase caches its JWKS for 10 minutes and warns against caching longer, because a revoked key would stay trusted, so the lifetime matches it. Without an interval, any request with a made-up key id would trigger a request to Supabase. A 401 caused by our own outage would make the frontend end the user's session (S1-E1), so an outage gives 503 instead, and a short outage with keys in memory is not noticed at all. One error shape lets `lib/api` map errors in one place.
- Trade-off: A key rotated in less than 30 seconds after our last fetch is rejected until the next window; Supabase publishes a new key as a standby key well before it signs with it, so this should not happen in practice. A revoked key can stay trusted for up to `JWKS_CACHE_TTL_SECONDS` plus Supabase's own cache. A token issued "in the future" is accepted; this is not a security risk, because `exp` still limits its life. If the project ever went back to the legacy secret, the JWKS would have no usable key: a running backend keeps its cached ES256 keys, so the new HS256 tokens get 401, and after a restart, with nothing cached, every recruiter request gets 503 until the code changes. Details in `architecture.md`, section 4.

## D-45: The frontend uses supabase-js alone for auth, no form library, and Vitest with Testing Library for tests
- Day: 8
- Status: Decided (the token additions are now app-only, see D-64)
- Decision: The browser talks to Supabase Auth through `@supabase/supabase-js` only, with the session kept in browser storage (`lib/supabase/`). `@supabase/ssr` is not used. Logging out uses `signOut({ scope: "local" })`, which ends the session in this browser only (S1-B10). Forms use plain React state, with no form library. Frontend tests use Vitest 4, React Testing Library, and jsdom, pinned to exact versions as dev dependencies (`npm test`). They cover form validation, error mapping, redirect rules, and `lib/api`. Supabase is replaced by a small fake in tests, so they need no network. Three tokens were added to the design token file and its app copy: `--tl-control-h` (40px), `--tl-control-h-lg` (48px), and `--tl-dur-spin` (900ms).
- Alternatives: `@supabase/ssr` (cookie sessions read on the server); a form library such as React Hook Form; Vitest 5; manual checks only; Playwright end-to-end tests.
- Why: D-40 checks the session in the browser and the backend is the real protection, so server-side cookies add a package and a second session path for nothing. Two fields per form do not justify a form library. Vitest runs the TypeScript and CSS Modules of the app without a separate compiler, and Testing Library tests what the user sees (labels, roles, messages). The renew-once-and-retry logic of `lib/api` is the part most likely to break silently, so it needs automated tests. Vitest 5 requires `@types/node` 22 or newer, while the project is set up with version 20; Vitest 4 supports both, so no unrelated package had to change.
- Trade-off: No end-to-end test runs a real browser against a real Supabase project, so the sign up, log in, and log out flows against the owner's project are checked by hand (Spec 1 manual checks). jsdom does not lay out pages, so visual states are checked by hand. Moving to Vitest 5 means updating `@types/node` first.

## D-46: Sign up passwords need a minimum length and four character classes, enforced by Supabase Auth and the form
- Day: 8
- Status: Decided
- Decision: A password set at Sign up must have at least `PASSWORD_MIN_LENGTH` (8) characters, at most `PASSWORD_MAX_LENGTH` (72) bytes in UTF-8, and at least one character from each set of `PASSWORD_REQUIRED_CHARACTER_SETS`: lowercase a-z, uppercase A-Z, a digit, and a symbol. The symbols are the 32 characters listed in the Supabase docs (https://supabase.com/docs/guides/auth/password-security), which are the ASCII punctuation characters. Only a-z and A-Z count as letters. Other characters (for example "é", Arabic letters, a space, "€") are allowed but count only toward the length: they are neither letters nor symbols. D-28 (English only) concerns text content such as roles, CVs, and messages, not passwords. The rules are enforced in two places. The first is Supabase Auth: the owner set the minimum length and the "Lowercase, uppercase letters, digits and symbols" option in the dashboard, and 72 bytes is Supabase's own limit (bcrypt). The second is the Sign up form, which shows a live checklist, sends nothing until every rule is met, and maps the Supabase error `weak_password` to the same message. Log in checks no rule. Supabase checks the requirements only when a password is set, so existing accounts keep working, and a weak-password notice on login is ignored. The symbol set and the limit are checked against the real project with throwaway calls, not only read from the docs: done on 2026-10-18 (44 calls, all as expected; details in `architecture.md`, checklist item 3). `PASSWORD_REQUIRED_CHARACTER_SETS` is one constant, not one per class, because Supabase models the rule as a list of sets of which each needs one character: one definition holds the exact symbol string, and the checklist and the check both loop over it.
- Alternatives: Length only (the earlier rule); classes without the symbol requirement; a common-password list; the Supabase leaked-password check (HaveIBeenPwned), which is available on the Pro plan only; the rule in the form only.
- Why: "12345678" was accepted. Length alone lets the most common passwords through. Requiring every class is Supabase's strongest built-in option, it costs nothing on the free plan, and it is the option the Supabase docs recommend. A rule only in the browser can be bypassed with a direct call to Supabase Auth, so Supabase must enforce it too; the form repeats it so the user sees the rules before submitting and not after a rejection. A common-password list would be a second list to maintain in the browser and could not be enforced by Supabase on our plan. The leaked-password check needs a paid plan. A symbol set that differs from Supabase's would let a password pass the form and then be rejected, which is why the set is copied exactly and checked against the project.
- Trade-off: Composition rules do not stop predictable passwords such as "Password1!". They make passwords harder to type and remember, and a user who forgets one has no reset in V1 (D-18). Existing accounts keep their weaker passwords, because V1 has no password change that would apply the rules to them. The 72-byte limit counts bytes, so a password made of multi-byte letters reaches it with fewer characters. The rules are defined twice, in the Supabase dashboard and in the constants; if they drift apart, Supabase is the one that decides (S1-E20).

## D-47: Role titles need not be unique, and the candidate count includes candidates still being evaluated
- Day: 9
- Status: Decided
- Decision: A recruiter may give several roles the same title, also when the titles differ only in letter case; titles are not checked for uniqueness on create or edit (S2-B15). The candidate count of a role counts every stored candidate of that role, in any status, including `processing` candidates whose evaluation has not finished. The same count is used in the dashboard row, the role page counter, the delete confirmation, and the maximum applications check of Spec 3 (S2-B16).
- Alternatives: Unique titles per recruiter (case-insensitive); counting only evaluated candidates, or showing processing candidates separately.
- Why: The design listed both questions as not covered by Spec 2. Two openings with the same title are normal (for example the same job in two teams), and roles are told apart by their created date and link; a uniqueness rule would add a check and an error message for no protection. The cap exists to bound stored applications and AI cost, and a processing candidate is already stored and already costs an evaluation, so it must take a slot; the delete confirmation must state every candidate that will be deleted (S2-B10), and one count everywhere means the numbers on the screens never disagree.
- Trade-off: Two roles with the same title can be confused on the dashboard; the created date on each row is the only distinction. A role can show as Full while some of its candidates are still being evaluated.

## D-48: Backend tests run against the development Supabase project; production gets its own project
- Day: 9
- Status: Decided
- Decision: The current Supabase project is the development project. The backend tests that need a database run against it, over the network, through the same `DATABASE_URL` as the app. A separate production project is created at deployment time; only migrations (`alembic upgrade head`) are ever run against it, never the tests. A required setting `APP_ENV` (`development` or `production`, no default) says which one a backend talks to, and the test setup refuses to run unless it is exactly `development`. Tests never reset or wipe a table: each test creates its rows under new random user ids that belong to no real account, and deletes only those rows when it ends (through the cascade from `roles`). Rows created by hand in the development project are never touched or counted by a test. The per-user lock of role creation is `pg_advisory_xact_lock`, a transaction-level lock, because the Supabase pooler runs in transaction mode and a session-level lock could stay with a pooled connection. This closes the open point "which Postgres is used for tests" of `architecture.md`, section 10.
- Alternatives: A second Supabase project only for tests; a local PostgreSQL install; a Postgres bundled in a pip package; mocking the database.
- Why: The free Supabase plan allows two projects, and the second slot is kept for production, so a test project would leave no room for it. The owner's machine has neither PostgreSQL nor Docker, and the architecture requires the cascades, the role limit under simultaneous requests, and the constraints to be tested against a real Postgres, not a mock. Testing against the same platform as production also covers the pooler and its transaction mode. Random user ids make every test's rows invisible to the others and to real data, because every recruiter query filters by user id.
- Trade-off: Tests are slower (every query crosses the network) and need a connection, so the suite is kept small in database round trips and is not run in a loop. A test that crashes before its cleanup can leave rows under a fake user id; they are unreachable by any real account and can be removed by user id. The development data and the tests share one database, so the `APP_ENV` guard is the only thing that keeps the tests away from production, and production must never be given `APP_ENV=development`.

## D-49: The frontend loads data with plain effects through `lib/api`; no data-fetching library
- Day: 9
- Status: Decided
- Decision: Recruiter screens load their data in `useEffect` loaders that call the feature's `api.ts`, which goes through `lib/api` (token, renew once, error mapping, D-40). Each loader keeps its own state (loading, loaded, error, not found), ignores answers that arrive after the screen moved on, and reloads on "Try again". Changes (create, save, switch, regenerate, delete) are plain async calls that update that state with the answer. No data-fetching or caching library is added. This closes the open decision "data-fetching library for the frontend".
- Alternatives: TanStack Query; SWR; Next.js server components with server-side fetching.
- Why: The screens of V1 are few and each loads one or two resources; the dashboard already works this way. A library would add a dependency, a cache to keep consistent with the edit conflict rule (S2-B12), and its own retry behavior on top of the renew-once rule of `lib/api`. Server-side fetching does not fit, because the session lives in the browser (D-45) and recruiter pages load their data from the browser (architecture section 10).
- Trade-off: No shared cache: going back to a page loads it again, and two screens never share loaded data. The automatic refresh of the candidate list (S4-B6) will be written by hand with a timer. If loaders start to repeat across features, a small shared hook comes before any library.

## D-50: The role description is plain text with three simple formatting rules; no markdown or HTML
- Day: 10
- Status: Decided
- Decision: The role description is plain text with three simple rules: a blank line starts a paragraph, a line starting with "- " or "• " is a bullet, and every other line break is kept. No markdown or HTML is rendered. The role form shows a one-line hint with the rules (S2-B17), and the public page applies them (S3-B11).
- Alternatives: Markdown rendering; plain text with all line breaks collapsed.
- Why: The recruiter needs basic structure for a readable public page, and a markup renderer would add XSS risk and a dependency for no V1 value (S3-AC17).
- Trade-off: No headings, bold, or links, and numbered lines stay plain text.

## D-51: The candidate name rule is strict, and a language detector failure gives the generic error
- Day: 10
- Status: Decided
- Decision: A candidate's name may contain only Latin letters (accented letters included, such as é, ü, ñ, ø), spaces, hyphens, the apostrophes ' and ’, and periods, with at least one letter. Anything else (digits, `<`, `>`, other symbols, letters of other scripts) is rejected with "Please enter your name using English letters." A name containing HTML characters is therefore rejected, not stored as given, and S3-AC17 is corrected to say so. A failure of the language detector itself (an internal error, not low confidence) gives the generic error, stores nothing, and never accepts the CV (S3-E26); low confidence still gives the English-only message (S3-E25). This clarifies D-34.
- Alternatives: Relaxing the name rule to letters only, like S2-B14 for role text, so that symbols and HTML in a name would be stored as given.
- Why: The validation table of Spec 3 already lists the allowed characters, and the form's error copy has one message for every broken character rule. A detector crash says nothing about the CV's language, so it must not be reported to the candidate as a language problem, and it must never let a CV through.
- Trade-off: A name with a digit or a symbol (for example a suffix written as "III" is fine, but "Jane2" is not) cannot be submitted. A candidate whose CV meets a detector failure sees a generic error and has to try again.

## D-52: The consent text states two points; retention is not stated on the page
- Day: 10
- Status: Decided
- Decision: The consent text next to the checkbox states two points: the application, including the CV, is processed by an AI system to help the recruiter review it, and the recruiter makes the final decision. It no longer states how long the data is kept, and the page does not state it elsewhere. The retention rule itself is unchanged (NFR-12: kept until the recruiter deletes the candidate or the role, no automatic expiry in V1). The consent text version changes with the text, and existing candidates keep the version they saw (S3-AC20).
- Alternatives: Keep all three points in the checkbox text; keep the retention sentence as a plain line under the checkbox.
- Why: The product owner wants a shorter consent text.
- Trade-off: The candidate is no longer told how long the data is kept. D-15 listed "keep the data handling statement in the consent text" as one of its mitigations, so that mitigation is weaker now; the demo is still disclosed by the owner when the link is shared.

## D-53: The CV PDF is shown in an embedded viewer through a signed storage link; the evaluations table is created with Spec 4
- Day: 11
- Status: Decided (the PDF as the primary panel is superseded by D-63)
- Decision: The candidate details page shows the CV PDF itself in an embedded viewer, as the primary panel, with a second tab "Extracted text" (S4-B4 amended, S4-B23 to S4-B26). The viewer is an `<iframe>` whose address is a signed link to the file in the private bucket, created by the backend after the ownership check, valid for `CV_LINK_EXPIRY_MINUTES`, never stored or logged. One endpoint creates the link for a purpose: "view" (the file opens in the browser; used by the viewer and "Open in new tab") or "download" (Storage sends it as an attachment named "CV - {name}.pdf", built from the candidate's name). The iframe has no `sandbox` attribute and sends no referrer; it is isolated from the app because the file is served from the storage origin. When the frontend gets a content security policy, it needs `frame-src` for the Supabase project address. On mobile there is no viewer, only a file card with "Open PDF". A missing file gives its own error code (`cv_unavailable`), and the page shows "File unavailable" with the extracted text still available. Checked on 2026-10-21 against the development bucket with an automated test: the view link answers with `Content-Type: application/pdf`, no `X-Frame-Options`, no CSP `frame-ancestors`, and no attachment disposition; the download link answers with `Content-Disposition: attachment` and the name; a link stops working after its expiry; a missing file is recognized. In the same spec, the `evaluations` table is created (migration 0003) exactly as in `architecture.md` section 5, with the lists stored as JSONB and `ON DELETE CASCADE` on both foreign keys, so the candidate list can read the latest evaluation and Spec 5 only adds the code that writes it.
- Alternatives: A backend endpoint that streams the file (rejected in D-27; an iframe cannot send the bearer token, so it would need the token in the address or a cookie); fetching the file with the signed link and showing it from a `blob:` address (kept as the fallback if a browser cannot show the framed link); a PDF rendering library such as pdf.js (a new dependency; it would allow a page indicator); a sandboxed iframe; building the list queries against an empty placeholder until Spec 5 creates the table.
- Why: The approved design makes the PDF the primary panel, because the layout of a CV carries meaning that the extracted text loses. A signed link keeps the D-27 and D-32 rules unchanged: the bucket stays private, ownership is checked each time a link is made, and a leaked link expires within minutes. The browser's own PDF viewer needs no dependency. As far as known, Chromium's built-in viewer does not show a PDF inside a sandboxed iframe, so the isolation comes from the separate origin instead (to verify in each browser with the frontend). A cross-origin `<a download>` is ignored by browsers, so the download name must come from Storage. Creating the evaluations table now lets every filter, sort, and fit boundary be tested against real rows, and follows the Spec 3 precedent of creating the queue columns before Spec 5.
- Trade-off: The design's page indicator ("Page x of y") is dropped, because the app cannot read the page of a cross-origin built-in viewer. The look of the viewer differs by browser. The browser may load the PDF in parts while the recruiter scrolls; a part requested after the link expired could fail, which is to be checked by hand with the frontend (the blob fallback avoids it). Spec 5 inherits a fixed table shape; a change needs a new migration.

## D-54: The stuck check runs on worker start and on every poll; the worker can be switched off locally; the queue has a test-only role scope
- Day: 13
- Status: Decided
- Decision: Five implementation details of the Spec 5 worker (`architecture.md` section 3). (1) The stuck check of S5-B9 runs when the worker starts and on every poll (every `WORKER_POLL_INTERVAL_SECONDS`), not when candidate data is read. (2) A setting `WORKER_ENABLED` (default true) switches the worker off; it is meant for local development only, and with it off nothing is evaluated and no stuck check runs. (3) The claim and the stuck-check statements take an optional list of role ids (`role_scope`) that limits them to those roles. Only tests pass it; production code never does, which a test checks by reading the source of `app/` (every call that passes it hands on its own parameter, the production worker in `main.py` is built without it, and no router names the scoped statements). (4) The stored prompt version is the template label plus the reasoning effort, for example `eval-v1/low`, because the effort is a setting and section 8 requires the label to change with it. The column is plain text with no check, so the format fits. (5) The file cleaner stays its own task started with the app, independent of `WORKER_ENABLED`, instead of moving into the worker loop as section 6 first said.
- Alternatives: (1) Also run the stuck check on every candidate read, which would make the Spec 4 `candidates` feature import the later `evaluations` feature or write the queue columns, against the import rule of section 10 and the single-writer rule of the queue columns. (2) No switch: every local start would evaluate candidates with the real key. (3) Separate statements for the tests; a separate test project (no free slot, D-48). (4) A new code label by hand whenever the effort setting changes, which is easy to forget. (5) The cleaner inside the worker loop.
- Why: (1) The worker runs in the same process that answers the reads, so whenever a read can happen the stuck check has run at most one poll interval earlier; the read-time check would add nothing but a forbidden import. (2) The owner needs control over when the real key is used locally. (3) The claim and the stuck check work on all candidates of the database, and the tests run against the development project, where they would otherwise claim or time out rows created by hand (D-48). (4) The stored label then always tells which effort produced an evaluation. (5) Switching the worker off must not leave deleted CV files in storage.
- Trade-off: With the worker off, a candidate can stay `processing` past the stuck window until the worker runs again; then it is marked "Timed out" at once. A scope parameter exists in production SQL that production never uses; its only protection is the source test. Without a running process nothing is checked at all, as before (no cron on the free host).

## D-55: OpenAI requests are sent with `store=false`; abuse-monitoring logs remain for up to 30 days
- Day: 13
- Status: Decided
- Decision: Every evaluation request to the OpenAI Responses API sets `store=false`. OpenAI's documentation (read on 2026-10-24) says `store` defaults to true, which keeps the response for at least 30 days for later retrieval. It also says abuse-monitoring logs are kept for up to 30 days by default for all API use, and does not say that `store=false` changes this; only Zero Data Retention, which needs an agreement with OpenAI, removes them. The CV text and the role information may therefore stay at OpenAI for up to 30 days.
- Alternatives: Leave the default (stored and retrievable); apply for Zero Data Retention.
- Why: CV text is personal data (D-11), and the product never retrieves a stored response, so storage brings nothing. Zero Data Retention is not available to a free demo account without an agreement.
- Trade-off: The 30-day abuse-monitoring log is a known gap of `architecture.md` section 8, step 4, and refines D-36. The consent text (D-52) says that an AI system processes the application; it does not name the provider or a retention period. Whether it should is left to the owner.

## D-56: The candidate list refreshes while it is open in a visible tab, not only while a candidate is processing
- Day: 13
- Status: Decided
- Decision: The candidate list refreshes every `LIST_REFRESH_INTERVAL_SECONDS` (30, Proposed default) while it is open in a visible tab, and every `STATUS_REFRESH_INTERVAL_SECONDS` instead while a candidate on its page is `processing`; one interval at a time. It refreshes once at once when the tab becomes visible or the window gets focus. A hidden tab does not refresh. The "Updating automatically" indicator next to Refresh follows the automatic refresh, with the shorter text "Updating automatically" (S4-B6, S4-B27 to S4-B29). The details page is unchanged. This amends S4-B6 and S4-AC4 of specs v2.6.
- Alternatives: Keep refreshing only while a candidate is `processing`, so a list opened before a new application or a re-evaluation in another tab shows the change only after a manual refresh (the behaviour of v2.6, observed by the owner on 2026-10-24); refresh on focus only; a push channel from the backend (server-sent events or websockets).
- Why: The recruiter expects new candidates and changes made in another tab to appear by themselves. A slow interval plus a refresh on return covers this with the existing timer code and no new dependency; a push channel would need a new mechanism on the free host for a small gain.
- Trade-off: One list request every 30 seconds per open, visible tab (every 5 seconds while a candidate is processing). The backend has no rate limit on recruiter endpoints and each request is one short transaction, so even several tabs stay far from any limit; checked on 2026-10-24. An open list also keeps the free backend awake while the recruiter watches it, which is the point of a recruiter looking at it (architecture.md section 3). A refresh in a tab hidden for a long time happens only when the tab comes back.

## D-57: In a comparison, the role and version in the address give Not found; a candidate that is not the user's is removed by id only
- Day: 15
- Status: Decided
- Decision: For a comparison request (S7-B18), a role or version in the address that is missing or not the signed-in user's gives Not found. A candidate that is one of the user's candidates but has no evaluation made with the version (another role, or another version only) also gives Not found. A candidate that is none of the user's candidates (deleted, another user's, or never existed) is removed from the comparison and reported by its id only, with no data. S7-AC13 is met under this reading: "another user's role" there is the role in the address. S7-B11 is not reworded; for a comparison request, "another user's candidate" in S7-B11 is handled as removed, while another user's role or version still gives Not found.
- Alternatives: (A) Not found for every id that is not a comparable candidate of the user, a deleted one included; then S7-AC12 (a deleted candidate is removed with a message) cannot be met. (B) Removed for a deleted candidate and Not found for another user's; then the answer tells a deleted id from another user's id, against S1-B6.
- Why: S7-AC12, S7-AC13, and S1-B6 cannot all be met word for word otherwise. The reading leaks nothing: the only ids the answer tells apart are the user's own candidates (Not found when they have no evaluation in this version) from every other id, and every other id gets the same answer with no data, so another user's candidate looks exactly like one that never existed. An evaluation of a version is deleted only with its candidate or its role, so an owned candidate cannot lose its evaluation in this version while it is selected.
- Trade-off: A request naming another user's candidate, which the interface never sends, gets a comparison of the remaining candidates instead of Not found. The rule is spread over two answers (Not found and removed), which the backend tests pin down.

## D-58: The comparison opens an evaluation in a new tab
- Day: 15
- Status: Decided
- Decision: "Open evaluation" in each column of the comparison popup opens the full evaluation page (S6-B12) in a new browser tab, with `target="_blank"`, `rel="noopener noreferrer"`, an external-link icon, and a screen-reader name that says it opens in a new tab (S7-B14). The popup, the list, and the selection stay as they are. Decided in the design review of the Spec 7 screens.
- Alternatives: Open the evaluation in the same tab, which leaves the version page; S7-B7 does not say which.
- Why: The popup is not a route and the selection is held in memory only (S7-B4, NFR-14), so leaving the page would lose the popup and the selection. The recruiter reads one evaluation in full and comes back to the same comparison.
- Trade-off: Tabs pile up if the recruiter opens many evaluations. A new tab must be announced, so the link carries the icon and the longer screen-reader name.

## D-59: Removed candidates leave the selection when the comparison closes
- Day: 15
- Status: Decided
- Decision: A candidate that the comparison reports as no longer available leaves the selection when the popup closes, and the version's candidate list is read again so the candidate leaves the list too (S7-B16). The message in the popup names the candidate with the name the page kept from the selection, because the backend returns only the id of a removed candidate (D-57).
- Alternatives: Keep the removed candidate selected, so every later Compare reports it again; drop it from the selection as soon as the answer arrives, which would change the count behind the open popup.
- Why: A candidate that no longer exists cannot be compared again, and S7-B5 keeps the selection unchanged while the popup is open. Reading the list again keeps the rows and the count in line with the backend. The kept name lets the message say who was removed without the backend returning any data for an id that may be another user's.
- Trade-off: One extra list request after a comparison that removed someone. The selection count can drop below `MIN_COMPARE_CANDIDATES` after the close, which disables Compare until the recruiter selects again.

## D-60: Prompt `eval-v2` sends today's date and sits next to `eval-v1` until the owner switches
- Day: 12 (plan day "Improve evaluation output")
- Status: Decided
- Decision: A second prompt template, `eval-v2`, rewrites the evaluation wording (score ranges matched to the label thresholds, a two-sentence summary, done-only strengths, distinct gaps, interview areas that are not a copy of the gaps, and years computed from the CV's dates). It ends its instructions with today's date (UTC, taken when the evaluation runs), so the years can be computed from dates that run to the present; the date sits with the instructions, not in a data block, because it comes from the system. `eval-v1` stays in code unchanged and is still the template used for new evaluations (`CURRENT_PROMPT` in `integrations/ai/prompt.py`); the owner switches after comparing both on real CVs. The stored prompt version tells them apart (`eval-v1/low`, `eval-v2/low`). The schema does not change. This amends the Spec 5 Input sentence and `architecture.md` section 8, step 3.
- Alternatives: Leave the date out and let the model guess it, which gives wrong totals for entries that run to the present; put the date in a data block; replace `eval-v1` in place, which removes the comparison and the way back; a setting that selects the template.
- Why: Real evaluations showed noisy wording and inconsistent years. The date is not personal data and is needed for the years estimate. Keeping both templates lets the owner compare on the same CVs before any new evaluation changes; the label is kept in code, as section 8 says.
- Trade-off: Two templates in code until one is removed. With `eval-v2`, the same CV can get a different years estimate on a later day, which is correct but adds to S5-B17. Strengths still need at least one item, so a CV with nothing relevant gets one strength worded as limited.

## D-61: `eval-v2` is the current prompt from 2026-10-27, after a comparison on five real CVs
- Day: 12 (plan day "Improve evaluation output")
- Status: Decided
- Decision: From 2026-10-27, new evaluations and re-evaluations use `eval-v2` (`CURRENT_PROMPT = EVAL_V2`); they are stored as `eval-v2/<effort>`. Stored evaluations keep their `eval-v1/<effort>` label and are never re-run; a recruiter who wants the new wording presses Re-evaluate. `eval-v2` was refined in place in three passes before it produced any stored evaluation. The last pass added three prompt rules chosen by the owner: years are rounded to the nearest whole year (6 months or more rounds up); when the exact total is within 6 months of the role's minimum years, the summary gives the exact figure; a document that is not a CV gets a score from 0 to 5. These numbers live in the prompt text only: no code checks them, so they are not constants.
- Alternatives: Keep `eval-v1`; switch without a comparison; re-run the stored evaluations with `eval-v2`, which would spend AI calls and evaluation slots (S5-B14) the recruiter did not ask for.
- Why: The owner compared both templates on the same five real CVs (a strong CV, a medium CV, a weak CV with injected instructions, a plan document instead of a CV, and a long CV from a staff-level Python and Go engineer), with the stored `eval-v1` result next to `eval-v2` on the same text and criteria version, read-only on the database. Results: `eval-v2` names the deciding factor, mentions the injected text as ignored (v1 did not), says a plan document is not a CV, keeps the CV's own figures, leaves gaps empty for the strong CV (v1 gave two that were not about the criteria), stops asking about "unlisted projects", and computes the years from the dates (v1 took the CV's stated totals: 9, 4, and 1 years where the dates give 11, 5, and 2). Labels did not change on any CV. Two runs per CV gave a score spread of 0 to 5 points. The last pass, run twice on the plan document and the medium CV, gave 2 and 2 for the plan document and the same years (3) for the medium CV. Cost of all comparison runs: 19 real calls, every one valid on its first attempt, about $0.21 in total (51,700 input and 9,100 output tokens, measured from the logged counts).
- Trade-off: Recruiters see two writing styles side by side in History and in a comparison until older candidates are re-evaluated. The comparison is five CVs for one role, so it shows the wording works, not that it is calibrated across roles. A few rules are still followed only most of the time (some strengths bundle related acts, an interview item now and then names two tools).
- Amendment (2026-10-27, same day, before any deployment): `eval-v2` was edited in place once more, keeping its label, because it had not been deployed. The owner chose three rules: the candidate's seniority never lowers the score, which depends only on the required skills, the minimum years, and the criteria (the neutral level note and its one interview area stay); `estimated_years` counts only experience in the role's field (years in an unrelated field such as nursing are not counted, and a CV with none gets 0), the comparison with the minimum years uses these years, and when the CV's stated total and its dates disagree in a way that changes the result against the minimum, the summary gives both figures; a document that is not a CV gets one interview area asking for the real CV or work history. The `eval-v2/<effort>` evaluations already stored in the development database were made during manual testing with the earlier wording and are test data. Checked on the same CVs plus a sixth (a nursing CV), read-only on the database: no CV changed label against the previous run; the nursing CV got 0 years and a score of 0 in both of two runs; the CV that states 1 year where its dates give about 2.25 against a 2-year minimum gave both figures in both of two runs; the plan document got one interview area asking for the real CV. 8 more real calls, every one valid on its first attempt (21,700 input and 4,500 output tokens), about $0.09.

## D-62: Prompt versions are frozen by fingerprints, listed in a registry, and compared with a read-only tool that is a dry run by default
- Day: 16 (plan day "Prompt architecture")
- Status: Decided
- Decision: (1) `eval-v2` is frozen from 2026-10-28, because `eval-v2/low` evaluations exist in the development database: any change to its text needs a new label. A SHA-256 test of its instructions sits next to the one of `eval-v1`. (2) Each template also has a fingerprint of the whole request text that `build_prompt` makes for a fixed role, CV text, and date (instructions, date line, and data blocks), so a change to the data blocks, the date line, the marker removal, or an inserted constant such as a fit threshold fails a test even when the template string is untouched. (3) `TEMPLATES` in `integrations/ai/prompt.py` maps each label to its template, and `template_for(label)` raises a clear error for an unknown label; `CURRENT_PROMPT` still names the one in use. (4) A tool, `backend/scripts/compare_prompts.py`, runs chosen templates on a folder of CV PDFs (text from the app's own `read_pdf`) and a role JSON file, a number of runs each, and prints per run the result, score, fit label, years, and list counts, then the score spread per CV and template. It never prints evaluation text, CV text, or the key. Without `--yes` it is a dry run that prints the number of calls and an estimated cost and calls nothing. The estimate uses $0.011 per call, measured in D-61; it is a value of the tool, not a constant of the specs. It imports no database module and no feature, which a test checks on the modules it actually loads (the idea of D-54). Its fit label is a copy of `candidates.service.fit_label_for_score`, kept equal by a test, because that module imports the candidates queries. (5) Local test CVs are kept out of git (`backend/scripts/cvs/` and any PDF under `backend/scripts/`). (6) The procedure "How to add a prompt version" is in `architecture.md` section 8; templates move to a `prompts/` package when a third one is added.
- Alternatives: Share text fragments between `eval-v1` and `eval-v2`, which rewrites the frozen record and ties every later template to it; split the templates into their own files now, which is an abstraction before the third use (CLAUDE.md section 5); keep comparing with a throwaway script that reads stored CV text from the database, as in D-61; import the fit label from the candidates feature; move the fit label into `core/`, a refactor of three features outside this task.
- Why: Stored evaluations name their prompt version, so the text behind a label must never change; the full-request fingerprint covers the parts that live outside the template string. A comparison that can be repeated from the repository, with no database and no write, makes the next prompt change measurable the same way D-61 was. A dry run by default keeps an accidental run from spending money.
- Trade-off: A deliberate change to a constant inserted in a prompt (for example a fit threshold or a length limit) now fails the fingerprints and needs a new prompt label, by design. The tool reads all of `backend/.env` through the app's settings when it runs with `--yes`, because the PDF reader takes its slot and memory settings from there; it opens no connection. The cost estimate is a rough figure from one role and five CVs. The copied fit label is five lines kept equal by a test.

## D-63: The candidate details page is four tabs, with the active tab in the address as `?tab=`
- Day: 18 (merged with 23)
- Status: Decided
- Decision: The candidate details page has four tabs of equal width: Evaluation (the default), CV, Evaluations, and Candidate (`docs/design/Candidate Details.dc.html`). The active tab is kept in the address as `?tab=` with the values `evaluation`, `cv`, `evaluations`, and `candidate`; a missing or unknown value opens Evaluation (the design shows only the default; this rule is decided here). The CV tab holds the D-53 viewer unchanged: the signed link, a PDF / Extracted text switch, Open in new tab, Download CV, and on mobile the file card with Open PDF; only its place changes. The Evaluations tab lists the candidate's evaluations newest first, each with the date, the "Latest" marker on the newest, the score, the fit label, and "Criteria version N"; a row opens the past-evaluation page, whose back link "Back to evaluations" returns to `?tab=evaluations`. The Candidate tab shows Name, Email, Applied, and the consent record. This amends S4-B4 again and supersedes the "primary panel" part of D-53.
- Alternatives: Keep the PDF as the primary panel (D-53); one long page with every part in sections.
- Why: With the PDF as the only primary panel, the AI result sat below the fold, although it is what the recruiter opens the page for. Four tabs give each task its own space, and the address makes each tab reachable directly, also from the past-evaluation page.
- Trade-off: The CV is one click away instead of shown on load. Tests that expect the PDF panel on load change.

## D-64: The visual direction becomes "Peach & Orange" with Fira Sans, and recruiter pages fill the viewport
- Day: 18 (merged with 23)
- Status: Decided (the fit-label colours amended 2026-11-06: Weak match is red, see Amendment)
- Decision: The colours, type, and widths of D-42 are replaced by the "Peach & Orange" tokens (`docs/design/tokens/talentlens-tokens.css`, v3.x) and `docs/design/readme.md`. A warm peach-cream page (`--tl-canvas` #FCEFE5) with white cards (`--tl-radius-card` 22px, inputs and rows 14px). One accent, orange: #AE4F1E (`--tl-accent`) for text and filled buttons, #C4622D (`--tl-accent-graphic`) for graphics only. Success green (#17694D) for success meanings only (Strong match, Evaluated, confirmations); crimson (#B4233F) for errors only; brass (`--tl-brass`) for hairlines and ticks only, never for text (`--tl-brass-text` is the text shade). Fit labels: Strong match in success green on its tint (was emerald), Possible match in brass text on brass tint, Weak match neutral stone, never red. Accent text never sits directly on `--tl-ai-card` (4.34:1). Type: Fira Sans 400 and 600 for all text except page titles (D-73); score and years numbers in Fira Sans 400 in `--tl-ink-warm`; system mono for code only. Widths: recruiter pages fill the viewport with side gutters of 40, 24, and 20px (`--tl-gutter-lg/md/sm`), header included; the 1200px content cap is removed for recruiter pages (the public form keeps `--tl-width-content` on desktop, D-72). Narrow surfaces stay centred: auth and system pages 560, forms 680, dialog 480, wide dialog 1200, toast 360. Light theme only. The three tokens that D-45 added to the design token file (`--tl-control-h`, `--tl-control-h-lg`, `--tl-dur-spin`) are not in the regenerated design file; they stay as app-only tokens in `src/styles/tokens.css`, like the others listed in `architecture.md` section 10. This supersedes the colour, font, and fit-label colour parts of D-42 and the font list of D-43.
- Alternatives: Keep "Ivory & Emerald" (D-42); keep it and only widen the content cap; ask the design tool to add the D-45 tokens back to the design file.
- Why: The owner's choice after the Ivory & Emerald build looked cold, and the screens were narrow on large monitors. The design token file is regenerated by Claude Design and not edited by hand, so app-only tokens are the existing way to keep values it does not carry.
- Trade-off: Every token value and the fonts change in the app; Cormorant Garamond and Source Sans 3 are removed. Full-width pages need care with line length on very wide screens. Three tokens live only in the app copy, so a future design file will not show them.
- Amendment (2026-11-06, owner decision, design tokens v3.7): the fit-label colours change. Fit labels, the score ring, and the score chip share three score tones (`--tl-score-{strong,possible,weak}-{arc,track,text}`, and `--tl-fit-*` now point at them): Strong match green (#17694D), Possible match orange (arc #C4622D, text #AE4F1E), and Weak match red (arc #C42B3C, text #A11D2D). "Weak match neutral stone, never red" above is replaced: Weak is red. The red is a score tone, not the error crimson (`--tl-error` #B4233F is unchanged, and errors keep it). The old Weak grey (#3F3B35) becomes `--tl-paused-fg`, used by the Paused status label, its dashboard card, the sidebar bars, and its toast, so Paused stays grey. Why: one tone per fit level makes the ring, chip, and pill agree and the comparison faster to read; colour is still never the only signal (number, label text, and icon stay, NFR-24). Ratios computed for the plan (2026-11-06) and to be checked by a contrast test in the build: tone text at least 4.73:1 on its track, on white, and on the canvas; arcs at least 3.62:1 on their track; Paused 9.10:1 on stone tint (S5-B26).

## D-65: The score is a ring; its stroke animation is a named exception to "only transform and opacity"
- Day: 18 (merged with 23)
- Status: Decided (amended 2026-11-06: count-up, score tones, the in-memory played record, replay in the comparison, see Amendment; amended 2026-11-07: 2400ms and the ring-only easing, see Amendment 2)
- Decision: The fit score is shown as a ring with the score number inside and the fit label next to it (Candidate Details, the evaluation page, and the comparison, D-76). The ring is one SVG circle whose `stroke-dashoffset` fills once per evaluation over `--tl-dur-ring` (900ms) with `--tl-ease-out`, and is drawn full at once under reduced motion. The ring has no ticks or scale labels. It is one of two named exceptions to the D-42 rule that only `transform` and `opacity` are animated; the other is the shell's content offset (D-71). Hover feedback that changes background, colour, border, or shadow over `--tl-dur-micro`, used throughout the design and already before this redesign, is not covered by that rule either; it is accepted as hover feedback, and the token file keeps it under reduced motion. This supersedes the "score as a bar" and "only transform and opacity" parts of D-42.
- Alternatives: Keep the score bar (D-42); a ring with no animation.
- Why: A ring reads faster than a bar and gives the product a recognisable mark.
- Trade-off: A named exception to the motion rule, animated on a property the browser cannot hand to the compositor; it runs once and on one element only.
- Amendment (2026-11-06, owner decision, D-78): (1) The number inside the ring counts up from 0 to the score over the same `--tl-dur-ring` and `--tl-ease-out`, finishing with the arc. It is a text update driven by animation frames with tabular figures, so no new property is animated and the width does not jump; the counting number is hidden from screen readers, and the ring's accessible name, "Score {n} out of 100, {fit label}", carries the final values from the first render. Reduced motion shows the final number and the full arc at once. (2) The ring takes the score tone of its fit label (D-64 amendment, S5-B26); "every ring the same accent colour" (D-76) no longer holds. (3) "Once per evaluation" is a record kept in memory for one page load, not per browser and not in storage: a reload plays the fill again. It applies to the details page and the evaluation page. (4) In the comparison the fill and the count-up play every time the popup opens, each column starting `--tl-stagger` after the one before (S7-B24), still only on the stroke plus transform and opacity. Why: the count-up makes the score land with the arc instead of appearing before it; the comparison is a fresh reading of a chosen set each time it opens, while replaying on a tab switch of one candidate's page would only distract. A page opened in a background tab (for example by Open evaluation) plays the fill unseen and is shown full when the tab is viewed; accepted.
- Amendment 2 (2026-11-07, owner decision, found in the build): the ring fill and the count-up take 2400ms (`--tl-dur-ring`, was 900ms) and use the ring-only easing `--tl-ease-ring`, `cubic-bezier(0.33, 1, 0.68, 1)` (ease-out cubic), instead of `--tl-ease-out`. `--tl-ease-out` stays for every other movement. Why: at 900ms the count was over before it could be read, and with `--tl-ease-out` stretched to 2.4s the number reached about 90% in the first third and then crawled; ease-out cubic spreads the count evenly enough to watch. The design file carries both values from tokens v3.8. Build finding: the production build's CSS minifier (Lightning CSS) rewrites token values, so Chrome's `getComputedStyle` returns "2.4s" (earlier ".9s") and "cubic-bezier(.33, 1, .68, 1)" instead of the written "2400ms" and "cubic-bezier(0.33, 1, 0.68, 1)"; a parser that reads only the written form fails on these values, and the count-up then shows the final number at once. The count-up hook (`useCountUp`) now reads the tokens with parsers that accept any CSS number form (milliseconds or seconds, a leading dot, spaces, upper case, exponent form) and the standard curve keywords, and on the development server it warns in the console when a token cannot be read; it still shows the final number in that case. This replaces "over `--tl-dur-ring` (900ms) with `--tl-ease-out`" in the Decision and "the same `--tl-dur-ring` and `--tl-ease-out`" in Amendment (1). Trade-off: a 2.4s animation on every page that shows a ring, once per evaluation; a reader who opens many candidates in a row waits a little longer each time for the final number to settle (the accessible name has it from the first render).

## D-66: The recruiter's full name is asked at Sign up and kept in Supabase `user_metadata` for display only
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Sign up asks for "Full name" first, then Email and Password (`docs/design/Auth Screen.dc.html`). The name is stored in the Supabase user's `user_metadata` (key `full_name`, confirmed in `architecture.md` section 4). It is shown only in the header account menu and the dashboard greeting. It is never sent to the backend or the AI, not stored in any table, and not unique; `GET /me` still returns only the user id. Rule: trimmed, 2 to 80 characters, letters and marks of any script, spaces, hyphens, and the apostrophes ' and ’; digits, periods, and other symbols are rejected. It is checked on blur and on submit, with the messages of Auth Screens frames 03 "Field errors", 04 "Full name · too short (on blur)", and 05 "Full name · invalid characters (on blur)" (`docs/design/Auth Screens.dc.html`): "Enter your full name.", "Your name must be between 2 and 80 characters.", and "Use letters, spaces, hyphens or apostrophes only." Accepting any script is a deliberate exception to D-28 for this one display-only field. The greeting uses the local time: from 05:00 to 11:59 "morning", from 12:00 to 17:59 "afternoon", otherwise "evening", as "Good {part}, {first name}", where the first name is the first word of the name. An account without a name sees "Welcome back", and the header menu shows its email. The values 2, 80, 5, 12, and 18 become named constants; the names are chosen in the specs step. Log in does not change.
- Alternatives: No name (the greeting without a name); a name in a backend table with a profile page; the Latin-only rule of candidate names (Spec 3).
- Why: A named greeting and an account menu with a name feel personal, and keeping the name in Supabase needs no backend change. The name is never processed by the AI or shown to anyone but its owner, so the reasons behind D-28 (evaluation quality, right-to-left layout of shared text) do not apply to it.
- Trade-off: Existing accounts have no name. In V1 a name can be changed only in the Supabase dashboard (no profile page). A name in a right-to-left script is shown in a left-to-right layout. One more personal value is kept, in Supabase Auth only.
- Amendment (2026-11-03, before any build): the name travels to the backend inside the Supabase access token (user_metadata), but the backend never reads, stores or logs it; it is still never sent to the AI and not stored in any table. Found in the architecture step.

## D-67: The interface says "Paused" for a role that does not accept applications; the API and the database keep `disabled`
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Wherever the interface said "Disabled", it says "Paused": the status label, the sidebar status mark (two bars, D-71), the dashboard card "Paused roles" (D-68), and the switch on the role page, whose copy is "Turn off to stop new applications. The link stays the same." and "Turn on to accept applications with this link again." (`docs/design/Role Page.dc.html`). The API value and the database status stay `disabled`, and Paused still takes priority over Full. A paused role still counts toward `MAX_ROLES_PER_USER`; at the limit the copy is "You’re using all 5 roles. Delete a role to make room for a new one." (`docs/design/App Shell.dc.html`), with the number built from the constant.
- Alternatives: Rename the value in the API and the database too; keep "Disabled".
- Why: "Disabled" reads as broken; "Paused" says the state is temporary and the recruiter's choice. Keeping the stored value avoids a migration and an API change.
- Trade-off: One more mapping in the frontend (`ROLE_STATUS_WORDS`), and the S2 wording and its tests change.

## D-68: The dashboard summary cards use the roles list only, and each row has Copy link with a toast
- Day: 18 (merged with 23)
- Status: Decided (amended 2026-11-06: four cards with Full roles, see Amendment)
- Decision: The dashboard shows three summary cards, "Accepting roles", "Paused roles", and "Candidates", computed in the browser from the roles list response; no new endpoint. They are counts of that list, not analytics (`v1-scope.md`). Each row keeps the "N left" note near the cap (S2-B1), in brass text. Each row has a Copy link button (`docs/design/Roles Dashboard.dc.html`): for an Accepting role it copies the public link and shows the toast "Link copied" with the link as its text; for a Paused role it copies nothing and shows "{title} isn’t accepting applications" with "Its link is turned off, so nothing was copied. You can turn it on from the role page."; for a Full role it copies nothing and shows "{title} is full" with "It reached its maximum of {max} applications, so nothing was copied. You can raise the maximum in Edit role." Backend: each roles list item adds `public_token` (Stage A, with a test); the frontend builds the link the same way as the role page.
- Alternatives: A separate summary endpoint; Copy link on the role page only; copying the link of a closed role anyway.
- Why: Recruiters share links from the list, and a closed link copied without a word would be shared by mistake. The counts are already in the list response.
- Trade-off: The list response carries the token the owner already sees on the role page; who can read it does not change.
- Amendment (2026-11-06, owner decision): the dashboard shows four summary cards, in the order "Accepting roles", "Paused roles", "Full roles", "Candidates", still counted from the roles list with no new request (S2-B19). Full roles is the number of roles with the status `full`; it uses the users icon (as the Full status), and Candidates moves to the file-user icon so no icon repeats. Four in a row on desktop, two by two on tablet and phone; the loading skeleton covers all four (`docs/design/Roles Dashboard.dc.html`). Why: owner decision with the approved design; Full was the only role status without a count.

## D-69: Create role and Edit role are one scrolling page with a step indicator
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Create role and Edit role are the same page (`docs/design/Create Role.dc.html`, prop `mode`), one scrolling page of three sections, "Basics", "Criteria", and "Applications", with a step indicator that follows the scroll. On desktop a side panel shows how many required fields are filled and the summary "How applications will be evaluated". No field error is shown before the field is left or the first submit; a failed submit shows an error summary, "{n} fields need changes before this role can be saved." ("1 field needs …" for one), with a link to each problem. In Edit, Save is disabled with "No changes yet" until something changes, and the edit conflict (S2-B12) shows "This role changed since you opened it. Reload to continue." with Reload. On phone the actions sit in one compact bar with Create role (or Save) and Cancel. The old Role Form and its stepper are retired.
- Alternatives: The stepper of the old Role Form; separate Create and Edit pages.
- Why: The stepper hid the whole role; one page shows everything that will be evaluated and saved.
- Trade-off: A longer page. Tests that walked through the steps change.

## D-70: Toasts follow one set of rules and one placement per width
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Every toast is shown by the shared Toast Stack (`docs/design/Toast Stack.dc.html`). On desktop the stack is centred at the top of the viewport, 16px under the header, never over the sidebar; on tablet and phone it sits at the bottom of the content, above the floating action bar when there is one. A toast lives 10 seconds (`--tl-dur-toast`), with a progress bar that shrinks with `scaleX`; the time pauses on hover and on keyboard focus. Every toast has a Dismiss control ("Dismiss notification"). At most 3 toasts are stacked, the newest nearest the edge, and the oldest leaves when a fourth arrives. An error toast has the role `alert`, the others `status`. Toasts sit under the sidebar, the drawer, and the dialog backdrop. A toast enters over 280ms with opacity and a short move; this value becomes a named constant (specs step). The shorter timers inside some page components (3.2 and 5 seconds) belong to their previews without the shell only.
- Alternatives: A fixed corner on every width; toasts that close by themselves with no pause.
- Why: The first version covered primary buttons on phone and at 1280px.
- Trade-off: The placement differs by width, so tests check both.

## D-71: The app shell is a full-width header plus a floating collapsible sidebar; back links and breadcrumbs are removed
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Signed-in pages use the App Shell (`docs/design/App Shell.dc.html`) instead of the top bar. A full-width header shows the lens and "TalentLens" on the left and the account menu on the right. Below it a white sidebar card floats 12px from the left, 16px under the header, and 20px above the bottom, 264px wide when expanded and 72px as a rail; collapsing only narrows it. It shows "Workspace" with a briefcase icon; then Roles, and each role with a monogram and a status mark that differs by shape (Accepting a solid dot, Paused two bars, Full a ring); under the open role, Candidates, History, and its five latest versions, the newest marked "Current", followed by "All versions" when there are more. Pinned at the bottom: the "N of 5 roles" meter and New role, which is disabled at the limit with the D-67 text. On desktop, when collapsed, hovering 120ms or keyboard focus opens a peek at the same height, which closes 250ms after the pointer leaves; the edge chevron pins the sidebar open or closed. Tablet has the rail and a drawer; phone has a drawer with a scrim, which Escape closes, returning focus to the menu button. The expanded or collapsed choice is saved in browser storage, per browser and not per user, as one value (`tl.sidebar` in the design). NFR-14 is amended accordingly: browser storage holds the signed-in session and the sidebar state (one expanded or collapsed value, no personal or candidate data); the edits to NFR-14 and `architecture.md` section 10 are made in the specs and architecture steps. `aria-current`: Dashboard marks Roles; Create role marks New role; Edit role marks the role (`aria-current="true"`); the role page marks the role (`page`); the candidate list marks Candidates (`page`), and Candidate details and the past-evaluation page mark Candidates (`true`); History marks History; Version details marks that version; the error and not-found pages mark nothing. The edge of the sidebar has accent segments on its four rounded corners joined by a light peach hairline. All "Back to roles", "Back to role", and "Back to history" links and all breadcrumbs are removed; kept are "Back to candidates" (Candidate details, which restores the list filters from the address), "Back to evaluations" (the past-evaluation page, D-63), and the buttons inside not-found and error states. Log in, Sign up, the public form, and the session check are shown without the shell; the not-found and error pages are inside it. The content's left offset animates over `--tl-dur-tab` (240ms) when the sidebar opens or closes, the second named exception to the motion rule (D-65), and is instant under reduced motion. Dialogs dim the whole shell and are centred on the viewport. The 120ms and 250ms delays become named constants (specs step). This supersedes the "top bar layout" part of D-42 and its rejected "sidebar shell".
- Alternatives: The top bar of D-42; a full-height fixed sidebar; keeping breadcrumbs and back links with the sidebar; remembering the sidebar state per user on the backend.
- Why: A flat top bar could not show the roles and their pages, and the tree makes back links and breadcrumbs redundant. One stored value with no personal data is the smallest change to NFR-14 that keeps the recruiter's layout choice.
- Trade-off: Less width for content (1002px at 1280 with the sidebar, 1194px with the rail), a new layout component, a second named motion exception, and a stored value outside the session. A recruiter who uses two browsers sets the sidebar twice.

## D-72: The public application form keeps its side-by-side layout from 960px
- Day: 18 (merged with 23)
- Status: Decided
- Decision: From 960px the public page puts the role text on the left and a sticky form card on the right (`docs/design/Public Application Form.dc.html`); below 960px it is one column, with "Apply now" moving focus to the form, so tablet and phone get one column as S3-B12 says. S3-B12 is unchanged. The h1 is the role title in the page-title style (D-73), and the brand lockup is static (D-77).
- Alternatives: A single 680px column at every width.
- Why: In one column the role description and the form competed for the same space.
- Trade-off: None beyond the existing S3-B12 layout.

## D-73: Page titles use Bricolage Grotesque 600 in the accent colour, with a shared Page Header and no breadcrumbs
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Every page's h1 uses `--tl-font-title` (Bricolage Grotesque 600, a self-hosted Latin woff2, h1 only) in #AE4F1E, at 40/46px from 960px, 36/42px from 600 to 959px, and 30/36px below (`--tl-title-*`). Card and dialog titles stay ink in Fira Sans 600, the comparison title too. A shared Page Header (`docs/design/Page Header.dc.html`) has three variants: title only (the dashboard greeting, Create role, the role page), context above (the role title as a small muted line: the candidate list, History, Version details, Edit role), and back plus context (Candidate details, the past-evaluation page). There are no breadcrumbs. Each page and each state has one visible h1, loading states included, which use a visually hidden busy h1 beside the skeleton. Fira Sans stays loaded with `next/font` (D-43); Bricolage Grotesque is loaded through `next/font` or from the design's self-hosted file, which the build step decides. This amends the font list of D-64 and supersedes the font list of D-43.
- Alternatives: Option A, Young Serif (too editorial); option C, Nunito (too generic); titles in ink Fira Sans.
- Why: Orange titles give each page an identity while the rest of the interface stays calm.
- Trade-off: A second font family to load, for one element per page.

## D-74: Candidate filters are collapsible
- Day: 18 (merged with 23)
- Status: Decided (amended 2026-11-06: the height animation is recorded, see Amendment)
- Decision: On the candidate list and on the candidate list of Version details, the filter container is closed when the page opens, also after "Back to candidates" with saved filters, except when the address holds invalid values, which open it. A "Filters" button with `aria-expanded` and `aria-controls` sits in the "N candidates" row and reads "Filters · N" when N filters are applied; "Clear filters" stays next to it while it is closed. Opening shows the existing container with an opacity fade of 160ms and no height animation; the 160ms becomes a named constant (specs step). The filters fit one row at 1002 and 1194px of content; at narrower widths Sort wraps first, and at phone width the groups stack. The years heading is "Years · AI estimate" (`docs/design/Candidate List.dc.html`, `Version Details.dc.html`).
- Alternatives: Always-open filters (as before).
- Why: The list is the page's job; filters are used now and then.
- Trade-off: A hidden filter set must stay visible through the count on the button and through "Clear filters".
- Amendment (2026-11-06, owner decision): "no height animation" above is replaced. The filter container's height opens as `grid-template-rows` over `--tl-dur-panel` (360ms, ease-out) and closes over `--tl-dur-panel-exit` (300ms, snappy), with an opacity fade and a short slide over the same durations, so the list below glides instead of jumping. This was built that way in Stage B step 8 and is now recorded: it is a named motion exception in NFR-28, shared with the Details part of a comparison card (D-78), and instant under reduced motion. `FILTER_PANEL_FADE_MILLISECONDS` (160) is removed; the two durations are app-only motion tokens (`architecture.md` section 10).

## D-75: History lists each version as its own card
- Day: 18 (merged with 23)
- Status: Decided
- Decision: On the History page each version is its own card (`docs/design/History Versions.dc.html`): an 8px gap and the 14px radius on desktop and tablet, a 12px gap and the 22px card radius on phone. Each card shows the version, the "Current" badge, the created date, "n candidates evaluated", and a chevron, with a warm hover. There is no outer container.
- Alternatives: One table or container with a row per version (as before).
- Why: Separate cards match the other card surfaces of D-64 and read as separate snapshots.
- Trade-off: A little more height per version.

## D-76: The comparison dialog is a set of column cards with no winner
- Day: 18 (merged with 23)
- Status: Superseded by D-78 (2026-11-06). Kept from this entry: one card per candidate, "Open evaluation" (D-58), the "Newer evaluation exists" note, the 1200px dialog at 1280, the naming rule of the phone buttons (now used by the score strip), the focus trap, Escape, and focus returning to Compare
- Decision: The comparison dialog shows 2 to 4 candidate cards in columns on one shared row grid (`docs/design/Comparison Dialog.dc.html`): a header with monogram, name, email, "Open evaluation" (D-58), and "Newer evaluation exists (version N)" when it applies; then "Fit score" (the ring of D-65 with the fit label), "Years of experience", "Evaluated", "Summary", "Strengths", "Gaps", and "Interview focus areas" (S7-AC7). Every ring uses the same accent colour; nothing marks the highest score, and there is no winner or ranking (S7-B8). Widths: the dialog is 1200px wide at 1280; at 834 each card is at least 220px and four cards scroll sideways; at 360 the dialog is full screen with one card at a time and a row of candidate buttons (`aria-pressed`, 44px high), named by first name, with the last name's initial added when two candidates share a first name and the email's name part added if they are still equal. Focus moves into the dialog and is trapped, Escape closes it, and focus returns to Compare.
- Alternatives: The grid of bordered cells with a labels column (Spec 7 build).
- Why: The grid of boxes was hard to scan; cards keep one candidate together while the shared rows keep the parts aligned. Showing no winner keeps the decision with the recruiter.
- Trade-off: Rings are slower to compare exactly than bars, so the numbers stay large and the rows aligned. At 360 only one candidate is visible at a time, which replaces the sticky labels column of S7-B12 at that width.

## D-77: Log in and Sign up show the lens brand lockup with one short animation
- Day: 18 (merged with 23)
- Status: Decided
- Decision: Log in and Sign up show the lens mark and "TalentLens" in the accent colour above the card, slightly left of centre, with the brass hairline (`docs/design/Auth Screen.dc.html`, lockup 2a in `Auth Screens.dc.html`). The lens plays one animation when the page opens, `tl-lens-sweep` over `--tl-dur-brand` (900ms), using transform and opacity only, with no loop, and is static under reduced motion. The public form and the system pages show the same lockup, static.
- Alternatives: Option B, a large faint lens behind the card; no lockup.
- Why: The sign-in pages are the first impression and had no brand; one short movement gives them life without distracting.
- Trade-off: One more animation to keep within the motion rules.

## D-78: The comparison orders the chosen candidates by score and marks the top match; tablet and phone get a score strip
- Day: 18 (design change round, 2026-11-06)
- Status: Decided (owner decision). Supersedes D-76 except the parts its status keeps; amends D-64, D-65, and D-74
- Decision: The comparison dialog (`docs/design/Comparison Dialog.dc.html`, `Comparison Screens.dc.html`) orders the selected candidates by score, highest first; equal scores keep the selection order. Every card with the highest score gets a 2px accent border and a "Top match" badge centred on its top border, with room kept above it; when every candidate has the same score, no card gets it. Each card's screen-reader description says "Rank {i} of {n}" (", top match" for a top card); the subtitle adds "Highest score first", and the caption and the loaded announcement say the order. All cards are white. The header of a card has the small ring in its score tone (D-64, D-65 amendments), name, email, fit label, "Open evaluation", and the newer-version note, at identical positions in every card; there is no score row or fit row and no monogram. Rows, aligned across cards with a sticky row-label column on desktop: Experience (estimated years with "AI estimate" against the version's minimum years, with a met, not-met, or not-estimated icon and text; "{n} yrs · no minimum" with no icon when the version has none), Gaps (the text before the first ": " becomes a subject chip when it is 1 to `GAP_SUBJECT_MAX_LENGTH` (40) characters, otherwise the whole text is a plain item, as for `eval-v1` evaluations; display only), Strengths (the first `COMPARE_STRENGTHS_VISIBLE` (3), then "Show all N"), and Details, a collapsed part per card with the summary, the interview focus areas, and the evaluation date, opened as `grid-template-rows` over the D-74 durations (a named motion exception, NFR-28). On tablet and phone a score strip of all rings, ordered, with the top ones marked, comes before the cards, which are stacked in the same order with no horizontal scroll; choosing a ring scrolls to that card and focuses its name. The strip names follow the old phone button rule (first name, then the last name's initial, then the email name) and have no pressed state. The rings replay every time the dialog opens (D-65 amendment). The evaluation date and the "AI estimate" tag stay because S7-B6 and S7-AC7 require them, though the design left them out. The role's minimum years come from the version the page already shows (immutable, so it is the minimum the evaluations used); the comparison endpoint, its response, and the backend do not change.
- Alternatives: Keep D-76 (selection order, no highlight, one card at a time on phone); order by score without the badge; per-criterion rows (no such data exists, per-criterion scoring is out of scope in Spec 5).
- Why: Owner decision with the approved design: a chosen set is read faster when it is in score order. This orders a set the user chose. There is no automatic selection, no recommendation, and no decision made by the tool: the recruiter picks who is compared and decides, and "The decision is yours" stays. It is not the out-of-scope "Automated candidate ranking that replaces human decisions" (`v1-scope.md`): that would choose or filter candidates for the recruiter. The summary and interview focus, the longest texts, are folded so the rows that differ most (experience, gaps, strengths) are read side by side; a strip of rings on small screens shows the whole set at once instead of one card at a time.
- Trade-off: The tool now visibly favours the highest AI score, so the recruiter may lean on a number that is not exact between runs (S5-B17); the AI notice and the visible gaps carry that caution. The gap chip relies on the `eval-v2` wording (S5-B24) and can split an older text that happens to have a short "word: " opening. Two more items in the motion exceptions. The S7 wording of v2.15 and its tests change.

## D-79: Apply keeps the filter container open
- Day: 18 (Stage B, recorded 2026-11-07)
- Status: Decided (owner decision; differs from the design)
- Decision: On the candidate list and on a version's candidate list, Apply applies the filters and leaves the filter container open, with focus kept on Apply, also when the new address makes the panel render again. An invalid value keeps it open too (S4-B17). The design closes the container on Apply (`docs/design/Candidate List.dc.html`, `Version Details.dc.html`).
- Alternatives: Close on Apply, as the design shows.
- Why: Owner decision, reason not written down.
- Trade-off: The open container keeps pushing the list down until the recruiter closes it.

## D-80: Version details shows the Description first, then the Criteria
- Day: 18 (Stage B, recorded 2026-11-07)
- Status: Decided (owner decision; differs from the design)
- Decision: On Version details the version's Description card and its Criteria card are stacked at every width, Description first, each full width. The design puts them side by side from 960px, six columns each on a 12-column grid, and stacks them below (`docs/design/Version Details.dc.html`).
- Alternatives: The design's side-by-side layout.
- Why: Description and Criteria in boxes of different heights looked uneven; the owner chose them stacked.
- Trade-off: A longer page before the candidates of the version.

## D-81: The read-only criteria are two columns, Required and Preferred, with a grid for custom criteria
- Day: 18 (Stage B, recorded 2026-11-07)
- Status: Decided (owner decision; differs from the design)
- Decision: The read-only criteria of a version (`components/CriteriaList.tsx`, used by Version details only) put each label above its value: Required skills and Preferred skills side by side from 960px, then a compact Minimum experience line, then the custom criteria as a grid of cards, all full width; below 960px everything stacks. The reading order is the visual order. The design uses a label column on the left (a 9em term column beside the value, `docs/design/Version Details.dc.html`).
- Alternatives: The design's label column.
- Why: Owner decision, reason not written down.
- Trade-off: The layout differs from the design file, which still shows the label column.

## D-82: The success and closed states of the public page are cards
- Day: 18 (Stage B, recorded 2026-11-07)
- Status: Decided (owner decision; differs from the design)
- Decision: On the public application page, "Application received" (S3-B9, also after a duplicate or honeypot, S3-B2, S3-B6) and the closed page (S3-B3) are each shown as a white state card with an icon tile, its title as the state's one h1 (UI-B10), in the page frame with the static brand lockup (D-77). The design shows them as open, centred blocks with no card (`docs/design/Public Application Form.dc.html`).
- Alternatives: The design's open blocks.
- Why: The closed public page needed a better design: the site name in orange with the lens, as a card.
- Trade-off: One more state-card variant (the Day 22 cleanup lists the duplicate state cards).

## D-83: The public form card uses `--tl-shadow-card` only
- Day: 18 (Stage B, recorded 2026-11-07)
- Status: Decided (owner decision; differs from the design file)
- Decision: The form card of the public application page uses `--tl-shadow-card`, like the other white cards. The design file declares `box-shadow` twice on that card (`var(--tl-shadow-card)` then `var(--tl-shadow-1)`), so in the design the second, `--tl-shadow-1`, wins (`docs/design/Public Application Form.dc.html`).
- Alternatives: Copy the design's effective `--tl-shadow-1`.
- Why: Owner decision at the Stage B review of the public page. Every other white card on the peach page uses `--tl-shadow-card` (D-64, `docs/design/readme.md`), and the design's other public-page cards do too.
- Trade-off: The built card does not match what the design file renders until Claude Design removes the second declaration.

## D-84: The hardened marker removal keeps the prompt label `eval-v2`
- Day: 20 (code review fixes, recorded 2026-11-09)
- Status: Decided (owner decision)
- Decision: `without_markers` in `integrations/ai/prompt.py` now also removes near copies of the four data-block markers: other letter case, and whitespace, underscores, or invisible format characters (Unicode category Cf, such as a zero-width space) inside a marker (code review CR-21, commit `3bf9a22`). The prompt label stays `eval-v2` and no `eval-v3` is added, because the text sent for a CV without a near copy is byte for byte the same as before: every other character is kept exactly as it was. Two kinds of test guard this: `test_a_cv_without_a_marker_is_sent_exactly_as_it_was`, and the full-request SHA-256 fingerprints of each template, which did not change. `architecture.md` section 8, "How to add a prompt version", step 1 now says that a change to the marker removal needs a new label only when it changes the text sent for a normal CV.
- Alternatives: A new label `eval-v3` for the change, as the code review suggested and step 1 then required for any change to the marker removal.
- Why: A label names the text behind the stored evaluations (D-60, D-62). For every CV without a near copy that text is unchanged, so a new label would name the same prompt twice and split the history of identical requests. The fingerprint tests would show any change to a normal request.
- Trade-off: A CV that does hold a near copy is sent differently from before under the same label: the near copy is now removed. Such a CV was an injection attempt, and the change makes its evaluation safer, so the two evaluations of that CV under `eval-v2` may differ for this reason too. Lookalike characters from other scripts (full-width forms, Cyrillic letters) are still not covered (`docs/backlog.md`).

## D-85: One Copied feedback duration for every Copy link button
- Day: 20 (code review fixes, recorded 2026-11-09)
- Status: Decided (owner decision)
- Decision: A Copy link button shows its copied text ("Link copied" on the role page, "Copied" in the empty state of the candidate list) for `COPIED_FEEDBACK_MILLISECONDS`, 2400 ms, then says "Copy link" again. The constant is in the Constants table of `specs.md` and in `frontend/src/lib/constants.ts`, and both buttons use it (code review CR-10). It replaces two values written in feature code: 2400 ms from the Spec 2 design and 2000 ms from the Spec 4 design. This overrides the Spec 4 design's 2000 ms (`docs/design/Candidate List.dc.html`; the copy demos of `TalentLens Design System.dc.html` use 2000 ms too); the Spec 2 design (`docs/design/Role Page.dc.html`) already uses 2400 ms.
- Alternatives: 2000 ms for both, as the Spec 4 design; keep the two values; a motion token instead of a constant.
- Why: The same feedback should last the same time on every screen, and a number from the specs is defined once (CLAUDE.md section 3, NFR-28). The owner chose 2400 ms.
- Trade-off: The empty candidate list keeps "Copied" 400 ms longer than its design file shows.

## D-86: A shared custom Select replaces the native select
- Day: after Day 21 (design v3.9, recorded 2026-12-03)
- Status: Decided (owner decision)
- Decision: Every native `<select>` (Status, Fit label, Order in the candidate filters; Version on a version's page) is replaced by one shared component, `frontend/src/components/Select.tsx`, built from `docs/design/Select.dc.html` and the `--tl-select-*` tokens (UI-B12). It is a button that opens a listbox. The anchored panel is rendered into the body with fixed positioning, because the filter container clips its content (`overflow: hidden` for its height animation, S4-B32); the panel therefore follows the trigger on scroll and resize, closes when the trigger leaves the viewport, and closes when the filter container closes. Below 600 px it is a bottom sheet that keeps focus inside. Opening is the NFR-28 exception `select-open`. Values the design writes as literals become a token or a constant: the panel's widest size is the app-only token `--tl-select-max-w` (360 px); the flip and edge margins use `--tl-space-1_5` and `--tl-space-1`; the typeahead window is `SELECT_TYPEAHEAD_RESET_MILLISECONDS` (500 ms, a proposed default). Fit label and Status options reuse the list labels (`FitLabel`, `CandidateStatusLabel`), not the design's own pills. The Order field is named "Sort order" for screen readers (Label in Name). Inside the bottom sheet Tab moves between Close and the list instead of closing it, because the sheet traps focus; in the anchored panel Tab closes it.
- Alternatives: keep the native select (its open list cannot be styled to the design); a headless library (a new dependency for four fields); an anchored panel inside the page (cut off by the filter container).
- Why: The design asks for the same look, icons, and states on every browser, and the existing labels must show inside the options.
- Trade-off: More code to own than a native select, and the panel's position is computed in script.

## D-87: One state block with three levels; Secondary when the action is already next to it
- Day: Day 22 cleanup, batch B1 (design commit 603cb79, recorded 2026-12-13)
- Status: Decided (owner decision, from the design's "State blocks" rules)
- Decision: Every Not found, load error, empty, and no-results state of a recruiter page is one shared component, `frontend/src/components/StateBlock.tsx`, with a `level` of page, area, or section. Page: the block replaces the page; h1 in the page-title style (orange, `--tl-font-title`, 30 px at every width, UI-B10); Primary button. Area: the page header stays; h2, ink, Fira Sans, 30 px; Primary button. Section: the block sits inside a section with other content (Version details candidates); h3 at `--tl-state-title-section` (20 px), smaller than the section title; Secondary button. Exception: when the same action is already visible next to the block, its button is Secondary (the candidate list's "No candidates match": Clear filters is in the filter row). The icon is always in a 48 px rounded-square tile: map-pin-off orange for Page not found only, search-x orange for a role, candidate, version, or evaluation not found, triangle-alert red for errors, inbox grey for empty, search-x grey for no results. Every retry button says "Try again", never "Retry", in the blocks and in the inline rows alike. The values come from the `--tl-state-*` tokens and are the same on phone; only the button goes full width. The per-screen copies (`ListStateCard`, `RolePageStates`' block, `DetailsStateCard`, the evaluation page's card, `HistoryStateCard`) and three extra copies of Role not found are removed. Kept outside it, as the design says: the public page's Closed card, the Roles dashboard's first-run empty state, and inline rows inside a section. Live-region roles are unchanged (`role="alert"` on error blocks) until the Narrator pass.
- Alternatives: keep a local card per screen (five copies that had drifted: circle and square tiles, 22 and 24 px glyphs, grey and orange Not found, Primary and Secondary for the same action); one level for every block (a block inside Version details' candidates section would be larger than the section's own title); always Primary (two filled buttons for one action on the candidate list).
- Why: The same situation should look and read the same on every screen, and a reviewer can see the rule in one place. A second filled button for an action that is already on screen competes with it.
- Trade-off: Edit role's load error, which no design board shows, stays an area block under its hidden h1 "Edit role", so it looks unlike the role page's page-level error. The section h3's 28 px line height has no token and uses `--tl-body-lg-lh`. The comparison dialog's blocks use the area style without the card (`isFrameless`, `headingLevel` 3), which is close to, but not exactly, the dialog board (24 px glyph and 42ch there; 22 px and 44ch here).

---

## D-88: The error pages outside the shell offer only Try again; the global error page draws its own block
- Day: Day 22, batch E (before deployment), 2026-12-13
- Status: Decided (owner decision of 2026-11-12, recorded with the build)
- Decision: "Something went wrong" (NFR-26) has three error files. `app/(recruiter)/error.tsx`, inside the shell, keeps Try again and the Go to Roles text link. `app/error.tsx`, outside the shell (Log in, Sign up, the public page), shows Try again only. `app/global-error.tsx`, the last resort when the root layout itself fails, renders its own `html` and `body` with the same page-level block, Try again only, drawn from its own styles (`app/GlobalErrorState.tsx`) with the token values copied as literals, because the layout's token file, fonts, and CSS modules are not loaded then; its fonts fall back to the system fonts of `--tl-font-sans`. Try again calls Next.js `retry` on every error page (it asks the server again, then renders again), not `reset` (renders again only).
- Alternatives: Go to Roles on every error page, as `System Pages.dc.html` draws it with and without the shell; Next.js's own global error page; `reset` on the global error page.
- Why: Outside the shell the session or the shell may be what failed, and a candidate on a failing `/apply/…` page who chose Go to Roles would land on Log in. When the root layout fails, nothing it loads can be relied on, so the page brings everything it needs. `reset` alone renders the same failing server answer again.
- Trade-off: The root and global error pages differ from the design board, which shows Go to Roles there too. The global page's literal values must be updated by hand if a token changes (its test checks that it uses no CSS variable and that every class it uses is styled). It shows the system font, not Fira Sans and Bricolage Grotesque.


---

## D-89: The role page's Description card follows the Public link card's height, with Show more and Show less
- Day: Day 22, 2026-12-14
- Status: Decided (owner decision; overrides `docs/design/Role Page.dc.html`, which shows the full description)
- Decision: While the Description card sits beside the Public link card (from 960 px), it is exactly as tall as that card, and only the Public link card decides the height of their row. In the grid the card is stretched to the row (`align-self: stretch`), and its collapsed text region has `contain: size` with `flex: 1 1 0`, so the text adds no height and fills what is left of the card; text that does not fit is clipped (`overflow: hidden`) with a soft fade over the last visible line (a mask, the sidebar's pattern, no new token). No pixel height is written. While the cards are stacked (below 960 px) there is no card to match, so the text shows at most `ROLE_DESCRIPTION_STACKED_LINES` lines (6, a proposed default; the CSS reads it from a custom property set by the component, so the number is defined once). A text-style "Show more" button (the shared `Button`, variant `text`, with new `ariaExpanded` and `ariaControls` props) appears only when a ResizeObserver measures the text as cut off (`scrollHeight` above `clientHeight` by more than one pixel of rounding); it is measured again when the region or the text changes size and when the description changes. Expanded, the region has no clamp, the card grows to the full text, and the button reads "Show less"; the last measurement is kept while expanded so the button stays. The text is clipped, never hidden, so a screen reader reads all of it. Opening and closing are instant: no NFR-28 exception is added. The rules are UI-B14 and UI-AC14 to UI-AC17.
- Alternatives: the full text, as the design shows (a long description makes the card, and the row, far taller than the link card, and a short one leaves the card much shorter); a fixed pixel height (does not follow the link card, whose height changes with its status text); `-webkit-line-clamp` from 960 px up (a line count does not match the link card's height); an animated height (would need a new NFR-28 exception).
- Why: The two cards of the first row read as a pair; the owner wants them the same height at every length of description, without the description pushing the Criteria card down.
- Trade-off: The design board no longer matches the page until it is updated (backlog). On a wide screen where an expanded text would now fit, "Show less" stays until it is pressed; after it, the button goes. The cut can fall inside a line; the fade covers it. The board's 70ch measure and 26 px line height stay as the code had them (`--tl-width-prose`, `--tl-body-lh`).
---

## D-90: Production deployment: its own Supabase project, the development OpenAI key, Render free with a keep-warm ping
- Day: Day 24, 2026-12-14
- Status: Decided (owner decision; closes the open decision "Monthly spending cap on the AI account", D-11, NFR-19). Point 4 (the keep-warm ping) is superseded by D-95 (2026-12-20); upgrade condition (c) of point 5 is resolved by D-95 as "not allowed" on the owner's conservative reading of Render's Acceptable Use Policy. Points 1 to 3 and conditions (a) and (b) stand.
- Decision: (1) **Supabase.** Production gets its own new Supabase project, as D-48 already says: the schema is applied there with `alembic upgrade head` only, the private `cvs` bucket and the Auth settings are created there again, and the backend tests never run against it. This changes nothing in D-48, `architecture.md` section 2 ("Production deployment"), or checklist item 15, which already say so. (2) **OpenAI.** Production uses the same OpenAI key as development. (3) **Spending cap.** The OpenAI account is prepaid, auto-reload is off, and the low-balance email is on; the credit balance is the hard limit on AI spending for development and production together. When it runs out, OpenAI answers with a quota error, which the backend does not retry: the evaluation fails with "AI service unavailable" (S5-E17) and is logged at error level as `quota_exhausted`; the recruiter presses Re-evaluate after a top-up. (4) **Render.** The backend runs on Render's free web service (D-14) with an external keep-warm ping: a monitor sends `GET /health` every 10 minutes, below the 15-minute idle limit, so the service does not spin down. `/health` answers GET and HEAD and does not touch the database. (5) **Upgrade to Starter** (Render's smallest paid instance) if any of these happens: a candidate ends "Timed out" because the free service restarted during its evaluation; a real CV of about 5 MB that passes locally is rejected as unreadable (`cv_unreadable`, the 10 s PDF limit) on Render; Render's terms do not allow the keep-warm ping. The upgrade is a plan change in the Render dashboard and needs no code change.
- Alternatives: Production on the development Supabase project (one set of settings, but tests and real data in one database, and the production worker would claim the tests' `processing` candidates); a separate OpenAI key or project for production; Render Starter from the start (no spin-down, no free-tier restarts, more CPU, a monthly cost); free Render without a ping (a cold start of about a minute after 15 idle minutes, NFR-9).
- Why: A separate project keeps test data, test accounts, and the tests' worker runs away from real applications, which is what D-48 planned. One prepaid OpenAI balance is one limit to watch, and it cannot be overspent. The free plan costs nothing, the worker design already survives restarts (D-29, S5-B9), and the ping removes the cold start; the upgrade conditions name the risks the free plan has not been measured against (`docs/deployment.md` section 2.4).
- Trade-off: The Auth settings, the bucket, and its limits must be set again by hand in the new project and kept in step with development. Development and production usage share one OpenAI balance and one usage page, so a development run can use up the production credit. A free instance kept awake all month uses about 720 to 744 of the workspace's 750 free instance hours, so no other free service can run in the same workspace. The free instance may still restart at any time; a restart cancels running evaluations (probably still billed) and can push a candidate past the stuck window. The ping keeps the backend awake only: `/health` does not touch the database, so whether the free Supabase project stays active depends on the worker's database poll while the backend is awake (owner checks Supabase's pause rule).

---

## D-91: The honeypot field gets a neutral name and password-manager opt-outs; a filled honeypot is logged
- Day: After the first deploy, 2026-12-16
- Status: Decided (owner decision, after two real applicants were dropped in production; the hidden text field is superseded by D-92, a hidden checkbox; the name, the opt-outs, and the log line stay)
- Decision: The hidden honeypot field of the public form (S3-B2) is renamed from `website` to `tl_ref_7`, in the frontend (`features/applications/api.ts`, `HONEYPOT_FIELD`) and the backend (`applications/service.py`, `HONEYPOT_FIELD`) in the same change. The name must stay neutral: no word that autofill or a password manager recognizes (url, website, company, address, phone, name, email, comment). The input also carries the opt-out attributes of the common password managers: `data-1p-ignore` (1Password), `data-lpignore="true"` (LastPass), `data-bwignore` (Bitwarden), and `data-form-type="other"` (Dashlane). The rest stays: `type="text"`, `tabIndex={-1}`, `aria-hidden="true"`, `autoComplete="off"`, no label, the off-screen CSS, and the field inside the same `<form>` as the real fields. When the honeypot is filled, the backend writes one INFO line, `application: honeypot filled, application discarded`, with no address, token, name, email, or field value (D-37, NFR-11, NFR-27). The answer stays 202 `{"status": "received"}` and nothing is stored. S3-B2, S3-AC19, and S3-E19 are unchanged.
- Alternatives: Move the input outside the `<form>` (autofill fills only the form it works on, and the page still sends the value it reads by ref; rejected, because bots that read or fill the form's own fields would miss it); hide it with `display:none` or the `hidden` attribute (autofill skips such fields; rejected, because many bots skip them too); keep the name and rely on `autoComplete="off"` (that is what failed); a bot challenge (out of scope in V1, `architecture.md` section 9).
- Why: Two real applicants, with different emails on different networks, saw "Application received", but no candidate row was stored (confirmed in the production database). The honeypot is the only path that answers with success and stores nothing without a candidate already there (the duplicate rule, S3-B6, needs an existing row). The old name `website` sat in the same form as fields marked `name` and `email`, which looks like a contact form to autofill, and `autoComplete="off"` is not reliably honoured by autofill tools (which tool filled it was not identified). The log line makes a filled honeypot visible, so a repeat shows up in the Render log without storing anything about the visitor.
- Trade-off: The opt-out attributes are vendor conventions, not a standard, and were not checked against each vendor's current documentation, and browser address autofill has no such opt-out; a neutral name lowers the risk, it does not remove it. A real device check with a password manager is still to do (backlog, "After the first deploy"; `docs/deployment.md` section 9, step 9, row 13). A legitimate candidate whose browser still fills the field is still dropped silently; the log line now counts such cases, but cannot tell a person from a bot.

---

## D-92: The honeypot is a hidden checkbox, not a text field
- Day: After the first deploy, 2026-12-16
- Status: Decided (owner decision; supersedes the hidden text field of D-91, which stays as history; the neutral name `tl_ref_7`, the password-manager opt-outs, and the log line of D-91 stay)
- Decision: The honeypot of the public form (S3-B2) is a hidden checkbox: `<input type="checkbox" name="tl_ref_7" value="1">`, unticked by default, inside the same `<form>` as the real fields, with `tabIndex={-1}`, `aria-hidden="true"`, `autoComplete="off"`, the opt-outs `data-1p-ignore`, `data-lpignore="true"`, `data-bwignore`, `data-form-type="other"`, no label, and the same off-screen CSS (not `display:none`, not `hidden`). The page reads it from its ref at submit time and always sends the field as a string: `""` when unticked, `"1"` when ticked (`honeypotValue` in `features/applications/api.ts`). The backend is unchanged: any value that is not blank after trimming is a filled honeypot (discarded, 202 `{"status": "received"}`, one INFO line `application: honeypot filled, application discarded`); `""` or a missing field is empty. The specs wording says the honeypot "stays unticked / empty" (specs v2.28); the IDs and their meaning are unchanged.
- Alternatives: Log only, without discarding (a filled honeypot would be stored like any application and only logged; kept as the fallback if a tool ticks the checkbox too, backlog); move the input outside the `<form>` (rejected: bots that read or fill the form's own fields would miss it); hide it with `display:none` or `hidden` (rejected: many bots skip such fields); keep the text field and add more opt-outs (rejected: the opt-outs of D-91 did not stop the fill).
- Why: On 2026-12-16, after D-91 was deployed (commit a356018), a real tester's browser autofill still filled the hidden text field: the production log showed `application: honeypot filled, application discarded` at 14:37:55, and the application was lost. Filling the fields by hand stored the application normally. Which tool filled it (browser autofill, a password manager, or the phone keyboard) is unknown. Autofill and password managers fill text inputs; they do not tick checkboxes, so a checkbox keeps the trap for bots that tick every box on a page while staying out of autofill's reach.
- Trade-off: A bot that fills only text inputs is no longer caught by the honeypot; the rate limit, the cap per role, and the prepaid OpenAI credit still bound it (D-37, D-19, D-90, D-98). That autofill never ticks a hidden checkbox is the owner's reading of how these tools work, not checked against each tool; the real-device check (`docs/deployment.md` section 9, step 9, row 13) is what confirms it. If a tool ticks it too, the fallback is log-only.
- Verified (2026-12-16, owner reported): after the checkbox was deployed, a real tester using Chrome autofill (device and password manager unknown) applied; the candidate was stored and evaluated, and the Render log had no `honeypot filled` line after the fix. Before the fix, with the renamed text field of D-91, the same kind of autofill still filled the field, and the log showed the discard line at 14:37:55. One tester and one browser: the real-device check with password managers stays open (backlog), and so does the log-only fallback item.
- Lesson: the problem was found only because a tester's application silently vanished. The silent success of S3-B2 (the normal confirmation, nothing stored) hides the loss from the candidate and from the recruiter alike; the INFO line `application: honeypot filled, application discarded` (D-91) is the only signal, so the Render log has to be read for it after a change to the public form.

---

## D-93: The backend stays on Render free with the cron-job.org keep-warm ping after its first failure; Starter stays the exit
- Day: Day 25, 2026-12-16
- Status: Superseded by D-95 (2026-12-20: the ping is removed and the job deleted, because it conflicted with Render's Acceptable Use Policy). Originally: Decided (owner decision after the first production verification run; keeps point 4 of D-90 and its upgrade conditions; the outcome is checked on 2026-12-17)
- Decision: The backend stays on Render's free web service with the external keep-warm ping, a cron-job.org job that sends `GET /health` to the Render URL every 10 minutes and emails on failure and when the job is disabled. The service does **not** move to Starter now. Starter stays the exit if the ping proves unreliable, if Render objects to it, or if one of the D-90 conditions occurs. The owner checks again on the morning of 2026-12-17 (History and the Render log of the last 24 hours) and the outcome is recorded in the backlog. cron-job.org now saves the response of a failed ping, so the next failure shows its headers and body.
- Evidence (2026-12-16, all owner reported; `docs/deployment.md` sections 2.4 and 9): **The ping:** created about 17:15; 6 successes (200 OK, about 1.4 s) from 17:20 to 19:20; at 19:30 one "403 Forbidden"; from 19:40 every run failed with "output too large" (cron-job.org's limit on the response body; `/health` returns a few bytes, so the body was something else). The service logged "Shutting down" at 19:35:17, exactly 15 minutes after the last successful ping, so the failed pings did not count as traffic; no ping woke it; it started again at 22:04:50 when the owner opened the site (ready in about 18 s), and the 22:10 ping was 200 OK. The service slept for about 2.5 hours despite the ping. From the owner's PC, `GET /health` answers 200 with `Server: cloudflare`, with the default User-Agent and with User-Agent `cron-job.org`, so neither the User-Agent nor the app explains it. **Hypothesis, unverified:** the edge in front of the service rejected requests from the monitor's addresses (the 403 did not come from the app, which has no such response). **The D-90 conditions:** (a) a candidate "Timed out" after a restart: not triggered (more than 10 test applications, each evaluated in about a minute, no "Timed out", no ERROR line, every call "attempt 1 valid"); (b) a real ~5 MB CV unreadable: not triggered by this test, but the test was a 4.55 MB 1-page PDF padded with an image, not a real multi-page text CV, so the PDF child's time and memory limit on such a CV are still untested; (c) Render's terms: Render's docs (checked 2026-12-16) say a free web service with inbound traffic at least every 15 minutes does not spin down, and give 750 free instance hours per workspace per month, with all free services suspended when they run out (one always-on service uses about 720 to 744); no rule in Render's docs was found that forbids a ping; a Render reply in its community forum tells a user who pings every 5 minutes to use paid instances and not to abuse the service by keeping it awake artificially; Render's Terms of Service and acceptable-use policy were not read by the assistant. So (c) is open: the docs do not forbid it, a community reply discourages it, the terms are not read; owner to confirm. **New observation:** the ping is not reliable (seen once).
- Alternatives: Move to Starter now (no spin-down, more CPU, the ping not needed; a monthly cost the owner does not want for now); free without a ping (a cold start of about a minute after every 15 idle minutes, NFR-9).
- Why: The owner does not want to pay for now. The failure was seen once, its cause is not known, and the core flows worked on the free plan: D-90 conditions (a) and (b) were not triggered, and (c) is open, not triggered. The plan change needs no code change, so the exit stays cheap.
- Trade-off: While the service sleeps, the first visitor waits about a minute (NFR-9 gap), the in-memory rate-limit counters reset (D-37), and the file cleaner does not run; the worker's database poll stops too, so it does not keep the free Supabase project active (checklist item 13). Using the ping at all rests on Render's terms, which are not read yet, and a Render community reply discourages it; if Render objects, the service moves to Starter. Keeping one free service awake uses nearly all of the workspace's 750 free hours.
- Verified (2026-12-17, owner reported; `docs/deployment.md` section 2.4): from the 22:10 run on 2026-12-16 the cron-job.org keep-warm job succeeded on every run through at least 12:40 on 2026-12-17 (200 OK, about 0.8 to 1.6 s, body `{"status":"ok"}`, the `rndr-id` header present). The Render Application logs of the last 24 hours show no "Shutting down" after the restart at 22:04:50 on 2026-12-16, so the service stayed awake for more than 14 hours. The outage of 19:30 to 22:10 on 2026-12-16 (one 403, then "output too large") stays a single unexplained incident; its cause is not established. The decision stands: monitoring continues, and Starter is the exit if the failures return or Render objects.
- Correction (2026-12-20, owner reported; D-95): the "Verified" check above was a snapshot of 2026-12-17 (more than 14 hours awake, no "Shutting down" after the restart at 22:04:50 on 2026-12-16); it does not show that the ping was stable. The job later failed again: its last execution, on Friday 2026-12-18 at 11:00, failed with "output too large", and the job was then inactive until the owner deleted it. The outage of 2026-12-16, stated precisely: the pings failed from 19:30 (one 403, then "output too large") through the last failed run before 22:10; the service logged "Shutting down" at 19:35:17 and restarted at 22:04:50 when the owner opened the site; the first successful ping after it was the 22:10 run.

---

## D-94: Production hardening step 3b stays a documented manual step, not an Alembic migration
- Day: Day 25, 2026-12-16
- Status: Decided (owner decision)
- Decision: Revoking the default privileges of `anon` and `authenticated` in the `public` schema (`docs/deployment.md` section 9, step 3b) stays a documented manual step, run once in the SQL editor of each new Supabase project after `alembic upgrade head`. It is not an Alembic migration. `architecture.md` section 10 (the Migrations row) names it as the one exception to "nothing is changed by hand in the Supabase dashboard".
- Alternatives: An Alembic migration that runs the same statements (it would also run against the development project and the tests' database).
- Why: New Supabase projects grant `anon` and `authenticated` full privileges on public tables by default; revoking that is project setup, not application schema. Checked on 2026-12-16 (owner reported): all six public tables are owned by `postgres` (Alembic creates them as `postgres`), and a grants query for `anon` and `authenticated` on schema `public` returned 0 rows.
- Trade-off: The step must be remembered for every new project, and its default privileges must stay in force for tables that later migrations add (`docs/deployment.md` step 3b). Whether `alter default privileges` must also cover `supabase_admin` is still unconfirmed.

---

## D-95: The backend stays on Render free without the keep-warm ping; cold starts are accepted; Starter is the upgrade path before real customers
- Day: After the first deploy, 2026-12-20
- Status: Decided (owner decision; supersedes D-93 and point 4 of D-90; resolves D-90 upgrade condition (c) as "not allowed")
- Decision: The cron-job.org keep-warm ping is removed: the owner deleted the job on 2026-12-20. The backend stays on Render's free web service **without** any ping and accepts cold starts: after 15 minutes without inbound traffic the service spins down, and the next request wakes it. The backend moves to Render Starter (a plan change in the dashboard, no code change) before the first real customer uses the product. D-90 conditions (a) and (b) stay upgrade triggers as before.
- Policy text (Render's Acceptable Use Policy, https://render.com/acceptable-use, verified by the owner on the page; items 3, 7, and 9 of its list, quoted verbatim):
  - Item 3: "Abuse Network Resources or Service Capacity: Impose an unreasonable or disproportionately large load on our infrastructure, including intentionally uploading excessive amounts of data or otherwise abusing the Service in a manner that degrades performance for others, especially for the purpose of evading payment or financial obligations."
  - Item 7: "Resell or Misuse the Service: Resell, rent, lease, or otherwise provide the Service to third parties, use the Service for cryptocurrency mining or other unauthorized commercial purposes, or intentionally misuse the Service to avoid payment or financial responsibility."
  - Item 9: "Bypass Access or Usage Restrictions: Attempt to bypass, circumvent, or defeat any access or usage restrictions, authentication, or security measures, including using the Service to bypass network restrictions or access non-public services."
- Reading: The policy does not name the 15-minute spin-down, and it does not name keep-warm pings. The owner reads item 9 (and the spirit of items 3 and 7) as covering a ping whose purpose is to defeat the free tier's idle spin-down, a usage restriction of the free plan, and chose this conservative reading over the permissive one. So D-90 condition (c), "Render's terms do not allow the ping", is resolved as **not allowed**. This is the owner's reading, not a statement by Render.
- Alternatives: Keep the ping (rejected: it rests on the permissive reading of the policy, and the job was not reliable either, D-93 and its correction); move to Starter now (no spin-down, no cold start, more CPU; a monthly cost the owner does not want before there is a real customer); a different ping service or interval (rejected: the conflict is with the purpose, not the tool).
- Why: The conservative reading of the policy costs only cold starts while the product has no real customers, and the plan change to Starter needs no code change, so the exit stays cheap. The ping was not stable anyway: after the 2026-12-17 snapshot its last execution, on 2026-12-18 at 11:00, failed with "output too large", and the job was then inactive until it was deleted (D-93, correction).
- Evidence that the service sleeps normally without the ping (owner reported): on 2026-12-19 the service started at 20:54 and logged "Shutting down" at 21:08; it started again at 11:45 on 2026-12-20 when the owner opened the site.
- Trade-off (what a cold start means): the first visitor after 15 minutes of silence waits while the service wakes. About 18 s was observed for the app's own start (2026-12-16, `docs/deployment.md` section 2.3); Render says a free instance can take 50 s or more to wake. NFR-9 (30 s) is a known gap again; the frontend cold-start message was dropped (backlog, owner decision 2026-12-20, because the upgrade to a paid plan comes before real customers); the README has a note. The in-memory rate-limit counters reset on every spin-down (D-37). The worker runs in the same process (D-29), so evaluations run only while the service is awake: an application wakes the service and is evaluated, but a candidate still pending when the service spins down waits for the next request, and at that start the stuck check marks it "Timed out" if the stuck window has passed (S5-B9). The file cleaner and the worker's database poll stop while the service sleeps, so the poll no longer keeps the free Supabase project active (checklist item 13). The free instance hours are no longer used up by one always-on service.

---

## D-96: CSP is enforced in production (was report-only)
- Day: After the first deploy, 2026-12-20
- Status: Decided (owner decision; closes the Day 25 backlog item "Switch the CSP to enforcing" and checklist item 11 of `architecture.md`)
- Decision: The frontend sends its Content-Security-Policy as `Content-Security-Policy` (enforcing) in every build that is not development: production on Vercel, a local `next start`, and the tests. Only the header name changes; the policy text is the one that was sent as Report-Only, still built from `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL` when Next.js loads its config: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' <backend origin> <supabase origin>; frame-src <supabase origin>; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. The development server (`npm run dev`, `NODE_ENV=development`) keeps `Content-Security-Policy-Report-Only`, with `'unsafe-eval'` added as before. Code: `frontend/src/lib/securityHeaders.ts` (`contentSecurityPolicyHeaderName`); tests in `securityHeaders.test.ts`. `upgrade-insecure-requests` is **not** added: `docs/deployment.md` section 4.3 and the backlog had planned it for the switch, but the owner chose to enforce exactly the policy that was checked.
- Evidence (2026-12-20, owner reported): with the Report-Only policy live, the owner checked the browser console in production on Log in, Sign up, the public application, Roles, a role, its candidates, a candidate page, and the CV viewer: no CSP violation was reported.
- Alternatives: Enforce in development too (rejected for now: the dev server's tooling, hot reload over a WebSocket and the error overlay, was never checked against an enforcing policy, and a block there would only slow development); stay Report-Only (rejected: it protects nothing); a nonce-based policy now (rejected for V1: it needs every page rendered dynamically, Next.js CSP guide; backlog).
- Why: The policy reported nothing on the pages that matter, so enforcing it costs no flow and turns the policy into a real defence against injected scripts, frames, and connections to other hosts.
- Trade-off: Known limit: `script-src` and `style-src` keep `'unsafe-inline'`, which Next.js needs without nonces, so the policy does not stop an injected inline script; a nonce-based policy is a backlog item. Development does not show what production blocks (it only reports), so a new source must be checked in a production build or after deploy. The console check covered the pages above in one browser; the backlog item "After deploy: re-check the console" repeats it after the switch, with the CV viewer (the PDF in the iframe, Open in new tab, both Download buttons).
- Rollback: revert the commit and redeploy (Vercel). Instant Rollback to the earlier deployment in Vercel also works.
- Verified (2026-12-20, owner reported, after the deploy of commit 25326ab): on the live site, in Chrome with the console open, the response carries `Content-Security-Policy` (enforcing) and no Report-Only copy. Log in and the workspace after it, the roles list, the role page, the candidates list, the candidate page with its CV tab (the PDF in the iframe), "Download CV", the "Download" button above the viewer (both save "CV - <name>.pdf"), "Open in new tab", and the public application page showed no CSP violation; the console only had Next.js link-preload warnings. Not covered by this check: Sign up, Create and Edit role, History, the comparison, and the error and Not found pages (all but the error pages checked later the same day, see the next line). "Open in new tab" is blocked by an ad blocker or popup blocker (seen with Adblock Plus; it works with the extension off): not a CSP block, backlog.
- Verified, remaining pages (2026-12-20, owner reported): with the enforced policy live, Sign up, Create role, Edit role, History, the comparison, and the Not found page showed no CSP violation. Still not covered by a console check: the error pages.

---

## D-97: The project is licensed AGPL-3.0 because of PyMuPDF; commercial PyMuPDF licence before paying customers
- Day: Day 26, 2026-12-20
- Status: Decided (owner decision)
- Decision: The repository is licensed under the GNU Affero General Public License, version 3 (`LICENSE` at the repository root, the official text from gnu.org, unmodified). The copyright line is in `README.md`, not in the licence text. A commercial PyMuPDF licence is bought (or the library replaced) before the first paying customer; at that point the copyright holder can revisit the project licence.
- Alternatives: A permissive licence such as MIT, or no licence (rejected: the backend uses PyMuPDF, which is AGPL-3.0, D-33, and the public demo is a network service); buy the commercial PyMuPDF licence now (rejected: a cost before there is a paying customer); replace PyMuPDF now (rejected: D-33 chose it, and a replacement is a new decision with its own checks).
- Why: D-33 already recorded that AGPL-3.0 "fits a public demo with open source, but a closed or commercial product would need the commercial license or a replacement". Licensing the project the same way keeps the public repository and the public demo consistent with the library's licence until a commercial licence is in place.
- Trade-off: Anyone may reuse the code under AGPL-3.0, including in a network service, as long as they offer the corresponding source to its users. Changing the licence later is the copyright holder's decision and does not withdraw AGPL-3.0 from copies already received under it.

---

## D-98: No monthly OpenAI spending cap; the prepaid credit is the limit
- Day: 2026-12-21
- Status: Decided (owner decision; supersedes the monthly spending cap that D-11 planned; NFR-19 reworded in specs v2.29)
- Context: D-11 planned a monthly spending cap on the AI account as a last line of defense, and NFR-19 asked for a monthly spending limit. D-90 point 3 already made the prepaid credit the hard limit (auto-reload off, low-balance email on; `docs/deployment.md`), but the wording of D-11, NFR-19, and `architecture.md` still named a monthly cap.
- Decision: There is no monthly spending cap on the OpenAI account. The limit on AI spending is the prepaid credit: auto-reload is off and the low-balance email is on, as D-90 point 3 describes. When the balance runs out, evaluations fail with "AI service unavailable" (S5-E17) until the owner tops up.
- Alternatives: A monthly cap on the account (D-11's plan); prepaid credit only (chosen).
- Why: With auto-reload off, the prepaid balance is already a hard ceiling that cannot be overspent, and it covers development and production together (D-90). A second, monthly limit adds a setting to keep in step without adding protection beyond the balance.
- Trade-off: There is no automatic monthly ceiling: a burst of evaluations can use the whole balance at once, and production then stops evaluating until a top-up. Mitigations: the per-IP rate limit (D-37), the cap per role (D-19), the low cost of one evaluation (about $0.01, from the usage of 2026-12-16, `docs/deployment.md` section 6.4), and the low-balance email.

---

## Open decisions

- ~~Monthly spending cap on the AI account (before the public link is shared)~~ Closed by D-90 (2026-12-14): prepaid credit, auto-reload off, low-balance email on.
