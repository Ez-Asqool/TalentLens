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




Initialize back-end app prompt
