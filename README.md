# TalentLens

**An AI candidate evaluation workspace for recruiters.**

A recruiter creates a role with clear criteria, shares a public application link, and candidates apply with a PDF CV. TalentLens evaluates each candidate against the role in the background and gives the recruiter a score, a short summary, strengths, gaps, and interview focus areas. The recruiter can change the criteria, re-evaluate, keep the history, and compare candidates side by side.

> **Status:** in development (30-day build). Not deployed yet.
> Live demo: _coming soon_

<!-- Screenshots: add 3 to 5 after the UI is built (Day 28). Suggested: dashboard, role page, candidate list, evaluation, comparison. -->

---

## The problem

Reviewing CVs against a role is slow and inconsistent. Two recruiters read the same CV and reach different conclusions, and the reasons are rarely written down. TalentLens makes the criteria explicit, applies them the same way to every candidate, and keeps a record of what was evaluated against which version of the criteria.

## What it does (V1)

- **Roles with versioned criteria:** required skills, preferred skills, minimum years, and custom criteria. Every edit creates a new version; old evaluations stay linked to the version they used.
- **Public application link:** candidates apply without an account (name, email, PDF CV, consent). Protected against spam and abuse.
- **Background AI evaluation:** structured result with score, summary, strengths, gaps, and interview focus. The fit label is derived from the score.
- **Candidate review:** filters, sorting, pagination, CV download, re-evaluation, deletion.
- **History:** all criteria versions of a role and every past evaluation.
- **Comparison:** 2 to 4 candidates side by side for the same criteria version.

What V1 deliberately does not do (bulk actions, ATS integrations, exports, password reset, and more) is listed in [`docs/v1-scope.md`](docs/v1-scope.md).

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router), TypeScript, hosted on Vercel |
| Backend | FastAPI (Python), hosted on Render |
| Database, auth, files | Supabase (Postgres, Auth, private Storage) |
| AI | OpenAI, structured outputs |
| PDF and language checks | PyMuPDF, lingua-py |

Why each choice was made, with the alternatives considered, is in [`docs/decisions.md`](docs/decisions.md).

## How it is built

This project follows a spec-first workflow, built with Claude Code under written rules ([`CLAUDE.md`](CLAUDE.md)).

1. **Product brief and V1 scope** define what to build and what not to.
2. **Specs** (7 of them) define behavior with stable IDs for behaviors, acceptance criteria, edge cases, and non-functional requirements.
3. **Architecture** defines hosting, authentication, data model, storage, the evaluation queue, the AI layer, and project structure. Every section lists the requirements it serves.
4. **Decisions log** records each technical choice and its alternatives.
5. Each feature is built from one spec per session, then reviewed and tested by a human.

| Document | Purpose |
|---|---|
| [`docs/product-brief.md`](docs/product-brief.md) | Problem, user, why AI |
| [`docs/v1-scope.md`](docs/v1-scope.md) | What is in and out of V1 |
| [`docs/specs.md`](docs/specs.md) | Exact behavior and acceptance criteria |
| [`docs/architecture.md`](docs/architecture.md) | How the system is built |
| [`docs/decisions.md`](docs/decisions.md) | Technical decisions and alternatives |
| [`docs/ai-log.md`](docs/ai-log.md) | How AI was used, and what was corrected by hand |
| [`docs/design/`](docs/design/) | Design system, screen designs, and design tokens |
| [`docs/case-study.md`](docs/case-study.md) | Case study (written at the end of the build) |

## Repository structure

```
talentlens/
  docs/        product brief, scope, specs, architecture, decisions, design
  frontend/    Next.js app (src/app, src/features, src/components, src/lib, src/styles)
  backend/     FastAPI app (app/ with feature folders, core/, integrations/)
  CLAUDE.md    rules for working with Claude Code
```

The full structure and the rules between folders are in [`docs/architecture.md`](docs/architecture.md), section 10.

## Getting started

### Requirements

- Node.js and npm (developed with Node 24)
- Python 3.13
- A Supabase project and an OpenAI API key (needed from the first feature that uses them)

### Environment variables

Copy the example files and fill in the values. Real `.env` files are never committed.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Secret keys (`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`) belong to the backend only. Variables starting with `NEXT_PUBLIC_` are visible in the browser and must never hold a secret.

### Run the backend

```powershell
cd backend
py -3.13 -m venv .venv
.venv\Scripts\activate
python -m pip install -e ".[dev]"
uvicorn app.main:app --reload --no-access-log
```

The health check is at <http://localhost:8000/health>. On macOS or Linux, use `python3.13` and `source .venv/bin/activate`.

### Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>.

### Tests and checks

```bash
# backend (from backend/, venv active)
pytest
ruff check .
ruff format --check .

# frontend (from frontend/)
npm run lint
npm run build
```

## Known limitations

_To be completed before release. Already known and documented in `docs/architecture.md`:_

- The free hosting tiers sleep when idle, so the first request after a pause can take about a minute.
- Evaluations run in a worker inside the backend process. After a restart, an unfinished evaluation is picked up again; if it stays stuck past the timeout, it is marked failed and can be re-run.
- Scanned (image-only) CVs are rejected; there is no OCR in V1.
- English-language CVs only.

## Project timeline

Built as a 30-day, spec-driven project. Progress and decisions are recorded in `docs/`.

## License

_To be decided._ Note: the PDF library (PyMuPDF) is AGPL-3.0 licensed, which affects how this project can be licensed and distributed (see `docs/architecture.md`, section 7).
