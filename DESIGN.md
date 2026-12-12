# DESIGN – BusTicket

Hệ thống thiết kế dùng chung cho toàn bộ giao diện (khách, nhân viên, quản trị).

## Màu sắc (`src/public/css/design-tokens.css`)
| Token | Giá trị | Dùng cho |
|---|---|---|
| `--color-primary` | `#12305A` | Tiêu đề, sidebar admin, hero |
| `--color-primary-600` | `#1D4E89` | Gradient hero, link |
| `--color-action` | `#2563EB` | Nút chính, liên kết, trạng thái đang chọn |
| `--color-accent` | `#EA580C` | Nhấn mạnh (giá, nút phụ) |
| `--color-bg` / `--color-surface` | `#F5F7FA` / `#FFF` | Nền trang / thẻ |
| success / warning / danger / info | xanh lá / cam / đỏ / xanh dương | Huy hiệu trạng thái |

## Kiểu chữ
Be Vietnam Pro (tự host qua `@fontsource`, phục vụ tại `/vendor/fonts`, khai báo ở `css/fonts.css`). Cỡ chữ cơ bản 16px.

## Thành phần
- Bố cục: `layouts/main` (khách), `auth`, `staff`, `admin` (sidebar + topbar), `static` (Tailwind: Giới thiệu, Liên hệ, FAQ, Chính sách).
- Partials: `header`, `footer`, `head`, `scripts`, `admin-nav`, `flash`, `pagination`, `modal-confirm`, `chat-widget`, `empty-state`.
- Bootstrap 5 + `bootstrap-theme.css` (ghi đè nút, form, bảng, thẻ theo token); trang tĩnh dùng Tailwind (`npm run build:css`).
- Huy hiệu trạng thái: `.status-badge.status-{success|warning|danger|info|neutral}`.
- Bán responsive: sidebar admin thu gọn dưới 992px, bộ lọc tìm chuyến thu gọn trên di động.

## Quy ước
- Giờ hiển thị theo múi giờ Việt Nam (UTC+7); tiền tệ định dạng `vi-VN`.
- Mọi biểu mẫu POST gửi kèm `_csrf`; `fetch` tự gắn header `X-CSRF-Token` (partials/scripts).
- Có `skip-link`, nhãn `aria-*` cho điều hướng, focus rõ ràng.
