"""The English check of CV text with lingua-py (architecture.md section 7, D-34).

One detector is built at start-up with English and a fixed list of other likely CV
languages; the confidence for English is relative to that list, so the list matters.
A failure of the detector raises LanguageCheckError and never counts as English
(S3-E26, D-51). Plain values in, plain values out.
"""

from functools import lru_cache

from lingua import Language, LanguageDetector, LanguageDetectorBuilder

from app.core.config import get_settings

# Proposed default list of architecture.md section 7, step 2.
DETECTOR_LANGUAGES = (
    Language.ENGLISH,
    Language.ARABIC,
    Language.FRENCH,
    Language.SPANISH,
    Language.GERMAN,
    Language.ITALIAN,
    Language.PORTUGUESE,
    Language.DUTCH,
    Language.TURKISH,
    Language.RUSSIAN,
    Language.CHINESE,
    Language.HINDI,
    Language.URDU,
    Language.PERSIAN,
)


class LanguageCheckError(Exception):
    """The detector itself failed; the CV must be rejected with the generic error."""


@lru_cache
def get_language_detector() -> LanguageDetector:
    # High accuracy mode (the default). Models are loaded now, not on the first CV.
    return (
        LanguageDetectorBuilder.from_languages(*DETECTOR_LANGUAGES)
        .with_preloaded_language_models()
        .build()
    )


def english_confidence(text: str) -> float:
    """Confidence from 0 to 1 that the text is English. CPU-bound: call it in a thread.

    Only the first LANGUAGE_CHECK_MAX_CHARS characters are checked, to bound the time;
    the stored text is not changed.
    """
    sample = text[: get_settings().language_check_max_chars]
    try:
        return get_language_detector().compute_language_confidence(
            sample, Language.ENGLISH
        )
    except Exception:  # noqa: BLE001  (any detector failure rejects, D-51)
        # The library's message is not kept: it could quote the CV text (NFR-15).
        raise LanguageCheckError() from None
