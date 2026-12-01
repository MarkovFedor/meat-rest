import { appPath } from "./paths";
import { useMemo, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  ArrowLeft,
  BarChart3,
  Users,
} from "lucide-react";
import {
  type Analytics,
  type AnalyticsEvent,
  eventNames,
  eventsToCsv,
  parseEventsCsv,
  downloadFile,
  storageState,
} from "./analytics";
import { calculateMetrics, filterEvents, metricsToCsv } from "./metrics";
import { saveCart } from "./cart";
import { Modal } from "./components";
const labels: Record<string, string> = {
  session_started: "Начало сессии",
  catalog_viewed: "Просмотр каталога",
  product_viewed: "Просмотр блюда",
  doneness_selected: "Выбор прожарки",
  side_selected: "Выбор гарнира",
  product_added_to_cart: "Добавление в корзину",
  product_removed_from_cart: "Удаление из корзины",
  cart_viewed: "Просмотр корзины",
  checkout_started: "Оформление доставки",
  payment_clicked: "Нажатие «Оплатить»",
  payment_completed: "Оплата завершена",
};
const percent = (n: number | null) =>
  n === null
    ? "—"
    : `${n.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} %`;
export default function AnalyticsPage({ analytics }: { analytics: Analytics }) {
  const [events, setEvents] = useState(() => analytics.events());
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [eventType, setEventType] = useState(""),
    [sessionId, setSession] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState<"clear" | "session" | null>(null);
  const [page, setPage] = useState(0);
  const importRef = useRef<HTMLInputElement>(null);
  const period = useMemo(
    () =>
      filterEvents(events, {
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
      }),
    [events, from, to],
  );
  const metrics = useMemo(() => calculateMetrics(period), [period]);
  const filtered = useMemo(
    () =>
      filterEvents(period, { eventName: eventType, sessionId }).sort(
        (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp),
      ),
    [period, eventType, sessionId],
  );
  const sessions = [...new Set(events.map((e) => e.sessionId))];
  const refresh = () => {
    setEvents(analytics.events());
    setMessage("Данные обновлены из локального хранилища.");
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 15 * 1024 * 1024)
        throw new Error("Файл слишком большой. Ограничение — 15 МБ.");
      const imported = parseEventsCsv(await file.text());
      const count = analytics.importEvents(imported);
      setEvents(analytics.events());
      setMessage(
        `Импортировано событий: ${count}. Дубликаты по eventId пропущены.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Не удалось импортировать файл.",
      );
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };
  const start = (newVisitor: boolean) => {
    analytics.newSession(newVisitor);
    saveCart([], localStorage);
    window.location.assign(appPath());
  };
  const exportLog = () =>
    downloadFile("myaso-events.csv", eventsToCsv(filtered));
  return (
    <div className="container analytics">
      <header className="analytics-top">
        <div>
          <a
            href={appPath()}
            className="subtle"
            style={{
              display: "inline-flex",
              gap: 7,
              alignItems: "center",
              marginBottom: 20,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={15} /> В ресторан
          </a>
          <h1>Продуктовая аналитика</h1>
          <p>Как гости выбирают ужин — от первого знакомства до оплаты.</p>
        </div>
        <button className="secondary" onClick={refresh}>
          <RotateCcw size={16} /> Обновить данные
        </button>
      </header>
      <div className="notice">
        <BarChart3
          size={15}
          style={{ verticalAlign: "middle", marginRight: 8 }}
        />
        Только реальные события этого браузера и импортированные записи. Данные
        не отправляются на сервер.
      </div>
      {storageState.failed && (
        <p role="alert" className="storage-warning">
          Не удалось сохранить данные. Проверьте доступность LocalStorage.
        </p>
      )}
      <div className="toolbar" aria-label="Период расчёта">
        <label>
          С{" "}
          <input
            aria-label="Начало периода"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          По{" "}
          <input
            aria-label="Конец периода"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <button
          className="secondary"
          onClick={() => {
            setFrom("");
            setTo("");
            setPage(0);
          }}
        >
          За всё время
        </button>
        <span className="subtle">
          {period.length} событий ·{" "}
          {new Set(period.map((e) => e.visitorId)).size} посетителей
        </span>
      </div>
      <div className="kpi-grid">
        <Kpi
          title="Каталог → переход к оплате"
          value={
            metrics.main.value === null ? null : percent(metrics.main.value)
          }
          description="Доля посетителей каталога, принявших решение оплатить заказ."
          raw={`${metrics.main.numerator} посетителей нажали «Оплатить» / ${metrics.main.denominator} посетителей каталога × 100 %`}
        />
        <Kpi
          title="Карточка блюда → корзина"
          value={
            metrics.product.value === null
              ? null
              : percent(metrics.product.value)
          }
          description="Добавление просмотренного блюда в той же сессии, после просмотра."
          raw={`${metrics.product.numerator} посетителей добавили просмотренное блюдо / ${metrics.product.denominator} посетителей карточек × 100 %`}
        />
        <Kpi
          title="Время до первого добавления"
          value={
            metrics.time.value === null
              ? null
              : `${metrics.time.value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} сек.`
          }
          description="Среднее время от первого открытия каталога до первого последующего добавления в сессии."
          raw={`${metrics.time.numerator.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} сек. суммарно / ${metrics.time.denominator} успешных сессий`}
        />
      </div>
      <div className="analytics-actions">
        <button
          className="secondary"
          onClick={() => downloadFile("myaso-kpi.csv", metricsToCsv(metrics))}
        >
          <Download size={15} /> Экспорт KPI
        </button>
        <button className="secondary" onClick={() => setModal("session")}>
          <Users size={15} /> Новая тестовая сессия
        </button>
        <button
          className="secondary"
          onClick={() => importRef.current?.click()}
        >
          <Upload size={15} /> Импорт событий CSV
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => void importFile(e.target.files?.[0])}
        />
        <button className="secondary danger" onClick={() => setModal("clear")}>
          <Trash2 size={15} /> Очистить аналитику
        </button>
      </div>
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
      <section className="analytics-section">
        <h2>Воронка выбора и заказа</h2>
        <p>
          Уникальные посетители, последовательно прошедшие этапы в одной сессии.
          Каждый посетитель учитывается один раз на этапе.
        </p>
        {metrics.funnel[0].count ? (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.funnel}
                layout="vertical"
                margin={{ left: 10, right: 30, top: 5, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={155}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  formatter={(value: number) => [value, "Посетители"]}
                  cursor={{ fill: "#f3eee6" }}
                />
                <Bar
                  dataKey="count"
                  fill="#762e35"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="empty" style={{ marginTop: 20, padding: 30 }}>
            <p>Нет просмотров каталога за выбранный период.</p>
          </div>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Этап</th>
                <th>Посетители</th>
                <th>От каталога</th>
                <th>Потери с прошлого этапа</th>
              </tr>
            </thead>
            <tbody>
              {metrics.funnel.map((step, i) => (
                <tr key={step.label}>
                  <td>{step.label}</td>
                  <td>{step.count}</td>
                  <td>{percent(step.conversion)}</td>
                  <td>
                    {i
                      ? `${step.loss} (${percent(metrics.funnel[i - 1].count ? (step.loss / metrics.funnel[i - 1].count) * 100 : null)})`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Журнал событий</h2>
          <button className="secondary" onClick={exportLog}>
            <Download size={15} /> Экспорт событий
          </button>
        </div>
        <div className="toolbar">
          <label>
            Событие{" "}
            <select
              aria-label="Тип события"
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Все события</option>
              {eventNames.map((name) => (
                <option key={name} value={name}>
                  {labels[name]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Сессия{" "}
            <select
              aria-label="Идентификатор сессии"
              value={sessionId}
              onChange={(e) => {
                setSession(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Все сессии</option>
              {sessions.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p style={{ marginBottom: 16 }}>
          Фильтры события и сессии применяются только к журналу и его экспорту.
          KPI и воронка рассчитаны по выбранному периоду.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Время</th>
                <th>Пользователь</th>
                <th>Сессия</th>
                <th>Событие</th>
                <th>Параметры</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(page * 50, (page + 1) * 50).map((e) => (
                <EventRow key={e.eventId} event={e} />
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={5}>Нет событий по выбранным условиям.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <span>
            Найдено: {filtered.length} · страница {page + 1} из{" "}
            {Math.max(1, Math.ceil(filtered.length / 50))}
          </span>
          <div>
            <button
              className="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Назад
            </button>{" "}
            <button
              className="secondary"
              disabled={(page + 1) * 50 >= filtered.length}
              onClick={() => setPage((p) => p + 1)}
            >
              Далее
            </button>
          </div>
        </div>
      </section>
      <section className="analytics-section">
        <h2>Как читать результаты</h2>
        <p>
          Основная конверсия требует просмотра каталога перед нажатием
          «Оплатить» в одной сессии. Конверсия карточки дополнительно требует
          совпадения блюда. Повторы не увеличивают число конверсий. Среднее
          время считается по сессиям с добавлением; сессии без добавления
          исключены. При фильтрации учитываются только события внутри периода.
          Поэтому для сквозного исследования выбирайте весь период тестирования.
        </p>
        <p>
          Сессия обновляется после 30 минут бездействия. Для следующего
          независимого участника используйте «Новый участник»: будет создан
          новый visitorId и очищена корзина. Полные идентификаторы доступны при
          наведении и в CSV.
        </p>
      </section>
      {modal === "clear" && (
        <Modal
          label="Очистить аналитику"
          onClose={() => setModal(null)}
          className="session-dialog"
        >
          <h2>Удалить собранные события?</h2>
          <p>
            Все результаты этого браузера будут удалены. Сначала экспортируйте
            журнал, если хотите сохранить исследование.
          </p>
          <button
            className="primary wide"
            onClick={() => {
              analytics.clear();
              setEvents([]);
              setSession("");
              setPage(0);
              setMessage("Аналитика очищена.");
              setModal(null);
            }}
          >
            Удалить все события
          </button>
          <button className="secondary wide" onClick={() => setModal(null)}>
            Сохранить данные
          </button>
        </Modal>
      )}
      {modal === "session" && (
        <Modal
          label="Новая тестовая сессия"
          onClose={() => setModal(null)}
          className="session-dialog"
        >
          <h2>Кто будет выбирать ужин?</h2>
          <p>
            Новая сессия начнётся в каталоге с пустой корзиной. Собранные
            события сохранятся.
          </p>
          <button className="primary wide" onClick={() => start(true)}>
            Новый участник · новый visitorId
          </button>
          <button className="secondary wide" onClick={() => start(false)}>
            Тот же участник · новая сессия
          </button>
        </Modal>
      )}
    </div>
  );
}
function Kpi({
  title,
  value,
  description,
  raw,
}: {
  title: string;
  value: string | null;
  description: string;
  raw: string;
}) {
  return (
    <article className="kpi-card">
      <h3>{title}</h3>
      <div className={`kpi-value ${value === null ? "no-data" : ""}`}>
        {value ?? "Недостаточно данных"}
      </div>
      <p>{description}</p>
      <p className="raw">{raw}</p>
    </article>
  );
}
function EventRow({ event: e }: { event: AnalyticsEvent }) {
  return (
    <tr>
      <td>{new Date(e.timestamp).toLocaleString("ru-RU")}</td>
      <td title={e.visitorId}>
        <code>{e.visitorId.slice(0, 8)}</code>
      </td>
      <td title={e.sessionId}>
        <code>{e.sessionId.slice(0, 8)}</code>
      </td>
      <td className="event-name">
        <span>{labels[e.eventName]}</span>
        <br />
        <code>{e.eventName}</code>
      </td>
      <td className="props">
        <code>{JSON.stringify(e.properties)}</code>
      </td>
    </tr>
  );
}
