import React from 'react';
import { Link } from 'react-router-dom';
import { Header, Footer } from '../../components/layout';

// Mỗi mục mô tả một công cụ đang có; bổ sung tính năng vào nhóm phù hợp.
const FEATURE_GROUPS = [
  {
    id: 'reading-display',
    title: 'Nhìn và theo dõi văn bản',
    features: [
      {
        icon: 'format_size',
        title: 'Chỉnh chữ theo mắt bạn',
        text: 'Chỉnh cỡ chữ 16–30px, khoảng cách dòng, chữ, từ và độ rộng trang trong bảng Giao diện của trang đọc.',
      },
      {
        icon: 'font_download',
        title: 'Phông dễ đọc',
        text: 'Chọn Inter, Lexend, Verdana, Arial, Merriweather hoặc OpenDyslexic cho văn bản đang đọc.',
      },
      {
        icon: 'palette',
        title: '6 màu nền',
        text: 'Đổi nền toàn ứng dụng giữa Trắng, Kem ấm, Bạc hà, Xanh êm, Tối và Đen.',
      },
      {
        icon: 'center_focus_strong',
        title: 'Thước đọc',
        text: 'Giữ sáng 1–3 dòng, chỉnh độ mờ xung quanh và dùng phím lên, xuống để đưa từng dòng vào thước.',
      },
      {
        icon: 'spellcheck',
        title: 'Phân biệt b, d, p, q',
        text: 'In đậm và tô nền riêng cho các chữ dễ nhầm khi bật công cụ trong bảng Hỗ trợ đọc.',
      },
      {
        icon: 'view_agenda',
        title: 'Chia đoạn và đánh số',
        text: 'Hiển thị từng đoạn trong khung có số thứ tự để dễ theo dõi khi bật trong bảng Hỗ trợ đọc.',
      },
    ],
  },
  {
    id: 'listening-learning',
    title: 'Nghe, hiểu và luyện đọc',
    features: [
      {
        icon: 'volume_up',
        title: 'Nghe đọc to',
        text: 'Nghe văn bản, theo dõi từ được tô sáng và chỉnh giọng, tốc độ, âm lượng đọc.',
      },
      {
        icon: 'dictionary',
        title: 'Giải nghĩa và lưu từ khó',
        text: 'Bôi chọn từ để nghe, xem nghĩa theo ngữ cảnh và lưu vào mục Từ khó để xem lại.',
      },
      {
        icon: 'summarize',
        title: 'Tóm tắt văn bản',
        text: 'Xem các ý chính của văn bản dài trong bảng Tóm tắt và nghe riêng từng ý.',
      },
      {
        icon: 'quiz',
        title: 'Câu hỏi đọc hiểu',
        text: 'Trả lời câu hỏi về bài đọc, xem giải thích đáp án và quay lại câu nguồn để đối chiếu.',
      },
      {
        icon: 'school',
        title: 'Học đa giác quan',
        text: 'Kết hợp nhìn nét chữ, nghe âm mẫu, viết theo bằng tay, ghép âm và chọn từ trong bài học.',
      },
      {
        icon: 'mic',
        title: 'Luyện đọc bằng micro',
        text: 'Đăng nhập để thu đọc từ hoặc từng câu, nghe lại bản thu và xem lời nhận dạng để đối chiếu.',
      },
      {
        icon: 'history',
        title: 'Tiếp tục và ôn bài',
        text: 'Tiếp tục phần chưa làm, chọn mục muốn luyện lại và xem kết quả riêng của từng hoạt động trong bài học.',
      },
    ],
  },
  {
    id: 'focus-interaction',
    title: 'Tập trung và thao tác',
    features: [
      {
        icon: 'notifications_active',
        title: 'Chế độ nhắc nhở',
        text: 'Bật và hiệu chuẩn webcam trong bảng Hỗ trợ đọc để nhận gợi ý đọc tiếp; ảnh camera được xử lý trong trình duyệt.',
      },
      {
        icon: 'motion_photos_off',
        title: 'Giảm chuyển động',
        text: 'Tắt hiệu ứng theo cài đặt của thiết bị hoặc bật “Luôn giảm chuyển động” trong Cài đặt → Giao diện.',
      },
      {
        icon: 'keyboard',
        title: 'Dùng bằng bàn phím',
        text: 'Dùng Tab, Shift+Tab, Enter để chọn công cụ, phím mũi tên để chỉnh thanh trượt và Esc để đóng hộp thoại.',
      },
    ],
  },
];

export const Accessibility: React.FC = () => (
  <div className="min-h-screen bg-background font-body text-on-surface flex flex-col">
    <Header />
    <main className="w-full flex-1 mx-auto max-w-4xl px-6 pb-20 pt-32 lg:px-12">
      <h1 className="font-headline text-4xl sm:text-5xl font-bold tracking-display text-on-surface">Trợ năng</h1>
      <p className="mt-4 max-w-prose text-lg text-on-surface-variant leading-relaxed">
        Những công cụ hiện có giúp bạn tùy chỉnh cách đọc, nghe và học trên LexiEase.
      </p>

      <div className="mt-12 space-y-12">
        {FEATURE_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={group.id}>
            <h2 id={group.id} className="text-2xl font-strong text-on-surface">{group.title}</h2>
            <ul role="list" className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {group.features.map((feature) => (
                <li key={feature.title} className="flex gap-4">
                  <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-container-low text-primary">
                    <span className="material-symbols-outlined text-[22px]">{feature.icon}</span>
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-strong text-on-surface">{feature.title}</h3>
                    <p className="mt-1 text-base text-on-surface-variant leading-relaxed">{feature.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-14 text-base text-on-surface-variant leading-relaxed">
        Gặp chỗ khó dùng?{' '}
        <Link to="/gop-y" className="inline-flex min-h-11 items-center rounded-control font-emphasis text-primary underline underline-offset-4 hover:text-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Gửi góp ý cho chúng tôi
        </Link>
        .
      </p>
    </main>
    <Footer />
  </div>
);
