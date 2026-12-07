# Quy ước code frontend

Đọc khi viết code trong `frontend/`. Màu, chữ, component giao diện: xem `docs/design/DESIGN.md` (chung) và `docs/design/pages/` (từng trang).

Quy ước dưới đây lấy theo cách đang dùng nhiều nhất trong code. Chỗ nào đổi so với code cũ thì có ghi rõ.

## 1. Lệnh

Chạy trong `frontend/`:

| Lệnh | Việc |
|---|---|
| `npm ci` | Cài thư viện đúng theo `package-lock.json` |
| `npm run dev` | Chạy ở http://localhost:5173 |
| `npm run lint` | ESLint |
| `npx tsc -b` | Kiểm tra kiểu (cũng là bước đầu của `npm run build`) |
| `npm run test` | Vitest + React Testing Library |
| `npm run storybook` | Storybook ở http://localhost:6006 |
| `npx playwright test` | Test e2e trong `e2e/` (tự chạy `npm run dev`) |

Biến môi trường (đặt trong `frontend/.env.local`, không commit):
- `VITE_API_URL`: địa chỉ backend, mặc định `http://localhost:8000`.
- `VITE_API_PREFIX`: mặc định `/api/v1`.
- `VITE_FEEDBACK_EMAIL`: địa chỉ nhận góp ý của trang `/gop-y` (để trống thì nút Gửi bị khóa).

Backend phải cho phép `http://localhost:5173` trong `BACKEND_CORS_ORIGINS` (file `.env` ở gốc).

## 2. Cấu trúc thư mục

```
frontend/src/
├── App.tsx                 # khai báo mọi route
├── main.tsx                # gắn Provider, nạp font
├── index.css               # Tailwind + style nền chung
├── theme.css               # màu 6 theme, sinh bằng scripts/theme/gen_theme.py, không sửa tay
├── screens/<Ten>/          # mỗi màn hình một thư mục
│   ├── <Ten>.tsx           # component màn hình
│   ├── sections/           # các phần của trang dài (trang chủ)
│   └── components/         # component chỉ màn này dùng
├── components/
│   ├── common/             # UI dùng chung, không biết nghiệp vụ (Button, Card, Input…)
│   ├── layout/             # khung trang, điều hướng (Header, Footer, AppSidebar)
│   ├── settings/           # cửa sổ Cài đặt (SettingsDialog và các tab)
│   └── <miền>/             # component theo nghiệp vụ: phonics/, reading/ (có AppearancePanel), vocabulary/
├── config/                 # thông tin chung (ghi công, thành viên nhóm, email góp ý)
├── context/                # Provider dùng chung
├── hooks/                  # hook dùng ở nhiều màn
├── lib/                    # logic thuần, gọi API, không JSX
├── data/                   # nội dung thật (bài học, dữ liệu glyph)
├── mocks/                  # dữ liệu mẫu cho story và test
├── types/                  # kiểu dùng chung
└── test/setup.ts           # cấu hình Vitest
```

- Component chỉ một màn dùng: đặt trong `screens/<Ten>/components/`. Khi màn thứ hai cần thì chuyển lên `components/`.
- Hook chỉ một màn dùng: đặt cạnh màn đó (ví dụ `screens/MinimalReadingView/useReaderSpeech.ts`).
- `mocks/` không được dùng trong code chạy thật. **Đổi so với hiện tại:** menu điều hướng đang nằm ở `mocks/navigation.ts`; khi sửa điều hướng thì chuyển sang `src/config/navigation.ts`.

## 3. Đặt tên

| Loại | Quy ước | Ví dụ |
|---|---|---|
| Component | `PascalCase.tsx`, tên file trùng tên component | `FeedbackBanner.tsx` |
| Màn hình | `screens/<Ten>/<Ten>.tsx` | `screens/Library/Library.tsx` |
| Hook | `useTenHook.ts` | `useVocabulary.ts` |
| File trong `lib/` | `kebab-case.ts` | `text-selection.ts` |
| Context | `<Ten>Provider.tsx` + `<ten>-context.ts` | `AuthProvider.tsx`, `auth-context.ts` |
| Test | `<file>.test.ts(x)` cạnh file được test | `ReadingText.test.tsx` |
| Story | `<Component>.stories.tsx` cạnh component | `Button.stories.tsx` |
| Props | `interface <Component>Props`, export cùng component | `ButtonProps` |

## 4. Viết component

```tsx
import React from 'react';

export interface WordChipProps {
  word: string;
  selected?: boolean;
  onSelect: (word: string) => void;
}

// Một chip từ vựng trong danh sách từ khó.
export const WordChip: React.FC<WordChipProps> = ({ word, selected = false, onSelect }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={() => onSelect(word)}
    className={`min-h-[44px] rounded-xl px-4 font-label text-base ${
      selected ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'
    }`}
  >
    {word}
  </button>
);
```

- Khai báo `export const Ten: React.FC<TenProps>`, export có tên. Không `export default` (trừ `App`).
- Class có điều kiện viết bằng template string; chưa dùng `clsx`.
- Thư mục có `index.ts` (`components/common`, `components/layout`, `components/phonics`, `context`, `screens`) thì thêm export vào đó và import qua thư mục.
- Màn hình dài hơn 400 dòng thì tách hook (logic) hoặc section (giao diện).
- Không tạo file CSS mới. Style viết bằng class Tailwind; style chung thật sự cần CSS thì báo nhóm để thêm vào `index.css`. Ngoại lệ: `src/theme.css` do `frontend/scripts/theme/gen_theme.py` sinh ra, không sửa tay.
- Màu dùng class token (`bg-surface-container-low`, `text-on-surface`…). Trang đọc, Từ khó còn code cũ tô màu bằng `style={{ color: theme.x }}` theo vai trò `THEMES` (mỗi vai trò trỏ về token, xem `docs/design/DESIGN.md` mục 2.6); code mới không viết thêm kiểu này, không truyền prop `theme` mới.

## 5. State và dữ liệu

| Cần | Dùng |
|---|---|
| Người dùng đăng nhập, đăng xuất | `useAuth()` (`context/AuthProvider.tsx`) |
| Cài đặt hiển thị (font, cỡ chữ, theme) | `useDisplaySettings()` (`context/DisplaySettingsProvider.tsx`) |
| Tài liệu đang đọc | `useDocument()` (`context/DocumentProvider.tsx`) |
| State chỉ một màn | `useState` / hook riêng của màn |

- Chỉ có 3 context trên. Muốn thêm context mới thì báo nhóm.
- Khoá localStorage đang dùng: `token`, `display-settings`, `display-assist-settings`, `reader-nav-collapsed`, `lexiease:vocabulary:guest:v1`, `lexiease:phonics:guest-completed`. Khoá mới đặt dạng `lexiease:<tính-năng>:<tên>` và khai báo thành hằng số.

## 6. Gọi backend

- Mọi request đi qua `apiRequest` trong `lib/api.ts`: nó tự gắn base URL, token, `Content-Type` và đổi lỗi thành `ApiError` (có `status`).
- Thêm API mới: viết hàm và kiểu dữ liệu trong `lib/api.ts` (hoặc file `lib/<tính-năng>.ts` gọi `apiRequest`), không gọi `fetch` trực tiếp trong component.
- JSON giữa frontend và backend dùng camelCase.
- Chữ báo lỗi hiện cho người dùng bằng tiếng Việt, nói được người dùng cần làm gì tiếp.

## 7. Route

- Khai báo trong `App.tsx`. Màn hình mới export qua `screens/index.ts`.
- Đường dẫn tiếng Anh, chữ thường, gạch nối: `/reading`, `/phonics/:lessonId`.

## 8. Test và story

- Logic trong `lib/` và hook: có test Vitest.
- Component trong `components/common/`: có story (Storybook) và test hành vi chính (bấm, bàn phím, `aria-*`).
- Tìm phần tử theo vai trò và nhãn (`getByRole('button', { name: 'Nghe' })`), không theo class.
- Luồng quan trọng nhiều màn (mở tài liệu → đọc → tra từ): thêm test Playwright trong `e2e/`.

## 9. Trợ năng trong code

- Dùng thẻ đúng nghĩa: `<button>` để bấm, `<a>`/`<Link>` để chuyển trang, `<h1>`…`<h3>` theo thứ tự.
- Mỗi màn có đúng một `<h1>`.
- Ô nhập có `<label>` (hoặc `aria-label`). Icon trang trí có `aria-hidden="true"`.
- Nội dung thay đổi tự động (kết quả tra từ, thông báo) đặt trong vùng `role="status"` hoặc `aria-live="polite"`.

## 10. Code không dùng nữa

Các file sau không màn hình nào dùng. Không import, không sửa thêm; sẽ xoá ở bước dọn code:
- `components/layout/StudioHeader.tsx`.
- `src/stories/` (mẫu mặc định của Storybook).
- `data/lessons/am-m.json` và object `lessonCatalog`: màn hình Phonics chỉ dùng `bai01Lesson` (`bai-01.json`).
