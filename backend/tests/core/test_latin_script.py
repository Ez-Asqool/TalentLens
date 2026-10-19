"""English-only rule for text fields: non-Latin letters fail (S2-B14, D-28)."""

import pytest

from app.core.latin_script import contains_non_latin_letter


@pytest.mark.parametrize(
    "text",
    [
        "Senior Backend Engineer",
        "C# / .NET (5+ years)",  # S2-AC26
        "Développeur logiciel à Paris, équipe données",  # S2-E23: French passes
        "José O'Brien-Smith, Ñandú, Straße",
        "+ # . / ( ) & - 100% 3.5",
        "",
    ],
)
def test_latin_text_passes(text: str) -> None:
    assert not contains_non_latin_letter(text)


@pytest.mark.parametrize(
    "text",
    [
        "مهندس برمجيات",  # Arabic
        "Python developer, speaks العربية",  # S2-E22: one Arabic word is enough
        "Инженер",  # Cyrillic
        "软件工程师",  # Chinese
        "Ελληνικά",  # Greek
        "Engineer ש",  # one Hebrew letter
    ],
)
def test_non_latin_letters_fail(text: str) -> None:
    assert contains_non_latin_letter(text)
