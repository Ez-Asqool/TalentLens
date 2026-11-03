# TalentLens Design System — "Peach & Orange" (v3.1)

TalentLens is an AI candidate evaluation workspace for recruiters. It's English-only, left-to-right and desktop-first. The public application page also has to work on mobile. Recruiters use it for hours at a stretch, so it should feel calm, refined and trustworthy, with a quiet, luxurious feel.

Source: the written brief only. No codebase, Figma file or logo was provided.

## Index
- `TalentLens Design System.dc.html` — the live design system page: foundations, motion demos, shared components (top bar, button, dialog, toast, labels, switch, form field, skeleton, empty/error blocks) in every state, and token values
- `Top Bar.dc.html` — legacy recruiter top bar, kept for reference; signed-in pages now use App Shell
- `Auth Screens.dc.html`, `System Screens.dc.html`, `Roles Dashboard Screens.dc.html`, `Create Role Screens.dc.html`, `Edit Role Screens.dc.html`, `Role Page Screens.dc.html`, `Candidate List Screens.dc.html`, `Public Application Screens.dc.html`, `Versions Screens.dc.html`, `Comparison Screens.dc.html`, `App Shell Screens.dc.html` — frame boards at 1280 / 834 / 360
- `App Shell.dc.html` — shared recruiter shell: floating collapsible sidebar (264 / 72 px), full-width header (brand left, account right), drawer on tablet and phone; pages render inside it with `shell` set
- `Page Header.dc.html` — shared page title: h1 in Bricolage Grotesque 600, #AE4F1E; variants: title only, context above, back + context
- `Toast Stack.dc.html` — shared toast: stack top-centred on the viewport on desktop, at the bottom of the content on tablet and phone, 10 s (`--tl-dur-toast`), progress bar, pause on hover/focus, Dismiss on every toast
- `Create Role.dc.html` serves both Create and Edit (prop `mode`); the old Role Form is retired
- `styles.css` — entry point (Fira Sans from Google Fonts, Bricolage Grotesque self-hosted, tokens)
- `tokens/talentlens-tokens.css` — all CSS custom properties (`--tl-*`)
- `SKILL.md` — lets agents use this system

Runtime note: the design files load React 18.3.1 and Lucide icons 0.460.0 from unpkg when opened, so they need an internet connection to display.

## Content fundamentals
- Use sentence case everywhere. Write buttons as verbs ("Upload CVs", "Re-run evaluation"), never "Submit" or "OK".
- Speak to the recruiter as "you", and use "we" sparingly. Keep it plain and factual. Don't hype the AI: say "evaluation", not "magic" or "insights".
- Don't use emoji or exclamation marks. Use a curly apostrophe (’) and an ellipsis character (…) for in-progress labels ("Uploading…").
- Errors say what happened and how to fix it: "“portfolio.docx” isn’t a PDF. Upload a PDF up to 10 MB."
- Destructive copy names exactly what will be lost.

## Visual foundations
- **Color:** warm peach-cream page (`--tl-canvas` #FCEFE5) with white cards (`--tl-radius-card` 22, `--tl-shadow-card`); inside cards, bands inside bounded objects (table headers, pagination, toolbars, panel footers) use the neutral `--tl-band` (#F8F8F6). Ink (#1C1B19) is the text color. Orange is the only accent: #AE4F1E for text and filled buttons, #C4622D for graphics. Success green (#17694D) is used only for success. Brass (#A8843A) is used only for hairlines and ticks, never for text. Crimson (#B4233F) means errors only. Never set #AE4F1E text directly on `--tl-ai-card` (4.34:1); use a white chip.
- **Type:**
  - Page titles (h1): Bricolage Grotesque 600 in #AE4F1E, self-hosted (`--tl-font-title`); card and dialog titles stay Fira Sans 600
  - Fira Sans 600 for headings; numbers (score, years) in Fira Sans 400 in `--tl-ink-warm`
  - Fira Sans 400 and 600 for everything else, with tabular figures for numbers
  - System mono (ui-monospace stack) for code only; extracted CV text uses the sans
- **Backgrounds:** flat only. No gradients on surfaces, no imagery, no textures, no illustrations. Sections are flat with hairlines; a 1px border is kept only for bounded objects (the CV viewer, file cards, tables, dialogs).
- **Borders and shadows:** 1px warm borders do the structural work. There are three very soft shadow levels: rest, lift and overlay. Control borders (inputs, secondary buttons, switch off) use `--tl-border-control` #8A8378: 3.75:1 on white, 3.33:1 on the peach page.
- **Radii:** 14px (inputs, rows, tiles, toasts, menus), 22px (cards, dialogs), pill (buttons, labels, tabs).
- **Widths:** recruiter pages fill the viewport with a 40 / 24 / 20px gutter (`--tl-gutter-lg/md/sm`), header included. Narrow surfaces stay centred: auth 560, forms 680, dialog 480, wide dialog 1200, toast 360.
- **Hover:** one step darker, or a fill in surface-alt. Cards and rows lift by 2px.
- **Press:** scale to 0.98 over 90ms.
- **Focus:** a 2px #AE4F1E outline with a 2px offset on every interactive element. Inputs instead get an accent border plus a 3px tint halo. Touch targets are at least 44px on mobile (buttons 48).
- **Motion:** only transform and opacity animate. One exception: the stroke of the score ring (stroke-dashoffset on one SVG circle) fills once per evaluation, over --tl-dur-ring with --tl-ease-out, and is skipped under reduced motion. Use ease-out `cubic-bezier(0.16,1,0.3,1)` for entrances and snappy `cubic-bezier(0.4,0,0.2,1)` for hover and exits. Exits take about 70% of the enter time. With reduced motion, movement becomes instant and only opacity fades remain. Looping animation is allowed only for the single Processing pulse (tl-pulse), skeletons and spinners. Tab panels enter with opacity and an 8px slide-down over --tl-dur-dropdown.
- **No:** glassmorphism, blur, neon, heavy shadows, bubbly rounded shapes, or left-border accent cards.

## Iconography
Lucide (via CDN, `lucide-static@0.460.0`), 1.5–2px stroke, sized 13–20px and tinted with `currentColor` through a CSS mask. This is a substitute: no icon set was provided. Unicode characters are used only for "·" separators and "—" for an empty value. No emoji.

## Logo
None was provided. The wordmark is set in plain Fira Sans. Please replace it with the real mark when you have one.

## Intentional additions
- `--tl-border-control` (#958C7D): added so input and checkbox borders meet WCAG 1.4.11.
- `--tl-ink-disabled` and `--tl-error-hover`: needed for the disabled and destructive hover states.
