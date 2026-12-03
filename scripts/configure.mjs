import { writeFileSync } from "node:fs";

const url = (process.env.LOWPRICE_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
if (url && !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) {
  throw new Error("Provide a Supabase project URL.");
}

writeFileSync(new URL("../src/settings.ts", import.meta.url),
  "export const supabase = " + JSON.stringify({ url }) + ";\n");
