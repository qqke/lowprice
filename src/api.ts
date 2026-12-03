import { supabase } from "./settings.ts";
import { demoQuotes, demoSearch, stores } from "./demo.ts";
import type { PriceInput, Product, Quote, Store } from "./model.ts";

export const demo = !supabase.url;
export type Session = { access_token: string; expires_in: number; user: { app_metadata: { lowprice_admin?: boolean } } };

async function request<T>(path: string, body?: object, accessToken?: string): Promise<T> {
  const response = await fetch(supabase.url + path, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: supabase.key,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) throw new Error(accessToken ? "登录已失效，请重新登录。" : "身份验证失败，请检查账号和密码。");
  if (response.status === 403) throw new Error("当前账号没有录价权限。");
  if (!response.ok) throw new Error("请求失败，请稍后重试。");
  return response.json() as Promise<T>;
}

export function search(term: string, area: string, category = "", saved: string[] | null = null) {
  const query = term.normalize("NFKC").trim();
  if (demo) return Promise.resolve(demoSearch(query, area, category, saved));
  return request<Product[]>("/rest/v1/rpc/lowprice_search", {
    p_term: query, p_area: area, p_category: category, p_saved: saved,
  });
}

export function listStores() {
  if (demo) return Promise.resolve(stores);
  return request<Store[]>("/rest/v1/lowprice_stores?select=store_id,store_name,area&order=area,store_name");
}

export function quotesFor(jan: string, area: string) {
  if (demo) return Promise.resolve(demoQuotes(jan, area));
  return request<Quote[]>("/rest/v1/rpc/lowprice_quotes", { p_jan: jan, p_area: area });
}

export function signIn(email: string, password: string) {
  return request<Session>("/auth/v1/token?grant_type=password", { email, password });
}

export function recordPrice(input: PriceInput, accessToken: string) {
  return request<boolean>("/rest/v1/rpc/lowprice_record", { p_input: input }, accessToken);
}
