// Run: node --test src/lib/samples.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { catalogPrice, sampleCost, sumCost } from "./samples.ts";

test("sample cost uses qty × price × (1 − discount)", () => {
  assert.equal(sampleCost({ qty: 3, unit_price: 940000, discount_pct: 0 }), 2820000);
  assert.equal(sampleCost({ qty: 2, unit_price: 745000, discount_pct: 50 }), 745000);
  assert.equal(sampleCost({ qty: 1, unit_price: null, discount_pct: 10 }), 0);
});

test("totals and catalog lookup", () => {
  const t = sumCost([{ qty: 1, unit_price: 1000, discount_pct: 10 }, { qty: 2, unit_price: null, discount_pct: 0 }]);
  assert.deepEqual(t, { gross: 1000, net: 900, discount: 100, unpriced: 1 });
  assert.equal(catalogPrice(" a2 Organic sữa bột nguyên kem hữu cơ 800g "), 850000);
  assert.equal(catalogPrice("Bình nước a2"), null);
});
