import { appPath, isAnalyticsPath } from "./paths";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ShoppingBag,
  Beef,
  Flame,
  Clock3,
  ChefHat,
  Truck,
  Leaf,
  Check,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
} from "lucide-react";
import { products, money, sides, donenessOptions } from "./catalog";
import { Analytics, storageState } from "./analytics";
import {
  addItem,
  changeQuantity,
  loadCart,
  saveCart,
  cartTotal,
  deliveryCost,
  type CartItem,
} from "./cart";
import { simulatePayment, validateDelivery, type Delivery } from "./payment";
import { Modal, ProductCard, ProductDialog, Guide } from "./components";
const AnalyticsPage = lazy(() => import("./AnalyticsPage"));
type Screen =
  "product" | "cart" | "checkout" | "processing" | "success" | "guide" | null;
export default function App() {
  const [analytics] = useState(() => new Analytics(localStorage));
  if (isAnalyticsPath(window.location.pathname))
    return (
      <Suspense fallback={<div className="empty">Загружаем аналитику…</div>}>
        <AnalyticsPage analytics={analytics} />
      </Suspense>
    );
  return <Restaurant analytics={analytics} />;
}
function Restaurant({ analytics }: { analytics: Analytics }) {
  const [cart, setCart] = useState(() =>
    loadCart(localStorage).filter(
      (i) =>
        products.some((p) => p.id === i.productId) &&
        sides.some((s) => s.id === i.sideId),
    ),
  );
  const [screen, setScreen] = useState<Screen>(null);
  const [product, setProduct] = useState(products[0]);
  const [category, setCategory] = useState("all");
  const [gentle, setGentle] = useState(false);
  const [toast, setToast] = useState("");
  const [delivery, setDelivery] = useState<Delivery>({
    name: "",
    phone: "",
    address: "",
    comment: "",
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateDelivery>>({});
  const [order, setOrder] = useState<{ id: string; eta: string } | null>(null);
  const paying = useRef(false);
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      analytics.track("catalog_viewed");
      started.current = true;
    }
  }, [analytics]);
  useEffect(() => {
    saveCart(cart, localStorage);
  }, [cart]);
  useEffect(() => {
    let lastTouch = 0;
    const touch = () => {
      const now = Date.now();
      if (now - lastTouch > 10000) {
        analytics.touchActivity();
        lastTouch = now;
      }
    };
    const types = ["pointerdown", "keydown", "input", "scroll", "touchstart"];
    types.forEach((type) =>
      document.addEventListener(type, touch, { capture: true, passive: true }),
    );
    return () =>
      types.forEach((type) => document.removeEventListener(type, touch, true));
  }, [analytics]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  const subtotal = cartTotal(cart);
  const shipping = deliveryCost(subtotal);
  const count = cart.reduce((sum, i) => sum + i.quantity, 0);
  const openProduct = (id: string) => {
    const p = products.find((p) => p.id === id)!;
    setProduct(p);
    analytics.track("product_viewed", { productId: p.id, price: p.price });
    setScreen("product");
  };
  const close = () => setScreen(null);
  const add = (item: Omit<CartItem, "key">) => {
    const updated = addItem(cart, item);
    if (updated.reduce((sum, i) => sum + i.quantity, 0) === count) {
      setToast(
        "Не больше 99 порций одного сочетания. Выберите другое блюдо или гарнир.",
      );
      return;
    }
    setCart(updated);
    analytics.track("product_added_to_cart", {
      productId: item.productId,
      price: item.unitPrice,
      doneness: item.doneness || "slow",
      sideId: item.sideId,
      quantity: item.quantity,
    });
    setToast(`${product.name} добавлен в корзину`);
    close();
  };
  const quantity = (item: CartItem, q: number) => {
    setCart((c) => changeQuantity(c, item.key, q));
    if (q <= 0)
      analytics.track("product_removed_from_cart", {
        productId: item.productId,
        price: item.unitPrice,
        doneness: item.doneness || "slow",
        sideId: item.sideId,
        quantity: item.quantity,
      });
  };
  const checkout = () => {
    analytics.track("checkout_started", { total: subtotal + shipping });
    setScreen("checkout");
  };
  const pay = async (e: FormEvent) => {
    e.preventDefault();
    if (paying.current) return;
    const result = validateDelivery(delivery);
    setErrors(result);
    if (Object.keys(result).length || !cart.length) return;
    paying.current = true;
    setScreen("processing");
    try {
      const result = await simulatePayment(analytics, subtotal + shipping);
      setOrder(result);
      setCart([]);
      setDelivery({ name: "", phone: "", address: "", comment: "" });
      setScreen("success");
    } catch {
      setScreen("checkout");
      setToast("Не удалось завершить оплату. Попробуйте снова.");
    } finally {
      paying.current = false;
    }
  };
  const filtered = products.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      (!gentle || (p.tenderness >= 4 && p.fat <= 3)),
  );
  return (
    <>
      <div inert={!!screen}>
        {storageState.failed && (
          <p className="storage-warning">
            Браузер не смог сохранить данные. Разрешите локальное хранилище или
            освободите место, прежде чем проводить тестирование.
          </p>
        )}
        <div className="container">
          <header className="header">
            <a href={appPath()} className="brand" aria-label="МЯСО — главная">
              <Beef className="brand-symbol" size={37} strokeWidth={1.6} />
              <span className="brand-name">МЯСО</span>
              <span className="brand-caption">
                Стейки.
                <br />
                Огонь. Ничего лишнего.
              </span>
            </a>
            <nav className="nav" aria-label="Основная навигация">
              <a href="#menu">Меню</a>
              <a href="#approach">Наш подход</a>
              <a href="#delivery">Доставка</a>
            </nav>
            <div className="header-right">
              <div className="delivery-info">
                <strong>Ужин приедет за 50–70 мин</strong>
                <span>Ежедневно, 12:00–23:00</span>
              </div>
              <button
                className="cart-button"
                onClick={() => {
                  analytics.track("cart_viewed");
                  setScreen("cart");
                }}
              >
                <ShoppingBag size={18} /> Корзина{" "}
                <span className="count">{count}</span>
              </button>
            </div>
          </header>
          <main>
            <section className="hero">
              <div className="hero-copy">
                <span className="eyebrow">
                  <Flame size={15} /> Мясо. Огонь. Ваш идеальный вечер.
                </span>
                <h1>
                  Хороший ужин
                  <br />
                  начинается
                  <br />с мяса
                </h1>
                <p>
                  Вам не нужно разбираться в стейках.
                  <br />
                  Мы расскажем о вкусе, поможем с выбором
                  <br />и приготовим так, как любите вы.
                </p>
                <a className="primary" href="#menu">
                  Найти своё блюдо
                </a>
              </div>
              <div className="hero-visual">
                <img
                  src={appPath("images/hero.jpg")}
                  alt="Сочный стейк с овощами и розмарином"
                  fetchPriority="high"
                />
                <div className="hero-label">
                  <Flame strokeWidth={1.4} />
                  <div>
                    Готовим на живом огне
                    <small>Чтобы сохранить главное — вкус мяса</small>
                  </div>
                </div>
              </div>
            </section>
            <section className="benefits" id="approach" aria-label="Наш подход">
              <div className="benefit">
                <Beef />
                <div>
                  <strong>Понятно о каждом отрубе</strong>
                  <span>Вкус, сочность и нежность — без сложных слов</span>
                </div>
              </div>
              <div className="benefit">
                <ChefHat />
                <div>
                  <strong>Сочетания от шефа</strong>
                  <span>Подскажем прожарку и подходящий гарнир</span>
                </div>
              </div>
              <div className="benefit">
                <Truck />
                <div>
                  <strong>Из кухни — к вашему столу</strong>
                  <span>Бережная доставка, чтобы ужин был тёплым</span>
                </div>
              </div>
            </section>
            <section id="menu">
              <div className="section-heading">
                <div>
                  <h2>Найдите свой вкус</h2>
                  <p>Для первого знакомства или давней любви к мясу.</p>
                </div>
                <span className="small-note">
                  <Leaf size={15} /> Хорошее мясо говорит само за себя
                </span>
              </div>
              <div className="catalog-tools">
                <div className="tabs" role="group" aria-label="Категории блюд">
                  {[
                    { id: "all", name: "Всё меню", count: 8 },
                    { id: "steaks", name: "Стейки", count: 5 },
                    { id: "slow", name: "Медленное приготовление", count: 3 },
                  ].map((c) => (
                    <button
                      className={`tab ${category === c.id ? "active" : ""}`}
                      aria-pressed={category === c.id}
                      key={c.id}
                      onClick={() => setCategory(c.id)}
                    >
                      {c.name}
                      <small>{c.count}</small>
                    </button>
                  ))}
                </div>
                <label className="filter">
                  <input
                    type="checkbox"
                    checked={gentle}
                    onChange={(e) => setGentle(e.target.checked)}
                  />{" "}
                  Нежное и нежирное
                </label>
              </div>
              {filtered.length ? (
                <div className="grid">
                  {filtered.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onChoose={() => openProduct(p.id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <p>В этой категории нет нежных и нежирных блюд.</p>
                  <button
                    className="secondary"
                    onClick={() => {
                      setGentle(false);
                      setCategory("all");
                    }}
                  >
                    Показать всё меню
                  </button>
                </div>
              )}
            </section>
            <section className="help-banner">
              <ChefHat />
              <div>
                <h3>Первое знакомство со стейками?</h3>
                <p>
                  Расскажем, чем отличаются отрубы и как найти сочетание по
                  вкусу.
                </p>
              </div>
              <button onClick={() => setScreen("guide")}>
                Небольшой гид по мясу
              </button>
            </section>
          </main>
          <footer className="footer" id="delivery">
            <span className="brand-name">МЯСО</span>
            <span>Доставка 390 ₽ · бесплатно от 5 000 ₽</span>
            <span>50–70 минут · ежедневно 12:00–23:00</span>
            <span>Учебный проект · оплата демонстрационная</span>
          </footer>
        </div>
      </div>
      {screen === "product" && (
        <ProductDialog
          key={product.id}
          product={product}
          analytics={analytics}
          onAdd={add}
          onClose={close}
        />
      )}
      {screen === "guide" && <Guide onClose={close} />}
      {screen === "cart" && (
        <Modal label="Корзина" onClose={close} className="cart-dialog">
          <h2>
            Ваш ужин <span className="subtle">{count} порц.</span>
          </h2>
          {!cart.length ? (
            <div className="empty">
              <ShoppingBag size={40} strokeWidth={1} />
              <h3>Здесь начинается ваш ужин</h3>
              <p>Выберите блюдо, а мы поможем с гарниром.</p>
              <button className="primary" onClick={close}>
                Открыть меню
              </button>
            </div>
          ) : (
            <>
              {cart.map((item) => {
                const p = products.find((p) => p.id === item.productId)!;
                return (
                  <div className="cart-item" key={item.key}>
                    <img src={p.image} alt={p.name} />
                    <div className="cart-item-main">
                      <h3>{p.name}</h3>
                      <p>
                        {sides.find((s) => s.id === item.sideId)?.name}
                        {item.doneness
                          ? ` · ${donenessOptions.find((d) => d.id === item.doneness)?.name}`
                          : " · Медленное приготовление"}
                      </p>
                      <div className="quantity">
                        <button
                          aria-label={`Уменьшить количество ${p.name}`}
                          onClick={() => quantity(item, item.quantity - 1)}
                        >
                          <Minus />
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          aria-label={`Увеличить количество ${p.name}`}
                          onClick={() => quantity(item, item.quantity + 1)}
                          disabled={item.quantity >= 99}
                        >
                          <Plus />
                        </button>
                      </div>
                    </div>
                    <div className="cart-item-end">
                      <strong>{money(item.quantity * item.unitPrice)}</strong>
                      <button
                        className="icon-button"
                        aria-label={`Удалить ${p.name}`}
                        onClick={() => quantity(item, 0)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                );
              })}
              <Totals subtotal={subtotal} shipping={shipping} />
              <button className="primary wide" onClick={checkout}>
                Оформить доставку
              </button>
              <p className="delivery-hint">
                Приготовим и доставим за 50–70 минут
              </p>
              <button className="text-button" onClick={close}>
                Продолжить выбирать
              </button>
            </>
          )}
        </Modal>
      )}
      {screen === "checkout" && (
        <Modal
          label="Оформление доставки"
          onClose={close}
          className="checkout-dialog"
        >
          <h2>Ужин почти у вас</h2>
          <form onSubmit={pay} noValidate>
            <div className="checkout-layout">
              <div className="form-fields">
                {[
                  {
                    key: "name",
                    label: "Имя получателя",
                    placeholder: "Как к вам обращаться?",
                    autoComplete: "given-name",
                  },
                  {
                    key: "phone",
                    label: "Телефон",
                    placeholder: "+7 (999) 123-45-67",
                    autoComplete: "tel",
                  },
                  {
                    key: "address",
                    label: "Адрес доставки",
                    placeholder: "Город, улица, дом, квартира",
                    autoComplete: "street-address",
                  },
                ].map((field) => (
                  <label className="field" key={field.key}>
                    {field.label}
                    <input
                      aria-required="true"
                      autoComplete={field.autoComplete}
                      type={field.key === "phone" ? "tel" : "text"}
                      value={delivery[field.key as keyof Delivery]}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setDelivery({
                          ...delivery,
                          [field.key]: e.target.value,
                        })
                      }
                      aria-invalid={!!errors[field.key as keyof Delivery]}
                      aria-describedby={
                        errors[field.key as keyof Delivery]
                          ? `error-${field.key}`
                          : undefined
                      }
                    />
                    {errors[field.key as keyof Delivery] && (
                      <span
                        className="error"
                        id={`error-${field.key}`}
                        role="alert"
                      >
                        {errors[field.key as keyof Delivery]}
                      </span>
                    )}
                  </label>
                ))}
                <label className="field">
                  Комментарий к заказу{" "}
                  <span className="subtle">Необязательно</span>
                  <textarea
                    value={delivery.comment}
                    onChange={(e) =>
                      setDelivery({ ...delivery, comment: e.target.value })
                    }
                    placeholder="Код домофона, пожелания к доставке…"
                  />
                </label>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    analytics.track("cart_viewed");
                    setScreen("cart");
                  }}
                >
                  Вернуться в корзину
                </button>
              </div>
              <aside className="order-summary">
                <h3>Ваш заказ</h3>
                {cart.map((item) => (
                  <div className="summary-item" key={item.key}>
                    <span>
                      {products.find((p) => p.id === item.productId)?.name} ×{" "}
                      {item.quantity}
                      <small
                        className="subtle"
                        style={{
                          display: "block",
                          marginTop: 4,
                          fontSize: ".7rem",
                        }}
                      >
                        {sides.find((s) => s.id === item.sideId)?.name}
                        {item.doneness
                          ? ` · ${donenessOptions.find((d) => d.id === item.doneness)?.name}`
                          : ""}
                      </small>
                    </span>
                    <strong>{money(item.unitPrice * item.quantity)}</strong>
                  </div>
                ))}
                <Totals subtotal={subtotal} shipping={shipping} />
                <div className="demo-notice">
                  <ShieldCheck />
                  <span>
                    Демонстрационная оплата. Деньги не списываются, данные карты
                    не нужны.
                  </span>
                </div>
                <button className="primary wide" type="submit">
                  Оплатить {money(subtotal + shipping)}
                </button>
                <p className="delivery-hint">
                  <Clock3 size={13} /> Привезём за 50–70 минут
                </p>
              </aside>
            </div>
          </form>
        </Modal>
      )}
      {screen === "processing" && (
        <Modal
          label="Обработка оплаты"
          onClose={() => {}}
          locked
          className="cart-dialog"
        >
          <div className="confirmation" role="status">
            <div className="spinner" />
            <h2>Обрабатываем оплату</h2>
            <p>Это демонстрация — деньги не списываются.</p>
          </div>
        </Modal>
      )}
      {screen === "success" && order && (
        <Modal
          label="Заказ подтверждён"
          onClose={close}
          className="cart-dialog"
        >
          <div className="confirmation">
            <Check />
            <h2>Ужин скоро будет у вас</h2>
            <p>Уже разжигаем огонь и готовим ваш заказ.</p>
            <p className="order-number">Заказ {order.id}</p>
            <p>Примерное время доставки: {order.eta}.</p>
            <p className="subtle">
              Заказ учебный. Реальная доставка не выполняется.
            </p>
            <button className="primary" onClick={close}>
              Вернуться в меню
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
    </>
  );
}
function Totals({
  subtotal,
  shipping,
}: {
  subtotal: number;
  shipping: number;
}) {
  return (
    <div className="totals">
      <div>
        <span>Блюда и гарниры</span>
        <span>{money(subtotal)}</span>
      </div>
      <div>
        <span>Доставка</span>
        <span>{shipping ? money(shipping) : "Бесплатно"}</span>
      </div>
      <div>
        <span>Итого</span>
        <span>{money(subtotal + shipping)}</span>
      </div>
    </div>
  );
}
