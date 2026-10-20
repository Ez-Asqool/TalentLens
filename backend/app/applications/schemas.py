"""Response shapes of the public application endpoints (Spec 3).

The request is a multipart form read by `form_reading.py`; its rules are applied by
`validation.py` and the service.
"""

from typing import Literal

from pydantic import BaseModel


class PublicRoleResponse(BaseModel):
    """Only the title and the description: criteria are never shown (S3-AC18)."""

    title: str
    description: str


class ApplicationReceivedResponse(BaseModel):
    """The same answer for a stored application, a duplicate email, and a filled
    honeypot, so none of them can be told apart (S3-B2, S3-B6)."""

    status: Literal["received"] = "received"
