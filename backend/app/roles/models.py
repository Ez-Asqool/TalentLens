"""Tables of Spec 2: roles and their immutable criteria versions (D-09, D-31)."""

from datetime import datetime
from typing import Any, ClassVar
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Role(Base):
    __tablename__ = "roles"
    # created_at comes back from the INSERT itself (RETURNING), with no extra query.
    __mapper_args__: ClassVar[dict[str, Any]] = {"eager_defaults": True}
    __table_args__ = (
        # The upper limit (MAX_APPLICATIONS_LIMIT) is checked by the backend, so the
        # constant is not frozen into a migration.
        CheckConstraint("max_applications >= 1", name="max_applications_positive"),
        CheckConstraint("current_version >= 1", name="current_version_positive"),
        CheckConstraint("edit_revision >= 1", name="edit_revision_positive"),
        # The dashboard: one user's roles, newest first (S2-B1).
        Index("ix_roles_user_id_created_at", "user_id", text("created_at DESC")),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    # The Supabase Auth user id. No foreign key to auth.users: tests work under fake
    # user ids that belong to no account (D-48).
    user_id: Mapped[UUID] = mapped_column()
    title: Mapped[str] = mapped_column(Text)
    max_applications: Mapped[int] = mapped_column(Integer)
    public_token: Mapped[str] = mapped_column(Text, unique=True)
    accepting_applications: Mapped[bool] = mapped_column(default=False)
    current_version: Mapped[int] = mapped_column(Integer)
    edit_revision: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class RoleVersion(Base):
    """Written once, never updated; a database trigger rejects UPDATE (D-31)."""

    __tablename__ = "role_versions"
    __mapper_args__: ClassVar[dict[str, Any]] = {"eager_defaults": True}
    __table_args__ = (
        UniqueConstraint("role_id", "version_number"),
        CheckConstraint("version_number >= 1", name="version_number_positive"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    role_id: Mapped[UUID] = mapped_column(ForeignKey("roles.id", ondelete="CASCADE"))
    version_number: Mapped[int] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(Text)
    criteria: Mapped[dict[str, Any]] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
