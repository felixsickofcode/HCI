# Review frontend LexiEase / Nhịp (hỗ trợ đọc cho người dyslexia)

> Ngày review: 2026-12-01 · Commit: `217f6a1` (main) · Phạm vi: toàn repo, bỏ qua `node_modules`, `build`, `dist`.
> Đây là báo cáo hiện trạng, **chưa sửa gì** trong code.
>
> **Cập nhật 12/2026 (nhánh `feature/ui-redesign-themes`):** đã xử lý phần thiếu design system và dark mode (6 theme cho toàn trang, một hệ màu token, `docs/design/DESIGN.md`), màu nền chỉ áp trong `/reading`, 7 component phonics không dùng (đã xóa), file Stitch trong `frontend/design/` (đã xóa). Các mục khác vẫn mở. Báo cáo giữ nguyên làm tư liệu.
>
> **Cập nhật 07/12/2026 (Phonics `/phonics`):** đã sinh dữ liệu 4 bước cho toàn bộ 28 bài (`bai-01` – `bai-28` trong `frontend/src/data/lessons/allLessons.ts`), mở khoá điều hướng tự do giữa các bước/bài tập, bỏ bảng tuỳ chỉnh nét (cố định tốc độ `0.5`, độ dày `14px`, màu nét theo `text-primary` của theme, chỉ giữ chọn kiểu chữ mẫu), và tinh gọn badge/icon ở màn hình chính. Âm thanh bài học vẫn đang dùng `/assets/audio/silence.wav` (chưa nối TTS máy chủ).

## Mục lục

1. [Công nghệ, cấu trúc, luồng dữ liệu](#1-công-nghệ-cấu-trúc-luồng-dữ-liệu)
2. [Màn hình và component chính](#2-màn-hình-và-component-chính)
3. [Vấn đề UI](#3-vấn-đề-ui)
4. [Vấn đề riêng cho người dyslexia](#4-vấn-đề-riêng-cho-người-dyslexia)
5. [Các file .md hiện có](#5-các-file-md-hiện-có)
6. [10 vấn đề quan trọng nhất](#6-10-vấn-đề-quan-trọng-nhất)
7. [Thứ tự sửa gợi ý](#7-thứ-tự-sửa-gợi-ý)
8. [Cách kiểm chứng](#8-cách-kiểm-chứng)

---

## 1. Công nghệ, cấu trúc, luồng dữ liệu

**Frontend (`frontend/`)**
- React 19, TypeScript 6, Vite 8, react-router-dom 7.
- Tailwind CSS 3, token màu theo Material 3 trong `tailwind.config.js`.
- Storybook 10, Vitest + Testing Library, Playwright (e2e `fr03-ruler`, `fr07`, `reader-navigation`).
- Font lấy từ **hai nguồn**: Google Fonts CDN (Inter, Noto Serif, Public Sans, Atkinson Hyperlegible, Material Symbols, trong `src/index.css:1-2`) và @fontsource (Lexend, OpenDyslexic, Merriweather, trong `src/main.tsx`).

**Backend (gốc repo)**
- FastAPI, SQLAlchemy 2, Alembic, PostgreSQL. Kiến trúc endpoint → service → repository → model.
- API: auth (JWT), users, display-settings, text-extraction (PDF/ảnh/OCR), tts (edge-tts), summary, llm-assist, vocabulary, achievements.

**Cấu trúc `frontend/src`**
- `screens/`: 7 màn hình. `MinimalReadingView/` có `components/` con, `reader-layout.css`, `reader-theme.ts`, hook `useReaderSpeech`, `useReadingAnchor`.
- `components/common` (Button, Card, Badge, Input/DropZone, AudioPlayerCapsule, ReadingText, FeedbackBanner, ToastNotice…), `layout` (Header, Footer, AppSidebar, StudioHeader), `phonics` (15 component), `reading`, `vocabulary`.
- `context/`: `AuthProvider`, `DisplaySettingsProvider`, `DocumentProvider`.
- `lib/`: `api.ts` (fetch + token), `document.ts` (parser block), `speech.ts` / `tts.ts` / `server-speech.ts` / `speech-proxy.ts`, `summary`, `vocabulary`, `mirror-letters`…
- `hooks/`, `data/lessons`, `data/phonics`, `mocks/`, `stories/` (mẫu Storybook), `dev/pdf-review` (chỉ DEV).

**Luồng dữ liệu chính**
1. Trang chủ (`HeroSection` → `DropZoneInput`) nhận văn bản dán, PDF hoặc ảnh → `lib/api.ts` gọi `/text-extraction` → `lib/document.ts` dựng `ReadingBlock[]` → `DocumentProvider` giữ **trong bộ nhớ** → chuyển sang `/reading`.
2. `MinimalReadingView` đọc `useDocument()` và `useDisplaySettings()` rồi render `ReadingText`. Panel bên phải (Giao diện / Hỗ trợ đọc / Tóm tắt) ghi ngược vào `DisplaySettingsProvider`.
3. `DisplaySettingsProvider` lưu localStorage ngay; khi đăng nhập thì kéo/đẩy `/me/display-settings` (debounce 600 ms). Riêng nhóm `assist` (giãn từ, b/d/p/q, chia đoạn) **chỉ lưu localStorage**.
4. Trong trang đọc:
   - Tra từ: `useWordExplanation` → `/llm-assist`.
   - Lưu từ: `useSaveSelectedWord` → `/vocabulary`, hoặc localStorage nếu là khách.
   - Tóm tắt: `useDocumentSummary` → `/summary`.
   - Đọc to: `useReaderSpeech` → **Web Speech API của trình duyệt**.
5. Gamification: `DocumentProvider` và Phonics gọi `recordLearningEvent`; toast phát qua CustomEvent `gamification-toast` trên `window` (`App.tsx:16-27`).

## 2. Màn hình và component chính

| Route | Màn hình (file) | Thanh điều hướng |
|---|---|---|
| `/` | `screens/MinimalHomepage/` (Hero, CuratedReadings, CorePillars, EditorialPhilosophy, CallToAction) | Header + Footer |
| `/reading` | `screens/MinimalReadingView/MinimalReadingView.tsx` (940 dòng) + ReadingNav, ToolRail, ReadingPanel, AppearancePanel, ReadingAssistPanel, SummaryPanel, SummaryReadingSection, TableOfContents, FixedReadingRuler, OriginalDocumentView, SummaryModals | ReadingNav (riêng) |
| `/library` | `screens/Library/Library.tsx` | Header + Footer |
| `/vocabulary` | `screens/Vocabulary/Vocabulary.tsx` | Header (không có Footer) |
| `/phonics`, `/phonics/:lessonId` | `screens/PhonicsPractice/PhonicsPracticeView.tsx` (665 dòng) | AppSidebar (riêng) |
| `/achievement` | `screens/Achievement/Achievement.tsx` | Header + Footer |
| `/auth`, `/login`, `/register` | `screens/Auth/Auth.tsx` | không có |
| `/dev/pdf-review` | `dev/pdf-review/PdfReview.tsx` | chỉ DEV |

**Component cốt lõi:** `ReadingText` (render block, tô từ đang đọc, chọn từ bằng bàn phím), `AudioPlayerCapsule`, `WordExplanationPopover`, `FixedReadingRuler`, `StrokeGuide`, `ElkoninExercise`, `GuidedBlendingGrid`, `LetterDisplay`.

**Code không màn hình nào dùng:**
- 7 component phonics chỉ còn trong Storybook: `ListenAndChoose`, `SoundBoxes`, `KeywordCard`, `LearningToolbar`, `MultisensoryOptionCard`, `VisualLetterCard`, `AudioWaveformPlayer`.
- `components/layout/StudioHeader.tsx`.
- `lib/speech-proxy.ts`; `lib/popover-position.ts` và `lib/vocabulary-selection.ts` chỉ được file test import.
- `data/lessons/am-m.json` (chỉ stories dùng).
- Toàn bộ `src/stories/` (Button/Header/Page mẫu của Storybook, trùng tên component thật).

## 3. Vấn đề UI

- **Ba cách viết style song song:**
  - Tailwind token (trang chủ, thư viện, phonics).
  - Inline `style={{…theme.x}}`, truyền `theme` qua prop xuống mọi component trang đọc (`MinimalReadingView.tsx`, `AppearancePanel.tsx`, `ReadingAssistPanel.tsx`, `ReadingNav.tsx`…).
  - Biến CSS `--reader-*` (`reader-layout.css`, `reader-theme.ts`).

  Cùng một nút "đang chọn" được viết lại theo kiểu khác nhau ở mỗi file.
- **Màu nền "giấy kem" có ít nhất 6 giá trị:**
  - `#FAF7F2`: `index.css`, `Header.tsx:68`, `Achievement.tsx:67`.
  - `#FAF7F0`: `Library.tsx:78`, `Vocabulary.tsx:71`.
  - `#FAF8F5`: `PhonicsPracticeView.tsx:271,300`.
  - `#F9F8F5`: theme cream, `DisplaySettingsProvider.tsx:110`.
  - `#FAF9FA`: `background` trong `tailwind.config.js`.
  - `#FFFDF8`: ô input ở Library/Vocabulary.

  Mã hex viết cứng xuất hiện trong 23 file `.tsx`; riêng `AudioPlayerCapsule.tsx` có 23 mã.
- **Font không thống nhất:** 170 lần `font-label` (Public Sans), 65 lần `font-headline` (Noto Serif), chỉ 24 lần `font-body`. Tailwind không có token cho Lexend/OpenDyslexic. `process.md` nói phonics "kế thừa font Lexend", nhưng `PhonicsPracticeView.tsx` dùng `font-headline` / `font-label`; chỉ `LetterDisplay.tsx:56` dùng Lexend.
- **Ba hệ điều hướng và ba menu tài khoản:** `Header.tsx`, `AppSidebar.tsx`, `ReadingNav.tsx` (thêm `StudioHeader.tsx` bỏ không). Logic bị lặp:
  - Hai hàm lấy chữ viết tắt cho kết quả khác nhau: `Header.tsx:12` lấy 2 chữ đầu, `ReadingNav.tsx:15` lấy 2 chữ cuối.
  - Logic "click ra ngoài thì đóng" viết 3 lần: Header dùng `mousedown` và không có Escape; ReadingNav và menu tóm tắt dùng `pointerdown` + Escape.
- **Lỗi điều hướng:**
  - Mục "Thư viện" trỏ tới `#thu-vien` thay vì `/library` (`mocks/navigation.ts:10`).
  - Dưới breakpoint `md`, header ẩn toàn bộ nav, chỉ còn icon Từ khó (`Header.tsx:104-107`), nên trên điện thoại không vào được Phonics, Thư viện, Thành tựu.
  - Danh sách nav thật lại nằm trong thư mục `mocks/`.
- **Thương hiệu lẫn lộn:** `index.html` ghi "Nhịp"; Header, Footer, `DESIGN.md` ghi "LexiEase"; README ghi "Multi-Profile Inclusive Reading Assistant". `document.title` không đổi theo trang.
- **Component dùng chung ít được dùng:** `Button` chỉ 5 file dùng, `Card` 1, `Badge` 1. Còn lại là `<button>` tự viết (Phonics 12, Vocabulary 9, SummaryPanel 9…). Toast có hai đường: event toàn cục trong `App.tsx` và `ToastNotice` cục bộ trong Phonics/Achievement.
- **Component quá lớn:** `MinimalReadingView.tsx` 940 dòng, khoảng 15 `useState` cùng logic tóm tắt, TTS, focus trap; `PhonicsPracticeView.tsx` 665 dòng. Còn sót hack mock `block.id === 'third-paragraph'` trong `ReadingText.tsx:311`.
- **Dark mode:** `tailwind.config.js` bật `darkMode: "class"` nhưng cả code chỉ có 1 lớp `dark:`. Theme tối chỉ tồn tại trong trang đọc.
- **Thiếu design system đúng nghĩa:** `frontend/design/DESIGN.md` mô tả token Material 3 với Inter / Noto Serif / Public Sans, nhưng không nhắc tới 5 theme đọc, font dyslexia hay token trang đọc. Không có nguồn token chung cho cả Tailwind và `THEMES`.

## 4. Vấn đề riêng cho người dyslexia

| Tiêu chí | Hiện trạng | Đánh giá |
|---|---|---|
| Font | 7 lựa chọn (Inter, Lexend, Atkinson, Verdana, Arial, Merriweather, OpenDyslexic). **Mặc định là Inter** (`DisplaySettingsProvider.tsx:54`), trong khi backend mặc định Lexend (`app/schemas/display_settings.py`). Tiêu đề bài (`MinimalReadingView.tsx:673`) và heading trong bài (`ReadingText.tsx:233`) luôn là Noto Serif, **không theo font người dùng chọn**. Merriweather (serif) có trong danh sách. | Cần sửa |
| Cỡ chữ | Dải 16–30px, mặc định 19px: tốt. Nhưng trích dẫn bị ép `text-lg` / `1.25rem` (`ReadingText.tsx:256-257`), bảng 0.82em, nên **không theo thanh trượt**. Ngoài trang đọc có 218 chỗ chữ ≤12px; `text-[10–11px]` ở `StrokeCustomizerModal.tsx` (13 chỗ), `Auth.tsx`, `SummaryPanel.tsx`, `AppearancePanel.tsx:76` (tên font 11px). | Một phần |
| Khoảng cách dòng | Dải 1.5–2.6, mặc định 2.1: tốt. Trích dẫn bị ép `leading-[1.9]`. | Tốt, có ngoại lệ |
| Giãn chữ / giãn từ | Giãn chữ 0–0.12em, mặc định 0.035em (thấp so với khuyến nghị BDA khoảng 0.12em). Giãn từ 0–0.4em nhưng **chỉ lưu localStorage**, không đồng bộ tài khoản. | Một phần |
| Độ rộng dòng | 560–760px (45–75ch), **mặc định 75ch, tức mức tối đa** (`DisplaySettingsProvider.tsx:59`). Khuyến nghị 60–70 ký tự. | Cần sửa mặc định |
| Màu nền | 5 theme (Kem, Bạc hà, Xanh êm, Xám đêm, Xanh đêm), **chỉ áp dụng trong `/reading`**. Các trang khác cố định nền kem. | Một phần |
| Độ tương phản | Trang đọc: 16:1 (cream), 12.7:1 (dark), tốt. Ngoài trang đọc: `text-outline` (#737784) trên nền kem chỉ **4.18:1** (dưới chuẩn AA 4.5), dùng 35 lần, thường ở chữ nhỏ; các biến thể `/40`, `/60`, `/70` còn thấp hơn. Rãnh công tắc khi tắt dùng `theme.border` #C3C6D5, chỉ **1.6:1** (dưới mức 3:1 cho thành phần UI) trong `ReadingAssistPanel.tsx:37`. | Cần sửa |
| Chữ nghiêng | Trích dẫn trong bài đọc luôn **in nghiêng** (`ReadingText.tsx:256-257`). Còn có italic ở `HeroSection.tsx:59`, `EditorialPhilosophySection.tsx:66`, `Auth.tsx:205` và phonics. | Cần sửa trong trang đọc |
| Gạch chân | Không có gạch chân trong thân bài; chỉ ở link và nút phụ (Vocabulary, FeedbackBanner, SummaryPanel). | Chấp nhận được |
| Căn đều hai bên | Không dùng `justify`; thân bài `text-left`. | Tốt |
| Chữ in hoa | 37 chỗ `uppercase` kèm giãn chữ rộng (overline 12px ở `MinimalReadingView.tsx:670`, nút "Đọc văn bản khác", nhãn Vocabulary). | Nên giảm |
| Đọc to (TTS) | Trang đọc dùng Web Speech API, có tô sáng từ đang đọc, tốc độ 0.8 / 1.0 / 1.2 / 1.5 (`lib/speech.ts:36`). **TTS máy chủ edge-tts tiếng Việt đã viết** (`lib/speech-proxy.ts`, `lib/server-speech.ts`, backend `tts.py`) **nhưng chưa được nối**: `useReaderSpeech.ts:5-11` chỉ dùng `SpeechController` của trình duyệt, nên máy không có giọng vi-VN sẽ không đọc được tiếng Việt. Tốc độ và giọng không được lưu (`useReaderSpeech.ts:82`); không có mức chậm 0.6–0.7. Thư viện từ khó không có nút nghe. **Phonics không phát ra tiếng:** mọi file âm trong `data/lessons/bai-01.json` là `/assets/audio/silence.wav`, và `usePhonicsAudio.ts:58` cố ý ẩn cảnh báo cho file này. | Nghiêm trọng |
| Tùy chỉnh hiển thị | Bảng điều khiển khá đầy đủ: thước đọc 1–3 dòng, tô b/d/p/q, chia đoạn. Nhưng chỉ có trong `/reading`; phần mô tả công dụng nằm trong thuộc tính `title` (`ReadingAssistPanel.tsx:23`) nên không hiện trên cảm ứng; không có xem trước "trước/sau"; dải giá trị FE (`LIMITS`) và BE (`display_settings.py`) khác nhau. | Một phần |
| Giữ ngữ cảnh | Tài liệu chỉ nằm trong bộ nhớ (`DocumentProvider.tsx`). Refresh `/reading` thì bị đẩy về trang chủ (`MinimalReadingView.tsx:442`) và mất vị trí đọc. | Nghiêm trọng với người đọc chậm |

## 5. Các file .md hiện có

| File | Nội dung | Tình trạng |
|---|---|---|
| `README.md` (gốc) | Hướng dẫn backend: cài đặt, migration, API, quy ước git, việc tồn đọng | **Lỗi thời và tự mâu thuẫn.** Bảng FR ghi FR-02/FR-04 "Chưa làm" dù đã có `text_extraction.py`, `tts.py`. Cây thư mục chỉ có users/display_settings. Ghi "Hiện có hai bảng" (thực tế còn vocabulary, gamification, pdf progress). Mục 6 vẫn dùng `X-User-Id` trong khi mục 9 nói đã chuyển sang JWT. Bảng font/theme chỉ có 4 font và 3 theme (thực tế 7 và 5). Vẫn ghi "Frontend (dự kiến)". |
| `process.md` (gốc) | Tiến độ tính năng Phonics (Phase 1, âm "m") | **Lỗi thời.** Liệt kê `am-m.json`, ListenAndChoose, SoundBoxes, KeywordCard (nay chỉ còn trong stories; màn hình dùng `bai-01`, ElkoninExercise, GuidedBlendingGrid). Trỏ tới `design/html/04-multisensory-learning.html` không tồn tại. Khẳng định có "fallback Web Audio" nhưng code không có. Link `docs/phonics-feature-spec.md`, `docs/process.md` không có trong repo (`/docs/` bị `.gitignore`). Tên là "Tiến độ Dự án" nhưng chỉ nói về phonics. |
| `frontend/README.md` | README mẫu của template Vite | Không liên quan dự án, nên thay. |
| `frontend/AGENTS.md` | Hướng dẫn ngắn cho dev/agent frontend | Link tới `../AGENTS.md`, `../docs/modules/frontend.md`, `../docs/modules/document-reader.md` đều bị `.gitignore`, nên **là link chết** với thành viên khác. |
| `frontend/AGENTS.md.txt` | Rỗng (0 byte) | **Trùng, không dùng**, nên xóa. |
| `frontend/design/DESIGN.md` | Design system lấy từ Stitch: màu, font, bo góc, bóng, layout, component | **Lệch với code:** không có 5 theme đọc, font dyslexia, token trang đọc. Component "ManuscriptCanvas" không còn. Mã project Stitch khác với `process.md`. |
| `frontend/src/stories/Configure.mdx` | Trang chào mặc định của Storybook | Mẫu có sẵn, nên xóa. |
| `alembic/README` | Một dòng mặc định của Alembic | Vô hại. |

**Trùng nhau:** `AGENTS.md` và `AGENTS.md.txt`. Thông tin design token lặp ở `DESIGN.md`, `process.md` và `tailwind.config.js`, mỗi nơi một kiểu.

## 6. 10 vấn đề quan trọng nhất

Xếp theo mức ảnh hưởng tới người dùng, nặng nhất trước.

1. **Bài học phonics không có âm thanh.** Học đa giác quan mất kênh nghe: mọi audio là `silence.wav` (`frontend/src/data/lessons/bai-01.json`) và lỗi bị ẩn (`frontend/src/hooks/usePhonicsAudio.ts:58`). Backend đã có TTS tiếng Việt nhưng không dùng.
2. **Đọc to phụ thuộc giọng của trình duyệt.** TTS máy chủ (`lib/speech-proxy.ts`, `lib/server-speech.ts`) chưa được nối vào `screens/MinimalReadingView/useReaderSpeech.ts`. Tốc độ và giọng không được lưu; thiếu mức chậm hơn 0.8 (`lib/speech.ts:36`).
3. **Tùy chỉnh hiển thị chỉ có trong trang đọc.** Trang chủ, Thư viện, Từ khó, Phonics, Thành tựu, Auth bỏ qua font, cỡ chữ, theme của người dùng (`context/DisplaySettingsProvider.tsx` chỉ được dùng trong `MinimalReadingView.tsx`).
4. **Mất tài liệu khi refresh.** `context/DocumentProvider.tsx` chỉ giữ trong bộ nhớ; `MinimalReadingView.tsx:442` đẩy về `/`; mất cả vị trí đọc.
5. **Mặc định typography chưa hợp với dyslexia, và có chỗ ghi đè lựa chọn của người dùng.** Mặc định Inter, 75ch, giãn chữ 0.035em (`DisplaySettingsProvider.tsx:53-61`). Tiêu đề và heading bị ép Noto Serif, trích dẫn bị ép in nghiêng và cỡ chữ cố định (`ReadingText.tsx:233,256-257`, `MinimalReadingView.tsx:673`).
6. **Tương phản thấp và chữ quá nhỏ ngoài trang đọc.** `text-outline` 4.18:1 (35 chỗ), 218 chỗ chữ ≤12px, 37 chỗ chữ in hoa giãn rộng, rãnh công tắc 1.6:1 (`ReadingAssistPanel.tsx:37`), mô tả chỉ nằm trong `title`.
7. **Không có design system thống nhất.** Ba cách viết style, 6 mã nền kem, hex viết cứng trong 23 file, Tailwind thiếu token Lexend/OpenDyslexic, `design/DESIGN.md` lệch với code.
8. **Điều hướng rời rạc và có lỗi.** Ba thanh nav khác nhau (`Header.tsx`, `AppSidebar.tsx`, `ReadingNav.tsx`) với menu tài khoản viết lặp; link "Thư viện" sai (`mocks/navigation.ts:10`); không có nav trên mobile (`Header.tsx:104-107`); tên thương hiệu "Nhịp" và "LexiEase" lẫn lộn (`index.html`).
9. **Code khó bảo trì cho nhóm 4 người.** `MinimalReadingView.tsx` dài 940 dòng, `theme` bị truyền qua prop khắp nơi; khoảng 13 file không dùng tới (7 component phonics, `StudioHeader.tsx`, 3 file lib, `src/stories/`); hack `third-paragraph` (`ReadingText.tsx:311`); component chung (`Button`, `Card`) gần như không được dùng.
10. **Tài liệu lỗi thời, nhiều link chết.** `README.md` tự mâu thuẫn, `process.md` sai hiện trạng, `frontend/AGENTS.md` trỏ vào file bị gitignore, `frontend/README.md` là template, `AGENTS.md.txt` rỗng. Mặc định và giới hạn display settings giữa FE và BE cũng khác nhau (`DisplaySettingsProvider.tsx:17-23` so với `app/schemas/display_settings.py`).

## 7. Thứ tự sửa gợi ý

1. Nối TTS máy chủ cho phonics và trang đọc.
2. Đưa `DisplaySettingsProvider` lên áp dụng cho toàn app.
3. Lưu tài liệu đang đọc vào sessionStorage hoặc IndexedDB.
4. Gom token vào một nguồn chung và dọn code chết.
5. Cập nhật `README.md` và `DESIGN.md`.

## 8. Cách kiểm chứng

- Chạy `npm run dev` trong `frontend/`, mở `/phonics` và bấm "Nghe": không có âm thanh.
- Mở trình duyệt không có giọng vi-VN, bấm Play ở `/reading`.
- Đổi font sang OpenDyslexic ở `/reading`, rồi mở `/library`: font không đổi.
- Refresh `/reading`: bị đẩy về trang chủ.
- Dán văn bản có trích dẫn: trích dẫn in nghiêng và không theo thanh trượt cỡ chữ.
- Chạy Storybook addon-a11y hoặc Lighthouse trên `/` và `/vocabulary` để xác nhận lỗi tương phản.

---

## 9. Ghi chú review phần Phonics (2026-12-07)

**Đã hoàn thành:**
- **Nội dung 28 bài học (`bai-01` – `bai-28`):** bổ sung dữ liệu 4 bước cho `bai-02` đến `bai-28` trong `frontend/src/data/lessons/allLessons.ts` theo giáo trình `docs/phonics-feature-spec.md`, nối động vào `PhonicsPracticeView.tsx` và `usePhonicsLessonState.ts`.
- **Hỗ trợ chữ ghép và vần dài:** `StrokeGuide.tsx` ghép nét từ `GLYPHS` cho chữ nhiều ký tự; `GuidedBlendingGrid.tsx` tô màu đúng phần phụ âm ghép; `ElkoninExercise.tsx` thêm dấu `ngã` (`◌̃`) và mở rộng chiều rộng ô/thẻ cho vần dài.
- **Điều hướng tự do:** `LessonStepper.tsx`, `PhonicsFooterNav.tsx` và `usePhonicsLessonState.ts` cho phép chuyển bước và qua bài tập mà không bắt buộc làm đúng trước.
- **Tinh gọn UI Bước 1 & Bước 3:** bỏ badge thời lượng ở `PhonicsHeader.tsx`, bỏ dòng hướng dẫn `hearing` ở `Step3HeaderBar.tsx`, bỏ icon trang trí ở `Step1MultisensorySection.tsx`, thay nhãn phím `Space` / `Enter` bằng icon `space_bar` / `keyboard_return`.
- **Đơn giản hoá nét vẽ:** bỏ `StrokeCustomizerModal` khỏi Bước 1, cố định tốc độ `0.5`, độ dày `14px`, màu nét theo `text-primary` của theme, chỉ giữ chọn kiểu hiển thị chữ mẫu (`Lexend`, `Không chân`, `Đều nét`).

**Điểm còn mở / lưu ý:**
- File âm thanh trong `bai-01.json` và `allLessons.ts` vẫn trỏ tới `/assets/audio/silence.wav` (cần nối TTS hoặc file thu âm thật).
- `docs/design/pages/phonics.md` vẫn còn mô tả cũ về chip thời lượng, bảng tuỳ chỉnh nét và khoá bước chưa tới — cần cập nhật lại cho khớp code nếu nhóm chốt giữ thay đổi này.
- `npm run lint` toàn repo còn 3 lỗi có sẵn ở `frontend/src/screens/MinimalReadingView/components/ReadingPanel.tsx` và `SummaryPanel.tsx`; các file Phonics đã sửa đều qua ESLint, `npx tsc -b`, và `vitest run` (26 file test, 107 passed | 2 expected fail).
