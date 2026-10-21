"""Spec 4: the evaluations table (architecture.md section 5, D-31, D-53).

Written and reviewed by hand. Created before Spec 5, so the candidate list can read
the latest evaluation; Spec 5 only adds the code that writes it. Deleting a candidate
deletes its evaluations (S4-B9); a version is never deleted on its own, only with its
role. The check values are MIN_SCORE, MAX_SCORE, and MAX_EXPERIENCE_YEARS at the time
of writing; a change of those constants needs a new migration. RLS on, no policies,
like 0001 and 0002.

Revision ID: 0003
Revises: 0002
Create Date: 2026-10-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "evaluations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "candidate_id",
            sa.Uuid(),
            sa.ForeignKey("candidates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "role_version_id",
            sa.Uuid(),
            sa.ForeignKey("role_versions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("strengths", JSONB(), nullable=False),
        sa.Column("gaps", JSONB(), nullable=False),
        sa.Column("interview_focus", JSONB(), nullable=False),
        sa.Column("estimated_years", sa.Integer(), nullable=True),
        sa.Column("text_truncated", sa.Boolean(), nullable=False),
        sa.Column("model", sa.Text(), nullable=False),
        sa.Column("prompt_version", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("score BETWEEN 0 AND 100", name="score_in_range"),
        sa.CheckConstraint(
            "estimated_years IS NULL OR estimated_years BETWEEN 0 AND 60",
            name="estimated_years_in_range",
        ),
    )
    op.create_index(
        "ix_evaluations_candidate_id_created_at",
        "evaluations",
        ["candidate_id", sa.text("created_at DESC")],
    )
    op.create_index(
        "ix_evaluations_role_version_id", "evaluations", ["role_version_id"]
    )
    op.execute("ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_evaluations_role_version_id", table_name="evaluations")
    op.drop_index("ix_evaluations_candidate_id_created_at", table_name="evaluations")
    op.drop_table("evaluations")
