import { type AnalyticsEvent, type EventName, validEvent } from "./analytics";
export type EventFilter = {
  sessionId?: string;
  eventName?: string;
  from?: string;
  to?: string;
};
export function filterEvents(events: AnalyticsEvent[], filter: EventFilter) {
  return events.filter(
    (e) =>
      (!filter.sessionId || e.sessionId === filter.sessionId) &&
      (!filter.eventName || e.eventName === filter.eventName) &&
      (!filter.from || Date.parse(e.timestamp) >= Date.parse(filter.from)) &&
      (!filter.to || Date.parse(e.timestamp) <= Date.parse(filter.to)),
  );
}
const stages: { name: EventName; label: string }[] = [
  { name: "catalog_viewed", label: "Просмотр каталога" },
  { name: "product_viewed", label: "Просмотр блюда" },
  { name: "product_added_to_cart", label: "Добавление в корзину" },
  { name: "checkout_started", label: "Оформление доставки" },
  { name: "payment_clicked", label: "Нажатие «Оплатить»" },
  { name: "payment_completed", label: "Оплата завершена" },
];
const ratio = (numerator: number, denominator: number) => ({
  numerator,
  denominator,
  value: denominator ? (numerator / denominator) * 100 : null,
});
export function calculateMetrics(input: AnalyticsEvent[]) {
  const unique = [
    ...new Map(input.filter(validEvent).map((e) => [e.eventId, e])).values(),
  ].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const sessions = new Map<string, AnalyticsEvent[]>();
  for (const e of unique) {
    const key = JSON.stringify([e.visitorId, e.sessionId]);
    sessions.set(key, [...(sessions.get(key) || []), e]);
  }
  const catalogs = new Set<string>(),
    payers = new Set<string>(),
    viewers = new Set<string>(),
    adders = new Set<string>();
  const reached = stages.map(() => new Set<string>());
  let totalSeconds = 0,
    successfulSessions = 0;
  for (const events of sessions.values()) {
    let firstCatalog: number | undefined;
    let added = false;
    const viewedProducts = new Set<string>();
    let nextStage = 0;
    for (const e of events) {
      const time = Date.parse(e.timestamp);
      if (e.eventName === "catalog_viewed") {
        catalogs.add(e.visitorId);
        firstCatalog ??= time;
      }
      if (e.eventName === "payment_clicked" && firstCatalog !== undefined)
        payers.add(e.visitorId);
      if (e.eventName === "product_viewed") {
        viewers.add(e.visitorId);
        if (typeof e.properties.productId === "string")
          viewedProducts.add(e.properties.productId);
      }
      if (e.eventName === "product_added_to_cart") {
        if (
          typeof e.properties.productId === "string" &&
          viewedProducts.has(e.properties.productId)
        )
          adders.add(e.visitorId);
        if (firstCatalog !== undefined && !added) {
          totalSeconds += (time - firstCatalog) / 1000;
          successfulSessions++;
          added = true;
        }
      }
      if (e.eventName === stages[nextStage]?.name) {
        reached[nextStage].add(e.visitorId);
        nextStage++;
      }
    }
  }
  return {
    main: ratio(payers.size, catalogs.size),
    product: ratio(adders.size, viewers.size),
    time: {
      value: successfulSessions ? totalSeconds / successfulSessions : null,
      numerator: totalSeconds,
      denominator: successfulSessions,
    },
    funnel: stages.map((s, i) => ({
      label: s.label,
      count: reached[i].size,
      conversion: reached[0].size
        ? (reached[i].size / reached[0].size) * 100
        : null,
      loss: i ? reached[i - 1].size - reached[i].size : 0,
    })),
  };
}
export function metricsToCsv(metrics: ReturnType<typeof calculateMetrics>) {
  const rows = [
    ["Метрика", "Значение", "Числитель", "Знаменатель"],
    [
      "Каталог → оплата, %",
      metrics.main.value ?? "Недостаточно данных",
      metrics.main.numerator,
      metrics.main.denominator,
    ],
    [
      "Карточка → корзина, %",
      metrics.product.value ?? "Недостаточно данных",
      metrics.product.numerator,
      metrics.product.denominator,
    ],
    [
      "Время до добавления, сек.",
      metrics.time.value ?? "Недостаточно данных",
      metrics.time.numerator,
      metrics.time.denominator,
    ],
  ];
  return (
    "\uFEFF" +
    rows
      .map((r) =>
        r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n")
  );
}
