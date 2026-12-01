import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Check, Flame, Leaf, Sparkles, ChefHat } from "lucide-react";
import { type Product, money, sides, donenessOptions } from "./catalog";
import type { Analytics } from "./analytics";
import type { CartItem } from "./cart";
export function Modal({
  children,
  onClose,
  label,
  className = "",
  locked = false,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
  className?: string;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !locked) closeRef.current();
      if (e.key === "Tab") {
        const elements = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),a[href],input,textarea,select,[tabindex="0"]',
          ) || [],
        );
        const first = elements[0],
          last = elements.at(-1);
        if (!first) {
          e.preventDefault();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          last?.focus();
          e.preventDefault();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === ref.current)
        ) {
          first.focus();
          e.preventDefault();
        }
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", handle);
      previous?.focus();
    };
  }, [locked]);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`dialog ${className}`}
      >
        {!locked && (
          <button className="close" onClick={onClose} aria-label="Закрыть">
            <X />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
export function TasteTags({ product }: { product: Product }) {
  return (
    <div className="tags">
      {product.tags.map((tag, i) => (
        <span className="tag" key={tag}>
          {i === 0 ? <Flame /> : <Leaf />}
          {tag}
        </span>
      ))}
    </div>
  );
}
export function ProductCard({
  product,
  onChoose,
}: {
  product: Product;
  onChoose: () => void;
}) {
  return (
    <article className="product-card">
      <div className="card-photo">
        <img
          src={product.image}
          alt={`${product.name}, готовое блюдо`}
          loading="lazy"
        />
        {product.badge && (
          <span className="badge">
            {product.id === "ribeye" && <Sparkles size={12} />} {product.badge}
          </span>
        )}
      </div>
      <div className="card-body">
        <div className="card-title">
          <h3>{product.name}</h3>
          <span>{product.weight} г</span>
        </div>
        <p>{product.description}</p>
        <TasteTags product={product} />
        <div className="card-bottom">
          <span className="price">{money(product.price)}</span>
          <button aria-label={`Выбрать ${product.name}`} onClick={onChoose}>
            Выбрать <span aria-hidden="true">+</span>
          </button>
        </div>
      </div>
    </article>
  );
}
export function ProductDialog({
  product,
  analytics,
  onAdd,
  onClose,
}: {
  product: Product;
  analytics: Analytics;
  onAdd: (item: Omit<CartItem, "key">) => void;
  onClose: () => void;
}) {
  const [doneness, setDoneness] = useState(product.doneness);
  const [sideId, setSide] = useState(product.recommendedSide);
  const side = sides.find((s) => s.id === sideId)!;
  const properties = {
    productId: product.id,
    price: product.price + side.price,
    doneness: doneness || "slow",
    sideId,
  };
  const selectDoneness = (id: string) => {
    setDoneness(id);
    analytics.track("doneness_selected", { ...properties, doneness: id });
  };
  const selectSide = (id: string) => {
    setSide(id);
    analytics.track("side_selected", {
      ...properties,
      sideId: id,
      price: product.price + sides.find((s) => s.id === id)!.price,
    });
  };
  return (
    <Modal onClose={onClose} label={product.name}>
      <div className="product-detail">
        <div className="detail-left">
          <img
            className="detail-image"
            src={product.image}
            alt={product.name}
          />
          <div className="detail-intro">
            <h2>{product.name}</h2>
            <p>{product.detail}</p>
            <div className="scales">
              {[
                ["Жирность", product.fat],
                ["Нежность", product.tenderness],
                ["Насыщенность вкуса", product.intensity],
              ].map(([label, value]) => (
                <div className="scale-row" key={label}>
                  <span>{label}</span>
                  <div
                    className="scale-bars"
                    role="img"
                    aria-label={`${label}: ${value} из 5`}
                  >
                    {[1, 2, 3, 4, 5].map((i) => (
                      <i
                        key={i}
                        className={i <= Number(value) ? "filled" : ""}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="scale-legend">
              Чем больше заполнена шкала, тем жирнее, нежнее или насыщеннее
              мясо. Нежность — насколько легко его жевать.
            </p>
          </div>
        </div>
        <div className="detail-options">
          <h2>Ваш идеальный стейк</h2>
          <p className="subtle">
            {product.weight} г мяса · гарнир на ваш выбор
          </p>
          {product.doneness ? (
            <>
              <h3 className="field-title">Степень прожарки</h3>
              <div className="choice-list">
                {donenessOptions.map((d) => (
                  <button
                    key={d.id}
                    aria-pressed={doneness === d.id}
                    className={`choice ${doneness === d.id ? "selected" : ""}`}
                    onClick={() => selectDoneness(d.id)}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
              <p className="choice-description">
                <strong>
                  {donenessOptions.find((d) => d.id === doneness)?.label}.
                </strong>{" "}
                {donenessOptions.find((d) => d.id === doneness)?.description}
              </p>
            </>
          ) : (
            <>
              <h3 className="field-title">Приготовлено медленно</h3>
              <p className="choice-description">
                Мясо уже полностью приготовлено по технологии томления или
                копчения. Выбирать прожарку не нужно.
              </p>
            </>
          )}
          <h3 className="field-title">Добавьте гарнир</h3>
          <div className="side-list">
            {sides.map((s) => (
              <button
                className={`side ${sideId === s.id ? "selected" : ""}`}
                key={s.id}
                aria-pressed={sideId === s.id}
                onClick={() => selectSide(s.id)}
              >
                <span className="radio" />
                <span className="side-name">
                  {s.name}
                  {s.id === product.recommendedSide && (
                    <span className="recommended">Рекомендует шеф</span>
                  )}
                </span>
                <span>{s.price ? `+ ${money(s.price)}` : "0 ₽"}</span>
              </button>
            ))}
          </div>
          <p className="recommendation">
            <ChefHat size={17} />
            <span>
              Шеф рекомендует:{" "}
              {product.doneness
                ? `${donenessOptions.find((d) => d.id === product.doneness)?.name} и `
                : ""}
              {sides
                .find((s) => s.id === product.recommendedSide)
                ?.name.toLowerCase()}
              .
            </span>
          </p>
          <div className="detail-total">
            <span>Итого за порцию</span>
            <strong className="price">
              {money(product.price + side.price)}
            </strong>
          </div>
          <button
            className="primary"
            onClick={() =>
              onAdd({
                productId: product.id,
                doneness,
                sideId,
                unitPrice: product.price + side.price,
                quantity: 1,
              })
            }
          >
            <Check size={18} /> Добавить в корзину
          </button>
        </div>
      </div>
    </Modal>
  );
}
export function Guide({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} label="Как выбрать мясо" className="guide">
      <ChefHat size={35} color="#762e35" />
      <h2>Хороший стейк — тот, что нравится вам</h2>
      <h3>Хочется нежного и нежирного?</h3>
      <p>
        Попробуйте филе-миньон. У него мягкий вкус и очень нежная текстура.
        Средняя прожарка сохранит сочность, а овощи дополнят мясо.
      </p>
      <h3>Любите сочно и насыщенно?</h3>
      <p>
        Выбирайте рибай или денвер. Мраморность — это тонкие прожилки жира,
        которые тают при приготовлении и делают стейк сочнее.
      </p>
      <h3>Больше нравится мягкое томлёное мясо?</h3>
      <p>
        Говяжьи рёбра и брискет готовятся много часов. Они легко разделяются на
        волокна, а степень прожарки уже определена рецептом.
      </p>
      <h3>Гарнир завершает ужин</h3>
      <p>
        Картофель — сытное классическое дополнение. Овощи на гриле подчеркнут
        вкус мяса, а зелёный салат добавит свежести.
      </p>
      <button className="primary" onClick={onClose}>
        Перейти к выбору
      </button>
    </Modal>
  );
}
