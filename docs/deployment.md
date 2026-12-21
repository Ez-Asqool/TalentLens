# Deployment: TalentLens

- **Version:** 0.12 (2026-12-21). Earlier versions: see Change history at the end.
- **Read with:** `architecture.md` (sections 2 to 10 and the checklist at the end), `decisions.md`, `backlog.md` (Day 24).
- **Marks:** **Owner checks** = needs a dashboard or a live service I could not reach. **Contradiction** = a document and the code (or two documents), or a document and an observation, disagree; reported, not fixed. **Owner reported** = observed by the owner on the live system, not checked by me. **Hypothesis** = a likely explanation that nobody has checked. In this file, 'I' is the AI assistant (Claude Code) that wrote and updated it, and 'the owner' is the project owner, who ran every check on the live systems.

## 0. Owner decisions (D-90)

1. **Supabase:** production gets its **own new project**, as D-48, `architecture.md` section 2 ("Production deployment"), and checklist item 15 already say. The tests never run against it; the schema is applied with `alembic upgrade head` only.
2. **OpenAI:** production uses the **same key** as development. The account is prepaid, auto-reload off, low-balance email on; the balance is the spending cap for both (closes the open decision "Monthly spending cap", D-11, NFR-19). There is no monthly cap; the prepaid credit is the limit (D-98).
3. **Render:** the **free** web service. **Keep-warm ping: removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy (D-95).** The service runs without a ping and accepts cold starts (section 2.3); it moves to Starter before the first real customer, or earlier if a candidate ends "Timed out" because of a restart or a real ~5 MB CV is rejected as unreadable on Render. History: D-90 (2026-12-14) chose free with an external keep-warm ping (`GET /health` every 10 minutes); D-93 (2026-12-16) kept it although it failed for about 2.5 hours on its first evening; the 2026-12-17 check found the service awake for more than 14 hours, a snapshot only: the job failed again on 2026-12-18 at 11:00 (section 2.4).

Because the production database is separate, the worker of the production backend never sees the tests' rows, and a local backend never sees production candidates. The one thing development and production still share is the OpenAI balance: local evaluations and test runs with the real key spend production credit.

Version 0.2 of this file recorded the opposite Supabase decision (one shared project). The owner withdrew it; nothing of it remains in `decisions.md`, `architecture.md`, `CLAUDE.md`, or `backlog.md`.

---

## 1. Environment variable inventory

Values are never printed here. The names come from `backend/app/core/config.py` (the `Settings` class; pydantic-settings reads the upper-case name of each field) and from every `process.env` reference in `frontend/src/`.

### 1.1 Backend (Render)

"Prod differs" = must be set to a different value on Render than in `backend/.env.example` or the development `.env`.

| Name | Required | Secret | Default in code | What it does | Production value from | Prod differs |
|---|---|---|---|---|---|---|
| `APP_ENV` | Yes, no default | No | none | `development` or `production`. Tests run only with `development` (D-48) | Type `production` | **Yes** (`.env.example` has `development`) |
| `FRONTEND_ORIGIN` | Yes, no default | No | none | The only origin CORS allows (NFR-18). A trailing `/` is removed | The Vercel production URL, e.g. `https://<project>.vercel.app` (Vercel dashboard, Domains) | **Yes** (`http://localhost:3000` in the example) |
| `DATABASE_URL` | Yes | **Secret** | none | Postgres connection. `postgresql://` is turned into `postgresql+asyncpg://` (`core/db.py`); the statement caches are off for the transaction pooler | **The production project's** dashboard, Connect, Transaction pooler string (port 6543), with the database password set when the project was created | **Yes** (new project) |
| `DB_POOL_SIZE` | No | No | 5 | Connections in the SQLAlchemy pool, `max_overflow=0` | Leave unset | No |
| `SUPABASE_URL` | Yes | No | none | `https://<ref>.supabase.co`. Builds the JWKS URL, the token issuer, and the Storage URL | The production project: Project Settings, API (Project URL) | **Yes** (new project) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Secret** | none | Sent as `apikey` and `Bearer` to the Storage API; bypasses every storage rule | The production project: Project Settings, API keys (the same key type as development; the code sends it as `apikey` and `Bearer`) | **Yes** (new project) |
| `SUPABASE_STORAGE_BUCKET` | No | No | `cvs` | The private CV bucket | Leave unset | No |
| `JWKS_CACHE_TTL_SECONDS` | No | No | 600 | JWKS cache lifetime (D-44) | Leave unset | No |
| `JWKS_REFRESH_MIN_INTERVAL_SECONDS` | No | No | 30 | Shortest time between two JWKS fetches | Leave unset | No |
| `JWKS_FETCH_TIMEOUT_SECONDS` | No | No | 5 | Time limit of one JWKS fetch | Leave unset | No |
| `STORAGE_TIMEOUT_SECONDS` | No | No | 15 | Time limit of one Storage call | Leave unset | No |
| `FILE_CLEANUP_INTERVAL_MINUTES` | No | No | 10 | Cleaner interval (section 6) | Leave unset | No |
| `UPLOAD_GRACE_MINUTES` | No | No | 10 | `delete_after` of an upload in progress | Leave unset | No |
| `MAX_CONCURRENT_PDF_JOBS` | No | No | 2 | PDF child processes at once | Leave unset; lower to 1 only if memory is short (section 2.5) | No |
| `PDF_JOB_MEMORY_LIMIT_MB` | No | No | 200 | `RLIMIT_DATA` of a PDF child, Linux only; 0 turns it off. Never active on Windows, so untested until Render (checklist item 6) | Leave unset | No (but first active on Render) |
| `LANGUAGE_CHECK_MAX_CHARS` | No | No | 20000 | Characters given to the language detector | Leave unset | No |
| `MAX_TRACKED_IPS` | No | No | 10000 | Addresses the rate limiter keeps | Leave unset | No |
| `FORWARDED_PROXY_HOPS` | No | No | 1 | Which `X-Forwarded-For` entry from the right is the visitor (section 4.4) | Leave at 1: the check in section 9, step 9, row 7 showed 1 is right on Render (2026-12-16, owner reported) | No |
| `APPLICATION_FIELDS_MAX_BYTES` | No | No | 65536 | Allowance for the form fields on top of the CV | Leave unset | No |
| `OPENAI_API_KEY` | Yes | **Secret** | none | The evaluation key | OpenAI dashboard, API keys (the development key, D-90) | No |
| `AI_MODEL` | Yes, no default | No | none | Model id (D-36: `gpt-5.6-terra`) | Same as development | No |
| `AI_REASONING_EFFORT` | Yes, no default | No | none | `none`, `low`, `medium`, `high`, `xhigh`, `max` (D-36: `low`). Part of the stored prompt version | Same as development | No |
| `AI_RETRY_DELAY_SECONDS` | No | No | 2 | Pause between the two attempts. **Must not be raised** (section 6) | Leave unset | No |
| `WORKER_ENABLED` | No | No | `true` | The evaluation worker and its stuck check (D-54) | Leave unset (`true`). Never false in production | No |
| `WORKER_POLL_INTERVAL_SECONDS` | No | No | 3 | Idle poll interval | Leave unset | No |
| `MAX_CONCURRENT_EVALUATIONS` | No | No | 4 | Evaluations at once | Leave unset | No |
| `CLAIM_LEASE_SECONDS` | No | No | 150 | Time before a claim counts as abandoned. **Must stay above 122** (section 6) | Leave unset | No |

Set by Render itself, not by the owner:

| Name | What it is | Used by |
|---|---|---|
| `PORT` | The port Render routes to (Render's default is 10000; 10000 confirmed on 2026-12-16, owner reported) | The start command (`--port $PORT`); the app does not read it |
| `PYTHON_VERSION` | Optional, set by the owner: the Python version Render installs. Since batch F not needed: `.python-version` at the repository root pins it, and this variable would override the file | Render's build (section 2.1) |

There is no `backend/.env` on Render: `Settings` reads `.env` from the working folder only if it exists, and otherwise the environment, so the Render environment settings are the only source.

The test-only values in `backend/tests/conftest.py` (`os.environ[...]`) are not app settings and are not set on Render.

### 1.2 Frontend (Vercel)

| Name | Required | Secret | Default | What it does | Production value from | Prod differs |
|---|---|---|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes (`lib/api/backendUrl.ts` throws without it) | No, public | none | FastAPI base URL; trailing `/` removed | The Render service URL, `https://<service>.onrender.com` (Render dashboard, top of the service page) | **Yes** (`http://localhost:8000` in the example) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes (`lib/supabase/client.ts` throws without it) | No, public | none | Supabase Auth from the browser | The production project's Project URL. Same value as the backend's `SUPABASE_URL` | **Yes** (new project) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | No, public (the anon / publishable key, **never** the service role key) | none | Public Supabase key; reaches no data (RLS with no policies, no storage policies) | The production project's API keys | **Yes** (new project) |
| `NODE_ENV` | Set by Next.js | No | `production` in a build | Read in `components/useCountUp.ts` for a development-only warning | Nothing to set | No |

`NEXT_PUBLIC_*` values are inlined into the JavaScript **at build time**. Changing one in Vercel does nothing until the project is redeployed.

`features/auth/redirects.ts` contains `http://localhost`; it is only a parsing base for the same-origin check of `?next=` and never a request target. It is not a gap.

---

## 2. Backend on Render

### 2.1 Service settings

| Setting | Value | Source |
|---|---|---|
| Service type | Web Service, one instance | Section 3 (one process: in-memory rate limiter, one worker) |
| Repository and branch | This repository, `main` | `architecture.md` section 2 |
| Root Directory | `backend` | Checklist item 14 |
| Runtime | Python 3 | |
| Python version | 3.13 (`requires-python = "==3.13.*"` in `pyproject.toml`). Batch F added `.python-version` at the **repository root** with `3.13.14`, the version of the development venv. Render's docs: "Add a file named `.python-version` to the root of your repo"; they do not say a file in the service's Root Directory (`backend/`) is read, so it is at the repository root. A `PYTHON_VERSION` variable on the service would take precedence over the file: do not set it, or set it to the same value. Without a pin Render would use its default for new services, 3.14.10, which `requires-python` refuses ([Render: Setting your Python version](https://render.com/docs/python-version)). 2026-12-16: the Render build used the pinned version with Root Directory `backend` (owner reported) | Gap 4 (fixed) |
| Build Command | `pip install --upgrade pip && pip install .` (runtime dependencies only; not `-e`, not `[dev]`) | `pyproject.toml` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --no-access-log` | Checklist item 14; `--no-access-log` because the access log prints IPs (D-37); the app also turns it off itself (`main.py`, `turn_off_access_log`) |
| Workers | One. **Never** add `--workers N`: each process would get its own rate limiter (section 9) and its own worker | Section 9 |
| Proxy flags | Do not add `--forwarded-allow-ips` or `--proxy-headers` changes. The app reads `X-Forwarded-For` itself (`applications/rate_limit.py`, `client_address`); uvicorn's own handling is not used for the rate limit | Section 4.4 |
| Health Check Path | `/health` (section 2.6). It answers GET and HEAD since batch F (gap 9) and does not touch the database. **Owner checks** whether the free plan offers the health check setting | |
| Auto-Deploy | On, from `main` | Section 2 |
| Region | The region nearest the Supabase project's region (the owner checked the Supabase region and chose the Render region on 2026-12-16, owner reported; the regions are not written here) | Checklist item 1 |

Port binding: the start command passes `$PORT`; the host is `0.0.0.0`. Nothing in the app reads the port.

### 2.2 The worker runs in the same process

`WORKER_ENABLED` defaults to `true`, so the lifespan in `main.py` starts three things in the one web process: the language detector (built once), the file cleaner (always, independent of the worker), and the evaluation worker. Nothing else needs to be deployed: no background worker service, no cron job.

### 2.3 What happens on sleep and on restart

| Event | What the code does | Effect |
|---|---|---|
| **Free instance sleeps** (15 minutes without inbound HTTP traffic; Render's docs: "Free web services spin down after 15 minutes without inbound traffic") | On the stop signal the lifespan cancels the worker and its running evaluations, then the cleaner (`worker.stop()`, `main.py`) | An application is inbound traffic, and an evaluation lasts at most 122 s, so an evaluation started by an application ends long before the 15 minutes. What sleep really costs: the next visitor waits about a minute (the NFR-9 gap of `architecture.md` section 2), the rate-limit counters reset (D-37), the cleaner does not run, and an unwatched queue can be cut off (section 3, "Idle shutdown") |
| **Restart mid-evaluation** (deploy, free-tier restart, crash) | The running attempt is cancelled; the claim stays in the row. After `CLAIM_LEASE_SECONDS` (150 s from the claim) the next worker may claim it again, if the candidate is still inside `PROCESSING_STUCK_AFTER_MINUTES` (5 min since it started waiting). Otherwise the stuck check marks it "Timed out" (`evaluated` again if it has an earlier result, S5-B12) | Worst case of one restart: claim at ~0 s, restart, reclaim at ~150 s (the instance must be back by then), second run up to 122 s, done by ~275 s, inside the 300 s window. A longer outage, or a restart during a cold start of about a minute plus a long queue, ends in "Timed out", and the recruiter presses Re-evaluate. The cancelled attempt is probably still billed (section 6.3) |
| **Deploy on a paid instance** | Render starts the new instance before stopping the old one (zero-downtime deploy; **owner checks** for the chosen plan). For a short time **two workers** run. The claim is `FOR UPDATE SKIP LOCKED` with a claim token, so they never take the same candidate; the guarded write discards a stale result (S5-E11) | Safe. The two rate limiters are separate for that minute (accepted, D-37) |
| **Shutdown grace period** | The code does not wait for running evaluations; it cancels them at once | How long Render waits between the stop signal and a kill is not needed by the code. Still **owner checks** (checklist item 1) |

**Observed on 2026-12-16 (owner reported).** The free service logged "Shutting down" at 19:35:17, 15 minutes after the last successful keep-warm ping, and started again at 22:04:50 when the owner opened the site; the app was ready about 18 s after that start line. That 18 s is the app's own start, read from the log; the visitor's whole wait (Render waking the instance plus the start) was not measured, so the "about a minute" above is kept. The production data was still there after this and several other restarts and spin-downs of the day.

**Without the ping (from 2026-12-20, D-95): what a cold start means.** The service sleeps after 15 minutes without inbound traffic, and the first visitor after that silence waits while it wakes: about 18 s was observed for the app's own start (above); Render says a free instance can take 50 s or more to wake. The in-memory rate-limit counters reset on every spin-down (D-37). The worker runs in the same process (2.2), so evaluations run only while the service is awake: an application wakes the service and its evaluation runs, but a candidate still pending when the service spins down waits for the next request, and at that start the stuck check marks it "Timed out" if the stuck window has passed. **Observed without the ping (owner reported):** on 2026-12-19 the service started at 20:54 and logged "Shutting down" at 21:08; it started again at 11:45 on 2026-12-20 when the owner opened the site. So the service sleeps and wakes normally.

### 2.4 Plan: free without a ping (D-95), Starter before the first real customer

**Current (D-95, 2026-12-20):** the free web service **without** a keep-warm ping. The ping was **removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy** (https://render.com/acceptable-use). The policy does not name the 15-minute spin-down or keep-warm pings; the owner reads its item 9 ("Bypass Access or Usage Restrictions"), and the spirit of items 3 and 7, as covering a ping that defeats the free tier's idle spin-down, and chose that conservative reading (the quoted items are in D-95). So condition (c) below is resolved as **not allowed**. Cold starts are accepted (section 2.3); the upgrade to Starter happens before the first real customer, or earlier on condition (a) or (b). The rest of this section is the record of D-90 and D-93.

**Decided (D-90, history):** the free web service with a keep-warm ping. Step 1 of Day 24 recommended Starter; the owner chose free with three upgrade conditions, each a risk below that has not been measured: (a) a candidate ends "Timed out" because of a restart (risk 2), (b) a real ~5 MB CV is rejected as unreadable on Render (risk 1), (c) Render's terms do not allow the ping. How each is noticed:

| Condition | How to notice it |
|---|---|
| (a) Timed out after a restart | Render's Events page shows a restart or deploy, and the Render log right after it has `worker: candidate <id> timed_out`, or the recruiter sees "Timed out" on a candidate |
| (b) CV rejected as unreadable | The verification run (section 9, step 9, row 3) and the backlog item "A real 5 MB CV on Render free": the public form answers with the unreadable-file message for a CV that passes locally |
| (c) Ping not allowed | Render's Terms of Service and acceptable-use policy, read before the ping is turned on (section 9, step 8) |

**Evidence after the first run (2026-12-16, owner reported; D-93):**

| Condition | Status | Evidence |
|---|---|---|
| (a) Timed out after a restart | **Not triggered** | More than 10 test applications, each `processing` then `evaluated` in about a minute; no "Timed out", no ERROR line in the Render log, every AI call "attempt 1 valid" (section 9, step 9, row 4). No restart fell inside an evaluation that day, so the case itself was not exercised |
| (b) CV rejected as unreadable | **Not triggered by this test** | A 4.55 MB, 1-page PDF was accepted and evaluated in about a minute (row 3). **Caveat:** it was a 1-page test CV padded with a large embedded image (text layer extractable), not a real multi-page text CV. The PDF child's time and memory limit on a real multi-page CV are still untested (backlog, "A real multi-page CV on Render") |
| (c) Ping not allowed | **Open** on 2026-12-16; **resolved 2026-12-20 as not allowed (D-95)**, the owner's conservative reading of Render's Acceptable Use Policy | Render's docs (checked 2026-12-16): a free web service that gets inbound traffic at least every 15 minutes does not spin down; 750 free instance hours per workspace per month, and all free services are suspended when they run out. No rule in Render's docs was found that forbids a ping. A Render reply in its community forum tells a user who pings every 5 minutes to use paid instances and not to abuse the service by keeping it awake artificially. Render's Terms of Service and acceptable-use policy were **not read by the assistant**. In short: the docs do not forbid it, a community reply discourages it, the terms are not read; **owner to confirm** (backlog) |
| New observation: **the ping is not reliable** | **Seen on 2026-12-16 and again on 2026-12-18** | The cron-job.org pings failed from 19:30 through the last failed run before 22:10; the service logged "Shutting down" at 19:35:17, restarted at 22:04:50, and the 22:10 run was the first success after it (below, "The keep-warm ping as run"). **2026-12-17:** a snapshot: no failure since the 22:10 run, through at least 12:40, and the service awake for more than 14 hours. **2026-12-18:** the job's last execution, at 11:00, failed with "output too large"; the job was then inactive until the owner deleted it on 2026-12-20. The ping was never stable |

**Owner decision (D-93, superseded by D-95):** stay on free with the cron-job.org ping; do not move to Starter now. Starter stays the exit if the ping proves unreliable or Render objects. The outcome is checked again on the morning of 2026-12-17 (History and the Render log of the last 24 hours) and recorded in the backlog. While the service sleeps: the first visitor waits about a minute (NFR-9 gap), the in-memory rate-limit counters reset (D-37), and the cleaner does not run.

Upgrading is a plan change on the service page (Settings, Instance Type) and needs no code change.

The risks of the free plan, as assessed in step 1 (the reasons for the Starter recommendation, kept for the record):

1. **CPU for the PDF time limit.** `PDF_PROCESSING_TIMEOUT_SECONDS` is 10 s and covers the **whole** child process, including a fresh Python start in isolated mode and the PyMuPDF import (`architecture.md` section 7, implementation notes). The free instance has a fraction of a CPU (**owner checks**; secondary sources say 0.1 CPU). **Contradiction (2026-12-16):** the Render dashboard shows 0.15 CPU and 512 MB for this service (owner reported); the 0.1 above came from secondary sources and is kept as written. On it, the child's start-up alone may eat much of the 10 s, and a real CV would then be rejected as "unreadable" (`cv_unreadable`). This would be a product failure on the candidate's side, where no retry is shown to the recruiter. A paid instance has several times the CPU. This was never measured on Render (checklist item 6), so it is the main risk of the free tier.
2. **Restarts.** `architecture.md` section 2 says Render may restart a free service at any time. Each restart cancels running evaluations, costs the cancelled tokens, and can push a candidate into "Timed out" (section 2.3).
3. **No hours cap.** Free web services share 750 free instance hours per workspace per month (Render's docs). A service kept awake all month uses about 720 to 744 hours; any second free service in the same workspace would exhaust the hours, and Render then suspends the free services until the next month. **Owner checks** what else runs in the workspace.
4. **Zero-downtime deploys** (2.3) and no cold start, so NFR-9 is met without a pinger and the in-memory rate limiter resets only on deploys.
5. **Cost is bounded and small** compared with the risk of losing real applications on a public link.

**The keep-warm ping (D-90, removed on 2026-12-20, D-95; kept as the record):** `GET https://<service>.onrender.com/health` every 10 minutes (below the 15-minute idle limit) from an external monitor (for example cron-job.org, or an uptime monitor such as UptimeRobot, which also alerts when the backend is down). HEAD works too since batch F. `/health` does not touch the database, so the ping costs no database work. Render's docs say regular inbound traffic keeps a free service running ("If your Free web service receives inbound traffic at least every 15 minutes, it never reaches the idle threshold"); I found no term that forbids a ping and none that allows it explicitly (**owner checks**, checklist item 2, condition (c)). A service kept awake all month uses about 720 to 744 of the workspace's 750 free instance hours: no other free web service can run in the same Render workspace (**owner checks** the workspace).

**The keep-warm ping as run (2026-12-16, owner reported):**

- **Monitor:** a cron-job.org job, `GET /health` on the Render URL every 10 minutes, email on failure and when the job is disabled; created about 17:15 local time.
- **Results:** 6 successes (200 OK, about 1.4 s) from 17:20 to 19:20. At 19:30 one failure, "403 Forbidden". From 19:40 every run failed with "output too large", which is cron-job.org's limit on the response body; `/health` returns a few bytes, so the body was something other than our answer. The service logged "Shutting down" at 19:35:17, exactly 15 minutes after the last successful ping, so the failed pings did not count as traffic. No ping woke it. It started again at 22:04:50 when the owner opened the site (ready in about 18 s), and the 22:10 ping was 200 OK again. The service was asleep for about 2.5 hours despite the ping.
- **Checked from the owner's PC:** `GET /health` answers 200 with `Server: cloudflare`, both with the default User-Agent and with User-Agent `cron-job.org`. So the failures did not come from the User-Agent, and not from the app.
- **Hypothesis, unverified:** the edge in front of the service rejected requests from the monitor's addresses. The 403 did not come from our app, which has no such response. Response saving was switched on in cron-job.org afterwards, so the next failure will show its headers and body.
- **What follows (D-93):** stay on free with this ping and check the outcome on 2026-12-17 (backlog). If the ping keeps failing, the service sleeps as without a ping (section 2.3): Starter is the exit.

**The check of 2026-12-17 (owner reported; D-93, "Verified"):**

- **cron-job.org history:** from the 22:10 run on 2026-12-16 the job succeeded on every run through at least 12:40 on 2026-12-17: 200 OK, about 0.8 to 1.6 s, body `{"status":"ok"}`, the `rndr-id` header present.
- **Render Application logs, last 24 hours:** no "Shutting down" after the restart at 22:04:50 on 2026-12-16, so the service stayed awake for more than 14 hours.
- **The outage of 2026-12-16** (the pings failed from 19:30, one 403 then "output too large", through the last failed run before 22:10; the service restarted at 22:04:50; the 22:10 run was the first success) stays unexplained; its cause is not established, and the hypothesis above stays unverified.
- **What follows:** monitoring continues (backlog). If the failures return, or Render objects, Starter is the exit.

**After the check (2026-12-18 to 2026-12-20, owner reported; D-95):** the 2026-12-17 check was a snapshot, not proof of stability. The job failed again: its last execution, on Friday 2026-12-18 at 11:00, failed with "output too large", and the job was then inactive. On 2026-12-20 the owner deleted the job, because the ping conflicted with Render's Acceptable Use Policy (D-95). The ping was not stable at any point.

Side effect (while the ping ran): while the backend is awake, the worker queries the database every `WORKER_POLL_INTERVAL_SECONDS` (3 s: the stuck check and the claim), so the ping kept the database busy indirectly, which should also have kept the free Supabase project from pausing for inactivity (checklist item 13). Without the ping (D-95) the poll runs only while a visitor keeps the backend awake. **Owner checks** what Supabase counts as activity. Section 2.6 proposes a database health path if that is not enough.

### 2.5 Memory

Not measured on Linux. Known parts: the language detector measured about 10 MB on Windows (section 7); each PDF child is capped at `PDF_JOB_MEMORY_LIMIT_MB` (200 MB of data memory) with at most `MAX_CONCURRENT_PDF_JOBS` (2) at once; uploads are held in memory up to 5 MB each. The Python process with FastAPI, SQLAlchemy, the OpenAI SDK, and lingua is likely between one and two hundred MB (estimate, not measured). Two PDF jobs at their ceiling plus the parent could pass 512 MB in theory. **Owner checks** the Render metrics after the verification run (section 9) and after a few real applications; if memory is tight, set `MAX_CONCURRENT_PDF_JOBS=1` first (a setting, no code change). Whether `RLIMIT_DATA` at 200 MB is high enough for PyMuPDF on a 10-page CV is also untested (checklist item 6): a too-low limit would show as a rejected valid CV.

**2026-12-16 (owner reported):** application metrics (memory, CPU) are a paid feature on Render, so nothing could be measured on the free service. The dashboard shows the limits, 512 MB and 0.15 CPU. Memory use on Linux stays **unmeasured**. A 4.55 MB, 1-page PDF passed (section 9, step 9, row 3); a real multi-page CV has not been tried.

### 2.6 What `/health` does, and a proposed database check

**Today (after batch F):** `backend/app/main.py`, `@app.get("/health")` plus `@app.head("/health", include_in_schema=False)` on the same function (one route with both methods gave a duplicate OpenAPI operation id warning). It returns `{"status": "ok"}` with 200. It reads no token (no `get_current_user`), opens no database session (no `get_session` dependency, no query), and calls neither Storage nor OpenAI. It therefore answers as soon as the process serves requests, even if the database is down. Before batch F it was `@app.get`, so HEAD got 405. Tests: `tests/test_health.py` (GET and HEAD), `tests/core/test_auth.py` (`test_health_needs_no_token`), `tests/test_cors.py`.

**Proposed, not implemented: a separate database check.** If the worker's poll (section 2.4) does not count as activity for Supabase, or an alert for a down database is wanted, add a second path, for example `GET/HEAD /health/database`, that runs `SELECT 1` through the pool with a short time limit and answers 200, or 503 with the generic error body. Cost: one pooled connection for a few milliseconds per call, and a round trip to Supabase.

Trade-off, and why a separate path: if `/health` itself queried the database, a database outage (or a Supabase maintenance window, or the free project being paused) would make Render's health check fail. Render would then treat a healthy process as broken and restart it, or refuse a deploy (**owner checks** in Render's health check docs exactly what it does on a running service), which would cancel running evaluations and still not fix the database. Keep Render's Health Check Path on `/health` (process only), and point only the external monitor, or a second monitor used for alerting, at `/health/database`. The keep-warm ping could call either while it ran (it was removed on 2026-12-20, D-95). Before adding it, check that it adds something: the worker already queries the database every 3 s while the service is awake.

---

## 3. Frontend on Vercel

| Setting | Value |
|---|---|
| Framework preset | Next.js |
| Root Directory | `frontend` |
| Install Command | default (`npm install`, uses `package-lock.json`; `npm ci` is also fine) |
| Build Command | default (`npm run build` = `next build`) |
| Output | default |
| Node.js version | 24.x (the development machine runs Node 24; `package.json` has no `engines` field). **Owner checks** the project's Node setting |
| Environment variables | The three `NEXT_PUBLIC_*` of section 1.2, for the **Production** environment |
| Production branch | `main` |

What must match the backend:

| Frontend | Backend | Rule |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | The Render service URL | Exactly the Render URL, `https://`, no path |
| The Vercel production URL | `FRONTEND_ORIGIN` | Exact string match (scheme, host, no trailing slash, no path). CORS compares origins as strings |
| `NEXT_PUBLIC_SUPABASE_URL` | `SUPABASE_URL` | The same project, so tokens issued to the browser pass the backend's issuer check (`<SUPABASE_URL>/auth/v1`) |

**Preview deployments:** each preview has its own `*.vercel.app` URL, which is not `FRONTEND_ORIGIN`, so a preview's calls to the backend fail CORS. Either disable preview deployments for this project, or accept that previews cannot reach the backend. Do not widen CORS to a wildcard (NFR-18).

Fonts: `next/font/google` (Fira Sans) is fetched at build time and served from the app; Bricolage Grotesque is a local file. No font request leaves the app at runtime, so no font host is needed in the CSP.

---

## 4. Cross-service settings

### 4.1 CORS (backend)

`main.py`: `allow_origins=[FRONTEND_ORIGIN]` (one origin), methods `GET, POST, PUT, DELETE`, headers `Authorization, Content-Type`, no credentials. Every route uses one of those four methods (checked against all `@router.*` decorators; none uses PATCH). The public application form posts `multipart/form-data` straight to Render (D-32), covered by the same rule. Nothing to change; set `FRONTEND_ORIGIN` correctly.

### 4.2 Tokens and cookies

- No cookies anywhere. The browser keeps the Supabase session in browser storage (`persistSession: true`, D-45) and sends the access token as `Authorization: Bearer` to FastAPI (`lib/api`). CORS therefore needs no `allow_credentials`, and no `SameSite` setting matters.
- `detectSessionInUrl: false`: no email links are used (email confirmation off, no password reset, D-18), so Supabase redirect URLs are not used by any flow today.
- The backend verifies ES256 tokens with the project's JWKS (D-44). Same project, so nothing changes.

### 4.3 Content-Security-Policy and security headers (frontend)

**Enforced since D-96 (2026-12-20):** the policy goes out as `Content-Security-Policy` in every build except development; the development server keeps `Content-Security-Policy-Report-Only`. The policy text did not change, and `upgrade-insecure-requests` was **not** added (the plan below to add it with the switch was dropped by D-96). Rollback: revert the commit and redeploy. Known limit: `'unsafe-inline'` stays in `script-src` and `style-src`; a nonce-based policy is in the backlog.

**Batch F (history):** `frontend/src/lib/securityHeaders.ts`, used by `next.config.ts`, sends the headers below on every page. The policy goes out as `Content-Security-Policy-Report-Only` (reports in the browser console, blocks nothing) until the owner has checked the console on the deployed app; the switch to enforcing is a Day 25 backlog item. The origins come from `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL` when Next.js loads its config (build and start); a missing or invalid value leaves its origin out (`connect-src 'self'`, `frame-src 'none'`). `upgrade-insecure-requests` is left out of the Report-Only policy, because browsers ignore it there and warn; it is added with the switch. `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, and `Permissions-Policy` are enforced now. (Before batch F: no CSP and no security header, gap 2.) The proposed policy, following the "Without Nonces" example of the Next.js guide shipped with this version (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`), set through `headers()` in `next.config.ts`:

```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:;
font-src 'self';
connect-src 'self' https://<service>.onrender.com https://<ref>.supabase.co;
frame-src https://<ref>.supabase.co;
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
```

(upgrade-insecure-requests was proposed here and not added, D-96.)

Why each source:

| Directive | Source | Why |
|---|---|---|
| `connect-src` | the Render URL | Every `lib/api` call and the public form's upload |
| `connect-src` | `https://<ref>.supabase.co` | supabase-js Auth calls (`/auth/v1/...`): sign up, log in, log out, refresh |
| `frame-src` | `https://<ref>.supabase.co` | The CV viewer's `<iframe>` loads the signed link `https://<ref>.supabase.co/storage/v1/object/sign/cvs/...` (`integrations/storage.py`, `create_signed_url`; D-53) |
| `frame-src` | `blob:` | **Not** needed: the blob fallback of section 6 is not built (Chrome checked without it). Add it only if Firefox, Safari, or Edge need the fallback (checklist item 16) |
| `img-src` | — | No remote images; signed links are never used as images |
| `script-src` | `'unsafe-inline'` | Needed by Next.js without nonces. A nonce policy needs every page dynamically rendered (same guide); not worth it for V1. `'unsafe-eval'` is only needed in development, so the header should be added for production builds only, or with the guide's `isDev` switch |

"Open in new tab" and "Download CV" are top-level navigations to the signed link; CSP does not restrict them.

Other headers to send from `next.config.ts` (`headers()`, all routes):

| Header | Value | Why |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Standard |
| `Referrer-Policy` | `strict-origin-when-cross-origin` (or `no-referrer`) | The public link token is in the path (`/apply/<token>`); the app has no outside links today, and this keeps it so |
| `X-Frame-Options` | `DENY` | Same as `frame-ancestors 'none'`, for older browsers |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Nothing uses them |
| `Strict-Transport-Security` | Vercel sends HSTS on its own domains (**owner checks** in the response headers after the first deploy); set it only if missing |

The backend answers JSON only and is never framed; adding `X-Content-Type-Options: nosniff` there is optional. Render serves HTTPS only on `*.onrender.com` (**owner checks**). 2026-12-16: HTTPS on the `onrender.com` URL works (owner reported); what a plain HTTP request gets was not reported.

### 4.4 Forwarded IP and the rate limiter behind Render

`applications/rate_limit.py`, `client_address`: with `FORWARDED_PROXY_HOPS=1` the visitor is the **right-most** `X-Forwarded-For` entry; anything to its left is ignored (a visitor can write it); with no header, the socket address. This is correct only if Render's edge **appends** the real client address as the last entry. If Render's own edge has more than one hop that appends (for example a CDN in front of the load balancer), the right-most entry is Render's own address, every visitor shares one counter, and the sixth application per hour from anyone is refused. **Owner checks** at the first deploy with the test in section 9, step 9, row 7, which needs no logging of addresses (D-37).

**Result (2026-12-16, owner reported):** spoofed left-hand entries are ignored and `FORWARDED_PROXY_HOPS=1` is right on Render: 12 requests with a different made-up `X-Forwarded-For` each all shared the owner's one real counter (section 9, step 9, row 7). Separate counters per real visitor were confirmed informally only (testers on other networks were not limited while the owner's address was); the phone on mobile data was not tried.

---

## 5. The production Supabase project: create and configure

A new project (D-48, D-90), the second project of the free plan. Nothing is copied from the development project except its **settings**: read each value from the development project's dashboard and set the same in the new one. No data, users, or files are copied. None of these were verified by me.

**Create:** Supabase dashboard, New project. Organization: the same. Name: for example `talentlens-prod`. Database password: generate a strong one and keep it in a password manager (it goes into `DATABASE_URL`, never into the repository). Region: the region nearest the Render region you will pick (Render and Supabase near each other, `architecture.md` section 2). Plan: Free.

**Schema:** applied only with `alembic upgrade head` (section 9, step 3). It creates the five tables, the indexes, the trigger that blocks updates of `role_versions`, and RLS on every table with no policies. Nothing is created by hand in the Table Editor. With Alembic's own `alembic_version` table (RLS turned on for it by migration 0001), the public schema holds **six** tables. A new project grants `anon` and `authenticated` full privileges on new public tables, so step 3b of section 9 revokes them once after the migration.

| # | Where (dashboard) | Setting | Wanted value | Notes |
|---|---|---|---|---|
| 1 | Authentication, URL Configuration | **Site URL** | The Vercel production URL | Not used by any flow today (no email links), but Supabase uses it as the default redirect. A new project starts with `http://localhost:3000` |
| 2 | Authentication, URL Configuration | **Redirect URLs** | `https://<project>.vercel.app/**` only | No localhost here: the development project keeps its own |
| 3 | Authentication, Sign In / Providers, Email | **Confirm email** | Off | S1-B2, D-18. A new project has it **on** by default (**owner checks**); with it on, Sign up would wait for an email the app never handles |
| 4 | Authentication, Password security | Minimum length 8; "Lowercase, uppercase letters, digits and symbols" | As D-46 | A new project starts at Supabase's default (6, no character rule), so this **must** be set; the frontend checks the same rules, but only Supabase enforces them against direct calls (S1-AC4, S1-AC20) |
| 5 | Authentication, Sessions / JWT | Access token lifetime | About 30 minutes (D-30), the value of the development project | Checklist item 3 |
| 6 | Authentication, JWT signing keys | ES256, current key | ES256 (D-44) | **Owner checks** that a new project signs with an asymmetric ES256 key. The backend accepts ES256 only: with the legacy HS256 secret every recruiter request would get 503 after a start (D-44, trade-off). Check the JWKS at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` shows an `ES256` key with a `kid`. 2026-12-16: the production JWKS shows ES256 (owner reported) |
| 7 | Authentication, Rate Limits | Sign-ups and sign-ins per hour, token refreshes | Keep the defaults or lower sign-ups | The sign-up page is public; every new account can create `MAX_ROLES_PER_USER` roles of up to `MAX_APPLICATIONS_LIMIT` applications each, and each application costs an evaluation. The prepaid credit is the hard cap; the sign-up limit slows abuse |
| 8 | Project Settings, Data API (or API settings, "Enable Data API") | **Data API (PostgREST) off** | Off | Verified in the code: the frontend uses `getSupabaseClient().auth` only (sign up, log in, log out, session, refresh; `features/auth/api.ts`, `useAuthSession.ts`, `lib/api/request.ts`, `lib/supabase/session.ts`) and never `.from()`, `.rpc()`, `.storage`, or realtime. The backend uses Postgres directly and the Storage API over HTTP (`/storage/v1`), never `/rest/v1` or GraphQL (searched the whole repository outside `docs/`). RLS with no policies already blocks the anon key. **Owner checks** that turning the Data API off leaves Auth and Storage on (they are separate services in Supabase) by running the verification of section 9 after the switch. 2026-12-16: the production project has had the Data API off since it was created, and Auth and Storage worked through the whole verification run (owner reported). RLS with no policies is the second layer and the revoked grants of step 3b the first; the Data API off is the third |
| 9 | Storage, New bucket | Name `cvs`; **Public bucket off**; restrict file types to `application/pdf`; file size limit 5 MB (`MAX_CV_SIZE_MB`); **no** storage policies | As `architecture.md` section 6 and the development bucket | Compare with the development bucket's settings. The name must match `SUPABASE_STORAGE_BUCKET` (default `cvs`). No policy at all: only the service key reaches the bucket (S1-AC13). Checklist item 5 |
| 10 | Connect (Database) | Connection string type | **Transaction pooler** (Supavisor, port 6543) of the production project | `core/db.py` is built for transaction mode (statement caches off, unique statement names; advisory locks are transaction-level, D-48). The direct connection is IPv6-only unless the IPv4 add-on is bought (**owner checks**; checklist item 4), so the pooler is the safe choice from Render. The same string is used once from the development machine for `alembic upgrade head` |
| 11 | Database, pooler settings | Pool size | Leave the default | The backend holds at most `DB_POOL_SIZE` = 5 connections (`max_overflow=0`), plus Alembic's single `NullPool` connection when run by hand. **Owner checks** the pooler's client limit for the plan; 5 is far below it |
| 12 | Project Settings, General | Region | Note it, choose the nearest Render region | Checklist item 1 |
| 13 | Project home | Free-project pause after inactivity | Note the rule | Checklist item 13; sections 2.4 and 2.6 |
| 14 | Project Settings, API keys | Copy the Project URL, the anon (publishable) key, and the service role key | For Vercel (URL, anon key) and Render (URL, service key) | The service key goes to Render only, never to Vercel (NFR-17) |

---

## 6. AI settings

### 6.1 The time budget against the lease

From `core/constants.py` and `core/config.py`:

```
EVALUATION_MAX_ATTEMPTS × AI_CALL_TIMEOUT_SECONDS + (EVALUATION_MAX_ATTEMPTS − 1) × AI_RETRY_DELAY_SECONDS
= 2 × 60 + 1 × 2 = 122 s  <  CLAIM_LEASE_SECONDS = 150 s
```

Confirmed in the code: each attempt runs inside `asyncio.timeout(AI_CALL_TIMEOUT_SECONDS)` (`integrations/ai/client.py`, `OpenAiEvaluator.attempt`), the SDK's retries are off (`max_retries=0`), and the loop sleeps `ai_retry_delay_seconds` only between attempts. The 28 s left over covers the claim transaction, the final write, and clock differences.
### 6.2 If Render sets the values differently

Both are settings, so an environment variable on Render overrides them. Since batch F, the first two rows below stop the start-up instead (section 6.3); the third is still allowed.

| Override | Example | What happens |
|---|---|---|
| `CLAIM_LEASE_SECONDS` lowered below 122 | 100 | A slow evaluation's claim expires while it still runs. On the next poll the same worker (or another instance) claims the same candidate again with a new token and starts a **second paid request**. The first one's guarded write then fails its token check and is discarded (S5-E11). Result: double cost and a wasted slot, no wrong data |
| `AI_RETRY_DELAY_SECONDS` raised | 40 (2 × 60 + 40 = 160) | The same: the budget passes the lease |
| `CLAIM_LEASE_SECONDS` raised to 300 or more | 300 | Safe against double calls, but a claim abandoned by a restart is never claimed again inside the 5-minute stuck window: every restart mid-evaluation ends in "Timed out" |
| `AI_RETRY_DELAY_SECONDS=0` | 0 | Safe (the tests use it) |

`AI_CALL_TIMEOUT_SECONDS` and `EVALUATION_MAX_ATTEMPTS` are spec constants, not settings, so Render cannot change them.

### 6.3 Start-up check (implemented in batch F; backlog Day 24, item 1)

Built as `Settings.evaluation_ends_before_the_lease` with the helper `evaluation_time_budget_seconds` in `core/config.py`. One difference from the sketch below: it raises `SettingsError` itself, not `ValueError`, because a whole-settings error has no field name and `get_settings()` builds its message from the field name of each error (`detail["loc"][0]`, which would fail on an empty location). The message names the four values and gives the budget and the lease in seconds (no secret among them). Tests: `test_default_lease_and_retry_delay_start` and `test_lease_not_above_the_evaluation_budget_stops_start_up` (leases 100 and 122) in `tests/core/test_config.py`. The optional second rule (lease below the stuck window) was not added. The sketch, as first proposed:

```python
evaluation_budget = (
    EVALUATION_MAX_ATTEMPTS * AI_CALL_TIMEOUT_SECONDS
    + (EVALUATION_MAX_ATTEMPTS - 1) * self.ai_retry_delay_seconds
)
if evaluation_budget >= self.claim_lease_seconds:
    raise ValueError("claim_lease_seconds")  # reported by name only, as today
```

`get_settings()` already turns any validation error into `SettingsError` with the setting names only, so the app refuses to start and no value is printed. Two tests: the default values start; `CLAIM_LEASE_SECONDS=100` stops the start-up and names the setting. Optionally also require `claim_lease_seconds < PROCESSING_STUCK_AFTER_MINUTES × 60`, so a reclaim is still possible after a restart (the third row above); that is a new rule for the owner to decide. Add the check to the deployment checklist (`architecture.md`).

### 6.4 Is a request we cancel still billed? (backlog Day 24, item 2)

**Not settled by OpenAI's documentation.** What I found (2026-12-14):

- OpenAI's docs say nothing explicit about a plain (not streamed, not background) Responses API request that the client abandons. Our attempts are exactly that: `responses.create` without `stream` or `background`, cancelled by `asyncio.timeout` or by `worker.stop()`, which closes the connection.
- The Batch API guide says that after a cancel, "completed work is still billed" ([Batch API](https://developers.openai.com/api/docs/guides/batch)). It is about batches, not our case.
- Only background responses can be cancelled through the API (`/responses/{id}/cancel`, [Cancel a response](https://developers.openai.com/api/reference/resources/responses/methods/cancel), [Background mode](https://developers.openai.com/api/docs/guides/background)). No billing rule is stated there either.
- An OpenAI support answer on the community forum says that when a stream is cancelled, usage "is still recorded on our backend" ([Cancelling Stream Does Not Show Usage](https://community.openai.com/t/cancelling-stream-does-not-show-usage/1377768/2)). Community threads report being billed after a client-side disconnect on a non-streamed request ([Received RemoteDisconnected but still got billed](https://community.openai.com/t/received-remotedisconnected-but-still-got-billed-large-requests-for-gpt-4-almost-always-fail/271926)) and say that only closing a **stream** stops further output billing, while the input is always billed ([Api Billing for streaming if I close connection midway](https://community.openai.com/t/api-billing-for-streaming-if-i-close-connection-midway/624323)). These are not official.

**Working assumption for planning:** a cancelled attempt is billed in full (input, plus whatever output the model produces after we disconnect). The worst case of one evaluation is then two full attempts, about 2 × $0.01 to $0.04 at the D-36 estimate, which the prepaid credit caps. To measure instead of assume (**owner checks**, costs a cent): after the verification run, compare the OpenAI usage page with the token counts in the Render log (`ai: candidate … attempt N … input_tokens=…`); a timed-out attempt logs `request_id=None` and no tokens, so any usage beyond the logged sum is the billed cancelled work.

**First comparison (2026-12-16, owner reported): still not settled.** The OpenAI usage page showed 19 requests and 65,277 tokens for the day, $0.18 in total (about $0.01 per evaluation, below the D-36 estimate of $0.02 to $0.04). The Render log of the last hour showed 16 calls with 45,784 input and 11,628 output tokens. So about 3 requests are not in that log window. The cause is not established (one possible reading, a **hypothesis**: calls made before the hour that was read, or local runs, which share the key, D-90). Every logged call was "attempt 1 valid", so no cancelled attempt was seen in the log that was read. The comparison therefore does not settle whether a cancelled attempt is billed; the working assumption above stays (backlog, "The ~3 OpenAI requests not in the log window").

### 6.5 Other AI items for the owner

- **Key expiry:** the backlog says the key must be "a key without a 7-day expiry" (Other open items). **Owner checks** the key's expiry in the OpenAI dashboard; an expired key gives an authentication error, which the code does not retry and logs as `configuration_error` at ERROR level. Every evaluation then fails with "AI service unavailable". 2026-12-16: the key has no expiry; auto-reload is off and the low-balance email is on (owner reported).
- **Model and price** still current (checklist item 8).
- **Credit balance:** with auto-reload off, keep the balance at the amount you are willing to lose to abuse. When it runs out, evaluations fail with "AI service unavailable" (`quota_exhausted`, logged at ERROR) until it is topped up; the recruiter then presses Re-evaluate. There is no monthly cap; the prepaid credit is the limit (D-98).
- **Shared key:** development and production spend from one balance, and their usage is mixed in the OpenAI dashboard. A separate OpenAI *project* with its own key under the same account would keep one balance but split the usage view; the owner decided on the same key, so this is only a note.

---

## 7. Gaps before deploying

Each with the file and a one-line fix. Status after batch F (2026-12-14, not committed) in **bold** at the start of each item: **Fixed**, **Partly fixed**, **Decided**, **Removed**, or **Open**. Batch F fixed gaps 2 (partly), 3, 4, 5, and 9.

1. **Removed (v0.3).** The shared-database gap of v0.2 no longer applies: production has its own Supabase project (D-90, D-48). The number is kept so the other gaps keep theirs.
2. **Fixed (2026-12-20, D-96: the policy is enforced in production; development stays Report-Only; earlier: Partly fixed, Report-Only until Day 25).** **No Content-Security-Policy and no security headers.** File: `frontend/next.config.ts`. Fix: add `headers()` with the policy and headers of section 4.3, built from the two URLs (as constants of the config file or from `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL`). *Batch F:* `frontend/src/lib/securityHeaders.ts` and `next.config.ts`; the four simple headers are enforced, the policy is Report-Only; test `src/lib/securityHeaders.test.ts`. The switch to enforcing is in the backlog (Day 25).
3. **Fixed.** **No start-up check of the AI budget against the lease.** File: `backend/app/core/config.py`. Fix: the `model_validator` of section 6.3, with two tests in `tests/core/test_config.py`. *Batch F:* done as section 6.3 describes.
4. **Fixed.** **Python version not pinned for Render.** File: none in the repository (`backend/.python-version` missing). Fix: set `PYTHON_VERSION` in the Render environment, or commit `backend/.python-version` with the local 3.13 release. *Batch F:* `.python-version` with `3.13.14` at the **repository root**, where Render's docs say it is read (section 2.1), not in `backend/`.
5. **Fixed (the import; the transitive versions stay unpinned by design).** **Transitive dependencies are not pinned, and one is imported directly.** File: `backend/pyproject.toml`; `backend/app/integrations/ai/client.py` does `import httpx2`, which is not declared (it arrives through `openai==3.37.0`, `httpx2>=2.12.0,<3`; 2.16.0 is installed locally). Render's `pip install .` may resolve newer versions of every unpinned package than the development machine (**Contradiction:** `architecture.md` section 10, "Setup facts", says exact pins "keep the machine and Render in line", which holds for direct dependencies only). Fix: add `"httpx2==2.16.0"` to `dependencies`, and optionally build with a constraints file made from `pip freeze` of the tested environment. *Batch F:* `httpx2==2.16.0` (the version `pip show` reports in the venv) is in the runtime `dependencies`, because `app/` imports it; the tests import it too. `architecture.md` section 10, "Setup facts", now says the pins cover direct dependencies only. The constraints file was not added.
6. **Open (owner, in the dashboards).** **`FRONTEND_ORIGIN` and `NEXT_PUBLIC_API_URL` point at localhost in the example files.** Files: `backend/.env.example`, `frontend/.env.example`. Fix: none in code (correct for development); set the production values in Render and Vercel (section 1). Listed so it is not forgotten.
7. **Open (owner, in the dashboard).** **Supabase Site URL** of the new project starts as localhost. Where: the production project's dashboard. Fix: section 5, rows 1 and 2.
8. **No change needed (v0.3).** v0.2 listed the documents that described a separate production project as out of date. Under D-90 they are right: D-48, `architecture.md` section 2 ("Production deployment"), and checklist item 15 say a separate project, and say it unchanged. *Batch F:* D-90 records the decision; architecture section 2 gained the keep-warm ping row and steps 6 and 7 (bucket, Data API, ping).
9. **Fixed.** **`/health` answers GET only.** File: `backend/app/main.py`. Fix: either configure the pinger and the uptime monitor to use GET (no code change), or declare the route with `@app.api_route("/health", methods=["GET", "HEAD"])`. *Batch F:* the route answers GET and HEAD (a separate HEAD route kept out of the OpenAPI schema, section 2.6); test `test_health_answers_head` (`tests/test_health.py`), which failed with 405 before the change. Section 2.6 says what `/health` does and proposes a separate database check.
10. **Open (backlog Day 24).** **Request id in the logs (NFR-27) still undecided.** File: `backend/app/core/errors.py` (`handle_unexpected_error`). Fix: decide checklist item 18 / the Day 21 backlog item before launch: add a request id to the error handler and log lines, or change NFR-27 to accept the gap.
11. **Open (backlog Day 24, two items with their checks).** **Two production settings unverified on Linux:** `FORWARDED_PROXY_HOPS` (section 4.4) and `PDF_JOB_MEMORY_LIMIT_MB` (section 2.5). File: none (settings). Fix: the checks of section 9, step 9 (rows 3, 7, and 10); change the setting on Render if a check fails. *2026-12-16 (owner reported):* `FORWARDED_PROXY_HOPS` is **settled** (1 is right, row 7). `PDF_JOB_MEMORY_LIMIT_MB` stays **open**: a 1-page 4.55 MB PDF passed (row 3), but a real multi-page CV was not tried, and memory cannot be measured on the free plan (row 10).
12. **Decided (D-95, 2026-12-20; earlier D-90 and D-93).** **Render plan.** Free **without** a ping; cold starts accepted; Starter before the first real customer, or earlier on condition (a) or (b) of section 2.4. The keep-warm ping was removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy, so condition (c) is resolved as not allowed. The ping was never stable: it failed for about 2.5 hours on 2026-12-16, the 2026-12-17 check was a snapshot, and its last execution on 2026-12-18 at 11:00 failed (section 2.4).
13. **Partly done (2026-12-21; earlier: Open).** **Backlog prerequisites for the public link** (not code, listed so the launch would wait for them). History: the list was the full backend suite (backlog Day 21), the browser checks of checklist items 16 and 17, and the real 5 MB CV on Render free (backlog Day 24; partly done on 2026-12-16 with a 1-page file). Current state: the full backend suite was run before deployment (owner reported); the repository and the demo link are public since 2026-12-21; the browser checks of checklist items 16 and 17 and the real multi-page CV on Render stay open (backlog). The production project started empty, so no data cleanup was needed there (section 8).
14. **Fixed by hand (2026-12-16, owner reported).** **`anon` and `authenticated` had full privileges on every public table of the production project.** A new Supabase project grants them by default; the owner found it on all 6 public tables and revoked the grants by hand. Where: the production project's SQL editor (no file in the repository). The canonical text is step 3b of section 9.

No gap found for: a missing health endpoint (it exists), hard-coded backend or Supabase URLs in the code (none; only the example files), CORS methods (all used methods are allowed), the access log (off twice), the Data API (unused).

---

## 8. Data cleanup

**Not needed for the production project.** It is new and starts empty (D-90): no test accounts, roles, applications, or files. The only data created there before the launch is the verification run's (section 9, step 9): delete its role from the app and its account in the dashboard (row 12). Owner decision (2026-12-21): the test role, account and fictional test data stay in production as the public demo (backlog, "Delete test accounts and test applications" is Dropped); the cleanup, first deferred on 2026-12-16 until after the Day 28 portfolio screenshots, is not done.

**Optional: the development project.** It holds test accounts, test roles, applications, CV files, and leftovers of crashed tests under random user ids (D-48). Nothing public reaches it, so cleaning it is housekeeping, not a launch step. The queries below are **written, not run**; run them in the **development** project's SQL editor, read first, and:

- Do it with **no backend test run in progress** (test rows live under random user ids with no account; the orphan delete below would remove them mid-test).
- Keep the accounts you still use for development.

### 8.1 Find (development project)

```sql
-- A. Every account, newest first: decide which are test accounts.
select id, email, created_at, last_sign_in_at
from auth.users
order by created_at desc;

-- B. Roles per owner, with the account if one exists. Rows with no email are
--    leftovers of crashed tests (random user ids with no account, D-48).
select r.user_id, u.email, count(*) as roles,
       min(r.created_at) as first_role, max(r.created_at) as last_role
from roles r
left join auth.users u on u.id = r.user_id
group by r.user_id, u.email
order by u.email nulls first;

-- C. Candidates per role and status (the applications to remove with their roles).
select r.user_id, r.id as role_id, r.title, c.status, count(*) as candidates
from candidates c
join roles r on r.id = c.role_id
group by r.user_id, r.id, r.title, c.status
order by r.user_id, r.id;

-- D. Files already waiting for the cleaner.
select count(*) as waiting, min(delete_after) as oldest from file_cleanup;

-- E. Files in the bucket that no candidate and no cleanup row points to
--    (left by a crash between upload and insert, or by manual tests).
select o.name, o.created_at
from storage.objects o
where o.bucket_id = 'cvs'
  and not exists (select 1 from candidates c where c.cv_path = o.name)
  and not exists (select 1 from file_cleanup f where f.path = o.name)
order by o.created_at;
```

(Candidate names, emails, and CV text are deliberately not selected; the ids and counts are enough to decide.)

### 8.2 Delete (development project)

1. **Roles of real (signed-up) test accounts:** sign in as each test account in the app and delete its roles from the role page. This is the normal path: it copies the CV paths into `file_cleanup` and removes the files after the commit (S2-B10), so nothing is left in storage. There is no foreign key from `roles.user_id` to `auth.users`, so deleting an account first would leave its roles behind as orphans; always delete the roles first.
2. **The test accounts themselves:** Supabase dashboard, Authentication, Users, select the account, Delete user.
3. **Orphan rows of crashed tests** (query B, no email). There is no app path for them. In the SQL editor, in one transaction, with the backend running so its cleaner removes the files within `FILE_CLEANUP_INTERVAL_MINUTES`:

   ```sql
   begin;
   insert into file_cleanup (path, delete_after)
   select c.cv_path, now()
   from candidates c
   join roles r on r.id = c.role_id
   where not exists (select 1 from auth.users u where u.id = r.user_id)
   on conflict (path) do nothing;

   delete from roles r
   where not exists (select 1 from auth.users u where u.id = r.user_id);
   -- the cascade removes their versions, candidates, and evaluations
   commit;
   ```

   This is a manual write outside the owner modules (`architecture.md` section 10, "Who writes which table"); it is a one-off maintenance step, the owner's call. The cleaner that removes the files is the **local** backend's, pointed at the development project, so it has to be running (the worker can be off: the cleaner runs regardless, D-54).
4. **Orphan files** (query E): delete them in the dashboard (Storage, `cvs`, select, Delete), or by adding them to `file_cleanup` with `delete_after = now()` so the cleaner removes them. Do **not** `delete from storage.objects` directly: **owner checks** Supabase's docs, which as far as I know say that removing the metadata row does not remove the stored file.
5. **Check:** run queries B to E again. Expected: B shows only accounts that stay; D is 0 after one cleaner interval; E is empty.
6. Not affected: OpenAI holds no stored responses (`store=false`, D-55; abuse-monitoring logs expire within 30 days); Render logs hold candidate ids only.

---

## 9. Deployment order

Each step: what to click or type, how to verify it, and how to undo it. Supabase "production project" means the new project of section 5; "development project" the existing one.

### Step 0. Local preparation (owner, before any dashboard)

1. Review and commit batch F (section 7) to `main`.
2. Run the full backend suite (against the **development** project, as always, D-48) and the frontend tests, lint, and build, following the standing test rule of CLAUDE.md section 6. The last measured full backend run was 58 min 49 s on 2026-10-29.
3. Push `main`.

*Rollback:* none needed; nothing is deployed.

### Step 1. OpenAI dashboard

1. API keys: open the development key; note its expiry. If it expires, create a key with no expiry (or the longest available) in the same project, and use the new one in both places (local `backend/.env` and Render, D-90).
2. Billing: confirm auto-reload is **off**, the low-balance email is **on**, and the balance is the amount you accept to spend (D-90).
3. Limits (project): optionally restrict the key's project to the model `gpt-5.6-terra`.
4. Models page: confirm `gpt-5.6-terra` and its price (checklist item 8).

*Rollback:* revoke a new key; billing settings switch back.

### Step 2. Supabase: create the production project

1. New project (section 5, "Create"): name, a generated database password kept in a password manager, the region, Free plan. Wait until it is ready.
2. Authentication settings, section 5 rows 3 to 7: Confirm email off; password minimum 8 with all four character sets; access token lifetime as in development; check ES256 signing keys and the JWKS; review the rate limits.
3. Storage: create the bucket `cvs`, section 5 row 9 (private, PDF only, 5 MB, no policies).
4. Leave the Data API **on** for now (switched off in step 7, after a first working run, so a failure can be told apart). **Contradiction (2026-12-16):** the production project has had the Data API **off** since it was created (owner reported), so this order was not followed; Auth and Storage worked through the whole verification run anyway (step 7).
5. Copy (row 14): the Project URL, the anon key, the service role key, and the transaction pooler connection string (row 10) with the database password filled in.

*Verify:* `https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` (the new project) shows one key with `"alg": "ES256"` and a `kid`.

*Rollback:* every setting is a toggle or a field. The whole project can be deleted (Project Settings, General, Delete project) and created again; nothing depends on it yet.

### Step 3. Apply the schema to the production project

From `backend/` on the development machine, in PowerShell with the venv active. The production string goes only into this terminal session, **never** into `backend/.env`:

```powershell
$env:APP_ENV = "production"
$env:DATABASE_URL = "<production transaction pooler string>"
alembic upgrade head
alembic current
Remove-Item Env:DATABASE_URL, Env:APP_ENV
```

Environment variables take precedence over `backend/.env` (pydantic-settings), so Alembic connects to the production project while every other setting comes from the development `.env`. `APP_ENV=production` also makes the D-48 guard refuse a `pytest` started by mistake in this window. Close the terminal afterwards. If the migration fails through the transaction pooler, use the session pooler string (port 5432) for this one run (**owner checks**; development ran its migrations through its own `DATABASE_URL`).

*Verify:* `alembic current` prints `0003 (head)`. In the production project's Table Editor: `roles`, `role_versions`, `candidates`, `evaluations`, `file_cleanup`, each empty, each with RLS enabled. The sixth public table, `alembic_version`, also has RLS enabled (migration 0001).

*Rollback:* `alembic downgrade base` with the same two variables (drops the tables; the project is still empty), or delete the project.

### Step 3b. Revoke the default grants of `anon` and `authenticated` (production SQL editor)

**Run once in the production SQL editor after `alembic upgrade head`; not run by any tool** (not by Alembic, not by the tests, not by the backend).

Why: a new Supabase project gives the roles `anon` and `authenticated` full privileges on new tables in the `public` schema by default. On 2026-12-16 the owner found this on all 6 public tables of production and fixed it by hand (owner reported). Nothing in the app uses these two roles for data: the frontend uses Supabase Auth only, the backend connects with `DATABASE_URL` and reaches Storage with the service key (section 5, row 8).

**This exact text is a reconstruction** of what the owner ran by hand, written afterwards from the description. **Owner to compare** it with what was run and confirm, or correct it here.

```sql
-- 1. Remove what anon and authenticated already have in public.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

-- 2. Future objects in public get no grants for anon and authenticated.
--    "for role postgres": the role that creates the tables (Alembic connects with the
--    DATABASE_URL user; postgres, verified 2026-12-16). Repeat the three lines for any
--    other role that creates objects in public (for example supabase_admin, if the
--    SQL editor's role is allowed to alter its defaults; owner checks).
alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
```

*Verify:*

```sql
-- A. Grants left for anon or authenticated on public tables. Expected: 0 rows.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

-- B. RLS on every public table. Expected: 6 rows, relrowsecurity true on each
--    (alembic_version, candidates, evaluations, file_cleanup, role_versions, roles).
select c.relname, c.relrowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;
```

Expected result: query A gives **0 rows**; query B gives `true` for all **6** public tables.

*Verified on 2026-12-16 (owner reported):* all six public tables are owned by `postgres` (Alembic creates them as `postgres`), and a grants query for `anon` and `authenticated` on schema `public` returned 0 rows. **Still unconfirmed:** whether `alter default privileges` must also cover `supabase_admin`.

*Why it stays manual (D-94):* new Supabase projects grant `anon` and `authenticated` full privileges on public tables by default; revoking that is project setup, not application schema, so it is a documented manual step and not an Alembic migration.

Three layers keep the public key away from the data: (1) no grants for `anon` and `authenticated` (this step); (2) RLS with no policies on every public table (the migrations); (3) the Data API off (step 7, section 5 row 8).

*Rollback:* the same statements with `grant ... to anon, authenticated` in place of `revoke ... from anon, authenticated` (and `grant` in the `alter default privileges` lines) bring back Supabase's defaults. Needed only if something that relies on those roles breaks; nothing in the app does today.

*Keep in mind:*

- Repeat this step for **any future new Supabase project** (a new production project, or a recreated one).
- Alembic migrations that add tables later rely on the default privileges of part 2 staying in force. After such a migration, run queries A and B again.


### Step 4. Render dashboard

1. New, Web Service, connect the GitHub repository, branch `main`.
2. Name: choose it so the URL is predictable (`https://<name>.onrender.com`). Region: nearest the production Supabase region.
3. Root Directory `backend`, Runtime Python 3, Build Command and Start Command of section 2.1.
4. Instance type: **Free** (D-90).
5. Environment, the production list (section 1.1):

   | Name | Value |
   |---|---|
   | `APP_ENV` | `production` |
   | `FRONTEND_ORIGIN` | `https://<planned-vercel-project>.vercel.app` (corrected in step 6 if it differs) |
   | `DATABASE_URL` | the production transaction pooler string (step 2) |
   | `SUPABASE_URL` | the production Project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | the production service role key |
   | `OPENAI_API_KEY` | the development key (D-90) |
   | `AI_MODEL` | as development (`gpt-5.6-terra`) |
   | `AI_REASONING_EFFORT` | as development (`low`) |

   Nothing else: the tuning values keep their defaults, and `WORKER_ENABLED` stays unset (`true`). Do not set `PYTHON_VERSION`: `.python-version` at the repository root pins 3.13.14, and the variable would take precedence over it.
6. Advanced: Health Check Path `/health` (if the free plan offers it); Auto-Deploy on.
7. Create the service and watch the deploy log.

*Verify:* the build log installs Python 3.13.14; the run log shows `Application startup complete` with no `SettingsError` line (a missing or inconsistent setting is named there, without its value). `https://<name>.onrender.com/health` in a browser shows `{"status":"ok"}`.

*Rollback:* Render, the service, Rollback to the previous deploy; or Suspend the service (stops the worker at once); or Delete it. Nothing in the database depends on it.

### Step 5. Vercel dashboard

1. Add New, Project, import the repository.
2. Root Directory `frontend`; framework Next.js; build settings default; Node.js version 24.x (Settings, General).
3. Environment Variables, Production: `NEXT_PUBLIC_API_URL=https://<name>.onrender.com`, `NEXT_PUBLIC_SUPABASE_URL` (production Project URL), `NEXT_PUBLIC_SUPABASE_ANON_KEY` (production anon key).
4. Deploy. Then Settings, Git: decide on preview deployments (section 3).

*Verify:* the build passes; the production URL opens the Log in page; in developer tools (Network, the document, Response Headers) the four enforced headers and `Content-Security-Policy` (`Content-Security-Policy-Report-Only` before D-96, 2026-12-20) are present, the policy naming the Render and the production Supabase origins.

*Rollback:* Deployments, an earlier deployment, Promote to Production (Instant Rollback). A changed `NEXT_PUBLIC_*` value needs Redeploy (the CSP origins too: they are read when the config is loaded at build).

### Step 6. Connect the two

1. If the Vercel production URL differs from the planned one: Render, Environment, set `FRONTEND_ORIGIN` to it exactly (no trailing slash); Render redeploys.
2. Production Supabase project, Authentication, URL Configuration: Site URL = the Vercel URL; Redirect URLs = `https://<project>.vercel.app/**` (section 5, rows 1 and 2).

*Verify:* on the Vercel site, the network calls to the Render URL have no CORS error.

*Rollback:* restore the previous values.

### Step 7. Data API off

Production Supabase project: turn the Data API off (section 5, row 8), then repeat verification rows 1 and 9 of step 9 to show Auth still works.

*Result (2026-12-16, owner reported):* the Data API was off from the project's creation (see the Contradiction in step 2); rows 1 and 9 of step 9 worked with it off.

*Rollback:* turn it back on.

### Step 8. Keep-warm ping

**Status: removed on 2026-12-20 (job deleted); it conflicted with Render's Acceptable Use Policy (D-95).** Do not create a ping for a new deployment; the free service runs without one and accepts cold starts (section 2.3), and moves to Starter before the first real customer. The steps below and the result of 2026-12-16 are kept as the record.

1. **Read Render's terms first** (condition (c) of D-90): Render's Terms of Service and its acceptable-use policy, and the free instance documentation, for any rule about automated requests that keep a free service awake. If a rule forbids it, do not create the ping: move the service to Starter (Settings, Instance Type) instead. Note what you found and where in the D-90 entry or the backlog.
2. Create the monitor in an external service (for example UptimeRobot or cron-job.org): URL `https://<name>.onrender.com/health`, method GET (HEAD also works), every 10 minutes, alert by email when it fails.
3. Check the Render workspace has no other free web service (the hours cap, section 2.4).

*Verify:* after an hour, the Render log shows no shutdown and restart; the monitor shows the checks as up.

*Result (2026-12-16, owner reported):* the monitor is a cron-job.org job (`GET /health` every 10 minutes, email on failure and on "job disabled"), created about 17:15. Item 1 was not done before it: Render's docs were read by the assistant, its Terms of Service and acceptable-use policy were not (D-90 condition (c), section 2.4, still open). The first two hours passed the check; from 19:30 the pings failed through the last failed run before 22:10, the service slept from 19:35:17 until its restart at 22:04:50, and the 22:10 run was the first success after it (section 2.4, "The keep-warm ping as run"). Response saving is now on in cron-job.org. Owner decision D-93: keep the ping, check the outcome on 2026-12-17.

*Result (2026-12-18 to 2026-12-20, owner reported):* the job's last execution, on 2026-12-18 at 11:00, failed with "output too large", and the job was then inactive. On 2026-12-20 the owner deleted it (D-95). Item 1 was then done by the owner: Render's Acceptable Use Policy, read conservatively, does not allow the ping (D-95 quotes items 3, 7, and 9).

*Rollback:* pause or delete the monitor (done: deleted on 2026-12-20).

### Step 9. Verification

Use a private browser window for the candidate side. Watch the Render log and the browser console (CSP reports) during the run.

| # | Action | Expected |
|---|---|---|
| 1 | Sign up with a new test account (name, email, strong password) | Lands on Roles; a weak password is refused with the checklist message (Supabase's rule of section 5 row 4 is set) |
| 2 | Create a role with criteria; turn on accepting applications; Copy link | The link is `https://<vercel>/apply/<token>` |
| 3 | Open the link in a private window; apply with a real English PDF CV (several pages, close to 5 MB) | "Application received". Proves the upload, the PDF child within 10 s, the memory limit, and the language detector on Render. An unreadable-file answer here is D-90 condition (b): try twice more, then move to Starter if it repeats (backlog Day 24) |
| 4 | Back in the recruiter window, open the candidate list | `processing`, then `evaluated` within about a minute; the Render log shows `ai: candidate <id> attempt 1 valid request_id=… input_tokens=…` and `worker: candidate <id> evaluated` |
| 5 | Open the candidate: Evaluation, CV viewer, Open in new tab, Download CV | The PDF shows in the frame; the console shows no CSP report for the frame (`frame-src`); the download is named "CV - <name>.pdf" |
| 6 | Re-evaluate once | A second evaluation appears in History |
| 7 | Rate limit and forwarded IP: send 6 requests to `POST https://<name>.onrender.com/public/roles/<made-up-token>/applications` from one machine, each with a **different** made-up `X-Forwarded-For` header, then one from a phone on mobile data | Requests 1 to 5 get an answer that is not 429 (`role_closed`, or `validation_failed` / a CV error if the body is empty: the limit is checked first, before the body is read, `applications/router.py`), the 6th gets `rate_limited` (429): the spoofed left entries were ignored. The phone's first request is not 429: it has its own counter. If the phone gets 429, Render adds more than one hop; set `FORWARDED_PROXY_HOPS` accordingly and repeat. Nothing is stored and no address is logged (D-37). The counters reset on the next deploy or restart |
| 8 | Delete the candidate | Gone from the list; in the production project's Storage, the file under `cvs/<role_id>/` is gone, and `select count(*) from file_cleanup;` in its SQL editor gives 0 |
| 9 | Sign out | Back on Log in; opening `/roles` again goes to Log in |
| 10 | Render metrics | Memory peak during row 3 noted against the 512 MB of the free instance (section 2.5) |
| 11 | OpenAI usage page | The cost of rows 4 and 6 matches the logged token counts (section 6.4) |
| 12 | Clean up | Delete the test role in the app, then the test account (production project, Authentication, Users). Not done: owner decision 2026-12-21, the test data stay in production as the public demo (result row 12) |
| 13 | Honeypot and autofill (D-91, D-92; do it before row 12, on the test role of row 2): apply from a browser with autofill / a password manager on, letting it fill the form, with a **new** email (one that has not applied to this role, so the duplicate rule, S3-B6, cannot hide the result) | Expect a stored candidate (it appears in the recruiter's list) **and** no `application: honeypot filled, application discarded` line in the Render log for it. If the line appears, a tool ticked the honeypot checkbox: note the browser and the password manager in the backlog item "Honeypot and autofill on a real phone", and see the fallback item there |

**Results of the first run (2026-12-16, all owner reported; I could not check them).** One line per row of the table above.

| # | Result |
|---|---|
| 1 | Sign up worked; the console was clean. A weak password (`abc123`) was refused on sign-up. This does not show which check refused it: the frontend applies the same rules before Supabase is called, so Supabase's own rule (section 5, row 4) is still unconfirmed (section 10, item 3) |
| 2 | Create role and Copy link worked |
| 3 | A 4.55 MB, 1-page PDF (a test CV with a large embedded image; its text layer can be extracted) was accepted and evaluated in about a minute on Render free. D-90 condition (b) was **not triggered by this test**. **Caveat:** a 1-page PDF padded with an image is not a real multi-page text CV; the PDF child's time limit and memory limit on a real multi-page CV are **still untested** (backlog, "A real multi-page CV on Render") |
| 4 | `processing`, then `evaluated` in about a minute each, for 10 test applications and later more; no "Timed out", no ERROR line in the Render log, every call "attempt 1 valid" |
| 5 | Evaluation, the CV viewer, Open in new tab, and Download CV worked; the console showed only the known "preloaded CSS not used" warnings. "Download CV" (page header) and "Download" (above the viewer) saved the file as "CV - <candidate name>.pdf" (checked in Chrome). **Known limitation:** the download icon in the toolbar of the browser's own PDF viewer saves the file under its storage id (`<uuid>.pdf`), because the viewer shows the inline `view` link, which carries no name (D-53, `architecture.md` section 6), and the browser names the file after the link. Not a defect in the app's code; hiding that icon would also hide print, so no change is planned (backlog, "PDF viewer toolbar download saves with the storage id") |
| 6 | Re-evaluate worked: two evaluations in History (score 96, then 98) |
| 7 | 12 POSTs to the public applications endpoint with a made-up token, each with a different made-up `X-Forwarded-For`: the first 3 got 404 (the closed answer, `role_closed`, for an unknown token), the rest 429. So the spoofed left-hand entries are ignored and `FORWARDED_PROXY_HOPS=1` is right on Render (every request counted against the owner's one real address). **Contradiction:** the Expected column says requests 1 to 5 are not 429; the 429 came at the 4th. The code allows `APPLICATIONS_PER_IP_PER_HOUR` (5) attempts per address in a sliding hour; the likely reason (**hypothesis, not checked**) is that 2 earlier requests from the same address were still inside the hour. Separate counters per real visitor: confirmed informally (testers on other networks were not limited while the owner's address was); the phone on mobile data was **not tried** |
| 8 | The candidate disappeared from the list; the bucket's file count dropped by one (10 to 9); `select count(*) from file_cleanup;` gave 0 |
| 9 | Sign out reported fine |
| 10 | Not measurable: Render's application metrics (memory, CPU) are paid only. The dashboard shows the limits 512 MB and 0.15 CPU (section 2.4 says 0.1 from secondary sources: the Contradiction is noted there). Memory use on Linux stays unmeasured |
| 11 | OpenAI usage on 2026-12-16: 19 requests, $0.18 in total, about $0.01 per evaluation (below the D-36 estimate of $0.02 to $0.04). The Render log of the last hour showed 16 calls (45,784 input and 11,628 output tokens); the usage page showed 19 requests and 65,277 tokens, so about 3 requests are not in that log window. Cause not established; billing of cancelled attempts stays "not settled" (section 6.4) |
| 12 | **Not done, by owner decision (2026-12-21):** the test role, account and fictional test data stay in production as the public demo (backlog, "Delete test accounts and test applications" is Dropped). On 2026-12-16 the cleanup had been deferred until after the Day 28 portfolio screenshots |
| 13 | **Passed once** (D-92, Verified): a real tester using Chrome autofill (device and password manager unknown) applied after the checkbox was deployed; the candidate was stored and evaluated, and the Render log had no "honeypot filled" line after the fix. The real-phone check with password managers stays open (backlog) |

Also confirmed on 2026-12-16 (owner reported): see section 10, "Confirmed on 2026-12-16".

*Rollback of the whole deployment:* Suspend the Render service (the frontend then shows its load errors, applications are refused with the generic error), and roll the Vercel project back or remove its production domain. The production database keeps its rows; nothing has to be restored. The development project is not touched by any step except the local tests of step 0.

### Step 10. After the launch

- Keep an eye on D-90 conditions (a) and (b); either one moves the service to Starter. There is no ping to watch (removed on 2026-12-20, D-95). Move to Starter before the first real customer in any case (D-95).
- Day 25: read the console's CSP reports from the verification run and real use, then switch the policy to enforcing (backlog). Done: enforced since 2026-12-20 (D-96); after that deploy, check the console again on every page and the CV viewer (backlog).
- Tick the backlog items as each is done: "Production settings", "OpenAI key", the Day 24 items (`FORWARDED_PROXY_HOPS`, `PDF_JOB_MEMORY_LIMIT_MB`, the real 5 MB CV, the cancelled-request billing).

---

## 10. Could not verify (owner checks)

Still unverified after the first run (2026-12-16):

1. Render: Starter's price and size, the shutdown grace period, whether the free plan offers the health check setting and what a failing health check does to a running service, what blocked the keep-warm ping on 2026-12-16 and 2026-12-18 (section 2.4, hypothesis only; the ping is removed, D-95, so this no longer blocks anything), the visitor's whole wait on a cold start (only the app's own start, about 18 s, was read from the log; Render says 50 s or more), what a plain HTTP request to `onrender.com` gets, and the free workspace holding no other free service (section 9, step 8, item 3).
2. Render: memory use of this app on Linux (metrics are paid only), and the PDF job's time and memory limit on a real multi-page CV (D-90 condition (b); only a 1-page file was tried).
3. Supabase: the dashboard values of section 5 not listed under "Confirmed" below (I had no dashboard access; for example email confirmation, the password rule (a weak password was refused on sign-up, but possibly by the frontend's own check first, section 9, step 9, row 1), the token lifetime, the bucket settings, the Auth rate limits), the pooler client limit, whether Alembic ran through the transaction or the session pooler, IPv6-only direct connection, the inactivity pause rule and whether the worker's poll counts, deleting from `storage.objects`, the exact text of step 3b (a reconstruction), and whether its default privileges must also cover `supabase_admin`.
4. Vercel: HSTS on `vercel.app`, the project's Node version.
5. OpenAI: the model price (checklist item 8); billing of a cancelled non-streamed request (no official source, and the first comparison did not settle it, section 6.4); the ~3 requests not in the log window.
6. Nothing was run against the development or a production database, Supabase, OpenAI, Render, or Vercel while writing this file.

### Confirmed on 2026-12-16 (owner reported)

Each item was observed by the owner on the live system; I could not check it.

- **Supabase:** the region was checked and the transaction pooler works from Render; the Data API has been off since the project was created and Auth (and Storage) still work; the JWKS shows ES256; `anon` and `authenticated` grants were revoked by hand (step 3b); the six public tables are owned by `postgres` and the grants query returns 0 rows.
- **OpenAI:** the key has no expiry; auto-reload is off; the low-balance email is on; about $0.01 per evaluation on the day's test CVs.
- **Render:** `PORT` is 10000; HTTPS on the `onrender.com` URL works; the build used Python 3.13.14, taken from `.python-version` at the repository root, with Root Directory `backend` (build time 1 min 13 s for commit b9bfbb7); the dashboard shows 512 MB and 0.15 CPU for the free instance; the rate-limit test (section 9, step 9, row 7) shows that `FORWARDED_PROXY_HOPS=1` picks the real client address and ignores spoofed entries; data survived several restarts and spin-downs.
- **App:** a weak password (`abc123`) is refused on sign-up (which check refused it is unknown, section 9, step 9, row 1); on the candidate page, Open in new tab works, and "Download CV" and "Download" save "CV - <candidate name>.pdf" in Chrome (row 5).

### Confirmed on 2026-12-20 (owner reported)

Observed by the owner on the live system after the deploy of commit 25326ab; I could not check it.

- **CSP enforcing (D-96, "Verified"):** in Chrome with the console open, the response carries `Content-Security-Policy` (enforcing) and no Report-Only copy. Log in and the workspace after it, the roles list, the role page, the candidates list, the candidate page with its CV tab (the PDF in the iframe), "Download CV", the "Download" button above the viewer (both save "CV - <name>.pdf"), "Open in new tab", and the public application page showed no CSP violation. The console only had Next.js link-preload warnings ("resource was preloaded but not used", backlog). Not covered by this check: Sign up, Create and Edit role, History, the comparison, and the error and Not found pages.
- **CSP enforcing, remaining pages (D-96):** later on 2026-12-20, Sign up, Create role, Edit role, History, the comparison, and the Not found page showed no CSP violation. Still not covered by a console check: the error pages.
- **Open in new tab and blockers:** with Adblock Plus on, "Open in new tab" was blocked; with the extension off it worked. A blocker, not the CSP (backlog).
- **Chrome DevTools Issues** (not CSP, backlog, low priority): "A form field element should have an id or name attribute" on the app pages; "may soon delete state for intermediate websites" on the candidate page.

## Change history

Newest first.

- **Version:** 0.12 (2026-12-21, D-98, no new decision): the "Marks" line says who "I" and "the owner" are; section 0, item 2, and section 6.5, "Credit balance", point to D-98 (no monthly cap; the prepaid credit is the limit); section 4.3, `upgrade-insecure-requests` removed from the proposed policy block (not added, D-96); section 6.1, the note about the brief's setting name removed; section 7, gap 13 is partly done (the full backend suite run, the repository and demo link public since 2026-12-21; the browser checks and the real multi-page CV still open); section 8 and section 9, step 9, row 12 and its result: the test role, account and fictional test data stay in production as the public demo (owner decision 2026-12-21). No code, test, or `.env` file was changed.
- **Previous:** 0.11 (2026-12-20, D-96, no new decision): section 10, "Confirmed on 2026-12-20": the remaining pages (Sign up, Create and Edit role, History, the comparison, Not found) showed no CSP violation; only the error pages stay unchecked. Section 3: the Node.js row no longer cites the README. All owner reported. No code, test, or `.env` file was changed. 0.10 (2026-12-20, D-96 "Verified", no new decision): section 10, "Confirmed on 2026-12-20": the live check of the enforced CSP after the deploy of commit 25326ab, and the browser findings that are not CSP blocks (ad blocker on Open in new tab, two Chrome DevTools issues). All owner reported. No code, test, or `.env` file was changed. 0.9 (2026-12-20, D-96): the Content-Security-Policy is enforced in production; development keeps Report-Only; the policy text is unchanged and `upgrade-insecure-requests` is not added (section 4.3, gap 2 of section 7, step 5 of section 9, step 10). Code: `frontend/src/lib/securityHeaders.ts` and its test. No `.env` file was changed. 0.8 (2026-12-20, D-95): the keep-warm ping is **removed** (the owner deleted the cron-job.org job on 2026-12-20); it conflicted with Render's Acceptable Use Policy on the owner's conservative reading. The backend stays on Render free without a ping and accepts cold starts; Starter before the first real customer. Sections 0, 2.3, 2.4, step 8 of section 9, step 10, item 12 of section 7, and section 10. The record of the ping is corrected: the 2026-12-17 check was a snapshot, the job failed again on 2026-12-18 at 11:00, and the outage wording of 2026-12-16 is unified. All owner reported. No code, test, or `.env` file was changed. 0.7 (2026-12-17, no new decision, D-93 "Verified"): the keep-warm ping after its first failure (sections 0 and 2.4, item 12 of section 7): every run from 22:10 on 2026-12-16 through at least 12:40 on 2026-12-17 succeeded, and the service stayed awake for more than 14 hours (a snapshot, see 0.8). All owner reported. No code, test, or `.env` file was changed. 0.6 (2026-12-16, no new decision): more results of the first run (section 9, step 9, rows 1 and 5; section 10): the weak password `abc123` refused on sign-up, Open in new tab, the download name "CV - <candidate name>.pdf" in Chrome, the PDF viewer toolbar's download as a known limitation, and the Render build's Python 3.13.14. All owner reported. No code, test, or `.env` file was changed. 0.5 (2026-12-16, D-94): step 3b records the owner's check (all six public tables owned by `postgres`, 0 grant rows for `anon` and `authenticated`) and why the step stays manual; whether the default privileges must also cover `supabase_admin` stays unconfirmed. 0.4 (Day 24-25, first production deployment and verification, 2026-12-16, D-93): the results of the first verification run (section 9, step 9, "Results of the first run"); a new step 3b, the hardening SQL for the production database; the keep-warm ping as run on cron-job.org and its first failure (sections 2.4 and 9, step 8); the D-90 conditions with their evidence (section 2.4); section 10 lists only what is still unverified, and what was confirmed moved to "Confirmed on 2026-12-16". Every result is **owner reported**: I could not check the live system. No code, test, or `.env` file was changed. 0.3 (Day 24, batch F revised, 2026-12-14, D-90): production gets its own Supabase project (D-48 as written), the development OpenAI key, and Render free with a keep-warm ping. The shared-database gap and its two rules are removed; section 5 is the setup of the new project; section 2.6 says what `/health` does; section 8 is optional (development project only); section 9 follows the new order; section 7 marks what batch F fixed. 0.2 (batch F, first version, withdrawn by the owner: it recorded a shared Supabase project); 0.1 (Day 24, step 1, 2026-12-14): analysis and plan only. No code, config, or other document was changed to write it, and nothing was run against the database, Supabase, OpenAI, Render, or Vercel.
