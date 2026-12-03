import { supabase } from "./settings.ts";
import { demoQuotes, demoSearch, stores } from "./demo.ts";
import type { PriceInput, Product, Quote, Store } from "./model.ts";

export const demo = !supabase.url;
type Session = { access_token: string; expires_in: number };

async function request<T>(action: string, data?: object, accessToken?: string): Promise<T> {
  const response = await fetch(supabase.url + "/functions/v1/lowprice-api/" + action, {
    method: data ? "POST" : "GET",
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (response.status === 401) throw new Error(accessToken ? "登录已失效，请重新登录。" : "身份验证失败，请检查账号和密码。");
  if (response.status === 403) throw new Error("当前账号没有录价权限。");
  if (!response.ok) throw new Error("请求失败，请稍后重试。");
  return response.json() as Promise<T>;
}

export function search(term: string, area: string, category = "", saved: string[] | null = null) {
  const query = term.normalize("NFKC").trim();
  if (demo) return Promise.resolve(demoSearch(query, area, category, saved));
  return request<Product[]>("search", {
    p_term: query, p_area: area, p_category: category, p_saved: saved,
  });
}

export function listAreas() {
  if (demo) return Promise.resolve([...new Set(stores.map((store) => store.area))]);
  return request<string[]>("areas");
}

export function findStores(term: string, id: number | null = null) {
  return request<Store[]>("store-search", { p_term: term, p_id: id });
}

export function quotesFor(jan: string, area: string) {
  if (demo) return Promise.resolve(demoQuotes(jan, area));
  return request<Quote[]>("quotes", { p_jan: jan, p_area: area });
}

export function signIn(email: string, password: string) {
  return request<Session>("sign-in", { email, password });
}

export function recordPrice(input: PriceInput, accessToken: string) {
  return request<boolean>("record", { p_input: input }, accessToken);
}
