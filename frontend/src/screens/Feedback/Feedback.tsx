import React, { useEffect, useRef, useState } from 'react';
import { Header, Footer } from '../../components/layout';
import { Button, FeedbackBanner, GlideSelect, Input, Textarea, type GlideSelectOption } from '../../components/common';
import { submitFeedback, type FeedbackFeature, type FeedbackInput, type FeedbackKind, type FeedbackReceipt } from '../../lib/feedback';
import { recordLearningEvent } from '../../lib/api';
import { ApiError } from '../../lib/api';

const KINDS: { key: FeedbackKind; label: string }[] = [
  { key: 'experience', label: 'Góp ý trải nghiệm' }, { key: 'bug', label: 'Báo lỗi' }, { key: 'suggestion', label: 'Đề xuất cải tiến' },
];
const FEATURES: { key: FeedbackFeature; label: string }[] = [
  { key: 'reading', label: 'Giao diện đọc' }, { key: 'upload', label: 'Tải tài liệu' }, { key: 'speech', label: 'Nghe đọc' },
  { key: 'explanation', label: 'Giải nghĩa từ' }, { key: 'summary', label: 'Tóm tắt' }, { key: 'vocabulary', label: 'Từ khó' },
  { key: 'phonics', label: 'Học đa giác quan' }, { key: 'achievement', label: 'Thành tựu' }, { key: 'account', label: 'Tài khoản' }, { key: 'other', label: 'Khác' },
];
const FEATURE_OPTIONS: GlideSelectOption[] = FEATURES.map(feature => ({ value: feature.key, label: feature.label }));
const RATINGS = ['Rất khó', 'Khó', 'Bình thường', 'Dễ', 'Rất dễ'];
const EMPTY = { feature: '', message: '', steps: '', expectedResult: '', benefit: '', replyEmail: '', easeRating: 0 };
type Draft = typeof EMPTY;
type Errors = Partial<Record<keyof Draft, string>>;
const labelClass = 'block text-sm font-label font-emphasis leading-relaxed text-on-surface';
const FieldError = ({ id, children }: { id: string; children?: string }) => children ? <p id={id} role="alert" className="mt-2 text-sm leading-relaxed text-error">{children}</p> : null;

export const Feedback: React.FC = () => {
  const [kind, setKind] = useState<FeedbackKind>('experience');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [receipt, setReceipt] = useState<FeedbackReceipt | null>(null);
  const sending = useRef(false);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => { if (receipt) notice.current?.focus(); }, [receipt]);
  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined })); setReceipt(null);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (sending.current) return;
    const next: Errors = {};
    if (!FEATURES.some(feature => feature.key === draft.feature)) next.feature = 'Bạn hãy chọn phần muốn góp ý.';
    if (kind === 'experience' && !draft.easeRating) next.easeRating = 'Bạn hãy chọn mức độ dễ sử dụng.';
    if (kind !== 'experience' && !draft.message.trim()) next.message = 'Bạn hãy viết nội dung góp ý.';
    const email = draft.replyEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.replyEmail = 'Email chưa đúng định dạng.';
    setErrors(next); setFailure(''); setNeedsLogin(false); setReceipt(null); if (Object.keys(next).length) return;
    const input: FeedbackInput = { kind, feature: draft.feature as FeedbackFeature, message: draft.message.trim() };
    if (email) input.replyEmail = email;
    if (kind === 'experience') input.easeRating = draft.easeRating;
    if (kind === 'bug') { if (draft.steps.trim()) input.steps = draft.steps.trim(); if (draft.expectedResult.trim()) input.expectedResult = draft.expectedResult.trim(); }
    if (kind === 'suggestion' && draft.benefit.trim()) input.benefit = draft.benefit.trim();
    sending.current = true; setPending(true);
    try {
      const result = await submitFeedback(input);
      setReceipt(result);
      setDraft(EMPTY);
      void recordLearningEvent({ eventKey: 'feature:feedback_sent', eventType: 'feedback_sent' }).catch(() => undefined);
    }
    catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setNeedsLogin(true);
        setFailure('Phiên đăng nhập đã hết hạn. Bạn hãy đăng nhập lại rồi gửi góp ý.');
      } else if (error instanceof ApiError && error.status === 422) {
        if (/e-?mail/i.test(error.message)) setErrors({ replyEmail: 'Email chưa đúng định dạng.' });
        else setFailure('Thông tin chưa hợp lệ. Bạn hãy kiểm tra nội dung và email rồi gửi lại.');
      } else setFailure('Chưa gửi được góp ý. Nội dung được giữ lại, bạn hãy thử gửi lại.');
    }
    finally { sending.current = false; setPending(false); }
  }
  const messageLabel = kind === 'bug' ? 'Điều gì đã xảy ra? *' : kind === 'suggestion' ? 'Bạn muốn thay đổi điều gì? *' : 'Chỗ nào khiến bạn khó dùng? (không bắt buộc)';
  const optionalText = (key: 'steps' | 'expectedResult' | 'benefit', label: string) => <div><label htmlFor={`feedback-${key}`} className={labelClass}>{label} (không bắt buộc)</label><Textarea id={`feedback-${key}`} rows={3} maxLength={2000} value={draft[key]} onChange={event => change(key, event.target.value)} className="mt-2" /></div>;
  return <div className="min-h-screen bg-background font-body text-on-surface flex flex-col">
    <Header />
    <main className="w-full flex-1 mx-auto max-w-2xl px-6 pb-20 pt-32">
      <h1 className="font-headline text-4xl sm:text-5xl font-bold tracking-display">Góp ý</h1>
      <p className="mt-4 text-lg text-on-surface-variant leading-relaxed">Chọn loại góp ý và cho chúng tôi biết trải nghiệm của bạn.</p>
      <p className="mt-3 text-sm text-on-surface-variant leading-relaxed">Không cần đăng nhập. Các mục có dấu * là bắt buộc.</p>
      {receipt && <div ref={notice} tabIndex={-1} className="mt-6"><FeedbackBanner type="correct" message="Đã gửi góp ý. Cảm ơn bạn!" /><p className="mt-2 text-sm leading-relaxed">Mã góp ý: {receipt.id}</p></div>}
      <form onSubmit={submit} noValidate className="mt-8" aria-busy={pending}>
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">Nội dung góp ý</legend>
          <fieldset><legend className={labelClass}>Loại góp ý</legend><div className="mt-2 flex flex-wrap gap-2">{KINDS.map(item => { const active = kind === item.key; return <button key={item.key} type="button" aria-pressed={active} onClick={() => { setKind(item.key); setErrors({}); setFailure(''); setReceipt(null); }} className={`min-h-[44px] whitespace-nowrap rounded-full px-4 text-sm font-label transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active ? 'bg-on-surface text-surface' : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'}`}>{item.label}</button>; })}</div></fieldset>
          <div><label htmlFor="feedback-feature" className={labelClass}>Phần liên quan *</label><GlideSelect id="feedback-feature" value={draft.feature} options={FEATURE_OPTIONS} ariaLabel="Phần liên quan" placeholder="Chọn một phần" disabled={pending} placement="auto" className="mt-2" onChange={next => change('feature', next)} /><FieldError id="feedback-feature-error">{errors.feature}</FieldError></div>
          {kind === 'experience' && <fieldset aria-describedby={errors.easeRating ? 'feedback-rating-error' : undefined}><legend className={labelClass}>Mức độ dễ sử dụng *</legend><div className="mt-2 flex flex-wrap gap-2">{RATINGS.map((rating, index) => { const active = draft.easeRating === index + 1; return <button key={rating} type="button" aria-pressed={active} onClick={() => change('easeRating', index + 1)} className={`min-h-[44px] whitespace-nowrap rounded-full px-4 text-sm font-label transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active ? 'bg-on-surface text-surface' : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'}`}>{rating}</button>; })}</div><FieldError id="feedback-rating-error">{errors.easeRating}</FieldError></fieldset>}
          <div><label htmlFor="feedback-message" className={labelClass}>{messageLabel}</label><Textarea id="feedback-message" rows={4} maxLength={3000} required={kind !== 'experience'} value={draft.message} onChange={event => change('message', event.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'feedback-message-help feedback-message-error' : 'feedback-message-help'} className="mt-2" /><p id="feedback-message-help" className="mt-2 text-sm text-on-surface-variant leading-relaxed">Tối đa 3.000 ký tự.</p><FieldError id="feedback-message-error">{errors.message}</FieldError></div>
          {kind === 'bug' && <>{optionalText('steps', 'Bạn đã thao tác thế nào?')}{optionalText('expectedResult', 'Bạn mong đợi kết quả gì?')}</>}
          {kind === 'suggestion' && optionalText('benefit', 'Thay đổi này giúp bạn làm gì?')}
          <div><label htmlFor="feedback-email" className={labelClass}>Email để nhận phản hồi (không bắt buộc)</label><Input id="feedback-email" type="email" autoComplete="email" maxLength={254} value={draft.replyEmail} onChange={event => change('replyEmail', event.target.value)} aria-invalid={Boolean(errors.replyEmail)} aria-describedby={errors.replyEmail ? 'feedback-email-error' : undefined} containerClassName="mt-2" /><FieldError id="feedback-email-error">{errors.replyEmail}</FieldError></div>
          <div className="flex flex-wrap items-center gap-4"><Button type="submit" disabled={pending} icon={pending ? undefined : 'send'}>{pending ? 'Đang gửi…' : 'Gửi góp ý'}</Button><p role="status" className="text-sm text-on-surface-variant leading-relaxed">{pending ? 'Đang gửi góp ý, bạn chờ một chút nhé.' : 'Góp ý được gửi trực tiếp trên trang này.'}</p></div>
        </fieldset>
        {failure && <p role="alert" className="mt-4 text-base leading-relaxed text-error">{failure}{needsLogin && <> <a href="/login" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">Đăng nhập lại (thẻ mới)</a></>}</p>}
      </form>
    </main><Footer />
  </div>;
};
