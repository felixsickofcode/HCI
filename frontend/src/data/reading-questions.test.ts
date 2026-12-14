import { describe, expect, it } from 'vitest';
import { contentVersion } from '../lib/assist';
import { sampleArticles } from '../lib/articles';
import { normalizePastedText, parseTextBlocks, type ReadingBlock } from '../lib/document';
import { selectReviewQuestions, validateBank, type QuestionBank } from '../lib/reading-review';
import { findQuestionBank, readingQuestionBanks } from './reading-questions';

/** Ba bài đọc mẫu có ngân hàng câu hỏi ôn (mục 4.1 của kế hoạch dự án). */
const REVIEW_ARTICLE_IDS = ['bien-phat-quang', 'doc-cham-khong-phai-doc-kem', 'mui-giay-cu'];

const segmentIds = (count: number) =>
  Array.from({ length: count }, (_, index) => `block-${index + 1}`);

interface BankCase {
  articleId: string;
  bank: QuestionBank;
  blocks: ReadingBlock[];
}

const cases: BankCase[] = REVIEW_ARTICLE_IDS.map((articleId) => {
  const article = sampleArticles.find((item) => item.id === articleId);
  if (!article) throw new Error(`Thiếu bài đọc mẫu ${articleId} trong sampleArticles.`);
  const bank = findQuestionBank(articleId);
  if (!bank) throw new Error(`Thiếu ngân hàng câu hỏi cho bài ${articleId}.`);
  return {
    articleId,
    bank,
    blocks: parseTextBlocks(normalizePastedText(article.body)),
  };
});

describe('readingQuestionBanks', () => {
  it('soạn ngân hàng cho đúng 3 bài đọc mẫu và tìm được theo articleId', () => {
    expect(readingQuestionBanks.map((bank) => bank.articleId)).toEqual(REVIEW_ARTICLE_IDS);
    expect(new Set(readingQuestionBanks.map((bank) => bank.contentVersion)).size).toBe(
      readingQuestionBanks.length,
    );
    expect(findQuestionBank('bai-chua-soan-ngan-hang')).toBeNull();
  });

  for (const { articleId, bank, blocks } of cases) {
    describe(`bài ${articleId}`, () => {
      it('tách bài thành 4 đoạn block-1..block-4 và khớp contentVersion', async () => {
        expect(blocks.map((block) => block.id)).toEqual(segmentIds(4));
        expect(await contentVersion(blocks)).toBe(bank.contentVersion);
      });

      it('validateBank không phát hiện lỗi nào', () => {
        expect(validateBank(bank, blocks).problems).toEqual([]);
      });

      it('đủ ràng buộc cấu trúc ngân hàng', () => {
        // Mã câu của ngân hàng đều thuộc đúng bài đọc.
        for (const question of bank.questions) {
          expect(question.articleId).toBe(bank.articleId);
        }

        // Đúng 1 câu ý chính.
        expect(bank.questions.filter((question) => question.kind === 'main_idea')).toHaveLength(1);

        // Đúng 2 câu thử lại, trỏ tới câu cùng kind, đặt cuối ngân hàng.
        const withRetry = bank.questions.filter((question) => question.retryQuestionId);
        expect(withRetry).toHaveLength(2);
        for (const origin of withRetry) {
          const retry = bank.questions.find((question) => question.id === origin.retryQuestionId);
          expect(retry, `${origin.id} trỏ tới câu thử lại còn thiếu`).toBeTruthy();
          expect(retry?.kind).toBe(origin.kind);
        }
        const retryTargets = new Set(withRetry.map((question) => question.retryQuestionId));
        expect(retryTargets.size).toBe(2);
        expect(
          bank.questions.filter((question) => retryTargets.has(question.id)).map((q) => q.id),
        ).toEqual(bank.questions.slice(-2).map((question) => question.id));

        // 4 câu theo đoạn (không tính câu thử lại), mỗi đoạn đều có câu chạm tới.
        const segmentQuestions = bank.questions.filter(
          (question) => question.kind !== 'main_idea' && !retryTargets.has(question.id),
        );
        expect(segmentQuestions).toHaveLength(4);
        expect(segmentQuestions.some((question) => retryTargets.has(question.id))).toBe(false);
        for (const segmentId of segmentIds(4)) {
          expect(
            segmentQuestions.some((question) =>
              question.evidence.some((item) => item.segmentId === segmentId),
            ),
            `đoạn ${segmentId} chưa có câu nào chạm tới`,
          ).toBe(true);
        }
        // Mỗi đoạn có đúng 1 câu với căn cứ chính ở đó.
        const primarySegments = segmentQuestions.map((question) => question.evidence[0].segmentId);
        expect(new Set(primarySegments)).toEqual(new Set(segmentIds(4)));

        // 1 câu nghĩa từ trong ngữ cảnh có askedPhrase; 1 câu suy luận nối 2 đoạn.
        const vocabulary = segmentQuestions.filter(
          (question) => question.kind === 'vocabulary_in_context',
        );
        expect(vocabulary).toHaveLength(1);
        expect(vocabulary[0].askedPhrase).toBeTruthy();
        const inference = segmentQuestions.filter((question) => question.kind === 'inference');
        expect(inference).toHaveLength(1);
        expect(inference[0].evidence).toHaveLength(2);
        expect(inference[0].evidence[0].segmentId).not.toBe(inference[0].evidence[1].segmentId);

        // Mỗi câu 3-4 lựa chọn; phương án sai có gợi ý, đáp án đúng có giải thích.
        expect(bank.questions).toHaveLength(7);
        const correctPositions = bank.questions.map((question) =>
          question.choices.findIndex((choice) => choice.id === question.correctChoiceId));
        expect(new Set(correctPositions).size).toBe(4);
        for (const question of bank.questions) {
          expect(question.choices.length).toBeGreaterThanOrEqual(3);
          expect(question.choices.length).toBeLessThanOrEqual(4);
          expect(new Set(question.choices.map((choice) => choice.id)).size).toBe(
            question.choices.length,
          );
          for (const choice of question.choices) {
            if (choice.id === question.correctChoiceId) continue;
            expect(
              question.choiceFeedback[choice.id]?.hint,
              `${question.id}/${choice.id} thiếu gợi ý`,
            ).toBeTruthy();
          }
          expect(
            question.choiceFeedback[question.correctChoiceId]?.explanation,
            `${question.id} thiếu giải thích đáp án đúng`,
          ).toBeTruthy();
        }
      });

      it('chọn được 3 câu cho lượt ôn, câu đầu là ý chính và không câu nào lặp', () => {
        const retryTargets = new Set(
          bank.questions.flatMap((question) =>
            question.retryQuestionId ? [question.retryQuestionId] : [],
          ),
        );
        const selected = selectReviewQuestions(bank, {}, blocks);
        expect(selected).toHaveLength(1);
        const questionIds = selected.map((item) => item.questionId);
        expect(new Set(questionIds).size).toBe(1);
        expect(questionIds.some((id) => retryTargets.has(id))).toBe(false);
        const first = bank.questions.find((question) => question.id === questionIds[0]);
        expect(first?.kind).toBe('main_idea');
      });
    });
  }
});
