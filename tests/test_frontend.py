"""Tests that the dashboard cards are served, and find what they read."""

from pathlib import Path
import re

from freezegun.api import FrozenDateTimeFactory
from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from custom_components.nvoa.const import CARD_URL, DOMAIN, IMAGES_URL

from .test_flow_and_entities import _setup

FRONTEND = Path(__file__).parent.parent / "custom_components" / "nvoa" / "frontend"


async def test_cards_and_drawings_are_served(
    hass: HomeAssistant, hass_client, search_payload, schedule_payload
):
    await _setup(hass, search_payload, schedule_payload)
    version = (await async_get_integration(hass, DOMAIN)).version
    assert f"{CARD_URL}?v={version}" in hass.data[DATA_EXTRA_MODULE_URL].urls

    client = await hass_client()
    response = await client.get(CARD_URL)
    assert response.status == 200
    assert "javascript" in response.content_type

    # Every drawing the card asks for exists, and every drawing is used.
    card = (FRONTEND / "nvoa-card.js").read_text(encoding="utf-8")
    pictures = set(re.findall(r'picture: "([a-z-]+)"', card))
    assert pictures == {path.stem for path in (FRONTEND / "images").glob("*.svg")}
    for picture in pictures:
        response = await client.get(f"{IMAGES_URL}/{picture}.svg")
        assert response.status == 200
        assert response.content_type == "image/svg+xml"


async def test_attributes_the_cards_read(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, search_payload, schedule_payload
):
    freezer.move_to("2026-10-22 12:00:00+02:00")
    await _setup(hass, search_payload, schedule_payload)
    mat = hass.states.get("sensor.nvoa_exempelvagen_1_mat_rest").attributes
    assert mat["waste_type"] == "Mat/Rest"
    assert {"service_id", "bin_type", "bin_size", "bin_direction_short"} <= set(mat)
    assert "service_id" not in hass.states.get("sensor.nvoa_exempelvagen_1_next_pickup").attributes
    soon = hass.states.get("binary_sensor.nvoa_exempelvagen_1_pickup_soon").attributes
    assert {"advance_days", "pickup_done_time"} <= set(soon)
