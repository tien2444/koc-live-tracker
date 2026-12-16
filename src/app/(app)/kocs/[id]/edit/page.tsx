import Link from "next/link";
import { notFound } from "next/navigation";
import { KocForm } from "@/components/koc-form";
import { requireMember } from "@/lib/data";
import type { Contract, Koc, Sample } from "@/lib/types";
import { toPayload } from "../../payload";

export default async function EditKoc({ params }: PageProps<"/kocs/[id]/edit">) {
  const { id } = await params;
  const { supabase, isAdmin } = await requireMember();
  const [k, c, s] = await Promise.all([
    supabase.from("koc_kocs").select("*").eq("id", id).maybeSingle(),
    supabase.from("koc_contracts").select("*, koc_payments(*), koc_commitments(*)").eq("koc_id", id).order("start_date", { ascending: false }).limit(1),
    supabase.from("koc_samples").select("*").eq("koc_id", id).order("batch"),
  ]);
  if (!k.data) notFound();
  const koc = k.data as Koc;
  return (
    <>
      <header>
        <Link href={`/kocs/${id}`} className="text-[13px] text-[#1d4ed8]">← {koc.name}</Link>
        <h1 className="mt-1.5 text-[26px] font-bold">{koc.name} · hồ sơ &amp; hợp đồng</h1>
      </header>
      <KocForm initial={toPayload(koc, ((c.data ?? [])[0] as Contract) ?? null, (s.data ?? []) as Sample[])} canEditSamples={isAdmin} />
    </>
  );
}
