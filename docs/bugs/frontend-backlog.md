# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát đợt 2 (sau PR #53 / commit `6b295cc`):** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-25 (đã xử lý & verify **3/3 `P0`**, **11/11 `P1`**, **22/22 `P2`** và **12/13 `P3`**).  
> **Kiểm tra nền tảng:** `npm --prefix frontend install` sạch không cần `--legacy-peer-deps`; `npm --prefix frontend test -- --run` (**10/10 file, 19/19 test**), `npm --prefix frontend run build` (`tsc -b && vite build`) và `npm --prefix frontend run lint` (`eslint .`) đều **PASS**; `StatsPage.css` đã tách thành 9 file mô-đun tại `src/views/stats/styles/` với 0 selector lặp và đã kiểm tra trực tiếp trên trình duyệt.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất. |
| **`P1` (High)** | **0** | Đã xử lý hoàn tất. |
| **`P2` (Medium)** | **0** | Đã xử lý hoàn tất. |
| **`P3` (Low)** | **1** | Rà soát tùy chọn các endpoint backend chưa được client web gọi (`POST /reviews/game-session`, `GET /words/:id`). |

---

## Dọn dẹp Backend API dư thừa phía Client (tùy chọn)

- [ ] **`P3` `[API/Mapping]` Endpoint chưa dùng ở client:** Backend còn `POST /reviews/game-session` (`MatchGame` đang dùng `POST /games/session`) và `GET /words/:id` chưa được frontend gọi; cân nhắc giữ cho mobile/API public hoặc gỡ bỏ sau khi chốt scope.
