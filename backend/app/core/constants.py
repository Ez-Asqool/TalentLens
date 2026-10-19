"""The Constants table of docs/specs.md: same names, each value defined once.

Constants are added together with the spec that first uses them.
"""

# Spec 1. Sign up and log in go straight to Supabase Auth (S1-B1), so the backend
# does not check these yet; Spec 3 uses EMAIL_MAX_LENGTH for the application form.
EMAIL_MAX_LENGTH = 254
PASSWORD_MIN_LENGTH = 8

# Spec 2. Roles and criteria.
DEFAULT_MAX_APPLICATIONS = 50
MAX_APPLICATIONS_LIMIT = 100
MAX_ROLES_PER_USER = 5
ROLE_NEARLY_FULL_REMAINING = 5
ROLE_TITLE_MIN_LENGTH = 2
ROLE_TITLE_MAX_LENGTH = 250
ROLE_DESCRIPTION_MIN_LENGTH = 20
ROLE_DESCRIPTION_MAX_LENGTH = 5000
MAX_SKILLS_PER_LIST = 20
SKILL_MAX_LENGTH = 150
MAX_EXPERIENCE_YEARS = 60
MAX_CUSTOM_CRITERIA = 10
CUSTOM_CRITERION_NAME_MAX_LENGTH = 150
CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH = 550
