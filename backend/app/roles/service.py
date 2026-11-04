"""The rules of Spec 2. Each public function is one transaction, committed here."""

import secrets
from dataclasses import asdict, dataclass
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import file_cleanup
from app.core.constants import MAX_ROLES_PER_USER, ROLE_NEARLY_FULL_REMAINING
from app.core.errors import EditConflictError, NotFoundError, RoleLimitReachedError
from app.integrations.storage import CvStorage
from app.roles import queries
from app.roles.models import Role, RoleVersion
from app.roles.schemas import (
    CustomCriterion,
    RoleDetailResponse,
    RoleInput,
    RoleStatus,
    RoleSummaryResponse,
    RoleUpdate,
)
from app.roles.validation import CriteriaContent, RoleContent, validate_role_input

FIRST_VERSION = 1
FIRST_EDIT_REVISION = 1
# 32 random bytes from the operating system's secure generator (architecture.md §5).
PUBLIC_TOKEN_BYTES = 32

# Description, required skills, preferred skills, minimum years, custom criteria.
VersionComparisonKey = tuple[
    str, tuple[str, ...], tuple[str, ...], int | None, tuple[tuple[str, str], ...]
]


def new_public_token() -> str:
    return secrets.token_urlsafe(PUBLIC_TOKEN_BYTES)


def role_status(role: Role, candidate_count: int) -> RoleStatus:
    """Disabled takes priority over Full (specs Terms, S2-AC10). Full is N >= max."""
    if not role.accepting_applications:
        return "disabled"
    if candidate_count >= role.max_applications:
        return "full"
    return "accepting"


def applications_left_note(role: Role, candidate_count: int) -> int | None:
    """The "N left" number of an Accepting role close to its maximum (S2-B1)."""
    if role_status(role, candidate_count) != "accepting":
        return None
    applications_left = role.max_applications - candidate_count
    return (
        applications_left if applications_left <= ROLE_NEARLY_FULL_REMAINING else None
    )


def criteria_document(criteria: CriteriaContent) -> dict[str, Any]:
    """The JSONB block of a version, exactly as saved (entry order kept)."""
    return asdict(criteria) | {
        "required_skills": list(criteria.required_skills),
        "preferred_skills": list(criteria.preferred_skills),
        "custom_criteria": [asdict(item) for item in criteria.custom_criteria],
    }


def version_comparison_key(
    description: str, criteria: dict[str, Any]
) -> VersionComparisonKey:
    """Normalized content of a version (S2-B4): values are already trimmed when saved,
    and the order of skills in a list is ignored. Custom criteria keep their order,
    and letter case counts."""
    return (
        description,
        tuple(sorted(criteria["required_skills"])),
        tuple(sorted(criteria["preferred_skills"])),
        criteria["minimum_years"],
        tuple(
            (item["name"], item["description"]) for item in criteria["custom_criteria"]
        ),
    )


def detail_response(
    role: Role, version: RoleVersion, candidate_count: int
) -> RoleDetailResponse:
    criteria = version.criteria
    return RoleDetailResponse(
        id=role.id,
        title=role.title,
        description=version.description,
        required_skills=criteria["required_skills"],
        preferred_skills=criteria["preferred_skills"],
        minimum_years=criteria["minimum_years"],
        custom_criteria=[
            CustomCriterion(**item) for item in criteria["custom_criteria"]
        ],
        max_applications=role.max_applications,
        accepting_applications=role.accepting_applications,
        status=role_status(role, candidate_count),
        candidate_count=candidate_count,
        public_token=role.public_token,
        current_version=role.current_version,
        edit_revision=role.edit_revision,
        created_at=role.created_at,
    )


async def candidate_count(session: AsyncSession, role_id: UUID) -> int:
    return (await queries.count_candidates_by_role(session, [role_id]))[role_id]


async def get_owned_role(
    session: AsyncSession, user_id: UUID, role_id: UUID
) -> tuple[Role, RoleVersion]:
    """The shared ownership check: the user's role with its current version, or the
    same Not found for a missing role and someone else's (S1-B6, S2-B11)."""
    found = await queries.find_role_with_current_version(session, user_id, role_id)
    if found is None:
        raise NotFoundError()
    return found


async def list_roles(session: AsyncSession, user_id: UUID) -> list[RoleSummaryResponse]:
    async with session.begin():
        roles = await queries.list_roles(session, user_id)
        counts = await queries.count_candidates_by_role(
            session, [role.id for role in roles]
        )
    return [
        RoleSummaryResponse(
            id=role.id,
            title=role.title,
            created_at=role.created_at,
            status=role_status(role, counts[role.id]),
            candidate_count=counts[role.id],
            max_applications=role.max_applications,
            applications_left=applications_left_note(role, counts[role.id]),
            public_token=role.public_token,
        )
        for role in roles
    ]


async def get_role(
    session: AsyncSession, user_id: UUID, role_id: UUID
) -> RoleDetailResponse:
    async with session.begin():
        role, version = await get_owned_role(session, user_id, role_id)
        count = await candidate_count(session, role.id)
    return detail_response(role, version, count)


async def create_role(
    session: AsyncSession, user_id: UUID, role_input: RoleInput
) -> RoleDetailResponse:
    content = validate_role_input(role_input)
    async with session.begin():
        # The lock makes the count and the insert one step per user (S2-B3, S2-E15).
        await queries.lock_role_creation_for_user(session, user_id)
        if await queries.count_roles(session, user_id) >= MAX_ROLES_PER_USER:
            raise RoleLimitReachedError()
        role = Role(
            id=uuid4(),
            user_id=user_id,
            title=content.title,
            max_applications=content.max_applications,
            public_token=new_public_token(),
            # New roles start closed: the recruiter enables them (S2-B2, D-20).
            accepting_applications=False,
            current_version=FIRST_VERSION,
            edit_revision=FIRST_EDIT_REVISION,
        )
        version = new_version(role.id, FIRST_VERSION, content)
        queries.add_role(session, role, version)
    return detail_response(role, version, candidate_count=0)


def new_version(
    role_id: UUID, version_number: int, content: RoleContent
) -> RoleVersion:
    return RoleVersion(
        id=uuid4(),
        role_id=role_id,
        version_number=version_number,
        description=content.description,
        criteria=criteria_document(content.criteria),
    )


async def update_role(
    session: AsyncSession, user_id: UUID, role_id: UUID, role_update: RoleUpdate
) -> RoleDetailResponse:
    """Save the edit form (S2-B4, S2-B12).

    - A stale edit revision is a conflict, whatever was changed.
    - Description or criteria changed: a new version, and the role points to it.
    - Only title or maximum changed: no version.
    - Nothing changed: nothing is written.
    """
    content = validate_role_input(role_update)
    async with session.begin():
        role = await queries.lock_role(session, user_id, role_id)
        if role is None:
            raise NotFoundError()
        if role.edit_revision != role_update.edit_revision:
            raise EditConflictError()
        version = await queries.find_version(session, role.id, role.current_version)

        changed_values = changed_role_values(role, content)
        if content_changed(version, content):
            version = new_version(role.id, role.current_version + 1, content)
            queries.add_version(session, version)
            changed_values["current_version"] = version.version_number
        if changed_values:
            applied = await queries.update_edited_fields(
                session, user_id, role_id, role_update.edit_revision, changed_values
            )
            if not applied:
                # Unreachable while the row is locked; kept so a lost lock never
                # turns into a silent overwrite.
                raise EditConflictError()
        count = await candidate_count(session, role.id)
    return detail_response(role, version, count)


def changed_role_values(role: Role, content: RoleContent) -> dict[str, Any]:
    """The fields of `roles` that differ; neither creates a version (S2-B4)."""
    values: dict[str, Any] = {}
    if role.title != content.title:
        values["title"] = content.title
    if role.max_applications != content.max_applications:
        values["max_applications"] = content.max_applications
    return values


def content_changed(version: RoleVersion, content: RoleContent) -> bool:
    current = version_comparison_key(version.description, version.criteria)
    submitted = version_comparison_key(
        content.description, criteria_document(content.criteria)
    )
    return current != submitted


async def set_accepting_applications(
    session: AsyncSession, user_id: UUID, role_id: UUID, accepting: bool
) -> RoleDetailResponse:
    """Takes effect at once (S2-B7); no version, no edit conflict (S2-AC23)."""
    return await change_link_settings(
        session, user_id, role_id, {"accepting_applications": accepting}
    )


async def regenerate_public_token(
    session: AsyncSession, user_id: UUID, role_id: UUID
) -> RoleDetailResponse:
    """The old token no longer matches any role, so its link is closed at once. The
    switch and the edit revision stay as they are (S2-B8, S2-AC23)."""
    return await change_link_settings(
        session, user_id, role_id, {"public_token": new_public_token()}
    )


async def change_link_settings(
    session: AsyncSession, user_id: UUID, role_id: UUID, values: dict[str, Any]
) -> RoleDetailResponse:
    async with session.begin():
        if not await queries.update_link_settings(session, user_id, role_id, values):
            raise NotFoundError()
        role, version = await get_owned_role(session, user_id, role_id)
        count = await candidate_count(session, role.id)
    return detail_response(role, version, count)


async def delete_role(
    session: AsyncSession, storage: CvStorage, user_id: UUID, role_id: UUID
) -> int:
    """Delete the role and everything under it in one transaction (S2-B10, S2-E16).

    The CV paths of its candidates are copied into file_cleanup in the same
    transaction, and the files are removed after the commit; any left behind are
    removed by the cleaner (architecture.md section 6). Returns how many candidates
    were deleted.
    """
    async with session.begin():
        # The lock keeps a submission from adding a candidate between the copy of the
        # paths and the delete (S3-B8 locks the same row).
        if await queries.lock_role(session, user_id, role_id) is None:
            raise NotFoundError()
        count = await candidate_count(session, role_id)
        paths = await file_cleanup.queue_role_files(session, role_id)
        await queries.delete_role(session, user_id, role_id)
    await file_cleanup.remove_files_now(session, storage, paths)
    return count


# --- Public link (Spec 3) ----------------------------------------------------------


@dataclass(frozen=True)
class PublicRole:
    """What the public application page may know of a role: never the criteria
    (S3-AC18)."""

    id: UUID
    title: str
    description: str


async def find_accepting_role(session: AsyncSession, token: str) -> PublicRole | None:
    """The role behind a public link if it accepts applications: enabled and not full.
    Unknown, old, disabled, and full links all give None (S3-B3). Runs inside the
    caller's transaction."""
    found = await queries.find_role_by_token(session, token)
    if found is None:
        return None
    role, version = found
    if role_status(role, await candidate_count(session, role.id)) != "accepting":
        return None
    return PublicRole(id=role.id, title=role.title, description=version.description)


async def lock_accepting_role(session: AsyncSession, role_id: UUID, token: str) -> bool:
    """Lock the role for the rest of the caller's transaction and re-check that its
    link still accepts applications, counting every candidate in any status (S3-B8,
    S2-B16)."""
    role = await queries.lock_role_by_token(session, role_id, token)
    if role is None:
        return False
    return role_status(role, await candidate_count(session, role.id)) == "accepting"
