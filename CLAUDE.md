# CLAUDE.md: TalentLens

TalentLens is an AI candidate evaluation workspace. A recruiter creates a role with criteria, shares a public application link, candidates apply with a PDF CV, and the system evaluates each candidate against the role in the background. The recruiter reviews, re-evaluates after changing criteria, and compares candidates.

Stack: Next.js (Vercel), FastAPI (Render), Supabase (Postgres, Auth, Storage), OpenAI.

This file tells you how to work in this repository. Read it at the start of every session.

---

## 1. Source of truth

The documents in `docs/` are the source of truth. Code follows them, not the other way round.

| File | What it answers |
|---|---|
| `docs/product-brief.md` | What the product is and who it is for |
| `docs/v1-scope.md` | What is in V1 and what is out |
| `docs/specs.md` | Exact behavior: Specs 1 to 7, behaviors (B), acceptance criteria (AC), edge cases (E), non-functional requirements (NFR), constants |
| `docs/decisions.md` | Why each technical choice was made (D-01 and up) |
| `docs/architecture.md` | How it is built: hosting, auth, tables, storage, queue, PDF, AI, structure, screens, flows, components |
| `docs/ai-log.md` | Log of AI-assisted work, with the corrections and what changed |
| `docs/backlog.md` | Open work by plan day and other open items |
| `docs/design/` | How it looks: the design system page, screen designs, and the tokens in `tokens/` (D-42) |
| `docs/case-study.md` | Skeleton of the case study, written at the end of the build |

**At the start of a task, read all four of `v1-scope.md`, `specs.md`, `decisions.md`, and `architecture.md`, then work from the spec named in the task.** Do not skim. If they disagree with each other, stop and report it (see section 7).

IDs are stable. Refer to them in code comments, commit messages, and tests: `S3-B4` (behavior), `S3-AC7` (acceptance criterion), `S3-E2` (edge case), `NFR-9`, `D-35`.

---

## 2. How to work

One spec per session. Work in small, scoped steps.

1. **Restate the task** in your own words: which spec, which behaviors, which files you will touch. Wait for a yes if the task is large or unclear.
2. **Plan before editing.** List the files to create or change. Keep it minimal.
3. **Implement only what the spec says.** No extra features, no "nice to have", no unrequested abstractions. If the spec is silent, do the simplest thing and mention it in your summary.
4. **Test against the spec.** For every acceptance criterion and edge case of the spec, there should be a test or a clear manual check. Cover three kinds of input: normal, weak, and edge-case.
5. **Run it.** Run the tests, the linters, and the app. Never report "done" for code you did not run.
6. **Report briefly:** what changed, which IDs are covered, what is not covered, what you assumed. Do not recap the steps.
7. **Commit only when asked.** When asked, make small commits with a clear message that names the spec or ID.

Do not mark something as done if a test fails, the work is partial, or you hit an unresolved error.

### Build order

Specs are built in number order (1 to 7). Backend features follow the same order, because a feature may import only from features that come before it (section 4). Do not start a spec before the one it depends on works.

### The human reviews everything

The owner reviews every change. Write code that is easy to review: small functions, clear names, no cleverness. If something is complicated, say why in one sentence.

---

## 3. Hard rules (do not break these)

**Security and privacy**
- Never commit secrets. `.env` files are ignored. Only `.env.example` files are committed. Never print or log a secret.
- Secret keys (`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`) exist only in the backend. Anything starting with `NEXT_PUBLIC_` is public. Never put a secret there.
- Every owner-scoped query filters by the signed-in user. A missing resource and a resource owned by someone else give the **same** response (S1-B6).
- Never use `session.get(...)` for an owner-scoped read. Write the query with the ownership condition.
- Do not store or log candidate IP addresses (D-37). The in-memory limiter keeps no IP in logs.
- Do not log CV text, candidate emails, or names. Log IDs only.
- Never write secrets, connection strings, API keys, Supabase project references, candidate data, or real email addresses in any file of this repository, docs included. Test and example addresses use example.com.
- Do not edit, create, or print the contents of any `.env` file; the owner sets those values.

**Data**
- Criteria versions are immutable. An edit creates a new `role_versions` row. An evaluation always points to the `role_version_id` it used (D-09, D-31).
- The fit label (Strong match, Possible match, Weak match) is **derived** from the score using the thresholds in the constants. Never store it.
- A failed attempt is not an evaluation record. Only the status on the candidate changes.
- Each table has one owner module; only its `service.py` and `queries.py` write to the table. The exceptions are listed in `architecture.md` section 10 ("Exceptions (the writers of `candidates`)"): `applications` creates candidate rows at submission, `candidates` deletes them, and `evaluations/queue.py` writes the queue columns. Add no other exception without recording it there.
- Migrations are written and reviewed by hand with Alembic. Never rely on auto-generate without reading the output.

**Constants**
- Every number that comes from the specs (limits, thresholds, timeouts, page sizes) is defined **once** in the specs Constants table and defined once in the code that uses it (`core/constants.py`, `lib/constants.ts`, or both), and each file is tested against the table. Never hard-code a number in feature code. Never invent a new number without recording it.
- Tuning values defined in `architecture.md` (worker poll interval, lease, pool size, and similar) are settings in `core/config.py`, not constants.
- Values marked "Proposed default" in the specs may be changed, but only by changing the one definition and telling the owner.

**AI**
- All prompts live in one place (`backend/app/integrations/ai/`). No prompt text inside feature code.
- The model and the reasoning effort come from settings (`AI_MODEL`, `AI_REASONING_EFFORT`), never from a literal in code.
- The AI response is validated against the Spec 5 schema before it is saved. Never trust the model output.
- SDK retries are off. Retries follow the attempts and errors table in `architecture.md` section 8.

**Working environment**
- Stop only the processes you started (by process id). Never kill processes by name (for example `taskkill /IM node.exe`), because that stops unrelated programs on the machine.

**Language**
- Everything in the repository is **English**: code, comments, commit messages, docs, UI text, error messages. The product accepts English CVs only.

---

## 4. Structure rules

The full layout is in `architecture.md` section 10. In short:

```
docs/        the documents above
frontend/    Next.js App Router + TypeScript
backend/     FastAPI
```

**Backend** (`backend/app/`)
- Feature folders: `roles`, `applications`, `candidates`, `evaluations`, `history`, `compare`. Each has `router.py`, `schemas.py`, `models.py`, `service.py`, `queries.py`.
- Shared code: `core/` (config, constants, db, auth, errors, file_cleanup, latin_script, path_params) and `integrations/` (pdf_reader, pdf_job, language, storage, ai).
- Import rules: a feature may import only `core/`, `integrations/`, and the **public service functions** of earlier features. Never import another feature's `queries.py` or `models.py` to write to its tables.
- Routers are thin: parse the request, call a service function, return a schema. No business logic in routers.
- Services own the transaction. One request, one transaction, committed by the service.
- Database access: SQLAlchemy ORM (async, asyncpg) for ordinary reads and writes. Explicit SQL for exactly these cases: the queue claim, the guarded evaluation write, the conditional re-evaluate update, the stuck-evaluation update, and the `file_cleanup` copy. The submission transaction locks the role row with the ORM (`with_for_update()`, D-39 Amendment 1). No lazy loading; load what you need explicitly.

**Frontend** (`frontend/src/`)
- Route files in `app/` are thin. Route groups: `(auth)`, `(public)`, `(recruiter)`.
- Feature code in `features/<feature>/`. Components used by two or more features go in `components/`.
- All API calls go through `lib/api` (it attaches the token and retries once on a 401). Do not call `fetch` to the backend from components.
- Screens, routes, and their states are in `architecture.md` sections 11 to 13 and in each spec's "UI states" table. Build every state, not only the normal one: loading, empty, error, and the edge cases.
- Follow the design in `docs/design/` (the design system page and the screen designs). Do not invent a new visual style per screen.
- Use only the tokens in `docs/design/tokens/` (colors, spacing, radius, elevation, motion, fonts). Never hard-code a color, font, or duration. If a design shows a value that is not a token, report it and ask; do not copy it.
- Motion: animate only `transform` and `opacity`, use the motion tokens, and respect `prefers-reduced-motion`.

---

## 5. Code quality

- Keep functions small and single-purpose. If a function needs a comment to explain what it does, split it or rename it.
- Names say what a thing is or does. No abbreviations, and no vague names such as `data`, `temp`, `helper`, `utils`.
- Comments explain why, not what. Reference spec IDs where behavior comes from a spec.
- Type everything: Python type hints on all function signatures; no `any` in TypeScript.
- Handle errors with the shapes in `core/errors.py` (backend) and `lib/api` (frontend). Never swallow an exception silently, and never return a raw exception message to the client.
- No dead code, no commented-out code, no TODO without a spec or decision ID.
- Do not refactor or reformat code unrelated to the task. If you see a problem elsewhere, tell me; do not fix it silently.
- Prefer the simplest solution that meets the spec. No new abstraction until the same code appears a third time.
- Every new behavior has a test. A bug fix starts with a test that fails.
- Before adding a dependency, check whether the standard library or an existing dependency already does the job.

---

## 6. Commands

Keep this list current when a command changes.

```bash
# Backend (from backend/). Python 3.13 (requires-python in pyproject.toml)
py -3.13 -m venv .venv                 # Windows; macOS/Linux: python3.13 -m venv .venv
.venv\Scripts\activate                 # Windows PowerShell / cmd
source .venv/Scripts/activate          # Windows Git Bash
source .venv/bin/activate              # macOS/Linux
python -m pip install -e ".[dev]"      # runtime + dev dependencies (exact pins in pyproject.toml)
uvicorn app.main:app --reload --no-access-log   # http://localhost:8000/health (no access log: it prints IPs, D-37)
alembic upgrade head                   # apply migrations to the database in DATABASE_URL
pytest                                 # needs APP_ENV=development; uses the development database over the network (D-48)
ruff check .
ruff format --check .
python -m scripts.compare_prompts --role scripts/example_role.json --cv-dir scripts/cvs   # dry run; add --yes to call OpenAI (costs money, D-62)

# Frontend (from frontend/)
npm install                            # dependencies (exact versions in package-lock.json)
npm run dev                            # http://localhost:3000
npm run lint
npm test                               # Vitest, runs once (D-45)
npm run build
```

**Running tests (standing rule).**
- Send the whole output of every test, lint, or check run to a log file, and read the log afterwards. Never cut the output with `tail` or `head` while the run is going: a failure above the cut is lost.
- End each log with a line `TESTS FINISHED: <time>`, and name the log in the report.
- Never estimate how long a run will take without measured data. Quote measured times only (for example the last full backend run), and record `pytest --durations=0` the first time a backend test file is run.
- Run Vitest from `D:\IT\TalentLens\frontend` in PowerShell (uppercase drive letter). From Git Bash the path can become `d:/IT/...`; Vite then loads `vitest` twice under two spellings of the path, and every test file fails with "Vitest failed to find the current suite". The `RUN` line of the output shows which path was used.

---

## 7. When something is unclear or wrong

- **Spec is silent or ambiguous:** pick the simplest reading, say which one you picked, and continue. If the choice is expensive to undo (schema, public API shape, a new constant), stop and ask first.
- **Documents contradict each other, or code would need to break a document:** stop. Report the contradiction with the IDs and file names. Do not "fix" it silently in code. The owner decides, and the document is updated first.
- **A "To verify" item in `architecture.md` comes up** (for example the Render memory limit or the Supabase signing keys): say so, check it when the service is available, and report what you found. Do not assume.
- **A needed library is not in the decisions:** propose it with one line of reason and the alternative. Do not add it without a yes. For the frontend, data fetching uses plain effects through `lib/api` with no data-fetching library (D-49), forms use no form library and tests use Vitest with Testing Library (D-45). Styling (CSS Modules with the design tokens) and icons (`lucide-react`) are decided in D-43.
- **Never invent facts** about pricing, limits, or library behavior. Look it up or say you do not know.

When a decision changes, update `docs/decisions.md` (new entry, never rewrite history) and the affected spec or architecture section in the same change.

---

## 8. Definition of done for a task

- The behaviors and acceptance criteria of the spec are met, and each has a test or a manual check.
- Edge cases of the spec are handled.
- Tests, linters, and the app run without errors.
- No hard-coded constants, no secrets, no unrequested features.
- The summary lists covered IDs, uncovered IDs, and assumptions.
- The owner has reviewed the diff.
