import { ApiError } from './api';

export type DocumentSource = 'paste' | 'pdf' | 'image' | 'word';
export type BlockType = 'paragraph' | 'heading' | 'listItem' | 'quote' | 'table' | 'snapshot';
export type ListKind = 'ordered' | 'unordered';
export type EmphasisKind = 'bold' | 'italic' | 'mono';
export type BlockAlign = 'left' | 'center' | 'right';
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export const HEADING_LEVELS: readonly HeadingLevel[] = [1, 2, 3, 4, 5, 6];

export function isHeadingLevel(value: unknown): value is HeadingLevel {
  return HEADING_LEVELS.includes(value as HeadingLevel);
}

/** Vùng ký tự trong `block.text` mang định dạng gốc (đậm/nghiêng/mono) của tài liệu. */
export interface EmphasisRange {
  start: number;
  end: number;
  kind: EmphasisKind;
}

export interface ReadingBlock {
  id: string;
  type: BlockType;
  text: string;
  pageNumber?: number;
  headingLevel?: HeadingLevel;
  listKind?: ListKind;
  rows?: string[][];
  hasHeader?: boolean;
  caption?: string;
  imageSrc?: string;
  imageWidth?: number;
  imageHeight?: number;
  snapshotKind?: 'table' | 'image';
  sourceBbox?: [number, number, number, number];
  emphasis?: EmphasisRange[];
  align?: BlockAlign;
  fontSizeRatio?: number;
}

export interface DocumentHighlight {
  segmentId: string;
  /** UTF-16 offsets into the immutable block text, matching DOM selections. */
  start: number;
  end: number;
}

export interface ReadingDocument {
  id: string;
  title: string;
  text: string;
  source: DocumentSource;
  /** Nhãn hiển thị thay cho nhãn mặc định của `source` (ví dụ bài đọc mở từ thư viện). */
  sourceLabel?: string;
  /** Mã bài đọc mẫu; ngân hàng câu hỏi ôn gắn theo mã này và phiên bản nội dung. */
  articleId?: string;
  fileName?: string;
  originalFile?: File;
  pageCount?: number | null;
  ocrUsed: boolean;
  blocks: ReadingBlock[];
  warnings: string[];
  skippedOcrPages: number[];
  highlights?: DocumentHighlight[];
}

export const MAX_UPLOAD_MB = 10;
export const MAX_PASTE_CHARS = 200_000;
export const ACCEPT_ATTR = '.docx,.pdf,.png,.jpg,.jpeg,.webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,image/png,image/jpeg,image/webp';

export function validateFile(file: File): string | null {
  if (/\.doc$/i.test(file.name)) {
    return 'Tệp Word .doc cũ chưa được hỗ trợ. Hãy mở bằng Word và lưu thành .docx.';
  }
  if (!/\.(docx|pdf|png|jpe?g|webp)$/i.test(file.name)) {
    return 'Chỉ hỗ trợ tệp Word DOCX, PDF, PNG, JPEG hoặc WebP.';
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `Tệp quá lớn. Vui lòng chọn tệp nhỏ hơn ${MAX_UPLOAD_MB} MB.`;
  }
  if (file.size === 0) return 'Tệp trống, hãy chọn tệp khác.';
  return null;
}

export function normalizePastedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const HEADING_RE = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const UNORDERED_LIST_RE = /^\s*[-*•]\s+(.*)$/;
const ORDERED_LIST_RE = /^\s*\d{1,3}[.)]\s+(.*)$/;
const SENTENCE_END = '.!?,;:…';

export function parseTextBlocks(
  text: string,
  options: { pageNumber?: number } = {},
): ReadingBlock[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const blocks: ReadingBlock[] = [];
  const pageNumber = options.pageNumber;
  let paragraphLines: string[] = [];
  let quoteLines: string[] = [];

  const addBlock = (
    type: BlockType,
    body: string,
    extra: Pick<ReadingBlock, 'headingLevel' | 'listKind'> = {},
  ) => {
    const value = body.trim();
    if (!value) return;
    blocks.push({
      id: `block-${blocks.length + 1}`,
      type,
      text: value,
      ...(pageNumber ? { pageNumber } : {}),
      ...extra,
    });
  };

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const body = paragraphLines.join('\n').trim();
    paragraphLines = [];
    if (!body) return;
    if (body.split('\n').length === 1 && looksLikeHeading(body)) {
      addBlock('heading', body, { headingLevel: 2 });
    } else {
      addBlock('paragraph', body);
    }
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    const body = quoteLines.join('\n').trim();
    quoteLines = [];
    addBlock('quote', body);
  };

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushQuote();
      continue;
    }

    const heading = HEADING_RE.exec(line);
    if (heading) {
      flushParagraph();
      flushQuote();
      addBlock('heading', heading[2], {
        headingLevel: Math.min(heading[1].length, 6) as HeadingLevel,
      });
      continue;
    }

    const quote = QUOTE_RE.exec(line);
    if (quote) {
      flushParagraph();
      quoteLines.push(quote[1].trim());
      continue;
    }

    flushQuote();
    const unordered = UNORDERED_LIST_RE.exec(line);
    const ordered = unordered ? null : ORDERED_LIST_RE.exec(line);
    const listMatch = unordered ?? ordered;
    if (listMatch) {
      flushParagraph();
      addBlock('listItem', listMatch[1], {
        listKind: unordered ? 'unordered' : 'ordered',
      });
      continue;
    }

    paragraphLines.push(line);
  }

  flushParagraph();
  flushQuote();
  return blocks;
}

function looksLikeHeading(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 3 || clean.length > 80) return false;
  if (clean.split(/\s+/).length > 12) return false;
  if (!/^\p{Lu}/u.test(clean)) return false;
  return !SENTENCE_END.includes(clean[clean.length - 1]);
}

export function blocksToText(blocks: ReadingBlock[]): string {
  return blocks
    .filter((block) => block.text.trim())
    .map((block) => block.text)
    .join('\n\n');
}

const WORDS_PER_MINUTE = 200;

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function readingMinutes(text: string): number {
  return Math.max(1, Math.ceil(countWords(text) / WORDS_PER_MINUTE));
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `block-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function buildPastedDocument(raw: string): ReadingDocument {
  const sourceText = normalizePastedText(raw);
  const blocks = parseTextBlocks(sourceText);
  return {
    id: newId(),
    title: 'Văn bản đã dán',
    text: blocksToText(blocks),
    source: 'paste',
    ocrUsed: false,
    blocks,
    warnings: [],
    skippedOcrPages: [],
  };
}

export function buildArticleDocument(
  title: string,
  raw: string,
  articleId?: string,
): ReadingDocument {
  const sourceText = normalizePastedText(raw);
  const blocks = parseTextBlocks(sourceText);
  return {
    id: newId(),
    title: title.trim() || 'Bài đọc',
    text: blocksToText(blocks),
    // Giữ `paste` để `sourceKind` của sổ từ vẫn hợp lệ; nhãn hiển thị do `sourceLabel` quyết định.
    source: 'paste',
    sourceLabel: 'Bài đọc',
    ...(articleId ? { articleId } : {}),
    ocrUsed: false,
    blocks,
    warnings: [],
    skippedOcrPages: [],
  };
}

interface FileExtractionResult {
  text: string;
  source: 'pdf' | 'image' | 'word';
  pageCount: number | null;
  ocrUsed: boolean;
  sourceText?: string;
  blocks?: ReadingBlock[];
  warnings?: string[];
  skippedOcrPages?: number[];
}

export function buildFileDocument(
  file: File,
  result: FileExtractionResult,
): ReadingDocument {
  const blocks = result.blocks?.length
    ? sanitizeBlocks(result.blocks)
    : parseTextBlocks(result.text);
  return {
    id: newId(),
    title: file.name.replace(/\.[^.]+$/, '') || 'Tài liệu',
    text: blocksToText(blocks),
    source: result.source,
    fileName: file.name,
    originalFile: file,
    pageCount: result.pageCount,
    ocrUsed: result.ocrUsed,
    blocks,
    warnings: result.warnings ?? [],
    skippedOcrPages: result.skippedOcrPages ?? [],
  };
}

function sanitizeEmphasis(text: string, emphasis: unknown): EmphasisRange[] | undefined {
  if (!Array.isArray(emphasis)) return undefined;
  const clean = emphasis.flatMap((range): EmphasisRange[] => {
    if (!range || typeof range !== 'object') return [];
    const { start, end, kind } = range as Record<string, unknown>;
    if (typeof start !== 'number' || typeof end !== 'number') return [];
    if (kind !== 'bold' && kind !== 'italic' && kind !== 'mono') return [];
    if (!Number.isInteger(start) || !Number.isInteger(end)) return [];
    if (start < 0 || end <= start || end > text.length) return [];
    return [{ start, end, kind }];
  });
  return clean.length ? clean : undefined;
}

function sanitizeBlocks(blocks: ReadingBlock[]): ReadingBlock[] {
  const seen = new Set<string>();
  const allowedTypes: BlockType[] = ['paragraph', 'heading', 'listItem', 'quote', 'table', 'snapshot'];
  const clean: ReadingBlock[] = [];
  blocks.forEach((block, index) => {
    if (!block || typeof block.text !== 'string' || (!block.text.trim() && block.type !== 'snapshot')) return;
    const type = allowedTypes.includes(block.type) ? block.type : 'paragraph';
    let id = typeof block.id === 'string' && block.id ? block.id : `block-${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    const text = block.text.trim();
    const emphasis = sanitizeEmphasis(text, block.emphasis);
    const align = block.align === 'center' || block.align === 'right' ? block.align : undefined;
    const fontSizeRatio = typeof block.fontSizeRatio === 'number'
      && Number.isFinite(block.fontSizeRatio) && block.fontSizeRatio > 1 && block.fontSizeRatio <= 3
      ? block.fontSizeRatio : undefined;
    clean.push({
      id,
      type,
      text,
      ...(typeof block.pageNumber === 'number' ? { pageNumber: block.pageNumber } : {}),
      ...(isHeadingLevel(block.headingLevel) ? { headingLevel: block.headingLevel } : {}),
      ...(block.listKind === 'ordered' || block.listKind === 'unordered'
        ? { listKind: block.listKind }
        : {}),
      ...((type === 'table' || type === 'snapshot') && Array.isArray(block.rows)
        ? { rows: block.rows.map((row) => row.map(String)) }
        : {}),
      ...(type === 'table' && typeof block.hasHeader === 'boolean' ? { hasHeader: block.hasHeader } : {}),
      ...((type === 'table' || type === 'snapshot') && typeof block.caption === 'string'
        ? { caption: block.caption }
        : {}),
      ...(type === 'snapshot' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(block.imageSrc ?? '')
        ? {
          imageSrc: block.imageSrc, imageWidth: block.imageWidth, imageHeight: block.imageHeight,
          snapshotKind: block.snapshotKind, sourceBbox: block.sourceBbox,
        }
        : {}),
      ...(emphasis ? { emphasis } : {}),
      ...(align ? { align } : {}),
      ...(fontSizeRatio ? { fontSizeRatio } : {}),
    });
  });
  return clean;
}

export function validatePastedText(raw: string): string | null {
  if (!raw.trim()) return 'Hãy dán hoặc nhập một đoạn văn bản để bắt đầu đọc.';
  if (raw.length > MAX_PASTE_CHARS) {
    return `Văn bản quá dài (tối đa ${MAX_PASTE_CHARS.toLocaleString('vi-VN')} ký tự).`;
  }
  return null;
}

export function toExtractErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 413:
        if (/word|docx/i.test(error.message)) return error.message;
        return `Tệp quá lớn. Vui lòng chọn tệp nhỏ hơn ${MAX_UPLOAD_MB} MB.`;
      case 415:
        return 'Chỉ hỗ trợ tệp Word DOCX, PDF, PNG, JPEG hoặc WebP. Với Word, hãy chọn tệp .docx hợp lệ.';
      case 422: {
        const detail = error.message.toLowerCase();
        if (detail.includes('docx')) return error.message;
        if (detail.includes('password protected')) {
          return 'Tệp PDF được bảo vệ bằng mật khẩu. Vui lòng bỏ mật khẩu rồi thử lại.';
        }
        if (detail.includes('no readable text')) {
          return 'Tệp không có chữ có thể đọc được. Với tài liệu scan, hãy dùng ảnh rõ hơn hoặc bật OCR trên máy chủ.';
        }
        if (detail.includes('could not read') || detail.includes('could not process')) {
          return 'Tệp bị hỏng hoặc không đúng định dạng Word/PDF/ảnh. Vui lòng mở lại và lưu tệp rồi thử lại.';
        }
        return 'Không đọc được chữ trong tệp này. Tệp có thể bị khóa mật khẩu, bị hỏng hoặc không có chữ.';
      }
      case 503:
        if (error.message.includes('python-docx')) return error.message;
        return 'Máy chủ chưa bật được chức năng nhận dạng chữ. Vui lòng thử lại sau.';
      default:
        return error.message;
    }
  }
  return 'Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.';
}
