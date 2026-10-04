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
- Trade-off: Extra work in V1. Also plan a monthly spending cap on the AI account as a last line of defense.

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
- Trade-off: Needs a background job mechanism and status polling in the recruiter UI. The exact mechanism is decided on Day 4.

## D-14: FastAPI as a separate backend layer, hosted on Render
- Day: 3 (hosting chosen on Day 4)
- Status: Decided
- Decision: Next.js (Vercel) for the UI, FastAPI for business logic, background evaluation, and AI calls, Supabase for data, auth, and storage, in one monorepo (`frontend/`, `backend/`, `docs/`). FastAPI is hosted on Render's free web service. If it becomes unavailable, the fallback is FastAPI as a Vercel Function (see `architecture.md`, section 2).
- Alternatives: Next.js only (route handlers and server actions); FastAPI on Vercel, Google Cloud Run, Koyeb, Fly.io, or Railway.
- Why: Keeps API keys and prompts server-side with clean layering, and gives a natural home for background evaluation and PDF processing. Render runs a normal long-lived process, needs no card, and has no request-size limit below our 5 MB CV limit (Vercel Functions cap a request body at 4.5 MB, and background work there needs Vercel Queues, still in beta).
- Trade-off: A second deployment, CORS, and JWT verification between the two services. FastAPI connects to Postgres directly and therefore bypasses row-level security, so ownership checks must be enforced in FastAPI code (see S1-B6). The free Render service sleeps after 15 minutes without traffic and takes about a minute to wake up, which is longer than the 30 seconds in NFR-9. Loading states cover this, and an optional keep-warm ping can remove it. Free services have no cron, so stuck evaluations are checked inside the application.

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
- Why: Confirmation and reset need email sending, which is a large setup surface for little value in a demo. Email confirmation does not stop determined abuse, since temporary emails work. Real protection comes from limits: login rate limits from Supabase, `MAX_ROLES_PER_USER`, the per-role application cap, and a spending limit on the AI account. A clear message on duplicate sign up gives a better experience.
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

---

## Open decisions

- How the background evaluation runs on Render, and how stuck evaluations are detected (Day 4)
- JWT signing system of the Supabase project, and how the backend verifies tokens (Day 5)
- Which AI model to use for evaluation, and how to enforce structured output (Day 4)
- Monthly spending cap on the AI account (before the public link is shared)
