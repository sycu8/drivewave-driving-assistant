# DriveWave — Kịch bản kiểm thử toàn bộ tính năng

**Môi trường:** https://drivewave.sycu-lee.workers.dev  
**Tài khoản demo:** `taixe@gmail.com` / `12345678` · Admin: `admin@gmail.com` / `12345678`

## 1. Hệ thống & API

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| S1 | Health | `GET /api/health` | `{ ok: true, environment: "production" }` |
| S2 | Readiness | `GET /api/readiness` | DB/KV reachable |
| S3 | SPA | Mở `/`, `/drive` (chưa login) | Redirect login hoặc loading |

## 2. Xác thực (Auth)

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| A1 | Đăng nhập sai | Email/password sai | Thông báo lỗi tiếng Việt |
| A2 | Đăng nhập demo | Quick login Tài xế | Vào `/drive` hoặc `/onboarding` |
| A3 | Đăng ký | Tạo tài khoản mới, mật khẩu < 8 ký tự | Bị chặn |
| A4 | Đăng ký hợp lệ | Email mới, mật khẩu ≥ 8, xác nhận khớp | Vào onboarding |
| A5 | Đăng xuất | Cài đặt → Đăng xuất | Về trang login, `/api/me` 401 |
| A6 | Phiên token | Login → reload trang | Vẫn đăng nhập (cookie/token) |

## 3. Onboarding

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| O1 | Bước 1 | Chọn loại tài xế → Tiếp tục | Sang bước 2 |
| O2 | Định vị bước 2 | Cho phép GPS | Thành phố tự điền |
| O3 | Từ chối GPS | Deny location | Nhập tay được, thông báo rõ |
| O4 | Giọng đọc | Chọn VI/EN, Nghe thử | TTS phát mẫu |
| O5 | Chủ đề | Chọn ≥1 chủ đề → Hoàn tất | Vào `/drive`, không quay lại onboarding |
| O6 | Bảo vệ route | User chưa onboarding vào `/drive` | Redirect `/onboarding` |

## 4. Chuẩn bị lái xe (Drive Setup)

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| D1 | Auto GPS | Vào `/drive` lần đầu | Hỏi quyền, điền city |
| D2 | Phiên đang chạy | Có active session | Banner "Tiếp tục nghe" |
| D3 | Bắt đầu phiên | Chọn mood, duration, Bắt đầu | Vào player có feed |
| D4 | City trống | Xóa city, bắt đầu | Fallback TP.HCM hoặc báo lỗi |
| D5 | Phiên mới | Bắt đầu khi đang có phiên cũ | Phiên cũ kết thúc, phiên mới tạo |

## 5. Player & TTS

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| P1 | Phát segment | Segment intro/content | TTS hoặc audio phát |
| P2 | Giọng Việt | Chế độ browser | speechSynthesis, không dùng AI |
| P3 | Giọng AI | Chế độ AI | Server/R2 TTS, không fallback browser |
| P4 | Tạm dừng / tiếp tục | Nút play/pause | Dừng và resume đúng |
| P5 | Skip | Nút bỏ qua | Segment tiếp, event `skip` |
| P6 | Hết segment | Nghe hết tự nhiên | Event `complete`, sang segment sau |
| P7 | Lưu | Nút bookmark | "Đã lưu", xuất hiện trong Lịch sử |
| P8 | Hết playlist | Nghe đến segment cuối | Tạo kịch bản mới, không lặp y hệt |
| P9 | Reload player | F5 trên `/player/:id` | Feed load lại, intro/weather/traffic có text |
| P10 | Feed rỗng | Session không hợp lệ | Màn hình lỗi + link về `/drive` |
| P11 | Thoát | Link Thoát | Dừng audio, về drive |

## 6. Lệnh giọng nói

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| V1 | skip | Gõ "skip" | Bỏ qua segment |
| V2 | lưu | Gõ "lưu" | Lưu nội dung |
| V3 | kết thúc | Gõ "kết thúc" | Kết thúc phiên, về drive |
| V4 | Lỗi mạng | API lỗi | Thông báo, không crash |

## 7. Lịch sử & Cài đặt

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| H1 | Lịch sử | Tab Lịch sử | Saved + events hiển thị |
| H2 | Lỗi API | (mô phỏng offline) | Thông báo lỗi |
| PR1 | Đổi city/giọng/chủ đề | Lưu | Profile cập nhật |
| PR2 | Định vị | Dùng vị trí hiện tại | City cập nhật |

## 8. Premium & Entitlements

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| M1 | Free limits | Slider duration | Max 60 phút (free) |
| M2 | Upgrade | Nâng cấp (nếu bật demo) | Premium, không ads |
| M3 | Downgrade | Hạ cấp | Về free |

## 9. Admin (admin@gmail.com)

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| AD1 | Truy cập | `/admin` user thường | 403 / redirect |
| AD2 | Content list | Admin login | Danh sách content |
| AD3 | Publish | Publish draft | Status published |

## 10. Pháp lý & Khác

| ID | Mục | Các bước | Kết quả mong đợi |
|----|-----|----------|------------------|
| L1 | Privacy / Terms | Link từ cài đặt | Trang hiển thị |

---

## Test tự động (CI/local)

```bash
npm run typecheck -w worker
npm run typecheck -w web
npm test -w worker
npm run build -w web
```

**Phạm vi unit test hiện tại:** feed engine, ranking, location normalize, auth roles, validation, production feed rules.

---

## Checklist regression sau mỗi deploy

- [ ] `/api/health` OK
- [ ] Login demo tài xế
- [ ] Bắt đầu phiên → player phát
- [ ] Skip + hết playlist → feed mới
- [ ] Reload player → không mất segment text
- [ ] Lịch sử load được
