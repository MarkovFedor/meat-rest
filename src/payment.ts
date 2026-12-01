import { uniqueId } from "./id";
import type { Analytics } from "./analytics";
export type Delivery = {
  name: string;
  phone: string;
  address: string;
  comment: string;
};
export function validateDelivery(data: Delivery) {
  const errors: Partial<Record<keyof Delivery, string>> = {};
  if (data.name.trim().length < 2)
    errors.name = "Укажите имя, не короче двух букв";
  const digits = data.phone.replace(/\D/g, "");
  if (!/^(7|8)\d{10}$/.test(digits))
    errors.phone = "Введите российский номер: +7 и 10 цифр";
  if (data.address.trim().length < 8)
    errors.address = "Укажите город, улицу и номер дома";
  return errors;
}
export async function simulatePayment(analytics: Analytics, total: number) {
  if (!Number.isFinite(total) || total <= 0)
    throw new Error("В заказе нет блюд.");
  analytics.track("payment_clicked", { total });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const order = {
    id: `M-${uniqueId().slice(0, 8).toUpperCase()}`,
    eta: "50–70 минут",
  };
  analytics.track("payment_completed", { total, orderId: order.id });
  return order;
}
