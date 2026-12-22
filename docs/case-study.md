# TalentLens: Case Study

**Live demo:** <https://talent-lens-self-beta.vercel.app> (the backend runs on a free plan, so after a quiet period the first request can take up to about a minute while the server wakes up)
**Repository:** <https://github.com/Ez-Asqool/TalentLens>
**Stack:** Next.js on Vercel, FastAPI on Render, Supabase (Postgres, Auth, Storage), OpenAI

---

## 1. Summary

TalentLens helps a recruiter review candidates. The recruiter creates a role with clear criteria and shares a public link. Candidates apply with a PDF CV, and the AI evaluates each CV against the criteria. The AI helps, but the recruiter decides. The system never rejects, contacts, or ranks anyone on its own.

I built it alone. AI agents wrote most of the code, and I made the decisions and checked the work. It has been live since 2026-12-16, and the repository is public under AGPL-3.0.

## 2. Goal

I wanted to practise AI-native product engineering: one person building a whole product with AI agents. I used Claude chat to plan and write specs and prompts. Claude Code built, audited, and reviewed the code. Claude Design made the design system and screens. My job was to own the decisions, keep the documents true, and check the work.

## 3. The product

Reviewing CVs is slow and inconsistent. Two people read the same CV and reach different conclusions. They rarely write down why.

This is the core workflow:

1. A recruiter creates a role with required and preferred skills, minimum years, and custom criteria.
2. Candidates apply through the public link, with no account. They send a name, an email, and a PDF CV.
3. The AI evaluates the CV in the background. It gives a score from 0 to 100, a summary, strengths, gaps, interview topics, and relevant years. The system turns the score into a fit label.
4. The recruiter reviews, edits the criteria, re-evaluates, and compares 2 to 4 candidates.

I kept V1 small on purpose: English PDF CVs only, one recruiter per role, no OCR, no billing (`v1-scope.md`).

## 4. How I worked

I wrote the documents before any code, in this order:

- a one-page product brief: why;
- a V1 scope: what is in and out;
- feature specs 1 to 7, with numbered behaviours, acceptance criteria, and edge cases;
- an architecture document, from hosting to screens;
- a decision log with options and trade-offs, now 98 entries.

A `CLAUDE.md` file turned these documents into rules for the coding agent. Read the documents first. Build only what the spec says. Test against the acceptance criteria. Report what is covered and what is not. Commit only when asked.

I built each feature in two stages: the backend with its tests, then the frontend with component tests. After each stage I read the diff and ran the manual checks myself with real data.

## 5. Key technical decisions

**The queue is a status column with a lease (D-29).** A candidate in `processing` is a waiting job. A worker inside the FastAPI process claims the oldest one with a lock and a token, and saves the result only if it still holds the claim. It survives restarts and needs no queue service. But the worker runs only while the server is awake.

**Untrusted input, end to end (D-11, D-33, D-35, D-55).** Anyone can upload a PDF, so I treat the file, the CV text, and the AI answer as untrusted. The PDF is read in a separate process that is killed after a time limit, because a native library cannot be stopped from a thread (D-33). The prompt marks the CV text as data. A strict JSON schema shapes the answer, the backend checks every rule again, and the system derives the fit label from the score (D-22, D-35). A test CV with hidden instructions was ignored (D-61). Injection is reduced, not removed: a CV can only affect its own evaluation, which a person reads. I send `store=false` to OpenAI, but its abuse-monitoring logs can still keep a CV for up to 30 days. That is a documented gap (D-55).

**Prompts are versioned and tested like code (D-61, D-62).** Every evaluation stores the prompt version that made it. Before switching to `eval-v2`, I ran both versions on the same five test CVs and compared the results. `eval-v2` computed years from the dates, where `eval-v1` copied the totals written in the CV. A fingerprint of the whole request freezes a version once evaluations use it, so any change needs a new label. A read-only comparison tool is a dry run by default, so it cannot spend money by accident. The cost: even changing a constant inside a prompt needs a new version.

**Criteria versions never change (D-09, D-31, D-24).** Each criteria edit creates a new row in `role_versions`, and each evaluation stores the version it used, so an old score stays explainable. Comparison only works within one version. The cost is an extra table, and recruiters must re-evaluate candidates before comparing across versions.

**One door to the data (D-17, D-30, D-32, D-27).** The browser talks to Supabase only to sign up and log in. All data goes through the backend, which checks the user's token and filters every query by that user. A missing record and a record owned by someone else get the same answer. The Supabase Data API is off in production. CVs sit in a private bucket, reached only through links that expire within minutes. The trade-off: a copied token stays valid for about 30 minutes.

**Files and rows stay in step (D-31, D-32).** A database transaction cannot undo a file upload, and deleting a row does not delete the file. So before a CV upload, the backend adds a row to a small `file_cleanup` list, and the transaction that creates the candidate removes it. If the server stops in between, a cleaner deletes the unused file later. Deleting works the other way: the same transaction copies the file path to the list, the file is deleted after the commit, and the cleaner retries if that fails. The cleaner only runs while the server is awake, so a leftover file can wait.

## 6. Where I corrected the AI

The Corrections table in `ai-log.md` has about a hundred rows. Here are five:

- **An open redirect behind passing tests (Day 8).** Claude Code's check of the `?next=` address accepted a path with a tab after the first slash. Browsers drop the tab, so the path becomes a link to another site. Its tests covered only common cases. I found it by reading the file myself. Now control characters are rejected and the parsed origin is checked.
- **Two saves at the same moment (Day 9).** Claude Code's save answered 404 instead of 409 when two edits of a role arrived at the same moment. A concurrency test caught it. Now the role row is locked first, so the answer is 409, as the spec says.
- **An agent that used secrets (Days 9 and 10).** Claude Code parsed `backend/.env` to compare two settings. In another run, a check script used the service key and the database connection. My rules allowed neither. It reported both itself, and no value was printed. I repeated the rule, and `CLAUDE.md` now forbids editing or printing `.env` files.
- **A spec that contradicted itself (Day 15).** Spec 7, written with the chat, said a deleted candidate gets a message, but another user's candidate gets Not found. Spec 1 says both must get the same answer. I saw this when I reviewed Claude Code's plan, before any code. Claude Code gave three options, and I chose one (D-57).
- **A "done" with nothing changed (Day 15).** Claude Design said it was done, but its files were identical to the round before. On Day 6 it had claimed "no new colors or fonts", and I found four raw colours and one font. Now I check every export by its content.

## 7. Results

The verification run of 2026-12-16 passed in production (`deployment.md`, section 9). It covered every main flow, from sign up to deleting a candidate, and the rate limit. Each test application was evaluated in about a minute, and every AI call was valid on the first try.

Real testers found a bug no test had found. Browser autofill filled the hidden spam-trap field, so real applications were silently dropped. I changed the trap to a hidden checkbox and logged each discard. A real tester confirmed the fix (D-91, D-92).

- **Cost:** about $0.01 per evaluation, below the $0.02 to $0.04 estimate (`deployment.md`, section 6.4). The OpenAI account is prepaid with auto-reload off, so the balance is the limit (D-98).
- **Tests:** the last recorded full runs passed 535 backend tests in 58 min 49 s and 1,300 frontend tests. I ran the full backend suite again before deployment and it passed. I did not record the numbers.
- **Security:** the Content-Security-Policy, which tells the browser what a page may load, is enforced after a clean check of the live pages (D-96).
- **Phone:** I checked all pages on a phone.

## 8. Lessons

- AI is very good at building web products, but review what it produces. If you stop reviewing, you stop knowing your own project.
- The deeper you know your stack, the more control you keep over decisions, architecture, and the flow of the work with an AI agent.
- Backend or frontend knowledge alone is not enough. Learn the basics of system design, architecture, database design, UI design, and user experience. Without them you build nice screens, not an effective product. Keep widening your knowledge, and keep up with good practice for working with AI.
- The AI proposes many decisions you did not know existed. Take them slowly: ask it to explain the options, why it recommends one, and what each does to the product. It also suggests performance and security measures you might not think of, but do not let it over-engineer or take steps the product does not need.
- After each development cycle, ask the agent to review the code against sound standards, report what can be refactored, and check that it stayed inside the architecture you defined.
- Tests and the agent's own smoke tests are not enough. After each feature, run the app and test the flow by hand. After deployment, check the whole workflow again.
- A sound start makes the work easier for you and for the agent: features, a V1 scope, detailed specs with acceptance criteria and edge cases, and a detailed architecture. With it, one person can do work that normally needs a team. I believe the end-to-end software engineer is one of the roles of the future.
- Tracking the work is hard at first. With practice and consistency it becomes enjoyable, and it makes you more productive.

## 9. What I would do differently, and what is not done

**Differently:**

- I would use a separate Claude Code agent just for planning and writing instructions for the coding agent. Planning in the chat mostly worked, but a dedicated agent is better. Next time I will work with a team of agents and split the tasks between them.
- I would make the AI's evaluation text shorter and more specific to the role's skills and criteria.

**Future ideas** (outside V1, where billing is out of scope): a home page with plans and a way to contact the team, and an admin dashboard for users, usage, and subscriptions.

**Not done yet** (`backlog.md`, `deployment.md`):

- Checks in Firefox, Safari, and Edge, a full screen-reader pass, and the spam trap with password managers on real phones.
- A test with a real multi-page CV close to 5 MB on Render. I only tried a one-page 4.55 MB file.
- A request id in the error logs (NFR-27), and a stricter policy without `'unsafe-inline'`.
- Before the first paying customer: a paid Render server, a commercial PyMuPDF licence or a replacement, and a check of Vercel's terms for commercial use. The project is AGPL-3.0 because PyMuPDF is (D-97).
- Known limits: cold starts, since I removed the keep-warm ping (D-95); a rate limit counted in memory, which resets on restart (D-37); and scores that can differ by a few points between two runs.

---

## Links

- Live demo: <https://talent-lens-self-beta.vercel.app>
- Repository: <https://github.com/Ez-Asqool/TalentLens>
- Screenshots: [the candidates list](images/03-candidates.png), [a candidate's evaluation](images/04-candidate-details.png), [the public application page](images/07-apply.png)
