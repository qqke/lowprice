import { writeFileSync } from "node:fs";

const url = (process.env.LOWPRICE_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
const key = (process.env.LOWPRICE_SUPABASE_KEY ?? "").trim();

if (url || key) {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key)) {
    throw new Error("Provide a Supabase project URL and an sb_publishable_ key.");
  }
}

writeFileSync(new URL("../src/settings.ts", import.meta.url),
  "export const supabase = " + JSON.stringify({ url, key }) + ";\n");
