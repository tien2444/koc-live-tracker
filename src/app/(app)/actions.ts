"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AUTH_ON, requireAdmin, requireMember } from "@/lib/data";
import { normHandle } from "@/lib/format";
import { checkLive } from "@/lib/live";
import { catalogPrice } from "@/lib/samples";
import type { CommitKind, SessionType } from "@/lib/types";

const money = (v: unknown) => Number(String(v ?? "").replace(/[^\d-]/g, "")) || 0;
const num = (v: unknown) => {
  const n = parseFloat(String(v ?? "").replace("%", "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const text = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s || null;
};

export interface KocPayload {
  koc: { id?: string; name: string; tiktok_handle: string; kind: string; owner: string; phone: string; drive_url: string; notes: string };
  contract: { id?: string; start_date: string; end_date: string; fee_type: "total" | "monthly"; fee: string; vat_pct: string; coms_pct: string; ads_pct: string };
  payments: { label: string; pay_date: string; amount: string; paid: boolean }[];
  commitments: { kind: CommitKind; qty: string; per: "month" | "contract"; hours_per_session: string; slot: string; days_off: string; allow_merge: boolean; note: string }[];
  samples: { id?: string; batch: string; name: string; qty: string; must_return: boolean; due_date: string }[];
}

export async function saveKoc(_prev: string | null, form: FormData): Promise<string | null> {
  const { supabase, isAdmin } = await requireMember();
  const p = JSON.parse(String(form.get("payload"))) as KocPayload;
  if (!p.koc.name.trim()) return "Cần nhập tên KOC.";
  if (!p.contract.start_date || !p.contract.end_date) return "Cần nhập ngày bắt đầu và kết thúc hợp đồng.";
  if (p.contract.end_date < p.contract.start_date) return "Ngày kết thúc hợp đồng đang sớm hơn ngày bắt đầu.";

  const handle = normHandle(p.koc.tiktok_handle);
  const kocRow = {
    name: p.koc.name.trim(),
    tiktok_handle: handle,
    kind: p.koc.kind || "KOC",
    owner: text(p.koc.owner),
    phone: text(p.koc.phone),
    drive_url: text(p.koc.drive_url),
    notes: text(p.koc.notes),
  };
  const k = p.koc.id
    ? await supabase.from("koc_kocs").update(kocRow).eq("id", p.koc.id).select("id").single()
    : await supabase.from("koc_kocs").insert(kocRow).select("id").single();
  if (k.error) return k.error.code === "23505" ? "TikTok handle này đã gắn với KOC khác." : k.error.message;
  const kocId = k.data.id as string;

  const cRow = {
    koc_id: kocId,
    start_date: p.contract.start_date,
    end_date: p.contract.end_date,
    fee_type: p.contract.fee_type,
    fee: money(p.contract.fee),
    vat_pct: num(p.contract.vat_pct) ?? 0,
    coms_pct: num(p.contract.coms_pct) ?? 0,
    ads_pct: num(p.contract.ads_pct) ?? 0,
  };
  const c = p.contract.id
    ? await supabase.from("koc_contracts").update(cRow).eq("id", p.contract.id).select("id").single()
    : await supabase.from("koc_contracts").insert(cRow).select("id").single();
  if (c.error) return c.error.message;
  const contractId = c.data.id as string;

  await supabase.from("koc_payments").delete().eq("contract_id", contractId);
  const pays = p.payments
    .filter((x) => money(x.amount) > 0)
    .map((x, i) => ({ contract_id: contractId, label: text(x.label) ?? `Đợt ${i + 1}`, pay_date: x.pay_date || null, amount: money(x.amount), paid: x.paid }));
  if (pays.length) {
    const r = await supabase.from("koc_payments").insert(pays);
    if (r.error) return r.error.message;
  }

  await supabase.from("koc_commitments").delete().eq("contract_id", contractId);
  const commits = p.commitments.map((x) => ({
    contract_id: contractId,
    kind: x.kind,
    qty: num(x.qty) ?? 0,
    per: x.per,
    hours_per_session: num(x.hours_per_session),
    slot: text(x.slot),
    days_off: text(x.days_off),
    allow_merge: x.allow_merge,
    note: text(x.note),
  }));
  if (commits.length) {
    const r = await supabase.from("koc_commitments").insert(commits);
    if (r.error) return r.error.message;
  }

  // Samples carry cost, so only admins change them (the database refuses members too).
  if (isAdmin) {
    const keep = p.samples.filter((x) => x.id).map((x) => x.id!);
    let del = supabase.from("koc_samples").delete().eq("koc_id", kocId);
    if (keep.length) del = del.not("id", "in", `(${keep.join(",")})`);
    await del;
    for (const x of p.samples.filter((s) => s.name.trim())) {
      const row = { koc_id: kocId, batch: text(x.batch), name: x.name.trim(), qty: num(x.qty) ?? 1, must_return: x.must_return, due_date: x.due_date || null };
      const r = x.id
        ? await supabase.from("koc_samples").update(row).eq("id", x.id)
        : await supabase.from("koc_samples").insert({ ...row, unit_price: catalogPrice(row.name) });
      if (r.error) return r.error.message;
    }
  }

  if (handle) {
    await supabase.from("koc_tiktok_accounts").upsert({ username: handle, koc_id: kocId, ignored: false }, { onConflict: "username" });
    await supabase.from("koc_sessions").update({ koc_id: kocId }).eq("username", handle).is("koc_id", null);
  }

  revalidatePath("/", "layout");
  redirect(`/kocs/${kocId}`);
}

export async function addManualSession(_prev: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const date = String(form.get("date") ?? "");
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  if (!form.get("koc_id") || !date || !start || !end) return "Cần chọn KOC, ngày, giờ bắt đầu và kết thúc.";
  const started = new Date(`${date}T${start}:00+07:00`);
  let ended = new Date(`${date}T${end}:00+07:00`);
  if (ended <= started) ended = new Date(ended.getTime() + 86400000); // past midnight
  const cart = num(form.get("cart_minutes"));
  const r = await supabase.from("koc_sessions").insert({
    koc_id: String(form.get("koc_id")),
    started_at: started.toISOString(),
    ended_at: ended.toISOString(),
    cart_minutes: cart == null ? null : Math.round(cart),
    session_type: String(form.get("session_type") ?? "exclusive") as SessionType,
    source: "manual",
    proof_url: text(form.get("proof_url")),
    note: text(form.get("note")),
    counted: true,
  });
  if (r.error) return r.error.message;
  revalidatePath("/", "layout");
  return "ok";
}

export async function updateSession(id: string, patch: { session_type?: SessionType; counted?: boolean; cart_minutes?: number | null }) {
  const { supabase } = await requireMember();
  await supabase.from("koc_sessions").update(patch).eq("id", id);
  revalidatePath("/", "layout");
}

export async function deleteManualSession(id: string) {
  const { supabase } = await requireMember();
  await supabase.from("koc_sessions").delete().eq("id", id).in("source", ["manual", "watch"]);
  revalidatePath("/", "layout");
}

export async function markSampleReturned(id: string, returnedQty: number | null) {
  const { supabase } = await requireMember();
  if (returnedQty != null && !(returnedQty >= 0)) return;
  if (AUTH_ON) {
    // Members may not write koc_samples directly; this function only sets the returned fields.
    await supabase.rpc("koc_mark_sample_returned", { sample_id: id, new_qty: returnedQty });
  } else {
    await supabase
      .from("koc_samples")
      .update({ returned_qty: returnedQty, returned_at: returnedQty == null ? null : new Date().toISOString().slice(0, 10) })
      .eq("id", id);
  }
  revalidatePath("/samples");
  revalidatePath("/");
}

const price = (v: unknown) => (String(v ?? "").trim() ? Math.max(0, money(v)) : null);
const pctOf = (v: unknown) => Math.min(100, Math.max(0, num(v) ?? 0));

/** Admins: one sample line, either a new batch or a line added to an existing one. */
export async function addSample(_prev: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const kocId = text(form.get("koc_id"));
  const name = text(form.get("name"));
  const qty = num(form.get("qty"));
  if (!kocId || !name) return "Cần chọn KOC và sản phẩm.";
  if (qty == null || qty <= 0) return "Số lượng gửi phải lớn hơn 0.";
  const { error } = await supabase.from("koc_samples").insert({
    koc_id: kocId,
    batch: text(form.get("batch")),
    name: name.slice(0, 200),
    qty,
    must_return: form.get("must_return") === "on" || form.get("must_return") === "1",
    due_date: text(form.get("due_date")),
    unit_price: price(form.get("unit_price")) ?? catalogPrice(name),
    discount_pct: pctOf(form.get("discount_pct")),
  });
  if (error) return error.message;
  revalidatePath("/samples");
  revalidatePath("/");
  return null;
}

export async function updateSample(id: string, patch: { name?: string; qty?: string; unit_price?: string; discount_pct?: string }) {
  const { supabase } = await requireAdmin();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (!name) throw new Error("Tên sản phẩm không được để trống.");
    row.name = name.slice(0, 200);
  }
  if (patch.qty !== undefined) {
    const q = num(patch.qty);
    if (q == null || q < 0) throw new Error("Số lượng không hợp lệ.");
    row.qty = q;
  }
  if (patch.unit_price !== undefined) row.unit_price = price(patch.unit_price);
  if (patch.discount_pct !== undefined) row.discount_pct = pctOf(patch.discount_pct);
  const { error } = await supabase.from("koc_samples").update(row).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/samples");
  revalidatePath("/");
}

export async function deleteSample(id: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("koc_samples").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/samples");
  revalidatePath("/");
}

export async function deleteSampleBatch(kocId: string, batch: string | null) {
  const { supabase } = await requireAdmin();
  const q = supabase.from("koc_samples").delete().eq("koc_id", kocId);
  const { error } = await (batch ? q.eq("batch", batch) : q.is("batch", null));
  if (error) throw new Error(error.message);
  revalidatePath("/samples");
  revalidatePath("/");
}

export async function addContent(_prev: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const url = text(form.get("url"));
  if (!form.get("koc_id") || !url) return "Cần chọn KOC và dán link.";
  const r = await supabase.from("koc_content").insert({
    koc_id: String(form.get("koc_id")),
    kind: String(form.get("kind") ?? "video"),
    url,
    posted_at: text(form.get("posted_at")) ?? new Date().toISOString().slice(0, 10),
    note: text(form.get("note")),
  });
  if (r.error) return r.error.message;
  revalidatePath("/content");
  return "ok";
}

export async function deleteContent(id: string) {
  const { supabase } = await requireMember();
  await supabase.from("koc_content").delete().eq("id", id);
  revalidatePath("/content");
}

export async function saveSettings(form: FormData) {
  const { supabase } = await requireMember();
  await supabase.from("koc_settings").upsert({
    id: 1,
    cart_rule: form.get("cart_rule") === "manual_first" ? "manual_first" : "session",
    min_cart_ratio: (num(form.get("min_cart_ratio")) ?? 70) / 100,
    min_session_minutes: num(form.get("min_session_minutes")) ?? 10,
    merge_same_day: form.get("merge_same_day") === "on",
    exclude_outside_contract: form.get("exclude_outside_contract") === "on",
  });
  revalidatePath("/", "layout");
}

export async function mapAccount(username: string, value: string) {
  const { supabase } = await requireMember();
  const ignored = value === "skip";
  const kocId = ignored || !value ? null : value;
  await supabase.from("koc_tiktok_accounts").update({ koc_id: kocId, ignored }).eq("username", username);
  await supabase.from("koc_sessions").update({ koc_id: kocId }).eq("username", username);
  revalidatePath("/", "layout");
}

export async function addMember(_prev: string | null, form: FormData): Promise<string | null> {
  const { supabase, me } = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = form.get("role") === "admin" ? "admin" : "member";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Email không hợp lệ.";
  const { error } = await supabase.from("koc_members").upsert({ email, role, invited_by: me.email || null }, { onConflict: "email" });
  if (error) return `Không thêm được: ${error.message}`;
  revalidatePath("/members");
  return null;
}

/** Admins only; nobody can lock the team out by removing or demoting the last admin, or themselves. */
async function guardChange(email: string, nextRole: "admin" | "member" | null) {
  const ctx = await requireAdmin();
  if (ctx.me.email && email === ctx.me.email) throw new Error("Không tự đổi quyền hoặc tự gỡ chính mình.");
  if (nextRole !== "admin") {
    const { data } = await ctx.supabase.from("koc_members").select("email").eq("role", "admin");
    const others = (data ?? []).filter((r) => r.email !== email);
    if (!others.length) throw new Error("Cần ít nhất một quản trị viên.");
  }
  return ctx;
}

export async function setMemberRole(email: string, role: "admin" | "member") {
  const { supabase } = await guardChange(email, role);
  await supabase.from("koc_members").update({ role }).eq("email", email);
  revalidatePath("/members");
}

export async function removeMember(email: string) {
  const { supabase } = await guardChange(email, null);
  await supabase.from("koc_members").delete().eq("email", email);
  revalidatePath("/members");
}

/** TikTok ID for live tracking, checked against TikTok before saving. */
export async function setKocHandle(id: string, _prev: string | null, form: FormData): Promise<string | null> {
  const { supabase } = await requireMember();
  const handle = normHandle(String(form.get("handle") ?? ""));
  if (!handle) return "TikTok ID không hợp lệ. Nhập @id hoặc dán link kênh.";
  const s = await checkLive(handle);
  if (s.error === "not_found") return `Không tìm thấy kênh @${handle} trên TikTok.`;
  const { error } = await supabase.from("koc_kocs").update({ tiktok_handle: handle }).eq("id", id);
  if (error) return error.code === "23505" ? `@${handle} đã gán cho KOC khác.` : error.message;
  revalidatePath("/", "layout");
  return null;
}
