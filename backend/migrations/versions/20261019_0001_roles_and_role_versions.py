"""Spec 2: roles and role_versions (architecture.md section 5, D-31).

Written and reviewed by hand. Besides the tables it adds what the models cannot
express: the trigger that makes role_versions rows immutable, and RLS with no
policies on every table, so the browser's public key reaches no data (S1-AC13).

Revision ID: 0001
Revises:
Create Date: 2026-10-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "roles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("max_applications", sa.Integer(), nullable=False),
        sa.Column("public_token", sa.Text(), nullable=False),
        sa.Column("accepting_applications", sa.Boolean(), nullable=False),
        sa.Column("current_version", sa.Integer(), nullable=False),
        sa.Column("edit_revision", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("max_applications >= 1", name="max_applications_positive"),
        sa.CheckConstraint("current_version >= 1", name="current_version_positive"),
        sa.CheckConstraint("edit_revision >= 1", name="edit_revision_positive"),
        sa.UniqueConstraint("public_token"),
    )
    op.create_index(
        "ix_roles_user_id_created_at",
        "roles",
        ["user_id", sa.text("created_at DESC")],
    )

    op.create_table(
        "role_versions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "role_id",
            sa.Uuid(),
            sa.ForeignKey("roles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("criteria", postgresql.JSONB(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("version_number >= 1", name="version_number_positive"),
        sa.UniqueConstraint("role_id", "version_number"),
    )

    # A version is written once and never changed (D-09, D-31). The backend has no
    # update path; this is the second line of defense. An empty search_path keeps the
    # function from resolving names through a schema someone else controls.
    op.execute(
        """
        CREATE FUNCTION public.reject_role_version_update() RETURNS trigger
        LANGUAGE plpgsql SET search_path = '' AS $$
        BEGIN
            RAISE EXCEPTION 'role_versions rows are immutable';
        END;
        $$
        """
    )
    op.execute(
        """
        CREATE TRIGGER role_versions_reject_update
        BEFORE UPDATE ON public.role_versions
        FOR EACH ROW EXECUTE FUNCTION public.reject_role_version_update()
        """
    )

    # RLS on, no policies: only the backend's privileged connection reaches the rows
    # (D-17, architecture.md section 4). Alembic's own table is in the same schema.
    for table in ("roles", "role_versions", "alembic_version"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.execute("ALTER TABLE public.alembic_version DISABLE ROW LEVEL SECURITY")
    op.drop_table("role_versions")
    op.execute("DROP FUNCTION public.reject_role_version_update()")
    op.drop_index("ix_roles_user_id_created_at", table_name="roles")
    op.drop_table("roles")
