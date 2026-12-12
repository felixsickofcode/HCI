import type { QuestionBank } from '../lib/reading-review';

/**
 * Ngân hàng câu hỏi ôn đọc hiểu cho 3 bài đọc mẫu (mục 4.1 của kế hoạch dự án).
 *
 * Mỗi ngân hàng gồm 7 câu:
 * - 1 câu ý chính (kind `main_idea`) cho toàn bài.
 * - 4 câu theo đoạn: mỗi đoạn `block-1`..`block-4` có đúng 1 câu với căn cứ
 *   chính ở đó, trong đó có 1 câu nghĩa từ trong ngữ cảnh (có `askedPhrase`)
 *   và 1 câu suy luận nối ý giữa hai đoạn (evidence gồm 2 mục).
 * - 2 câu thử lại tương đương đặt cuối ngân hàng: cùng kind, cùng kỹ năng với
 *   câu gốc nhưng đổi ví dụ/dữ kiện, ưu tiên cho câu từ vựng và câu suy luận.
 *
 * Mọi trích dẫn giữ nguyên từng ký tự so với phần thân bài đọc trong
 * `lib/articles.ts` (sau khi qua pipeline `normalizePastedText` +
 * `parseTextBlocks`). `contentVersion` khớp giá trị pipeline đã duyệt.
 */
export const readingQuestionBanks: QuestionBank[] = [
  // --- Bài: Bí ẩn của đại dương và những sinh vật phát quang ----------------
  {
    articleId: 'bien-phat-quang',
    contentVersion: 'b34e775ddd5a6918b67ed4c3f7c7f53fc3169947889d2d3a2e35d7a7d4f1d4ce',
    questions: [
      {
        // Ý chính toàn bài: phát quang sinh học vừa đẹp vừa là ngôn ngữ sinh tồn.
        id: 'bpq-main',
        articleId: 'bien-phat-quang',
        kind: 'main_idea',
        prompt: 'Ý chính của toàn bài là gì?',
        choices: [
          { id: 'b', text: 'Ánh sáng phát quang chỉ xuất hiện ở những con sóng gần bờ vào ban đêm.' },
          { id: 'c', text: 'Con người đã chế tạo được đèn chiếu sáng đáy đại dương.' },
          { id: 'a', text: 'Hiện tượng phát quang sinh học ở biển sâu vừa làm đẹp vừa là công cụ sinh tồn của muôn loài.' },
          { id: 'd', text: 'Biển sâu hoàn toàn tĩnh mịch và không có sự sống.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-1',
            quote:
              'Hiện tượng phát quang sinh học không chỉ là tấm áo rực rỡ, mà là ngôn ngữ sinh tồn tối thượng của muôn loài.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 1 chốt: phát quang sinh học “không chỉ là tấm áo rực rỡ, mà là ngôn ngữ sinh tồn tối thượng của muôn loài”; các đoạn sau bàn màu sắc, hóa học và ý nghĩa của thứ ánh sáng ấy.',
          },
          b: {
            hint: 'Sóng sáng bên bờ vịnh chỉ là một hình ảnh ở đoạn cuối; hãy đọc lại câu cuối đoạn 1 xem ánh sáng này là của ai.',
          },
          c: {
            hint: 'Bài chỉ nói ánh sáng của sinh vật; hãy đọc lại cụm “tự thắp lên” ở đoạn 1.',
          },
          d: {
            hint: 'Đoạn 1 nói tầng nước sâu “không hề biến thành một cõi hoang vu tĩnh mịch”; hãy đọc lại câu đầu bài.',
          },
        },
      },
      {
        // Chi tiết đoạn 1: độ sâu ánh sáng mặt trời mất hẳn.
        id: 'bpq-detail-b1',
        articleId: 'bien-phat-quang',
        kind: 'detail',
        prompt: 'Theo đoạn 1, ánh sáng mặt trời hoàn toàn mất đi từ độ sâu bao nhiêu?',
        choices: [
          { id: 'a', text: 'Vượt quá hai trăm mét.' },
          { id: 'b', text: 'Chưa đầy hai mươi mét.' },
          { id: 'c', text: 'Khoảng hai nghìn mét.' },
          { id: 'd', text: 'Ngay dưới mặt nước vài mét.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-1',
            quote:
              'Khi ánh sáng mặt trời hoàn toàn vụt tắt ở độ sâu vượt quá hai trăm mét, hành tinh của chúng ta không hề biến thành một cõi hoang vu tĩnh mịch.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 1 viết ánh sáng mặt trời “hoàn toàn vụt tắt ở độ sâu vượt quá hai trăm mét”.',
          },
          b: {
            hint: 'Hai mươi là con số phần trăm ở đoạn 2; hãy đọc lại số mét trong câu đầu đoạn 1.',
          },
          c: {
            hint: 'Con số trong bài nhỏ hơn nhiều; hãy tìm cụm “vượt quá … mét” ở câu đầu đoạn 1.',
          },
          d: {
            hint: 'Nếu chỉ vài mét thì vùng biển ban ngày vẫn còn sáng; hãy đọc lại câu đầu đoạn 1.',
          },
        },
      },
      {
        // Nghĩa từ trong ngữ cảnh: “ánh sáng lạnh”.
        id: 'bpq-vocab-b2',
        articleId: 'bien-phat-quang',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 2, cụm từ “ánh sáng lạnh” nói về loại ánh sáng nào?',
        askedPhrase: 'ánh sáng lạnh',
        choices: [
          { id: 'b', text: 'Ánh sáng do con người thắp lên dưới đáy biển.' },
          { id: 'c', text: 'Ánh sáng chỉ có duy nhất một màu xanh lam.' },
          { id: 'd', text: 'Ánh sáng mặt trời xuyên xuống vùng nước sâu.' },
          { id: 'a', text: 'Ánh sáng gần như không sinh nhiệt, phần lớn năng lượng tỏa ra dưới dạng sáng.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Khác biệt với ánh đèn nhân tạo nóng rực, nguồn quang năng dưới đáy đại dương hoàn toàn là một dạng ánh sáng lạnh.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Câu kế tiếp giải thích: “Chưa đầy hai mươi phần trăm năng lượng bị chuyển hóa thành nhiệt; phần còn lại tỏa ra…” — tức “lạnh” vì hầu như không sinh nhiệt.',
          },
          b: {
            hint: 'Câu đầu đoạn 2 nói nguồn sáng này khác với “ánh đèn nhân tạo”; hãy đọc lại xem nó tự nhiên hay do người chế tạo.',
          },
          c: {
            hint: 'Đoạn nhắc hai sắc màu “xanh lam hoặc lục ngọc”; hãy đọc câu kế tiếp xem ánh sáng tỏa ra những màu nào.',
          },
          d: {
            hint: 'Đoạn 1 đã nói ánh sáng mặt trời vụt tắt ở độ sâu này; hãy đọc lại câu đầu đoạn 2.',
          },
        },
        retryQuestionId: 'bpq-vocab-b2-retry',
      },
      {
        // Chi tiết đoạn 3: cặp chất tạo phản ứng phát quang.
        id: 'bpq-detail-b3',
        articleId: 'bien-phat-quang',
        kind: 'detail',
        prompt: 'Theo đoạn 3, phản ứng phát quang cần sự kết hợp của hai chất nào?',
        choices: [
          { id: 'b', text: 'Phân tử oxy và các photon lấp lánh.' },
          { id: 'a', text: 'Hợp chất hữu cơ luciferin và chất xúc tác luciferase.' },
          { id: 'c', text: 'Bước sóng ngắn và khối nước dày đặc.' },
          { id: 'd', text: 'Sứa lược và tôm sâu thẳm.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-3',
            quote:
              'Bí mật hóa học của vũ điệu này nằm ở sự kết hợp giữa hợp chất hữu cơ luciferin và chất xúc tác enzyme luciferase.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 3 viết “bí mật hóa học … nằm ở sự kết hợp giữa hợp chất hữu cơ luciferin và chất xúc tác enzyme luciferase”.',
          },
          b: {
            hint: 'Oxy và photon có được nhắc tới nhưng không phải cặp chất kết hợp nhau; hãy tìm chữ “kết hợp” trong đoạn 3.',
          },
          c: {
            hint: 'Bước sóng và khối nước thuộc về đoạn 2; hãy đọc lại câu đầu đoạn 3.',
          },
          d: {
            hint: 'Sứa lược và tôm là những con vật dùng ánh sáng, không phải chất tạo phản ứng; hãy tìm cụm “hợp chất” ở đoạn 3.',
          },
        },
      },
      {
        // Suy luận nối ý đoạn 4 và đoạn 3: đốm sáng bên bờ vịnh là dấu hiệu sự sống biển sâu.
        id: 'bpq-inf-b4',
        articleId: 'bien-phat-quang',
        kind: 'inference',
        prompt: 'Từ đoạn 3 và đoạn 4, những đốm sáng li ti bên bờ vịnh nói lên điều gì?',
        choices: [
          { id: 'b', text: 'Đó là đèn pha từ tàu thuyền phản chiếu trên mặt nước.' },
          { id: 'c', text: 'Đó là phản ứng hóa học của nước biển, không liên quan tới sinh vật nào.' },
          { id: 'a', text: 'Phía sau chúng là sự sống bền bỉ của các sinh vật biển sâu, không chỉ là cảnh đẹp.' },
          { id: 'd', text: 'Đó là tín hiệu kêu cứu của những loài bị mắc cạn gần bờ.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-4',
            quote:
              'Những đốm sáng li ti chớp tắt khi bàn tay khuấy nhẹ làn nước mát lạnh chính là lời nhắc nhở dịu dàng về sức sống bền bỉ đang diễn ra mỗi giây phút dưới đáy sâu khôn cùng.',
          },
          {
            segmentId: 'block-3',
            quote:
              'Từ loài sứa lược mong manh như pha lê cho đến những bầy tôm sâu thẳm, chúng dùng thứ ánh sáng ấy để ngụy trang, xua đuổi kẻ săn mồi hoặc tìm kiếm tri kỷ trong cõi mịt mùng.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 4 gọi đốm sáng là “lời nhắc nhở dịu dàng về sức sống bền bỉ” dưới đáy sâu; đoạn 3 cho thấy chính các sinh vật dùng ánh sáng ấy để ngụy trang, tự vệ và tìm bạn đời.',
          },
          b: {
            hint: 'Bài không nhắc đèn của con người; hãy đọc lại cụm “sức sống … dưới đáy sâu” ở đoạn 4.',
          },
          c: {
            hint: 'Đoạn 3 kể phản ứng hóa học diễn ra trong cơ thể sinh vật (luciferin, luciferase); hãy đọc lại câu cuối đoạn 3.',
          },
          d: {
            hint: 'Hãy đọc lại tính từ đi cùng “lời nhắc nhở” ở câu cuối đoạn 4: đó có phải tiếng kêu nguy hiểm không?',
          },
        },
        retryQuestionId: 'bpq-inf-b4-retry',
      },
      {
        // Câu thử lại của bpq-vocab-b2: cùng kỹ năng, đổi sang từ “ngự trị”.
        id: 'bpq-vocab-b2-retry',
        articleId: 'bien-phat-quang',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 2, từ “ngự trị” gần nghĩa với ý nào?',
        askedPhrase: 'ngự trị',
        choices: [
          { id: 'b', text: 'Bị lấn át, chìm trong bóng tối.' },
          { id: 'a', text: 'Làm chủ, chiếm vai trò chủ đạo.' },
          { id: 'c', text: 'Xuất hiện rồi tan rất nhanh.' },
          { id: 'd', text: 'Sinh ra nhiệt lượng cao.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Hai gam màu này ngự trị bởi chúng sở hữu bước sóng ngắn nhất, cho phép ánh sáng xuyên qua khối nước dày đặc mà không bị hấp thụ nhanh chóng.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Mệnh đề sau “bởi” giải thích: hai màu này “sở hữu bước sóng ngắn nhất, cho phép ánh sáng xuyên qua khối nước” — tức chúng làm chủ vai trò chính trong ánh sáng biển sâu.',
          },
          b: {
            hint: 'Chữ “bởi” phía sau cho biết lý do hai màu giữ được vị trí thế nào; hãy đọc nốt cả câu.',
          },
          c: {
            hint: '“Tan nhanh” ngược lại với “không bị hấp thụ nhanh chóng” ở cuối câu; hãy đọc lại phần sau chữ “bởi”.',
          },
          d: {
            hint: 'Nhiệt lượng là chuyện của câu trước đó trong đoạn; hãy đọc lại đúng câu chứa “ngự trị”.',
          },
        },
      },
      {
        // Câu thử lại của bpq-inf-b4: nối ý đoạn 2 và đoạn 3 với dữ kiện khác.
        id: 'bpq-inf-b4-retry',
        articleId: 'bien-phat-quang',
        kind: 'inference',
        prompt: 'Vì sao ánh sáng phát quang của sinh vật biển sâu hầu như không làm nước nóng lên?',
        choices: [
          { id: 'a', text: 'Vì phần lớn năng lượng tỏa ra dưới dạng sáng, chỉ một phần rất nhỏ chuyển thành nhiệt.' },
          { id: 'b', text: 'Vì nước biển sâu luôn lạnh và hút hết nhiệt lượng.' },
          { id: 'c', text: 'Vì sinh vật nhả nhiệt ra khỏi cơ thể rất nhanh.' },
          { id: 'd', text: 'Vì ánh sáng quá yếu nên không thể sinh nhiệt.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Chưa đầy hai mươi phần trăm năng lượng bị chuyển hóa thành nhiệt; phần còn lại tỏa ra một sắc xanh lam hoặc lục ngọc thanh khiết.',
          },
          {
            segmentId: 'block-3',
            quote:
              'Bí mật hóa học của vũ điệu này nằm ở sự kết hợp giữa hợp chất hữu cơ luciferin và chất xúc tác enzyme luciferase.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 2 cho biết chưa đầy hai mươi phần trăm năng lượng chuyển thành nhiệt, phần còn lại tỏa ra dạng sáng; đoạn 3 cho biết chính sinh vật tạo ra nguồn sáng ấy bằng phản ứng luciferin và luciferase — nên ánh sáng của chúng gần như không đốt nóng nước.',
          },
          b: {
            hint: 'Đoạn 2 nói nguồn sáng tự ít sinh nhiệt, không nhờ nước hút; hãy đọc lại cụm “hai mươi phần trăm”.',
          },
          c: {
            hint: 'Đoạn 3 chỉ kể phản ứng hóa học tạo photon; hãy tìm con số phần trăm ở đoạn 2.',
          },
          d: {
            hint: 'Bài không nói ánh sáng yếu; hãy xem phần lớn năng lượng chuyển thành gì ở đoạn 2.',
          },
        },
      },
    ],
  },

  // --- Bài: Đọc chậm không phải là đọc kém -----------------------------------
  {
    articleId: 'doc-cham-khong-phai-doc-kem',
    contentVersion: 'd384adbc0036317efed7887f3b4a59297f4a3f21a276e9b7ddab40ab12a23052',
    questions: [
      {
        // Ý chính toàn bài: tốc độ đọc không quyết định mức hiểu.
        id: 'dck-main',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'main_idea',
        prompt: 'Bài đọc muốn khẳng định ý chính nào?',
        choices: [
          { id: 'b', text: 'Học sinh nên luyện đọc càng nhanh càng tốt.' },
          { id: 'a', text: 'Đọc chậm không đồng nghĩa với đọc kém — mức hiểu mới đáng được đo.' },
          { id: 'c', text: 'Công nghệ chỉ đáng giá khi giúp người đọc tăng tốc.' },
          { id: 'd', text: 'Người đọc chậm nên tránh những văn bản dài.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-1',
            quote:
              'Nhưng các nghiên cứu về đọc hiểu cho thấy một điều khác: tốc độ và mức hiểu không đi cùng một đường thẳng.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 1 chốt “tốc độ và mức hiểu không đi cùng một đường thẳng”; các đoạn sau bàn về công cụ giữ chỗ và quyền tự chỉnh để người đọc chậm vẫn đọc hiểu tốt.',
          },
          b: {
            hint: 'Đoạn 1 nói điều ngược lại: đọc quá nhanh làm giảm ghi nhớ ý chính; hãy đọc câu cuối đoạn 1.',
          },
          c: {
            hint: 'Đoạn 3 viết hỗ trợ hữu ích nhất “không phải là công cụ tăng tốc”; hãy đọc lại câu đầu đoạn 3.',
          },
          d: {
            hint: 'Bài không khuyên né văn bản dài; hãy đọc câu cuối bài xem sản phẩm tốt đánh giá người dùng bằng cái gì.',
          },
        },
      },
      {
        // Chi tiết đoạn 1: hệ quả của việc đọc quá nhanh.
        id: 'dck-detail-b1',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'detail',
        prompt: 'Theo đoạn 1, đọc quá nhanh gây ra điều gì?',
        choices: [
          { id: 'b', text: 'Giúp não xử lý được nhiều dòng cùng lúc.' },
          { id: 'c', text: 'Chỉ khiến mắt mỏi chứ không ảnh hưởng tới ghi nhớ.' },
          { id: 'd', text: 'Buộc người đọc phải đọc lại từ đầu mỗi lần.' },
          { id: 'a', text: 'Làm giảm khả năng ghi nhớ ý chính.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-1',
            quote:
              'Đọc quá nhanh làm giảm khả năng ghi nhớ ý chính; đọc chậm có kiểm soát lại thường giữ được nhiều chi tiết hơn.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation: 'Đoạn 1 viết thẳng: “Đọc quá nhanh làm giảm khả năng ghi nhớ ý chính”.',
          },
          b: {
            hint: 'Đoạn 1 không khen việc đọc nhanh; hãy đọc hai vế của câu cuối đoạn 1.',
          },
          c: {
            hint: 'Chuyện mỏi mắt thuộc đoạn 2 và nói về người đọc chậm; hãy đọc lại câu cuối đoạn 1.',
          },
          d: {
            hint: 'Đọc lại từ đầu là chuyện của người đọc chậm ở đoạn 2; hãy tìm cụm “đọc quá nhanh” ở đoạn 1.',
          },
        },
      },
      {
        // Chi tiết đoạn 2: vấn đề thật sự là mất vị trí.
        id: 'dck-detail-b2',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'detail',
        prompt: 'Theo đoạn 2, vấn đề thật sự của người đọc chậm là gì?',
        choices: [
          { id: 'a', text: 'Họ hay mất vị trí đang đọc trên trang.' },
          { id: 'b', text: 'Họ thiếu vốn từ để hiểu bài.' },
          { id: 'c', text: 'Họ đọc quá kỹ từng chữ một.' },
          { id: 'd', text: 'Họ không có đủ thời gian để đọc.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Vấn đề thật sự của người đọc chậm không nằm ở tốc độ, mà ở chỗ họ mất vị trí.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 2 khẳng định vấn đề “không nằm ở tốc độ, mà ở chỗ họ mất vị trí”.',
          },
          b: {
            hint: 'Đoạn 2 chỉ kể chuyện mắt trượt dòng và đọc lại, không nói vốn từ; hãy đọc câu đầu đoạn.',
          },
          c: {
            hint: 'Đọc kỹ chưa phải là vấn đề nêu trong đoạn; hãy tìm cụm “mất vị trí” ở đoạn 2.',
          },
          d: {
            hint: 'Đoạn không nhắc thời gian biểu; hãy đọc lại câu đầu đoạn 2.',
          },
        },
      },
      {
        // Nghĩa từ trong ngữ cảnh: “công cụ giữ chỗ”.
        id: 'dck-vocab-b3',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 3, cụm từ “công cụ giữ chỗ” giúp người đọc việc gì?',
        askedPhrase: 'công cụ giữ chỗ',
        choices: [
          { id: 'b', text: 'Đưa tốc độ đọc lên gấp đôi bình thường.' },
          { id: 'c', text: 'Dịch tự động những đoạn văn khó.' },
          { id: 'a', text: 'Giữ đúng chỗ đang đọc trên trang, nhờ đó ít bị ngắt quãng.' },
          { id: 'd', text: 'Ghi lại toàn bộ từ mới của bài đọc.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-3',
            quote:
              'Vì vậy, hỗ trợ hữu ích nhất không phải là công cụ tăng tốc, mà là công cụ giữ chỗ: một dải sáng bám theo dòng đang đọc, một khung văn bản hẹp vừa tầm mắt, một nút quay lại đúng đoạn vừa rời.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Ngay sau dấu hai chấm, đoạn liệt kê: dải sáng bám theo dòng đang đọc, khung văn bản hẹp, nút quay lại đúng đoạn — đều để giữ chỗ; câu cuối chốt chúng làm người đọc “ít bị ngắt quãng hơn”.',
          },
          b: {
            hint: 'Câu cuối đoạn 3 nói loại công cụ này “không làm người đọc nhanh hơn”; hãy đọc lại.',
          },
          c: {
            hint: 'Ba ví dụ sau dấu hai chấm đều về vị trí trên trang, không có chuyện dịch nghĩa; hãy đọc lại.',
          },
          d: {
            hint: 'Dải sáng và khung văn bản không học từ mới giùm người đọc; hãy xem ba ví dụ nào được liệt kê ở đoạn 3.',
          },
        },
        retryQuestionId: 'dck-vocab-b3-retry',
      },
      {
        // Suy luận nối ý đoạn 4 và đoạn 3: sản phẩm tôn trọng người đọc chậm.
        id: 'dck-inf-b4',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'inference',
        prompt: 'Kết hợp đoạn 3 và đoạn 4, sản phẩm đọc tôn trọng người đọc chậm là sản phẩm như thế nào?',
        choices: [
          { id: 'a', text: 'Cho người dùng tự chỉnh giao diện và đánh giá bằng mức hiểu, không bấm giờ.' },
          { id: 'b', text: 'Tự chạy chữ nhanh hơn để ép người đọc theo kịp.' },
          { id: 'c', text: 'Ẩn các nút chỉnh để giao diện gọn mắt.' },
          { id: 'd', text: 'Bấm giờ từng trang và xếp hạng tốc độ đọc.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-4',
            quote:
              'Một sản phẩm tôn trọng điều đó sẽ đánh giá người dùng bằng mức hiểu, chứ không bằng số giây trên mỗi trang.',
          },
          {
            segmentId: 'block-3',
            quote:
              'Những thứ này không làm người đọc nhanh hơn, chúng làm người đọc ít bị ngắt quãng hơn.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 4 viết sản phẩm tôn trọng người đọc “sẽ đánh giá người dùng bằng mức hiểu, chứ không bằng số giây trên mỗi trang”; đoạn 3 cho biết công cụ tốt giúp “ít bị ngắt quãng hơn” — tức tôn trọng cách đọc riêng của mỗi người.',
          },
          b: {
            hint: 'Cả đoạn 3 lẫn đoạn 4 đều không cổ vũ tăng tốc; hãy đọc câu cuối đoạn 3.',
          },
          c: {
            hint: 'Đoạn 4 nói người học được tự chọn cỡ chữ, độ giãn dòng; hãy đọc lại câu giữa đoạn 4.',
          },
          d: {
            hint: '“Số giây trên mỗi trang” là thứ đoạn 4 phản đối; hãy đọc lại câu cuối đoạn 4.',
          },
        },
        retryQuestionId: 'dck-inf-b4-retry',
      },
      {
        // Câu thử lại của dck-vocab-b3: cùng kỹ năng, đổi sang cụm “mất đà”.
        id: 'dck-vocab-b3-retry',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 2, cụm “mất đà” nói về điều gì?',
        askedPhrase: 'mất đà',
        choices: [
          { id: 'b', text: 'Đọc trôi đi nhanh như xe đã lên tốc độ.' },
          { id: 'c', text: 'Bỏ quên quyển sách đang đọc dở.' },
          { id: 'd', text: 'Bị điểm kém vì đọc chậm.' },
          { id: 'a', text: 'Nhịp đọc bị gãy, phải tốn sức mới khởi động lại được.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Mắt trượt xuống dòng dưới, câu bị đọc lại từ đầu, và mỗi lần như vậy là một lần mất đà.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Hai vế trước cho biết mỗi lần mắt trượt hoặc phải đọc lại là “một lần mất đà” — như xe hết đà, nhịp đọc gãy và phải tốn sức bắt lại.',
          },
          b: {
            hint: '“Mất đà” là điều bất lợi xảy ra sau khi mắt trượt; hãy đọc lại hai vế đứng trước cụm này.',
          },
          c: {
            hint: 'Đoạn nói chuyện đọc trên trang, không phải bỏ quên cuốn sách; hãy đọc cả câu chứa “mất đà”.',
          },
          d: {
            hint: 'Đoạn 2 không nhắc điểm số; hãy đọc câu đứng ngay trước “mất đà”.',
          },
        },
      },
      {
        // Câu thử lại của dck-inf-b4: nối ý đoạn 2 và đoạn 1 với dữ kiện khác.
        id: 'dck-inf-b4-retry',
        articleId: 'doc-cham-khong-phai-doc-kem',
        kind: 'inference',
        prompt: 'Vì sao người đọc chậm thường thấy mệt trước khi kịp nhớ nội dung?',
        choices: [
          { id: 'b', text: 'Vì não của người đọc chậm xử lý chữ chậm hơn.' },
          { id: 'a', text: 'Vì mắt hay trượt và phải đọc lại từ đầu, nhiều lần như vậy khiến mất đà, tốn sức.' },
          { id: 'c', text: 'Vì văn bản trong lớp học luôn quá dài.' },
          { id: 'd', text: 'Vì họ buộc phải đọc thành tiếng mọi thứ.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Sau vài chục lần, cảm giác mệt xuất hiện trước khi nội dung kịp đọng lại.',
          },
          {
            segmentId: 'block-1',
            quote:
              'Đọc quá nhanh làm giảm khả năng ghi nhớ ý chính; đọc chậm có kiểm soát lại thường giữ được nhiều chi tiết hơn.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 2 kể chuỗi mắt trượt rồi đọc lại rồi mất đà, lặp lại “vài chục lần” thì mệt; đoạn 1 khẳng định đọc chậm có kiểm soát vẫn giữ được nhiều chi tiết — vậy mệt đến từ việc mất chỗ liên tục, không phải não chậm.',
          },
          b: {
            hint: 'Đoạn 1 nói tốc độ và mức hiểu “không đi cùng một đường thẳng”; hãy đọc lại câu cuối đoạn 1.',
          },
          c: {
            hint: 'Hai đoạn đều không đổ lỗi cho độ dài văn bản; hãy xem chuyện gì lặp lại “vài chục lần” ở đoạn 2.',
          },
          d: {
            hint: 'Đoạn 2 mô tả mắt trượt và đọc lại, không nói đọc thành tiếng; hãy đọc câu giữa đoạn 2.',
          },
        },
      },
    ],
  },

  // --- Bài: Mùi giấy cũ và hơi ấm của những thư viện cổ kính ------------------
  {
    articleId: 'mui-giay-cu',
    contentVersion: '6de0cd99333308a316d71c8c45afe2c9f26e30dc0e1712fba9d827a9efbc2671',
    questions: [
      {
        // Ý chính toàn bài: giữ lại nhịp đọc chậm khi thiết kế trang đọc hôm nay.
        id: 'mgc-main',
        articleId: 'mui-giay-cu',
        kind: 'main_idea',
        prompt: 'Ý chính của bài tản văn này là gì?',
        choices: [
          { id: 'b', text: 'Chữ trên màn hình hoàn hảo nên tốt hơn hẳn mực in thủ công.' },
          { id: 'c', text: 'Người đọc nên từ bỏ màn hình và chỉ dùng sách giấy cũ.' },
          { id: 'd', text: 'Mùi thư viện cũ là điều đáng nhớ nhất về thế giới sách.' },
          { id: 'a', text: 'Nhịp đọc chậm của sách cũ đáng được mang vào cách thiết kế trang đọc ngày nay.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-4',
            quote:
              'Mục tiêu là trả lại cho người đọc cái cảm giác được phép chậm — cảm giác mà một thư viện cổ vẫn luôn dành sẵn cho bất cứ ai bước vào.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Câu cuối bài chốt mục tiêu “trả lại cho người đọc cái cảm giác được phép chậm”, và đoạn 3 nêu điều đáng giữ là nhịp đọc — đó là ý xuyên suốt bài.',
          },
          b: {
            hint: 'Đoạn 3 nói sự hoàn hảo ấy “đôi khi lấy đi cảm giác ấm áp”; hãy đọc lại câu đầu đoạn 3.',
          },
          c: {
            hint: 'Bài nói “điều chúng ta có thể giữ lại” khi đọc trên màn hình, chứ không kêu gọi bỏ màn hình; hãy đọc lại đoạn 3.',
          },
          d: {
            hint: 'Mùi thư viện chỉ là chi tiết mở đầu; hãy đọc xem hai câu cuối bài chốt lại điều gì.',
          },
        },
      },
      {
        // Chi tiết đoạn 1: người ta nhớ mùi trước tên sách.
        id: 'mgc-detail-b1',
        articleId: 'mui-giay-cu',
        kind: 'detail',
        prompt: 'Theo đoạn 1, người ta thường nhớ điều gì trước khi nhớ tên cuốn sách?',
        choices: [
          { id: 'b', text: 'Sơ đồ phòng và vị trí kệ sách.' },
          { id: 'a', text: 'Mùi đặc trưng của thư viện.' },
          { id: 'c', text: 'Màu keo gáy sách đã ngả.' },
          { id: 'd', text: 'Ánh nắng rọi vào phòng đọc.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-1',
            quote: 'Người ta thường nhớ mùi ấy trước khi nhớ tên cuốn sách mình đã đọc.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 1 viết “Người ta thường nhớ mùi ấy trước khi nhớ tên cuốn sách mình đã đọc”.',
          },
          b: {
            hint: 'Đoạn 1 không nhắc kệ sách hay sơ đồ phòng; hãy đọc lại câu cuối đoạn.',
          },
          c: {
            hint: 'Keo gáy sách là một nguồn tạo nên mùi được nhắc ở giữa đoạn; hãy đọc câu cuối xem người ta nhớ bằng giác quan nào.',
          },
          d: {
            hint: 'Đoạn chỉ nói nắng “chưa từng chạm tới” tường đá; hãy đọc lại câu cuối đoạn 1.',
          },
        },
      },
      {
        // Chi tiết đoạn 2: chữ không đều tạo nhịp cho mắt.
        id: 'mgc-detail-b2',
        articleId: 'mui-giay-cu',
        kind: 'detail',
        prompt: 'Theo đoạn 2, chữ in thủ công đậm nhạt không đều khiến việc đọc ra sao?',
        choices: [
          { id: 'b', text: 'Người đọc bỏ dở trang sách vì chữ xấu.' },
          { id: 'c', text: 'Mắt chạy đều một tốc độ từ đầu tới cuối dòng.' },
          { id: 'a', text: 'Mắt đi chậm lại chỗ mực loang và nhanh hơn chỗ chữ đều, tạo nên nhịp.' },
          { id: 'd', text: 'Người đọc phải dán lại từng trang cho phẳng.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Chính sự không đều ấy làm cho việc đọc trở thành một việc làm có nhịp: mắt đi chậm lại ở chỗ mực loang, nhanh hơn ở chỗ chữ đều.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 2 viết mắt “đi chậm lại ở chỗ mực loang, nhanh hơn ở chỗ chữ đều” — nhờ vậy việc đọc có nhịp.',
          },
          b: {
            hint: 'Đoạn 2 không ai bỏ đọc; hãy đọc phần sau dấu hai chấm trong câu giữa đoạn.',
          },
          c: {
            hint: 'Đoạn nói mắt đi không đều, chỗ chậm chỗ nhanh; hãy đọc lại câu giữa đoạn 2.',
          },
          d: {
            hint: 'Chuyện dán trang không được nhắc tới; hãy đọc phần sau dấu hai chấm của câu giữa đoạn.',
          },
        },
      },
      {
        // Nghĩa từ trong ngữ cảnh: “nhịp đọc”.
        id: 'mgc-vocab-b3',
        articleId: 'mui-giay-cu',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 3, cụm từ “nhịp đọc” được hiểu là gì?',
        askedPhrase: 'nhịp đọc',
        choices: [
          { id: 'a', text: 'Tốc độ vừa phải, khoảng trắng rộng và chỗ dừng cho mắt trước khi sang trang.' },
          { id: 'b', text: 'Tiếng lật nhẹ khi lật từng trang sách.' },
          { id: 'c', text: 'Số dòng đọc được trong một phút.' },
          { id: 'd', text: 'Cỡ chữ và kiểu chữ của trang đọc.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-3',
            quote:
              'Nhưng điều chúng ta có thể giữ lại không phải là vết mực loang, mà là nhịp đọc: một tốc độ vừa phải, một khoảng trắng đủ rộng giữa các dòng, một chỗ dừng cho mắt trước khi sang trang.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Ngay sau dấu hai chấm, đoạn nêu ba cụm: “một tốc độ vừa phải”, “một khoảng trắng đủ rộng”, “một chỗ dừng cho mắt” — đó chính là nhịp đọc.',
          },
          b: {
            hint: 'Ba cụm sau “nhịp đọc:” đều nói về cách mắt đi trên trang, không phải âm thanh; hãy đọc lại.',
          },
          c: {
            hint: 'Đoạn không bấm giờ; hãy đọc cụm “một tốc độ vừa phải” và hai cụm đi kèm.',
          },
          d: {
            hint: 'Cỡ chữ, kiểu chữ không nằm trong ba cụm mô tả; hãy đọc lại phần sau “nhịp đọc:”.',
          },
        },
        retryQuestionId: 'mgc-vocab-b3-retry',
      },
      {
        // Suy luận nối ý đoạn 4 và đoạn 3: giữ nhịp chứ không bắt chước hình thức.
        id: 'mgc-inf-b4',
        articleId: 'mui-giay-cu',
        kind: 'inference',
        prompt: 'Kết hợp đoạn 3 và đoạn 4, vì sao trang đọc hiện đại không cần bắt chước vết mực loang?',
        choices: [
          { id: 'b', text: 'Vì giấy truyền thống ngày nay quá đắt.' },
          { id: 'a', text: 'Vì điều cần giữ lại là nhịp đọc chậm và chỗ dừng cho mắt, không phải dáng vẻ giấy cũ.' },
          { id: 'c', text: 'Vì người đọc hiện đại không thích mùi bụi giấy.' },
          { id: 'd', text: 'Vì công nghệ chưa thể tái tạo được mực loang.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-4',
            quote:
              'Khi thiết kế một trang đọc cho người dễ mỏi mắt, mục tiêu không phải là bắt chước giấy cũ.',
          },
          {
            segmentId: 'block-3',
            quote:
              'Nhưng điều chúng ta có thể giữ lại không phải là vết mực loang, mà là nhịp đọc: một tốc độ vừa phải, một khoảng trắng đủ rộng giữa các dòng, một chỗ dừng cho mắt trước khi sang trang.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 4 chốt mục tiêu là trả lại “cảm giác được phép chậm”; đoạn 3 nêu rõ điều giữ lại được là nhịp đọc (tốc độ, khoảng trắng, chỗ dừng) chứ không phải vết mực loang.',
          },
          b: {
            hint: 'Bài không bàn giá giấy; hãy đọc câu đầu đoạn 4 xem “mục tiêu” là gì.',
          },
          c: {
            hint: 'Đoạn 1 nhớ mùi thư viện một cách yêu thương; hãy đọc lại hai câu của đoạn 4.',
          },
          d: {
            hint: 'Đoạn 4 nói vấn đề nằm ở mục tiêu thiết kế chứ không phải kỹ thuật; hãy đọc câu đầu đoạn 4 rồi xem đoạn 3 nói điều gì có thể giữ lại.',
          },
        },
        retryQuestionId: 'mgc-inf-b4-retry',
      },
      {
        // Câu thử lại của mgc-vocab-b3: cùng kỹ năng, đổi sang cụm “xơ gai dầu”.
        id: 'mgc-vocab-b3-retry',
        articleId: 'mui-giay-cu',
        kind: 'vocabulary_in_context',
        prompt: 'Trong đoạn 2, cụm “xơ gai dầu” tả trang giấy như thế nào?',
        askedPhrase: 'xơ gai dầu',
        choices: [
          { id: 'b', text: 'Bóng loáng như giấy in ảnh.' },
          { id: 'c', text: 'Ướt sũng và dễ rách vì để lâu ngày.' },
          { id: 'a', text: 'Thô ráp, sợi giấy nổi gợn chứ không mịn đều.' },
          { id: 'd', text: 'Dày cộm như bìa cứng của sách.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-2',
            quote:
              'Những trang giấy xơ gai dầu in mực thủ công có chỗ đậm chỗ nhạt, khiến hàng chữ không hoàn toàn thẳng.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Mực in trên trang này “có chỗ đậm chỗ nhạt” — dấu hiệu chất giấy thô, sợi nổi lên, hút mực không đều; đó là nghĩa của “xơ gai dầu”.',
          },
          b: {
            hint: 'Giấy bóng mịn in ra chữ rất đều; hãy đọc xem mực trên trang này in ra sao.',
          },
          c: {
            hint: '“Mùi ẩm” là chuyện của tường đá ở đoạn 1; cụm này tả chất giấy — hãy đọc các từ đứng sau nó.',
          },
          d: {
            hint: 'Cụm này tả bề mặt giấy chứ không nói độ dày; hãy đọc mệnh đề đi sau nó.',
          },
        },
      },
      {
        // Câu thử lại của mgc-inf-b4: nối ý đoạn 3 và đoạn 2 với dữ kiện khác.
        id: 'mgc-inf-b4-retry',
        articleId: 'mui-giay-cu',
        kind: 'inference',
        prompt: 'Từ đoạn 2 và đoạn 3, khi chữ trên màn hình đều tăm tắp, điều gì dễ mất đi?',
        choices: [
          { id: 'b', text: 'Khả năng hiểu nội dung của trang sách.' },
          { id: 'c', text: 'Mùi keo gáy sách và bụi giấy cũ.' },
          { id: 'd', text: 'Số nội dung mà trang sách hiển thị ra.' },
          { id: 'a', text: 'Nhịp đọc chậm và chút ấm áp do chỗ mực đậm nhạt tạo ra.' },
        ],
        correctChoiceId: 'a',
        evidence: [
          {
            segmentId: 'block-3',
            quote:
              'Ngày nay, chữ hiện trên màn hình đều tăm tắp đến mức hoàn hảo, và sự hoàn hảo ấy đôi khi lấy đi cảm giác ấm áp.',
          },
          {
            segmentId: 'block-2',
            quote:
              'Đọc sách cũ là đọc bằng cả thị giác và trí tưởng tượng về bàn tay đã in nó.',
          },
        ],
        choiceFeedback: {
          a: {
            explanation:
              'Đoạn 3 nói chữ đều tăm tắp “đôi khi lấy đi cảm giác ấm áp”; đoạn 2 cho biết chính chỗ mực không đều làm việc đọc có nhịp và gợi tưởng tượng về bàn tay người in — nên cái dễ mất là nhịp và độ ấm ấy.',
          },
          b: {
            hint: 'Hai đoạn đều không nói hiểu nội dung kém đi; hãy đọc chữ đứng sau “lấy đi” trong câu đầu đoạn 3.',
          },
          c: {
            hint: 'Mùi keo gáy, bụi giấy thuộc đoạn 1; hãy xem từ “cảm giác” đi cùng từ nào ở câu đầu đoạn 3.',
          },
          d: {
            hint: 'Nội dung trang sách vẫn nguyên, chỉ dáng vẻ chữ thay đổi; hãy đọc lại câu đầu đoạn 3.',
          },
        },
      },
    ],
  },
];

/** Tìm ngân hàng câu hỏi của một bài đọc; trả null khi bài chưa được soạn. */
export const findQuestionBank = (articleId: string) =>
  readingQuestionBanks.find((bank) => bank.articleId === articleId) ?? null;
