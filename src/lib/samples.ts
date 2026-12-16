import type { Sample } from "./types";

/**
 * Bảng báo giá TMĐT 261105.01/LW-KDO-CSBH, áp dụng từ 01/08/2026: cột giá check out niêm yết (+VAT).
 * shortcut: giá nằm trong code, khi có bảng giá mới thì sửa ở đây (hoặc chuyển thành bảng koc_products nếu đổi thường xuyên).
 */
export const CATALOG: { code: string; name: string; price: number }[] = [
  { code: "A2M.GE1.800", name: "a2 Genesis Premium Infant Formula 800g", price: 1590000 },
  { code: "A2M.GE2.800", name: "a2 Genesis Premium Follow-on Formula 800g", price: 1590000 },
  { code: "A2M.GE3.800", name: "a2 Genesis HMO Premium Toddler Milk Drink 800g", price: 1590000 },
  { code: "A2M.PL1.400", name: "a2 Platinum Premium Infant Formula 400g", price: 500000 },
  { code: "A2M.PL2.400", name: "a2 Platinum Premium Follow-On Formula 400g", price: 500000 },
  { code: "A2M.PL1.900", name: "a2 Platinum Premium Infant Formula 900g", price: 940000 },
  { code: "A2M.PL2.900", name: "a2 Platinum Premium Follow-On Formula 900g", price: 940000 },
  { code: "A2M.PL3.900", name: "a2 Platinum Premium Toddler Milk Drink 900g", price: 920000 },
  { code: "A2M.PL4.900", name: "a2 Platinum Premium Junior Milk Drink 900g", price: 920000 },
  { code: "A2M.MOM.900", name: "a2 Nutrition for mothers 900g", price: 740000 },
  { code: "A2M.GG1.800", name: "a2 Gentle Gold Premium Infant Formula 800g", price: 715000 },
  { code: "A2M.GG2.800", name: "a2 Gentle Gold Premium Follow-on Formula 800g", price: 715000 },
  { code: "A2M.GG3.800", name: "a2 Gentle Gold Premium Toddler Milk Drink 800g", price: 665000 },
  { code: "A2M.GG4.800", name: "a2 Gentle Gold Premium Junior Milk Drink 800g", price: 665000 },
  { code: "A2M.ORG.800", name: "a2 Organic sữa bột nguyên kem hữu cơ 800g", price: 850000 },
  { code: "A2M.IMMU.900", name: "a2 Immune Lactoferrin siêu đề kháng 900g", price: 745000 },
  { code: "A2M.WMP.900", name: "a2 Full Cream Milk Powder 900g", price: 550000 },
  { code: "A2M.UHT.150", name: "a2 UHT Full Cream Milk 150ml (thùng 32 hộp)", price: 780000 },
];

/** List price for a catalog product name, or null for anything else (bình, túi, ô…). */
export function catalogPrice(name: string): number | null {
  return CATALOG.find((c) => c.name === name.trim())?.price ?? null;
}

type Costed = Pick<Sample, "qty" | "unit_price" | "discount_pct">;

/** qty × unit price, before discount. */
export const sampleGross = (s: Costed) => Number(s.qty) * Number(s.unit_price ?? 0);

/** Final sample cost: qty × unit price × (1 − discount %), rounded to the đồng. */
export const sampleCost = (s: Costed) => Math.round(sampleGross(s) * (1 - Number(s.discount_pct ?? 0) / 100));

export function sumCost(list: Costed[]) {
  const gross = list.reduce((t, s) => t + sampleGross(s), 0);
  const net = list.reduce((t, s) => t + sampleCost(s), 0);
  return { gross, net, discount: gross - net, unpriced: list.filter((s) => s.unit_price == null).length };
}
