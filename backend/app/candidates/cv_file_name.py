"""The file name a CV is downloaded under (architecture.md section 6)."""

import unicodedata

CV_FILE_PREFIX = "CV"
CV_FILE_EXTENSION = ".pdf"
# Latin letters that Unicode does not split into a base letter and an accent.
LETTERS_WITHOUT_DECOMPOSITION = str.maketrans(
    {
        "ß": "ss",
        "æ": "ae",
        "Æ": "AE",
        "œ": "oe",
        "Œ": "OE",
        "ø": "o",
        "Ø": "O",
        "ł": "l",
        "Ł": "L",
        "đ": "d",
        "Đ": "D",
        "ð": "d",
        "Ð": "D",
        "þ": "th",
        "Þ": "Th",
        "ı": "i",
    }
)


def cv_file_name(candidate_name: str) -> str:
    """For example "CV - Jane Doe.pdf": accents folded to plain letters, and only letters, spaces,
    and hyphens kept, so the name is safe in a download header (architecture.md
    section 6)."""
    folded = unicodedata.normalize(
        "NFKD", candidate_name.translate(LETTERS_WITHOUT_DECOMPOSITION)
    )
    kept = "".join(
        character
        for character in folded
        if (character.isascii() and character.isalpha()) or character in " -"
    )
    words = " ".join(kept.split())
    if not words:
        return f"{CV_FILE_PREFIX}{CV_FILE_EXTENSION}"
    return f"{CV_FILE_PREFIX} - {words}{CV_FILE_EXTENSION}"
