# TalentLens Design System — "Ivory & Emerald"

TalentLens is an AI candidate evaluation workspace for recruiters. It's English-only, left-to-right and desktop-first. The public application page also has to work on mobile. Recruiters use it for hours at a stretch, so it should feel calm, refined and trustworthy, with a quiet, luxurious feel.

Source: the written brief only. No codebase, Figma file or logo was provided.

## Index
- `TalentLens Design System.dc.html` — the live design system page: foundations, motion demos, and every component in all its states
- `styles.css` — entry point (Google Fonts + tokens)
- `tokens/talentlens-tokens.css` — all CSS custom properties (`--tl-*`)
- `SKILL.md` — lets agents use this system

## Content fundamentals
- Use sentence case everywhere. Write buttons as verbs ("Create role", "Re-run evaluation"), never "Submit" or "OK".
- Speak to the recruiter as "you", and use "we" sparingly. Keep it plain and factual. Don't hype the AI: say "evaluation", not "magic" or "insights".
- Don't use emoji or exclamation marks. Use a curly apostrophe (’) and an ellipsis character (…) for in-progress labels ("Uploading…").
- Errors say what happened and how to fix it: "“portfolio.docx” isn’t a PDF. Upload a PDF up to 5 MB."
- Destructive copy names exactly what will be lost.

## Visual foundations
- **Color:** ivory canvas (#FAF7F2) with white surfaces. Ink (#1C1B19) is the text color. Emerald (#0F5A46) is the only accent. Brass (#A8843A) is used only for hairlines, ticks and diamond marks, never for text. Red (#A63A2B) means errors only.
- **Type:**
  - Cormorant Garamond 600 for headings of 23px and up
  - Source Sans 3 for everything else, with tabular figures for numbers
  - IBM Plex Mono for extracted CV text and code
- **Backgrounds:** flat only. No gradients on surfaces, no imagery, no textures, no illustrations. A warmer well (#FCFAF6) is used for source text and the interview-focus panel.
- **Borders and shadows:** 1px warm borders do the structural work. There are three very soft shadow levels: rest, lift and overlay. Input borders use #958C7D so they reach 3:1 contrast.
- **Radii:** 4 / 6 / 8 / 10px. Pills are used only for fit labels.
- **Hover:** one step darker, or a fill in surface-alt. Cards and rows lift by 2px.
- **Press:** scale to 0.98 over 90ms.
- **Focus:** a 2px emerald outline with a 2px offset. Inputs instead get an emerald border plus a 3px tint halo.
- **Motion:** only transform and opacity animate. Use ease-out `cubic-bezier(0.16,1,0.3,1)` for entrances and snappy `cubic-bezier(0.4,0,0.2,1)` for hover and exits. Exits take about 70% of the enter time. With reduced motion, movement becomes instant and only opacity fades remain. Looping animation is allowed only for Processing, skeletons and spinners.
- **No:** glassmorphism, blur, neon, heavy shadows, bubbly rounded shapes, or left-border accent cards.

## Iconography
Lucide (via CDN, `lucide-static@0.460.0`), 1.5–2px stroke, sized 13–20px and tinted with `currentColor` through a CSS mask. This is a substitute: no icon set was provided. Unicode characters are used only for "·" separators and "—" for an empty value. No emoji.

## Logo
None was provided. The wordmark is set in plain Cormorant Garamond 600 type. Please replace it with the real mark when you have one.

## Intentional additions
- `--tl-border-control` (#958C7D): added so input and checkbox borders meet WCAG 1.4.11.
- `--tl-ink-disabled` and `--tl-error-hover`: needed for the disabled and destructive hover states.
- `--tl-control-h` (40px) and `--tl-control-h-lg` (48px, the touch target below 600px): button and input heights. `--tl-dur-spin` (900ms): one turn of a loading spinner. Added by the owner with the Log in and Sign up screens (D-45).
