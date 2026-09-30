# TalentLens: Case Study

> **Status:** skeleton. Written for Day 27 of the 30-day plan.
> **Target length:** 2-4 pages. Every `TODO` line is a prompt to answer, then delete before publishing.
> **Rule:** show judgment, not just features. Decisions, trade-offs, mistakes, and what changed as a result.

**Live demo:** TODO link
**Repository:** TODO link
**Stack:** Next.js, Supabase, OpenAI, Vercel (add or remove: FastAPI, see D-14)
**Timeline:** 30 days, solo

---

## 1. Summary

> TODO: 3-4 sentences. What TalentLens is, who it is for, and the single most interesting thing about how it was built. Write this last.

---

## 2. Problem and users

> TODO: Who reviews candidates today and what goes wrong (slow, inconsistent criteria, hard to compare). Keep it concrete, one short paragraph.

**Target user:** recruiters and hiring managers who review multiple candidates for a role.

**What success looked like on Day 30:** TODO (deployed app, apply through a link, automatic evaluation, comparison, history).

---

## 3. Product decisions

> TODO: Explain how the scope was shaped. Include what was deliberately left out and why. Source: `decisions.md` (D-05, D-12).

**In scope:** TODO one line.
**Deliberately out of scope:** TODO 3-4 items with a one-line reason each.

---

## 4. Architecture

> TODO: One diagram (frontend, backend, database, storage, AI) and a short walkthrough of a single application from submission to evaluation. Source: `architecture.md`.

```
TODO diagram
```

**Data model highlights:** TODO (roles, role_versions, candidates, evaluations).

---

## 5. Key technical decisions

> TODO: Pick 4-6 from `decisions.md`. Use the same structure each time. Keep each under ~150 words. Candidates marked "Yes" in the log: D-07, D-08, D-09, D-11, D-12, and D-14 if adopted.

### 5.1 TODO decision title (D-XX)
- **Options considered:** TODO
- **Decision:** TODO
- **Why:** TODO
- **Cost / trade-off:** TODO
- **What happened during implementation:** TODO (this line is what turns a log entry into a story)

### 5.2 TODO decision title (D-XX)
- **Options considered:** TODO
- **Decision:** TODO
- **Why:** TODO
- **Cost / trade-off:** TODO
- **What happened during implementation:** TODO

### 5.3 TODO decision title (D-XX)
- **Options considered:** TODO
- **Decision:** TODO
- **Why:** TODO
- **Cost / trade-off:** TODO
- **What happened during implementation:** TODO

---

## 6. How AI was used in development

> TODO: Describe the workflow honestly: specs first, small scoped prompts, review, test, commit. Which tools (Claude Code, Claude Design) were used for what.

- **Where AI helped most:** TODO (examples: scaffolding, refactors, test cases, UI states)
- **How I kept control:** TODO (specs as the contract, acceptance criteria as the checklist, code review pass on Day 20)
- **What I would not delegate:** TODO

---

## 7. Where AI was wrong, and how I fixed it

> TODO: The most valuable section. 3-5 real examples from `ai-log.md`. For each: what the AI produced, how the problem was found, the fix, and the lesson.

| Situation | What went wrong | How I found it | Fix |
|---|---|---|---|
| TODO | TODO | TODO | TODO |
| TODO | TODO | TODO | TODO |
| TODO | TODO | TODO | TODO |

---

## 8. AI inside the product

> TODO: How the evaluation works. Prompt structure, the JSON schema for results, validation, model choice and cost per evaluation, consistency problems and how they were addressed (for example scores clustering in one range).

**Limitations:** TODO (what the evaluation cannot do; why the recruiter always makes the final decision).

---

## 9. Risks and safeguards

> TODO: Source: D-10, D-11. Cover the public endpoint (rate limiting, application cap, spam protection), prompt injection through CV content, private file storage, consent, and spending limits.

- **Prompt injection:** TODO what was tried, what the mitigation is, what remains
- **Abuse and cost:** TODO
- **Privacy:** TODO

---

## 10. Results

> TODO: Concrete and honest. What works end to end, what was tested (strong, weak, incomplete CVs, invalid files), known bugs left, rough numbers (evaluation time, cost per evaluation).

**Screenshots:** TODO

---

## 11. What I would do differently

> TODO: 3-5 items. Mix of technical and process lessons. Then "next steps" if the project continued (for example DOCX support, OCR, custom application questions, email notifications, evaluation diffing).

**Next steps:** TODO

---

## Sources to draw from

| Source file | Feeds section |
|---|---|
| `docs/product-brief.md` | 2 |
| `docs/v1-scope.md` | 3 |
| `docs/decisions.md` | 3, 5, 9 |
| `docs/architecture.md` | 4 |
| `docs/specs.md` | 5, 8 |
| `docs/ai-log.md` (start on the first build day) | 6, 7 |
| Commit history | 5, 10 |
