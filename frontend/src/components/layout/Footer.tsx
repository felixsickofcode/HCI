import React from 'react';
import { Link } from 'react-router-dom';
import { PROJECT_CREDIT, TEAM_MEMBERS } from '../../config/site';

export interface FooterProps {
  className?: string;
}

// Trang phụ (đều có thật): trợ năng và góp ý.
const SUPPORT_LINKS = [
  { label: 'Trợ năng', path: '/tro-nang' },
  { label: 'Góp ý', path: '/gop-y' },
];

/**
 * Chân trang: ghi công đồ án + thành viên nhóm (trái), trang phụ Trợ năng / Góp ý (phải).
 */
export const Footer: React.FC<FooterProps> = ({ className = '' }) => {
  const year = new Date().getFullYear();
  // Mặc định cách nội dung phía trên 96px; trang nào truyền mt-* riêng (vd. trang chủ mt-0) thì dùng giá trị đó.
  const margin = /(^|\s)mt-/.test(className) ? '' : 'mt-24';

  return (
    <footer className={`w-full ${margin} border-t border-outline-variant bg-background ${className}`}>
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-10 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm font-label font-emphasis text-on-surface">
            © {year} LexiEase · {PROJECT_CREDIT}
          </p>
          <ul aria-label="Thành viên nhóm" className="mt-3 grid gap-x-8 gap-y-1 text-sm font-label text-on-surface-variant sm:grid-cols-2">
            {TEAM_MEMBERS.map((member) => (
              <li key={member.studentId}>
                {member.name} <span className="tabular-nums text-outline">· {member.studentId}</span>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Hỗ trợ">
          <ul className="flex flex-wrap items-center gap-1 -mx-3 md:-my-3">
            {SUPPORT_LINKS.map((link) => (
              <li key={link.path}>
                <Link
                  to={link.path}
                  className="inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-label text-on-surface-variant transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
};
