import Link from "next/link";
import { KocForm } from "@/components/koc-form";
import { requireMember } from "@/lib/data";
import { emptyPayload } from "../payload";

export default async function NewKoc() {
  const { isAdmin } = await requireMember();
  return (
    <>
      <header>
        <Link href="/kocs" className="text-[13px] text-[#1d4ed8]">← Danh sách KOC</Link>
        <h1 className="mt-1.5 text-[26px] font-bold">Thêm KOC</h1>
      </header>
      <KocForm initial={emptyPayload()} canEditSamples={isAdmin} />
    </>
  );
}
