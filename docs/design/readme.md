# TalentLens Design System — "Peach & Orange" (v3.9)

TalentLens is an AI candidate evaluation workspace for recruiters. It's English-only, left-to-right and desktop-first. The public application page also has to work on mobile. Recruiters use it for hours at a stretch, so it should feel calm, refined and trustworthy, with a quiet, luxurious feel.

Source: the written brief only. No codebase, Figma file or logo was provided.

## Index
- `TalentLens Design System.dc.html` — the live design system page: foundations, motion demos, shared components (top bar, button, dialog, toast, labels, switch, form field, skeleton, state blocks, Select) in every state, and token values
- `Top Bar.dc.html` — shared recruiter top bar (props: active, device, menu, email)
- `Auth Screens.dc.html`, `System Screens.dc.html`, `Roles Dashboard Screens.dc.html`, `Create Role Screens.dc.html`, `Edit Role Screens.dc.html`, `Role Page Screens.dc.html`, `Candidate List Screens.dc.html`, `Public Application Screens.dc.html`, `Versions Screens.dc.html`, `Comparison Screens.dc.html`, `App Shell Screens.dc.html` — frame boards at 1280 / 834 / 360
- `App Shell.dc.html` — shared recruiter shell: floating collapsible sidebar (264 / 72 px), slim header, drawer on tablet and phone; pages render inside it with `shell` set
- `Select.dc.html` — shared custom select (trigger + listbox panel, bottom sheet on phone); replaces every native `<select>`
- `State Blocks Check.dc.html` — small previews of the state blocks and CV viewer states, for checking without opening the big boards
- `Toast Stack.dc.html` — shared toast: top-centred stack, 10 s (`--tl-dur-toast`), progress bar, pause on hover/focus, Dismiss on every toast
- `Create Role.dc.html` serves both Create and Edit (prop `mode`); the old Role Form is retired
- `styles.css` — entry point (Google Fonts + tokens)
- `tokens/talentlens-tokens.css` — all CSS custom properties (`--tl-*`), v3.9; v3.9 added `--tl-select-*` (Select) and `--tl-state-*` (state blocks)
- `SKILL.md` — lets agents use this system

## Content fundamentals
- Use sentence case everywhere. Write buttons as verbs ("Upload CVs", "Re-run evaluation"), never "Submit" or "OK".
- Speak to the recruiter as "you", and use "we" sparingly. Keep it plain and factual. Don't hype the AI: say "evaluation", not "magic" or "insights".
- Don't use emoji or exclamation marks. Use a curly apostrophe (’) and an ellipsis character (…) for in-progress labels ("Uploading…").
- Errors say what happened and how to fix it: "“portfolio.docx” isn’t a PDF. Upload a PDF up to 10 MB."
- Destructive copy names exactly what will be lost.

## Visual foundations
- **Color:** warm peach-cream page (`--tl-canvas` #FCEFE5) with white cards (`--tl-radius-card` 22, `--tl-shadow-card`); inside cards, bands inside bounded objects (table headers, pagination, toolbars, panel footers) use the neutral `--tl-band` (#F8F8F6). Ink (#1C1B19) is the text color. Orange is the only accent: #AE4F1E for text and filled buttons, #C4622D for graphics. Success green (#17694D) is used only for success. Brass (#A8843A) is used only for hairlines and ticks, never for text. Crimson (#B4233F) means errors only. Never set #AE4F1E text directly on `--tl-ai-card` (4.34:1); use a white chip.
- **Type:**
  - Bricolage Grotesque 600 (`--tl-font-title`) for page titles and page-level state-block headings; Fira Sans 600 for other headings; numbers (score, years) in Fira Sans 400 in `--tl-ink-warm`
  - Fira Sans 400 and 600 for everything else, with tabular figures for numbers
  - System mono (ui-monospace stack) for code only; extracted CV text uses the sans
- **Backgrounds:** flat only. No gradients on surfaces, no imagery, no textures, no illustrations. Sections are flat with hairlines; a 1px border is kept only for bounded objects (the CV viewer, file cards, tables, dialogs).
- **Borders and shadows:** 1px warm borders do the structural work. There are three very soft shadow levels: rest, lift and overlay. Control borders (inputs, secondary buttons, switch off) use `--tl-border-control` #8A8378: 3.75:1 on white, 3.33:1 on the peach page.
- **Radii:** 14px (inputs, rows, tiles, toasts, menus), 22px (cards, dialogs), pill (buttons, labels, tabs).
- **Widths:** recruiter pages fill the viewport with a 40 / 24 / 20px gutter (`--tl-gutter-lg/md/sm`), header included. Narrow surfaces stay centred: auth 560, forms 680, dialog 480, wide dialog 1200, toast 360.
- **Hover:** one step darker, or a fill in surface-alt. Cards and rows lift by 2px.
- **Press:** scale to 0.98 over 90ms.
- **Focus:** a 2px #AE4F1E outline with a 2px offset on every interactive element. Inputs instead get an accent border plus a 3px tint halo. Touch targets are at least 44px on mobile (buttons 48).
- **Motion:** only transform and opacity animate. One exception: the stroke of the score ring (stroke-dashoffset on one SVG circle) fills once per evaluation, over --tl-dur-ring (2400ms) with the ring-only --tl-ease-ring (`cubic-bezier(0.33,1,0.68,1)`, ease-out cubic), and is skipped under reduced motion. The number inside the ring counts up from 0 to the score in the same duration and easing; the final value is announced once to assistive technology, and under reduced motion it shows at once. Use ease-out `cubic-bezier(0.16,1,0.3,1)` for entrances and snappy `cubic-bezier(0.4,0,0.2,1)` for hover and exits. Exits take about 70% of the enter time. With reduced motion, movement becomes instant and only opacity fades remain. Looping animation is allowed only for the single Processing pulse (tl-pulse), skeletons and spinners. Tab panels enter with opacity and an 8px slide-down over --tl-dur-dropdown.
- **Select:** never the native `<select>`. Use the shared Select component (Select.dc.html): a button (label + value, chevron) that opens a listbox in a floating warm panel — flips upward near the bottom of the viewport — or a bottom sheet below 600 px. Trigger matches inputs (40/48 px, radius 14). Selected = accent tint + 600 + check; keyboard-active = 2 px inset accent ring; disabled = disabled text + reason. Fit label and Status options reuse their pills and icons, text always visible. Keyboard: Up/Down, Home/End, typeahead, Enter/Space select, Escape closes and returns focus, Tab closes. Motion exception `select-open` (NFR-28): fade + 0.98 scale (sheet: fade + rise) and chevron turn over --tl-select-dur 120ms on open only; instant under reduced motion. Tokens: --tl-select-* (v3.9).
- **State blocks** (Not found, load error, empty, no results): rounded-square icon tile, one heading, one balanced sentence, one way forward. h1 orange in the title font when the block replaces the page; h2 ink Fira Sans when the page header stays; h3 at 20 px (`--tl-state-title-section`) for a block inside a section; h1 and h2 are 30 px at every width. Primary button for the single way forward of a page- or area-level block; Secondary or a text link inside a section, or when the same action is already visible next to the block. “Try again”, never “Retry”. Icons: map-pin-off orange (Page not found only), search-x orange (role, candidate, version, evaluation not found), triangle-alert red (errors), inbox grey (empty), search-x grey (no results). Max 640 px, padding 48 / 24 (section: 32 / 20), same on phone; the button goes full width on phone. Exceptions: Public application Closed page, Roles dashboard first-run empty state, inline section rows. Tokens: `--tl-state-width`, `--tl-state-pad`, `--tl-state-pad-section`, `--tl-state-tile`, `--tl-state-icon`, `--tl-state-measure`, `--tl-state-btn-size`, `--tl-state-title-section`.
- **No:** glassmorphism, blur, neon, heavy shadows, bubbly rounded shapes, or left-border accent cards.

## Iconography
Lucide (via CDN, `lucide-static@0.460.0`), 1.5–2px stroke, sized 13–20px and tinted with `currentColor` through a CSS mask. This is a substitute: no icon set was provided. Unicode characters are used only for "·" separators and "—" for an empty value. No emoji.

## Logo
None was provided. The wordmark is set in plain Fira Sans. Please replace it with the real mark when you have one.

## Intentional additions
- `--tl-border-control` (#8A8378 since v3.1, was #958C7D): added so input and checkbox borders meet WCAG 1.4.11.
- `--tl-ink-disabled` and `--tl-error-hover`: needed for the disabled and destructive hover states.
