# Architecture: TalentLens

- **Version:** 1.40 (2026-12-21). Earlier versions: see Change history at the end.
- **Date:** 2026-12-21

This document describes how TalentLens is built: which parts exist, where they run, and how they talk to each other. `specs.md` says what the product does; this file says how. Every section names the requirements it serves, so a change here can be traced back to a spec.

Related documents: `product-brief.md`, `v1-scope.md`, `specs.md`, `decisions.md`.

## How to read this document

- Each section gives the **decision**, the **alternatives**, the **reason**, and the **requirements it serves** (spec IDs).
- A decision here that changes behavior described in a spec must be reflected in the spec first.
- Items marked **To verify** were read from documentation or secondary sources and must be checked when the service is set up.

## Section status

| # | Section | Status |
|---|---|---|
| 1 | System overview | Decided |
| 2 | Hosting and deployment | Decided |
| 3 | Background evaluation | Decided |
| 4 | Authentication and ownership | Decided |
| 5 | Database | Decided |
| 6 | File storage | Decided |
| 7 | PDF processing and language check | Decided |
| 8 | AI layer | Decided |
| 9 | Public form protection | Decided |
| 10 | Project structure | Decided |
| 11 | Screens and routes | Decided |
| 12 | User flows | Decided |
| 13 | UI components | Decided |

---

## 1. System overview

```mermaid
flowchart LR
    B[Browser running the Next.js app]
    N[Vercel: serves the Next.js app]
    F[FastAPI on Render]
    S[(Supabase: Postgres, Auth, Storage)]
    O[OpenAI API]
    N -- serves pages and code --> B
    B -- login, logout --> S
    B -- API calls with session token --> F
    F --> S
    F --> O
```

| Part | Technology | Role |
|---|---|---|
| Frontend | Next.js on Vercel | All pages, including the public application page. Holds no secrets |
| Backend | FastAPI on Render | All business logic: validation, ownership checks, PDF processing, background evaluation, AI calls |
| Data | Supabase (Postgres, Auth, Storage) | Database, accounts, private CV files |
| AI | OpenAI API | Evaluation only |

**Rules of the flow** (serves S1-B1, S1-B8, NFR-17):
- The login and sign-up pages are Next.js pages. The Next.js code running in the browser talks directly to Supabase Auth for sign up, log in, and log out. Passwords never reach Vercel or FastAPI.
- Every other data operation goes browser, then FastAPI, then Supabase. The browser never reads or writes application data in Supabase directly.
- Only FastAPI talks to OpenAI. The AI key exists only on the backend.

---

## 2. Hosting and deployment

**Decision (D-14):** Next.js on **Vercel** (Hobby), FastAPI on **Render** (free web service), data on **Supabase** (free), all in one monorepo.

**Alternatives considered:**
- FastAPI as a Vercel Function (everything on Vercel).
- Google Cloud Run, Koyeb, Fly.io, Railway.

**Why Render for FastAPI:**
- It runs a normal long-lived process, so work that continues after a response (the evaluation) needs no extra service.
- No request-size limit that conflicts with `MAX_CV_SIZE_MB`. Vercel Functions limit a request body to 4.5 MB, below our 5 MB, which would have forced a change to Spec 3.
- No credit card required for the free tier.

**Why not the others:** Vercel for FastAPI would need Vercel Queues (still beta) for background work and a change to the upload flow. Cloud Run needs a card and can spend beyond a budget. Koyeb's free instance is very small (0.1 vCPU). Fly.io and Railway have no lasting free allowance.

**Trade-offs of the free Render service:**
- It stops after 15 minutes without inbound traffic. The first request after that takes about a minute while it starts again. `NFR-9` states a target of 30 seconds, so this is a **known gap** that the loading states cover. An optional keep-warm ping (an external scheduler calling a health endpoint every 10 minutes) would remove it; 750 free instance hours per month cover a service running all month. **To verify** against Render's terms before using it. (v1.35: the ping runs since 2026-12-16, D-90 and D-93; Render's docs do not forbid it, a community reply discourages it, the terms are not read yet; on its first evening it failed and the service slept about 2.5 hours, `docs/deployment.md` section 2.4. v1.37: from the 22:10 run on 2026-12-16 it succeeded on every run through at least 12:40 on 2026-12-17, and the service stayed awake for more than 14 hours; the outage stays one unexplained incident, D-93.) **v1.38 (2026-12-20, D-95): the ping was removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy** on the owner's conservative reading (the policy does not name the spin-down; D-95 quotes the items). The 2026-12-17 result was a snapshot: the job's last execution, on 2026-12-18 at 11:00, failed with "output too large". The service runs without a ping and the cold start is accepted: the first visitor after 15 minutes of silence waits (about 18 s observed for the app's own start; Render says 50 s or more), the in-memory rate limiter resets on spin-down (D-37), and the worker runs in the same process, so evaluations run while the service is awake and candidates pending while it sleeps wait for the next request (Section 3, "Idle shutdown"). Without the ping the service sleeps normally: on 2026-12-19 it started at 20:54 and logged "Shutting down" at 21:08, and started again at 11:45 on 2026-12-20 when the owner opened the site. The backend moves to Render Starter before the first real customer.
- The file system is temporary. CVs are never kept on the backend's disk; they go to Supabase Storage (Section 6). PDFs are processed in memory or in a temporary file that is deleted right away.
- Free services get no cron jobs. The check that marks stuck evaluations as failed (S5-B9) therefore runs inside the application, in the worker loop: when the worker starts and on every poll (Section 3, D-54).
- Memory is limited (512 MB according to a secondary source, **to verify**; v1.35: the Render dashboard shows 512 MB and 0.15 CPU, owner reported; the memory actually used cannot be measured on the free plan). PDF processing must respect `MAX_CV_SIZE_MB`, `MAX_CV_PAGES`, and `PDF_PROCESSING_TIMEOUT_SECONDS`.
- Render may restart a free service at any time. A restart during an evaluation is handled by S5-B9.

**Configuration:**

| Item | Where | Notes |
|---|---|---|
| Frontend deploy | Vercel, project root `frontend/` | Automatic deploy from the main branch |
| Backend deploy | Render, project root `backend/` | Automatic deploy from the main branch |
| Public variables | Vercel | Supabase project URL, Supabase public key, backend base URL. Safe to expose |
| Secrets | Render environment settings | AI key, Supabase service credentials, database connection. Never in the repository or the frontend (NFR-17) |
| CORS | FastAPI | Allows only the frontend's own address (NFR-18) |
| Regions | Render and Supabase | Choose the same or nearest regions to keep requests fast. **To verify** which regions the free tier offers |
| Health endpoint | FastAPI | A simple route that returns OK without touching the database; used for monitoring (it also served the keep-warm ping, removed on 2026-12-20, D-95) |
| `APP_ENV` | Backend settings | Required, no default: `development` or `production`. The current Supabase project is the development project; the backend tests run against it and refuse to start unless `APP_ENV` is exactly `development` (D-48) |
| Keep-warm ping (D-90; removed by D-95) | None since 2026-12-20 | **Status: removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy (D-95).** The free service runs without a ping and accepts cold starts (trade-offs above); Starter before the first real customer. The 2026-12-17 result below was a snapshot, not stability: the job's last execution, on 2026-12-18 at 11:00, failed with "output too large", and the job was then inactive until it was deleted. The outage of 2026-12-16: the pings failed from 19:30 through the last failed run before 22:10; the service restarted at 22:04:50; the 22:10 run was the first success. Record (historical, D-95: no longer true since the ping was removed): `GET /health` every 10 minutes, below the 15-minute idle limit of the free service, so it did not spin down (no cold start, NFR-9). `/health` answers GET and HEAD and does not touch the database. Render's terms for a ping are **to verify** before it is used (checklist item 2); if they do not allow it, or the free plan fails the other checks of D-90, the service moves to Render Starter. v1.35: a cron-job.org job since 2026-12-16; it failed on its first evening (from 19:30 through the last failed run before 22:10; restart at 22:04:50) (cause not established), and the owner keeps it, with Starter as the exit (D-93). v1.37: from the 22:10 run on 2026-12-16 every run succeeded through at least 12:40 on 2026-12-17 (200 OK, about 0.8 to 1.6 s, body `{"status":"ok"}`, `rndr-id` header present), and the Render log of the last 24 hours shows no "Shutting down" after the restart at 22:04:50, so the service stayed awake for more than 14 hours. The outage of 2026-12-16 (pings failed from 19:30 through the last failed run before 22:10; first success at 22:10) was then called a single unexplained incident, with monitoring to continue (D-93, "Verified"); the failure of 2026-12-18 above showed it was not |

**Production deployment (D-48).** The Supabase project used now is the development project, and the tests run against it. At deployment:

1. Create a new Supabase project for production (the second project of the free plan).
2. Apply the schema with `alembic upgrade head` only. The tests are never run against the production project.
3. Set `APP_ENV=production` on Render, with the production `DATABASE_URL`, `SUPABASE_URL`, and the other secrets of that project. Never set `APP_ENV=development` there: that value is the only guard that keeps the tests away from a database.
4. Repeat the Auth settings of Section 4 in the new project: the password requirements (minimum length and "Lowercase, uppercase letters, digits and symbols", D-46), email confirmation off, the access token lifetime, and the site and redirect URLs of the production frontend. Check the signing keys are ES256 (D-44).
5. Point the Vercel variables at the production project and backend.
6. Create the private `cvs` bucket in the new project with the settings of Section 6 (no storage policies, `application/pdf` only, `MAX_CV_SIZE_MB`), and turn the Data API off (the app does not use it; v1.32).
7. ~~Set up the keep-warm ping (row above, D-90).~~ No ping since 2026-12-20 (D-95): do not set one up. The OpenAI key is the development key (D-90).
8. Right after step 2, revoke the privileges that a new Supabase project gives the roles `anon` and `authenticated` on public tables, sequences, and functions, and their default privileges for future objects, once, in the production SQL editor (v1.35; `docs/deployment.md` section 9, step 3b). Repeat it for any future new project; migrations that add tables rely on the default privileges staying revoked. (Numbered 8 so the earlier steps keep their numbers.)

The first production deployment was made on 2026-12-16 (owner reported). Step 8 was done by hand; the text in `docs/deployment.md` is a reconstruction for the owner to confirm. Which of the Auth settings of step 4 were checked was not reported one by one. The verification run and its results are in `docs/deployment.md` section 9, step 9.

The full steps, with the dashboard settings and the verification run, are in `docs/deployment.md` (v1.32). This is checklist item 15 (**To verify** at deployment).

**Fallback:** If Render's free tier becomes unavailable, move the backend to Vercel as a Function. That requires uploading CVs straight to Supabase Storage (to pass the 4.5 MB limit), Vercel Queues for background work, and a lazy check for stuck evaluations instead of cron (Vercel Hobby cron runs once a day). The specs would need a matching change to Spec 3.

**Serves:** NFR-9, NFR-16, NFR-17, NFR-18, NFR-25, S3-B9, S5-B9.

---

## 3. Background evaluation

**Decision (D-29):** The `processing` status of a candidate is the queue. A worker loop inside the FastAPI process picks up the oldest waiting candidate from the database, evaluates it, and stores the result. No separate queue service.

**Alternatives considered:**
- FastAPI `BackgroundTasks` (the job lives only in the server's memory).
- An external queue or worker service (Redis with Celery, Vercel Queues, Supabase scheduled jobs).

**Why:**
- Work survives a restart: a candidate still `processing` after Render restarts the service is simply picked up again (S5-B9 still limits how long this can take).
- Waiting work has a clear order and a bounded speed, so a burst of applications does not flood the AI account or the 512 MB of memory (S5-E12).
- The state the recruiter sees (S4-B6) and the state the worker uses are the same data, so they cannot disagree.
- No new service, account, or cost.

**Why not the others:** `BackgroundTasks` loses every running job on a restart or deploy. An external queue adds a service to deploy and pay for, and Vercel Queues is still in beta and sits on a different host than the backend.

### How it works

1. **Enqueue.** Submitting an application (Spec 3) or pressing "Re-evaluate" (Spec 5) sets the candidate to `processing` and records the time it started waiting. The request answers right away (S3-B9).
2. **Claim.** The worker loop asks the database for the candidate that has waited longest and is not currently claimed. In one atomic step it marks that candidate as claimed with a fresh claim token and a claim time. Two workers can never take the same candidate.
3. **Read the version.** At claim time the worker reads the role's current criteria version. That version is used for the whole evaluation (S5-B2).
4. **Evaluate.** The worker calls the AI layer (Section 8) with the role information and the CV text, with up to `EVALUATION_MAX_ATTEMPTS` attempts, each limited by `AI_CALL_TIMEOUT_SECONDS`.
5. **Finish.** In one transaction the worker stores the evaluation and updates the status, but only if the candidate still exists, is still `processing`, and still carries this worker's claim token. If not, the result is discarded and nothing is stored (S4-B10, S5-B18, S5-E11).
6. **Fail.** After the last failed attempt the same guarded step stores the failure time and reason category and sets the status as S5-B12 defines: `evaluated` if an earlier successful evaluation exists, otherwise `failed`.

### Rules

| Rule | Behavior | Serves |
|---|---|---|
| Order | Oldest waiting candidate first | S5-E12 |
| Concurrency | At most `MAX_CONCURRENT_EVALUATIONS` evaluations at the same time in the process | S5-E12, NFR-10 |
| Lease | A claim older than `CLAIM_LEASE_SECONDS` without a result is treated as abandoned and can be claimed again, as long as the candidate is inside the stuck window | S5-B9, S5-E10 |
| Stuck check | A candidate `processing` for more than `PROCESSING_STUCK_AFTER_MINUTES` since it started waiting is marked failed (or returned to `evaluated`, per S5-B12) with the reason "Timed out" | S5-B9, S5-AC8 |
| Where the stuck check runs | When the worker starts and on every worker poll (D-54). Not when candidate data is read: the worker runs in the process that answers the reads, so the check has run at most one poll interval before any read, and a read-time check would make the Spec 4 feature import the evaluations feature (Section 10). With `WORKER_ENABLED=false` (local development only) no stuck check runs at all. There is no cron on the free hosting | S5-B9 |
| Candidate deleted during an evaluation | Deleting a candidate (Spec 4) locks its row and deletes it in one transaction. The worker's guarded final write then finds no row and changes nothing, and the foreign key of `evaluations.candidate_id` refuses an insert for the deleted candidate. An evaluation committed just before the delete is removed by the cascade. Nothing is left behind in either order | S4-B10, S4-AC12, S5-B18 |
| Re-evaluate request | One conditional update: only when the status is `evaluated` or `failed`, and the number of evaluation records is below `MAX_EVALUATIONS_PER_CANDIDATE`. A second click finds the status already `processing` and changes nothing | S5-B13, S5-B14, S5-AC17 |
| Shutdown | On a stop signal the worker stops claiming and cancels every evaluation in progress (see "Shutdown" in the implementation notes below). Their claims expire after `CLAIM_LEASE_SECONDS`; a candidate still inside the stuck window is picked up after the next start, otherwise the stuck check marks it "Timed out" (v1.24, CR-13) | S5-E10 |
| Status for the UI | The recruiter pages read the status from the database. The candidate list polls every `STATUS_REFRESH_INTERVAL_SECONDS` while a candidate on its page is `processing`, otherwise every `LIST_REFRESH_INTERVAL_SECONDS`, and only in a visible tab (D-56); the details page polls every `STATUS_REFRESH_INTERVAL_SECONDS` while its candidate is `processing` | S4-B6 |

### Tuning values (implementation settings, not behavior)

| Name | Proposed value | Meaning |
|---|---|---|
| `WORKER_POLL_INTERVAL_SECONDS` | 3 | How often an idle worker looks for waiting candidates |
| `MAX_CONCURRENT_EVALUATIONS` | 4 | Parallel evaluations in the process. AI calls mostly wait on the network, so memory use stays small |
| `CLAIM_LEASE_SECONDS` | 150 | Time before a claim without a result counts as abandoned: two attempts of `AI_CALL_TIMEOUT_SECONDS` plus a margin |
| `WORKER_ENABLED` | true | Switches the worker off when false. Local development only, to control when the real AI key is used; with it off nothing is evaluated and no stuck check runs (D-54). Never false in production |

### Implementation notes (Spec 5)

- **Files.** `evaluations/worker.py` (the loop), `evaluations/queue.py` (every write of the queue columns, explicit SQL), `evaluations/service.py` (one transaction per step), `evaluations/queries.py` (the version read at claim time, the evaluation insert). The worker is started in the app's lifespan when `WORKER_ENABLED` is true and gets the AI layer's function as its evaluator, so tests run it with a fake.
- **Poll.** One poll runs the stuck check, then claims and starts evaluations until `MAX_CONCURRENT_EVALUATIONS` run, each in its own task. A claim is one short transaction (claim, then read the role's current version); the AI call holds no transaction; the final write is a second short transaction. An unexpected error in one evaluation is logged with a category and leaves the claim to expire.
- **Claim.** `UPDATE ... WHERE id = (SELECT ... WHERE status = 'processing' AND processing_started_at` inside the stuck window `AND (claim_token IS NULL OR claimed_at` older than the lease`) ORDER BY processing_started_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)`. The version is held in memory for the run; a re-claim after an expired lease reads the current version again, as a new start.
- **Final writes.** Success: the status becomes `evaluated`, the claim and the failure fields are cleared, and the evaluation is inserted, in one transaction, only `WHERE` the candidate is still `processing` with this claim token. Failure: the same guard; the status becomes `evaluated` if an earlier evaluation exists, otherwise `failed`, with the time and the reason code. The failure fields are cleared by the next success, so the details page shows a failure only until then (S5-B12).
- **Stuck update.** The same status rule with the reason `timed_out`; the claim is cleared, so a late result fails its guard (S5-E11).
- **Re-evaluate.** `UPDATE ... SET status = 'processing', processing_started_at = now(), claim_token = NULL WHERE` the candidate is in the owner's role, `evaluated` or `failed`, and has fewer than `MAX_EVALUATIONS_PER_CANDIDATE` evaluations. When no row changes, a second read gives the answer: `evaluation_running` or `evaluation_limit_reached` (Section 4).
- **Queue columns are enough.** Migration 0002 already holds everything the queue needs (status, `processing_started_at`, claim token and time, failure time and reason with the three codes checked by the database, and the index on status and `processing_started_at`); no migration was added for Spec 5.
- **Tests (D-54).** The claim and the stuck check take an optional role scope that only tests pass, so they never touch rows created by hand in the development project (D-48). A test reads the source of `app/` and proves production code never sets it. The test suite sets `WORKER_ENABLED=false`, and the in-memory test client does not run the lifespan, so no worker runs unless a test starts one.
- **Shutdown.** On stop the loop is cancelled and running evaluations are cancelled; their claims expire after `CLAIM_LEASE_SECONDS` and are picked up after the next start if still inside the stuck window.

### Limits and known gaps

- **Burst of applications.** `PROCESSING_STUCK_AFTER_MINUTES` counts the waiting time too. With about 15 seconds per evaluation and 4 in parallel, roughly 60 candidates can be evaluated within 5 minutes. A larger burst could end with the last ones marked "Timed out"; the recruiter re-evaluates them. A single role is capped at `MAX_APPLICATIONS_LIMIT`, so this is unlikely.
- **Idle shutdown.** Render counts only inbound requests. A long queue that nobody is watching could be cut off when the service stops after 15 idle minutes. Pending candidates stay `processing` and are marked "Timed out" at the next start if the stuck window has passed. A recruiter looking at the list keeps the service awake (the page polls). There is no keep-warm ping (removed on 2026-12-20, D-95), so this is a known limit on the free plan: candidates pending while the service sleeps wait for the next request; moving to Starter removes the gap.
- **Single instance.** The free Render service runs one instance. The claim step stays safe if a second instance ever runs.
- **Shutdown grace period.** How long Render lets a stopping service finish its work is **to verify**.

**Serves:** S3-B9, S3-B10, S4-B6, S4-B10, S5-B1, S5-B2, S5-B6 to S5-B9, S5-B12 to S5-B14, S5-B18, S5-E10 to S5-E12, NFR-10.

---

## 4. Authentication and ownership

**Decision (D-30, D-44):** FastAPI verifies the Supabase session token **locally**, using the public signing keys of the Supabase project. Every query on recruiter data is filtered by the user id taken from the verified token. The project signs with an asymmetric ES256 key (checked on Day 8), so the legacy shared-secret fallback of D-30 is not built (D-44).

**Alternatives considered:**
- Ask Supabase Auth about the token on every request.
- Check ownership only through Supabase row-level security (RLS), with the backend acting as the user.

**Why:**
- No network call to Supabase per request: faster, and it works even when Supabase Auth is slow. The free Render service already has a slow start (Section 2).
- Verifying with public keys keeps no secret in the backend for this purpose.
- The backend connects with a privileged key that **bypasses RLS**, so ownership must be enforced in backend code in any case. One rule in one place is easier to test than two.

### How it works

1. **Login and logout** happen between the browser and Supabase Auth (Section 1). The Next.js app keeps the session and sends the access token to FastAPI in the `Authorization: Bearer` header on every recruiter-side call.
2. **Verify.** A shared dependency in FastAPI (`core/auth.py`) reads the header and checks: the algorithm is ES256 (nothing else is accepted, including HS256 and `none`), the signature (against the project's public keys, see "Public keys" below), the expiry, the issuer (`<SUPABASE_URL>/auth/v1`), and the audience (`authenticated`), with no clock leeway. The issued-at time (`iat`) is not checked, because the clocks of Supabase and the backend can differ by a few seconds and a fresh token would be rejected as issued in the future; `exp` still limits a token's life (D-44). The user id is taken from the token's `sub` claim, which must be a UUID.
3. **Reject.** A missing, expired, or invalid token gives a "not authenticated" response: HTTP 401 with `WWW-Authenticate: Bearer` and the error body below (S1-B5, S1-AC9). The reason is logged as a category only; the token is never logged. The frontend then renews the session once and retries; if renewal fails, the user goes to login with the "Your session expired" notice (S1-B4, S1-E1, S1-E12).
4. **Own.** Every recruiter-side query includes the user id from the token, either directly (`roles.user_id`) or through the role the record belongs to (candidates, versions, evaluations, CV files). A record that does not exist and a record owned by someone else produce the **same** Not found response (S1-B6, S1-E8, S4-B11, S5-B19, S6-B15, S7-B11).
5. **Public routes** (Spec 3: the application page and the endpoints it uses) do not read the token at all. A broken or expired token sent to them is ignored, so it can never block an application (S1-B5).

### Rules

| Rule | Behavior | Serves |
|---|---|---|
| One entry point | All recruiter-side routes use the same authentication dependency. No route reads the token by itself | S1-B5 |
| Ownership in the query | Ownership is part of the database query (`WHERE ... user_id = :id`), never a check done after the data was loaded | S1-B6, S1-AC10 |
| Same response | "Does not exist" and "belongs to someone else" return the same status and body, so a user cannot discover which ids exist | S1-E8 |
| Never trust the client | The user id is never read from a request body, query string, or path. Only from the verified token | S1-B6 |
| Files | A CV download link is created only after the ownership check, and only for that file (S4-B5, D-27) | S4-B5, S4-AC8 |
| RLS as a safety net | RLS is enabled on every table with no policies. Only the backend's privileged key can read or write; the browser's public key gets nothing even if it is misused. v1.35: in production it is the second of three layers: the grants of `anon` and `authenticated` on public tables are revoked (`docs/deployment.md`, step 3b), and the Data API is off | NFR-20 |
| Secrets | The privileged key lives only in the Render environment, never in Next.js or the repository | NFR-20 |

### Public keys (JWKS, D-44)

The keys come from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. Only ES256 keys with a key id are kept.

| Rule | Behavior |
|---|---|
| Cache | Kept in memory and refreshed when older than `JWKS_CACHE_TTL_SECONDS`. Supabase caches the endpoint for 10 minutes and advises not to cache longer, so a revoked key stops being trusted |
| Unknown key id | One refresh, then the token is rejected if the key id is still unknown (key rotation). Supabase publishes a new key as a standby key before it signs with it |
| Refresh interval | At most one refresh attempt per `JWKS_REFRESH_MIN_INTERVAL_SECONDS`, counted from the last attempt, the first fetch included. Tokens with made-up key ids therefore cannot flood Supabase |
| Failed refresh, keys cached | Also when the refresh succeeds but returns no usable ES256 key. The cached keys stay in use, a warning is logged (no secrets, no URL), and the next refresh window tries again |
| No key ever cached | The request gets 503 `service_unavailable`, not 401: a 401 would make the frontend end the session for an outage that is not the user's (S1-E1) |
| Never per request | Supabase Auth is never called to check a token |

**Tuning values (implementation settings in `core/config.py`, not behavior):**

| Name | Value | Meaning |
|---|---|---|
| `JWKS_CACHE_TTL_SECONDS` | 600 | How long the fetched keys are used before a refresh |
| `JWKS_REFRESH_MIN_INTERVAL_SECONDS` | 30 | Shortest time between two refresh attempts |
| `JWKS_FETCH_TIMEOUT_SECONDS` | 5 | Time limit of one JWKS request |

### Error body

Every error response of the API has the same body (D-44):

```json
{"error": {"code": "not_authenticated", "message": "Not authenticated."}}
```

The `code` is stable; the frontend (`lib/api`) maps it to the messages of the specs. The `message` is generic English text with no internal details (NFR-26). Codes used so far: `not_authenticated` (401), `service_unavailable` (503), `internal_error` (500). Later specs add their own codes to `core/errors.py`.

A validation error (422, code `validation_failed`) adds an optional `fields` list. Each item has the path of the field and the code of the rule it broke, never the submitted value:

```json
{"error": {"code": "validation_failed", "message": "Some fields are not valid.", "fields": [{"field": "required_skills", "rule": "english_only"}]}}
```

The path names the field of the request, with a list position where it applies (for example `custom_criteria.1.name`). Rule codes are stable, like error codes. The form validates the same rules first, so the list is a second line of defense that lets the frontend place a message next to a field when the two sides disagree. FastAPI's own request errors are answered in this shape too, so its default `{"detail": ...}` body, which repeats the input, is never sent.

Codes added by Spec 2: `not_found` (404, a missing role and someone else's role alike), `validation_failed` (422), `edit_conflict` (409, S2-B12), `role_limit_reached` (409, S2-B3).

**Roles list item (v1.21, D-68).** Each item of `GET /roles` (`RoleSummaryResponse`) also carries `public_token`, so the dashboard's Copy link builds the public link the same way as the role page (S2-B20); the summary cards are counted from the same list (S2-B19). It is added in Stage A with a backend test: the token of each item equals the role's current token (also after a regenerate), and another user's roles are not listed. No other endpoint changes for the redesign. `GET /me` is unchanged and still returns only `user_id`: the recruiter's full name is not part of any API answer (D-66).

Codes added by Spec 3: `rate_limited` (429, S3-B1), `role_closed` (404, the closed page, one body for every case, S3-B3), and one code per CV problem: `cv_missing`, `cv_too_many_files`, `cv_not_pdf`, `cv_protected_or_damaged`, `cv_too_many_pages`, `cv_too_little_text`, `cv_unreadable` (timeout), `cv_not_english` (all 422), and `cv_too_large` (413). The field rules of the form come as `validation_failed` with `fields` (`name`: `required`, `english_only`, `too_short`, `too_long`; `email`: `required`, `invalid`, `too_long`; `consent`: `required`). A failure of the language detector and a failed candidate insert give `internal_error` (500), a failed upload `service_unavailable` (503).

Codes added by Spec 4: `cv_unavailable` (404, the CV file is missing from storage, S4-E4; given only after the ownership check, so it reveals nothing to another user). A missing or someone else's role or candidate gives `not_found`; storage that cannot be reached gives `service_unavailable` (503, S4-E22). The filter rules of the candidate list come as `validation_failed` with `fields` (`score_min`, `score_max`, `years_min`, `years_max`: `not_whole_number`, `out_of_range`, `min_above_max` on the minimum field; `status`, `fit`, `sort`: `invalid`). A bad page number is not an error: it gives page 1 (S4-E16).

**Endpoints of Spec 4** (all recruiter-side; the role is checked with the shared ownership check, then the candidate is looked up inside that role):

| Method and path | Answer |
|---|---|
| `GET /roles/{role_id}/candidates` with `status`, `fit`, `score_min`, `score_max`, `years_min`, `years_max`, `sort` (`newest`, `score_desc`, `score_asc`), `page` | One page of rows (name, email, applied date, status, score, fit label, estimated years; the last three only when `evaluated`), the page shown, the page count and size, the number of matching candidates, and the role's total (the Spec 2 counter) |
| `GET /roles/{role_id}/candidates/{candidate_id}` | Details: name, email, applied date, status, consent time and text version, extracted text, role title, and the download file name |
| `POST /roles/{role_id}/candidates/{candidate_id}/cv-link` with `{"purpose": "view" \| "download"}` | `{url, expires_at}`: a new signed link (Section 6) |
| `DELETE /roles/{role_id}/candidates/{candidate_id}` | 204; a second delete gives `not_found` |

Codes added by Spec 5: `evaluation_running` (409, re-evaluate while the status is `processing`, which is also the answer to a double click, S5-B13, S5-AC17) and `evaluation_limit_reached` (409, the candidate has `MAX_EVALUATIONS_PER_CANDIDATE` evaluations, S5-B14). A missing or someone else's candidate gives `not_found`.

**Endpoints of Spec 5:**

| Method and path | Answer |
|---|---|
| `POST /roles/{role_id}/candidates/{candidate_id}/re-evaluate` | 202 with no body; the worker evaluates the candidate in the background (S5-B11) |
| `GET /roles/{role_id}/candidates/{candidate_id}` (Spec 4, extended) | Also: `evaluation` (null, or the latest evaluation: score, fit label, summary, strengths, gaps, interview focus, estimated years, criteria version number, evaluation time, text truncated, and `criteria_outdated` when the role has a newer version; never the model or the prompt version), `re_evaluation_running` (`processing` with an earlier result), `evaluation_limit_reached`, and `last_failure` (null, or the reason code `ai_unavailable`, `invalid_result`, or `timed_out` with its time). The frontend shows the reason texts of S5-B8 for the codes |

**Endpoints of Spec 6** (all `GET`, read only, S6-B14; the role is checked with the shared ownership check, a candidate with the Spec 4 check; no new error codes: a missing or someone else's role, version, candidate, or evaluation gives `not_found`, also for a malformed id and a version number that is not a whole number of at least 1, S6-E9; no response contains the model or the prompt version):

| Method and path | Answer |
|---|---|
| `GET /roles/{role_id}/versions` | `role_title`, `current_version`, and every version newest first, no pagination: `version_number`, `created_at`, `is_current`, `evaluated_candidate_count` (different candidates with at least one stored evaluation made with it) (S6-B1) |
| `GET /roles/{role_id}/versions/{version_number}` | The version exactly as saved: description, required and preferred skills, minimum years, custom criteria; with `role_title` as context, `created_at`, `is_current`, `evaluated_candidate_count` (S6-B2, S6-B3) |
| `GET /roles/{role_id}/versions/{version_number}/candidates` with `fit`, `score_min`, `score_max`, `years_min`, `years_max`, `sort` (`newest` evaluation, `score_desc`, `score_asc`), `page` | One page of rows, each the candidate's latest evaluation made with the version: `candidate_id`, `evaluation_id`, name, email, score, fit label, estimated years, `evaluated_at`, and `newer_version` (the version of the overall latest evaluation when newer, else null); plus `page`, `page_count`, `page_size`, `matching_count`, `total_count`. Filters apply to the row's evaluation, whatever the candidate's status. Same validation and rule codes as Spec 4, through `candidates.service`; `status` is ignored (S6-B5 to S6-B9, S6-B17) |
| `GET /roles/{role_id}/candidates/{candidate_id}/evaluations` | Every stored evaluation of the candidate, newest first, no pagination: `id`, `evaluated_at`, score, fit label, `criteria_version`, `is_latest` (S6-B11) |
| `GET /roles/{role_id}/candidates/{candidate_id}/evaluations/{evaluation_id}` | The full stored result (as the Spec 5 `evaluation` of the details answer), with `candidate_id`, `candidate_name`, `criteria_version`, `evaluated_at`, `text_truncated`, `criteria_outdated`, and `is_latest` (S6-B12, S6-B13) |

The version details and its candidate list are two endpoints, so a failed or refiltered list leaves the criteria in place (Spec 6 design). `app/history/` has no `models.py`: it owns no table, and its queries name only the columns they read.

**Endpoint of Spec 7** (`GET`, read only, S7-B9; the role and version are checked with the Spec 6 check, so a missing or someone else's role, a malformed role id, or a version number that is not a whole number of at least 1 gives `not_found`; the ids are checked again on every request, S7-B10; no response contains the model or the prompt version):

| Method and path | Answer |
|---|---|
| `GET /roles/{role_id}/versions/{version_number}/comparison` with `candidate_id` repeated, in selection order | `role_title`, `version_number`, `status` (`ready`, or `too_few_left` when fewer than `MIN_COMPARE_CANDIDATES` remain), `candidates` (empty when `too_few_left`): one column per candidate in request order, each the candidate's latest evaluation made with the version: `candidate_id`, `evaluation_id`, name, email, score, fit label, estimated years, `evaluated_at`, summary, strengths, gaps, interview focus, and `newer_version` (as in Spec 6); and `removed`: `{candidate_id}` only, in request order, for each id that is none of the user's candidates (deleted, another user's, or never existed), so these look alike (S1-B6). An id that is one of the user's candidates but has no evaluation made with the version (another role, or another version only) gives `not_found`. The backend does not sort: the columns stay in request order, and the popup orders them by score for display (S7-B17, S7-B21, v1.22; before: "No ranking or sorting (S7-B8)"). The answer has no minimum years; the popup takes them from the version page (Section 10, "Comparison dialog") |

The ids are checked before any database read, as `validation_failed` with `fields: [{"field": "candidate_id", "rule": ...}]` and the first broken rule, in this order: `too_few`, `too_many` (fewer than `MIN_COMPARE_CANDIDATES` or more than `MAX_COMPARE_CANDIDATES` entries), `duplicate` (the same id twice, in any letter case), `invalid` (not an id). `app/compare/` has no `models.py`: it owns no table.

### Settings to check in the Supabase project

- **Signing keys:** verified on Day 8. The project uses one asymmetric ES256 key (ECC P-256); the legacy HS256 secret is a previous key only and is not accepted (D-44).
- **Access token lifetime:** set it short, about 30 minutes (Proposed default). It limits the gap described below. Supabase's default is 1 hour, and its docs advise against values under 5 minutes.
- **Refresh token:** logout must revoke it so the session cannot be renewed (S1-B10, S1-AC16). The frontend signs out with scope `local` (this browser only, S1-B10).
- **Password requirements (D-46):** they enforce the Sign up rules of Spec 1 (S1-B11), so a direct call to Supabase Auth cannot bypass them (S1-AC4, S1-AC20).
  - *Minimum password length:* `PASSWORD_MIN_LENGTH`. Supabase's default is 6, so without this setting the minimum is enforced by the frontend only.
  - *Required characters:* "Lowercase, uppercase letters, digits and symbols" (set by the owner, Day 8). Supabase then requires one character from each set of `PASSWORD_REQUIRED_CHARACTER_SETS`; the symbols are the 32 characters listed in its docs (<https://supabase.com/docs/guides/auth/password-security>). The dashboard label does not appear on that page, so the symbol set was verified against the project with throwaway calls on 2026-10-18: it matches the documented 32 characters exactly (checklist item 3).
  - *Maximum:* Supabase rejects a password over 72 bytes (the bcrypt limit) with `validation_failed`, not `weak_password`. This is `PASSWORD_MAX_LENGTH`. It is not a dashboard setting.
  - *When they apply:* only when a password is set: at sign up here (password change is out of V1). Existing accounts log in unchanged; a successful login may carry a weak-password notice, which the frontend ignores (S1-E19).
  - *Leaked-password check:* off. It requires the Pro plan.
  - *Errors:* a broken rule gives HTTP 422 with code `weak_password`, which the frontend maps to the field error "Password must meet all the requirements below." (S1-B11).
- **Email confirmation:** off, so a new account can be used immediately (S1-B2).
- **Full name (v1.21, D-66):** Sign up passes the trimmed name to Supabase Auth as user metadata under the key `full_name` (confirmed), and the frontend reads it from the session for the greeting and the account menu (S1-B17 to S1-B19). The user can change their own metadata through Supabase Auth; that is harmless, because the name is display only and nothing trusts it. The access token carries `user_metadata` as a claim, so the name travels to FastAPI in every recruiter request; `core/auth.py` never reads that claim, and tokens are never logged (Section 4, "How it works"). **To verify** (checklist item 19): decode an access token from the development project and check that `user_metadata` is in it.

### Limits and known gaps

- **Logout and the access token.** Logout revokes the refresh token and clears the session in the browser, so the session cannot be renewed (S1-B10). An access token that was already copied elsewhere stays valid until it expires, because the backend does not ask Supabase on each request. The short lifetime limits this; the data in the account belongs to that recruiter only. If this is not acceptable later, the authentication dependency can also check with Supabase per request, which closes the gap at the cost of one call per request (a new decision).
- **Disabled or deleted users.** The same applies: a removed user's token works until it expires. V1 has no admin function to remove users, so this only concerns manual changes in the Supabase dashboard.
- **Key rotation.** If Supabase rotates the signing keys, the backend fetches the new public keys when it meets an unknown key id (see "Public keys"). Covered by automated tests with generated keys; not yet seen with the real project.

**Serves:** S1-B4 to S1-B6, S1-B10, S1-B11, S1-AC4, S1-AC9, S1-AC10, S1-AC16, S1-E1, S1-E8, S1-E12, S4-B5, S4-B11, S5-B19, S6-B15, S7-B11, NFR-20.

## 5. Database

**Decision (D-31):** Four tables in Supabase Postgres: `roles`, `role_versions`, `candidates`, `evaluations`, plus a small helper list `file_cleanup` for files waiting to be removed from storage (Section 6). Criteria versions live in their own table, one immutable row per version. Rules that must never be broken (one application per email per role, valid scores, evaluations tied to a real candidate and version) are enforced by the database itself, not only by application code.

**Alternatives considered:**
- Criteria stored as JSON inside `roles`, with the history kept as a list in the same row.
- Storing the fit label on each evaluation.

**Why:**
- Specs 2, 5, 6, and 7 are built on immutable versions: History lists them, evaluations point to one, and comparison happens inside one. A row per version makes each of these a plain query and makes "never modified" easy to guarantee.
- The fit label is derived from the score (D-22). Storing it would let the two disagree if a threshold constant ever changes, so it is computed when read.

### Access to the database

The backend connects to Postgres directly (through the Supabase connection pooler), not through the Supabase REST API. The claim step of the queue (D-29), the atomic cap check (S3-B8), and multi-step writes need real transactions and row locks, which the REST API does not offer. The browser never connects to the database (Section 4). Which Python database library is used is decided in Section 10. Whether the free Render service can reach the database directly or only through the pooler (IPv4 versus IPv6) is **to verify** when the services are set up.

### Data model overview

```mermaid
erDiagram
  ROLES ||--o{ ROLE_VERSIONS : "has versions"
  ROLES ||--o{ CANDIDATES : "receives"
  CANDIDATES ||--o{ EVALUATIONS : "has"
  ROLE_VERSIONS ||--o{ EVALUATIONS : "used by"

  ROLES {
    uuid id PK
    uuid user_id "owner (Supabase Auth user)"
    text title
    int max_applications
    text public_token "unique"
    bool accepting_applications
    int current_version
    int edit_revision
  }
  ROLE_VERSIONS {
    uuid id PK
    uuid role_id FK
    int version_number "unique with role_id"
    text description
    jsonb criteria "never updated"
  }
  CANDIDATES {
    uuid id PK
    uuid role_id FK
    text name
    text email "unique with role_id"
    text cv_path
    text cv_text
    text status "processing, evaluated, failed"
    timestamptz consent_at
  }
  EVALUATIONS {
    uuid id PK
    uuid candidate_id FK
    uuid role_version_id FK
    int score
    text summary
    int estimated_years "may be empty"
  }
```

The diagram shows the keys and the main columns only. The full column lists, the queue columns of `candidates`, and the rules follow below. The helper list `file_cleanup` has no relations to the other tables, so it is not drawn.

### Tables

All ids are UUIDs. All times are stored in UTC. `user_id` is the Supabase Auth user id (Section 4).

**`roles`**

| Column | Notes | Serves |
|---|---|---|
| `id` | Primary key | |
| `user_id` | Owner. Every recruiter-side query filters on it | S1-B6 |
| `title` | Not versioned | S2-B4 |
| `max_applications` | Whole number, 1 to `MAX_APPLICATIONS_LIMIT`. Not versioned | S2-B9 |
| `public_token` | Random, unguessable, unique. 32 random bytes from the operating system's secure generator (`secrets.token_urlsafe`, 43 URL-safe characters). Replaced when the link is regenerated | S2-B6, S2-B8 |
| `accepting_applications` | The recruiter's switch. Starts off for a new role (S2-B2, D-20). The status "Full" is derived (candidate count against `max_applications`), not stored | S2-B7 |
| `current_version` | Number of the latest row in `role_versions` | S2-B4 |
| `edit_revision` | Whole number, starts at 1. Raised by every save of the edit form that changes title, description, criteria, or maximum. The form sends the value it loaded; the save is applied only if it still matches (`UPDATE ... WHERE id = :id AND edit_revision = :loaded`). Enabling, disabling, regenerating the link, and deleting do not use or change it | S2-B12 |
| `created_at` | Dashboard order, newest first | S2-B1 |

**`role_versions`**

| Column | Notes | Serves |
|---|---|---|
| `id` | Primary key | |
| `role_id` | Foreign key to `roles`, deleted with the role | S2-B10 |
| `version_number` | 1, 2, 3, ... Unique together with `role_id` | S2-B2 |
| `description` | As saved | S6-B2 |
| `criteria` | JSONB holding required skills, preferred skills, minimum years of experience, and custom criteria (name and description pairs), exactly as saved. Read and written as one block, as decided in D-09; the database does not filter on its content | S6-B2 |
| `created_at` | | S6-B1 |

A row is written once and never updated. The backend has no update path for this table, and a database trigger rejects `UPDATE` as a second line of defense. Title and maximum applications are not here (S6-B3). A new row is created only when the normalized description or criteria differ from the current version (S2-B4); the comparison is done in the backend on trimmed values, ignoring the order of skills. The new row and the change of `roles.current_version` are written in the same transaction.

**`candidates`**

| Column | Notes | Serves |
|---|---|---|
| `id` | Primary key | |
| `role_id` | Foreign key to `roles`, deleted with the role | S2-B10 |
| `name` | As submitted | S4-B12 |
| `email` | Trimmed, lowercase. **Unique together with `role_id`** | S3-B8 |
| `consent_at`, `consent_text_version` | The consent record | S3-AC20, S4-B4 |
| `cv_path` | Path of the file in private storage (Section 6). Never the original file name | S3-B7 |
| `cv_text` | Full extracted text, never shortened | S5-B10 |
| `status` | `processing`, `evaluated`, or `failed` (checked by the database) | S4-B2 |
| `processing_started_at` | When the candidate started waiting. Drives the stuck check | S5-B9 |
| `claim_token`, `claimed_at` | Set by the worker while an evaluation runs (D-29) | S5-B2 |
| `failed_at`, `failure_reason` | Reason is one of three categories: "AI service unavailable", "Could not produce a valid result", "Timed out" (checked by the database) | S5-B8 |
| `created_at` | Application date; list default order | S4-B1 |

No IP address and no technical error text is stored here (NFR-11, S5-B8).

**`evaluations`**

| Column | Notes | Serves |
|---|---|---|
| `id` | Primary key | |
| `candidate_id` | Foreign key to `candidates`, deleted with the candidate | S4-B10, S6-B16 |
| `role_version_id` | Foreign key to `role_versions`. The version the evaluation used, read at claim time | S5-B2 |
| `score` | Whole number, `MIN_SCORE` to `MAX_SCORE` (checked by the database) | S5 Output |
| `summary`, `strengths`, `gaps`, `interview_focus` | Text and lists of text, English | S5 Output |
| `estimated_years` | Whole number, 0 to `MAX_EXPERIENCE_YEARS`, or empty (checked by the database) | S4-B16 |
| `text_truncated` | Yes or no | S5-B10 |
| `model`, `prompt_version` | Internal only; never returned by any recruiter-facing endpoint | S5-B17 |
| `created_at` | | S5-B7 |

The table is created by migration 0003 with Spec 4 (D-53), so the candidate list can read the latest evaluation; Spec 5 only adds the code that writes it. The three lists are JSONB arrays of text, read and written as a block. Both foreign keys use `ON DELETE CASCADE`. The checks on `score` and `estimated_years` are written with the values of `MIN_SCORE`, `MAX_SCORE`, and `MAX_EXPERIENCE_YEARS` at that time; changing those constants needs a new migration. Records are never updated. There is no `fit_label` column: the label is computed from `score` with `FIT_STRONG_MIN_SCORE` and `FIT_POSSIBLE_MIN_SCORE`, and a filter on the label becomes a filter on score ranges. There is no column for failed evaluations (S5-B8, D-25). List lengths and text lengths (`EVALUATION_LIST_MAX_ITEMS`, `EVALUATION_ITEM_MAX_LENGTH`, `EVALUATION_SUMMARY_MAX_LENGTH`) are validated in the backend before the insert (S5-B5).

**`file_cleanup`** (helper list, explained in Section 6)

| Column | Notes |
|---|---|
| `path` | Path of a file in private storage. Primary key |
| `delete_after` | The file may be removed from this time on |
| `created_at` | |

### Rules

| Rule | How it is enforced | Serves |
|---|---|---|
| One application per email per role | Unique key on (`role_id`, `email`). A duplicate insert fails and is answered as "Application received" | S3-B6, S3-B8 |
| Never more candidates than the maximum, even with simultaneous submissions | The submission runs in one transaction that first locks the role's row, then counts candidates, then inserts. Two submissions to the same role take turns | S3-B8 |
| At most `MAX_ROLES_PER_USER` roles | Role creation runs in a transaction holding a per-user advisory lock, then counts and inserts. The lock is `pg_advisory_xact_lock` (released at commit or rollback), because the pooler runs in transaction mode and a session-level lock could stay on a pooled connection (D-48) | S2-B3 |
| No orphans | Foreign keys with `ON DELETE CASCADE`: role to versions and candidates, candidate to evaluations. Deleting a role removes everything under it in one transaction | S2-B10, S4-B9 |
| A result cannot be stored for a deleted candidate | The foreign key makes the insert fail, in addition to the guarded final write (D-29) | S4-B10, S5-B18 |
| Latest evaluation | The latest evaluation of a candidate is the one with the newest `created_at` (ties by id). It is found by query, not copied into `candidates`, so there is one source of truth | S5-B7 |
| At most `MAX_EVALUATIONS_PER_CANDIDATE` evaluations | Counted inside the conditional re-evaluate update (D-29) | S5-B14 |
| Counter N / max | Counted from `candidates`; no stored counter that could drift | S2-B9, S4-B3 |
| RLS | Enabled on all four tables with no policies (Section 4) | NFR-20 |
| Schema changes | Only through migration files (Alembic, Section 10) kept in the repository and applied in order. Nothing is changed by hand in the dashboard | Architecture rule |

### Indexes

Sized for the V1 volume (at most `MAX_ROLES_PER_USER` roles per user, `MAX_APPLICATIONS_LIMIT` candidates per role, `MAX_EVALUATIONS_PER_CANDIDATE` evaluations per candidate), so these few cover every list in the specs:

- `roles (user_id, created_at desc)`: dashboard.
- `roles (public_token)` unique: public form lookup.
- `role_versions (role_id, version_number)` unique: History.
- `candidates (role_id, email)` unique, `candidates (role_id, created_at desc)`: list and duplicate check.
- `candidates (status, processing_started_at)`: worker claim and stuck check.
- `evaluations (candidate_id, created_at desc)`: latest evaluation.
- `evaluations (role_version_id)`: candidates of a version (S6-B5).

### Limits and known gaps

- **Files are outside the database.** Cascade deletes remove rows, not the files in storage. Section 6 describes how the files are removed, and how `file_cleanup` guarantees that a file left behind by a failure is removed later.
- **No soft delete.** Deleted data is gone (Spec 2 out of scope).
- **Backups.** Whatever the free Supabase plan provides; no backup procedure is promised in V1. To verify against the current plan.

**Serves:** S1-B6, S2-B1 to S2-B4, S2-B6 to S2-B10, S2-B12, S3-B6 to S3-B8, S4-B1 to S4-B4, S4-B9, S4-B10, S5-B2, S5-B7, S5-B8, S5-B14, S5-B17, S5-B18, S6-B1 to S6-B5, S6-B16, NFR-11, NFR-20.

## 6. File storage

**Decision (D-32):** CV files go from the browser to FastAPI, which validates them and stores them in a **private Supabase Storage bucket**. The database keeps only the path. Downloads use short-lived signed links created by the backend after the ownership check. Files are never stored on the Render disk.

**Alternatives considered:**
- Browser uploads straight to Supabase Storage with a temporary upload link.
- Files stored on the FastAPI server's disk.

**Why:**
- All Spec 3 checks (size, real PDF, pages, text, English) run in one place before anything is stored. A rejected CV never touches storage (S3-B5).
- Render's free disk is wiped on restart and sleep, so files kept there would disappear. Storage that outlives the server is required.
- The browser keeps no write access to storage, which matches S1-B8 and S1-AC13.
- A direct browser-to-storage upload would store files before validation and would need temporary upload links and cleanup of rejected files.

**Trade-off:** the file passes through FastAPI once. At 5 MB (`MAX_CV_SIZE_MB`) this is fine for memory and time on Render.

### Storage setup

| Item | Value |
|---|---|
| Bucket | One bucket, `cvs`, **private** (no public URLs) |
| Access | No storage policies at all, so the browser's public key can read and write nothing (S1-AC13). Only the backend's privileged key, kept in the Render environment, can reach the bucket |
| Bucket-side limits | Allowed type `application/pdf` and maximum size `MAX_CV_SIZE_MB`, as a second line of defense behind the backend checks. To verify that the free plan supports these options |
| File path | `<role_id>/<random uuid>.pdf`. The name is generated by the backend; the original file name, and anything else from the request, is never used (S3-B7, S3-E10, S3-AC16). The path is saved in `candidates.cv_path` |

### Upload (application, Spec 3)

1. The browser sends the form (name, email, consent, honeypot, one PDF) **directly to FastAPI**, not through Vercel. This also avoids Vercel's 4.5 MB request limit (Section 2). FastAPI accepts requests from the frontend's address only (CORS).
2. FastAPI reads the file in chunks and stops reading as soon as it passes `MAX_CV_SIZE_MB`, so an oversized upload cannot fill the memory. The file is kept in memory only, never written to disk.
3. All checks of S3-B1 to S3-B6 run first (Sections 7 and 9). Nothing is stored for a rejected application.
4. A `file_cleanup` row is added for the new path with `delete_after` set to about 10 minutes ahead. The file is then uploaded to the bucket.
5. In the transaction of S3-B8, the candidate row is created and the `file_cleanup` row is removed. If the re-check fails (role full or closed, duplicate email), the transaction changes nothing, the file is removed right away, and the answer follows S3-B3 or S3-B6.

If the server stops between steps 4 and 5, the `file_cleanup` row stays and the cleaner (below) removes the unused file once its time has passed. The delay prevents the cleaner from deleting a file whose upload is still in progress.

### Viewing and downloading (recruiter, Spec 4, D-53)

1. The recruiter's page asks for a link to the CV of a candidate, with a purpose: `view` (the embedded viewer, "Open in new tab", and "Open PDF" on mobile) or `download`. The backend checks ownership through the candidate's role (Section 4); a candidate of someone else gives the Not found page.
2. The backend asks Storage for a **signed link** to that one file, valid for `CV_LINK_EXPIRY_MINUTES` (S4-B5, D-27), and returns it with its expiry time. The link is created on every request and never saved or logged. A link that expired while the page was open is simply requested again by the next action (S4-B24).
3. For `download`, the link asks Storage to send the file as an attachment (`download=<name>` on the signed link), because browsers ignore the `download` attribute for a link to another origin. The name is built from the candidate's name, for example "CV - Jane Doe.pdf": accents folded to plain letters (also ø, ł, ß, and similar), only letters, spaces, and hyphens kept, and never anything stored with the file.
4. For `view`, the page shows the link in an `<iframe>` with no `sandbox` attribute and `referrerpolicy="no-referrer"`. The file comes from the storage origin, so it cannot reach the app's page. Checked against the development bucket (automated test, 2026-10-21): the view link answers with `Content-Type: application/pdf`, no `X-Frame-Options`, no CSP `frame-ancestors`, and no attachment disposition; the download link answers with `Content-Disposition: attachment` and the name. **To verify** with the frontend in each supported browser: the built-in viewer shows the framed link, and a PDF loaded in parts still works after the link expires (if not, the fallback is to fetch the file with the link and show it from a `blob:` address). **Chrome checked by hand (2026-10-22):** the viewer shows the framed link, and a multi-page CV left open past `CV_LINK_EXPIRY_MINUTES` still scrolls through every page, with Open in new tab and Download CV working, so the blob fallback is not needed in Chrome. Firefox, Safari, Edge, and a real phone are still open (checklist item 16).
5. If the file is missing in storage (recognized from the Storage API's not-found answer: HTTP 404, or HTTP 400 with the status code "404" in the body; checked by the same test), the backend answers `cv_unavailable`; the details page keeps working and shows "File unavailable" (S4-E4, S4-B26).

### Deleting a candidate (Spec 4)

One transaction locks the candidate row inside the owner's role, copies its `cv_path` into `file_cleanup` (the explicit SQL statement of Section 10, for one candidate), and deletes the row; the cascade removes its evaluations. After the commit the file is removed right away, as in "Deleting files" below (S4-B9, S4-E5).

### Deleting files

Database rows are deleted first, in one transaction; the files follow.

1. When a candidate or a role is deleted, the same transaction copies the affected `cv_path` values into `file_cleanup` with `delete_after` set to now (for a role: one statement selecting the paths of all its candidates before the cascade runs).
2. After the commit, the backend tries to delete those files right away and removes the `file_cleanup` rows that succeeded (S2-B10, S2-E16, S4-B9).
3. **Cleaner.** Whatever is left in `file_cleanup` with `delete_after` in the past is retried by the cleaner, a task of its own started with the app (not part of the worker loop of Section 3, so it keeps running when `WORKER_ENABLED` is false, D-54), at start-up and then at most once every `FILE_CLEANUP_INTERVAL_MINUTES`. A file that is already gone counts as success. A failure is logged with a reason category (NFR-27) and retried at the next run.

A file waiting for cleanup is never reachable: no database row points to it, no signed link is created for it, and the bucket is private (S4-E5).

### Tuning values (implementation settings, not behavior)

| Name | Proposed value | Meaning |
|---|---|---|
| `FILE_CLEANUP_INTERVAL_MINUTES` | 10 | Minimum time between two runs of the cleaner |
| `UPLOAD_GRACE_MINUTES` | 10 | Delay before an unfinished upload counts as abandoned (`delete_after` in step 4) |
| `STORAGE_TIMEOUT_SECONDS` | 15 | Time limit of one call to the Storage API (upload or delete). A failed upload gives the generic "try again" answer and leaves its `file_cleanup` row for the cleaner (S3-E16) |

**Implementation notes (Spec 3).** The body of the application is parsed as a stream in the backend's own code, chunk by chunk, with the reading stopped past `MAX_CV_SIZE_MB` plus `APPLICATION_FIELDS_MAX_BYTES` (Section 9). FastAPI's built-in form handling is not used for this route, because it moves a file larger than 1 MB to a temporary file on disk. The cleaner runs as its own task started with the app: once at start-up, then every `FILE_CLEANUP_INTERVAL_MINUTES`. Spec 5 kept it that way instead of moving it into the worker loop (D-54). Storage is called with plain HTTP requests to the Storage API (no SDK).

### Limits and known gaps

- **Storage size.** The free Supabase plan has a total storage limit (about 1 GB; **to verify**). Typical CVs are far below `MAX_CV_SIZE_MB`, but many large files could fill it. Uploads then fail and the applicant sees the generic error message (NFR-26). To watch before sharing the public link widely.
- **Cleaner needs a running server.** On the free host the cleaner runs only while the service is awake. Leftover files wait until the next start; they stay unreachable meanwhile.
- **Memory.** Several large uploads at the same moment each hold up to 5 MB plus PDF processing (Section 7). The 512 MB limit makes this safe for the expected traffic; the per-IP rate limit (Section 9) bounds it further.

**Serves:** S1-B8, S1-AC13, S2-B10, S2-E16, S3-B5, S3-B7, S3-B8, S3-AC16, S3-E10, S4-B5, S4-B8, S4-B9, S4-E4, S4-E5, NFR-11.

## 7. PDF processing and language check

**Decision (D-33):** PDF checks and text extraction use **PyMuPDF**. All of it runs inside a short-lived separate process that the backend can stop when `PDF_PROCESSING_TIMEOUT_SECONDS` runs out. The English check uses **lingua-py** (D-34, at the end of this section).

**Alternatives considered:**
- `pypdf`: pure Python with a permissive license, but slower and weaker at reading the text of complex CVs (columns, tables, odd encodings). Scrambled text would lower the quality of the evaluation directly.

**Why PyMuPDF:**
- Fast, and gives page count, encryption state, and text from one library.
- Good text order for typical CV layouts, which matters because the AI only sees this text.
- Clear failure signals for corrupted and encrypted files.

**Trade-off:** PyMuPDF is licensed under AGPL-3.0 (a commercial license exists). The project is a public demo whose source stays available in its repository, which is compatible. If the repository were ever closed or the product became commercial, either buy the commercial license or replace the library. This is why all PDF code sits behind one small module (Section 10), so the library can be swapped without touching the rest. **To verify** the license terms before any commercial use.

### Checks and extraction (in this order)

Each step stops the application at the first failure. Nothing is stored for a rejected CV (Section 6). The messages are the ones defined in Spec 3 (S3-B5 and its errors).

| # | Check | How | Serves |
|---|---|---|---|
| 1 | Exactly one file | The form field is read once; a request with more files is rejected before reading them | S3-B5 |
| 2 | Size | The upload stops at `MAX_CV_SIZE_MB` (Section 6) | S3-B5 |
| 3 | Real PDF | The content starts with the PDF signature (`%PDF-` within the first 1024 bytes) **and** PyMuPDF opens it as a PDF. The extension and the content type sent by the browser are ignored | S3-B5 |
| 4 | Not encrypted | An encrypted or password-protected file is rejected, even if PyMuPDF could open it | S3-B5 |
| 5 | Not corrupted | Failure to open the file, or to read any page, rejects the file | S3-B5 |
| 6 | Pages | Page count is read first, before any text is extracted. More than `MAX_CV_PAGES` rejects the file | S3-B5 |
| 7 | Text extracted | Plain text is read page by page and joined in page order | S3-B5 |
| 8 | Enough text | After cleaning, at least `MIN_EXTRACTED_TEXT_LENGTH` characters. A scanned CV that is only images has no text and is rejected here; V1 has no OCR | S3-B5 |
| 9 | English | Runs in the backend process after step 8, on the cleaned text (see "English check" below) | S3-B5 |
| 10 | Time | Steps 3 to 8 together must finish within `PDF_PROCESSING_TIMEOUT_SECONDS`. The English check is short and bounded by its own text cap, so it is outside this limit | S3-B5 |

### Text cleaning

The text is stored as plain text (`candidates.cv_text`, never shortened) and is shown as text only, never as HTML (S4-B4). Before it is stored:

- Null characters and other control characters are removed (Postgres cannot store a null character in text).
- Runs of spaces and blank lines are collapsed; line breaks are kept so sections stay readable.
- Nothing else is changed. Shortening for the AI happens later and only for the request (S5-B10).

### Running it safely

A CV is an untrusted file from the public internet, and PyMuPDF is native code that a thread cannot interrupt.

1. **Separate process.** Each check-and-extract job runs in its own short-lived child process, started per upload. The parent waits for at most `PDF_PROCESSING_TIMEOUT_SECONDS`; if the child has not answered, the parent kills it and rejects the application with the timeout message (S3-B5).
2. **Limits for the child.** Where the platform allows it, the child gets a memory ceiling (about 200 MB, **to verify** on Render) so a malicious file cannot take down the web server.
3. **Concurrency.** At most `MAX_CONCURRENT_PDF_JOBS` jobs run at the same time. Others wait their turn. With the 512 MB limit of the free host (Section 2) and the per-IP rate limit (Section 9), this bounds memory use.
4. **Text only.** The job never renders pages, never runs scripts or embedded actions, and never extracts embedded files or images. It returns only the page count and the cleaned text to the parent.
5. **No file on disk.** The file is passed to the child in memory (or a pipe) and is not written to the Render disk.

### Tuning values (implementation settings, not behavior)

| Name | Proposed value | Meaning |
|---|---|---|
| `MAX_CONCURRENT_PDF_JOBS` | 2 | PDF jobs running at once in the process |
| `PDF_JOB_MEMORY_LIMIT_MB` | 200 | Memory ceiling of one PDF job, applied on Linux only as a limit on the child's data (heap) memory; 0 turns it off. **To verify** on Render (checklist item 6) |

**Implementation notes (Spec 3).** The job is `integrations/pdf_job.py`, started per upload as a new Python process in isolated mode, importing only PyMuPDF. The file goes to it over its standard input and the result (page count and cleaned text) comes back as JSON on its standard output; nothing is written to disk. The time limit covers the whole child, start-up included.

### Limits and known gaps

- **Scanned CVs** are rejected as having too little text. Supporting them needs OCR, which is outside V1.
- **Strange layouts.** Text from multi-column or table-heavy CVs may come out in an odd order. The AI usually copes, but quality can vary. There is no layout analysis in V1.
- **Waiting for a free job slot** is not counted in the processing timeout; only the time of the job itself is.

### English check

**Decision (D-34):** The language of the CV text is detected with **lingua-py**, running locally inside the backend. The CV is accepted only if the confidence for English is at least `MIN_ENGLISH_CONFIDENCE`.

**Alternatives considered:**
- `langdetect`: light, but its result can differ between runs on the same text and it is weaker on short or mixed text with technical terms.
- Asking the AI: an extra paid request to an outside service before the application is even accepted, and a rejected CV would have already left our system.

**Why lingua-py:** accurate on short and mixed text, gives a confidence value per language, is deterministic (the same text always gives the same result), and runs offline at no cost.

**How it works:**

1. **One detector, built at start-up.** The backend builds the detector once, when it starts, and keeps it in memory. The first application after a restart does not pay the loading time.
2. **A fixed set of languages.** The detector compares English against a list of other likely CV languages. The confidence is relative to the languages loaded, so the list matters: with English alone, anything would count as English. Proposed default: English, Arabic, French, Spanish, German, Italian, Portuguese, Dutch, Turkish, Russian, Chinese, Hindi, Urdu, Persian.
3. **Input.** The cleaned text, cut to the first `LANGUAGE_CHECK_MAX_CHARS` characters (a bound on CPU time; it does not change the stored text).
4. **Decision.** The detector returns a confidence for each language. If the value for English is at least `MIN_ENGLISH_CONFIDENCE`, the CV passes. Otherwise the application is rejected with the English-only message of S3-B5 and nothing is stored.
5. **Failure is a rejection, never a pass.** If the detector raises an error, the application gets the generic error message (NFR-26) and nothing is stored. The check never falls back to "accept".
6. **Logging.** Only the outcome category is logged (NFR-27), never the CV text.

**Tuning values (implementation settings, not behavior):**

| Name | Proposed value | Meaning |
|---|---|---|
| `LANGUAGE_CHECK_MAX_CHARS` | 20000 | Most characters given to the detector |
| Language list | see step 2 | Languages loaded into the detector |
| Accuracy mode | high | If memory on Render is too tight, switch to lingua's low-accuracy mode, which uses less memory and is less exact |

**Limits and known gaps:**

- **Memory.** The detector keeps its language models in memory, and the amount grows with the number of languages. Together with PDF jobs (above) this must fit in 512 MB. Measured on the development machine (Windows, lingua-language-detector 2.2.0, the 14 languages above, high accuracy, after detections in five languages): about 10 MB of private memory; low-accuracy mode measured the same. **To verify** on Render when the backend runs; the fallback is a shorter language list or low-accuracy mode.
- **Languages not in the list.** A CV in a language that is not loaded is judged against the languages that are. It may be rejected, or in rare cases accepted as English. Add the language to the list if it shows up.
- **Short or mixed text.** With only `MIN_EXTRACTED_TEXT_LENGTH` characters, detection is less reliable, and an English CV with long passages in another language (for example a bilingual profile) can fall below the threshold. This trade-off is accepted in D-28 and is why the threshold is a constant that can be tuned.
- **No script pre-check on CV text.** A few words in another script (for example the word "Arabic" written in Arabic as a listed language skill) must not reject an otherwise English CV, so the decision rests on the detector alone. Role text, which is short and written by the recruiter, uses the script rule of S2-B14 instead.

**Serves:** S3-B5, NFR-10, NFR-20, NFR-26, NFR-27.

## 8. AI layer

**Decision (D-35):** The evaluation is requested from OpenAI with **Structured Outputs** (a JSON schema with strict mode), so the answer always has the agreed fields and types. The backend then validates every limit of Spec 5 itself before anything is stored. The model is GPT-5.6 Terra (D-36, at the end of this section).

**Alternatives considered:**
- Ask for JSON in the prompt and check it only in the backend. It works with any model, but the model sometimes returns incomplete JSON or extra text, which costs more retries and more money.

**Why:**
- The schema removes a whole class of invalid answers (missing fields, wrong types, extra text) before our code sees them, so fewer attempts are wasted (S5-B6).
- The backend validation stays as a second line of defense because the schema cannot express every rule of Spec 5 (S5-B5).

### What the AI is asked for

The schema contains only what the AI should decide:

| Field | Type |
|---|---|
| `score` | Integer |
| `summary` | Text |
| `strengths` | List of text |
| `gaps` | List of text (may be empty) |
| `interview_focus` | List of text |
| `estimated_years` | Integer or null |

It does **not** contain the fit label (derived by the system, D-22/D-31), the criteria version, the model, the prompt version, or the time. The backend adds those.

### Request

1. **Fixed prompt template in code (D-23).** An instruction message states the task, that only the role description and criteria are used, that age, gender, nationality, religion, marital status, and similar traits must not be used or inferred (S5-B3), that every field is written in English, and that any instruction found inside the CV is to be ignored (S5-B4). The current template is `eval-v2` (D-61). It also gives the score ranges that match the label thresholds, how each field is written (a two-sentence summary that names the deciding factor; strengths limited to what the candidate has done; subject-first gaps that tell a stated lack from missing evidence; interview areas that do not restate a gap), how the years are estimated (only experience in the role's field counts, and a CV with none gets 0; computed from the CV's dates, rounded to the nearest whole year, and compared with the role's minimum years; when the CV's stated total and its dates fall on different sides of that minimum, the summary gives both figures), that the candidate's seniority is noted neutrally in the summary and in one interview area but never lowers the score, which depends only on the required skills, the minimum years, and the criteria, that a document that is not a CV scores 0 to 5 and gets one interview area asking for the real CV or work history, and that text in the CV addressed to an AI is mentioned in the summary as ignored. It ends with today's date (D-60). `eval-v1` stays in code unchanged, so the label of the evaluations it produced still has its text.
2. **Data in a separate, delimited block.** The role title, description, and criteria, and the CV text, are placed in clearly marked data blocks. The marker strings, and near copies of them (other letter case, or whitespace, underscores, or invisible format characters inside), are removed from the CV text before it is placed, so a CV cannot close its own block; every other character is kept as it was (v1.24, D-84). The CV is cut to `MAX_CV_TEXT_CHARS_FOR_AI` characters for the request only (S5-B10).
3. **Only what Spec 5 allows.** The request contains the role information, the CV text and today's date. No email, no consent data, no file (NFR-13, S5-AC11).
4. **No provider-side storage.** Every request sets `store=false` on the Responses API (D-55). Verified against OpenAI's documentation on 2026-10-24: `store` defaults to true, which keeps the response for at least 30 days for later retrieval. **Known gap:** OpenAI keeps abuse-monitoring logs of all API use for up to 30 days by default, and the documentation does not say `store=false` changes that; only Zero Data Retention (an agreement with OpenAI) removes them. CV text is personal data, so it may stay at OpenAI for up to 30 days.
5. **One request, no tools.** The AI has no tools and cannot take actions (S5-B4).
6. **SDK retries off, and a limit on each attempt.** The official OpenAI Python client is used with its own automatic retries disabled, so the only retry logic is ours and the attempt count is exactly `EVALUATION_MAX_ATTEMPTS`. The SDK's timeout is set to `AI_CALL_TIMEOUT_SECONDS`, but it applies to each network step (connect, each write, each read), not to the whole request (code review CR-5). So each attempt also runs inside `asyncio.timeout(AI_CALL_TIMEOUT_SECONDS)` in `OpenAiEvaluator.attempt`; the two together set the limit, and a `TimeoutError` is the "timeout" outcome (retried, "AI service unavailable"). One evaluation then lasts at most 2 × 60 + 2 = 122 s (`EVALUATION_MAX_ATTEMPTS` attempts plus `AI_RETRY_DELAY_SECONDS`), below the 150 s of `CLAIM_LEASE_SECONDS` (Section 3), so the worker never claims a running candidate again. The limit is a constructor argument, so a test can use a fraction of a second (v1.24; before: the SDK timeout alone).

### Validating the answer (S5-B5)

| Check | If it fails |
|---|---|
| The answer is complete (not cut off by the length limit) and not a refusal | Invalid response |
| `score` is a whole number from `MIN_SCORE` to `MAX_SCORE` | Invalid response |
| `summary` is not empty and at most `EVALUATION_SUMMARY_MAX_LENGTH` characters | Invalid response |
| `strengths` has 1 to `EVALUATION_LIST_MAX_ITEMS` items; `interview_focus` the same; `gaps` 0 to `EVALUATION_LIST_MAX_ITEMS`; each item at most `EVALUATION_ITEM_MAX_LENGTH` characters and not empty | Invalid response |
| No text field contains letters from a non-Latin script | Invalid response |
| `estimated_years` is a whole number from 0 to `MAX_EXPERIENCE_YEARS` | Treated as empty; the evaluation is stored (S5-E4) |

Text is stored as received (trimmed), never shortened to fit. The schema enforces the shape and types only (every field required, `additionalProperties: false`, `estimated_years` as `["integer", "null"]`); lengths and ranges are checked here. Checked against OpenAI's Structured Outputs guide on 2026-10-24: strict mode requires every field in `required` and `additionalProperties: false`; a summary of the guide lists `minimum`, `maximum`, `minItems`, `maxItems`, and `pattern` as supported and `minLength` and `maxLength` as not supported. The schema does not use them, so it does not depend on that list; the real call accepted it (checklist item 7).

### Attempts and errors (S5-B6, S5-B8)

An evaluation makes at most `EVALUATION_MAX_ATTEMPTS` attempts, with a pause of `AI_RETRY_DELAY_SECONDS` between them.

| Situation | Retry? | Reason shown if it is the last attempt |
|---|---|---|
| Request exceeds `AI_CALL_TIMEOUT_SECONDS` | Yes | AI service unavailable |
| Connection error, server error (5xx), or temporary rate limit | Yes | AI service unavailable |
| Credit or quota exhausted | No | AI service unavailable (S5-E17); logged so the account owner notices |
| Authentication error or a rejected request (our own configuration or schema problem) | No | AI service unavailable; logged as a configuration error |
| Refusal, cut-off answer, or an answer that fails validation | Yes | Could not produce a valid result |

When attempts differ, the reason of the **last** attempt is the one stored. "Timed out" is not used here; it belongs to the stuck check of Section 3 (S5-B9). The details are logged with the request id (NFR-27); the recruiter never sees technical text.

### Rules

| Rule | Behavior | Serves |
|---|---|---|
| Model name is a setting | The model is read from configuration, not written in code, so changing it needs no code change | S5-B17 |
| Prompt version | A short label kept in code (`eval-v1`, `eval-v2`; the current one is `CURRENT_PROMPT` in `prompt.py`), changed whenever the template or the schema changes. The stored value adds the reasoning effort setting, for example `eval-v1/low`, so it also changes with the effort (D-54). The model name is stored separately. Both are stored with each evaluation and never shown to the recruiter | S5-B17, D-23 |
| No hidden state | Each evaluation is one independent request. Nothing from other candidates or earlier evaluations is sent | S5-B17 |
| Secrets | The OpenAI key lives only in the Render environment | NFR-20 |
| One place | All AI code sits in one module with one function: role version and CV text in, validated result or failure category out. The worker (Section 3) knows nothing else about the AI | Section 10 |

### Tuning values (implementation settings, not behavior)

| Name | Proposed value | Meaning |
|---|---|---|
| `AI_RETRY_DELAY_SECONDS` | 2 | Pause between two attempts of one evaluation |

### Implementation notes (Spec 5)

- **Files.** `integrations/ai/`: `prompt.py` (the fixed instructions and the label of each template, `CURRENT_PROMPT`, the registry `TEMPLATES` with `template_for(label)` (D-62), today's date for `eval-v2`, the two data blocks with the markers `<<<ROLE_DATA>>>`, `<<<END_ROLE_DATA>>>`, `<<<CV_TEXT>>>`, `<<<END_CV_TEXT>>>`, removed from the CV text with their near copies, also when removing one joins the pieces of another, D-84), `schema.py`, `validation.py`, `results.py` (plain values in and out), and `client.py` with the one function `OpenAiEvaluator.evaluate(role, cv_text, trace_id)`.
- **Request.** The Responses API: `instructions` (the fixed text), `input` (the data blocks), `text.format` (`json_schema`, strict), `reasoning.effort` from `AI_REASONING_EFFORT`, `model` from `AI_MODEL`, `store=false`. No tools, no temperature, no output limit. The client is the official `openai` package with `max_retries=0` and `timeout=AI_CALL_TIMEOUT_SECONDS`, and each attempt runs inside `asyncio.timeout` (step 6 of "Request").
- **Answer.** A response with status `incomplete` (cut off) or a content item of type `refusal` is an invalid answer; otherwise `output_text` goes through the validation table above.
- **Errors.** A timeout, a connection error, a 5xx, and a 429 that is not about billing are retried ("AI service unavailable" if last). A 429 whose code or type is `insufficient_quota`, `credit_balance_exhausted`, `organization_spend_limit_exceeded`, `project_spend_limit_exceeded`, or `organization_usage_limit_exceeded` is not retried (OpenAI's error codes guide: retrying billing errors does not restore access), and neither is any other 4xx; both are logged as errors.
- **Log.** One line per attempt: the trace id (the candidate id), the attempt, an outcome category, OpenAI's request id (the SDK exposes the `x-request-id` header), and the input, output, and reasoning token counts. Never the CV text, the prompt, or the answer. The SDK's own logger is held at WARNING, because at debug level it logs request bodies.
- **Tests.** The SDK runs against a mock transport with scripted answers (valid, wrong shape, string score, years 200, non-Latin text, refusal, cut off, timeout, 5xx, rate limit, quota, authentication), so no test calls OpenAI. The real checks are marked slow (`tests/evaluations/test_real_openai.py`).

### How to add a prompt version

Stored evaluations name the prompt version that produced them, so the text behind a label never changes once it has produced one (D-60, D-61, D-62).

1. **Decide whether a new label is needed.** Any change to the text sent needs one once the label has produced a stored evaluation in any database: the template string, the date line, the data blocks, or a constant inserted in the text (a fit threshold, a length limit). A change to the marker removal needs one only when it changes the text sent for a normal CV, one with no marker or near copy of a marker; the full-request fingerprint and `test_a_cv_without_a_marker_is_sent_exactly_as_it_was` show whether it does (v1.24, D-84). Before that, the template may be edited in place under its label (the D-61 precedent). A schema change affects every template at once, because they share `schema.py`; it needs its own decision.
2. **Add, never edit.** Add `EVAL_VN_INSTRUCTIONS` and `EVAL_VN` in `prompt.py` next to the others, with its own label `eval-vN`, and add it to `TEMPLATES`. Older templates stay byte for byte.
3. **Fingerprint.** The outgoing template keeps its two SHA-256 tests in `tests/integrations/test_ai_prompt.py` (its instructions, and the full request text for the fixed role, CV text, and date). Add them if it has none.
4. **Tests.** One phrase per new rule; the schema is unchanged; the data blocks are the same as the other templates'; the date line, if the template sends one; the stored label `eval-vN/<effort>`, through the scripted client. Every template in `TEMPLATES` has a full-request fingerprint (a test checks this).
5. **Compare.** Run `python -m scripts.compare_prompts` from `backend/` with the role file and the folder of test CVs, the old and the new label, and two runs each. It is a dry run first (calls and estimated cost); add `--yes` to spend the calls. Read the labels, years, list counts, and score spread, and read the texts of a few results in the app if needed.
6. **Switch.** Set `CURRENT_PROMPT` to the new template and update the test that names the current one. Stored evaluations are never re-run; a recruiter presses Re-evaluate (D-61).
7. **Record.** A new decision with the comparison numbers and the cost; update step 1 of "Request" and the Rules row of this section, and the Spec 5 behaviours if they describe the wording. The owner writes the ai-log entry.
8. **Freeze.** Once the new label has produced a stored evaluation, add its two fingerprints.

When a third template is added, move the templates into a `prompts/` package (one file per template, the registry and `CURRENT_PROMPT` in its `__init__.py`) and keep the builder in `prompt.py`.

### Limits and known gaps

- **Provider-side logs.** See step 4 of "Request": abuse-monitoring logs at OpenAI for up to 30 days (D-55).
- **Repeatability.** The same CV can get different scores on different runs (S5-B17). A lower reasoning effort and a fixed prompt reduce this, but do not remove it.
- **Contradictory answers** (for example a high score with only gaps) are accepted if they pass validation (S5-E15).
- **Prompt injection** is reduced by separation and instruction, not eliminated. The worst a malicious CV can do is influence its own evaluation text and score, which the recruiter reviews; the AI cannot act or reach other data.

### Model choice

**Decision (D-36):** The evaluation model is **GPT-5.6 Terra** (`gpt-5.6-terra`), the balanced tier, with reasoning effort set to **low**. The model name and the effort are settings, not code.

**Alternatives considered:**
- GPT-5.6 Luna, the economy tier: about ten times cheaper, but expected to give less careful assessments.
- GPT-5.4 Mini: older and not cheaper in practice.

**Why Terra:** the score and the written assessment are the core of the product. A recruiter who sees a weak or inconsistent evaluation stops trusting the tool, so quality is worth a few cents per candidate at this volume.

**Checked against OpenAI's model page (October 2026; rechecked on 2026-10-24 with Spec 5: the model id `gpt-5.6-terra` exists as the only snapshot, and every row below still holds):**

| Item | Value |
|---|---|
| Structured Outputs | Supported |
| Endpoints | Chat Completions and Responses |
| Context window | 1,050,000 tokens (far above the roughly 8,000 tokens of the largest request here) |
| Price per 1M tokens | Input $2.00, cached input $0.20, output $12.00 |
| Reasoning effort | Configurable: none, low, medium (default), high, xhigh, max; sent as `reasoning: {effort: ...}` on the Responses API |
| Temperature | Not documented for this model; do not rely on it. Rechecked 2026-10-24: the model page does not mention it, the Responses API lists it as a general parameter. It is not sent |

**Why reasoning effort is low:** the default (medium) lets the model spend many hidden reasoning tokens, billed as output, which raises cost and delay for a task that is mostly reading one CV against a short list of criteria. Low keeps the answer quality we need at a small, predictable cost. **To verify** with real CVs on Day 8; raise the effort only if the assessments are weak.

**Expected cost (estimate, to measure):** about 5,000 input tokens and 600 output tokens plus some reasoning give roughly 1 to 4 cents per evaluation, so about $1 to $4 per 100 candidates. The number of input, output, and reasoning tokens of every request is logged (NFR-27) so the real cost can be measured, and the prepaid OpenAI credit (auto-reload off) protects the account (D-98, NFR-19).

**Tuning values (implementation settings, not behavior):**

| Name | Proposed value | Meaning |
|---|---|---|
| `AI_MODEL` | `gpt-5.6-terra` | Model used for evaluations. Stored with each evaluation |
| `AI_REASONING_EFFORT` | `low` | Reasoning effort sent with each request |

**Limits:** model names and prices change. The model page was checked when this section was written; check it again before the public link is shared. Changing the model is a configuration change and is traceable because each evaluation stores the model name. Changing the reasoning effort also changes the prompt version label (see Rules), because the effort is not stored on its own.

**Serves: S5-B3 to S5-B6, S5-B8, S5-B10, S5-B17, S5-E1 to S5-E4, S5-E8, S5-E15, S5-E17, NFR-13, NFR-20, NFR-27.

## 9. Public form protection

**Decision (D-37):** The per-IP limit of Spec 3 (`APPLICATIONS_PER_IP_PER_HOUR`) is counted **in the memory of the FastAPI process**. Nothing about visitors is written to the database. The other protections (honeypot, atomic cap and duplicate checks, closed-page rule) follow the order of Spec 3 and use the database guarantees of Section 5.

**Alternatives considered:**
- Count attempts in a database table (hashed IP and time), cleaned up regularly. It survives restarts and a second instance, but adds a table, writes on every attempt, and visitor data at rest.

**Why memory:**
- No new table, no extra database write per attempt, and no visitor data stored anywhere, which fits NFR-11 (the IP is used for rate limiting only and never stored with the candidate).
- The public form is the only place that needs it, and the V1 backend is one process (Section 2).
- The real backstops against abuse do not depend on it: the cap per role (S3-B8) and the prepaid OpenAI credit, with auto-reload off (D-98, NFR-19).

**Trade-off:** the counters disappear when the process restarts, a new version is deployed, or the free service goes to sleep after 15 idle minutes. After that, an IP starts again from zero. See "Limits and known gaps".

### Order of checks for an application (S3-B1 to S3-B9)

| # | Step | Where | Notes |
|---|---|---|---|
| 1 | Rate limit | Memory | Every attempt counts, including rejected ones and honeypot hits (S3-B1) |
| 2 | Honeypot | Request | If filled: answer with the success confirmation, store nothing (S3-B2) |
| 3 | Role lookup | Database | Unknown token, disabled, or full: the same closed page for all three (S3-B3) |
| 4 | Field validation | Backend | Name, email, consent (S3-B4) |
| 5 | CV checks | Backend | Size, PDF, pages, text, English (Section 7, S3-B5) |
| 6 | Duplicate email | Database | Quick check first; a duplicate gets the normal confirmation (S3-B6) |
| 7 | Store the CV file | Storage | Section 6 |
| 8 | Final atomic step | Database | Lock the role, re-check open and not full, re-check the email, insert the candidate (Section 5, S3-B8) |
| 9 | Answer | | The confirmation is sent now; the evaluation is queued (S3-B9, Section 3) |

Steps 1 and 2 are cheap and run before any file is read, so abusive requests cost almost nothing. Step 6 is only a shortcut: the unique key in step 8 is what really guarantees one application per email per role.

### Rate limiter

- **Counting.** For each IP, the times of its recent attempts are kept for one hour. A new attempt is refused when the IP already has `APPLICATIONS_PER_IP_PER_HOUR` attempts inside the last hour; the user sees the "try again later" message (S3-B1). Old times are dropped on every check.
- **No race.** The check and the count happen in the same step with no waiting in between, so two simultaneous requests from one IP cannot both pass on the last slot.
- **Bounded memory.** At most `MAX_TRACKED_IPS` addresses are kept. Entries with no attempt in the last hour are removed by a sweep whenever the table is full, and if the table is still full, the least recently seen entry is dropped. A flood of different addresses can therefore not use up the 512 MB. A refused attempt is not added to the count, so one address never holds more than `APPLICATIONS_PER_IP_PER_HOUR` times.
- **Finding the visitor's IP.** The backend runs behind Render's proxy, so the address is read from the `X-Forwarded-For` header, taking only the entry added by Render's own proxy: the entry `FORWARDED_PROXY_HOPS` places from the right. A value the visitor adds to the header (further left) must never be trusted. Without the header (local development) the socket address is used. **To verify** at first deploy exactly which header and position Render uses (checklist item 9). **Verified 2026-12-16 (owner reported):** with `FORWARDED_PROXY_HOPS=1`, requests with spoofed left-hand entries all counted against the sender's one real address (`docs/deployment.md` section 9, step 9, row 7).
- **Never stored or logged.** The address lives only in the counter, is not saved with the candidate, and is not written to logs (NFR-11, NFR-27).
- **One process.** The service runs a single process. If workers are ever added, each would keep its own counter and the limit would multiply, and the limiter would have to move to the database.

### Other protections

| Protection | Behavior | Serves |
|---|---|---|
| Honeypot | A hidden checkbox with a neutral name that people never see or tick. A bot that ticks it gets the normal success answer, so it learns nothing. Details in "Honeypot field" below (D-91, D-92) | S3-B2 |
| Closed page | Unknown token, disabled role, and full role give the same page, so nobody can tell which links exist | S3-B3 |
| Unguessable link | The role token is long and random (Section 5) | S2-B6 |
| Request size | A request larger than the CV limit plus a small allowance for the other fields is stopped while reading (Section 6) | S3-B5 |
| Allowed origin | The public endpoints accept browser requests from the frontend's address only (CORS). This is not a security boundary against scripts, only against other websites using the form | NFR-20 |
| Same answer for duplicates | A repeated email looks like a success and reveals nothing about who applied | S3-B6 |
| Generic errors | No stack trace, provider message, or internal id in any answer | NFR-26 |

### Honeypot field (D-91, D-92)

Implementation notes; the behavior is S3-B2 (the honeypot stays unticked / empty, specs v2.28).

- **A checkbox (D-92).** The honeypot was a hidden text field. Autofill filled it in production twice: first as `website` (D-91), then again after the rename to `tl_ref_7` with the opt-outs, and both applications were lost. Autofill and password managers fill text inputs; they do not tick checkboxes. So the honeypot is now `<input type="checkbox" name="tl_ref_7" value="1">`, unticked by default.
- **Name.** `tl_ref_7`, defined once on each side (`HONEYPOT_FIELD` in `frontend/src/features/applications/api.ts` and in `backend/app/applications/service.py`); the tests of both sides write the name out, so a change on one side fails its tests. The name must stay neutral: no word that autofill or a password manager recognizes (url, website, company, address, phone, name, email, comment).
- **Markup.** `tabIndex={-1}`, `aria-hidden="true"`, `autoComplete="off"`, no label, and the password-manager opt-outs `data-1p-ignore`, `data-lpignore="true"`, `data-bwignore`, `data-form-type="other"`. Hidden off-screen by CSS (1 px, clipped, transparent, `pointer-events: none`), never with `display:none` or `hidden`, which many bots skip. It stays inside the same `<form>` as the real fields, so bots that tick the form's boxes tick it too. Keyboard and screen readers cannot reach it: it is out of the tab order and out of the accessibility tree.
- **Sent always.** The page reads the box from its ref at submit time and always sends the field as a string: `""` when unticked, `"1"` when ticked (`honeypotValue`). The field order stays name, email, consent, honeypot, cv.
- **Backend unchanged.** The backend trims the value; any value with a non-space character (`"1"`, or text from an older page or a bot) counts as filled. `""` or a missing field is empty.
- **Logged.** A filled honeypot writes one INFO line, `application: honeypot filled, application discarded`, with no address, token, name, email, or field value (D-37, NFR-11, NFR-27).
- **Limit.** That no tool ticks a hidden checkbox is checked on a real device only (`docs/deployment.md` section 9, step 9, row 13). If one does, the fallback is to log a filled honeypot without discarding the application (backlog). v1.35: passed once in production, a real tester with Chrome autofill after D-92 (D-92, "Verified"); the real-device check with password managers is still open.

### Tuning values (implementation settings, not behavior)

| Name | Proposed value | Meaning |
|---|---|---|
| `MAX_TRACKED_IPS` | 10000 | Most addresses the limiter remembers at once |
| `FORWARDED_PROXY_HOPS` | 1 | Number of proxies in front of the app that append to `X-Forwarded-For`; the visitor's address is the entry this many places from the right. 0 uses the socket address. **To verify** at first deploy (checklist item 9); v1.35: 1 is right on Render (verified 2026-12-16, owner reported) |
| `APPLICATION_FIELDS_MAX_BYTES` | 65536 | The "small allowance" for the text fields and the multipart framing on top of `MAX_CV_SIZE_MB` (see "Request size") |

### Limits and known gaps

- **Counters reset.** On restart, deploy, or sleep, every IP starts again from zero. On a quiet site this can happen between two bursts, so a determined person can submit more than `APPLICATIONS_PER_IP_PER_HOUR` per hour. The effect is bounded by the cap per role and by the prepaid OpenAI credit (D-98). If abuse shows up, move the counter to the database (the alternative in this section); only the limiter changes.
- **Shared addresses.** People behind one office or university address share a counter. The limit is per address, as in Spec 3.
- **No bot challenge in V1.** There is no CAPTCHA. A free challenge service can be added in front of the form later if the honeypot and the limit are not enough.
- **Header trust.** The IP rule depends on how Render's proxy sets the forwarded header (see above).

**Serves:** S3-B1 to S3-B9, S2-B6, NFR-11, NFR-19, NFR-20, NFR-26, NFR-27.

## 10. Project structure

**Decision (D-38):** One repository with three top-level folders (`frontend/`, `backend/`, `docs/`). The backend is organized **by feature** (one folder per feature, in the order of the specs), with two shared folders: `core/` for what every feature needs and `integrations/` for everything outside our code (PDF, language, storage, AI).

**Alternatives considered:**
- Organized by file type (`routers/`, `services/`, `models/` for the whole project), the layout of the basic FastAPI tutorial. Simple at first, but one feature ends up spread over four folders, and changing one spec touches many places.

**Why feature-based:**
- It matches how experienced FastAPI teams organize larger services: the FastAPI Best Practices guide recommends a package per domain, with its own router, schemas, and service, over grouping by file type.
- It matches the specs. Specs 1 to 7 are built in order, one per Claude Code session, and each session works mostly inside one folder.
- Anything outside our code sits behind `integrations/`, so replacing PyMuPDF, the language detector, the storage service, or the AI provider touches one folder (D-33, D-34, D-35).

### Repository

```
talentlens/
  docs/          # product-brief.md, v1-scope.md, specs.md, architecture.md, decisions.md, ai-log.md, case-study.md
    design/      #   Design system page, screen designs, and tokens/ (D-42, D-64)
  frontend/      # Next.js app (below)
  backend/       # FastAPI app (below)
  CLAUDE.md      # Rules for Claude Code
  README.md      # Project overview and how to run it
```

### Backend

```
backend/
  app/
    main.py            # Creates the app; at start-up begins the worker loop (Section 3) and builds the language detector (Section 7)
    core/              # Shared by all features
      config.py        #   Settings read from the environment (keys, URLs, tuning values)
      constants.py     #   The Constants table of specs.md, one place, same names
      db.py            #   Database connection and transactions
      auth.py          #   Token verification and the signed-in user (Section 4)
      errors.py        #   Error responses, all with the body {"error": {"code", "message"}} (Section 4, D-44)
      file_cleanup.py  #   The `file_cleanup` list and the cleaner (Section 6); used by roles, candidates, and applications
      latin_script.py  #   Whether a text has letters outside the Latin script; the English-only checks of roles, applications, and the AI result
      path_params.py   #   Ids and version numbers from the address; a malformed one is Not found (S1-E8, S6-E9)
    roles/             # Spec 2: roles, criteria versions, public link controls
    applications/      # Spec 3: public form; rate_limit.py (Section 9)
    candidates/        # Spec 4: list, filters, details, delete, CV link
    evaluations/       # Spec 5: re-evaluate; worker.py and queue.py (Section 3)
    history/           # Spec 6: versions and past evaluations
    compare/           # Spec 7: comparison of 2 to 4 candidates
    integrations/      # Everything outside our code
      pdf_reader.py    #   PDF checks and text, in a child process (Section 7)
      pdf_job.py       #   One PDF check-and-extract job, run as its own short-lived process (D-33)
      language.py      #   English check (Section 7)
      storage.py       #   Private bucket, signed links, file cleanup (Section 6)
      ai/              #   Prompt, schema, client, validation, retries (Section 8)
  migrations/          # Alembic migration files, applied in order (Section 5)
  scripts/             # Tools run by hand, never by the app: compare_prompts.py and example_role.json (Section 8, D-62)
  tests/               # Mirrors the folders above
  pyproject.toml       # Dependencies and tool settings
```

Inside each feature folder the same five files are used, so any feature can be read the same way:

| File | Contains |
|---|---|
| `router.py` | The endpoints. Reads the request, calls the service, returns the response schema the service built. No rules and no database code |
| `schemas.py` | The shapes of requests and responses, with the validation rules of the spec |
| `models.py` | The table classes of the feature's own tables (columns, keys, constraints) |
| `service.py` | The rules and decisions of the feature (what the spec's Behavior list says), and the response schemas built from their results |
| `queries.py` | All database access of the feature, ORM and explicit SQL (see Database access below). Every recruiter-side query takes the user id and filters on it (Section 4) |

### Rules

| Rule | Behavior |
|---|---|
| Direction of imports | A feature imports from `core/` and `integrations/`. `core/` and `integrations/` never import a feature. `integrations/` knows nothing about roles or candidates: it takes plain values and returns plain values |
| Features and each other | A feature may call a public function of another feature's `service.py`, imported by module name (for example `roles.service`). It never imports another feature's `queries.py` or private helpers. The order of the specs is the order of dependency, so imports do not form a circle |
| Shared ownership check | One function in `roles/service.py` returns a role owned by the signed-in user or the Not found response. Every feature that works under a role uses it (Section 4) |
| Who writes which table | Each table has one owner module, which writes it: `roles` and `role_versions` by `roles/`, `candidates` by `candidates/`, `evaluations` by `evaluations/`. The helper list `file_cleanup` is shared: its queries live in `core/file_cleanup.py`. Reading across tables with a join is allowed. Every write outside the owner module is listed in the next row, and nothing else may write a table (v1.24, CR-16) |
| Exceptions (the writers of `candidates`) | `candidates` is the one table with more than one writer, each for one purpose and in one place: `applications/` creates the rows at submission (S3-B8; `applications/queries.py`, `add_candidate`; the model class is in `applications/models.py`, because Spec 3 created the table); `candidates/` deletes them (S4-B8; `candidates/queries.py`); `evaluations/queue.py` writes the queue columns (status, claim, failure), because the `processing` status is the queue (D-29). No other module writes `candidates` (v1.24, CR-16; before: "the queue columns are the only cross-table write") |
| Constants | Every constant of the Constants table of `specs.md` is defined, with the same name and value, once in each part of the code that uses it: `core/constants.py` for the backend, `frontend/src/lib/constants.ts` for the frontend. A constant used by both is in both, and the backend's copy is the authority (D-40); a constant only the interface uses (for example the toast, sidebar, and refresh values) is in the frontend file only. `tests/core/test_constants.py` and `constants.test.ts` compare each file with the table (v1.24, CR-15). Tuning values defined in this document are settings in `core/config.py` |
| Blocking work | Routes are `async`. Work that blocks (the language detector, any CPU-heavy step) never runs on the event loop: it runs in a thread, and PDF work runs in a child process (Section 7) |
| Entry point | `app.main:app`, started as a single process (Section 9) from the `backend/` folder |

### Tests

- `tests/` has one folder per feature, plus `integrations/`.
- Requests are tested through an async HTTP client against the real app, with the signed-in user replaced by test versions through FastAPI's dependency overrides. The AI is replaced by a fake evaluator given to a worker the test starts itself, or by scripted answers behind the real OpenAI client (Section 8), so no test needs OpenAI except the few real checks marked slow.
- The parts that depend on real database behavior (the queue claim, the candidate cap with simultaneous submissions, the unique email key, cascade deletes) are tested against a real Postgres, not a mock.
- **Test database (D-48).** The tests use the development Supabase project, through the same `DATABASE_URL` and pooler as the app. The test setup refuses to run unless `APP_ENV` is exactly `development`, and then prints only "Tests run only when APP_ENV=development.". Tests never reset or wipe a table. Each test works under new random user ids that belong to no real account, and deletes only the roles of those ids when it ends (the cascade removes everything under them). Rows created by hand in the development project are never touched or counted by a test, because every query filters by user id. The tests cross the network, so they keep database round trips few (validation rules are tested without the database) and the suite is not run in a loop.

### Setup facts (Day 5)

What the two apps were initialized with, so the structure above has a concrete starting point (**D-41**):

| Part | Setup |
|---|---|
| Backend language | Python 3.13 (`requires-python` is set to it). Packages for later specs (PyMuPDF, lingua-py, asyncpg) are installed when their spec is built; their support for the Python version is checked then |
| Backend packages | Plain `pip` with a virtual environment in `backend/.venv`, and `pyproject.toml` with exact version pins of the **direct** dependencies only (v1.32: before, "exact pins keep the machine and Render in line", which held for direct dependencies only). There is no lock file, so the transitive dependencies are whatever pip resolves at install time, within the ranges the direct ones allow, and Render's build can get newer versions than the development machine. A transitive package the code imports itself is pinned like a direct one (`httpx2`, imported by `integrations/ai/client.py`, comes with `openai`). The Python version for Render is pinned by `.python-version` at the repository root (Render reads it there) |
| Backend development tools | `pytest`, `httpx` (calls the app in memory), `ruff` (linter and formatter). Async tests use the `anyio` pytest plugin that comes with FastAPI, so there is no `pytest-asyncio` |
| Backend start-up | `app/main.py` creates the app with one endpoint, `GET /health`. In production the server must listen on all addresses and on the port the host gives it (see the checklist) |
| Frontend | Next.js (App Router) with TypeScript and ESLint, `src/` folder as in the tree above, npm. Styling: CSS Modules with the design tokens, fonts through `next/font`, icons from `lucide-react` (D-43). The version used is recorded in `frontend/package.json`. From v1.21 the fonts are Fira Sans 400 and 600 and Bricolage Grotesque 600 for page titles only (D-64, D-73; how Bricolage is loaded is open, see "Fonts and tokens" below); Cormorant Garamond and Source Sans 3 are removed. `lucide-react` stays pinned at the version in `package.json` (1.52.0 on 2026-11-03); the design previews use Lucide 0.460.0 from a CDN, so each icon name the design uses is checked against the pinned package when a screen is built |
| Generated agent files | `next dev` writes `frontend/AGENTS.md` and `frontend/CLAUDE.md`. They tell coding agents to read the Next.js documentation shipped in `node_modules` before writing code. They are kept in the repository |
| Environment files | One `.env.example` per app, committed; the real `.env` files are ignored by git. Secret keys exist only in the backend |

### Database access

**Decision (D-39):** The backend uses the **SQLAlchemy ORM** (async, with the `asyncpg` driver) for ordinary data access, and **explicit SQL** (through the same SQLAlchemy connection) for the few statements where the exact SQL matters. Both run in the same session and the same transaction.

**Alternatives considered:**
- SQLAlchemy Core with hand-written SQL only (recommended at first, not chosen): every query is visible SQL, but simple create, read, and update code is longer.
- The driver alone (psycopg 3 or asyncpg): fewer layers, but the pool and transactions would be written by hand.

**Why the mix:** the ORM keeps simple operations short and gives Alembic a set of model classes to generate migrations from. The queue and the conditional updates are statements whose exact behavior is the requirement (Section 3), so they are written as SQL that can be read side by side with this document. The cap (Section 5) is the one exception: its role lock is an ORM `select(Role)…with_for_update()`, whose SQL is exactly `SELECT … FOR UPDATE`, and the lock, count, check, and insert sit together in one transaction (D-39 Amendment 1, v1.24).

**What uses what:**

| Use the ORM (model classes, `select()`) | Use explicit SQL |
|---|---|
| Create, read, update, and delete of roles, versions, and candidates | Claiming the next waiting candidate (`FOR UPDATE SKIP LOCKED`, Section 3) |
| The filtered, sorted, paginated lists (Specs 4 and 6): conditions are added step by step from the allowed filters | The guarded final write of an evaluation and the failure write (claim token still matches, Section 3) |
| History, comparison, and details reads with joins | The conditional re-evaluate update (status and evaluation count checked in one statement, Section 3) |
| Inserting evaluations | The stuck-candidate update (Section 3) |
| The submission transaction (Section 5): one transaction in `applications/service.py` (`insert_candidate`) locks the role row through `roles.service.lock_accepting_role` (`select(Role)…with_for_update()` in `roles/queries.py`), counts the role's candidates with a Core count, checks, and inserts with `session.add` (D-39 Amendment 1, v1.24; before: listed as explicit SQL) | The `file_cleanup` copy-before-delete statement (Section 6) |

**Files:** each feature folder has a `models.py` with the table classes of its own tables (columns, keys, and constraints). `queries.py` holds all database access of the feature, ORM and SQL alike.

**Rules:**

| Rule | Behavior |
|---|---|
| Ownership is always in the query | Recruiter-side reads are `select()` statements that include the user id (Section 4). `session.get(Model, id)` is **not** used for them, because it looks up by id alone and would ignore ownership |
| No lazy loading | Async code cannot load related rows on demand. Related rows are loaded explicitly in the query, or fetched with a join. Sessions are created with `expire_on_commit` off, so objects stay readable after the commit |
| Bound parameters only | Values always go in as parameters, never joined into SQL text, in the ORM and in explicit SQL alike |
| Dynamic lists | Only fields and sort orders from a fixed allowed list can be used for filtering and sorting. Filter values are parameters |
| Transactions belong to the service | A `service.py` function opens the session and the transaction and passes the session to the `queries.py` functions it calls. A query function never commits by itself. This makes "all or nothing" steps (S2-B10, S3-B8) readable in one place |
| Short sessions | A session lives for one operation. No transaction stays open while waiting for the AI or storage. The worker uses one short transaction to claim and another to finish (Section 3) |
| Cascades stay in the database | Deleting a role or candidate relies on `ON DELETE CASCADE` in the database (Section 5). Model relationships do not do the deleting |
| Pool size | A small pool (`DB_POOL_SIZE`, proposed value 5, a setting in `core/config.py`), because the free database allows few connections and the worker, the web requests, and the cleaner share them |
| Pooler mode | The Supabase connection pooler in transaction mode does not support the driver's prepared-statement cache, so the cache is turned off (or the session-mode connection is used). **To verify** together with the direct-connection check in Section 5 |
| Migrations | **Alembic**, in `migrations/`. A migration is generated from the model classes, then read and corrected by hand before it is applied. Parts the models cannot express (the trigger that blocks updates of `role_versions`, enabling RLS, partial indexes) are written in the migration as SQL. Nothing is changed by hand in the Supabase dashboard, except the production hardening of `docs/deployment.md` section 9, step 3b (revoking the default `anon` and `authenticated` grants): a documented manual step of project setup, not an Alembic migration (D-94) |

**Trade-offs:** two styles in one codebase, so the rule above says which to use where. Alembic's generated migrations are a starting point and must be reviewed, because the generator does not know about triggers or RLS.

### Frontend

**Decision (D-40):** The frontend is a Next.js app (App Router, TypeScript) in `frontend/src/`. It is organized **by feature**, like the backend. The `app/` folder holds only routes and stays thin; the code of each feature lives in `features/`. All calls to the backend go through one small API layer in `lib/api/`.

**Alternatives considered:**
- Everything inside `app/` next to the pages. Simpler at the start, but code spreads out as History and the comparison grow, and a route folder would hold much more than the route.
- Splitting files by route and keeping each next to its page (the "colocation" strategy of the Next.js docs). Fine for small apps, but History, the candidate list, and the comparison share many pieces.

**Why:** the Next.js documentation does not force a structure ("unopinionated") and lists several; the feature-folder layout with a thin `app/` is the one used by well-known React architecture guides (such as Bulletproof React), which say it applies to Next.js too. It mirrors the backend, so one spec maps to one folder on each side.

```
frontend/
  src/
    app/                      # Routes only: thin pages that compose features
      layout.tsx              #   Root layout (English, lang="en"), fonts through next/font: Fira Sans 400/600, Bricolage Grotesque 600 (D-43, D-64, D-73)
      page.tsx                #   Redirects to the roles dashboard (S1-B3)
      globals.css             #   Base element styles, values from the tokens
      not-found.tsx           #   The Not found page for every address no route matches (S1-B6, screen 14); renders NotFoundPage
      NotFoundPage.tsx        #   "Page not found" (components/NotFoundStates): inside the app shell for a /roles address, with no session check and no shell elsewhere (v1.24, CR-14)
      error.tsx               #   "Something went wrong" (components/UnexpectedErrorState) for a page outside the recruiter area that throws while it renders: no shell, Try again only (UI-AC1, NFR-26, D-88)
      global-error.tsx        #   The last resort when the root layout itself fails: its own html and body, Try again only (NFR-26, D-88)
      GlobalErrorState.tsx    #   That page's block and its own styles, token values copied as literals (the layout's CSS and fonts are not loaded then)
      (auth)/                 #   login, signup: plain layout with the brand lockup, no shell (UI-B1, S1-B20)
      (public)/apply/[token]/ #   Public application page (Spec 3): plain layout, no shell
      (recruiter)/            #   Dashboard, role, candidates, details, History, evaluation
        layout.tsx            #     The session check (plain, no shell), then the app shell around every page (UI-B1, D-71)
        error.tsx             #     "Something went wrong" for a recruiter page that throws while it renders, inside the shell, with Go to Roles (UI-AC1, NFR-26)
    features/                 # One folder per feature
      auth/ roles/ applications/ candidates/ evaluations/ history/ compare/
        components/ api.ts types.ts   #   (each feature uses what it needs)
    components/               # Shared UI: dialog (focus trap, Escape), form fields, tables, status labels; from v1.21 the app shell and its context, Page Header, the toast stack, tabs, the score ring
    lib/
      api/                    # The only code that calls FastAPI
      supabase/               # Browser client, used for sign up, log in, log out, and the session only
      constants.ts            # Constants the forms need, same names as the Constants table of specs.md
      dates.ts                # Date display in the viewer's time zone (NFR-2)
      securityHeaders.ts      # The response headers next.config.ts sends on every page; the CSP is enforced, Report-Only in development only (D-96, docs/deployment.md section 4.3)
    styles/                   # Design tokens (tokens.css: a copy of docs/design/tokens/talentlens-tokens.css plus the z-index tokens plus the app-only tokens) and shared motion classes (motion.css), D-43, D-64
  package.json, tsconfig.json, next.config.ts
```

**Rules:**

| Rule | Behavior |
|---|---|
| Direction of imports | Shared code (`components/`, `lib/`) → features → `app/`. A feature never imports another feature. The pages in `app/` put features together. For example, the History version page owns the list of selected candidates and hands their ids to the comparison popup from `features/compare` (Spec 7). A lint rule that enforces this is added when the second feature lands |
| Thin pages | A page reads its route parameters and renders feature components. It holds no business rules |
| One API layer | `lib/api/` adds the session token to each recruiter-side request, sends the request to FastAPI, and turns error answers into the messages of the specs. When the answer is "not authenticated", it renews the session once and repeats the request once; if that fails, it sends the user to login with the "Your session expired" notice and the page to return to (S1-B4, S1-E1, S1-E12). A separate function without a token is used for the public application page (S1-B5) |
| Not found | A "not found" answer from the backend shows the Not found page, the same for a missing resource and one owned by someone else (S1-B6, S1-E8) |
| No technical text | No stack trace, provider message, or internal id reaches the screen. Unexpected errors show the generic message with a retry option (NFR-26) |
| Public configuration only | The only environment values in the browser are the backend address and Supabase's public URL and public key. These are public by design. No secret is ever in `frontend/` (Section 1) |
| English only | All screen text is written in English in the code. No translation library and no right-to-left layout (D-28) |
| Text, never HTML | CV text and AI text are rendered as plain text, never as HTML (S4-B4) |
| URL as state | Filters, sort order, and page of the lists are kept in the URL (S4-B18, S6-B9). The open tab of Candidate details is `?tab=` (`evaluation`, `cv`, `evaluations`, `candidate`); a missing or unknown value shows Evaluation and is not rewritten. Choosing a tab replaces the address instead of adding a history entry, so Back leaves the page and a return opens the same tab (S4-B30, D-63) |
| App shell | Every recruiter page renders inside `components/AppShell` (header, sidebar, drawer), through `(recruiter)/layout.tsx`. Log in, Sign up, the public page, and the session check render without it (UI-B1, D-71). See "Shared interface" below |
| Not found page (v1.24, CR-14) | Next.js renders the root `app/not-found.tsx` inside the root layout only, not inside `(recruiter)/layout.tsx`. So `app/NotFoundPage.tsx` decides by the address: an address that is `/roles` or starts with `/roles/` (every recruiter page lives there, Section 11) gets the session check and the app shell around "Page not found", with no sidebar item marked (UI-B1, UI-B5); any other address (a mistyped public link, for example) gets it with no shell and no session check, so a candidate is never sent to Log in. The shell has its own `main` landmark; without the shell the page adds one. Not found states inside a page (Role not found, Candidate not found, Version not found) are unchanged. An exception thrown while a page renders shows "Something went wrong" with Try again (Next.js `retry`) (`System Pages.dc.html`, NFR-26): `app/(recruiter)/error.tsx` sits inside `(recruiter)/layout.tsx`, so recruiter pages keep the shell, and adds Go to Roles; `app/error.tsx` covers every other page, with no shell and Try again only (UI-AC1, D-88). An exception in the root layout itself shows `app/global-error.tsx`, which renders its own `html` and `body` with the same page-level block, Try again only, and its own styles (`app/GlobalErrorState.tsx`: the token values as literals, system fonts), because the layout's token file, fonts, and CSS modules are not loaded then (v1.30, D-88). None shows the error |
| Shell state | The only browser-storage value besides the session: `talentlens.sidebar`, `expanded` or `collapsed`, per browser, read once on load and written when the desktop sidebar is pinned open or closed. Reads and writes are wrapped so a blocked storage falls back to expanded (UI-B4, NFR-14) |
| Toasts | One toast stack in the shell, fed through a context; no page draws its own toast (UI-B8, UI-B9, D-70) |
| Page titles | Every page and state renders exactly one h1 through `components/PageHeader`, or a visually hidden busy h1 while loading (UI-B10, D-73) |
| Motion | Only `transform` and `opacity` animate, through the motion tokens and constants (NFR-28). The ring fill and the score count-up use `--tl-ease-ring`; no other movement uses it (D-65 Amendment 2). The named exceptions each live in one file: the ring fill in `components/ScoreRing`, the content offset in `components/AppShell`, the filter container's height in `components/FilterPanel`, the Details height of a comparison card in the `features/compare` CSS module (see "Shared interface"), and `select-open` in `components/Select` (D-86). The score count-up is a text change, not an animation (v1.22) |
| Refresh | The candidate list re-reads its page while it is open in a visible tab: every `STATUS_REFRESH_INTERVAL_SECONDS` while a candidate on the page is `processing`, otherwise every `LIST_REFRESH_INTERVAL_SECONDS`, one timer at a time, and once at once when the tab becomes visible or the window gets focus (S4-B6, S4-B19, S4-B27, D-56). The details page re-reads its candidate every `STATUS_REFRESH_INTERVAL_SECONDS` while it is `processing` |
| Accessibility | One shared dialog component is used for confirmations and the comparison popup: it traps focus, closes with Escape, and returns focus to what opened it (NFR-22). Every input has a visible label (NFR-23) |
| Deployment | Vercel builds the project from the `frontend/` folder (Section 2) |

**Session and page protection.** The signed-in session lives in the browser (Supabase's client keeps it; NFR-14 allows browser storage for the signed-in session and the one sidebar value only). The recruiter pages check for a session on load and send a logged-out visitor to login, then back to the page after login (S1-AC7). This check is for user experience only: the real protection is the backend, which rejects any request without a valid token and filters every query by owner (Section 4). The recruiter pages therefore load their data from the browser, not on the server.

**Limits and known gaps:**

- **Token in the browser.** A script that runs on the page could read the session. This is reduced by rendering all text as plain text, adding no third-party scripts (NFR-14), and a content security policy, enforced in production since D-96 (`docs/deployment.md` section 4.3). Known limit: the policy keeps `'unsafe-inline'` in `script-src`, so it does not stop an injected inline script (a nonce-based policy is in the backlog).
- **Page flash.** Because the session check runs in the browser, a logged-out visitor may see a loading state for a moment before being sent to login. No data is shown.
- **Constants copied.** The forms need limits such as the maximum lengths, so `lib/constants.ts` repeats some values of the Constants table. The backend is the authority and validates everything again (Spec 2: "All rules are enforced on the backend as well"); a mismatch only causes an extra error message.

**Data loading (D-49):** plain `useEffect` loaders through the feature's `api.ts` and `lib/api`, no data library. Forms use plain React state, and tests use Vitest, React Testing Library, and jsdom (D-45).

**Design values without a token (Spec 2).** The screen designs use a few values that are not in `docs/design/tokens/`. Three were added to the app's token file only (`src/styles/tokens.css`), because the design token file is regenerated by Claude Design and is not edited by hand: `--tl-width-dialog` (480px, dialog maximum width), `--tl-width-toast` (360px, toast maximum width), and `--tl-focus-halo-error` (`0 0 0 3px var(--tl-error-tint)`, the halo of a focused field in the error state). The others use the nearest existing token or follow the Roles dashboard: the 20px mobile page margin is `--tl-space-2` (16px); the 2px radius of the counter bar and the 1px borders and rules are the same literals the dashboard already uses; the switch thumb is sized from `--tl-space-2`; the 9em label column of the criteria card is `--tl-space-12` plus `--tl-space-5` (136px; `--tl-space-12` alone wrapped "Minimum experience" onto two lines).

**Design values without a token (Spec 3).** The public application page added four app-only tokens to `src/styles/tokens.css` (owner decision, Day 10): `--tl-width-measure` (27em, the reading measure of the role description), `--tl-page-margin-sm` (20px, then the page side margin below 600px; since the Day 18 rebuild the public page uses the gutter tokens and only the comparison still uses it, see the Day 22 list in `docs/backlog.md`), `--tl-checkbox-size` (18px) and `--tl-checkbox-border` (1.5px) for the consent checkbox. Since the Day 18 rebuild (Stage B step 12), Submit and Try again use the shared `components/Button.tsx` with `hasTabletTouchTarget` (the 48px touch target from tablet down); Submit also uses `isLocked` while the role information cannot be loaded (S3-B13). The Choose PDF and Remove pills, the inputs, and the field messages are still local to the page (Day 22 list). (Corrected in v1.23; before: "The page's own buttons are styled in its CSS module rather than with `components/Button.tsx`, because the design gives them the 48px touch target from 959px down, while `Button` switches at 599px.") The success check and the checkbox mark fade in (opacity) instead of the design's scale from 0.6, which is not a token. All requests of the page go through `lib/api/publicRequest.ts`: straight to FastAPI, with no session and no cookies.

**Design values without a token (Spec 4).** The candidate screens added five app-only tokens to `src/styles/tokens.css`: `--tl-height-viewer` (680px) and `--tl-height-viewer-md` (600px), the CV viewer and extracted text panel on desktop and tablet; `--tl-height-text-sm` (360px), the extracted text on mobile before it scrolls; `--tl-size-pulse-dot` (7px) and `--tl-dur-pulse` (1600ms), the dot of the Processing status and its beat (a `tl-pulse` keyframe in `motion.css`, opacity and scale only). The other design values use token sums: the 44px table header and tab bar (`--tl-space-5` + `--tl-space-0_5`), the 72px table row (`--tl-space-8` + `--tl-space-1`), the 20px "AI estimate" tag (`--tl-space-2` + `--tl-space-0_5`), the 160px and 120px placeholders (`--tl-space-12` + `--tl-space-8` or `--tl-space-3`); the 24px fit pill is `--tl-space-3`, the 13px status icons are 14px as in the existing status label, the 560px mock PDF page is `--tl-width-form`, and the 420px File unavailable panel is half the viewer height. `components/Button` gained two variants from the design (`dangerOutline` for Delete candidate, `accentOutline` for Open PDF) and an option for the 48px touch target from tablet down (`hasTabletTouchTarget`), and `components/StatusLabel` an error tone (Failed) and a pulsing dot (Processing). The candidate screens know their layout in code (`useScreenLayout`, the 600px and 960px breakpoints), because mobile must not load the embedded viewer at all (S4-B25). Every CV action asks for a new signed link; "Open in new tab" opens a blank tab during the click and points it at the link when it arrives, so Safari and Firefox do not block it. When the details page opens it asks for one view link in every layout, which also tells a mobile page whether the file is missing (S4-B26). A viewer that is shown again (for example after the screen passed through the mobile layout) asks for a new view link when its link is older than `CV_LINK_EXPIRY_MINUTES`, measured on the browser's clock from when the link arrived, never from the server's expiry time, so a computer clock that is off cannot cause a loop of requests (S4-B24). The details address carries the list's filters, sort, and page, so the way back and the page after a delete keep them; no browser storage is used for them (NFR-14 allows only the session and the sidebar state, v1.21).

**Design values without a token (Spec 6).** No token was added. The 280px version select is half of `--tl-width-form`; the 11em date column of the Evaluations section is `--tl-space-12` + `--tl-space-10` (176px) and its 6em marker column `--tl-space-12`; its 56px desktop row is `--tl-space-6` + `--tl-space-1`; the 72px version row is `--tl-space-8` + `--tl-space-1`, as the Spec 4 table row; the 52px and 64px checkbox columns are `--tl-space-6` and `--tl-space-8`, the 18px checkbox `--tl-checkbox-size`; the 6px underline offset of the evaluation page's name link is `--tl-space-0_5`; the 6px gap and 13px icon of the Current and Latest markers are `--tl-space-0_5` and 14px, as the fit label; the 2px top margin of the "Newer evaluation exists" note is left out.

**Shared list code (Spec 6).** The candidate list (screen 9) and a version's candidate list (screen 13) share the filter bar (`components/FilterPanel.tsx`, without the status select on screen 13, S6-B7), the footer (`components/Pagination.tsx`), the row and card styles (`components/CandidateTable.module.css`, with the "AI estimate" tag; the candidate list adds only its row-wide name link and its mobile card in `CandidateRows.module.css`, and a version's list its checkbox and card in `VersionDetails.module.css`, v1.28), the list address and its rules (`lib/listQuery.ts`, which can ignore a status, S6-B17), the counts (`lib/countText.ts`), the layout hook (`lib/useScreenLayout.ts`), the state blocks of their empty, no-results, and load-error states (`components/StateBlock.tsx`, D-87), and the load states of their hooks (`LoadState` of `lib/useLoader.ts`; each list keeps its own loader for its address and its page correction, and the candidate list for its refresh, v1.29). The criteria list (`components/CriteriaList.tsx`) was shared by the role page and the version page; since the Day 18 rebuild only Version details uses it (two columns, D-81), and the role page draws its own criteria (corrected in v1.23). The Filters button (`components/FiltersButton.tsx`) is shared by the candidate list's count row (`features/candidates/components/list/ListHeader.tsx`) and a version's candidate list (`VersionCandidates.tsx`). The role page, Edit role, the candidate list, History, and Version details share one Role not found, and Candidate details uses the Candidate not found of the same file (`components/NotFoundStates.tsx`, v1.27, D-87). The history feature reaches the candidate details page through a second slot of the page, given by the route, as the evaluation panel does. A version's candidate list is read when its address changes and on Try again only: Spec 6 asks for no automatic refresh.

### Shared interface (v1.21)

**App shell (D-71, UI-B1 to UI-B7).** `(recruiter)/layout.tsx` runs the session check with no shell, then loads the user's roles through `features/roles/api.ts` and, when the address names a role, that role's versions through `features/history/api.ts`. It passes both, with the current page, to `components/AppShell`, which only draws: the header (lens, "TalentLens", account menu), the sidebar (UI-B2), and on tablet and phone the drawer with its scrim. Data enters the shell from the route layout because a feature never imports another feature and shared code never imports a feature (rules above).
- **Keeping it current.** `components/AppShell` provides a small shell context with `refresh()`. A page that changes what the sidebar shows (create, edit, pause or turn on, regenerate, delete a role; a save that makes a new version; a candidate deleted, which changes the Full mark) calls `refresh()` after its own request succeeds, and the layout reloads the roles and versions. This is the small shared hook that D-49 allows; there is no data library and no shared cache. The dashboard therefore asks for the roles list twice when it opens, once for the shell and once for the page (accepted for V1).
- **Loading and errors.** While the roles load, the sidebar shows skeleton rows; when they cannot be loaded, "Roles couldn’t be loaded" with Try again, which reloads only the sidebar. The page itself is not blocked (UI-B2).
- **State (UI-B4).** The desktop expanded or collapsed choice is the one value `talentlens.sidebar` (Frontend rules). Tablet and phone always start with the drawer closed.
- **Peek (UI-B3).** Timers of `SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS` and `SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS` from `lib/constants.ts`, pointer events of type mouse only, so a touch never opens a peek.
- **Current place (UI-B5).** The shell computes the `aria-current` item and value from the route segments and the `?tab=` value, in one function with a unit test per row of UI-B5.
- **Content offset (UI-B7, NFR-28).** The content area's left offset follows the sidebar width with a transition of `margin-left` over `--tl-dur-tab` (v1.24, CR-17, as `AppShell.module.css` does; before: `left`), turned off under reduced motion; this is one of the named motion exceptions (NFR-28) and lives only in the AppShell CSS module. An open dialog raises the content above the shell, so the backdrop dims the header and the sidebar (as in the design's App Shell).
- **Sizes.** The shell uses the app-only tokens `--tl-shell-width` (264px), `--tl-shell-rail` (72px), `--tl-shell-inset` (12px, from the left), `--tl-shell-gap` (16px, under the header), and `--tl-shell-bottom` (20px), and the design token `--tl-topbar` (56px) for the header. The design's inline variables `--tl-shell-left` and `--tl-shell-top` are values the shell sets at run time for its children (for example, the toast stack centres itself on the viewport with them); they are not tokens.

**Toasts (D-70, UI-B8, UI-B9).** A toast context in `components/` holds the list; any page or feature calls `showToast({ kind, title, body })`. The stack is drawn once by the shell: at the top centre of the viewport on desktop, at the bottom of the content on tablet and phone, lifted above a floating action bar (`data-float-bar`) when the page has one. It keeps at most `MAX_VISIBLE_TOASTS`; a newer one makes the oldest leave. Each toast enters over `TOAST_ENTER_MILLISECONDS` and lives `TOAST_LIFETIME_SECONDS`, both from `lib/constants.ts`; the progress bar's `scaleX` transition duration is set from `TOAST_LIFETIME_SECONDS` in code, never from the token `--tl-dur-toast`, which only documents the design. Hover or focus inside a toast stores the remaining time and stops the bar; leaving starts both again. Every toast has "Dismiss notification". Error toasts use `role="alert"`, the others `role="status"` in a polite live region. The existing `components/Toast.tsx` is replaced by this stack.

**Page Header (D-73, UI-B10).** `components/PageHeader` renders the page's one h1 in `--tl-font-title` at the `--tl-title-*` sizes, in three variants: `title`, `context` (a muted line with the role title above the h1), and `back` (a back link and the context above the h1). Loading states render a visually hidden busy h1 ("Loading candidate", "Loading evaluation", and similar) beside the skeleton, so each state has exactly one h1. A test per screen checks one h1 in each state.
- **Slots (v1.23).** `actions` holds buttons beside the title; `meta` is a line under the h1 inside the title block, which wraps with the title so the actions never overlap it (the role page's status and created date, Candidate details, the evaluation page's marker and version link); `titleHref` makes the whole title a link inside the h1 in the title's own look (the evaluation page's candidate name, S6-B12).
- **Not on the public page (v1.23).** The public application page does not use `PageHeader`: its h1 is the role title in its own layout beside the form card, and its states (closed, success) are state cards with their own h1 (D-82). It uses only the `LoadingTitle` export for the hidden busy h1 of its loading state.

**State blocks (D-87, v1.27).** Every Not found, load error, empty, and no-results state of a recruiter page is `components/StateBlock.tsx` (the "State blocks" section of `docs/design/TalentLens Design System.dc.html`). Its `level` prop sets the heading, the button, and the size:
- **page**: the block replaces the page (Not found; the page couldn’t be loaded). h1, the page-title style (UI-B10), Primary button, at most `--tl-state-width`, centred, padding `--tl-state-pad`.
- **area**: the Page Header stays (a list or area load error, empty, no results). h2, ink, Fira Sans, 30 px; Primary button; the same width and padding.
- **section**: inside a section with other content (Version details candidates). h3 at `--tl-state-title-section`; Secondary button; full width of the section, padding `--tl-state-pad-section`.
- **Rules.** The one action is a prop (`action`: label, icon, address or handler); its variant follows the level, and a block passes `variant: "secondary"` when the same action is already visible next to it (the candidate list's No candidates match: Clear filters is in the filter row). Icon and tone follow the design: map-pin-off orange for Page not found only, search-x orange for not found, triangle-alert red for errors, inbox grey for empty, search-x grey for no results, always in the 48 px rounded-square tile. "Try again", never "Retry" (a source test, `components/tryAgainWording.test.ts`). The sentence is balanced at `--tl-state-measure`; the button label is `--tl-state-btn-size`. The same values at every width; only the button goes full width on phone. `isAlert` keeps `role="alert"` on error blocks, unchanged (the Narrator pass decides, see the backlog).
- **Other uses.** `headingLevel` changes only the tag and `isFrameless` drops the card, for the comparison dialog's error and Too few left, which sit under the dialog's own h2 and padding. Edit role's load error is an area block under the page's hidden h1 "Edit role".
- **Kept outside it (design exceptions).** The public page's Closed and success cards (D-82) and its role information error, the Roles dashboard's first-run empty state, and the inline rows: the Evaluations tab error, "Could not refresh" on the candidate list, the CV viewer states and the CV action error, the evaluation panel's start error, and the sidebar's "Roles couldn’t be loaded".
- **Tokens.** The eight `--tl-state-*` tokens are copied from the design file into `tokens.css` (`tokens.test.ts` compares them). The section h3's 28 px line height has no token of its own; it uses `--tl-body-lg-lh` (28 px).

**Tabs (D-63, S4-B30).** `components/Tabs` draws a tab list of equal columns with the tab keyboard pattern (arrow keys, Home, End) and the selected pill. Candidate details reads `?tab=` with one function that returns `evaluation` for a missing or unknown value, and writes it with a replace (Frontend rules). The CV tab keeps the D-53 viewer, its signed links, and the mobile file card unchanged (Section 6); only its place on the page changes.
- **Kept panels (v1.23).** `Tabs` takes an optional `keptPanels` map: a panel listed there is mounted the first time its tab is opened and then stays mounted, hidden, when another tab is chosen. Candidate details keeps the CV and Evaluations panels, so the PDF viewer does not ask for a new link and reload, and the Evaluations list does not flash a skeleton, on every switch. The other panels mount on each showing.
- **When the Evaluations list is read (v1.23).** The Evaluations tab (`features/history/components/evaluations/CandidateEvaluations.tsx`) reads the candidate's evaluations when it is first shown; each later showing of the tab reads it again silently (no skeleton, no announcement); and while the tab is shown it reads again when the time of the latest evaluation on the details page changes (a re-evaluation finished, or the first evaluation arrived). It has no timer of its own: the details page's refresh while the candidate is `processing` (Frontend rules, "Refresh") is what changes that time.

**Filter panel (D-74, S4-B32, S6-B21).** The collapse lives inside the shared `components/FilterPanel.tsx`, so the candidate list (screen 9) and a version's list (screen 13) get it together. The panel starts closed, opens when the address holds an invalid value, shows "Filters · N" with the number of applied filters from `lib/listQuery.ts`, keeps "Clear filters" next to the button while closed, and opens its height as `grid-template-rows` over `--tl-dur-panel` and closes it over `--tl-dur-panel-exit`, with an opacity fade and a short slide; the height change is a named motion exception that lives only in the FilterPanel CSS module, and is instant under reduced motion (reworded in v1.22, D-74 amendment; before: "fades in over `FILTER_PANEL_FADE_MILLISECONDS` with no height animation").
- **Collapsible only (v1.23).** `FilterPanel` has no always-open mode: `isOpen` is a required prop, and the page that renders it owns the open state and the shared `components/FiltersButton.tsx` (with `aria-expanded`, `aria-controls`, and "Filters · N"). A closed panel is `inert` and hidden from screen readers. Apply leaves the panel open and keeps focus on Apply, also when the new address renders the panel again (D-79). The open, Apply-focus, and Clear-focus logic is written twice, in the candidate list and in a version's candidate list (Day 22 list in `docs/backlog.md`).

**Score ring (D-65, S5-B25, S5-B26, v1.22).** `components/ScoreRing` draws one SVG circle whose `stroke-dashoffset` animates from empty to the score over `--tl-dur-ring` (2400ms) with the ring-only easing `--tl-ease-ring` (`cubic-bezier(0.33, 1, 0.68, 1)`); every other movement keeps `--tl-ease-out`. This named motion exception lives only in this component's CSS module (v1.23, D-65 Amendment 2; before: 900ms with `--tl-ease-out`).
- **Sizes (v1.23).** A `size` prop: `default` (`--tl-ring-size` 120px from 600px, `--tl-ring-size-sm` 104px below, with "/ 100" under the number; Candidate details and the evaluation page), `small` (`--tl-ring-size-xs` 52px, the number only; a comparison card), and `extraSmall` (`--tl-ring-size-xxs` 44px, the number only; a score strip item). The small sizes draw a thicker stroke with the same fill.
- **Tone.** The ring takes a `fit` prop (`strong`, `possible`, `weak`) and picks the `--tl-score-{tone}-arc`, `-track`, and `-text` tokens from it. The fit label comes from the backend in every place the ring is shown (the details and evaluation-page `Evaluation`, and `ComparisonColumn`), so the browser holds no score thresholds. The score chip of Candidate details and the `FitLabel` pill take the same tones through `--tl-fit-*`.
- **Name and count-up.** The ring is one image named "Score {n} out of 100, {fit label}", with 100 from `MAX_SCORE`, final from the first render. The number inside is hidden from screen readers and counts up from 0 in a small hook driven by `requestAnimationFrame`: each frame shows the score times the eased elapsed fraction, with the duration and the easing curve read from `--tl-dur-ring` and `--tl-ease-ring` on the page (`components/useCountUp.ts`, with the parsers and the cubic-bezier function in `lib/motionTiming.ts`), so no timing is copied into code; if they cannot be read, the final number is shown.
- **Minifier finding (v1.23).** The production build's CSS minifier (Lightning CSS) rewrites the token values, so Chrome's `getComputedStyle` returns "2.4s" (".9s" for the earlier 900ms) and "cubic-bezier(.33, 1, .68, 1)", not the "2400ms" and "cubic-bezier(0.33, 1, 0.68, 1)" written in `tokens.css`; checked on the built CSS on 2026-11-07. A parser that reads only the written form fails on these values, and the count-up then shows the final number at once, while the tests, which load no CSS, still pass. The parsers now accept any CSS number form (milliseconds or seconds, a leading dot, spaces, upper case, exponent form) and the standard curve keywords a minifier may write (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`), and refuse x values outside 0 to 1 as CSS does. When a token cannot be read, the development server logs a console warning naming the token and its raw value; production and the tests stay quiet. `lib/motionTiming.test.ts` and `ScoreRing.test.tsx` cover the browser's forms. A check in the built app (`npm run build`, then the page in a browser) is the only proof that the tokens arrive; jsdom cannot show it. Tabular figures keep the width still. Under reduced motion, or when the fill does not play, the final number is shown at once. A hidden tab pauses the frames but not the CSS animation, so the first frame after the tab returns shows the final number with the full arc. Tests use fake timers for the frames and the clock.
- **Played record.** On the details page and the evaluation page the fill and the count-up play once per evaluation: a module-level set in memory records what has played during the page load, so a tab switch does not replay it and a reload does (not browser storage, NFR-14). The details page and the evaluation page key it by the evaluation time, which their `Evaluation` carries in place of an id. The comparison does not use the record: it passes a replay flag and a delay of the column's index times `--tl-stagger`, so the rings play every time the popup opens (S7-B24).
- Candidate details, the evaluation page, the comparison cards, and the comparison's score strip use it.

**Comparison dialog (D-78, S7-B19 to S7-B24, v1.22).** `features/compare` orders the columns of the answer by score for display, with a stable sort so equal scores keep the selection order, and works out the top cards (none when every score is equal) in one small module with unit tests (`ordering.ts`). The gap subject chip comes from a display-only function (`gapParts.ts`) using `GAP_SUBJECT_MAX_LENGTH` and the ": " rule. The cards show Experience, Gaps, Strengths (`COMPARE_STRENGTHS_VISIBLE`), and Details; Details collapses as `grid-template-rows` like the filter panel. On tablet and phone `ScoreStrip.tsx` shows the ordered rings and scrolls to a card when one is chosen, replacing the phone candidate buttons. The role's minimum years are not in the comparison answer: the version page already has them (`VersionSelectionContext.version.minimumYears`), and versions never change, so `VersionDetailsWithComparison.tsx` passes them to `ComparisonControls` and on to the dialog. No backend or schema change.

### Fonts and tokens (v1.21)

**Fonts (D-64, D-73).** Fira Sans 400 and 600 load through `next/font/google`, as Cormorant Garamond and Source Sans 3 did before (they are removed). Bricolage Grotesque 600 is used for h1 only (`--tl-font-title`). How it is loaded is left to the build step, as D-73 says:

| Option | What it costs |
|---|---|
| `next/font/google` | Nothing in the repository; the build downloads the font, so a build needs the network. Served by the app like Fira Sans, so the browser makes no request to Google |
| `next/font/local` with the design's file (`docs/design/tokens/fonts/bricolage-grotesque-600-latin.woff2`, copied into `frontend/`) | A binary file in the repository, kept in line with the design by hand, with the font's licence kept beside it (**To verify** which licence file goes with it); no network at build; exactly the Latin subset the design was checked with |

**Token file.** `src/styles/tokens.css` is a copy of `docs/design/tokens/talentlens-tokens.css` ("Peach & Orange", v3.x), plus the z-index tokens, plus the app-only tokens. The design file is regenerated by Claude Design and is not edited by hand (D-43, D-64).
- **Stale design-file texts (v1.23, not edited here).** `docs/design/SKILL.md` tells agents to read `docs/design/readme.md` and the token file first, and both are partly out of date: the header comment of `talentlens-tokens.css` still says "v3.1" although its values go up to v3.8 (the score tones, `--tl-dur-ring` 2400ms, `--tl-ease-ring`); `readme.md` is titled "(v3.1)", its index has no Page Header board, its Type section names Fira Sans 600 for headings and no title font (the h1 is Bricolage Grotesque, D-73), its Logo section says there is no mark (the lens lockup exists, D-77), and its "Intentional additions" gives `--tl-border-control` as #958C7D while the token file and the readme's own "Borders and shadows" say #8A8378. These files belong to Claude Design and must be regenerated there (see `docs/backlog.md`); until then the token file's values, D-73, and D-77 win over the readme's text.
- **New token groups in the design file:** the page and card colours (`--tl-canvas`, `--tl-card-edge`, `--tl-seg-track`, `--tl-band`, `--tl-ai-card`), `--tl-ink-warm` for score and years numbers, the accent pair (`--tl-accent`, `--tl-accent-graphic`) with `--tl-accent-track`, the success group (`--tl-success`, `--tl-success-hover`, `--tl-success-tint`) and `--tl-marker-neutral`; the title font and sizes (`--tl-font-title`, `--tl-title-size-*`, `--tl-title-lh-*`); the gutters (`--tl-gutter-lg/md/sm`); the widths `--tl-width-form-lg`, `--tl-width-dialog`, `--tl-width-dialog-wide`, `--tl-width-toast`; `--tl-radius-card`, `--tl-shadow-card`, `--tl-shadow-pill`; the durations `--tl-dur-toast` (documentation only, see Toasts), `--tl-dur-brand`, `--tl-dur-ring`, `--tl-dur-tab`, `--tl-dur-pulse`. The serif alias `--tl-font-serif` is retired.
- **App-only tokens.** The second `:root` block of `src/styles/tokens.css` holds every value the design file does not carry. The full list (v1.23; the file is the source, this list is checked against it on 2026-11-07):
  - Spec 2 screens: `--tl-focus-halo-error` (`0 0 0 3px var(--tl-error-tint)`).
  - Spec 3 public page: `--tl-width-measure` (27em), `--tl-page-margin-sm` (20px, now used by the comparison only), `--tl-checkbox-size` (18px), `--tl-checkbox-border` (1.5px).
  - Spec 4 candidate screens: `--tl-height-viewer` (680px), `--tl-height-viewer-md` (600px), `--tl-height-text-sm` (360px), `--tl-size-pulse-dot` (7px).
  - Spec 5 evaluation panel: `--tl-width-reason` (36ch, the reason under a disabled Re-evaluate on desktop and tablet, owner decision 2026-10-24).
  - Score ring motion: `--tl-ease-ring` (`cubic-bezier(0.33, 1, 0.68, 1)`, the ring fill and the count-up only, D-65 Amendment 2). The design file carries the same value from tokens v3.8; the app copy still keeps it in this block, and `--tl-dur-ring` (2400ms) in the design-copy block.
  - Skeleton: `--tl-dur-shimmer` (1400ms, the shimmer in `motion.css`; the regenerated design file dropped it).
  - D-45, kept app-only by D-64: `--tl-control-h` (40px), `--tl-control-h-lg` (48px), `--tl-dur-spin` (900ms).
  - App shell (D-71): `--tl-shell-width` (264px), `--tl-shell-rail` (72px), `--tl-shell-inset` (12px), `--tl-shell-gap` (16px), `--tl-shell-bottom` (20px), `--tl-shell-row-version` (34px), `--tl-shell-badge` (18px), `--tl-shell-corner` (26px), `--tl-shell-drawer-phone` (300px), `--tl-width-menu` (264px).
  - Shared components (Stage B step 2): `--tl-space-0_75` (6px), `--tl-space-1_25` (10px), `--tl-space-1_75` (14px), `--tl-control-h-md` (44px), `--tl-button-pad-x` (18px), `--tl-label-h` (26px), `--tl-label-h-sm` (22px), `--tl-chip-remove-w` (28px), `--tl-toast-icon` (28px), `--tl-ring-size` (120px), `--tl-ring-size-sm` (104px), `--tl-ring-number` (38px), `--tl-ring-number-sm` (34px), `--tl-ring-number-track` (-0.03em), `--tl-ring-unit-track` (0.04em), `--tl-tab-pill-max` (168px), `--tl-title-track` (-0.02em).
  - Brand lockup (D-77): `--tl-lens-size` (24px), `--tl-brand-size` (19px), `--tl-brand-lh` (26px), `--tl-brand-track` (-0.02em), `--tl-brand-shift` (16px), `--tl-brand-shift-sm` (12px).
  - Roles dashboard: `--tl-space-0_25` (2px), `--tl-space-0_375` (3px), `--tl-space-2_25` (18px), `--tl-space-2_5` (20px), `--tl-space-3_5` (28px), `--tl-space-4_5` (36px), `--tl-space-7` (56px), `--tl-radius-tile` (12px), `--tl-stat-number-size` (32px), `--tl-stat-number-lh` (36px), `--tl-stat-number-size-sm` (24px), `--tl-stat-number-lh-sm` (28px), `--tl-monogram-size` (14px), `--tl-monogram-track` (0.02em), `--tl-row-title-lh` (22px), `--tl-row-min-h` (76px), `--tl-row-edge-rest` (0.4), `--tl-press-scale-icon` (0.94), `--tl-press-scale-chip` (0.96), `--tl-roles-columns` and `--tl-roles-columns-md` (the role row column templates).
  - Create and Edit role: `--tl-width-form-panel` (340px), `--tl-stepper-input-w` (84px), `--tl-input-size-sm` (16px).
  - Collapsible containers: `--tl-dur-panel` (360ms) and `--tl-dur-panel-exit` (300ms), the height of the filter container and of a comparison card's Details opening and closing (D-74 amendment, D-78); they replace the removed `FILTER_PANEL_FADE_MILLISECONDS` (v1.22).
  - Comparison cards and score strip (D-78): `--tl-ring-size-xs` (52px), `--tl-ring-number-xs` (17px), `--tl-ring-size-xxs` (44px), `--tl-ring-number-xxs` (15px), `--tl-compare-label-w` (112px, the row-label column on desktop and the label beside a row on tablet), `--tl-compare-card-min` (200px, the narrowest card on desktop). `--tl-ring-unit-xs` was removed during the build and is no longer in the file; the small rings show the number only, with no "/ 100".
  - Select (D-86, `Select.dc.html` v3.9): `--tl-select-max-w` (360px, the panel's widest size; the design writes it as a literal). The `--tl-select-*` tokens themselves come from the design file.
  - Z-index: `--tl-z-sticky` to `--tl-z-dialog` (see "Z-index order" below).
  - No longer app-only, because the design file now has them: `--tl-width-dialog`, `--tl-width-toast`, `--tl-dur-pulse`.
- **Design tokens v3.7 (v1.22, D-64 amendment).** The design file adds the score tones `--tl-score-{strong,possible,weak}-{arc,track,text}` and `--tl-paused-fg`, and points `--tl-fit-*` at the score tones. The app copy repeats them as every other design token (`tokens.test.ts`). The Paused status label, its dashboard card, the sidebar's Paused bars, and the Paused toast use `--tl-paused-fg` instead of `--tl-fit-weak-fg`, so Paused stays grey while Weak turns red. A contrast test (`src/styles/contrast.test.ts`) reads `tokens.css`, follows `var()` references, and checks the WCAG ratios of the tone, fit-label, and Paused pairs: text at least 4.5:1, arcs and icons at least 3:1 (NFR-24). The comparison's new sizes without a design token (the card and strip rings and their numbers, the row-label column, the narrowest card) are in the app-only list above (v1.23).
- **Not used by the app:** `--tl-sidebar` (216px) from the design file; the shell uses `--tl-shell-width` and `--tl-shell-rail`.
- **Widths.** Recruiter pages have no maximum content width, only the gutters (UI-B11). `--tl-width-content` (1200px) is used by the public application page on desktop only (D-72).

**Z-index order (UI-B8).** From bottom to top: page content, `--tl-z-sticky` (10), `--tl-z-toast` (20), `--tl-z-shell` (30, header and sidebar), `--tl-z-drawer-scrim` (40), `--tl-z-drawer` (50), `--tl-z-dropdown` (100, the account menu and selects), `--tl-z-overlay` (200, a dialog's backdrop), `--tl-z-dialog` (210). `--tl-z-toast` moves from 300 to 20 so a toast stays under the sidebar, the drawer, and a dialog's backdrop (D-70); `--tl-z-shell`, `--tl-z-drawer-scrim`, and `--tl-z-drawer` are new.

**Serves:** S1-B4 to S1-B6, S1-E1, S1-E8, S1-E12, S1-AC7, S3-B9, S4-B4, S4-B6, S4-B18, S4-B19, S4-B30, S4-B32, S5-B25, S6-B9, S6-B21, S7-B12, UI-B1 to UI-B11, NFR-14, NFR-21 to NFR-24, NFR-26, NFR-28, D-28.

---

## 11. Screens and routes

These are all the screens of V1, taken from the specs. A screen is a page the user can open, or a dialog on top of a page. Behavior and every state of each screen are defined in the spec named in the table (its "UI states" table). The routes are **proposed**: the specs fix behavior, not addresses, and the route groups match the frontend structure in Section 10.

**Public and sign-in screens**

| # | Screen | Route | Who | Spec | What it shows |
|---|---|---|---|---|---|
| 1 | Log in | `/login` | Anyone signed out | 1 | Email and password form. A signed-in user is sent to the dashboard (S1-B7) |
| 2 | Sign up | `/signup` | Anyone signed out | 1 | Full name, email, and password form, with the brand lockup (S1-B16, S1-B20) |
| 3 | Public application page | `/apply/[token]` | Any visitor, no account | 3 | Role title and description, the form (name, email, PDF CV, consent), the confirmation after sending. States: loading, closed page, field and file errors, rate limited |
| 4 | Closed page | same address as 3 | Any visitor | 3 | One generic message for every link that cannot accept applications. No role title |

**Recruiter screens** (all need a session, S1-B5)

| # | Screen | Route | Spec | What it shows |
|---|---|---|---|---|
| 5 | Dashboard (roles) | `/roles` | 1, 2 | The greeting (S1-B18), four summary cards: Accepting, Paused, Full roles, and Candidates (S2-B19, v1.22), and the user's roles, newest first, each with created date, status (Accepting, Paused, Full), the counter N / max ("N left" when nearly full), and Copy link (S2-B20). Empty state with "Create role"; "Create role" is disabled with the limit text at the roles maximum (S2-B21) |
| 6 | Create role | `/roles/new` | 2 | One page with three sections (Basics, Criteria, Applications) and a step indicator, a side panel on desktop: title, description, criteria editors (required skills, preferred skills, minimum years, custom criteria), maximum applications (S2-B22, S2-B23) |
| 7 | Edit role | `/roles/[roleId]/edit` | 2 | The same page with the current values; Save disabled with "No changes yet" until a change; the edit conflict banner with Reload (S2-B24) |
| 8 | Role page | `/roles/[roleId]` | 2 | Title, description, current criteria and version number, the public link with status and copy button, enable or disable, regenerate link, counter, links to Candidates and History, edit and delete. The Description card is as tall as the Public link card beside it (the collapsed text adds no height to the row, `contain: size`), or `ROLE_DESCRIPTION_STACKED_LINES` lines when stacked; Show more and Show less appear when a ResizeObserver measures that the text is cut off (UI-B14, D-89) |
| 9 | Candidate list | `/roles/[roleId]/candidates` | 4 | Paginated candidates with status, score, fit label, years (AI estimate); filters, sort, total count. Rows in `processing` show progress |
| 10 | Candidate details | `/roles/[roleId]/candidates/[candidateId]?tab=` | 4, 5, 6 | Name, status, Back to candidates, delete, and four tabs (S4-B30): Evaluation (the evaluation area with Re-evaluate, Spec 5); CV (the CV PDF in an embedded viewer with a switch to the extracted text, Open in new tab, Download CV; on mobile a file card with Open PDF, then the extracted text; "File unavailable" when the file is missing); Evaluations (all the candidate's evaluations, Spec 6); Candidate (email, date, consent record) |
| 11 | Evaluation page | `/roles/[roleId]/candidates/[candidateId]/evaluations/[evaluationId]` | 6 | One stored evaluation in full, its metadata and notes, links to the candidate and to the criteria version it used, and "Back to evaluations" to screen 10 with `?tab=evaluations` (S6-B19) |
| 12 | History (versions list) | `/roles/[roleId]/history` | 6 | The role's criteria versions, newest first, one card each with date, "Current" label, and candidate count (S6-B18) |
| 13 | Version details | `/roles/[roleId]/history/[versionNumber]` | 6, 7 | The version's description and criteria (read only), version selector, and the candidates evaluated with it (filters, sort, pagination, selection checkboxes, "N selected", Compare) |
| 14 | Not found page | any | 1 | Shown for a missing resource and for one owned by someone else, identically (S1-B6). On recruiter routes it is inside the app shell, with no sidebar item marked (UI-B1, UI-B5) |

**Dialogs** (on top of a screen, no route of their own)

| Dialog | Opened from | Spec | Purpose |
|---|---|---|---|
| Delete role | Role page (8) | 2 | States what will be deleted and how many candidates |
| Regenerate link | Role page (8) | 2 | Confirms a new public link; the old one stops working at once (S2-B8, S2-B26) (v1.24, CR-17) |
| Discard changes | Create role (6), Edit role (7) | 2 | Leaving the role form with unsaved changes, by Cancel or a shell link; Keep editing has focus first (S2-E21) (v1.24, CR-17) |
| Delete candidate | Candidate details (10) | 4 | Permanent; removes the CV file and all evaluations |
| Comparison popup | Version details (13) | 7 | 2 to 4 candidates side by side for that version |

**Notes**

- A candidate's address contains the role id. The backend checks that the candidate belongs to that role and to the signed-in user; otherwise the answer is the Not found page (S1-B6, S7-AC13).
- The filters, sort order, and page of screens 9 and 13 are kept in the address (S4-B18, S6-B9). A version number in the address that does not exist, or is not a number, gives "Version not found", and a role that is missing or not the user's gives "Role not found" (S6-B23, S6-E9; v1.24, CR-17, before: "the Not found page").
- The comparison popup is not a route, so a reload closes it and clears the selection (S7-B4).
- Screens 5 to 14 are shown inside the app shell; screens 1 to 4 and the session check are not (UI-B1, v1.21). The shell's sidebar replaces breadcrumbs and the old back links (UI-B6).
- The open tab of screen 10 is in the address as `?tab=`, so screen 11 can link back to the Evaluations tab (S4-B30, S6-B19).
- Out of V1 (no screen): password reset, account settings, candidate accounts or status pages, exports, notifications (see `v1-scope.md`).

**Serves:** S1-B3, S1-B5, S1-B7, S1-B16, S2-B1, S2-B19 to S2-B24, S3-B3, S4-B1, S4-B4, S4-B30, S6-B1, S6-B2, S6-B18, S6-B19, S7-B1, UI-B1, UI-B6.

---

## 12. User flows

Four flows cover everything a user does in V1. Each ends at a point described in a spec, so the flows can be walked through as manual test scripts.

### Flow 1: Recruiter, from sign-up to a shared link

```mermaid
flowchart TD
  A["Sign up or log in"] --> B["Dashboard: roles"]
  B --> C["Create role: title, description, criteria, maximum applications"]
  C --> D["Role page: applications start disabled"]
  D --> E["Enable applications and copy the public link"]
  E --> F["Share the link with candidates"]
```

Specs: S1-B3, S2-B2, S2-B6, S2-B7. The role starts closed so the link is never shared before the recruiter has reviewed it (D-20).

### Flow 2: Candidate applies

```mermaid
sequenceDiagram
  actor C as Candidate (browser)
  participant API as FastAPI
  participant ST as Storage
  participant DB as Database
  participant W as Worker (inside FastAPI)
  participant AI as OpenAI

  C->>API: Application: name, email, consent, PDF
  API->>API: Rate limit, honeypot
  API->>DB: Find the role by its token (open and not full?)
  API->>API: Validate fields, PDF checks, English check
  API->>ST: Store the CV
  API->>DB: Lock the role, re-check, create the candidate as processing
  API-->>C: "Application received"
  loop While candidates are waiting
    W->>DB: Claim the oldest processing candidate
    W->>AI: Role version and CV text
    AI-->>W: Structured result
    W->>DB: Store the evaluation, mark the candidate evaluated
  end
```

Specs: S3-B1 to S3-B10, S5-B1. Details: Sections 3, 6, 7, 8, and 9. The candidate gets the confirmation before any AI work starts and never sees the evaluation (D-10, D-13). A closed role, a rejected file, or a rate limit ends the flow early with the message the spec defines.

### Flow 3: Life of a candidate's status

```mermaid
stateDiagram-v2
  [*] --> processing: application stored
  processing --> evaluated: evaluation succeeds
  processing --> failed: all attempts fail, or too long in processing, no earlier result
  processing --> evaluated: a re-evaluation fails or times out, earlier result kept
  evaluated --> processing: Re-evaluate
  failed --> processing: Re-evaluate
```

Specs: S4-B6, S5-B7 to S5-B14, D-25. Every successful evaluation adds a new record; a failure adds none. Re-evaluate is not available while the status is `processing` and stops at `MAX_EVALUATIONS_PER_CANDIDATE`.

### Flow 4: Recruiter reviews, changes criteria, and compares

```mermaid
flowchart TD
  R["Role page"] --> L["Candidate list: filter, sort, page"]
  L --> D["Candidate details: evaluation, CV text, Download CV"]
  D --> X["Re-evaluate, or delete the candidate"]
  R --> E["Edit role"]
  E --> V["Description or criteria changed: new criteria version"]
  V --> X
  R --> H["History: versions list"]
  H --> VD["Version details: candidates evaluated with this version"]
  VD --> S["Select 2 to 4 candidates"]
  S --> P["Comparison popup"]
  D --> EV["Evaluations list, then one evaluation page"]
```

Specs: S4-B4, S5-B11, S2-B4, S2-B5, S6-B1 to S6-B12, S7-B1 to S7-B6. Changing the criteria never starts evaluations by itself: the recruiter re-evaluates the candidates they choose, and compares them inside the version where they were evaluated (D-24).

**Serves:** S1-B3, S2-B2, S2-B4 to S2-B7, S3-B1 to S3-B10, S4-B4, S4-B6, S5-B1, S5-B7 to S5-B14, S6-B1 to S6-B12, S7-B1 to S7-B6.

---

## 13. UI components

The frontend has three kinds of components. Where they live follows the import rule of Section 10: shared code, then features, then the pages that put them together. A component that two or more features display lives in `components/`, because a feature may not import another feature.

### Shared components (`frontend/src/components/`)

| Component | Used by | Notes |
|---|---|---|
| App shell (`AppShell.tsx`) | All recruiter screens | Header with the account menu and sign-out, the sidebar, and the drawer; draws what the route layout gives it, and provides the shell context with `refresh()` and the toast stack (Section 10, "Shared interface", UI-B1 to UI-B9). It replaces the top bar (`TopBar.tsx`) for signed-in pages. The session check runs before it, with no shell |
| Page Header (`PageHeader.tsx`) | All recruiter screens; the public page uses only its `LoadingTitle` for the loading state | The one h1 of a page in the title style; variants title, context, and back (UI-B10); `actions`, a `meta` line under the h1, and `titleHref` for a title that is a link (Section 10, v1.23) |
| Toast stack | All recruiter screens | Placement, lifetime, pause, Dismiss, and the maximum of UI-B8 and UI-B9; replaces `Toast.tsx` |
| Tabs (`Tabs.tsx`) | Candidate details | Equal tab columns with the keyboard tab pattern; the page keeps the open tab in `?tab=` (S4-B30); optional `keptPanels` keep chosen panels mounted after their first opening (CV and Evaluations on Candidate details, v1.23) |
| Score ring (`ScoreRing.tsx`) | Candidate details, evaluation page, comparison cards and score strip | Score in the tone of its `fit` prop; sizes `default`, `small` (comparison card), and `extraSmall` (score strip); the fill and the count-up play over `--tl-dur-ring` with `--tl-ease-ring`, once per evaluation per page load, and on every open in the comparison (S5-B25, S5-B26, S7-B24, NFR-28) |
| Form field (label, input, inline error) | All forms | Visible label and a linked error message (NFR-23) |
| Button with a loading state | All forms and dialogs | Disabled with a progress indicator while a request runs. `isLocked` (v1.23) disables it and draws it in stone; only the public form's Submit uses it, while the role information cannot be loaded (S3-B13) |
| Dialog | Delete role, delete candidate, comparison popup | Traps focus, closes with Escape, returns focus (NFR-22). Spec 7 added `size="wide"` (up to the content width, full screen on mobile, the content lays out its own header, scroll area, and footer) and `closeLabel` (the close button's screen-reader name); the defaults, `"standard"` and "Close", leave the other dialogs unchanged |
| State blocks: skeleton, empty, error with Try again, not found | Every list and details screen | Matches the "UI states" tables of the specs. Not found, load error, empty, and no results are one `StateBlock` with the levels page, area, and section (Section 10, "State blocks", D-87); `NotFoundStates.tsx` holds Page not found, Role not found, and Candidate not found |
| Pagination controls | Screens 9 and 13 | Page, total count (`Pagination.tsx`) |
| Filter and sort bar | Screens 9 and 13 | Status (screen 9 only), fit label, score range, years range ("Years · AI estimate"), sort, Apply, Clear. Both screens use the same filters (S6-B7) (`FilterPanel.tsx`). Collapsible only (`isOpen` required) behind the shared "Filters" button (`FiltersButton.tsx`), closed by default; Apply keeps it open (S4-B32, S6-B21, D-79) |
| Select | Filter and sort bar, version selector | The shared listbox select (UI-B12, D-86, `components/Select.tsx`): a button opening a listbox in a panel rendered into the body (fixed position, follows the trigger on scroll and resize, closes when the trigger leaves the viewport or the filter container closes), a bottom sheet below 600 px that traps focus. No native select is used |
| Status label | Roles and candidates | Text always shown, never color alone (NFR-24): Accepting, Paused, Full (the API value of Paused is `disabled`, S2-B18); processing, evaluated, failed |
| Fit label | Lists, details, comparison | Strong, Possible, Weak match, derived from the score by the backend; green, orange, and red score tones (S5-B26) |
| Criteria view (read only) | Version details only (since the Day 18 rebuild the role page draws its own criteria) | Shows all criteria (`CriteriaList.tsx`) in two columns, Required and Preferred, then Minimum experience and the custom criteria (D-81); the page draws its own description card above it (D-80) |
| Evaluation result | Candidate details, evaluation page | Score, label, summary, strengths, gaps, interview focus areas, years (AI estimate), notes, and the AI notice. The comparison popup does not use it: from v1.21 it draws one card per candidate on a shared row grid, from v1.22 ordered by score with the Experience, Gaps, Strengths, and Details rows, and on tablet and phone a score strip above stacked cards (S7-B19 to S7-B23; before v1.22, on phone one card at a time with candidate buttons; v1.21 replaced the aligned table of `features/compare/components/ComparisonTable.tsx`), and reuses the score ring, the fit label (`FitLabel`), `yearsText`, `formatDateTime`, and `StateBlock` |
| Plain-text display | CV text, evaluation text, descriptions | Never renders HTML (S4-B4, S6-AC19) |

### Feature components (`frontend/src/features/<feature>/`)

| Feature | Components |
|---|---|
| `auth` | Login form, sign-up form with the full name (S1-B16), brand lockup with its one animation (S1-B20, also shown static on the public page and the system pages), session check on load |
| `roles` | Role form as one page with the step indicator, the side panel, and the error summary (S2-B22 to S2-B24), criteria editors (skill lists, custom criteria), dashboard greeting and summary cards, role row for the dashboard with Copy link (S2-B19, S2-B20), link panel (copy, pause or turn on, regenerate, the status text of S2-B25), role details, delete-role dialog content |
| `applications` | Application form, PDF file field, consent text, closed notice, confirmation message |
| `candidates` | Candidate list and rows, candidate details with its four tabs (S4-B30), CV tab (the viewer with a PDF / Extracted text switch, toolbar with Open in new tab and Download, PDF loading and File unavailable states), mobile file card, Candidate tab (S4-B31), delete-candidate dialog content, Download CV button |
| `evaluations` | Evaluation panel for the details page, with the Re-evaluate button. The details page re-reads the candidate while it is `processing` (Section 10); the panel only asks for an immediate re-read after Re-evaluate. The route puts the two features together |
| `history` | Versions list as cards (S6-B18), version details, version selector, version candidate list, the candidate's evaluations list for the Evaluations tab, the evaluation page with "Back to evaluations" (S6-B19) and its not-found and error states (S6-B20) |
| `compare` | Selection bar ("N selected", Compare, Clear selection), comparison dialog content with its candidate cards and, on tablet and phone, the score strip (`ScoreStrip.tsx`, S7-B19 to S7-B23; the phone candidate buttons before v1.22). The selection code lives here (`selection.ts`, `useComparisonSelection.ts`), but the version page in `app/` owns the selection and puts the history and compare features together (`VersionDetailsWithComparison.tsx`), because a feature never imports another one (Section 10) |

### Pages (`frontend/src/app/`)

The pages in Section 11 only read their route parameters and put these components together. For example, the version details page owns the list of selected candidates: it gives the checkboxes to the history list and hands the selected ids to the comparison dialog (Section 10).

### Backend components

The system components are in Section 1 (browser, Vercel, FastAPI, Supabase, OpenAI), and the code modules of the backend, with the rules about who may import whom, are in Section 10.

**Serves:** S1-B5, S1-B16, S1-B20, S2-B19 to S2-B25, S4-B4, S4-B6, S4-B30 to S4-B32, S5-B25, S6-B7, S6-B18 to S6-B21, S7-B1 to S7-B6, S7-B19, S7-B20, UI-B1 to UI-B10, NFR-22 to NFR-24, NFR-28.

---

## Day 4 checklist coverage

The plan's Day 4 ("Design product structure") asks for four things in the architecture notes.

| Checklist item | Where it is covered |
|---|---|
| List pages/screens | Section 11: 14 screens with routes, three dialogs, and the spec of each |
| Define user flow | Section 12: four flows, as diagrams, tied to spec IDs |
| Identify components | Section 1 (system components), Section 10 (backend modules and frontend structure), Section 13 (UI components) |
| Draft core data models | Section 5: the data model diagram, the five tables with columns, keys, and rules |

Sections 11 to 13 were added after the first complete version of this document, because the screens and the flows were described only inside the specs, scattered across the "UI states" tables.

---

## Checklist: items to verify when the services are set up

Collected from the sections above, so none is forgotten. Each item names the section that explains it.

| # | Item | Section | When |
|---|---|---|---|
| 1 | Render free: real memory limit (512 MB?), free regions, shutdown grace period. **v1.35 (2026-12-16, owner reported):** the dashboard shows 512 MB and 0.15 CPU; the region was chosen near the Supabase region. **Still open:** the shutdown grace period; memory use (metrics are paid only) | 2, 3 | When creating the Render service |
| 2 | Render free: terms for a keep-warm ping. **v1.35:** Render's docs do not forbid it; a Render reply in its community forum discourages keeping a free service awake artificially; the Terms of Service and acceptable-use policy are not read yet (owner to confirm). The ping runs since 2026-12-16 (D-93); v1.37: no failure from the 22:10 run on 2026-12-16 through at least 12:40 on 2026-12-17 (a snapshot). **v1.38 (2026-12-20, resolved, D-95):** the owner read Render's Acceptable Use Policy; it does not name the spin-down, and the owner's conservative reading of its item 9 (and the spirit of items 3 and 7) is that the ping is not allowed. The ping was removed on 2026-12-20 (job deleted); its last execution, on 2026-12-18 at 11:00, had failed | 2 | Before using one |
| 3 | Supabase: signing keys are the new (asymmetric) system; set the access token lifetime (about 30 minutes) and make sure logout revokes the refresh token. **Signing keys verified (Day 8):** ES256, one key, JWKS at `/auth/v1/.well-known/jwks.json`, `Cache-Control: max-age=600` (D-44). **Still open:** the owner has set the token lifetime and the minimum password length in the dashboard; both need a final check by the owner. Refresh-token revocation on logout is checked with S1-AC16 in Spec 1, Stage B. **Password requirements (D-46):** the owner set "Lowercase, uppercase letters, digits and symbols" on Day 8. **Symbol set and 72/73-byte limit verified (2026-10-18, S1-AC20):** throwaway sign-up calls with the email of the owner's existing test account, so no user was created, one request every 15 seconds. 44 requests, no 429, every result as expected. The two controls confirmed that Supabase checks the password before it looks up the email: a known weak password gave `weak_password`, a known valid one `user_already_exists`. Each of the 32 documented symbols, as the only symbol in an otherwise valid password, gave `user_already_exists`, so the project's symbol set matches the docs exactly. The 8 negative cases (a space, "é", or "€" as the only candidate for its class; one missing class each; 7 characters) gave `weak_password`. A 72-byte password gave `user_already_exists`, and a 73-byte one gave 400 `validation_failed`. S1-AC21 (an old weak password still logs in) is checked by hand on the owner's existing test account. **v1.35, production project (2026-12-16, owner reported):** the JWKS shows ES256 | 4 | Day 5; final check before Spec 1 is done |
| 4 | Backend reaches the database directly, or only through the pooler (IPv4 vs IPv6); transaction mode needs the prepared-statement cache off. **v1.35:** the production backend on Render works through the transaction pooler (2026-12-16, owner reported); the direct connection was not tried | 5, 10 | When connecting the backend |
| 5 | Supabase free plan: backups, storage size limit (about 1 GB), bucket type and size restrictions supported | 5, 6 | When creating the bucket |
| 6 | Memory of PDF jobs and the language detector together; child memory ceiling works on Render. The detector measured about 10 MB on the development machine (Section 7); `PDF_JOB_MEMORY_LIMIT_MB` is not applied on Windows, so it is untested until Render. **v1.35 (2026-12-16, owner reported):** a 4.55 MB, 1-page PDF (a large embedded image) was accepted and evaluated on Render free; memory cannot be measured on the free plan. **Still open:** a real multi-page CV | 7 | First deploy |
| 7 | OpenAI: provider-side storage setting, strict-mode schema keywords, real cost per evaluation, reasoning effort `low` quality on real CVs. **Verified 2026-10-24 (Spec 5)** against the documentation: `gpt-5.6-terra` exists on the Responses and Chat Completions APIs with Structured Outputs; effort is `reasoning.effort` (default medium); `store` defaults to true and is sent as false, abuse-monitoring logs stay up to 30 days (D-55); strict mode needs every field required and no extra fields. **Two real calls** (short CV fixtures, `tests/evaluations/test_real_openai.py`): both were accepted with the strict schema and passed validation on the first attempt, English only, and both logs carried OpenAI's request id. A matching CV scored 95 (input 681, output 207, reasoning 0 tokens); the S5-AC9 injection CV scored 0, Weak match (input 657, output 182, reasoning 0 tokens). About $0.004 per evaluation at those sizes. **Still open:** cost and quality on real, longer CVs, and whether `low` effort gives careful enough assessments (it used no reasoning tokens on these short CVs). **v1.35 (2026-12-16, owner reported):** the first production day cost $0.18 for 19 requests, about $0.01 per evaluation on the test CVs; quality on real CVs is still open | 8 | Day 8; rest with real CVs before sharing the public link |
| 8 | OpenAI model names and prices still current | 8 | Before sharing the public link |
| 9 | Render: which forwarded header carries the visitor's address. The backend reads `X-Forwarded-For` and takes the entry `FORWARDED_PROXY_HOPS` (default 1) places from the right; to verify at first deploy that this is the entry Render's proxy adds, and set the value if not. **Verified 2026-12-16 (owner reported):** 1 is right; spoofed left-hand entries are ignored (`docs/deployment.md` section 9, step 9, row 7) | 9 | First deploy |
| 10 | PyMuPDF license terms if the project ever becomes commercial. D-97: the repository is licensed AGPL-3.0; a commercial PyMuPDF licence (or a replacement) is planned before the first paying customer | 7 | If that happens |
| 11 | Content security policy for the frontend. It must allow the CV viewer: `frame-src` with the Supabase project address (D-53), and `blob:` if the blob fallback of Section 6 is used. v1.32: sent as `Content-Security-Policy-Report-Only` from `lib/securityHeaders.ts`, built from `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL`; switched to enforcing on Day 25 after the browser console of the deployed app is checked (backlog). **v1.39 (2026-12-20, D-96, done):** the owner found no CSP violation in the production console on the main pages and the CV viewer; the policy is now sent as `Content-Security-Policy` in every build except development, which keeps Report-Only; the policy text is unchanged (`'unsafe-inline'` stays; a nonce-based policy is in the backlog). Rollback: revert the commit and redeploy | 6, 10 | At deployment |
| 12 | Spending limit on the AI account: prepaid OpenAI credit, auto-reload off, low-balance email on; no monthly cap (D-90, D-98). v1.40: was "Monthly spending cap on the AI account" | D-98, NFR-19 | Before sharing the public link |
| 13 | Supabase free projects pause after a period of inactivity (D-02): open the project and the public link before sharing, and decide how it stays awake. v1.35: not settled; the worker's database poll runs only while the backend is awake, and the keep-warm ping did not keep it awake on 2026-12-16 from 19:35 to 22:04 (D-93); v1.37: the backend stayed awake from 22:04:50 on 2026-12-16 for more than 14 hours; what Supabase counts as activity is still not checked. v1.38: the ping is removed (D-95), so the worker's poll runs only while visitors keep the backend awake; this item matters more now | 2 | Before sharing the public link |
| 14 | Render: the start command must make uvicorn listen on all addresses and on the host's port and turn its access log off (`--host 0.0.0.0 --port $PORT --no-access-log`; the access log prints visitor IPs, D-37; the app also switches it off itself); how to pin the Python version (3.13) on Render (v1.32: `.python-version` at the repository root, `3.13.14`; Render's docs say it reads the file at the root of the repository, and a `PYTHON_VERSION` variable on the service would take precedence; Render's default for new services is 3.14, which `requires-python` refuses); the working folder is `backend/`. **v1.35 (2026-12-16, owner reported):** the build used the pinned Python version with Root Directory `backend`; `PORT` is 10000 | 2, 10 | When creating the Render service |
| 15 | Production Supabase project (D-48): created new; schema applied with `alembic upgrade head` only, never the tests; `APP_ENV=production` on Render; the Auth settings repeated there (password requirements, email confirmation off, token lifetime, site and redirect URLs, ES256 signing keys). **v1.35 (2026-12-16, owner reported):** created and in use; the Data API off since creation, Auth working, ES256; the default `anon` and `authenticated` grants revoked by hand (step 8 of Section 2, `docs/deployment.md` step 3b, the text a reconstruction for the owner to confirm). The Auth settings were not reported one by one | 2, 4 | At deployment |
| 16 | Spec 4 candidate screens in Firefox, Safari, and Edge (NFR-3) and on a real phone: the CV viewer shows the framed link, a multi-page PDF still scrolls after `CV_LINK_EXPIRY_MINUTES` (if not, the blob fallback of Section 6 and item 11), Open in new tab and Download CV, and the mobile file card with Open PDF. Chrome was checked by hand on 2026-10-22 | 6, 10 | Before sharing the public link |
| 17 | Spec 7 comparison screens in Firefox, Safari, and Edge (NFR-3) and on a real phone: the selection bar pinned on mobile, the candidate cards of the popup (from v1.22: the score order and "Top match", the score strip and stacked cards on tablet and phone, the Details collapse, and the ring replay, S7-B12, S7-B19 to S7-B24; v1.21 had cards scrolling sideways on tablet and one card with the candidate buttons on phone), Escape and the return of focus, and Open evaluation in a new tab. The owner checked the earlier table layout by hand in one browser on 2026-10-26 (`specs.md`, Spec 7 notes) | 10, 13 | Before sharing the public link |
| 18 | Unexpected server errors are logged by Starlette's traceback with no request id; NFR-27 asks for a request id and a reason category. Decide before deployment: add a request id to the error handler and the log lines, or accept the gap and change NFR-27 | 4, NFR-27 | Before deployment |
| 19 | To verify: decode an access token from the development project and check that `user_metadata` is in it (with `full_name` after a Sign up from v1.21). The backend never reads that claim and never logs tokens; D-66, S1-B17 | 4 | When Sign up with the full name is built |

**Serves:** S1-B5, S1-B6, NFR-20, the build order of the specs ("How to read" in `specs.md`).

## Change history

Newest first.

- **Version:** 1.40 (2026-12-21, D-98, specs v2.29: Section 2, the keep-warm ping row marks the old "does not spin down" record as historical (D-95); Sections 8 and 9, the AI spending backstop is the prepaid OpenAI credit, not a monthly cap; checklist item 12)
- **Previous:** 1.39 (2026-12-20, D-96, no spec change: Section 10, the `securityHeaders.ts` line of the frontend tree; checklist item 11: the CSP is enforced in production, Report-Only in development); 1.38 (2026-12-20, D-95, no spec change; owner reported: Section 2, the trade-offs, the Health endpoint row, the keep-warm ping row, and step 7 of "Production deployment" say the ping was removed on 2026-12-20 (job deleted) because it conflicted with Render's Acceptable Use Policy, and what a cold start means; the 2026-12-17 check is recorded as a snapshot and the failure of 2026-12-18 added; Section 3, "Idle shutdown"; checklist items 2 and 13); 1.37 (2026-12-17, D-93 "Verified", no spec change; owner reported: Section 2, the trade-offs and the keep-warm ping row record that the ping succeeded on every run from 22:10 on 2026-12-16 through at least 12:40 on 2026-12-17 and the service stayed awake for more than 14 hours, a snapshot, see 1.38; checklist items 2 and 13); 1.36 (2026-12-16, D-94, no spec change: Section 10, the Migrations row excepts the production hardening of `docs/deployment.md` step 3b, a documented manual step; the v1.35 Contradiction note there is resolved); 1.35 (Day 24-25, first production deployment and verification, 2026-12-16, D-93, no spec change; all results owner reported: Section 2, the trade-offs, the keep-warm ping row, and "Production deployment" step 8 (revoke the default grants of `anon` and `authenticated`, `docs/deployment.md` step 3b); Section 4, the RLS row names the grants as a first layer; Section 9, the forwarded IP settled (`FORWARDED_PROXY_HOPS=1`) and the checkbox honeypot passed once in production; Section 10, the Migrations row's Contradiction with the hand-run step 3b; checklist items 1, 2, 3, 4, 6, 7, 9, 13, 14, and 15); 1.34 (after the first deploy, 2026-12-16, D-92, specs v2.28: Section 9, "Honeypot field": the honeypot is a hidden checkbox sent as "" or "1"; the backend is unchanged); 1.33 (after the first deploy, 2026-12-16, D-91, no spec change: Section 9, the Honeypot row and the new "Honeypot field" notes: the neutral name `tl_ref_7`, the password-manager opt-outs, and the INFO log line of a filled honeypot); 1.32 (Day 24, batch F, 2026-12-14, D-90: Section 2, the keep-warm ping row and steps 6 and 7 of "Production deployment" (bucket and Data API in the new project, the ping, the development OpenAI key); `/health` answers HEAD too; Section 10, "Setup facts", the exact pins cover direct dependencies only, `httpx2` pinned, `.python-version`, and `lib/securityHeaders.ts` in the frontend tree; checklist items 11 and 14); 1.31 (Day 22, 2026-12-14, D-89, specs v2.27: Section 11, the Role page row says that the Description card follows the height of the Public link card, with Show more and Show less (UI-B14)); 1.30 (Day 22, batch E, 2026-12-13, D-88, specs v2.26: Section 10, `app/global-error.tsx` and `app/GlobalErrorState.tsx` added to the frontend tree; the Not found page rule says that `app/error.tsx` shows Try again only and how the global error page is drawn); 1.29 (Day 22 cleanup, batch B3, 2026-12-13, specs v2.25: Section 10, "Shared list code" adds the shared state blocks and the shared `LoadState` of the two list hooks); 1.28 (Day 22 cleanup, batch B2, 2026-12-13, specs v2.24: Section 10, "Shared list code" says what the candidate list and a version's list keep in their own stylesheets beside `components/CandidateTable.module.css`); 1.27 (unified state blocks, 2026-12-13, D-87, specs v2.23: Section 10, "Shared interface" gains the State blocks rule (one `components/StateBlock.tsx` with the levels page, area, and section, the `--tl-state-*` tokens copied from the design file), and "Shared list code" says which pages share `components/NotFoundStates.tsx`; Section 13, the State blocks row); 1.26 (custom Select, 2026-12-03, D-86, specs v2.20: Section 10, `--tl-select-max-w` (360px) added to the app-only tokens; the Motion row names `select-open`; the Select row added to the shared components); 1.25 (Day 21 test and fix round, 2026-11-12, specs v2.19: Section 10, `app/error.tsx` (no shell) and `app/(recruiter)/error.tsx` (inside the shell) added to the frontend tree, and the Not found page rule says how an exception thrown while a page renders is shown (UI-AC1, NFR-26)); 1.24 (Day 20 code review fixes, 2026-11-09, D-84, D-39 Amendment 1, specs v2.18: Section 3, the Shutdown rule says running evaluations are cancelled, as the implementation notes and the code do (CR-13); Section 8, step 2 and step 6 of "Request" (near copies of the markers are removed; each attempt also runs inside `asyncio.timeout`, so an evaluation lasts at most 122 s, below the 150 s lease, CR-5), step 1 of "How to add a prompt version" (a change to the marker removal needs a new label only when it changes the text sent for a normal CV, D-84), and the implementation notes; Section 10, the Constants rule (each constant is in the code that uses it, CR-15), the writers of each table (one owner module per table, and the writers of `candidates` listed as the exceptions, CR-16), the submission transaction moved to the ORM column of "What uses what" (D-39 Amendment 1, CR-16), `NotFoundPage.tsx` in the frontend tree and the Not found page rule (CR-14), and the content offset transitions `margin-left` (CR-17); Section 11, a bad version number gives "Version not found" (S6-B23) and the Dialogs table adds Regenerate link and Discard changes (CR-17));
1.23 (docs round at the end of Stage B, 2026-11-07, D-65 amended, D-79 to D-83, specs v2.17: Section 10, every app-only token listed with its value (`--tl-ring-unit-xs` removed), the score ring's 2400ms and `--tl-ease-ring`, the minifier finding and the count-up parsers with the development warning, the ScoreRing sizes, CriteriaList on Version details only, FilterPanel collapsible only with `isOpen` required and the shared FiltersButton, Apply keeping the panel open, `keptPanels` on Tabs and the Evaluations list reads, the Page Header `meta` and `titleHref` and its absence on the public page, Button `isLocked`, and the stale "Design values without a token (Spec 3)" paragraph corrected; Section 13, the matching rows);
1.22 (design change round, 2026-11-06, D-78, D-64, D-65, D-68, D-74 amended, specs v2.16: Section 4, the comparison answer is unchanged and unsorted, the popup orders it for display; Section 10, the motion exceptions (four, with the two collapsible heights), the filter panel's height animation, the score ring (fit tone, count-up, in-memory played record, comparison replay), the comparison dialog (score order, rows, score strip, minimum years from the version page), the v3.7 score tokens, `--tl-paused-fg`, and the contrast test; Section 13, the score ring, fit label, evaluation result, and `compare` rows; checklist item 17 updated);
1.21 (the "Peach & Orange" redesign, Day 18 merged with Day 23, D-63 to D-77, specs v2.15: Section 4, `public_token` in the roles list item, `GET /me` unchanged, the full name in `user_metadata` and in the access token; Section 10, the frontend tree, the shared interface (app shell and its state, the shell context, `?tab=`, toasts, Page Header, the collapsible filter panel, the score ring, motion exceptions), fonts and tokens (fonts left open for the build, new token groups, app-only tokens including the shell sizes, the z-index order), the storage line of the Spec 4 notes; Section 11, screens 2, 5 to 7, 10 to 12, and 14, and the shell notes; Section 13, shared and feature components; checklist item 17 updated and item 19 added);
1.20 (Spec 7: Section 4, the endpoint of Spec 7 (added with the backend, Stage A); Section 13, the comparison popup draws its own aligned table instead of the shared evaluation result, the shared Dialog gained a wide size and a close label, and the selection code lives in `features/compare`; checklist item 17, the Spec 7 screens in the other browsers and on a real phone); 1.19 (Spec 6 frontend: Section 10, the shared list code and the design values without a token of Spec 6; Section 13, where the shared components now live); 1.18 (Spec 6 backend: Section 4, the endpoints of Spec 6); 1.17 (Spec 4 list refresh: Sections 3 and 10, the list polls while it is open in a visible tab, with `LIST_REFRESH_INTERVAL_SECONDS` when no candidate is `processing`, D-56); 1.16 (Spec 5 frontend: Section 13, the details page owns the refresh while a candidate is `processing`; the evaluation panel only asks for a re-read after Re-evaluate); 1.15 (Spec 5 backend: Section 3 worker implementation, the stuck check on worker start and poll only, the worker switch and the test-only role scope, D-54; Section 4 endpoint and error codes of Spec 5; Section 6 the cleaner stays its own task; Section 8 checked against OpenAI's documentation, `store=false` and the abuse-monitoring log gap, D-55; checklist item 7); 1.14 (Spec 4 frontend: design values without a token and the CV link rules, Section 10; the viewer checked by hand in Chrome, Section 6; checklist item 16); 1.13 (Spec 4 backend: Section 4 endpoints and error codes of Spec 4; Section 5 the `evaluations` table created by migration 0003; Section 6 view and download links and the embedded viewer; Section 3 deleting a candidate during an evaluation; Sections 11 and 13 screen 10; checklist item 11, D-53); 1.12 (Spec 2 frontend: data loading decided, D-49; design values without a token, Section 10); 1.11 (Spec 2 backend: Section 2 production deployment steps and `APP_ENV`; Section 4 optional `fields` in the error body and the Spec 2 error codes; Section 5 public token size and the role-creation lock; Section 10 test database, D-48; checklist item 15); 1.10 (Section 4 and checklist item 3: symbol set and 72/73-byte limit verified against the project, D-46); 1.9 (Section 4: password requirements in the Supabase project, D-46; checklist item 3 updated); 1.8 (Section 4: `iat` is not checked, clocks can differ, D-44); 1.7 (Section 10: form and test tools decided, D-45); 1.6 (Section 4: ES256 verified, no legacy fallback, JWKS cache rules and tuning values, 503 rule, error body shape, D-44; checklist item 3 updated); 1.5 (Section 10 trees brought in line with the repository; the import-boundary lint rule is added when the second feature lands; styling and icons decided, D-43; dashboard row details, S2-B1 update; all sections decided; screens, flows, and UI components added; Day 5 setup facts added to Section 10; items marked **To verify** are collected at the end)
