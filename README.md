# TalentLens

**A workspace where recruiters define a role, collect PDF applications through a public link, and review an AI evaluation of each CV against the role's criteria.**

**Live demo:** <https://talent-lens-self-beta.vercel.app>

**Status:** V1 is feature-complete (Specs 1 to 7) and deployed (first production deployment on 2026-12-16). Final checks and polish are in progress; open items are in [`docs/backlog.md`](docs/backlog.md).

---

## The problem and the product

Reviewing CVs against a role is slow and inconsistent. Two people read the same CV and reach different conclusions, and the reasons are rarely written down.

In TalentLens a **recruiter** creates a **role** with explicit **criteria**: required skills, preferred skills, minimum years of experience, and custom criteria. Each role has a **public link**. **Candidates** apply through it without an account, with their name, email, and a PDF CV. In the background, each CV is evaluated against the role's criteria, and the recruiter sees a **fit score** (0 to 100), a **fit label** (Strong, Possible, or Weak match), a short summary, strengths, gaps, interview focus areas, and an estimate of relevant years of experience.

The recruiter reviews the candidates, opens the CV next to the evaluation, changes the criteria when the role changes, re-evaluates the candidates they choose, and compares candidates side by side. The AI assists; the recruiter decides. The system never rejects, contacts, or automatically ranks a candidate, and candidates never see their evaluation.

**Technically:** a Next.js frontend on Vercel, a FastAPI backend on Render, and Supabase for Postgres, Auth, and private file storage. The backend extracts the CV text in a time-limited child process, checks that it is English, stores the application, and queues it in the database. A worker inside the backend process claims queued candidates with a lease, calls OpenAI with Structured Outputs, and validates every answer against the evaluation spec before saving it. Every change to a role's description or criteria creates a new, immutable **criteria version**, and every evaluation records the version it was made against.

## Try it

There are no shared demo credentials. Use your own account:

1. **Sign up** with your name, an email, and a password (at least 8 characters, with lowercase, uppercase, a digit, and a symbol). Email confirmation is off, so you land in the app right away.
2. **Create a role:** title, description, and criteria. New roles start **Paused**; turn on accepting applications on the role page.
3. **Copy the public link** and open it in a private window.
4. **Apply** with an English PDF CV (up to 5 MB and 10 pages, with selectable text; scanned images are rejected). Please use a sample or fictional CV, not someone else's personal data: the CV text is sent to OpenAI for the evaluation.
5. **Back as the recruiter,** open the role's candidates. The candidate shows "processing", then the evaluation, usually in about a minute.

The backend runs on Render's free plan and sleeps after 15 minutes without traffic, so the first request after a quiet period can take up to a minute while the server wakes. The public form allows 5 application attempts per hour from one address, and an account can have up to 5 roles.

## Features

These are the V1 features as specified in [`docs/specs.md`](docs/specs.md):

- **Accounts (Spec 1):** sign up and log in with Supabase Auth. Every recruiter resource is reachable only by its owner; a missing resource and someone else's resource give the same Not found response.
- **Roles and criteria versions (Spec 2):** required and preferred skills, minimum years, and custom criteria. Each edit to the description or criteria creates a new version; earlier evaluations stay linked to theirs. Each role has a per-role application cap, a Paused/Accepting switch, link regeneration, and permanent deletion with confirmation.
- **Public application page (Spec 3):** no candidate account. The page checks the rate limit first, then a hidden honeypot, the role status, the fields, and the PDF (real PDF by content, size, pages, not encrypted, extractable text, English). A duplicate email gets the same confirmation as a new application and reveals nothing. The cap per role holds even under simultaneous submissions.
- **Candidates (Spec 4):** a list per role with pagination, filters (status, fit label, score, years), and sorting, refreshed while the tab is visible. The candidate page has four tabs: Evaluation, CV (embedded PDF viewer through short-lived signed links, extracted text, download), Evaluations, and Candidate (contact and consent record).
- **Background evaluation (Spec 5):** a database-backed queue worked by a loop inside FastAPI, with a claim lease, a time limit and up to two attempts per evaluation, a stuck check ("Timed out"), and Re-evaluate (up to 5 evaluations per candidate). A failed attempt never overwrites the last good result.
- **History (Spec 6):** every criteria version of a role, the candidates evaluated against each version, and every past evaluation of a candidate. Read-only.
- **Comparison (Spec 7):** 2 to 4 candidates evaluated against the same criteria version, side by side, ordered by score. It selects no one and makes no decision.
- **Across the app:** loading, empty, error, and Not found states on every screen; English only (non-English CVs are rejected); an enforced Content-Security-Policy in production.

What V1 deliberately leaves out (DOCX CVs, OCR, teams, ATS integrations, bulk actions, exports, password reset, and more) is listed in [`docs/v1-scope.md`](docs/v1-scope.md).

## Screenshots

| | |
|---|---|
| ![Roles list](docs/images/01-roles.png) | ![Create role form](docs/images/02-create-role.png) |
| The roles list with each role's status (Accepting or Paused) and application count, with summary counts above it. | Creating a role: a three-step form (Basics, Criteria, Applications) with a live summary of how applications will be evaluated. |
| ![Candidates list](docs/images/03-candidates.png) | ![Candidate Evaluation tab](docs/images/04-candidate-details.png) |
| A role's candidates with filters and sorting; each row shows status, score, fit label, and the AI's years-of-experience estimate. | A candidate's Evaluation tab: score, fit label, the AI's years-of-experience estimate, and the AI-generated summary. |
| ![Candidate Evaluations tab](docs/images/05-evaluations-history.png) | ![CV tab with the PDF viewer](docs/images/06-cv-viewer.png) |
| The Evaluations tab: every evaluation of a candidate, newest first, each tied to the criteria version it used. | The CV tab: the candidate's PDF in the embedded viewer, with Open in new tab and Download. |
| ![Public application page](docs/images/07-apply.png) | |
| The public application page a candidate opens from the role's link. | |

## Architecture

```mermaid
flowchart LR
    B["Browser"]
    V["Vercel<br/>Next.js app"]
    subgraph R["Render: one FastAPI process"]
        API["API"]
        W["Evaluation worker"]
    end
    subgraph S["Supabase"]
        DB[("Postgres")]
        AU["Auth"]
        ST["Storage<br/>private CV bucket"]
    end
    O["OpenAI API"]

    V -- "pages and code" --> B
    B -- "sign up, log in" --> AU
    B -- "API calls with access token,<br/>CV upload" --> API
    B -- "CV viewer<br/>(short-lived signed link)" --> ST
    API --> DB
    API --> ST
    W -- "claim, store result" --> DB
    W -- "evaluation request" --> O
```

The browser talks to Supabase Auth directly for accounts; every data operation goes through FastAPI, which verifies the Supabase access token (ES256, cached public keys) and filters every query by the signed-in user. Secrets (database, Supabase service key, OpenAI key) exist only on Render. Postgres has row-level security on every table with no policies, and the public key has no table grants.

**Evaluation flow.** An application is checked and its CV text extracted before anything is stored. The CV goes to the private bucket under a generated name, and the candidate row is created with status `processing` in one transaction that also enforces the cap per role and one application per email. The candidate gets "Application received" right away. The worker polls the database, claims the oldest waiting candidate with `FOR UPDATE SKIP LOCKED` and a claim token, and reads the role's current criteria version. It sends the role data and the extracted CV text to OpenAI in delimited data blocks. The email from the application form, the consent record, and the stored PDF are never sent. The CV text is not redacted, though: it is sent as extracted (cut to 30,000 characters, with only the block markers removed), so contact details written in the CV itself reach OpenAI. The request uses a strict JSON schema, `store=false`, and SDK retries off. The answer is validated against the Spec 5 rules, and the result is written only if the candidate still exists, is still `processing`, and still holds this worker's claim. The fit label is derived from the score, never stored. A candidate still waiting after 5 minutes is marked "Timed out" and can be re-evaluated. Details: [`docs/architecture.md`](docs/architecture.md), sections 3 and 8.

### Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.3.8 (App Router), React 19.2.8, TypeScript 5, CSS Modules with design tokens, lucide-react 1.52.0, @supabase/supabase-js 2.117.3 (auth only) |
| Frontend tests | Vitest 4.1.11, Testing Library, jsdom |
| Backend | Python 3.13 (3.13.14 pinned in `.python-version`), FastAPI 0.142.2, Uvicorn 0.54.0, pydantic-settings 2.16.0 |
| Database access | SQLAlchemy 2.1.5 (async) with asyncpg 0.32.0, Alembic 1.20.0 migrations |
| Auth check | PyJWT 2.15.1 against the Supabase project's public keys (JWKS) |
| CV processing | PyMuPDF 1.28.2 in a separate, time-limited process; lingua-language-detector 2.2.0 for the English check |
| AI | openai 3.37.0 (Responses API, Structured Outputs). Model and reasoning effort are settings; production uses `gpt-5.6-terra` with low effort ([D-36](docs/decisions.md)) |
| Backend tooling | pytest 9.1.1, ruff 0.16.10 |
| Hosting | Vercel (frontend), Render free web service (backend), Supabase free projects (one for development, one for production) |

Exact versions are pinned in [`frontend/package.json`](frontend/package.json) and [`backend/pyproject.toml`](backend/pyproject.toml).

## Engineering decisions worth reading

The full log, with alternatives and trade-offs for every choice, is [`docs/decisions.md`](docs/decisions.md).

- **AI output is never trusted** ([D-35](docs/decisions.md#d-35-the-ai-answer-is-requested-with-structured-outputs-and-validated-again-in-the-backend), [D-22](docs/decisions.md#d-22-the-fit-label-is-derived-from-the-score-by-the-system), [D-62](docs/decisions.md#d-62-prompt-versions-are-frozen-by-fingerprints-listed-in-a-registry-and-compared-with-a-read-only-tool-that-is-a-dry-run-by-default)). A strict schema shapes the answer, the backend validates every limit again, the CV is fenced off as untrusted data, and the fit label is derived by the system. Prompt versions are frozen by SHA-256 fingerprint tests, so a stored evaluation always maps to the exact text that produced it.
- **The queue is the `processing` status, with a lease** ([D-29](docs/decisions.md#d-29-the-processing-status-is-the-queue-worked-by-a-loop-inside-fastapi)). No extra queue service: work survives restarts, and the longest possible evaluation (2 × 60 s + 2 s) is checked at start-up to stay below the 150 s lease, so a running evaluation is never claimed twice.
- **CVs are parsed in a separate process** ([D-33](docs/decisions.md#d-33-pdfs-are-checked-and-read-with-pymupdf-in-a-separate-time-limited-process)). A hostile or broken PDF runs into a 10-second time limit (and, on Linux, a memory limit) in a child process instead of affecting the API process.
- **Application endpoint order, and the honeypot lesson** ([D-37](docs/decisions.md#d-37-the-per-ip-application-limit-is-counted-in-the-memory-of-the-fastapi-process), [D-91](docs/decisions.md#d-91-the-honeypot-field-gets-a-neutral-name-and-password-manager-opt-outs-a-filled-honeypot-is-logged), [D-92](docs/decisions.md#d-92-the-honeypot-is-a-hidden-checkbox-not-a-text-field)). The rate limit is checked before the body is read, then the honeypot, the role, and the fields. In production, browser autofill filled the hidden text honeypot and real applications were silently dropped; it became a neutrally named hidden checkbox, and a discarded application is now logged.
- **RLS hardening is a documented manual step** ([D-94](docs/decisions.md#d-94-production-hardening-step-3b-stays-a-documented-manual-step-not-an-alembic-migration)). A new Supabase project grants the public roles full privileges on new tables. These grants are revoked once per project in addition to RLS with no policies and the Data API turned off.
- **The Content-Security-Policy is enforced** ([D-96](docs/decisions.md#d-96-csp-is-enforced-in-production-was-report-only)). It ran in report-only mode until the deployed pages were checked for violations, then switched to enforcing in production.
- **Staying on Render's free plan, without a keep-warm ping** ([D-95](docs/decisions.md#d-95-the-backend-stays-on-render-free-without-the-keep-warm-ping-cold-starts-are-accepted-starter-is-the-upgrade-path-before-real-customers)). A ping that defeats the free tier's idle spin-down conflicts with Render's Acceptable Use Policy on a conservative reading, so the project accepts cold starts and moves to a paid instance before the first real customer.

## Run it locally

### Prerequisites

- Python 3.13
- Node.js and npm (developed with Node 24; `package.json` sets no `engines`)
- A Supabase project for development: email confirmation off, ES256 signing keys, and a private Storage bucket `cvs` (PDF only, 5 MB, no storage policies). The settings are listed in [`docs/deployment.md`](docs/deployment.md), section 5.
- An OpenAI API key

### Environment variables

Copy the examples and fill in the values. The real files are ignored by git.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

**Backend** (`backend/.env`, read by `app/core/config.py`; a missing required value stops the start-up):

| Name | Purpose |
|---|---|
| `APP_ENV` | `development` or `production`. The tests run only with `development` |
| `FRONTEND_ORIGIN` | The only origin CORS allows (`http://localhost:3000` locally) |
| `DATABASE_URL` | Secret. Postgres connection string (the Supabase transaction pooler) |
| `SUPABASE_URL` | The Supabase project URL (token issuer, public keys, Storage) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret. Backend only; reaches the private CV bucket |
| `OPENAI_API_KEY` | Secret. Backend only |
| `AI_MODEL`, `AI_REASONING_EFFORT` | The evaluation model and its reasoning effort |
| `WORKER_ENABLED` | Optional, default `true`. Set `false` locally to stop evaluations (and OpenAI spending) |

Optional tuning values (pool size, bucket name, timeouts, worker and PDF limits) have defaults in code and are listed in `backend/.env.example`.

**Frontend** (`frontend/.env.local`; everything here is public):

| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | The backend URL (`http://localhost:8000` locally) |
| `NEXT_PUBLIC_SUPABASE_URL` | The Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The public (anon) key, never the service role key |

### Backend

From `backend/`:

```bash
py -3.13 -m venv .venv                 # macOS/Linux: python3.13 -m venv .venv
.venv\Scripts\activate                 # Git Bash: source .venv/Scripts/activate; macOS/Linux: source .venv/bin/activate
python -m pip install -e ".[dev]"
alembic upgrade head                   # creates the tables in the database of DATABASE_URL
uvicorn app.main:app --reload --no-access-log
```

The health check is at <http://localhost:8000/health>. `--no-access-log` keeps client IP addresses out of the log. Alembic loads the app settings, so `backend/.env` must be complete before the migration. On a new Supabase project, also revoke the default grants of the public roles once ([`docs/deployment.md`](docs/deployment.md), section 9, step 3b).

### Frontend

From `frontend/`:

```bash
npm install
npm run dev                            # http://localhost:3000
```

### Tests and checks

```bash
# Backend, from backend/ with the venv active
ruff check .
ruff format --check .
pytest tests/roles -m "not slow"       # one feature folder, without the slow tests
pytest                                 # the full suite

# Frontend, from frontend/
npm run lint
npm test                               # Vitest, runs once
npm run build
```

Notes on the backend tests:

- They need `APP_ENV=development` and run against the real database in `DATABASE_URL`, over the network. They create rows under random user ids and delete only those, but point them at a development project, never production.
- The full suite is slow because of the network round trips: the last measured full run took 58 min 49 s. Running only the folder you changed (`tests/<feature>`) with `-m "not slow"` is the practical default.
- Tests marked `slow` include two real OpenAI calls (`tests/evaluations/test_real_openai.py`). They run, and cost money, whenever the OpenAI values are set in `backend/.env`, unless you deselect them with `-m "not slow"`.

On Windows, run Vitest from a path with an uppercase drive letter (for example PowerShell in `D:\...`); a lowercase `d:/` path from Git Bash makes every test file fail with "Vitest failed to find the current suite".

## Known limits

- **Cold starts.** The free Render service sleeps after 15 minutes without traffic. The app's own start was measured at about 18 seconds; Render says a free instance can take 50 seconds or more to wake.
- **The worker runs in the web process.** While the service sleeps, nothing is evaluated. A candidate still waiting when it spins down waits for the next request, and if 5 minutes have passed by then it is marked "Timed out" and needs Re-evaluate.
- **Single instance.** The per-address rate limit is counted in memory, so it resets on every restart, deploy, or spin-down, and it holds only with one process. The queue itself is safe with more than one instance.
- **PDF limits on the free CPU.** A 4.55 MB one-page PDF passed on Render; a real multi-page CV close to 5 MB has not been tried there yet. Memory use on Render cannot be measured on the free plan.
- **Scope.** English PDF CVs only, no OCR, no password reset or email verification, one recruiter per role.
- **AI.** The same CV can score differently on two runs. Prompt injection is reduced by data separation and instructions, not eliminated; a CV can at most influence its own evaluation, which the recruiter reviews. OpenAI keeps abuse-monitoring logs for up to 30 days even with `store=false` ([D-55](docs/decisions.md#d-55-openai-requests-are-sent-with-storefalse-abuse-monitoring-logs-remain-for-up-to-30-days)).
- **Device and browser checks.** The app was checked once on a real phone on 2026-12-20, for layout only. Not yet checked: Firefox, Safari, Edge, other devices, a full screen-reader pass, and the honeypot with password managers on phones.
- **CSP.** The policy still allows `'unsafe-inline'` scripts and styles.

## Roadmap

- Move the backend to Render Starter before the first real customer (no code change).
- Buy the PyMuPDF commercial licence (or replace the library) before the first paying customer.
- Finish the cross-browser, device, and screen-reader checks.
- A nonce-based CSP without `'unsafe-inline'`.
- Move the rate limiter to the database if abuse appears.

## Documentation

| Document | What it answers |
|---|---|
| [`docs/product-brief.md`](docs/product-brief.md) | The problem, the user, and why AI |
| [`docs/v1-scope.md`](docs/v1-scope.md) | What is in and out of V1 |
| [`docs/specs.md`](docs/specs.md) | Exact behavior: Specs 1 to 7 with stable IDs for behaviors, acceptance criteria, and edge cases |
| [`docs/architecture.md`](docs/architecture.md) | Hosting, auth, data model, storage, queue, PDF processing, AI layer, structure |
| [`docs/decisions.md`](docs/decisions.md) | Every technical decision, with alternatives and trade-offs |
| [`docs/deployment.md`](docs/deployment.md) | Production setup, verification run, and what is still unverified |
| [`docs/backlog.md`](docs/backlog.md) | Open work |
| [`docs/ai-log.md`](docs/ai-log.md) | How AI tools were used, and what was checked or corrected by hand |
| [`docs/design/`](docs/design/) | Design system, screen designs, and design tokens |

The project was built spec-first and AI-assisted: Claude was used for specs, architecture, and review, Claude Code for building, and Claude Design for the design, under the rules in [`CLAUDE.md`](CLAUDE.md), with the owner reviewing every change.

## License

AGPL-3.0 ([`LICENSE`](LICENSE)), because the PDF library PyMuPDF is AGPL-3.0 and the public demo is a network service ([D-33](docs/decisions.md#d-33-pdfs-are-checked-and-read-with-pymupdf-in-a-separate-time-limited-process), [D-97](docs/decisions.md#d-97-the-project-is-licensed-agpl-30-because-of-pymupdf-commercial-pymupdf-licence-before-paying-customers)). A commercial PyMuPDF licence is planned before paying customers, at which point the project licence can be revisited by its copyright holder.

Copyright (C) 2026 Ezaldeen-Asqool.

## Author

[Ez-Asqool on GitHub](https://github.com/Ez-Asqool)
