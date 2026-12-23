// Run with: node --test tests/card.test.mjs  (Node 22 or newer, no packages)
import assert from "node:assert/strict";
import { test } from "node:test";

class FakeElement {
  constructor() {
    this.listeners = {};
    this.events = [];
    this.renders = 0;
  }
  attachShadow() {
    this.shadowRoot = new FakeElement();
  }
  set innerHTML(html) {
    this.html = html.replace(/<style>[\s\S]*?<\/style>/, "");
    this.renders += 1;
  }
  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }
  dispatchEvent(event) {
    this.events.push(event);
  }
}

const registry = new Map();
Object.assign(globalThis, {
  HTMLElement: FakeElement,
  customElements: {
    define: (name, element) => registry.set(name, element),
    whenDefined: async (name) => assert.equal(name, "home-assistant"),
  },
  document: { documentElement: { lang: "sv" } },
  window: {},
});
await import("../custom_components/nvoa/frontend/nvoa-card.js?v=1.2.3");

const service = (name, date, attributes = {}) => ({
  state: date,
  attributes: { friendly_name: `NVOA Exempelvägen 1 ${name}`, waste_type: name, service_id: 1, ...attributes },
});

function makeHass({ language = "sv", done = null, states = {} } = {}) {
  const all = {
    "sensor.glas": service("Glas OF/FG", "2026-11-10"),
    "sensor.mat": service("Mat/Rest", "2026-10-23", {
      bin_type: "Tvåfackskärl",
      bin_size: "240 L",
      number_of_bins: 1,
      bin_direction_short: "Hjul från väg",
    }),
    "sensor.next": { state: "2026-10-23", attributes: { types: ["Mat/Rest"] } },
    "binary_sensor.soon": { state: "on", attributes: { advance_days: 1, pickup_done_time: done } },
    ...states,
  };
  for (const [id, state] of Object.entries(all)) state.entity_id = id;
  return {
    language,
    config: { time_zone: "Europe/Stockholm" },
    devices: {
      other: { id: "other", name: "Lamp", identifiers: [["hue", "1"]] },
      home: { id: "home", name: "NVOA Exempelvägen 1", manufacturer: "Nacka Vatten och Avfall", identifiers: [["nvoa", "1"]] },
    },
    entities: Object.fromEntries(Object.keys(all).map((id) => [id, { entity_id: id, device_id: "home" }])),
    states: all,
  };
}

function render(t, { now = "2026-10-22T18:00:00+02:00", type = "nvoa-card", config = {}, ...options } = {}) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(now) });
  const card = new (registry.get(type))();
  card.setConfig(config);
  card.hass = makeHass(options);
  return card;
}
const htmlOf = (card) => card.shadowRoot.html;
const textOf = (card) => htmlOf(card).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const services = (card) => [...htmlOf(card).matchAll(/data-entity="([^"]+)"/g)].map((match) => match[1]);

test("shows a tile per service, soonest first, and nothing else", (t) => {
  const card = render(t);
  assert.deepEqual(services(card), ["sensor.mat", "sensor.glas"]);
  assert.match(textOf(card), /^Exempelvägen 1 Nacka Vatten och Avfall/);
  assert.match(textOf(card), /Mat\/Rest Tvåfackskärl 240 L Hjul från vägen Fre 23 okt\. Imorgon/);
  assert.match(htmlOf(card), /\/nvoa\/images\/food-residual\.svg\?v=1\.2\.3/);
});

test("reminds the day before", (t) => {
  assert.match(textOf(render(t)), /Imorgon: Mat\/Rest Ställ ut kärlen ikväll\./);
});

test("the reminder of today goes away when the pickup is done", (t) => {
  const now = "2026-10-23T07:59:00+02:00";
  assert.match(textOf(render(t, { now, done: "08:00" })), /Idag: Mat\/Rest/);
  t.mock.timers.reset();
  assert.doesNotMatch(textOf(render(t, { now: "2026-10-23T08:00:00+02:00", done: "08:00" })), /Idag:/);
});

test("follows the date of Home Assistant, not of the browser", (t) => {
  // 23:30 UTC on the 22nd is already the 23rd in Sweden.
  assert.match(textOf(render(t, { now: "2026-10-22T23:30:00Z" })), /Idag: Mat\/Rest/);
});

test("passed, unknown and unavailable dates", (t) => {
  const card = render(t, {
    states: {
      "sensor.mat": service("Mat/Rest", "2026-10-21"),
      "sensor.glas": service("Glas OF/FG", "unknown"),
      "sensor.rest": service("Restavfall", "unavailable"),
    },
  });
  assert.equal(textOf(card).match(/Inget datum än/g).length, 2);
  assert.match(textOf(card), /Ej tillgänglig/);
  assert.doesNotMatch(htmlOf(card), /class="banner"/);
});

test("options: list, hide, and what to show", (t) => {
  const card = render(t, {
    language: "en",
    config: { layout: "list", hide: ["sensor.glas"], show_header: false, show_banner: false, show_direction: false, title: "x" },
  });
  assert.deepEqual(services(card), ["sensor.mat"]);
  assert.equal(textOf(card), "Mat/Rest Tvåfackskärl 240 L Tomorrow Fri, Oct 23");
  assert.throws(() => card.setConfig({ layout: "grid" }));
});

test("says so when the chosen address is gone, instead of showing another", (t) => {
  assert.match(textOf(render(t, { config: { device_id: "gone" } })), /Hittade ingen NVOA-adress/);
});

test("every kind of waste gets its drawing", (t) => {
  for (const [name, picture] of [
    ["Restavfall", "residual"],
    ["Hushållsavfall", "residual"],
    ["Mat/Rest", "food-residual"],
    ["Matavfall", "food"],
    ["Plast/Papper", "paper-plastic"],
    ["Glas OF/FG", "glass"],
    ["Trädgårdsavfall", "garden"],
    ["Grovavfall", "other"],
  ]) {
    const card = render(t, { type: "nvoa-bin-card", config: { entity: "sensor.x" }, states: { "sensor.x": service(name, "2026-10-30") } });
    assert.ok(htmlOf(card).includes(`/${picture}.svg`), name);
    t.mock.timers.reset();
  }
});

test("names are escaped", (t) => {
  const card = render(t, { states: { "sensor.x": service("<img src=x>", "2026-10-23") } });
  assert.doesNotMatch(htmlOf(card), /<img src=x>/);
});

test("draws again only when something changed, and opens the entity", (t) => {
  const card = render(t);
  card.hass = makeHass();
  assert.equal(card.shadowRoot.renders, 1);
  card.hass = makeHass({ language: "en" });
  assert.equal(card.shadowRoot.renders, 2);
  card.shadowRoot.listeners.click({ target: { closest: () => ({ dataset: { entity: "sensor.mat" } }) } });
  assert.equal(card.events[0].detail.entityId, "sensor.mat");
});

test("the single card, and its message without a service", (t) => {
  const card = render(t, { type: "nvoa-bin-card", config: { entity: "sensor.mat", name: "Bin" } });
  assert.match(textOf(card), /^Bin Fre 23 okt\. Imorgon$/);
  card.setConfig({ entity: "sensor.next" });
  assert.match(textOf(card), /Välj en tjänst/);
});

test("every field of the editors has a label, and the stub finds a service", () => {
  for (const type of ["nvoa-card", "nvoa-bin-card"]) {
    const form = registry.get(type).getConfigForm();
    for (const field of form.schema) assert.ok(form.computeLabel(field), field.name);
  }
  assert.equal(registry.get("nvoa-bin-card").getStubConfig(makeHass()).entity, "sensor.glas");
});

test("the card picker follows the language of the page", () => {
  const names = () => window.customCards.map((card) => card.name);
  assert.deepEqual(names(), ["NVOA sophämtning", "NVOA kärl"]);
  document.documentElement.lang = "en";
  assert.deepEqual(names(), ["NVOA waste pickup", "NVOA bin"]);
  document.documentElement.lang = "sv";
});
