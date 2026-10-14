"""The Constants table of docs/specs.md: same names, each value defined once.

Constants are added together with the spec that first uses them.
"""

# Spec 1. Sign up and log in go straight to Supabase Auth (S1-B1), so the backend
# does not check these yet; Spec 3 uses EMAIL_MAX_LENGTH for the application form.
EMAIL_MAX_LENGTH = 254
PASSWORD_MIN_LENGTH = 8
