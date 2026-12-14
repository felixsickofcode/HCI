# Đặc tả: Phonics – thiết kế lại Bước 1 "Học đa giác quan"

> Dành cho AI agent lập trình. File này **chỉ mô tả việc cần làm**.
> Hiện trạng trang (đúng như code): `docs/design/pages/phonics.md`. Quy tắc chung: `CLAUDE.md`, `docs/design/DESIGN.md`, `docs/frontend.md`.
> Bản đặc tả cũ (Bài 01, viết khi chưa có code) lưu ở `docs/phonics-feature-spec.old.md`, chỉ để tra cứu, **không làm theo**.

## 0. Quy tắc cho agent

1. Chỉ làm phần ở Mục 4. Chỉ sửa frontend, không sửa backend, không thêm API.
2. Đọc code hiện tại trước, báo ngắn sẽ sửa/tạo file nào, **chờ người dùng duyệt rồi mới code**.
3. Dùng component có sẵn (`components/common/`: `Button`, `Dialog`, `Select`…). Không thêm thư viện npm.
4. Không push, không mở PR. Không làm trên `main`.
5. Chỗ chưa rõ: chọn giả định hợp lý, ghi lại, liệt kê cuối báo cáo.

## 1. Bối cảnh ngắn

- Web app trên **PC/laptop, chuột và bàn phím**. Không thiết kế cho cảm ứng, không bắt kéo chuột để vẽ chữ.
- Người học dyslexia, mọi độ tuổi. Không tính giờ, không điểm %, không "sai/thua", thử lại không giới hạn, lời nhắc ấm và ngắn, xưng "bạn".
- Âm mẫu: file tạo sẵn theo manifest, giọng chọn được (HoaiMy / NamMinh) qua `lib/phonics-voice.ts`. Không đề xuất tự thu âm giọng mẫu.

## 2. Vấn đề hiện tại của Bước 1

- **Cài đặt rải rác:** chọn giọng đọc nằm ở header (`PhonicsHeader` → `PhonicsVoicePicker`), chọn kiểu chữ nằm ở cột phải Bước 1 (`Step1MultisensorySection`).
- **Chưa đa giác quan thật:** màn chỉ có chữ chạy nét + một câu hướng dẫn. Người học không được dẫn để làm cả 4 việc **cùng lúc**.

## 3. Cơ sở phương pháp

Theo Orton-Gillingham, học đa giác quan là **làm cùng một lúc**: mắt nhìn chữ, tay viết theo (trên bàn, trên không, trên giấy), miệng đọc to âm, tai nghe chính giọng mình. Điều có tác dụng là **gắn âm với hình chữ ngay trong cùng một khoảnh khắc**; chất liệu (cát, giấy nhám…) không quan trọng.
Nguồn: [Understood – 8 multisensory techniques](https://www.understood.org/en/articles/8-multisensory-techniques-for-teaching-reading), [EdWeek 2025](https://www.edweek.org/teaching-learning/popular-reading-programs-feature-multisensory-instruction-does-it-help/2025/06).

Vì app chạy trên PC, **phần "viết" diễn ra ngoài màn hình** (ngón trỏ viết trên mặt bàn hoặc trên không). Màn hình đóng vai người hướng dẫn: chạy nét mẫu, phát âm, nhắc từng việc, và dùng micro để biết người học có đọc to hay không.

## 4. Thiết kế mới

### 4.1 Gom cài đặt vào một chỗ

- Thêm nút **"Cài đặt bài học"** (biểu tượng `tune`) trong `PhonicsHeader`, thay cho ô chọn giọng đang nằm ở đó.
- Bấm mở `Dialog` dùng chung, gồm 2 mục:
  - **Giọng đọc mẫu:** dùng lại `PhonicsVoicePicker`.
  - **Kiểu chữ mẫu:** 3 lựa chọn Lexend / Không chân / Đều nét (radio, như khối hiện ở cột phải Bước 1).
- Xoá khối "Kiểu hiển thị chữ mẫu" khỏi cột phải Bước 1. Cài đặt áp dụng cho cả 5 bước.
- `FreePracticeView` giữ nguyên, không thuộc phạm vi.

### 4.2 Màn âm: vòng luyện "Nhìn – Nghe – Nói – Viết"

**Bố cục** (≥ 1280px, giữ khung 2 cột hiện tại):

```
┌──────────────── 2/3 ────────────────┬────────── 1/3 ──────────┐
│ [Nhìn] [Nghe] [Nói] [Viết]  ← 4 ô    │ Lời dẫn của pha hiện tại │
│                                      │ (1–2 câu, chữ to)        │
│            chữ lớn  a                │                          │
│      (nét chạy, số thứ tự nét)       │ Lượt 1 / 3  ● ○ ○        │
│                                      │ Kết quả micro của lượt   │
│        [ Bắt đầu lượt (Space) ]      │ [Xem hướng dẫn]          │
└──────────────────────────────────────┴──────────────────────────┘
```

- 4 ô giác quan luôn hiện, có biểu tượng + chữ. Ô nào đang được dùng ở pha hiện tại thì **sáng lên** (nền `primary-fixed`, viền `primary`); không chỉ dựa vào màu, kèm chấm/biểu tượng "đang làm".
- Vào màn thì không tự phát gì. Người học bấm **Bắt đầu lượt** hoặc phím **Space**.

**Một lượt có 3 pha, chạy tự động sau khi bấm Bắt đầu:**

| Pha | Ô sáng | Lời dẫn (ví dụ âm "a") | App làm gì |
|---|---|---|---|
| A. Nhìn và nghe | Nhìn, Nghe | "Nhìn chữ **a** và nghe âm." | Chữ hiện rõ, phát âm mẫu 1 lần. |
| B. Viết và nói cùng lúc | Nhìn, Nghe, Nói, Viết | "Đặt ngón trỏ lên bàn. Viết theo nét và đọc to **"a"**." | Nét chạy chậm từng nét. Micro bật và lắng nghe suốt pha này. |
| C. Kết quả | (tắt hết) | "Đã nghe bạn đọc ✓" hoặc "Mình chưa nghe thấy, lượt sau đọc to hơn nhé." | Hiện kết quả, chờ người học bấm lượt tiếp. |

Pha B dài bằng thời gian chạy nét + 1 giây. Ô "Nghe" ở pha B nghĩa là người học nghe chính giọng mình (và giọng mẫu ở lượt 1).

**3 lượt, giảm dần trợ giúp** (tô → chép → viết lại từ trí nhớ):

| Lượt | Chữ ở pha B | Giọng mẫu ở pha B |
|---|---|---|
| 1 | Chữ đậm, nét chạy | Phát cùng lúc nét bắt đầu chạy (người học đọc theo) |
| 2 | Chữ nhạt (màu token nhạt hơn, ví dụ `outline-variant`), nét chạy | Không phát, người học tự đọc |
| 3 | Khung trống, chỉ có chấm bắt đầu. Pha C có nút **"Hiện chữ để so"** | Không phát, người học tự viết và đọc từ trí nhớ |

- Xong 3 lượt: tab của âm được đánh dấu đã xem (như hiện tại), hiện lời khen ngắn và gợi ý "Tiếp tục" sang âm kế. **Không khoá** nút Tiếp tục khi chưa làm đủ 3 lượt.
- Người học có thể làm lại lượt bất kỳ.

**Micro (chỉ kiểm tra có/không):**

- Một âm như "a", "c" chỉ là một tiếng ngắn, nên micro chỉ trả lời **có nghe thấy giọng trong pha B hay không**, không đo thời lượng, không chấm phát âm đúng/sai.
- Cách làm: `getUserMedia` + Web Audio `AnalyserNode`, coi là "có giọng" khi mức âm vượt ngưỡng liên tục khoảng 150ms. Không ghi âm, không gửi đi đâu. Tắt micro khi rời Bước 1.
- Xin quyền micro lần đầu khi bấm Bắt đầu lượt. Bị từ chối hoặc không có micro: bỏ phần kiểm tra, pha C hiện "Nhớ đọc to khi viết nhé", vẫn đi tiếp được.

**Hướng dẫn lần đầu:**

- Lần đầu vào Bước 1 hiện một thẻ hướng dẫn 3 bước có biểu tượng: (1) Nhìn chữ và nghe âm, (2) Đặt ngón trỏ lên bàn, (3) Viết theo nét và đọc to cùng lúc. Nút "Mình hiểu rồi".
- Đã xem thì lưu `localStorage`, lần sau không tự hiện. Nút **"Xem hướng dẫn"** ở cột phải mở lại.

**Bàn phím và giảm chuyển động:**

- Space: bắt đầu lượt / lượt tiếp. Enter: sang âm kế (giữ như hiện tại). Mọi nút có focus rõ (`FOCUS_RING`).
- `prefers-reduced-motion`: không chạy nét; pha B hiện chữ tĩnh có số thứ tự nét trong 4 giây, các ô giác quan đổi màu không hiệu ứng.
- Lời dẫn đặt trong vùng `aria-live="polite"`.

### 4.3 Màn dấu thanh

Giữ nguyên `ToneCardsDisplay`.

## 5. Gợi ý kỹ thuật

- `screens/PhonicsPractice/components/Step1MultisensorySection.tsx`: thay cột phải bằng lời dẫn + tiến độ lượt; thêm 4 ô giác quan và nút Bắt đầu.
- Hook mới `screens/PhonicsPractice/useStep1Round.ts`: máy trạng thái lượt/pha (idle → A → B → C), số lượt, kết quả micro.
- Hook mới `hooks/useVoiceActivity.ts`: bật/tắt micro, trả về `heard: boolean` trong một khoảng.
- `components/phonics/StrokeGuide.tsx`: thêm prop để chạy lại nét từ ngoài, báo khi chạy xong, và chế độ hiển thị `full | faint | hidden`. Không đổi hành vi mặc định.
- `PhonicsHeader.tsx` + component mới `PhonicsSettingsButton.tsx` cho Mục 4.1.
- Phát âm qua `usePhonicsAudio` như hiện tại; vẫn ghi `listened` qua `onLearningAction` khi phát âm mẫu.
- Cập nhật test trong `PhonicsPracticeView.test.tsx` (kiểu chữ giờ nằm trong Dialog) và thêm test cho hook lượt. Cập nhật `docs/design/pages/phonics.md` mục Bước 1.

## 6. Ngoài phạm vi

Bước 2–5, `FreePracticeView`, backend, chấm phát âm, vẽ chữ bằng chuột, camera/gương.

## 7. Tiêu chí nghiệm thu

- [ ] Chỉ còn một chỗ chỉnh giọng và kiểu chữ: nút "Cài đặt bài học" ở header; đổi giọng/kiểu chữ có tác dụng ngay.
- [ ] Màn âm có 4 ô Nhìn/Nghe/Nói/Viết; ô sáng đúng theo bảng pha A/B/C.
- [ ] Bấm Space hoặc Bắt đầu chạy đủ 3 pha; 3 lượt giảm trợ giúp đúng bảng.
- [ ] Micro: nói trong pha B → "Đã nghe bạn đọc ✓"; im lặng → lời nhắc nhẹ; không có quyền micro vẫn học được.
- [ ] Thẻ hướng dẫn hiện lần đầu, mở lại được.
- [ ] Không tự phát âm khi vào màn; không khoá Tiếp tục.
- [ ] Giảm chuyển động, bàn phím, zoom 200% đều dùng được.
- [ ] `npm run lint`, `npx tsc -b`, `npm run test` đều qua; checklist cuối `DESIGN.md` đạt.

## 8. Câu hỏi mở

1. Ngưỡng âm lượng micro cần thử trên vài máy thật để chỉnh.
2. Có cần lưu kết quả 3 lượt lên backend không (hiện để ngoài phạm vi).
