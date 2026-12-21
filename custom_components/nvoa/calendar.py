"""Calendar for the NVOA integration."""

from __future__ import annotations

from datetime import datetime, timedelta

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .api import WasteService
from .coordinator import NvoaConfigEntry, NvoaCoordinator
from .entity import NvoaEntity

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: NvoaConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the calendar."""
    async_add_entities([NvoaCalendar(entry.runtime_data)])


def _event(service: WasteService) -> CalendarEvent:
    """Return the next pickup of a service as an all-day event."""
    assert service.next_pickup is not None
    bin_text = " ".join(filter(None, (service.bin_type, service.bin_size)))
    details = (bin_text, service.bin_direction, service.frequency)
    return CalendarEvent(
        summary=service.waste_type,
        start=service.next_pickup,
        end=service.next_pickup + timedelta(days=1),
        description="\n".join(filter(None, details)),
        uid=f"{service.id}_{service.next_pickup.isoformat()}",
    )


class NvoaCalendar(NvoaEntity, CalendarEntity):
    """The next pickup of every service. NVOA does not publish later dates."""

    _attr_translation_key = "pickups"
    _attr_icon = "mdi:trash-can-outline"

    def __init__(self, coordinator: NvoaCoordinator) -> None:
        """Initialize the calendar."""
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_calendar"

    @property
    def event(self) -> CalendarEvent | None:
        """Return today's pickup, or the next one."""
        upcoming = self.coordinator.upcoming()
        return _event(upcoming[0]) if upcoming else None

    async def async_get_events(
        self, hass: HomeAssistant, start_date: datetime, end_date: datetime
    ) -> list[CalendarEvent]:
        """Return the pickups that overlap a period."""
        events = [_event(service) for service in self.coordinator.upcoming()]
        return [
            event
            for event in events
            if dt_util.start_of_local_day(event.start) < end_date
            and dt_util.start_of_local_day(event.end) > start_date
        ]
