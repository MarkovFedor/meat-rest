import { readStored, writeStored } from "./analytics";
export type CartItem = {
  key: string;
  productId: string;
  doneness?: string;
  sideId: string;
  unitPrice: number;
  quantity: number;
};
export function addItem(cart: CartItem[], item: Omit<CartItem, "key">) {
  const key = JSON.stringify([
    item.productId,
    item.doneness || "",
    item.sideId,
  ]);
  const existing = cart.find((x) => x.key === key);
  return existing
    ? cart.map((x) =>
        x.key === key
          ? { ...x, quantity: Math.min(99, x.quantity + item.quantity) }
          : x,
      )
    : [
        ...cart,
        { ...item, key, quantity: Math.min(99, Math.max(1, item.quantity)) },
      ];
}
export function changeQuantity(
  cart: CartItem[],
  key: string,
  quantity: number,
) {
  return quantity <= 0
    ? cart.filter((x) => x.key !== key)
    : cart.map((x) =>
        x.key === key
          ? { ...x, quantity: Math.min(99, Math.floor(quantity)) }
          : x,
      );
}
export const cartTotal = (cart: CartItem[]) =>
  cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
export function loadCart(storage: Storage): CartItem[] {
  const raw = readStored<unknown>(storage, "myaso.cart", []);
  return Array.isArray(raw)
    ? raw.filter(
        (i): i is CartItem =>
          !!i &&
          typeof i === "object" &&
          typeof i.key === "string" &&
          typeof i.productId === "string" &&
          typeof i.sideId === "string" &&
          Number.isFinite(i.unitPrice) &&
          i.unitPrice >= 0 &&
          Number.isInteger(i.quantity) &&
          i.quantity > 0 &&
          i.quantity <= 99,
      )
    : [];
}
export const saveCart = (cart: CartItem[], storage: Storage) =>
  writeStored(storage, "myaso.cart", cart);
export const deliveryCost = (subtotal: number) => (subtotal >= 5000 ? 0 : 390);
