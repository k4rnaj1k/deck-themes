// Prices as Steam's own pages write them.
import { fmtPrice, StoreItem } from "../../store";

// written like Steam's own pages do: most of these without the hundredths, and the sign where the country puts it
const MONEY: Record<string, (n: number) => string> = (() => {
  const num = (n: number, group: string, point = "") => { const whole = !point || n % 100 === 0 ? String(Math.round(n / 100)) : String(Math.floor(n / 100)); return whole.replace(/\B(?=(\d{3})+$)/g, group) + (point && n % 100 ? point + String(n % 100).padStart(2, "0") : ""); };
  return { UAH: (n) => `${num(n, " ")}₴`, KZT: (n) => `${num(n, " ")}₸`, VND: (n) => `${num(n, ".")}₫`, PLN: (n) => `${num(n, " ", ",")} zł`, EUR: (n) => `${num(n, ".", ",")}€`, INR: (n) => `₹ ${num(n, ",")}`, KRW: (n) => `₩ ${num(n, ",")}`, JPY: (n) => `¥ ${num(n, ",")}`, IDR: (n) => `Rp ${num(n, " ")}` };
})();
export const money = (n?: number, currency = "") => (n && MONEY[currency] ? MONEY[currency](n) : fmtPrice(n, currency));
export const priceOf = (it: StoreItem) => (it.soon ? "Coming Soon" : it.free ? "Free" : money(it.price, it.currency));
