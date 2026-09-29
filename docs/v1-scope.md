# V1 Scope

## Must-have (in scope)

### Auth
- Sign up / log in / log out (Supabase Auth)
- Each user only sees their own data

### Roles
- Create, edit, view, delete a role (title, description)
- Define evaluation criteria per role: required skills,
  preferred skills, experience level, custom criteria

### Candidates & Evaluation
- Upload a CV (PDF) under a role
- Automatic extraction of candidate name and evaluation against
  the role criteria on upload
- Structured evaluation result (score, strengths, gaps,
  recommendation, interview focus areas)
- Re-evaluate a candidate
- View candidate details and evaluation result
- Delete a candidate and their CV file
- CV files are private to their owner

### Comparison
- Compare 2-4 candidates of the same role side by side

### History
- Evaluations are saved and linked to candidate + role
- Each evaluation records the version of the criteria it was based on
- Re-evaluating keeps previous evaluations; the latest is shown by default
- User can browse past evaluations

### Product quality
- Loading, empty, and error states on all main screens
- Deployed with a public link

## Out of scope (NOT in V1)
- Bulk upload of multiple CVs at once
- DOCX / DOC CV upload and parsing
- Multiple users per role / teams / permissions
- Integrations with external hiring systems (ATS), LinkedIn, email
- Automated candidate ranking that replaces human decisions
- Bias auditing and compliance reporting
- Custom scoring weights per criterion
- Billing, notifications, analytics dashboards
- Mobile app
- OCR for scanned CVs
- Extracting fields other than the name (email, phone, skills)
- Comparing or diffing between versions of an evaluation