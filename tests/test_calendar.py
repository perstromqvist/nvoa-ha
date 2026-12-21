"""Tests of the calendar."""

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant

from .test_flow_and_entities import _setup

CALENDAR = "calendar.nvoa_exempelvagen_1_pickups"


async def _events(hass, start, end):
    response = await hass.services.async_call(
        "calendar",
        "get_events",
        {"entity_id": CALENDAR, "start_date_time": start, "end_date_time": end},
        blocking=True,
        return_response=True,
    )
    return [(e["start"], e["end"], e["summary"]) for e in response[CALENDAR]["events"]]


async def test_calendar(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, search_payload, schedule_payload
):
    await hass.config.async_set_time_zone("Europe/Stockholm")
    freezer.move_to("2026-10-22 12:00:00+02:00")
    await _setup(hass, search_payload, schedule_payload)

    state = hass.states.get(CALENDAR)
    assert state.state == "off"
    assert state.attributes["message"] == "Mat/Rest"
    assert state.attributes["all_day"] is True
    assert "Tvåfackskärl 240 L" in state.attributes["description"]

    assert await _events(hass, "2026-10-01 00:00:00", "2026-12-01 00:00:00") == [
        ("2026-10-23", "2026-10-24", "Mat/Rest"),
        ("2026-10-23", "2026-10-24", "Restavfall"),
        ("2026-10-30", "2026-10-31", "Plast/Papper"),
        ("2026-11-10", "2026-11-11", "Glas OF/FG"),
    ]
    # Whole local days: the day before and the day after hold nothing.
    assert await _events(hass, "2026-10-22 00:00:00", "2026-10-23 00:00:00") == []
    assert await _events(hass, "2026-10-24 00:00:00", "2026-10-25 00:00:00") == []


async def test_calendar_is_on_during_the_pickup_day(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, search_payload, schedule_payload
):
    await hass.config.async_set_time_zone("Europe/Stockholm")
    freezer.move_to("2026-10-23 07:00:00+02:00")
    await _setup(hass, search_payload, schedule_payload)
    assert hass.states.get(CALENDAR).state == "on"
