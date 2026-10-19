from collections.abc import Iterator

import pytest

from app.core.config import SettingsError, get_settings


@pytest.fixture(autouse=True)
def fresh_settings() -> Iterator[None]:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_missing_frontend_origin_stops_start_up(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("FRONTEND_ORIGIN")

    with pytest.raises(SettingsError, match="FRONTEND_ORIGIN"):
        get_settings()


def test_settings_error_names_the_setting_but_never_a_value(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("FRONTEND_ORIGIN", "")
    monkeypatch.setenv("SUPABASE_URL", "https://value-that-must-not-leak.example")
    monkeypatch.setenv("DATABASE_URL", "secret-database-url")

    with pytest.raises(SettingsError) as raised:
        get_settings()

    message = str(raised.value)
    assert "FRONTEND_ORIGIN" in message
    assert "value-that-must-not-leak" not in message
    assert "secret-database-url" not in message
    # The original validation error, which holds the values, is not chained.
    assert raised.value.__suppress_context__


def test_urls_are_normalized(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", " https://project.supabase.co/ ")
    monkeypatch.setenv("FRONTEND_ORIGIN", "http://localhost:3000/")

    settings = get_settings()

    assert settings.frontend_origin == "http://localhost:3000"
    assert settings.supabase_auth_url == "https://project.supabase.co/auth/v1"
    assert (
        settings.jwks_url == "https://project.supabase.co/auth/v1/.well-known/jwks.json"
    )


def test_missing_app_env_stops_start_up(monkeypatch: pytest.MonkeyPatch) -> None:
    # D-48: no default, so a backend never guesses which project it talks to.
    monkeypatch.delenv("APP_ENV")

    with pytest.raises(SettingsError, match="APP_ENV"):
        get_settings()


def test_unknown_app_env_stops_start_up(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_ENV", "staging")

    with pytest.raises(SettingsError, match="APP_ENV"):
        get_settings()


def test_missing_database_url_stops_start_up(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL")

    with pytest.raises(SettingsError, match="DATABASE_URL"):
        get_settings()
