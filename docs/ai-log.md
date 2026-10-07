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