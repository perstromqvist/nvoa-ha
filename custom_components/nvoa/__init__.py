"""NVOA (Nacka Vatten och Avfall) waste pickup integration."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import NvoaClient
from .const import CARD_URL, DOMAIN, IMAGES_URL
from .coordinator import NvoaConfigEntry, NvoaCoordinator

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.CALENDAR,
    Platform.SENSOR,
]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_FRONTEND = Path(__file__).parent / "frontend"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the dashboard cards and their drawings, and load the cards."""
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(CARD_URL, str(_FRONTEND / "nvoa-card.js"), False),
            StaticPathConfig(IMAGES_URL, str(_FRONTEND / "images"), True),
        ]
    )
    # The version makes browsers load the new card after an update.
    integration = await async_get_integration(hass, DOMAIN)
    add_extra_js_url(hass, f"{CARD_URL}?v={integration.version}")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: NvoaConfigEntry) -> bool:
    """Set up NVOA from a config entry."""
    client = NvoaClient(async_get_clientsession(hass))
    coordinator = NvoaCoordinator(hass, entry, client)
    await coordinator.async_config_entry_first_refresh()

    entry.runtime_data = coordinator
    coordinator.async_start_midnight_tick()

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def _async_options_updated(hass: HomeAssistant, entry: NvoaConfigEntry) -> None:
    """Re-evaluate entities when options change (advance days is read at runtime)."""
    entry.runtime_data.async_update_listeners()


async def async_unload_entry(hass: HomeAssistant, entry: NvoaConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
