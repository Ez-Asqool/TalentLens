"""The English check of CV text (architecture.md section 7, D-34, S3-E24 to S3-E26)."""

import pytest

from app.core.constants import MIN_ENGLISH_CONFIDENCE
from app.integrations import language
from app.integrations.language import LanguageCheckError, english_confidence
from tests import pdfs

ENGLISH_WITH_ARABIC_SECTION = (
    pdfs.ENGLISH_CV + "\n\nنبذة: مهندس برمجيات ذو خبرة في الأنظمة."
)


@pytest.mark.parametrize(
    "text",
    [
        pytest.param(pdfs.ENGLISH_CV, id="english"),
        pytest.param(pdfs.ENGLISH_CV_WITH_ARABIC_LANGUAGE_SKILL, id="arabic-skill"),
        pytest.param(ENGLISH_WITH_ARABIC_SECTION, id="english-dominates"),
    ],
)
def test_english_text_passes(text: str) -> None:
    assert english_confidence(text) >= MIN_ENGLISH_CONFIDENCE


@pytest.mark.parametrize(
    "text",
    [
        pytest.param(pdfs.ARABIC_CV, id="arabic"),
        pytest.param(pdfs.FRENCH_CV, id="french"),
        pytest.param(pdfs.SPANISH_CV, id="spanish"),
        # No letters at all: nothing to call English (S3-E25).
        pytest.param("2019 - 2024 / 555 0100 / 42 " * 10, id="undetectable"),
    ],
)
def test_other_text_fails(text: str) -> None:
    assert english_confidence(text) < MIN_ENGLISH_CONFIDENCE


def test_detector_failure_raises_and_never_passes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class BrokenDetector:
        def compute_language_confidence(self, *_: object) -> float:
            raise RuntimeError("model missing")

    monkeypatch.setattr(language, "get_language_detector", BrokenDetector)

    with pytest.raises(LanguageCheckError):
        english_confidence(pdfs.ENGLISH_CV)
