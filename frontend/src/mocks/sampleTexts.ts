// Văn bản mẫu cho hàng chip "Thử với" ở Hero trang chủ: bấm là điền sẵn vào ô nhập để đọc thử.
// Nội dung tự viết, ngắn, không phải tin tức thật.
export interface SampleText {
  id: string;
  label: string;
  icon: string;
  text: string;
}

export const sampleTexts: SampleText[] = [
  {
    id: 'story',
    label: 'Truyện ngắn',
    icon: 'auto_stories',
    text:
      'Chiều hôm ấy, Lan ngồi bên cửa sổ đọc lại lá thư của bà. Nét chữ nghiêng nghiêng, có chỗ nhòe vì mưa. ' +
      'Lan đọc thật chậm từng dòng, như sợ bỏ sót một lời dặn nào đó. Ngoài sân, cây bàng già vẫn đứng yên, ' +
      'lá đỏ rụng đầy một góc. Đọc xong, Lan gấp lá thư lại và đặt nó vào cuốn sổ nhỏ, nơi cô cất những điều quý nhất.',
  },
  {
    id: 'article',
    label: 'Bài báo',
    icon: 'newspaper',
    text:
      'Mùa mưa ở miền Nam thường bắt đầu vào khoảng tháng Năm và kéo dài đến tháng Mười Một. ' +
      'Những cơn mưa thường đến nhanh vào buổi chiều rồi tạnh sau một hai giờ. ' +
      'Người dân quen mang theo áo mưa mỏng khi ra đường, và nhiều quán nhỏ dựng thêm mái che trước cửa. ' +
      'Với nông dân, mùa mưa là lúc gieo trồng lúa và rau màu sau những tháng khô hạn.',
  },
  {
    id: 'lesson',
    label: 'Bài học',
    icon: 'school',
    text:
      'Quang hợp là quá trình cây xanh dùng ánh sáng mặt trời để biến nước và khí cacbonic thành chất dinh dưỡng. ' +
      'Quá trình này diễn ra chủ yếu ở lá, nhờ một chất màu xanh gọi là diệp lục. ' +
      'Trong lúc quang hợp, cây thải ra khí oxy. Vì vậy, cây xanh giúp không khí quanh ta trong lành hơn.',
  },
];
