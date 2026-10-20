"""The `candidates` table (architecture.md section 5, D-31).

Created by Spec 3, which writes the new rows. The queue columns (status, claim,
failure) are written by Spec 5's `evaluations/queue.py` only (D-29); they are created
here so that Spec 5 does not have to alter the table.
"""

from datetime import datetime
from typing import Any, ClassVar
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base

PROCESSING = "processing"


class Candidate(Base):
    __tablename__ = "candidates"
    __mapper_args__: ClassVar[dict[str, Any]] = {"eager_defaults": True}
    __table_args__ = (
        # One application per email per role, even with simultaneous submissions (S3-B8).
        UniqueConstraint("role_id", "email"),
        UniqueConstraint("cv_path"),
        CheckConstraint(
            "status IN ('processing', 'evaluated', 'failed')", name="status_known"
        ),
        # The three reason categories of S5-B8, as stable codes.
        CheckConstraint(
            "failure_reason IN ('ai_unavailable', 'invalid_result', 'timed_out')",
            name="failure_reason_known",
        ),
        CheckConstraint("email = lower(email)", name="email_lowercase"),
        # The candidate list of a role, newest first (S4-B1).
        Index("ix_candidates_role_id_created_at", "role_id", text("created_at DESC")),
        # The worker claim and the stuck check (architecture.md section 3).
        Index(
            "ix_candidates_status_processing_started_at",
            "status",
            "processing_started_at",
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    role_id: Mapped[UUID] = mapped_column(ForeignKey("roles.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(Text)
    # Trimmed and lowercase (S3-E11).
    email: Mapped[str] = mapped_column(Text)
    consent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    consent_text_version: Mapped[str] = mapped_column(Text)
    # Generated path in the private bucket, never the original file name (S3-B7).
    cv_path: Mapped[str] = mapped_column(Text)
    # Full cleaned text, never shortened (S3-E22).
    cv_text: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, server_default=PROCESSING)
    processing_started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    claim_token: Mapped[UUID | None] = mapped_column()
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    failed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    failure_reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
