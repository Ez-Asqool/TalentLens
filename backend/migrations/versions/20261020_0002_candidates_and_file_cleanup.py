"""Spec 3: candidates and file_cleanup (architecture.md sections 5 and 6, D-31, D-32).

Written and reviewed by hand. `candidates` already has the queue columns of Spec 5
(D-29), so that spec does not alter this table; a new candidate starts as
`processing`. Deleting a role deletes its candidates (S2-B10). `file_cleanup` is the
helper list of storage files waiting to be removed. RLS on, no policies, like 0001.

Revision ID: 0002
Revises: 0001
Create Date: 2026-10-20
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "candidates",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "role_id",
            sa.Uuid(),
            sa.ForeignKey("roles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("consent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consent_text_version", sa.Text(), nullable=False),
        sa.Column("cv_path", sa.Text(), nullable=False),
        sa.Column("cv_text", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), server_default="processing", nullable=False),
        sa.Column(
            "processing_started_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("claim_token", sa.Uuid(), nullable=True),
        sa.Column("claimed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("failed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        # One application per email per role (S3-B6, S3-B8); the email is lowercase.
        sa.UniqueConstraint("role_id", "email"),
        sa.UniqueConstraint("cv_path"),
        sa.CheckConstraint(
            "status IN ('processing', 'evaluated', 'failed')", name="status_known"
        ),
        sa.CheckConstraint(
            "failure_reason IN ('ai_unavailable', 'invalid_result', 'timed_out')",
            name="failure_reason_known",
        ),
        sa.CheckConstraint("email = lower(email)", name="email_lowercase"),
    )
    op.create_index(
        "ix_candidates_role_id_created_at",
        "candidates",
        ["role_id", sa.text("created_at DESC")],
    )
    op.create_index(
        "ix_candidates_status_processing_started_at",
        "candidates",
        ["status", "processing_started_at"],
    )

    op.create_table(
        "file_cleanup",
        sa.Column("path", sa.Text(), primary_key=True),
        sa.Column("delete_after", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )

    # RLS on, no policies: only the backend's privileged connection reaches the rows
    # (architecture.md section 4).
    for table in ("candidates", "file_cleanup"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("file_cleanup")
    op.drop_index("ix_candidates_status_processing_started_at", table_name="candidates")
    op.drop_index("ix_candidates_role_id_created_at", table_name="candidates")
    op.drop_table("candidates")
