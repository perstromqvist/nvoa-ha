/**
 * Dashboard cards for the NVOA integration, which loads this file by itself.
 *
 * nvoa-card      Every service at one address, with a reminder the day before.
 * nvoa-bin-card  One service, for a sections dashboard.
 *
 * Adapted from the cards of https://github.com/mattsfalco/srv-atervinning
 */

// Home Assistant replaces the registry of custom elements while it starts, and
// forgets the elements defined before that. This file is small and often loads
// first, so wait until the app itself is there.
await customElements.whenDefined("home-assistant");

const DOMAIN = "nvoa";
// The integration adds its version to the address of this file. Passing it on
// makes browsers fetch new drawings after an update.
const VERSION = new URL(import.meta.url).searchParams.get("v") || "";

const STRINGS = {
  en: {
    today: "Today",
    tomorrow: "Tomorrow",
    noDate: "No date yet",
    unavailable: "Unavailable",
    todayTitle: "Today: {names}",
    tomorrowTitle: "Tomorrow: {names}",
    putOut: "Put the bins out tonight.",
    toRoad: "Wheels towards the road",
    fromRoad: "Wheels away from the road",
    noDevice:
      "No NVOA address was found. Add the integration under Settings → Devices & services, or choose another address in the card.",
    noServices: "No waste services to show.",
    noEntity: "Choose a waste service in the settings of the card.",
    device_id: "Address (empty for the first one)",
    title: "Title (empty for the address)",
    show_header: "Show the address at the top",
    show_banner: "Remind me the day before",
    show_direction: "Show which way the bin should face",
    layout: "Layout",
    tiles: "Tiles",
    list: "List",
    hide: "Services to hide",
    entity: "Waste service",
    name: "Name (empty for the name of the service)",
    cardName: "NVOA waste pickup",
    cardDescription: "The next pickup of every bin at your address, with a reminder the day before.",
    binName: "NVOA bin",
    binDescription: "The next pickup of one bin.",
  },
  sv: {
    today: "Idag",
    tomorrow: "Imorgon",
    noDate: "Inget datum än",
    unavailable: "Ej tillgänglig",
    todayTitle: "Idag: {names}",
    tomorrowTitle: "Imorgon: {names}",
    putOut: "Ställ ut kärlen ikväll.",
    toRoad: "Hjul mot vägen",
    fromRoad: "Hjul från vägen",
    noDevice:
      "Hittade ingen NVOA-adress. Lägg till integrationen under Inställningar → Enheter och tjänster, eller välj en annan adress i kortet.",
    noServices: "Inga tjänster att visa.",
    noEntity: "Välj en tjänst i kortets inställningar.",
    device_id: "Adress (tom för den första)",
    title: "Rubrik (tom för adressen)",
    show_header: "Visa adressen överst",
    show_banner: "Påminn mig dagen innan",
    show_direction: "Visa åt vilket håll kärlet ska stå",
    layout: "Layout",
    tiles: "Rutor",
    list: "Lista",
    hide: "Tjänster att dölja",
    entity: "Tjänst",
    name: "Namn (tomt för tjänstens namn)",
    cardName: "NVOA sophämtning",
    cardDescription: "Nästa hämtning för varje kärl på din adress, med en påminnelse dagen innan.",
    binName: "NVOA kärl",
    binDescription: "Nästa hämtning för ett kärl.",
  },
};

// The drawing and colour of each kind of waste. NVOA names services freely, so
// the kind is found by keyword, like the icons in sensor.py. First match wins.
const KINDS = [
  { picture: "glass", color: "#1daf8e", test: (text) => /glas/.test(text) },
  { picture: "paper-plastic", color: "#bea064", test: (text) => /plast|papper|tidning/.test(text) },
  {
    picture: "food-residual",
    color: "#00a04b",
    test: (text) => /(^|[^a-zåäö])mat/.test(text) && /rest/.test(text),
  },
  { picture: "food", color: "#00a04b", test: (text) => /(^|[^a-zåäö])mat/.test(text) },
  { picture: "garden", color: "#2e8b57", test: (text) => /trädgård/.test(text) },
  { picture: "residual", color: "#6d7b84", test: (text) => /rest|hushåll/.test(text) },
];
const OTHER = { picture: "other", color: "#7d8b92" };

function kindOf(attributes) {
  for (const text of [attributes.waste_type, attributes.description]) {
    const lowered = String(text || "").toLowerCase();
    const kind = KINDS.find((item) => item.test(lowered));
    if (kind) return kind;
  }
  return OTHER;
}

// --- Language and text -------------------------------------------------------

const localeOf = (hass) => (hass.locale && hass.locale.language) || hass.language || "en";
const stringsFor = (language) =>
  STRINGS[String(language || "").toLowerCase().split(/[-_]/)[0]] || STRINGS.en;
// The card picker and the editor do not pass hass: they use the page's language.
const pageStrings = () => stringsFor(document.documentElement.lang);

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => ESCAPES[char]);
const capitalize = (text) => (text ? text[0].toLocaleUpperCase() + text.slice(1) : text);

// --- Dates -------------------------------------------------------------------
// Pickups are whole days in the time zone of Home Assistant. They are kept as
// "YYYY-MM-DD" and counted in UTC, so the time zone of the browser and daylight
// saving time cannot move them.

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const utc = (date) => new Date(`${date}T00:00:00Z`);
const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);

// Today as "YYYY-MM-DD", and the time as "HH:MM".
function clock(hass) {
  const parts = {};
  for (const { type, value } of new Intl.DateTimeFormat("en-US", {
    timeZone: (hass.config && hass.config.time_zone) || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date())) {
    parts[type] = value;
  }
  return {
    today: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

function dateText(date, today, locale) {
  const options = { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" };
  if (date.slice(0, 4) !== today.slice(0, 4)) options.year = "numeric";
  return capitalize(new Intl.DateTimeFormat(locale, options).format(utc(date)));
}

// "Today", "Tomorrow", "In 5 days", "In 3 weeks", "In 3 months".
function countdown(days, strings, locale) {
  if (days === 0) return strings.today;
  if (days === 1) return strings.tomorrow;
  const relative = new Intl.RelativeTimeFormat(locale);
  if (days < 14) return capitalize(relative.format(days, "day"));
  if (days < 60) return capitalize(relative.format(Math.round(days / 7), "week"));
  return capitalize(relative.format(Math.round(days / 30.44), "month"));
}

// --- Devices and services ----------------------------------------------------

const nvoaDevices = (hass) =>
  Object.values(hass.devices || {}).filter((device) =>
    (device.identifiers || []).some(([domain]) => domain === DOMAIN)
  );

const deviceName = (device) => (device && (device.name_by_user || device.name)) || "";

const deviceStates = (hass, device) =>
  Object.values(hass.entities || {})
    .filter((entry) => entry.device_id === device.id)
    .map((entry) => hass.states[entry.entity_id])
    .filter(Boolean);

const isService = (state) => Boolean(state && state.attributes.service_id !== undefined);

function directionText(attributes, strings) {
  const text = attributes.bin_direction_short;
  if (text === "Hjul mot vägen") return strings.toRoad;
  if (text === "Hjul från väg") return strings.fromRoad;
  return text || "";
}

// Everything the cards show about one service.
function serviceView(state, device, today, strings) {
  const { attributes } = state;
  const kind = kindOf(attributes);
  const prefix = `${deviceName(device)} `;
  let name = attributes.friendly_name || state.entity_id;
  if (device && name.startsWith(prefix)) name = name.slice(prefix.length);
  const bins = attributes.number_of_bins > 1 ? `${attributes.number_of_bins} × ` : "";
  const bin = [attributes.bin_type, attributes.bin_size].filter(Boolean).join(" ");
  // A date that has passed stays in the state until NVOA gives the next one.
  const date = isDate(state.state) && state.state >= today ? state.state : null;
  return {
    entityId: state.entity_id,
    name,
    bin: bin && bins + bin,
    direction: directionText(attributes, strings),
    color: kind.color,
    picture: kind.picture,
    available: state.state !== "unavailable",
    date,
    days: date ? daysBetween(today, date) : null,
  };
}

// --- Markup ------------------------------------------------------------------

const STYLE = `
  :host { --nvoa-green: #2e7d32; }
  ha-card { overflow: hidden; }
  button { font: inherit; color: inherit; }
  .header { padding: 16px 16px 0; }
  .title { font-size: 1.15rem; font-weight: 600; line-height: 1.3; }
  .subtitle, .detail { color: var(--secondary-text-color); font-size: 0.85rem; line-height: 1.3; }
  .content { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
  .message { color: var(--secondary-text-color); }

  .banner { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: var(--nvoa-green); color: #fff; }
  .banner .pictures { display: flex; flex: none; }
  .banner .picture { box-shadow: 0 0 0 2px var(--nvoa-green); }
  .banner .picture + .picture { margin-left: -14px; }
  .banner-title { font-weight: 600; }
  .banner-text { font-size: 0.85rem; margin-top: 2px; }

  .picture { flex: none; width: var(--size); height: var(--size); border-radius: 50%; overflow: hidden;
    background: color-mix(in srgb, #efeae3 88%, var(--card-background-color, #fff)); }
  .picture img { width: 100%; height: 100%; display: block; }

  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 8px; border-radius: 14px; cursor: pointer; text-align: center;
    background: color-mix(in srgb, var(--accent) 9%, var(--card-background-color, #fff));
    border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent); }
  .tile .pill { margin-top: auto; }
  .tile:focus-visible, .row:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .name { font-weight: 600; line-height: 1.25; }

  .rows { display: flex; flex-direction: column; }
  .row { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; padding: 8px 4px; border: none; background: none; cursor: pointer; text-align: start; }
  .row + .row { border-top: 1px solid var(--divider-color); }
  .row.single { padding: 12px 16px; }
  .row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .row .end { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }

  .pill { padding: 3px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 600; white-space: nowrap;
    background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .pill.now { background: var(--nvoa-green); color: #fff; }
  .pill.off { background: color-mix(in srgb, var(--secondary-text-color) 14%, transparent); color: var(--secondary-text-color); }
`;

const pictureHtml = (view, size) =>
  `<span class="picture" style="--size:${size}px"><img alt="" src="/${DOMAIN}/images/${view.picture}.svg?v=${encodeURIComponent(VERSION)}"></span>`;

function pillHtml(view, strings, locale) {
  if (!view.available) return `<span class="pill off">${escapeHtml(strings.unavailable)}</span>`;
  if (!view.date) return `<span class="pill off">${escapeHtml(strings.noDate)}</span>`;
  const tone = view.days <= 1 ? " now" : "";
  return `<span class="pill${tone}">${escapeHtml(countdown(view.days, strings, locale))}</span>`;
}

const detailHtml = (text) => (text ? `<span class="detail">${escapeHtml(text)}</span>` : "");

const messageHtml = (text) =>
  `<ha-card><div class="content message">${escapeHtml(text)}</div></ha-card>`;

class NvoaBaseCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._drawn = "";
    this.shadowRoot.addEventListener("click", (event) => {
      const button = event.target.closest("[data-entity]");
      if (!button) return;
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          detail: { entityId: button.dataset.entity },
          bubbles: true,
          composed: true,
        })
      );
    });
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  // hass is set on every state change in Home Assistant. The card is only
  // drawn again when that changes something in it.
  _update() {
    if (!this._hass || !this._config) return;
    const html = this._html(this._hass, this._config);
    if (html === this._drawn) return;
    this._drawn = html;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>${html}`;
  }
}

class NvoaCard extends NvoaBaseCard {
  static getStubConfig() {
    return {};
  }

  static getConfigForm() {
    const strings = pageStrings();
    return {
      schema: [
        { name: "device_id", selector: { device: { integration: DOMAIN } } },
        { name: "title", selector: { text: {} } },
        {
          name: "layout",
          default: "tiles",
          selector: {
            select: {
              mode: "dropdown",
              options: ["tiles", "list"].map((value) => ({ value, label: strings[value] })),
            },
          },
        },
        { name: "show_header", default: true, selector: { boolean: {} } },
        { name: "show_banner", default: true, selector: { boolean: {} } },
        { name: "show_direction", default: true, selector: { boolean: {} } },
        {
          name: "hide",
          selector: { entity: { multiple: true, filter: { integration: DOMAIN, domain: "sensor" } } },
        },
      ],
      computeLabel: (item) => strings[item.name],
    };
  }

  setConfig(config) {
    if (config.layout && !["tiles", "list"].includes(config.layout)) {
      throw new Error("layout must be tiles or list");
    }
    if (config.hide && !Array.isArray(config.hide)) throw new Error("hide must be a list");
    this._config = { layout: "tiles", show_header: true, show_banner: true, show_direction: true, hide: [], ...config };
    this._update();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  _html(hass, config) {
    const locale = localeOf(hass);
    const strings = stringsFor(locale);
    const device = config.device_id
      ? (hass.devices || {})[config.device_id]
      : nvoaDevices(hass)[0];
    if (!device) return messageHtml(strings.noDevice);

    const { today, time } = clock(hass);
    const states = deviceStates(hass, device);
    const views = states
      .filter((state) => isService(state) && !config.hide.includes(state.entity_id))
      .map((state) => serviceView(state, device, today, strings))
      .sort(
        (a, b) =>
          (a.date || "9999").localeCompare(b.date || "9999") || a.name.localeCompare(b.name, locale)
      );
    // The "Pickup done at" option: after that time, today's bins are emptied.
    const soon = states.find((state) => state.attributes.advance_days !== undefined);
    const doneTime = soon && soon.attributes.pickup_done_time;
    const done = Boolean(doneTime && time >= doneTime);

    const parts = [];
    if (config.show_banner) parts.push(this._bannersHtml(views, done, strings, locale));
    if (!views.length) parts.push(`<div class="message">${escapeHtml(strings.noServices)}</div>`);
    else if (config.layout === "list") parts.push(this._listHtml(views, today, strings, locale));
    else parts.push(this._tilesHtml(views, today, strings, locale));

    const title = config.title || deviceName(device).replace(/^NVOA /, "");
    const header = config.show_header
      ? `<div class="header"><div class="title">${escapeHtml(title)}</div><div class="subtitle">${escapeHtml(
          device.manufacturer || ""
        )}</div></div>`
      : "";
    return `<ha-card>${header}<div class="content">${parts.join("")}</div></ha-card>`;
  }

  _bannersHtml(views, done, strings, locale) {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    const banner = (days, title, text) => {
      const due = views.filter((view) => view.available && view.days === days);
      if (!due.length) return "";
      const names = list.format(due.map((view) => view.name));
      return `<div class="banner"><span class="pictures">${due
        .map((view) => pictureHtml(view, 44))
        .join("")}</span><div><div class="banner-title">${escapeHtml(
        title.replace("{names}", () => names)
      )}</div>${text ? `<div class="banner-text">${escapeHtml(text)}</div>` : ""}</div></div>`;
    };
    return (done ? "" : banner(0, strings.todayTitle)) + banner(1, strings.tomorrowTitle, strings.putOut);
  }

  _tilesHtml(views, today, strings, locale) {
    const tiles = views.map(
      (view) => `<button class="tile" style="--accent:${view.color}" data-entity="${escapeHtml(view.entityId)}">
        ${pictureHtml(view, 80)}
        <span class="name">${escapeHtml(view.name)}</span>
        ${detailHtml(view.bin)}
        ${this._config.show_direction ? detailHtml(view.direction) : ""}
        ${detailHtml(view.date && dateText(view.date, today, locale))}
        ${pillHtml(view, strings, locale)}
      </button>`
    );
    return `<div class="tiles">${tiles.join("")}</div>`;
  }

  _listHtml(views, today, strings, locale) {
    const rows = views.map(
      (view) => `<button class="row" style="--accent:${view.color}" data-entity="${escapeHtml(view.entityId)}">
        ${pictureHtml(view, 44)}
        <span class="text"><span class="name">${escapeHtml(view.name)}</span>${detailHtml(view.bin)}${
          this._config.show_direction ? detailHtml(view.direction) : ""
        }</span>
        <span class="end">${pillHtml(view, strings, locale)}${detailHtml(
          view.date && dateText(view.date, today, locale)
        )}</span>
      </button>`
    );
    return `<div class="rows">${rows.join("")}</div>`;
  }
}

class NvoaBinCard extends NvoaBaseCard {
  static getStubConfig(hass) {
    const state = nvoaDevices(hass)
      .flatMap((device) => deviceStates(hass, device))
      .find(isService);
    return { entity: state ? state.entity_id : "" };
  }

  static getConfigForm() {
    const strings = pageStrings();
    return {
      schema: [
        {
          name: "entity",
          required: true,
          selector: { entity: { filter: { integration: DOMAIN, domain: "sensor" } } },
        },
        { name: "name", selector: { text: {} } },
      ],
      computeLabel: (item) => strings[item.name],
    };
  }

  setConfig(config) {
    this._config = config;
    this._update();
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 6 };
  }

  _html(hass, config) {
    const locale = localeOf(hass);
    const strings = stringsFor(locale);
    const state = hass.states[config.entity];
    if (!isService(state)) return messageHtml(strings.noEntity);
    const entry = (hass.entities || {})[config.entity];
    const device = entry && (hass.devices || {})[entry.device_id];
    const { today } = clock(hass);
    const view = serviceView(state, device, today, strings);
    return `<ha-card><button class="row single" style="--accent:${view.color}" data-entity="${escapeHtml(view.entityId)}">
      ${pictureHtml(view, 56)}
      <span class="text"><span class="name">${escapeHtml(config.name || view.name)}</span>${detailHtml(
        view.date && dateText(view.date, today, locale)
      )}</span>
      ${pillHtml(view, strings, locale)}
    </button></ha-card>`;
  }
}

customElements.define("nvoa-card", NvoaCard);
customElements.define("nvoa-bin-card", NvoaBinCard);

// Getters, because the language of the page is set after this file has loaded.
window.customCards = window.customCards || [];
for (const [type, key] of [
  ["nvoa-card", "card"],
  ["nvoa-bin-card", "bin"],
]) {
  window.customCards.push({
    type,
    get name() {
      return pageStrings()[`${key}Name`];
    },
    get description() {
      return pageStrings()[`${key}Description`];
    },
    preview: true,
    documentationURL: "https://github.com/perstromqvist/nvoa-ha",
  });
}
