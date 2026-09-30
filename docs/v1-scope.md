# V1 Scope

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

### Candidates & Evaluation
- Candidates apply through a public form (name, email, CV as PDF,
  consent); no account required
- Automatic evaluation against the role criteria on submission
- Structured evaluation result (score, strengths, gaps,
  recommendation, interview focus areas)
- Recruiter can re-evaluate, view details, and delete a candidate
- Candidates never see their evaluation
- CV files are private to the recruiter who owns the role

### Comparison
- Compare 2-4 candidates of the same role side by side

### History
- Evaluations are saved and linked to candidate + role
- Each evaluation records the version of the criteria it was based on
- Re-evaluating keeps previous evaluations; the latest is shown by default
- User can browse past evaluations

### Product quality
### Product quality
- Loading, empty, and error states on all main screens
- Deployed with a public link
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
- Mobile app
- OCR for scanned CVs
- AI-based extraction of any fields from the CV (name, email, phone, skills)
- Comparing or diffing between versions of an evaluation
- Manual CV upload by the recruiter
- Candidate accounts or application status tracking
- Custom application form questions
- Candidate-initiated data deletion requests (handled manually by the recruiter in V1).