import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.LOWPRICE_TEST_TOOLS, "node_modules/playwright"));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
page.setDefaultTimeout(25_000);

try {
  const base = process.env.LOWPRICE_TEST_URL.replace(/\/$/, "");
  await page.goto(base + "/demo/");
  const query = page.getByPlaceholder("输入商品名或 JAN 条码");
  await query.fill("4900000000016");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  const product = page.getByRole("button", { name: "敏感肌 化粧水", exact: true });
  await product.click();
  await page.getByText("¥698", { exact: true }).waitFor();
  await page.getByRole("button", { name: "☆ 收藏", exact: true }).click();
  await page.getByRole("button", { name: "收藏", exact: true }).click();
  await product.waitFor();
  await page.reload();
  await page.getByRole("button", { name: "收藏", exact: true }).click();
  await product.waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  const [search, stores] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/functions/v1/lowprice-api/search") && response.request().method() === "POST"),
    page.waitForResponse((response) => response.url().endsWith("/functions/v1/lowprice-api/stores") && response.request().method() === "GET"),
    page.goto(base + "/"),
  ]);
  assert.equal(search.status(), 200, "Production search API");
  assert.equal(stores.status(), 200, "Production stores API");
  await page.getByRole("button", { name: "录价", exact: true }).click();
  await page.getByText("管理员登录", { exact: true }).waitFor();
  console.log("PASS: mobile JAN search, comparison, saved products and live sign-in screen");
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 2000));
  throw error;
} finally {
  await browser.close();
}
