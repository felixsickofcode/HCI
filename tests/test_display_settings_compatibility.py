from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from app.schemas.display_settings import DisplaySettings, DisplaySettingsRead

pytestmark = pytest.mark.no_db


@pytest.mark.parametrize("payload", [
    {"fontFamily": "atkinson", "theme": "navy"},
    {"font_family": "atkinson", "theme": "navy"},
])
def test_retired_font_is_normalized_without_changing_black_theme_or_other_settings(payload):
    settings = DisplaySettings.model_validate({**payload, "fontSize": 24})
    assert settings.font_family == "inter"
    assert settings.theme == "navy"
    assert settings.font_size == 24


def test_saved_legacy_settings_can_still_be_read():
    record = SimpleNamespace(
        schema_version=2,
        updated_at=datetime.now(timezone.utc),
        settings={"fontFamily": "atkinson", "theme": "navy", "lineHeight": 2.4},
    )
    result = DisplaySettingsRead.from_record(record).model_dump(by_alias=True)
    assert result["display"]["fontFamily"] == "inter"
    assert result["display"]["theme"] == "navy"
    assert result["display"]["lineHeight"] == 2.4
