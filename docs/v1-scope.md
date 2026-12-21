# V1 Scope

Original V1 scope, written 2026-10-04. Later changes are recorded in `docs/decisions.md` and `docs/specs.md`; where they differ, those win.

## Must-have (in scope)

### Auth
- Sign up / log in / log out (Supabase Auth)
- Each user only sees their own data

### Roles
- Create, edit, view, delete a role (title, description)
- Define evaluation criteria per role: required skills,
  preferred skills, experience level, custom criteria
- Editing criteria creates a new version; previous versions are kept
- Each role has a public application link (unguessable token)
- Recruiter can enable/disable accepting applications, and
  regenerate the link
- Max applications per role, set by the recruiter
- Limited number of roles per user
- Saving an edit is rejected if the role changed since the form was loaded
- Deleting a role permanently deletes its candidates, evaluations, and CV files

### Candidates & Evaluation
- Candidates apply through a public form (name, email, CV as PDF,
  consent); no account required
- Consent is recorded with each application (time and consent text version)
- A repeated application from the same email looks like a success and stores nothing
- Automatic evaluation against the role criteria on submission,
  running in the background; candidate status: processing /
  evaluated / failed
- An evaluation stuck in processing is marked failed after a timeout
- Structured evaluation result (fit score, fit label, summary,
  strengths, gaps, interview focus areas, estimated years of
  experience)
- Candidate list per role with pagination, filters (status, fit
  label, score, estimated years of experience), and sorting
- Recruiter can re-evaluate, view details, and delete a candidate
- Candidates never see their evaluation
- CV files are private to the recruiter who owns the role;
  download through a short-lived link

### Comparison
- Compare 2-4 candidates side by side in a popup, from the list of
  candidates evaluated with the same criteria version

### History
- Evaluations are saved and linked to candidate + role
- Each evaluation records the version of the criteria it was based on
- Re-evaluating keeps previous evaluations; the latest is shown by default
- History page per role: browse the criteria versions, see the full
  criteria of each version, and the candidates evaluated with it
- User can browse all past evaluations of a candidate

### Product quality
- Loading, empty, and error states on all main screens
- Deployed with a public link
- English only: interface, role text, CVs, and AI results (non-English CVs are rejected)
- Public application endpoint is protected (rate limiting,
  application cap per role, spam protection)
- CV text is treated as untrusted input (prompt injection mitigation)

## Out of scope (NOT in V1)
- DOCX / DOC CV upload and parsing
- Multiple users per role / teams / permissions
- Automatic posting to LinkedIn or other job boards
- Automated candidate ranking that replaces human decisions
- Bias auditing and compliance reporting
- Custom scoring weights per criterion
- Billing, notifications, analytics dashboards
- Bulk operations on candidates
- ATS integrations
- Mobile app
- Languages other than English (Arabic, right-to-left layout, translation)
- OCR for scanned CVs
- AI-based extraction of contact fields from the CV (name, email, phone). The evaluation does include an estimate of years of experience
- Comparing or diffing between versions of an evaluation or of a role
- Comparing candidates across different criteria versions
- Free-text search in candidate lists
- Exporting or printing comparisons
- Manual CV upload by the recruiter
- Candidate accounts or application status tracking
- Custom application form questions
- Candidate-initiated data deletion requests (handled manually by the recruiter in V1)
- Password reset, email verification, and account deletion
- Archiving or duplicating roles, application deadlines, AI-suggested criteria