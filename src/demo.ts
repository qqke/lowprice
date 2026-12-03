import type { Product, Quote, Store } from "./model.ts";

export const stores: Store[] = [
  { store_id: 1, store_name: "药妆店 A · 横滨站西口", area: "横浜市" },
  { store_id: 2, store_name: "药妆店 B · 港未来", area: "横浜市" },
  { store_id: 3, store_name: "药妆店 C · 关内", area: "横浜市" },
  { store_id: 4, store_name: "药妆店 A · 川崎站前", area: "川崎市" },
];

const items = [
  ["4900000000016", "敏感肌 化粧水", "beauty", "200 mL", [698, 758, 798, 748]],
  ["4900000000023", "フッ素配合 歯みがき", "daily", "120 g", [328, 298, 348, 318]],
  ["4900000000030", "ビタミンC サプリメント", "health", "60 粒", [880, 798, 858, 828]],
  ["4900000000047", "無糖 緑茶", "food", "600 mL", [98, 108, 118, 108]],
  ["4900000000054", "泡ハンドソープ", "daily", "250 mL", [398, 428, 389, 408]],
  ["4900000000061", "UVジェル SPF50+", "beauty", "70 g", [968, 898, 938, 948]],
] as const;

export function demoQuotes(jan: string, area: string): Quote[] {
  const item = items.find((row) => row[0] === jan);
  if (!item) return [];
  return stores
    .map((store, index) => ({ ...store, yen: item[4][index]!, observed_on: "2026-12-02" }))
    .filter((store) => !area || store.area === area)
    .sort((left, right) => left.yen - right.yen);
}

export function demoSearch(term: string, area: string, category: string, saved: string[] | null): Product[] {
  return items
    .filter(([jan, name, group]) => (!term || (jan + " " + name).toLowerCase().includes(term.toLowerCase()))
      && (!category || group === category) && (!saved || saved.includes(jan)))
    .map(([jan, name, category, size]) => {
      const quotes = demoQuotes(jan, area);
      return { jan, name, category, size, lowest_yen: quotes[0]?.yen ?? null, store_count: quotes.length };
    });
}
