import React, { useState } from 'react';
import { Header, Footer } from '../../components/layout';
import { FEEDBACK_EMAIL } from '../../config/site';

const KINDS = ['Báo lỗi', 'Góp ý', 'Khác'] as const;
type Kind = (typeof KINDS)[number];

/**
 * Góp ý: chưa có API riêng, nên bấm gửi sẽ mở ứng dụng email với nội dung điền sẵn
 * gửi tới FEEDBACK_EMAIL (đặt trong frontend/.env).
 */
export const Feedback: React.FC = () => {
  const [kind, setKind] = useState<Kind>('Góp ý');
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(false);
  const ready = FEEDBACK_EMAIL.length > 0;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim()) {
      setError('Bạn hãy viết vài dòng góp ý trước khi gửi.');
      return;
    }
    setError('');
    const body = `${message.trim()}${replyTo.trim() ? `\n\nEmail để trả lời: ${replyTo.trim()}` : ''}`;
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`[LexiEase] ${kind}`)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  };

  return (
    <div className="min-h-screen bg-background font-body text-on-surface flex flex-col">
      <Header />
      <main className="w-full flex-1 mx-auto max-w-2xl px-6 pb-20 pt-32">
        <h1 className="font-headline text-4xl sm:text-5xl/heading font-bold leading-heading tracking-display text-on-surface">Góp ý</h1>
        <p className="mt-4 text-lg text-on-surface-variant leading-relaxed">
          Chỗ nào khó đọc, khó bấm hay bị lỗi, bạn cứ viết lại. Mỗi góp ý đều được đọc.
        </p>

        <form onSubmit={submit} noValidate className="mt-10 flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-label font-emphasis text-on-surface">Loại góp ý</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {KINDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={kind === item}
                  onClick={() => setKind(item)}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-label font-emphasis transition-colors ${
                    kind === item ? 'bg-on-surface text-surface' : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="feedback-message" className="text-sm font-label font-emphasis text-on-surface">
              Nội dung
            </label>
            <textarea
              id="feedback-message"
              rows={6}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (error) setError('');
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'feedback-error' : undefined}
              className={`mt-2 block w-full resize-y rounded-card border bg-surface-container-lowest px-4 py-3 text-base leading-relaxed text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                error ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
              }`}
              placeholder="Ví dụ: chữ ở trang đọc hơi nhỏ trên điện thoại…"
            />
            {error && (
              <p id="feedback-error" role="alert" className="mt-2 text-sm text-error">
                {error}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="feedback-email" className="text-sm font-label font-emphasis text-on-surface">
              Email để chúng tôi trả lời <span className="font-normal text-on-surface-variant">(không bắt buộc)</span>
            </label>
            <input
              id="feedback-email"
              type="email"
              autoComplete="email"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              className="mt-2 block min-h-[44px] w-full rounded-control border border-outline-variant bg-surface-container-lowest px-4 text-base text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={!ready}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 text-base font-label font-emphasis text-on-primary transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              Gửi góp ý
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">send</span>
            </button>
            <p aria-live="polite" className="text-sm text-on-surface-variant">
              {!ready
                ? 'Mục góp ý đang được thiết lập, bạn quay lại sau nhé.'
                : opened
                  ? 'Ứng dụng email đã mở với nội dung điền sẵn, bạn chỉ cần bấm gửi.'
                  : 'Bấm gửi sẽ mở ứng dụng email của bạn.'}
            </p>
          </div>
        </form>
      </main>
      <Footer />
    </div>
  );
};
