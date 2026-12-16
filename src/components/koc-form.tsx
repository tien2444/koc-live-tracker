"use client";

import { useActionState, useState } from "react";
import { saveKoc, type KocPayload } from "@/app/(app)/actions";
import { COMMIT_LABEL, type CommitKind } from "@/lib/types";
import { fmtVnd } from "@/lib/format";

type Commit = KocPayload["commitments"][number];
type Sample = KocPayload["samples"][number];
type Pay = KocPayload["payments"][number];

const blankCommit = (): Commit => ({ kind: "live_exclusive", qty: "", per: "month", hours_per_session: "", slot: "", days_off: "", allow_merge: false, note: "" });
const blankSample = (): Sample => ({ batch: "", name: "", qty: "1", must_return: true, due_date: "" });
const blankPay = (): Pay => ({ label: "", pay_date: "", amount: "", paid: false });

function months(a: string, b: string) {
  if (!a || !b) return 0;
  return Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000 / 30.44));
}
const n = (v: string) => parseFloat(String(v).replace("%", "").replace(",", ".")) || 0;
const money = (v: string) => Number(String(v).replace(/[^\d]/g, "")) || 0;

export function KocForm({ initial, canEditSamples = true }: { initial: KocPayload; canEditSamples?: boolean }) {
  const [koc, setKoc] = useState(initial.koc);
  const [contract, setContract] = useState(initial.contract);
  const [pays, setPays] = useState<Pay[]>(initial.payments.length ? initial.payments : [blankPay()]);
  const [commits, setCommits] = useState<Commit[]>(initial.commitments.length ? initial.commitments : [blankCommit()]);
  const [samples, setSamples] = useState<Sample[]>(initial.samples);
  const [error, action, pending] = useActionState(saveKoc, null);

  const payload: KocPayload = { koc, contract, payments: pays, commitments: commits, samples };
  const total = money(contract.fee) * (contract.fee_type === "monthly" ? months(contract.start_date, contract.end_date) : 1) * (1 + n(contract.vat_pct) / 100);
  const monthMin = commits
    .filter((c) => c.kind.startsWith("live") && c.per === "month")
    .reduce((t, c) => t + n(c.qty) * n(c.hours_per_session) * 60, 0);
  const allMin = monthMin * months(contract.start_date, contract.end_date);

  const upd = <T,>(list: T[], set: (v: T[]) => void, i: number, patch: Partial<T>) => set(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <form action={action} className="flex flex-wrap items-start gap-5">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
      <div className="flex min-w-0 flex-[999_1_620px] flex-col gap-4">
        <section className="card px-6 py-5">
          <h2 className="mb-4 text-base font-semibold">1. Thông tin KOC</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3.5">
            <label className="label">Tên hiển thị<input required className="field" value={koc.name} onChange={(e) => setKoc({ ...koc, name: e.target.value })} /></label>
            <label className="label">TikTok handle (để khớp dữ liệu TikTok Shop)<input className="field" placeholder="@username" value={koc.tiktok_handle} onChange={(e) => setKoc({ ...koc, tiktok_handle: e.target.value })} /></label>
            <label className="label">Phân loại
              <select className="field" value={koc.kind} onChange={(e) => setKoc({ ...koc, kind: e.target.value })}><option>KOC</option><option>KOL</option><option>Đại lý</option></select>
            </label>
            <label className="label">Người phụ trách<input className="field" value={koc.owner} onChange={(e) => setKoc({ ...koc, owner: e.target.value })} /></label>
            <label className="label">SĐT / Zalo<input className="field" value={koc.phone} onChange={(e) => setKoc({ ...koc, phone: e.target.value })} /></label>
            <label className="label">Thư mục hợp đồng &amp; mẫu<input className="field" value={koc.drive_url} onChange={(e) => setKoc({ ...koc, drive_url: e.target.value })} /></label>
          </div>
        </section>

        <section className="card px-6 py-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">2. Hợp đồng</h2>
            {contract.id && (
              <button type="button" className="btn min-h-9 text-[13px]" onClick={() => { setContract({ ...contract, id: undefined, start_date: contract.end_date, end_date: "" }); setPays([blankPay()]); }}>
                Gia hạn: tạo hợp đồng mới
              </button>
            )}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3.5">
            <label className="label">Ngày bắt đầu<input required type="date" className="field" value={contract.start_date} onChange={(e) => setContract({ ...contract, start_date: e.target.value })} /></label>
            <label className="label">Ngày kết thúc<input required type="date" className="field" value={contract.end_date} onChange={(e) => setContract({ ...contract, end_date: e.target.value })} /></label>
            <label className="label">Cách tính phí
              <select className="field" value={contract.fee_type} onChange={(e) => setContract({ ...contract, fee_type: e.target.value as "total" | "monthly" })}>
                <option value="total">Trọn gói cả hợp đồng</option><option value="monthly">Theo tháng</option>
              </select>
            </label>
            <label className="label">Phí (VNĐ, chưa VAT)<input className="field" inputMode="numeric" value={contract.fee} onChange={(e) => setContract({ ...contract, fee: e.target.value })} /></label>
            <label className="label">VAT (%)<input className="field" inputMode="decimal" value={contract.vat_pct} onChange={(e) => setContract({ ...contract, vat_pct: e.target.value })} /></label>
            <label className="label">Hoa hồng (% GMV)<input className="field" inputMode="decimal" value={contract.coms_pct} onChange={(e) => setContract({ ...contract, coms_pct: e.target.value })} /></label>
            <label className="label">Ads (% GMV)<input className="field" inputMode="decimal" value={contract.ads_pct} onChange={(e) => setContract({ ...contract, ads_pct: e.target.value })} /></label>
            <div className="label">Tổng gồm VAT<div className="flex min-h-10 items-center font-bold">{fmtVnd(total)}</div></div>
          </div>

          <h3 className="mb-2 mt-5 text-sm font-semibold">Các đợt thanh toán</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[13px]">
              <thead><tr className="text-left text-xs text-muted"><th className="py-1.5 pr-2 font-medium">Tên đợt</th><th className="px-2 font-medium">Ngày</th><th className="px-2 font-medium">Số tiền</th><th className="px-2 font-medium">Đã trả</th><th className="w-11" /></tr></thead>
              <tbody>
                {pays.map((p, i) => (
                  <tr key={i}>
                    <td className="py-1.5 pr-2"><input aria-label="Tên đợt" className="field" placeholder={`Đợt ${i + 1}`} value={p.label} onChange={(e) => upd(pays, setPays, i, { label: e.target.value })} /></td>
                    <td className="px-2"><input aria-label="Ngày thanh toán" type="date" className="field" value={p.pay_date} onChange={(e) => upd(pays, setPays, i, { pay_date: e.target.value })} /></td>
                    <td className="px-2"><input aria-label="Số tiền" inputMode="numeric" className="field" value={p.amount} onChange={(e) => upd(pays, setPays, i, { amount: e.target.value })} /></td>
                    <td className="px-2"><input aria-label="Đã trả" type="checkbox" className="h-5 w-5" checked={p.paid} onChange={(e) => upd(pays, setPays, i, { paid: e.target.checked })} /></td>
                    <td><button type="button" aria-label="Xoá đợt" className="h-10 w-10 cursor-pointer text-lg text-muted" onClick={() => setPays(pays.filter((_, j) => j !== i))}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn mt-2 min-h-10 border-dashed text-[13px]" onClick={() => setPays([...pays, blankPay()])}>+ Thêm đợt thanh toán</button>
        </section>

        <section className="card px-6 py-5">
          <h2 className="text-base font-semibold">3. Cam kết</h2>
          <p className="mb-3.5 mt-1 text-[13px] text-muted">Hệ thống so số phiên và giờ lấy từ TikTok Shop với các dòng này để tính % đạt.</p>
          <div className="flex flex-col gap-3">
            {commits.map((c, i) => (
              <div key={i} className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] items-end gap-3 rounded-lg border border-line p-3.5">
                <label className="label">Hạng mục
                  <select className="field" value={c.kind} onChange={(e) => upd(commits, setCommits, i, { kind: e.target.value as CommitKind })}>
                    {(Object.keys(COMMIT_LABEL) as CommitKind[]).map((k) => <option key={k} value={k}>{COMMIT_LABEL[k]}</option>)}
                  </select>
                </label>
                <label className="label">Số lượng<input className="field" inputMode="decimal" value={c.qty} onChange={(e) => upd(commits, setCommits, i, { qty: e.target.value })} /></label>
                <label className="label">Tính theo
                  <select className="field" value={c.per} onChange={(e) => upd(commits, setCommits, i, { per: e.target.value as "month" | "contract" })}><option value="month">mỗi tháng</option><option value="contract">cả hợp đồng</option></select>
                </label>
                {c.kind.startsWith("live") && (
                  <>
                    <label className="label">Giờ mỗi phiên<input className="field" inputMode="decimal" value={c.hours_per_session} onChange={(e) => upd(commits, setCommits, i, { hours_per_session: e.target.value })} /></label>
                    <label className="label">Khung giờ cố định<input className="field" placeholder="VD 13:00–14:00" value={c.slot} onChange={(e) => upd(commits, setCommits, i, { slot: e.target.value })} /></label>
                    <label className="label">Ngày nghỉ<input className="field" placeholder="VD Chủ nhật" value={c.days_off} onChange={(e) => upd(commits, setCommits, i, { days_off: e.target.value })} /></label>
                    <label className="flex min-h-10 items-center gap-2 text-[13px]"><input type="checkbox" checked={c.allow_merge} onChange={(e) => upd(commits, setCommits, i, { allow_merge: e.target.checked })} />Cho ghép giờ</label>
                  </>
                )}
                <label className="label">Ghi chú<input className="field" value={c.note} onChange={(e) => upd(commits, setCommits, i, { note: e.target.value })} /></label>
                <button type="button" className="min-h-10 cursor-pointer justify-self-start text-[13px] text-[#b91c1c]" onClick={() => setCommits(commits.filter((_, j) => j !== i))}>Xoá dòng</button>
              </div>
            ))}
          </div>
          <button type="button" className="btn mt-3 min-h-10 border-dashed text-[13px]" onClick={() => setCommits([...commits, blankCommit()])}>+ Thêm cam kết</button>
        </section>

        <section className="card px-6 py-5">
          <h2 className="mb-3.5 text-base font-semibold">4. Mẫu sản phẩm gửi KOC</h2>
          {!canEditSamples && <p className="mb-3 text-[13px] text-muted">Chỉ quản trị viên thêm, sửa, xoá mẫu. Đơn giá và chiết khấu sửa ở trang Mẫu sản phẩm.</p>}
          <fieldset disabled={!canEditSamples} className="min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-[13px]">
              <thead><tr className="text-left text-xs text-muted"><th className="py-1.5 pr-2 font-medium">Đợt</th><th className="px-2 font-medium">Sản phẩm</th><th className="w-20 px-2 font-medium">SL</th><th className="w-36 px-2 font-medium">Thu về</th><th className="w-40 px-2 font-medium">Hạn thu về</th><th className="w-11" /></tr></thead>
              <tbody>
                {samples.map((s, i) => (
                  <tr key={s.id ?? `n${i}`}>
                    <td className="py-1 pr-2"><input aria-label="Đợt" className="field" value={s.batch} onChange={(e) => upd(samples, setSamples, i, { batch: e.target.value })} /></td>
                    <td className="px-2"><input aria-label="Sản phẩm" className="field" value={s.name} onChange={(e) => upd(samples, setSamples, i, { name: e.target.value })} /></td>
                    <td className="px-2"><input aria-label="Số lượng" className="field" value={s.qty} onChange={(e) => upd(samples, setSamples, i, { qty: e.target.value })} /></td>
                    <td className="px-2">
                      <select aria-label="Thu về" className="field" value={s.must_return ? "1" : "0"} onChange={(e) => upd(samples, setSamples, i, { must_return: e.target.value === "1" })}>
                        <option value="1">Thu về</option><option value="0">Không thu về</option>
                      </select>
                    </td>
                    <td className="px-2"><input aria-label="Hạn thu về" type="date" className="field" value={s.due_date} onChange={(e) => upd(samples, setSamples, i, { due_date: e.target.value })} /></td>
                    <td><button type="button" aria-label="Xoá sản phẩm" className="h-10 w-10 cursor-pointer text-lg text-muted" onClick={() => setSamples(samples.filter((_, j) => j !== i))}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn mt-2 min-h-10 border-dashed text-[13px]" onClick={() => setSamples([...samples, { ...blankSample(), batch: samples.at(-1)?.batch ?? "" }])}>+ Thêm sản phẩm</button>
          </fieldset>
        </section>

        <section className="card px-6 py-5">
          <h2 className="mb-3.5 text-base font-semibold">5. Ghi chú tiến độ</h2>
          <label className="label">Ghi chú<textarea className="field min-h-20" value={koc.notes} onChange={(e) => setKoc({ ...koc, notes: e.target.value })} /></label>
        </section>

        {error && <p className="rounded-lg bg-[#fee2e2] p-3 text-[13px] text-[#7f1d1d]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" className="btn" onClick={() => history.back()}>Huỷ</button>
          <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu KOC"}</button>
        </div>
      </div>

      <aside className="card flex flex-[1_1_280px] flex-col gap-3.5 self-start px-5 py-4">
        <h2 className="text-[15px] font-semibold">Hệ thống tự tính</h2>
        <div><div className="text-xs text-muted">Giờ live cam kết mỗi tháng</div><div className="text-[22px] font-bold">{monthMin ? `${monthMin / 60}h` : "—"}</div></div>
        <div><div className="text-xs text-muted">Tổng giờ cả hợp đồng ({months(contract.start_date, contract.end_date)} tháng)</div><div className="text-[22px] font-bold">{allMin ? `${allMin / 60}h` : "—"}</div></div>
        <div><div className="text-xs text-muted">Chi phí / giờ live cam kết</div><div className="text-[22px] font-bold">{allMin && total ? `≈ ${fmtVnd(total / (allMin / 60))}đ` : "—"}</div></div>
        <p className="border-t border-[#eeeeea] pt-3 text-[13px] leading-relaxed text-[#3f4249]">
          Khi lưu, các phiên live trên TikTok Shop của handle này sẽ tự gắn vào KOC. Phiên ngoài thời hạn hợp đồng hiện ở mục Cần xử lý để bạn quyết định có tính hay không.
        </p>
      </aside>
    </form>
  );
}
