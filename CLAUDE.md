# CLAUDE.md — FitCoach Personal (V1)

> Ứng dụng web cá nhân (mobile-first) hỗ trợ theo dõi chỉ số cơ thể, phân tích vóc dáng, thiết lập mục tiêu, lập kế hoạch dinh dưỡng/macro và chấm điểm – tổng kết bữa ăn theo ngày/tuần/tháng.
> **Vai trò phát triển:** Chuyên gia dinh dưỡng & thể hình (đảm bảo tính khoa học, an toàn) kết hợp kỹ sư phần mềm (mobile-first, đơn giản, bền vững).

---

## 1. Phạm vi V1 (KHÓA PHẠM VI)

Chỉ phục vụ **một người dùng cá nhân** (local-first, không bắt buộc đăng nhập/server ở V1). Chỉ được phép triển khai **9 nhóm tính năng cốt lõi** dưới đây:

1. Nhập chỉ số cơ thể (`kg`, `fat`, `bodyfat`, ...)
2. Chụp hình cơ thể 3 mặt phẳng (Trước / Nghiêng / Sau), phân tích hình thể & đề xuất hướng tập luyện
3. Danh sách các mục tiêu hướng tới (và chọn mục tiêu đang kích hoạt)
4. Phân tích chỉ số cơ thể để tính toán chế độ dinh dưỡng (`calories`, `protein`, `carbs`, `fat`, ...)
5. Chụp ảnh bữa ăn và phân tích thành phần dinh dưỡng
6. Thang đo điểm cho từng bữa ăn
7. Lịch sử bữa ăn & theo dõi thâm hụt / dư thừa calo theo từng ngày
8. Tổng kết theo mục tiêu theo **Ngày / Tuần / Tháng**
9. Giao diện thân thiện, dễ sử dụng, **ưu tiên điện thoại (mobile-friendly)**

> **NGHIÊM CẤM** tự ý thêm tính năng ngoài phạm vi V1 khi người dùng chưa phê duyệt. Các ý tưởng mở rộng (V2+) chỉ được liệt kê ở dạng đề xuất.

---

## 2. Quy tắc bắt buộc (Mandatory Rules)

1. **Chụp screenshot & so sánh sau mỗi thay đổi lớn**
   - Sau mỗi thay đổi lớn về giao diện hoặc tính năng, bắt buộc chụp screenshot (ưu tiên viewport mobile `390×844` và kiểm tra thêm desktop nếu cần).
   - So sánh trực tiếp **Trước vs Sau** kèm phân tích rõ: chức năng nào đã thay đổi, bố cục mobile có lỗi tràn/chồng chữ/cắt nội dung không, có hồi quy chức năng cũ hay không.
   - Ghi chú ngắn gọn kết quả so sánh trước khi chuyển sang bước tiếp theo.

2. **Mobile-Friendly là ưu tiên số 1 (Mobile-First)**
   - Thiết kế chuẩn cho màn hình điện thoại (`360px` – `430px`) trước, sau đó mới mở rộng lên tablet/desktop.
   - Điều hướng chính bằng **Bottom Navigation Bar** gọn gàng, vùng chạm tối thiểu `44×44px`.
   - Hỗ trợ chụp ảnh trực tiếp từ camera điện thoại (`accept="image/*" capture="environment"` cho bữa ăn, hỗ trợ chọn ảnh từ thư viện và camera trước/sau cho ảnh cơ thể).
   - Không có cuộn ngang ngoài ý muốn; form nhập liệu dùng `inputMode="decimal"` cho số.

3. **Đề xuất trước — Phê duyệt sau (Proposal Gate)**
   - Nếu phát hiện tính năng trong yêu cầu gốc chưa đủ logic khoa học hoặc thiếu nền tảng cơ bản để chạy đúng, **phải trình bày đề xuất ngắn gọn và chờ người dùng phê duyệt trước khi code**.
   - Với các tính năng mở rộng ngoài V1: chỉ ghi nhận đề xuất, **không tự triển khai**.

---

## 3. Quy chuẩn chuyên môn dinh dưỡng & thể hình

- **Đơn vị chuẩn:** `kg`, `cm`, `kcal`, `g` (macro), `%` (body fat, tỷ lệ macro), `ml`/`lít` (nước).
- **Công thức BMR ưu tiên:**
  - Khi có `Body Fat %` đáng tin cậy: **Katch-McArdle**
    `BMR = 370 + 21.6 × LBM(kg)` (với `LBM = Cân nặng × (1 - BF% / 100)`)
  - Khi chưa có `Body Fat %`: **Mifflin-St Jeor**
    - Nam: `BMR = 10 × kg + 6.25 × cm - 5 × tuổi + 5`
    - Nữ: `BMR = 10 × kg + 6.25 × cm - 5 × tuổi - 161`
- **TDEE:** `TDEE = BMR × hệ số vận động (PAL: 1.2 → 1.9)`.
- **Đồng bộ chỉ số cơ thể:** Không cho phép `Fat (kg)` và `Body Fat (%)` mâu thuẫn; khi nhập một trong hai sẽ tự tính lại giá trị còn lại và `Lean Body Mass (LBM)`.
- **Ngưỡng an toàn calo:** Cảnh báo rõ khi mức calo mục tiêu thấp hơn BMR hoặc dưới ngưỡng tối thiểu khuyến nghị (`1200 kcal` nữ / `1500 kcal` nam), hoặc tốc độ giảm cân > `1%` trọng lượng cơ thể/tuần.
- **Định nghĩa thâm hụt / dư thừa calo (tránh nhầm lẫn):**
  - `So với TDEE` (`Ăn vào - TDEE`): quyết định tăng/giảm cân thực tế (`≈ 7.700 kcal / 1 kg` lý thuyết).
  - `So với Mục tiêu` (`Ăn vào - Calo mục tiêu`): đánh giá mức độ tuân thủ kế hoạch.
- **Thang điểm bữa ăn:** Phải chấm dựa trên **mục tiêu đang kích hoạt** và minh bạch từng thành phần điểm (mật độ đạm, cân đối macro/calo theo bữa, chất lượng thực phẩm/chất xơ, mức độ chế biến).
- **Xử lý sai số ảnh AI:** Mọi kết quả phân tích từ ảnh bữa ăn **phải ở trạng thái bản nháp cho phép chỉnh sửa** (tên món, khẩu phần/gram, thêm dầu mỡ/sốt) trước khi lưu vào lịch sử.
- **Ngôn ngữ miễn trừ trách nhiệm:** Ứng dụng chỉ hỗ trợ theo dõi sức khỏe/thể hình cá nhân, không thay thế chẩn đoán y khoa hay bác sĩ dinh dưỡng.

---

## 4. Kiến trúc kỹ thuật V1 (ĐÃ PHÊ DUYỆT)

- **Framework:** **Next.js (App Router)** + React + TypeScript + Tailwind CSS (mobile-first).
- **Lưu trữ dữ liệu V1 (local-first):**
  - **Không chỉ dùng `localStorage`** cho ảnh vì giới hạn ~5MB sẽ tràn ngay.
  - Dùng **IndexedDB** (`idb`) + nén ảnh JPEG/WebP trước khi lưu cho ảnh cơ thể 3 mặt phẳng, ảnh bữa ăn, lịch sử chỉ số, mục tiêu, kế hoạch dinh dưỡng và nhật ký bữa ăn.
  - Có tính năng **Sao lưu & Khôi phục (`Export / Import JSON`)** trong Cài đặt.
- **Phân tích ảnh (Tính năng 2 & 5):**
  - Tích hợp **Gemini Vision API** gọi trực tiếp bằng **API Key cá nhân lưu cục bộ** trên trình duyệt (trong màn hình Cài đặt, không cần backend).
  - Khi chưa cấu hình API key, ứng dụng phải hiển thị rõ ràng và cho phép nhập/chỉnh sửa thủ công (bản nháp).
- **Biểu đồ:** `recharts` responsive cho tổng kết Ngày / Tuần / Tháng.
- **Quyền riêng tư:** Ảnh cơ thể là dữ liệu nhạy cảm — mặc định chỉ lưu trên thiết bị của người dùng, chỉ gửi lên Gemini API khi người dùng chủ động bấm "Phân tích".

### Các mục đã phê duyệt bổ sung (từ rà soát logic & trải nghiệm)
- **Luồng bắt đầu lần đầu (Guided Setup 3 bước trên trang chủ `/`):** Bắt buộc dẫn dắt theo đúng thứ tự **(1) Nhập chỉ số cơ thể → (2) Chọn mục tiêu hướng tới → (3) Xem phân tích chỉ số & kế hoạch dinh dưỡng** trước khi vào màn hình theo dõi hàng ngày (tránh phải tự chuyển qua lại giữa nhiều tab khi mới dùng).
- **Đủ input BMR/TDEE:** Chiều cao (`cm`), tuổi, giới tính, mức vận động (PAL), đồng bộ `Fat (kg) ↔ BF%` và tính `LBM`, lưu lịch sử đo theo ngày.
- **Không làm trong V1:** Không thêm ước tính BF% từ vòng eo/cổ/mông (người dùng chưa chọn).
- **Mục tiêu & Dinh dưỡng:** Bắt buộc chọn 1 mục tiêu đang kích hoạt (`Active Goal`) + tốc độ mục tiêu + cảnh báo an toàn calo + cho phép chỉnh tay (override).
- **Bữa ăn:** Chỉnh sửa bản nháp sau phân tích AI, gán loại bữa & ngày/giờ, nhập tay & lưu món quen thuộc.
- **Điểm bữa ăn:** Thang `0–100` (`S/A/B/C/D`) gắn với mục tiêu đang kích hoạt.
- **Lịch sử & Tổng kết:** Tách bạch `So với TDEE` và `So với Mục tiêu`, sửa/xóa bữa ăn, đánh dấu `"Đã ghi đủ ngày"`, so sánh cân nặng dự kiến (`7.700 kcal ≈ 1 kg`) với cân nặng thực tế.

---

## 5. Quy ước làm việc & kiểm thử

- Mỗi thay đổi lớn tuân thủ luồng:
  1. Cập nhật chức năng theo phạm vi đã duyệt.
  2. Chạy kiểm tra build/lint/type-check không lỗi.
  3. Mở ứng dụng trên trình duyệt, chụp screenshot (mobile `390×844` + desktop nếu thay đổi layout lớn).
  4. So sánh với screenshot trước đó và báo cáo rõ điểm khác biệt / cải thiện / lỗi còn tồn tại.
- Giữ code rõ ràng, chia module theo tính năng (body-metrics, physique-analysis, goals, nutrition-plan, meal-scan, meal-scoring, meal-history, summaries, shared storage/formulas).
- Lưu ảnh chụp so sánh ở thư mục riêng (ví dụ `docs/screenshots/`) để dễ đối chiếu qua từng phiên bản thay đổi.
