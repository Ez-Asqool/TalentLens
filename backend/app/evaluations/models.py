"""The `evaluations` table (architecture.md section 5, D-31).

Created by Spec 4, so that the candidate list can read the latest evaluation and Spec 5
only adds the code that writes rows here (the same approach as the queue columns of
`candidates`, D-29). Records are never updated. There is no fit label column: the
label is derived from the score (D-22). Lengths of the texts and lists are validated
in the backend before the insert (S5-B5).
"""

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
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Evaluation(Base):
    __tablename__ = "evaluations"
    __mapper_args__: ClassVar[dict[str, Any]] = {"eager_defaults": True}
    __table_args__ = (
        # MIN_SCORE to MAX_SCORE; the values are frozen in migration 0003.
        CheckConstraint("score BETWEEN 0 AND 100", name="score_in_range"),
        # 0 to MAX_EXPERIENCE_YEARS, or empty when it cannot be determined (S4-B16).
        CheckConstraint(
            "estimated_years IS NULL OR estimated_years BETWEEN 0 AND 60",
            name="estimated_years_in_range",
        ),
        # The latest evaluation of a candidate (architecture.md section 5).
        Index(
            "ix_evaluations_candidate_id_created_at",
            "candidate_id",
            text("created_at DESC"),
        ),
        # The candidates of a version (S6-B5).
        Index("ix_evaluations_role_version_id", "role_version_id"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    # A result can never be stored for a deleted candidate (S4-B10, S5-B18).
    candidate_id: Mapped[UUID] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE")
    )
    role_version_id: Mapped[UUID] = mapped_column(
        ForeignKey("role_versions.id", ondelete="CASCADE")
    )
    score: Mapped[int] = mapped_column(Integer)
    summary: Mapped[str] = mapped_column(Text)
    # Lists of text, read and written as a block (like role_versions.criteria).
    strengths: Mapped[list[str]] = mapped_column(JSONB)
    gaps: Mapped[list[str]] = mapped_column(JSONB)
    interview_focus: Mapped[list[str]] = mapped_column(JSONB)
    estimated_years: Mapped[int | None] = mapped_column(Integer)
    text_truncated: Mapped[bool] = mapped_column()
    # Internal only; never returned by a recruiter-facing endpoint (S5-B17).
    model: Mapped[str] = mapped_column(Text)
    prompt_version: Mapped[str] = mapped_column(Text)
    # When the evaluation finished (Spec 5 Output).
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
