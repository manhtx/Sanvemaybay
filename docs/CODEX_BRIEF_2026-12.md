# Farely — Đánh giá & kế hoạch nâng cấp (03/12/2026)

> Tài liệu này vừa là báo cáo đánh giá, vừa là brief để giao cho Codex.
> Mọi số liệu bên dưới đo trực tiếp trên production / GitHub Actions ngày 03/12/2026.

---

## 0. Prompt dán cho Codex

```
Đọc docs/CODEX_BRIEF_2026-12.md và thực hiện lần lượt Phase 1 → Phase 4.
Quy tắc:
- KHÔNG chạy "goal ai loop", KHÔNG tạo thêm file trong .flycheap/ hay docs/ ngoài việc cập nhật brief này.
- Mỗi Phase là 1 PR riêng, branch codex/phase-N-<tên>. Mỗi PR phải pass:
  npm run check && npm run check:functions && npm run test:functions && npm run test:e2e && git diff --check
- Mỗi thay đổi logic dữ liệu phải có unit test với dữ liệu thật đã ghi trong mục 2.2 (ca CXR-BKK 93.6%).
- Không đổi RLS, không xoá migration cũ, không db reset/push. Migration mới chỉ thêm.
- Những việc đánh dấu [CHỦ DỰ ÁN] thì không tự làm, chỉ ghi lại hướng dẫn trong PR.
- Cuối mỗi PR, cập nhật bảng "Tiến độ" ở cuối file này.
```

---

## 1. Tóm tắt đánh giá

| Vấn đề bạn thấy | Nguyên nhân gốc (đã xác minh) | Mức |
|---|---|---|
| Mail "Run failed: FlyCheap production smoke" liên tục | (a) **Web `farely.manhtx.com` đang chết**: DNS trỏ về `112.213.91.61` (không phải Vercel), HTTPS timeout, HTTP 403. (b) Lần smoke pass cuối là **08/10/2026** — gần 2 tháng đỏ liên tục, workflow gửi mail mỗi lần chạy. | P0 |
| Dữ liệu "chưa chuẩn" | Baseline đang là **median của các hành trình khác cùng ngày trong cùng 1 lần quét**, không phải giá lịch sử. Hành trình rẻ nhất luôn trông như "giảm 60–93%". Ví dụ thật: CXR→BKK 6.159.955đ vs baseline 96.590.110đ → "giảm 93,6%". Ngoài ra fare 7 ngày tuổi vẫn hiện, và **0 deal "nóng" được publish** (feed-snapshot `healthy_empty`). | P0 |
| Web chưa đẹp | Bản redesign "Airbnb" có **điểm sao ★4.73 bịa** (tính từ deal score) và nhãn "Khách yêu thích" — sai bản chất, vi phạm nguyên tắc "data truth". Mọi thẻ dùng **cùng 1 ảnh bãi biển Unsplash**. Trang `/deals` dùng font monospace + card khác hẳn trang chủ → 2 ngôn ngữ thiết kế. | P1 |
| Giá trị người dùng thấp | Chỉ ~20 tuyến/lần, mỗi tuyến 4 cặp ngày cố định (+14/+44/+74/+104 ngày, đi 4 ngày); không có tuyến nội địa (nhu cầu lớn nhất VN, nhất là Tết 2027); tìm kiếm trực tiếp trả 503; link đặt vé chỉ là link Google Flights chung chung. | P1 |
| (không nêu nhưng quan trọng) | `docs/` + `.flycheap/` = **~52.000 dòng**, nhiều hơn toàn bộ code sản phẩm `src/` (~35.000). Từ 01/10, phần lớn commit là `perf(domain)` micro-benchmark và "convergence/certification" trong khi production down. Edge functions chưa deploy lại từ **07/10** (runtime vẫn chạy `f08b4b4`). | P0 (quy trình) |

**Kết luận thẳng:** nền kỹ thuật (Supabase, RLS, test, pipeline) khá tốt, nhưng dự án đang tối ưu "giấy chứng nhận" thay vì sản phẩm. Thứ tự đúng: **(1) làm web sống lại + dừng spam mail → (2) sửa logic giá để con số trung thực → (3) dọn UI → (4) thêm tính năng người dùng thật sự cần.**

---

## 2. Bằng chứng chi tiết

### 2.1 Production smoke (run 46979616321, 02/12/2026)

| Bước | Kết quả |
|---|---|
| feed-snapshot | pass nhưng `status=healthy_empty deals=0 routes=0` |
| flight-search HAN-BKK | HTTP 503 (chấp nhận được theo script, nhưng nghĩa là search không hoạt động) |
| Web security/static (`PUBLIC_SITE_URL`) | **FAIL** — `curl: (28) Connection timed out` |
| Observed-fare freshness + release identity | **FAIL** — cùng lỗi timeout tới `release.json` |
| production-truth | `totalRows: 0, qualifiedLiveDeals: 0` (pass vì `ALLOW_INDICATIVE_STANDBY`) |
| security-smoke, retention dry-run | pass |

Lịch: cron `35 * * * *` (mỗi giờ), GitHub thực tế chạy ~2 lần/ngày → ~2 mail lỗi/ngày.
`release_sha` runtime = `f08b4b4`, frontend mới nhất = `c4da4aa` → kiểm tra same-SHA sẽ fail tiếp ngay cả khi web sống lại.

### 2.2 Dữ liệu observed-fares (lấy 100 bản ghi đầu, sort mặc định)

```
CXR BKK 2027-01-08 9G 1 stop 22h25  price 6.159.955  baseline 96.590.110  -93.6%  n=3  low   182h tuổi
CXR BKK 2027-01-10 CZ 1 stop 16h40  price 9.682.521  baseline 96.742.462  -90.0%  n=3  low   128h
DAD HKG 2027-01-13 UO nonstop 2h55  price 3.353.591  baseline 15.316.000  -78.1%  n=5  low    67h
SGN DXB 2026-12-10 EK nonstop 7h15  price 16.812.000 baseline 40.035.500  -58.0%  n=6  medium 166h
```

- `supabase/functions/_shared/observed-fares.ts:84-141` — `comparison` = giá các itinerary trong cùng `detailedKey`/`fallbackKey` của **cùng snapshot**, gộp cả hành trình 1 điểm dừng 22h, hãng full-service, giá bất thường. Không có lọc outlier, không có chiều thời gian.
- `confidence` = `sample_size / 12` → 12 hành trình khác nhau cùng ngày = "high confidence", dù chưa có 1 ngày lịch sử nào.
- Sort mặc định theo `discount_percent` → ca tệ nhất (n=3, low) luôn đứng đầu trang.
- Fare 182 giờ tuổi vẫn trả về; `status=stale_only` nhưng UI không nói rõ.
- `scripts/fast-flights-worker.py:266-268` — chỉ 4 cửa sổ ngày cách 30 ngày, trip cố định 4 ngày.
- `airline_code = "MULTI"` xuất hiện; `flight_number` luôn null.

### 2.3 UI (chạy local bản `c4da4aa`)

- `src/app/components/DealCard.tsx:36` — `dealRating = (dealScore/100)*1.5 + 3.5` → sao giả 3.5–5.0.
- `DealCard.tsx:75-79` — "Khách yêu thích" khi score ≥ 80.
- `DealCard.tsx:49` — fallback ảnh Unsplash cố định; thực tế mọi thẻ cùng 1 ảnh.
- Trang chủ: hàng giá bị chồng chữ (giá gạch ngang đè "khách"), cột phải bị cắt chữ ở 1280px.
- `/deals`: card riêng, font monospace, nhãn đỏ "-93.6%".
- `package.json`: `@mui/material`, `@mui/icons-material`, `@emotion/*` **không được import ở đâu** trong `src/`.

---

## 3. Kế hoạch thực hiện

### Phase 0 — Việc của chủ dự án [CHỦ DỰ ÁN] (làm trước, ~15 phút)

1. **Sửa DNS**: trong trình quản lý DNS của `manhtx.com`, bản ghi `farely` đang là A → `112.213.91.61`. Đổi thành `CNAME farely → cname.vercel-dns.com` (xoá bản ghi A cũ). Trong Vercel → Project → Domains, đảm bảo `farely.manhtx.com` đã được add và báo "Valid Configuration".
2. Kiểm tra: `curl -sI https://farely.manhtx.com/release.json` trả 200.
3. Quyết định nguồn dữ liệu (xem Phase 2.4) và nếu chọn Travelpayouts thì đăng ký token, đặt secret `TRAVELPAYOUTS_TOKEN` cho Supabase.
4. Nếu muốn search trực tiếp chạy: đặt secret provider cho `flight-search` (hiện trả 503). Nếu không, Phase 3 sẽ ẩn tính năng này.

### Phase 1 — Hết spam mail, CI phản ánh đúng sự thật (PR 1)

1. **Tách smoke thành 2 mức** trong `.github/workflows/production-smoke.yml`:
   - *Critical* (fail job): web trả 200, `feed-snapshot`/`observed-fares` trả JSON hợp lệ, security-smoke, CSP header.
   - *Quality* (không fail job, ghi `$GITHUB_STEP_SUMMARY` + annotation `::warning::`): số deal, tuổi feed, same-SHA, inventory.
2. **Thông báo theo trạng thái, không theo lần chạy**: khi critical fail → tạo/cập nhật **1 issue** nhãn `production-incident` (dùng `gh issue`), khi pass lại → comment và đóng issue. Job chỉ fail khi critical fail **2 lần liên tiếp** (đọc kết quả run trước qua `gh run list`), tránh mail vì 1 lần mạng chập chờn.
3. Giảm cron smoke xuống mỗi 3 giờ (`35 */3 * * *`).
4. **Deploy runtime tự động**: `deploy-supabase-ingest.yml` thêm trigger `push` lên `main` với `paths: supabase/functions/**, supabase/migrations/**` (chỉ deploy functions; migrations giữ thủ công nếu workflow hiện tại đang yêu cầu). Đảm bảo `DEPLOYED_COMMIT` = `github.sha` để same-SHA khớp.
5. Bump `actions/checkout@v5`, `actions/setup-python@v6` (hết cảnh báo Node 20).
6. Đặt `MIN_OBSERVED_FARES` hợp lý (ví dụ 200) qua hướng dẫn trong PR — đây là repo variable [CHỦ DỰ ÁN].

**Chấp nhận:** chạy `workflow_dispatch` khi web còn chết → đúng 1 issue được mở, không có job xanh giả; khi web sống → job xanh, issue đóng.

### Phase 2 — Dữ liệu trung thực (PR 2, quan trọng nhất)

1. **Baseline theo thời gian, không theo mặt cắt**
   - Đơn vị so sánh = `min price` mỗi lần quét cho khoá `(origin, destination, trip_type, trip_length_bucket, depart_month, stops_class)` với `stops_class ∈ {nonstop, 1stop}`.
   - Baseline = median của chuỗi min-price đó trong **30–90 ngày gần nhất**, sau khi loại outlier bằng MAD (|x − median| > 3·MAD) hoặc winsorize P10–P90.
   - Chỉ so sánh với hành trình "tương đương": thời gian bay ≤ 1,75 × hành trình nhanh nhất cùng tuyến/ngày.
2. **Ngưỡng công bố**
   - Chỉ hiển thị `discount_percent` khi có **≥ 8 ngày quét khác nhau**; dưới mức đó trả `discount_percent = null`, nhãn "Chưa đủ lịch sử giá".
   - `confidence` tính theo số **ngày lịch sử** và độ phân tán (CV), không theo số itinerary.
   - Giảm > 60% → gắn cờ `needs_verification`, không lên đầu feed, không gửi alert.
   - Kiểm tra hợp lý giá: loại bản ghi có giá < 25% hoặc > 5× median tuyến (log vào `rejectionCounts`).
3. **Tươi**: API công khai mặc định loại fare > 48h; UI luôn hiển thị "cập nhật X giờ trước". `stale_only` → banner rõ ràng.
4. **Sort mặc định** = `deal_score` đã nhân hệ số confidence; dedupe còn 1 kết quả tốt nhất mỗi `(tuyến, ngày đi, ngày về)`.
5. **Mở rộng quét** (`scripts/fast-flights-worker.py`): lưới ngày mỗi 3–4 ngày trong 90 ngày tới cho 10 tuyến ưu tiên, trip length {3, 5, 7}; giữ ngân sách request bằng cách xoay vòng tuyến. Thêm tuyến nội địa: SGN-HAN, HAN-SGN, SGN-DAD, HAN-DAD, SGN-PQC, HAN-PQC, SGN-CXR, HAN-CXR, cùng HAN/SGN → BKK, SIN, ICN, TPE, KUL, NRT. Ưu tiên cửa sổ Tết 2027 (giữa 25/01 – 20/02/2027).
6. Chuẩn hoá `MULTI` → hiển thị danh sách hãng thực tế; lưu `flight_numbers` nếu parse được.
7. **Nguồn dữ liệu**: scraping Google Flights qua `fast-flights` là vùng xám về điều khoản và dễ gãy (đã có `PARSER_SCHEMA_DRIFT`, `UNKNOWN_ERROR`). Thêm provider adapter Travelpayouts (Aviasales Data API: giá cache theo tháng/ngày + link affiliate) chạy song song, gắn `source` riêng; chỉ bật khi có `TRAVELPAYOUTS_TOKEN`. Kiểm tra điều khoản sử dụng trước khi bật production [CHỦ DỰ ÁN xác nhận].
8. **Test bắt buộc**: tái hiện ca CXR-BKK (n=3, baseline 96,5tr) → kết quả phải là `discount_percent=null`; ca DAD-HKG nonstop vs 1-stop không được dùng chung baseline; fare 182h không xuất hiện trong mặc định.

**Chấp nhận:** trên production sau deploy, 100 fare đầu không có fare nào giảm > 60% mà confidence < medium; không fare nào > 48h; số `qualifiedLiveDeals` > 0 hoặc UI nói rõ lý do.

### Phase 3 — UI trung thực và gọn (PR 3)

1. Xoá sao bịa và "Khách yêu thích". Thay bằng: badge độ tin cậy (Thấp/TB/Cao), "cập nhật X giờ trước", "Khứ hồi · 1 người lớn".
2. Chỉ hiện giá gạch ngang/% giảm khi `discount_percent != null` và confidence ≥ medium.
3. **Một DealCard duy nhất** cho trang chủ, `/deals`, `/saved`. Bỏ font monospace; dùng token trong `src/styles/theme.css`.
4. Ảnh: thư mục `public/destinations/<IATA>.webp` (tự host, ≤ 60KB/ảnh, ~25 điểm đến); không có ảnh → thẻ minh hoạ bằng mã sân bay + cờ quốc gia, không dùng 1 ảnh biển chung.
5. Sửa lỗi chồng chữ ở hàng giá, cột phải bị cắt; kiểm tra 375px / 768px / 1280px bằng Playwright screenshot trong `e2e/`.
6. Trạng thái rỗng/cũ: nếu không có deal đạt chuẩn, hiển thị "Giá thấp nhất đang theo dõi" (không gọi là deal) + CTA tạo cảnh báo.
7. Search: nếu `flight-search` trả 503 → ẩn ô tìm "trực tiếp", chuyển ô tìm thành bộ lọc trên dữ liệu đã quan sát.
8. Gỡ `@mui/*`, `@emotion/*` và các component `src/app/components/ui/*` không dùng.
9. Lighthouse mobile ≥ 90 Performance / ≥ 95 Accessibility trên trang chủ.

### Phase 4 — Giá trị cho người dùng (PR 4, có thể tách nhỏ)

Theo thứ tự tác động:

1. **Lịch giá rẻ theo tuyến** (`/route/HAN-SGN`): heatmap 90 ngày, ô màu theo giá min đã quan sát + tuổi dữ liệu. Đây là tính năng người Việt dùng nhiều nhất khi săn vé.
2. **"Đi đâu rẻ từ [sân bay] trong [tháng]"**: chọn điểm đi + tháng + ngân sách → danh sách điểm đến xếp theo giá.
3. **Cảnh báo giá chạy end-to-end**: email (Resend) + Telegram đã có code — kiểm chứng toàn luồng tạo cảnh báo → khớp → gửi → huỷ đăng ký trên production; thêm điều kiện "giá dưới X đ" đơn giản trước, AI sau.
4. **Tổng chi phí thật**: dùng `HiddenCostAnalyzer` để cộng hành lý ký gửi 20kg cho Vietjet/AirAsia/Scoot (bảng phí tĩnh, ghi nguồn + ngày cập nhật) → so sánh công bằng với Vietnam Airlines.
5. **Trang Tết 2027**: các tuyến nội địa chiều về quê/ra lại, cập nhật nhiều lần/ngày trong giai đoạn cao điểm.
6. **Link đặt vé có doanh thu**: nếu dùng Travelpayouts, `deal-redirect` gắn affiliate, nhãn "Liên kết đối tác" rõ ràng.
7. Đo lường: `track-event` cho các bước tìm → xem → bấm đặt vé → tạo cảnh báo; dashboard 1 trang.

### Phase 5 — Dọn quy trình (PR 5, nhỏ)

1. Ngừng các workflow "convergence/certification": không thêm commit `perf(domain)` micro-benchmark nếu không có số đo người dùng thật.
2. Gom `.flycheap/` thành 1 file `.flycheap/CURRENT_TRUTH.md` ngắn (≤ 150 dòng); chuyển phần còn lại vào `docs/archive/` (giữ lịch sử git, không xoá).
3. "Đã xong" = production smoke xanh + số đo trên production, không phải file JSON chứng nhận.

---

## 4. Rủi ro & lưu ý

- Phase 2 làm số "deal" giảm mạnh lúc đầu — đó là đúng: con số cũ là giả. Cần ~2 tuần quét để đủ 8 ngày lịch sử; trong lúc đó UI hiển thị "giá thấp nhất đang theo dõi".
- GitHub cron không đúng giờ (cron mỗi giờ thực chạy ~2 lần/ngày). Nếu cần dày hơn cho Tết, cân nhắc Supabase `pg_cron` + Edge Function hoặc một VPS nhỏ.
- Không đụng RLS, không xoá migration, không reset DB (theo `AGENTS.md`).

---

## 5. Tiến độ

| Phase | PR | Trạng thái | Ghi chú |
|---|---|---|---|
| 0 | — | chờ chủ dự án | DNS, token |
| 1 | [#3](https://github.com/manhtx/Sanvemaybay/pull/3) | hoàn thành (PR đã mở) | Tách smoke critical/quality, issue `production-incident` + ngưỡng 2 lần fail liên tiếp, cron 3h, auto-deploy functions trên `main`, bump `checkout@v5` & `setup-python@v6` |
| 2 | [#4](https://github.com/manhtx/Sanvemaybay/pull/4) | hoàn thành (PR đã mở) | Baseline thời gian 30–90 ngày + lọc outlier MAD, ngưỡng ≥8 ngày quét, cờ `needs_verification` (>60%), lọc tươi ≤48h, dedupe theo `(tuyến, ngày đi, ngày về)`, lưới quét 90 ngày + Tết 2027, chuẩn hoá `MULTI`/`flight_numbers`, adapter Travelpayouts, test thật CXR-BKK & DAD-HKG |
| 3 | [#5](https://github.com/manhtx/Sanvemaybay/pull/5) | hoàn thành (PR đã mở) | 1 `DealCard` thống nhất (bỏ sao bịa, "Khách yêu thích", Unsplash, `font-mono`), 25 ảnh tự host `public/destinations/<IATA>.webp` (≤60KB) + thẻ mã sân bay/cờ fallback, chỉ hiện giá gạch ngang khi `discount_percent != null` & `confidence ≥ 0.5`, trạng thái "Giá thấp nhất đang theo dõi", ẩn live search khi 503, gỡ `@mui/*`/`@emotion/*`/`components/ui/*`, Playwright 375/768/1280px & Lighthouse mobile 95 Perf / 100 A11y |
| 4 | [#6](https://github.com/manhtx/Sanvemaybay/pull/6) | hoàn thành (PR đã mở) | Lịch giá 90 ngày `/route/:routePair`, khám phá "Đi đâu rẻ từ [sân bay] trong [tháng]" `/explore`, cảnh báo đơn giản "Giá dưới X ₫" (Email + Telegram) kèm test E2E vòng đời, bảng phí tĩnh 20kg (Vietjet/AirAsia/Scoot vs Vietnam Airlines, ghi nguồn & ngày cập nhật), trang Tết 2027 `/tet-2027`, `deal-redirect` gắn affiliate Travelpayouts + nhãn "Liên kết đối tác", funnel `track-event` & dashboard 1 trang `/metrics` |
| 5 | | chưa bắt đầu | |
