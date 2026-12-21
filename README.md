<p align="center">
  <img src="https://img.shields.io/badge/NVOA-Sophämtning-2e7d32?style=for-the-badge&logo=homeassistant&logoColor=white" alt="NVOA Sophämtning">
</p>

<h1 align="center">NVOA Waste Pickup for Home Assistant</h1>

<p align="center">
  Never miss a bin day again. Pickup dates from <strong>Nacka Vatten och Avfall</strong> as sensors, ready for notifications and dashboards.
</p>

<p align="center">
  <a href="https://github.com/hacs/integration">
    <img src="https://img.shields.io/badge/HACS-Custom-orange.svg?style=for-the-badge" alt="HACS Custom">
  </a>
  <a href="https://github.com/perstromqvist/nvoa-ha/releases">
    <img src="https://img.shields.io/github/v/release/perstromqvist/nvoa-ha?style=for-the-badge" alt="Latest release">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/perstromqvist/nvoa-ha?style=for-the-badge" alt="License">
  </a>
  <a href="https://www.home-assistant.io/">
    <img src="https://img.shields.io/badge/Home%20Assistant-2025.3%2B-blueviolet?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2025.3+">
  </a>
  <img src="https://img.shields.io/badge/Coding%20by-Claude-D97757?style=for-the-badge" alt="Coding by Claude">
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=perstromqvist&repository=nvoa-ha&category=integration">
    <img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open in HACS">
  </a>
</p>

---

A read-only custom Home Assistant integration for household waste collection in **Nacka kommun**. It reads the same public web service as NVOA's own [pickup schedule page](https://futureweb.nvoa.se/EDP/FutureWebBasic/SimpleWastePickup/simplewastepickup), so there is nothing to log in to and no API key to request.

> [!NOTE]
> This is an unofficial, independent project. It is not affiliated with or endorsed by Nacka Vatten och Avfall (NVOA).

## ✨ Features

- **Address search in the setup dialog.** Type part of your street address, pick yourself from the matches. No URLs to edit, no YAML.
- **Automatic service discovery.** One date sensor per active service at your address (Restavfall, Mat/Rest, Plast/Papper, Glas and so on). Nothing is hardcoded to specific fee codes, so it works for any combination of bins.
- **Next pickup sensor.** The earliest upcoming date, with the list of what is collected that day.
- **Notification-ready binary sensor.** "Pickup soon" turns on a configurable number of days before a pickup. Trigger your automations on it instead of writing date maths in templates.
- **Bin details as attributes.** Size, type, number of bins, pickup rhythm and which way the bin handle should face.
- **Always current.** Data is refreshed every 6 hours and re-evaluated just after midnight, so "days until" is right without extra API calls.
- **Calendar.** The next pickup of every service in Home Assistant's calendar.
- **Dashboard cards.** Two cards with a drawing of every bin, a countdown and a reminder the day before. They load by themselves.
- **Swedish and English UI.**

## 🧠 How it works

```
NVOA web service ──► coordinator (every 6 h) ──► sensors ──► your automations
                           ▲
                 re-evaluated at 00:05
```

NVOA only exposes the **next** pickup date per service, not a full calendar. When a pickup date has passed, the integration asks NVOA for the next one shortly after midnight.

## 📋 Requirements

- Home Assistant **2025.3.0** or newer
- [HACS](https://hacs.xyz/) (or manual installation)
- A residential address in Nacka kommun that has a waste service with NVOA

## 📦 Installation

### Via HACS (recommended)

1. Click the **Open in HACS** badge above, or go to **HACS → ⋮ → Custom repositories** and add `https://github.com/perstromqvist/nvoa-ha` with category **Integration**.
2. Download **NVOA Waste Pickup**.
3. Restart Home Assistant.

### Manual

Copy the `custom_components/nvoa` folder to `/config/custom_components/nvoa` and restart Home Assistant.

## ⚙️ Setup

1. Go to **Settings → Devices & services → Add integration** and search for **NVOA**.
2. Enter at least 3 characters of your street address, for example `Storgatan 1`.
3. Select your address from the list. Up to 10 matches are shown, so be specific if yours is missing.
4. Done. A device named after your address is created with all entities.

> [!TIP]
> Moving or want to follow a second address? Use **⋮ → Reconfigure** on the integration to change address, or add the integration again for an additional one.

## 🗑️ Entities

All entities belong to one device per address (`NVOA <street>`). Entity IDs below use the example address `Storgatan 1`.

| Entity | Type | Description |
|--------|------|-------------|
| `sensor.nvoa_storgatan_1_restavfall` | date | Next pickup of that service. One sensor per service; it stays (as *unknown*) if NVOA temporarily stops listing the service. |
| `sensor.nvoa_storgatan_1_mat_rest` | date | Same, for each additional service (Plast/Papper, Glas OF/FG and so on). |
| `sensor.nvoa_storgatan_1_next_pickup` | date | Earliest upcoming pickup across all services. |
| `binary_sensor.nvoa_storgatan_1_pickup_soon` | on/off | On from *N* days before a pickup until the pickup is done (end of the pickup day, or the *Pickup done at* time). |
| `calendar.nvoa_storgatan_1_pickups` | calendar | The next pickup of every service as an all-day event. NVOA does not publish later dates. |

### Attributes

**Service sensors**

| Attribute | Example | Description |
|-----------|---------|-------------|
| `scheduled` | `true` | Whether NVOA currently has a pickup scheduled for the service. |
| `days_until` | `3` | Days until the pickup. |
| `service_id` | `244239` | NVOA's ID for the service the sensor currently follows. |
| `waste_type` | `Mat/Rest` | What NVOA calls the waste, also if you rename the sensor. |
| `frequency` | `Fredag udda vecka` | Pickup rhythm as NVOA describes it. |
| `bin_direction` | `Handtag och hjul ut mot vägen` | How the bin should be placed, as NVOA words it. |
| `bin_direction_short` | `Hjul mot vägen` | Short version for narrow screens: `Hjul mot vägen` or `Hjul från väg`. Unknown wordings are kept, minus the *Handtag och* prefix. |
| `bin_size` | `240 L` | Bin volume. |
| `bin_type` | `Tvåfackskärl` | Container type. |
| `number_of_bins` | `1` | Number of bins. |
| `pickups_per_year` | `26` | Pickups per year. |
| `fee_code` | `NYKÄ1` | NVOA's fee code for the service. |

**Next pickup sensor:** `types` (list of what is collected that day) and `days_until`.

**Pickup soon sensor:** `types`, `next_pickup`, `days_until`, `advance_days` and `pickup_done_time`.

## 🔔 Options

Open **Configure** on the integration:

| Option | Default | Description |
|--------|---------|-------------|
| Days of advance notice | `1` | The *Pickup soon* sensor turns on this many days before a pickup (0 to 14). `0` means only on the day itself. |
| Pickup done at | *empty* | Time when your bins are usually emptied, e.g. `08:00`. On the pickup day, *Pickup soon* turns off at this time instead of at midnight. Leave empty to keep it on all day. |

The sensor changes state at about 00:05, so with `1` it is on for the whole day before the pickup and the pickup day itself, up to *Pickup done at* if set. The date sensors are not affected: they show today's date for the whole pickup day.

## 🖼️ Dashboard cards

The integration comes with two cards. Home Assistant loads them by itself, so there is no dashboard resource to add. Edit a dashboard, select **Add card** and search for **NVOA**. Both cards can be set up in the visual editor. After installing or updating, restart Home Assistant and reload the browser.

<img src="docs/images/card.png" alt="The NVOA card in Swedish: a reminder that Mat/Rest and Restavfall are collected tomorrow, and a tile for each of four bins with its drawing, size, direction, date and countdown." width="435">

### All bins at an address

```yaml
type: custom:nvoa-card
device_id: ""          # optional, the first address when empty
title: ""              # optional, the street when empty
layout: tiles          # optional: tiles or list
show_header: true      # optional
show_banner: true      # optional, the reminder the day before and on the day
show_direction: true   # optional, which way the bin should face
hide:                  # optional, services not to show
  - sensor.nvoa_storgatan_1_restavfall
```

If *Pickup done at* is set, today's reminder goes away at that time.

### One bin

```yaml
type: custom:nvoa-bin-card
entity: sensor.nvoa_storgatan_1_mat_rest
name: ""               # optional
```

## 🤖 Examples

### Evening reminder

```yaml
automation:
  - alias: "Bin day reminder"
    triggers:
      - trigger: time
        at: "18:00:00"
    conditions:
      - condition: state
        entity_id: binary_sensor.nvoa_storgatan_1_pickup_soon
        state: "on"
      - condition: template
        value_template: >-
          {{ state_attr('binary_sensor.nvoa_storgatan_1_pickup_soon', 'days_until') == 1 }}
    actions:
      - action: notify.notify
        data:
          title: "Sophämtning imorgon"
          message: >-
            {{ state_attr('binary_sensor.nvoa_storgatan_1_pickup_soon', 'types') | join(', ') }}
```

### Markdown card

```yaml
type: markdown
title: Sophämtning
content: >-
  **Nästa:** {{ states('sensor.nvoa_storgatan_1_next_pickup') }}
  ({{ state_attr('sensor.nvoa_storgatan_1_next_pickup', 'days_until') }} dagar)

  {{ state_attr('sensor.nvoa_storgatan_1_next_pickup', 'types') | join(' + ') }}
```

Remember to replace the entity IDs with your own. You find them under **Settings → Devices & services → NVOA**.

## 🔧 Troubleshooting

| Symptom | Likely cause |
|---------|--------------|
| *No addresses found* in setup | Check the spelling, or search with fewer characters. NVOA lists addresses as `Street 12, Area (id)`. |
| *Cannot reach NVOA* | NVOA's web service is down or your Home Assistant has no internet access. Try again later. |
| *Unexpected response* | NVOA returned an error page, or its firewall rejected the request. Enable debug logging (below) and open an issue. |
| Sensor shows *unknown* | The pickup date has passed and the next one has not been published yet. Infrequent services (glass is emptied quarterly) can drop out of NVOA's data for a while between periods. The sensor comes back by itself when NVOA schedules the service again, also if NVOA gives it a new ID. |

To see exactly what NVOA returns, download diagnostics from the device page (⋮ → *Download diagnostics*). The address is redacted.

Enable debug logging in `configuration.yaml`:

```yaml
logger:
  logs:
    custom_components.nvoa: debug
```

## 🙋 Contributing

Issues and pull requests are welcome. If you use a service type that gets a poor name, icon or attributes, open an issue with the `Description` and `WasteType` values from your schedule (or attach the diagnostics file). Install the test packages with `pip install -r requirements_test.txt` (Python 3.14). Tests run with `pytest` using [pytest-homeassistant-custom-component](https://github.com/MatthewFlamm/pytest-homeassistant-custom-component), and the tests of the cards with `node --test tests/card.test.mjs` (Node 22 or newer).

## 📄 License

MIT. See [LICENSE](LICENSE).
