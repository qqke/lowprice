export const categories = [
  { id: "health", label: "医药保健", mark: "+", color: "#D5EBDF" },
  { id: "beauty", label: "美妆个护", mark: "✧", color: "#E9DEF4" },
  { id: "daily", label: "日用清洁", mark: "◈", color: "#F9E6D2" },
  { id: "food", label: "食品饮料", mark: "◉", color: "#F4ECCA" },
] as const;

export type Category = typeof categories[number]["id"];
export type Product = {
  jan: string;
  name: string;
  category: Category;
  size: string | null;
  lowest_yen: number | null;
  store_count: number;
};
export type Store = { store_id: number; store_name: string; area: string };
export type Quote = Store & { yen: number; observed_on: string };
export type PriceInput = {
  jan: string;
  name: string;
  category: Category;
  size: string;
  store_id: number;
  yen: number;
};

export function validJan(value: string) {
  if (!/^(\d{8}|\d{13})$/.test(value)) return false;
  const sum = value.slice(0, -1).split("").reverse()
    .reduce((total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === Number(value.at(-1));
}

export function parseYen(value: string) {
  const normalized = value.normalize("NFKC").trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(normalized)) return null;
  const yen = Number(normalized.replace(/,/g, ""));
  return Number.isInteger(yen) && yen > 0 && yen <= 1000000 ? yen : null;
}

export function yenLabel(yen: number) {
  return "¥" + yen.toLocaleString("ja-JP");
}
