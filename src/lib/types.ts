export type CommitKind = "live_exclusive" | "live_dealer" | "video" | "post" | "event";
export type SessionType = "exclusive" | "dealer" | "normal" | "unknown";

export interface Koc {
  id: string;
  name: string;
  tiktok_handle: string | null;
  kind: string;
  owner: string | null;
  phone: string | null;
  drive_url: string | null;
  notes: string | null;
}

export interface Payment {
  id: string;
  contract_id: string;
  label: string | null;
  pay_date: string | null;
  amount: number;
  paid: boolean;
}

export interface Commitment {
  id: string;
  contract_id: string;
  kind: CommitKind;
  qty: number;
  per: "month" | "contract";
  hours_per_session: number | null;
  slot: string | null;
  days_off: string | null;
  allow_merge: boolean;
  note: string | null;
}

export interface Contract {
  id: string;
  koc_id: string;
  start_date: string;
  end_date: string;
  fee_type: "total" | "monthly";
  fee: number;
  vat_pct: number;
  coms_pct: number;
  ads_pct: number;
  koc_payments?: Payment[];
  koc_commitments?: Commitment[];
}

export interface Session {
  id: string;
  koc_id: string | null;
  tiktok_live_id: string | null;
  username: string | null;
  started_at: string;
  ended_at: string;
  cart_minutes: number | null;
  products_added: number | null;
  gmv: number | null;
  currency: string | null;
  viewers: number | null;
  session_type: SessionType;
  counted: boolean;
  source: "api" | "manual" | "watch";
  live_now?: boolean;
  brand_match?: "a2_title" | "none" | null;
  watch_checks?: number;
  watch_cart_checks?: number;
  proof_url: string | null;
  note: string | null;
}

export interface Sample {
  id: string;
  koc_id: string;
  batch: string | null;
  name: string;
  qty: number;
  must_return: boolean;
  due_date: string | null;
  unit_price: number | null;
  discount_pct: number;
  returned_qty: number | null;
  returned_at: string | null;
}

export interface ContentItem {
  id: string;
  koc_id: string;
  kind: string;
  url: string;
  posted_at: string | null;
  note: string | null;
}

export interface Settings {
  cart_rule: "session" | "manual_first";
  min_cart_ratio: number;
  min_session_minutes: number;
  merge_same_day: boolean;
  exclude_outside_contract: boolean;
}

export const COMMIT_LABEL: Record<CommitKind, string> = {
  live_exclusive: "Live độc quyền",
  live_dealer: "Live với đại lý",
  video: "Video",
  post: "Bài post",
  event: "Hỗ trợ sự kiện",
};

export const SESSION_LABEL: Record<SessionType, string> = {
  exclusive: "Độc quyền",
  dealer: "Với đại lý",
  normal: "Thường",
  unknown: "Chưa phân loại",
};
