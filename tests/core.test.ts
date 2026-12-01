import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateMetrics, filterEvents } from "../src/metrics";
import {
  Analytics,
  eventsToCsv,
  parseEventsCsv,
  type AnalyticsEvent,
} from "../src/analytics";
import {
  addItem,
  changeQuantity,
  loadCart,
  saveCart,
  cartTotal,
} from "../src/cart";
import { simulatePayment, validateDelivery } from "../src/payment";

let n = 0;
const e = (
  eventName: AnalyticsEvent["eventName"],
  seconds = 0,
  visitorId = "u1",
  sessionId = "s1",
  productId = "ribeye",
): AnalyticsEvent => ({
  eventId: `e${n++}`,
  eventName,
  visitorId,
  sessionId,
  timestamp: new Date(1700000000000 + seconds * 1000).toISOString(),
  properties: { productId, price: 1900 },
});
beforeEach(() => {
  localStorage.clear();
  n = 0;
  vi.useRealTimers();
});
describe("KPI", () => {
  it("handles empty data without NaN", () => {
    const m = calculateMetrics([]);
    expect(m.main.value).toBeNull();
    expect(m.product.value).toBeNull();
    expect(m.time.value).toBeNull();
  });
  it("counts catalog abandonment and card abandonment as zero conversions", () => {
    const m = calculateMetrics([e("catalog_viewed"), e("product_viewed", 1)]);
    expect(m.main.value).toBe(0);
    expect(m.product.value).toBe(0);
    expect(m.time.value).toBeNull();
  });
  it("calculates successful journey and ordered funnel", () => {
    const events = [
      "catalog_viewed",
      "product_viewed",
      "product_added_to_cart",
      "checkout_started",
      "payment_clicked",
      "payment_completed",
    ].map((name, i) => e(name as AnalyticsEvent["eventName"], i * 10));
    const m = calculateMetrics(events);
    expect(m.main.value).toBe(100);
    expect(m.product.value).toBe(100);
    expect(m.time.value).toBe(20);
    expect(m.funnel.map((x) => x.count)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("deduplicates actions and visitors across sessions", () => {
    const m = calculateMetrics([
      e("catalog_viewed"),
      e("catalog_viewed", 1),
      e("product_viewed", 2),
      e("product_viewed", 3),
      e("product_added_to_cart", 5),
      e("product_added_to_cart", 10),
      e("payment_clicked", 20),
      e("catalog_viewed", 30, "u1", "s2"),
      e("catalog_viewed", 0, "u2", "s3"),
    ]);
    expect(m.main.denominator).toBe(2);
    expect(m.main.value).toBe(50);
    expect(m.product.numerator).toBe(1);
    expect(m.time.value).toBe(5);
  });
  it("requires product match and same session", () => {
    const m = calculateMetrics([
      e("product_viewed", 0),
      e("product_added_to_cart", 1, "u1", "s1", "flank"),
      e("payment_clicked", 2),
      e("catalog_viewed", 0, "u1", "s2"),
    ]);
    expect(m.product.value).toBe(0);
    expect(m.main.value).toBe(0);
  });
  it("sorts events but rejects actions preceding prerequisites", () => {
    const m = calculateMetrics([
      e("payment_clicked", 0),
      e("product_added_to_cart", 1),
      e("product_viewed", 3),
      e("catalog_viewed", 2),
    ]);
    expect(m.main.value).toBe(0);
    expect(m.product.value).toBe(0);
    expect(m.time.value).toBeNull();
    expect(m.funnel[1].count).toBe(1);
    expect(m.funnel[2].count).toBe(0);
  });
  it("uses first subsequent add per session for average", () => {
    const m = calculateMetrics([
      e("catalog_viewed", 0),
      e("catalog_viewed", 5),
      e("product_added_to_cart", 10),
      e("product_added_to_cart", 20),
      e("catalog_viewed", 0, "u2", "s2"),
      e("product_added_to_cart", 30, "u2", "s2"),
    ]);
    expect(m.time.value).toBe(20);
    expect(m.time.denominator).toBe(2);
  });
  it("filters by session, type and inclusive period", () => {
    const events = [
      e("catalog_viewed", 0),
      e("payment_clicked", 10),
      e("catalog_viewed", 20, "u2", "s2"),
    ];
    expect(
      filterEvents(events, { sessionId: "s1", eventName: "payment_clicked" }),
    ).toHaveLength(1);
    expect(
      filterEvents(events, {
        from: events[0].timestamp,
        to: events[1].timestamp,
      }),
    ).toHaveLength(2);
  });
});
describe("analytics storage and CSV", () => {
  it("persists visitor and events through reload; creates session only once", () => {
    new Analytics(localStorage).track("catalog_viewed");
    const a = new Analytics(localStorage);
    a.track("product_viewed", { productId: "r", price: 100 });
    expect(
      a.events().filter((x) => x.eventName === "session_started"),
    ).toHaveLength(1);
    expect(new Set(a.events().map((x) => x.visitorId)).size).toBe(1);
  });
  it("starts fresh session after 30 minutes idle", () => {
    vi.useFakeTimers();
    const a = new Analytics(localStorage);
    a.track("catalog_viewed");
    const first = a.events()[0];
    vi.advanceTimersByTime(30 * 60 * 1000);
    a.track("cart_viewed");
    expect(
      a.events().filter((x) => x.eventName === "session_started"),
    ).toHaveLength(2);
    expect(a.events().at(-1)?.sessionId).not.toBe(first.sessionId);
    expect(a.events().at(-1)?.visitorId).toBe(first.visitorId);
  });
  it("allows independent participant and excludes personal properties", () => {
    const a = new Analytics(localStorage);
    a.track("catalog_viewed", {
      name: "Ivan",
      phone: "123",
      address: "home",
      productId: "ribeye",
    });
    const old = a.events()[0].visitorId;
    a.newSession(true);
    a.track("catalog_viewed");
    expect(a.events().at(-1)?.visitorId).not.toBe(old);
    expect(JSON.stringify(a.events())).not.toContain("Ivan");
    expect(a.events()[1].properties).toEqual({ productId: "ribeye" });
  });
  it("roundtrips CSV with quotes and merges only unique valid events", () => {
    const a = new Analytics(localStorage);
    a.track("product_viewed", { productId: 'a,"b\nc', price: 50 });
    const original = a.events();
    const csv = eventsToCsv(original);
    expect(parseEventsCsv(csv)).toEqual(original);
    expect(a.importEvents(parseEventsCsv(csv))).toBe(0);
    expect(a.importEvents([e("cart_viewed")])).toBe(1);
    expect(() => parseEventsCsv("bad,csv")).toThrow();
  });
  it("rejects imported personal properties and invalid timestamps", () => {
    const a = new Analytics(localStorage);
    expect(() =>
      a.importEvents([
        { ...e("cart_viewed"), properties: { phone: "secret" } },
      ]),
    ).toThrow();
    expect(() =>
      a.importEvents([{ ...e("cart_viewed"), timestamp: "invalid" }]),
    ).toThrow();
  });
});
describe("cart and checkout", () => {
  const item = {
    productId: "ribeye",
    doneness: "medium",
    sideId: "potato",
    unitPrice: 2200,
    quantity: 1,
  };
  it("merges same variants, preserves different sides and persists", () => {
    let cart = addItem([], item);
    cart = addItem(cart, item);
    cart = addItem(cart, { ...item, sideId: "salad" });
    expect(cart).toHaveLength(2);
    expect(cart[0].quantity).toBe(2);
    saveCart(cart, localStorage);
    expect(loadCart(localStorage)).toEqual(cart);
    expect(cartTotal(cart)).toBe(6600);
    cart = changeQuantity(cart, cart[0].key, 0);
    expect(cart).toHaveLength(1);
  });
  it("recovers from invalid persisted cart", () => {
    localStorage.setItem("myaso.cart", "not json");
    expect(loadCart(localStorage)).toEqual([]);
  });
  it("validates required fields and Russian phone length", () => {
    expect(
      Object.keys(
        validateDelivery({ name: " ", phone: "12", address: "", comment: "" }),
      ),
    ).toHaveLength(3);
    expect(
      validateDelivery({
        name: "Анна",
        phone: "+7 (999) 123-45-67",
        address: "Москва, Лесная 8",
        comment: "",
      }),
    ).toEqual({});
  });
  it("records payment once before completion, no card data required", async () => {
    vi.useFakeTimers();
    const a = new Analytics(localStorage);
    const promise = simulatePayment(a, 2200);
    expect(a.events().at(-1)?.eventName).toBe("payment_clicked");
    await vi.advanceTimersByTimeAsync(1500);
    const order = await promise;
    expect(order.id).toBeTruthy();
    expect(a.events().at(-1)?.eventName).toBe("payment_completed");
    expect(a.events().at(-1)?.properties.total).toBe(2200);
  });
});

describe("review regressions", () => {
  it("supports insecure LAN contexts without crypto.randomUUID", () => {
    const descriptor = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
    });
    try {
      const a = new Analytics(localStorage);
      expect(() => a.track("catalog_viewed")).not.toThrow();
      expect(a.events()[0]?.eventId).toMatch(/^[a-f0-9-]{36}$/);
    } finally {
      if (descriptor) Object.defineProperty(crypto, "randomUUID", descriptor);
      else delete (crypto as unknown as Record<string, unknown>).randomUUID;
    }
  });
  it("rejects imported product events without productId and price", () => {
    const a = new Analytics(localStorage);
    expect(() =>
      a.importEvents([{ ...e("product_viewed"), properties: {} }]),
    ).toThrow();
    expect(() =>
      a.importEvents([
        {
          ...e("product_added_to_cart"),
          properties: { productId: 3, price: "100" },
        },
      ]),
    ).toThrow();
    const m = calculateMetrics([
      e("catalog_viewed"),
      { ...e("product_added_to_cart", 5), properties: {} },
    ]);
    expect(m.time.value).toBeNull();
  });
  it("refreshes current session activity without logging content or extra events", () => {
    vi.useFakeTimers();
    const a = new Analytics(localStorage);
    a.track("catalog_viewed");
    const session = a.events()[0].sessionId;
    vi.advanceTimersByTime(29 * 60 * 1000);
    a.touchActivity();
    vi.advanceTimersByTime(2 * 60 * 1000);
    a.track("cart_viewed");
    expect(a.events().at(-1)?.sessionId).toBe(session);
    expect(
      a.events().filter((x) => x.eventName === "session_started"),
    ).toHaveLength(1);
  });
  it("does not resurrect expired session through activity", () => {
    vi.useFakeTimers();
    const a = new Analytics(localStorage);
    a.track("catalog_viewed");
    const session = a.events()[0].sessionId;
    vi.advanceTimersByTime(31 * 60 * 1000);
    a.touchActivity();
    a.track("cart_viewed");
    expect(a.events().at(-1)?.sessionId).not.toBe(session);
  });
});

it("parses literal line breaks in quoted CSV fields", () => {
  const event = e("catalog_viewed");
  event.properties = { orderId: "line1\nline2" };
  // Pretty-printed JSON adds actual CSV-quoted newlines, not just JSON escapes.
  const csv = eventsToCsv([event]).replace(
    JSON.stringify(event.properties).replaceAll('"', '""'),
    JSON.stringify(event.properties, null, 2).replaceAll('"', '""'),
  );
  expect(csv).toContain("\n");
  expect(parseEventsCsv(csv)).toEqual([event]);
});
it("does not join events for different visitors that share a session ID", () => {
  const m = calculateMetrics([
    e("catalog_viewed", 0, "u1", "shared"),
    e("payment_clicked", 5, "u2", "shared"),
  ]);
  expect(m.main.value).toBe(0);
});
