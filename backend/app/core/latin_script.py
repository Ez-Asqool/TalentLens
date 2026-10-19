"""The English-only rule for text fields: letters must be Latin (D-28, S2-B14).

Only letters are checked. Digits, spaces, punctuation, and symbols are allowed, and
accented Latin letters ("é", "ñ") pass. A letter of any other script fails.
"""

import unicodedata


def contains_non_latin_letter(text: str) -> bool:
    return any(is_non_latin_letter(character) for character in text)


def is_non_latin_letter(character: str) -> bool:
    if not unicodedata.category(character).startswith("L"):
        return False
    # Every Latin letter's Unicode name contains the word LATIN, for example
    # "LATIN SMALL LETTER E WITH ACUTE" or "FULLWIDTH LATIN CAPITAL LETTER A".
    return "LATIN" not in unicodedata.name(character, "").split()
