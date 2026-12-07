import React from 'react';
import { Link } from 'react-router-dom';
import { Header, Footer } from '../../components/layout';

// Mỗi mục ứng với một tính năng có thật trong app; sửa danh sách này khi tính năng thay đổi.
const FEATURES = [
  {
    icon: 'format_size',
    title: 'Chỉnh chữ theo mắt bạn',
    text: 'Cỡ chữ 16–30px, khoảng cách dòng, khoảng cách chữ, khoảng cách từ và độ rộng trang.',
  },
  {
    icon: 'font_download',
    title: 'Phông dễ đọc',
    text: 'Atkinson Hyperlegible, Lexend, OpenDyslexic, Inter, Verdana, Arial, Merriweather.',
  },
  {
    icon: 'palette',
    title: '6 màu nền',
    text: 'Trắng, Kem ấm, Bạc hà, Xanh êm, Tối, Đen. Chữ và nền đạt tương phản tối thiểu 4.5:1 (WCAG AA).',
  },
  {
    icon: 'center_focus_strong',
    title: 'Chế độ tập trung',
    text: 'Làm mờ phần còn lại, chỉ để sáng 1–3 dòng đang đọc.',
  },
  {
    icon: 'volume_up',
    title: 'Nghe đọc to',
    text: 'Đọc văn bản thành tiếng, chọn được giọng và tốc độ.',
  },
  {
    icon: 'menu_book',
    title: 'Giải nghĩa và tóm tắt',
    text: 'Bôi chọn từ khó để xem nghĩa theo ngữ cảnh; tóm tắt đoạn dài.',
  },
  {
    icon: 'motion_photos_off',
    title: 'Giảm chuyển động',
    text: 'Khi máy bật giảm chuyển động, mọi hiệu ứng đều tắt.',
  },
  {
    icon: 'keyboard',
    title: 'Dùng bằng bàn phím',
    text: 'Mọi nút dùng được bằng Tab và Enter, có viền rõ khi đang chọn.',
  },
];

export const Accessibility: React.FC = () => (
  <div className="min-h-screen bg-background font-body text-on-surface flex flex-col">
    <Header />
    <main className="w-full flex-1 mx-auto max-w-4xl px-6 pb-20 pt-32 lg:px-12">
      <h1 className="font-headline text-4xl sm:text-5xl/heading font-bold leading-heading tracking-display text-on-surface">Trợ năng</h1>
      <p className="mt-4 max-w-2xl text-lg text-on-surface-variant leading-relaxed">
        LexiEase được làm cho người khó đọc. Đây là những gì bạn có thể chỉnh.
      </p>

      <ul className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="flex gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-container-low text-primary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{feature.icon}</span>
            </span>
            <div>
              <h2 className="text-lg font-strong text-on-surface">{feature.title}</h2>
              <p className="mt-1 text-base text-on-surface-variant leading-relaxed">{feature.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-14 text-base text-on-surface-variant">
        Gặp chỗ khó dùng?{' '}
        <Link to="/gop-y" className="font-emphasis text-primary underline underline-offset-4 hover:text-primary-container">
          Gửi góp ý cho chúng tôi
        </Link>
        .
      </p>
    </main>
    <Footer />
  </div>
);
