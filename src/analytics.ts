import { uniqueId } from "./id";
export const eventNames = [
  "session_started",
  "catalog_viewed",
  "product_viewed",
  "doneness_selected",
  "side_selected",
  "product_added_to_cart",
  "product_removed_from_cart",
  "cart_viewed",
  "checkout_started",
  "payment_clicked",
  "payment_completed",
] as const;
export type EventName = (typeof eventNames)[number];
export type Properties = Record<string, string | number>;
export type AnalyticsEvent = {
  eventId: string;
  visitorId: string;
  sessionId: string;
  eventName: EventName;
  timestamp: string;
  properties: Properties;
};
const allowed = new Set([
  "productId",
  "price",
  "doneness",
  "sideId",
  "quantity",
  "orderId",
  "total",
]);
const KEYS = {
  events: "myaso.events",
  visitor: "myaso.visitor",
  session: "myaso.session",
};
export const storageState = { failed: false };
export function readStored<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
export function writeStored(storage: Storage, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    storageState.failed = true;
    return false;
  }
}
function safeProperties(properties: Record<string, unknown>): Properties {
  return Object.fromEntries(
    Object.entries(properties).filter(
      ([key, value]) =>
        allowed.has(key) &&
        (typeof value === "string" ||
          (typeof value === "number" && Number.isFinite(value))),
    ),
  ) as Properties;
}
export function validEvent(value: unknown): value is AnalyticsEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as AnalyticsEvent;
  const productEvent = [
    "product_viewed",
    "doneness_selected",
    "side_selected",
    "product_added_to_cart",
    "product_removed_from_cart",
  ].includes(e.eventName);
  if (
    productEvent &&
    (!e.properties ||
      typeof e.properties.productId !== "string" ||
      !e.properties.productId.trim() ||
      typeof e.properties.price !== "number" ||
      !Number.isFinite(e.properties.price) ||
      e.properties.price < 0)
  )
    return false;
  return (
    ["eventId", "visitorId", "sessionId"].every(
      (k) =>
        typeof e[k as keyof AnalyticsEvent] === "string" &&
        String(e[k as keyof AnalyticsEvent]).length > 0 &&
        String(e[k as keyof AnalyticsEvent]).length < 300,
    ) &&
    eventNames.includes(e.eventName) &&
    typeof e.timestamp === "string" &&
    Number.isFinite(Date.parse(e.timestamp)) &&
    !!e.properties &&
    typeof e.properties === "object" &&
    !Array.isArray(e.properties) &&
    Object.entries(e.properties).every(
      ([k, v]) =>
        allowed.has(k) &&
        (typeof v === "string" ||
          (typeof v === "number" && Number.isFinite(v))),
    )
  );
}
export class Analytics {
  constructor(private storage: Storage) {}
  events(): AnalyticsEvent[] {
    const stored = readStored<unknown>(this.storage, KEYS.events, []);
    return Array.isArray(stored) ? stored.filter(validEvent) : [];
  }
  private visitor() {
    let id = readStored<string>(this.storage, KEYS.visitor, "");
    if (!id) {
      id = uniqueId();
      writeStored(this.storage, KEYS.visitor, id);
    }
    return id;
  }
  private append(
    eventName: EventName,
    sessionId: string,
    properties: Properties = {},
  ) {
    const event: AnalyticsEvent = {
      eventId: uniqueId(),
      visitorId: this.visitor(),
      sessionId,
      eventName,
      timestamp: new Date().toISOString(),
      properties,
    };
    writeStored(this.storage, KEYS.events, [...this.events(), event]);
    return event;
  }
  private session() {
    const now = Date.now();
    const previous = readStored<{ id: string; lastActivity: number } | null>(
      this.storage,
      KEYS.session,
      null,
    );
    const fresh =
      !previous ||
      !previous.id ||
      !Number.isFinite(previous.lastActivity) ||
      now - previous.lastActivity >= 30 * 60 * 1000;
    const id = fresh ? uniqueId() : previous.id;
    writeStored(this.storage, KEYS.session, { id, lastActivity: now });
    if (fresh) this.append("session_started", id);
    return id;
  }
  touchActivity() {
    const previous = readStored<{ id: string; lastActivity: number } | null>(
      this.storage,
      KEYS.session,
      null,
    );
    const now = Date.now();
    if (
      previous &&
      Number.isFinite(previous.lastActivity) &&
      now - previous.lastActivity < 30 * 60 * 1000
    )
      writeStored(this.storage, KEYS.session, {
        ...previous,
        lastActivity: now,
      });
  }
  track(eventName: EventName, properties: Record<string, unknown> = {}) {
    return this.append(eventName, this.session(), safeProperties(properties));
  }
  newSession(newVisitor = false) {
    if (newVisitor) writeStored(this.storage, KEYS.visitor, uniqueId());
    this.storage.removeItem(KEYS.session);
    return this.session();
  }
  clear() {
    this.storage.removeItem(KEYS.events);
    this.storage.removeItem(KEYS.session);
    this.storage.removeItem(KEYS.visitor);
  }
  importEvents(events: unknown[]) {
    if (!Array.isArray(events) || !events.every(validEvent))
      throw new Error(
        "Файл содержит некорректные события или недопустимые параметры.",
      );
    const existing = this.events();
    const ids = new Set(existing.map((e) => e.eventId));
    const merged = [...existing];
    for (const e of events) {
      if (!ids.has(e.eventId)) {
        ids.add(e.eventId);
        merged.push(e);
      }
    }
    if (!writeStored(this.storage, KEYS.events, merged))
      throw new Error("Не удалось сохранить события: хранилище заполнено.");
    return merged.length - existing.length;
  }
}
const headers = [
  "eventId",
  "visitorId",
  "sessionId",
  "eventName",
  "timestamp",
  "properties",
];
// Always quote fields, including multiline JSON. No user-controlled text is stored in this format.
export const csvCell = (v: unknown) =>
  '"' + String(v ?? "").replaceAll('"', '""') + '"';
export function eventsToCsv(events: AnalyticsEvent[]) {
  return (
    "\uFEFF" +
    [
      headers.map(csvCell).join(","),
      ...events.map((e) =>
        headers
          .map((k) =>
            csvCell(
              k === "properties"
                ? JSON.stringify(e.properties)
                : e[k as keyof AnalyticsEvent],
            ),
          )
          .join(","),
      ),
    ].join("\r\n")
  );
}
export function parseEventsCsv(input: string): AnalyticsEvent[] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("Незакрытые кавычки в CSV.");
  row.push(field);
  if (row.some(Boolean)) rows.push(row);
  if (rows[0]?.join(",") !== headers.join(","))
    throw new Error("Ожидается CSV, экспортированный из журнала событий.");
  const events = rows.slice(1).map((r) => {
    if (r.length !== 6) throw new Error("Некорректная строка CSV.");
    let properties: unknown;
    try {
      properties = JSON.parse(r[5]);
    } catch {
      throw new Error("Некорректные параметры события.");
    }
    return {
      eventId: r[0],
      visitorId: r[1],
      sessionId: r[2],
      eventName: r[3],
      timestamp: r[4],
      properties,
    };
  });
  if (!events.every(validEvent)) throw new Error("Недопустимые события в CSV.");
  return events;
}
export function downloadFile(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
