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
| D-13 | Sync vs async processing | Decide later |
| D-14 | FastAPI as a separate backend layer | Decide later (likely Yes) |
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
- Status: Decided (backend layer still open, see D-14)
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
- Trade-off: Submission takes longer (roughly 10-30 seconds of processing), so candidates need a status (processing, evaluated, failed) and the UI needs clear loading and error states. Whether processing is synchronous or asynchronous is decided on Day 4.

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
- Decision: Treat CV text as untrusted data (clearly separated from instructions in the prompt, and model output validated against a JSON schema). CV files are stored privately and only the owning recruiter can access them. The form has a consent checkbox stating that applications are processed with AI, and warns that this is a demo so test CVs should be used. Recruiters can delete a candidate together with their CV file.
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

---

## Open decisions

## D-13: Processing model for submissions (synchronous vs asynchronous)
- Day: to be decided on Day 4
- Status: Open
- Options: Respond after processing completes, or respond immediately with a "processing" status and let the UI poll.
- Considerations: The evaluation can take 10-30 seconds. Asynchronous gives a better experience and clearer status handling, at the cost of more moving parts.

## D-14: Add FastAPI as a separate backend layer?
- Day: to be decided on Day 4
- Status: Open
- Proposal: Next.js (Vercel) for the UI, FastAPI for business logic and AI calls, Supabase for data, auth, and storage, in one monorepo (`frontend/`, `backend/`, `docs/`).
- Considerations: Keeps API keys and prompts server-side and gives clean layering, but adds a second deployment, CORS, and JWT verification between the two services. FastAPI connects to Postgres directly and therefore bypasses row-level security, so ownership checks must be enforced in FastAPI code.
