import { test } from "node:test";
import assert from "node:assert/strict";
import { parseYen, validJan, yenLabel } from "../src/model.ts";
import { demoQuotes, demoSearch } from "../src/demo.ts";

test("JAN check digits and exact yen amounts", () => {
  assert.equal(validJan("4974972299815"), true);
  assert.equal(validJan("96385074"), true);
  assert.equal(validJan("4974972299816"), false);
  assert.equal(validJan("497497229981"), false);
  assert.equal(parseYen("１，２９８"), 1298);
  for (const invalid of ["1.2", "1e3", "12,00", "-1", "0", "1000001"]) {
    assert.equal(parseYen(invalid), null);
  }
  assert.equal(yenLabel(1298), "¥1,298");
});

test("search and compare stay within the selected area", () => {
  const jan = "4900000000016";
  assert.ok(demoSearch("", "").every((product) => validJan(product.jan)));
  assert.equal(demoSearch("化粧水", "横浜市")[0].jan, jan);
  assert.equal(demoSearch(jan, "横浜市")[0].lowest_yen, 698);
  assert.equal(demoSearch(jan, "川崎市")[0].lowest_yen, 748);
  assert.deepEqual(demoQuotes(jan, "横浜市").map(({ yen }) => yen), [698, 758, 798]);
  assert.equal(demoSearch("", "", "beauty").length, 2);
  assert.deepEqual(demoSearch("", "", "", [jan]).map((product) => product.jan), [jan]);
});
