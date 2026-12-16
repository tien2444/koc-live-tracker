# KOC Live Tracker

Theo dõi giờ live và giờ gắn giỏ của KOC/KOL TikTok so với cam kết hợp đồng. Next.js 16 + Supabase, dữ liệu phiên live lấy từ TikTok Shop Partner API.

## Dữ liệu

- Supabase project **creative-skill-hub** (dùng chung). Mọi bảng, hàm, view đều có tiền tố `koc_`.
- SQL ở `supabase/migrations/`: `0001_koc_init.sql` tạo bảng + RLS, `0002_seed_from_sheet.sql` nhập 4 KOC từ sheet "Chi phí koc". Chạy trong Supabase SQL Editor (đã chạy 06/12/2026).

## Mẫu sản phẩm và chi phí mẫu

- Đơn giá theo giá check out niêm yết (+VAT) của bảng giá TMĐT từ 01/08/2026, nằm ở `src/lib/samples.ts`. Bảng giá mới thì sửa ở đó.
- Mỗi dòng mẫu có đơn giá và chiết khấu %; chi phí mẫu = số lượng × đơn giá × (1 − CK%). Trang Mẫu sản phẩm cộng theo đợt và tổng.
- Chỉ quản trị viên thêm, sửa, xoá mẫu (trên trang Mẫu sản phẩm và mục 4 hồ sơ KOC). Thành viên xem và tick đã nhận lại.
- Cần chạy `supabase/migrations/0007_koc_sample_cost.sql` trong Supabase SQL Editor **trước khi** deploy bản này. Dòng mẫu cũ chưa có đơn giá: quản trị viên nhập ở trang Mẫu sản phẩm.
- Test tính chi phí: `node --test src/lib/samples.test.ts`.

## Quản trị viên

Một trong hai cách (thay email bằng email Google bạn dùng để đăng nhập):

1. Vercel: `vercel env add KOC_ADMIN_EMAILS production` với email đó, deploy lại, rồi đăng xuất và đăng nhập lại.
2. Supabase SQL Editor: `insert into koc_members (email, role) values ('ten@congty.com', 'admin') on conflict (email) do update set role = 'admin';`

Quản trị viên mời, đổi quyền và gỡ thành viên ở trang Thành viên.

## Deploy

- Vercel project **koc-live-tracker** (team ab), link https://koc-live-tracker.vercel.app. Deploy: `vercel deploy --prod` trong thư mục này.
- Chưa bật Google: cả web hỏi mật khẩu chung (`BASIC_AUTH_PASSWORD`, tên đăng nhập gõ gì cũng được).
- Redirect URL cho app TikTok: `https://koc-live-tracker.vercel.app/api/tiktok/callback`.
- Thêm hoặc đổi biến môi trường: `vercel env add <TÊN> production`, rồi deploy lại.

## Chạy trên máy

```bash
npm install
npm run dev
```

`.env.local` cần:

| Biến | Ý nghĩa |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Server đọc/ghi khi chưa bật đăng nhập Google, lưu token TikTok, đồng bộ |
| `AUTH_MODE` | Để trống: không đăng nhập. `google`: bật đăng nhập Google qua Supabase Auth |
| `BASIC_AUTH_PASSWORD` | Khi chưa bật Google: đặt mật khẩu chung cho cả web (nên đặt khi deploy) |
| `KOC_ADMIN_EMAILS` | Email tự thành admin khi đăng nhập Google lần đầu (phân cách dấu phẩy) |
| `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET` | App trên TikTok Shop Partner Center |
| `TIKTOK_AUTHORIZE_URL` | Link cấp quyền shop của app (trang app trên Partner Center) |
| `TIKTOK_ACCOUNT_TYPE` | `ALL` (mặc định) hoặc `AFFILIATE_ACCOUNTS` |
| `CRON_SECRET` | Khoá cho `/api/cron/sync` |

## TikTok Shop

1. Partner Center (partner.tiktokshop.com) → tạo app, xin scope **TikTok Shop Analytics** (`data.shop_analytics.public.read`).
2. Redirect URL của app: `https://<domain>/api/tiktok/callback`.
3. Điền key/secret/authorize URL vào env, mở trang **Kết nối TikTok Shop** → **Cấp quyền shop** (chủ shop đăng nhập và đồng ý).
4. Đồng bộ: nút **Đồng bộ ngay**, và Vercel Cron 06:00 giờ VN (`vercel.json`) kéo 7 ngày gần nhất.

API dùng: `GET /analytics/202509/shop_lives/performance` (giờ bắt đầu/kết thúc, `products_added`, GMV). API không trả số phút ghim giỏ của KOC affiliate, nên giờ gắn giỏ = cả phiên khi có sản phẩm của shop trong giỏ, trừ khi nhập số phút tay ở trang Phiên live.

## Bật đăng nhập Google sau

1. Google Cloud Console → OAuth client (Web), redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Supabase → Authentication → Providers → Google: dán Client ID/Secret. URL Configuration: thêm `https://<domain>/auth/callback` và `http://127.0.0.1:3030/auth/callback`.
3. Env: `AUTH_MODE=google`, `KOC_ADMIN_EMAILS=<email của bạn>`.
