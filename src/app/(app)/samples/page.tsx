import { connection } from "next/server";
import { loadCore, loadSamples, requireMember } from "@/lib/data";
import { daysBetween, fmtDate, fmtVnd, today } from "@/lib/format";
import { sampleCost, sumCost } from "@/lib/samples";
import { Badge, PageHeader, Stat } from "@/components/ui";
import { SampleReturn } from "@/components/sample-return";
import { AddSampleForm, CatalogList, DeleteBatch, SampleRow } from "@/components/sample-edit";

export default async function SamplesPage() {
  await connection(); // dates below are read at request time
  const [{ kocs, contracts }, samples, { isAdmin }] = await Promise.all([loadCore(), loadSamples(), requireMember()]);
  const now = today();
  const name = new Map(kocs.map((k) => [k.id, k.name]));
  const endOf = (kocId: string) => contracts.filter((c) => c.koc_id === kocId).sort((a, b) => b.end_date.localeCompare(a.end_date))[0]?.end_date;
  const pending = samples.filter((s) => s.must_return && !s.returned_at);
  const total = sumCost(samples);
  const groups = new Map<string, typeof samples>();
  samples
    .slice()
    .sort((a, b) => Number(b.must_return) - Number(a.must_return) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .forEach((s) => {
      const key = `${s.koc_id}|${s.batch ?? ""}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    });

  return (
    <>
      <PageHeader
        title="Mẫu sản phẩm"
        sub={`Mẫu đã gửi KOC, chi phí mẫu, mẫu phải thu về và hạn thu. Đơn giá theo giá check out niêm yết (+VAT) từ 01/08/2026.${isAdmin ? "" : " Chỉ quản trị viên thêm, sửa, xoá mẫu."}`}
      />
      <section className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <Stat
          label="Tổng chi phí mẫu"
          value={`${fmtVnd(total.net)} đ`}
          sub={`Tiền hàng ${fmtVnd(total.gross)} đ · chiết khấu −${fmtVnd(total.discount)} đ${total.unpriced ? ` · ${total.unpriced} dòng chưa có đơn giá` : ""}`}
          accent
        />
        <Stat label="Loại mẫu đã gửi" value={samples.length} />
        <Stat label="Cần thu về" value={pending.length} />
        <Stat label="Đến hạn trong 14 ngày" value={pending.filter((s) => s.due_date && daysBetween(now, s.due_date) <= 14).length} accent />
        <Stat label="Chưa có hạn thu" value={pending.filter((s) => !s.due_date).length} sub="Mặc định nhắc theo ngày hết hợp đồng" />
      </section>
      {isAdmin && (
        <>
          <CatalogList />
          <details className="card px-5 py-4">
            <summary className="cursor-pointer text-[15px] font-semibold">Thêm đợt gửi mẫu</summary>
            <AddSampleForm kocs={kocs} />
          </details>
        </>
      )}
      {[...groups.entries()].map(([key, list]) => {
        const kocId = key.split("|")[0];
        const first = list[0];
        const due = first.due_date ?? (first.must_return ? endOf(kocId) : undefined);
        const done = list.filter((s) => s.returned_at).length;
        const left = due ? daysBetween(now, due) : null;
        const cost = sumCost(list);
        const title = `${name.get(kocId)} · ${first.batch || "Không ghi đợt"}`;
        return (
          <section key={key} className="card px-5 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold">{title}</h2>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                {first.must_return ? (
                  <>
                    <span>{first.due_date ? `Hạn thu ${fmtDate(first.due_date)}` : due ? `Chưa có hạn · HĐ hết ${fmtDate(due)}` : "Chưa có hạn"}</span>
                    <span>Đã nhận {done} / {list.length} loại</span>
                    {done === list.length ? <Badge tone="ok">Đã thu đủ</Badge> : left != null && left < 0 ? <Badge tone="bad">Quá hạn {-left} ngày</Badge> : left != null && left <= 14 ? <Badge tone="warn">Còn {left} ngày</Badge> : <Badge>Đang ở KOC</Badge>}
                  </>
                ) : (
                  <Badge tone="ok">Không thu về</Badge>
                )}
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-[13px]">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-1.5 font-medium">Sản phẩm</th>
                    <th className="px-2.5 font-medium">Đã gửi</th>
                    <th className="px-2.5 font-medium">Đơn giá</th>
                    <th className="px-2.5 font-medium">CK %</th>
                    <th className="px-2.5 text-right font-medium">Thành tiền</th>
                    {first.must_return && <th className="px-2.5 font-medium">Đã nhận đủ · số nhận lại</th>}
                    {isAdmin && <th className="w-11"><span className="sr-only">Xoá</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => {
                    const ret = first.must_return ? <SampleReturn id={s.id} qty={Number(s.qty)} returnedQty={s.returned_qty} returned={!!s.returned_at} /> : undefined;
                    return isAdmin ? (
                      <SampleRow key={s.id} s={s} returnCell={ret} />
                    ) : (
                      <tr key={s.id} className="border-t border-[#eeeeea]">
                        <td className="py-2">{s.name}</td>
                        <td className="px-2.5 py-2">{s.qty}</td>
                        <td className="px-2.5 py-2">{fmtVnd(s.unit_price)}</td>
                        <td className="px-2.5 py-2">{s.discount_pct ? `${s.discount_pct}%` : "—"}</td>
                        <td className="whitespace-nowrap px-2.5 py-2 text-right font-medium">{s.unit_price == null ? "—" : fmtVnd(sampleCost(s))}</td>
                        {ret && <td className="px-2.5 py-2">{ret}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {isAdmin && <AddSampleForm group={first} />}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeeeea] pt-3 text-[13px] text-muted">
              <div>{isAdmin && <DeleteBatch kocId={kocId} batch={first.batch} label={title} />}</div>
              <div className="flex flex-wrap gap-4">
                <span>Tiền hàng <b className="text-ink">{fmtVnd(cost.gross)} đ</b></span>
                <span>Chiết khấu <b className="text-ink">−{fmtVnd(cost.discount)} đ</b></span>
                <span>Chi phí mẫu <b className="text-base text-cart-ink">{fmtVnd(cost.net)} đ</b></span>
              </div>
            </div>
          </section>
        );
      })}
      {!samples.length && <p className="text-muted">Chưa có mẫu nào.{isAdmin ? " Bấm “Thêm đợt gửi mẫu” để bắt đầu." : ""}</p>}
    </>
  );
}
