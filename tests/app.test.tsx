import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  within,
  waitFor,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
beforeEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.useRealTimers();
});
it("completes dinner journey with configured item and demo payment", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Выбрать Рибай" }));
  let dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/Розовая середина/)).toBeTruthy();
  await user.click(
    within(dialog).getByRole("button", { name: /Овощи на гриле/ }),
  );
  await user.click(
    within(dialog).getByRole("button", { name: /Добавить в корзину/ }),
  );
  await user.click(screen.getByRole("button", { name: /Корзина/ }));
  dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Овощи на гриле · Medium")).toBeTruthy();
  await user.click(
    within(dialog).getByRole("button", { name: "Оформить доставку" }),
  );
  await user.type(screen.getByLabelText("Имя получателя"), "Анна");
  await user.type(screen.getByLabelText("Телефон"), "+79991234567");
  await user.type(screen.getByLabelText("Адрес доставки"), "Москва, Лесная 8");
  await user.click(screen.getByRole("button", { name: /Оплатить/ }));
  expect(screen.getByText("Обрабатываем оплату")).toBeTruthy();
  await waitFor(
    () => expect(screen.getByText("Ужин скоро будет у вас")).toBeTruthy(),
    { timeout: 4000 },
  );
  const events = JSON.parse(localStorage.getItem("myaso.events") || "[]");
  expect(
    events.filter(
      (e: { eventName: string }) => e.eventName === "payment_clicked",
    ),
  ).toHaveLength(1);
  expect(JSON.stringify(events)).not.toContain("Анна");
  expect(JSON.parse(localStorage.getItem("myaso.cart") || "[]")).toEqual([]);
});
it("renders analytics without generating restaurant events", async () => {
  history.replaceState(null, "", "/analytics");
  render(<App />);
  expect(
    (await screen.findAllByText("Недостаточно данных", {}, { timeout: 5000 }))
      .length,
  ).toBeGreaterThan(0);
  expect(localStorage.getItem("myaso.events")).toBeNull();
});
it("does not report successful addition when cart variant is at limit", async () => {
  const user = userEvent.setup();
  const item = {
    key: JSON.stringify(["ribeye", "medium", "potato"]),
    productId: "ribeye",
    doneness: "medium",
    sideId: "potato",
    unitPrice: 2740,
    quantity: 99,
  };
  localStorage.setItem("myaso.cart", JSON.stringify([item]));
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Выбрать Рибай" }));
  await user.click(screen.getByRole("button", { name: /Добавить в корзину/ }));
  const events = JSON.parse(localStorage.getItem("myaso.events") || "[]");
  expect(
    events.filter(
      (e: { eventName: string }) => e.eventName === "product_added_to_cart",
    ),
  ).toHaveLength(0);
  expect(screen.getByText(/Не больше 99/)).toBeTruthy();
});

it("does not duplicate catalog events on StrictMode effect replay or rerender", () => {
  const view = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  view.rerender(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const events = JSON.parse(localStorage.getItem("myaso.events") || "[]");
  expect(
    events.filter(
      (e: { eventName: string }) => e.eventName === "catalog_viewed",
    ),
  ).toHaveLength(1);
  expect(
    events.filter(
      (e: { eventName: string }) => e.eventName === "session_started",
    ),
  ).toHaveLength(1);
});
it("does not start payment on an invalid delivery form", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Выбрать Рибай" }));
  await user.click(screen.getByRole("button", { name: /Добавить в корзину/ }));
  await user.click(screen.getByRole("button", { name: /Корзина/ }));
  await user.click(screen.getByRole("button", { name: "Оформить доставку" }));
  await user.click(screen.getByRole("button", { name: /Оплатить/ }));
  expect(screen.getAllByRole("alert")).toHaveLength(3);
  const events = JSON.parse(localStorage.getItem("myaso.events") || "[]");
  expect(
    events.some(
      (e: { eventName: string }) => e.eventName === "payment_clicked",
    ),
  ).toBe(false);
});
