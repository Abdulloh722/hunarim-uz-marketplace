import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CraftImage } from './CraftVisuals';
import { StatusLabel } from './StatusLabel';

export type ListingRowTone = 'success' | 'warning' | 'danger' | 'neutral';

export interface ListingRowCardProps {
  to: string;
  title: string;
  image?: string;
  priceText: string;
  statusLabel: string;
  statusTone?: ListingRowTone;
  metaText: string;
  description?: string;
  noticeText?: string;
  ctaLabel?: string;
  actions?: ReactNode;
  testId?: string;
}

export function ListingRowCard({
  to,
  title,
  image,
  priceText,
  statusLabel,
  statusTone = 'neutral',
  metaText,
  description,
  noticeText,
  ctaLabel = 'Batafsil',
  actions,
  testId,
}: ListingRowCardProps) {
  return (
    <article
      data-testid={testId}
      className="rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89] dark:hover:border-[#4b83c9] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
    >
      <div className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <Link to={to} className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1 group">
          <div className="w-20 h-16 sm:w-24 sm:h-20 rounded-md overflow-hidden border border-[#e4e2da] dark:border-[#272c36] bg-[#f3f2ee] dark:bg-[#1e222a] shrink-0">
            <CraftImage
              src={image}
              alt={`${title} — ${metaText}`}
              fallbackLabel={title}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-[#14171d] dark:text-[#f4f4f0] group-hover:text-[#1d4e89] dark:group-hover:text-[#7db3f5] truncate max-w-full">
                {title}
              </h2>
              <StatusLabel label={statusLabel} tone={statusTone} />
            </div>

            <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">{metaText}</p>

            {description && (
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] line-clamp-1">{description}</p>
            )}
          </div>

          <div className="hidden sm:flex flex-col items-end justify-center shrink-0 pl-2 text-right">
            <span className="font-mono-tabular text-sm font-bold text-[#14171d] dark:text-[#f4f4f0] whitespace-nowrap">
              {priceText}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#1d4e89] dark:text-[#7db3f5] mt-1 whitespace-nowrap">
              <span>{ctaLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          <Link
            to={to}
            className="sm:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#1d4e89] dark:text-[#7db3f5]"
          >
            <span className="font-mono-tabular text-[#14171d] dark:text-[#f4f4f0] mr-2">
              {priceText}
            </span>
            <span>{ctaLabel}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          {actions}
        </div>
      </div>

      {noticeText && (
        <div className="px-4 py-2 border-t border-rose-200/80 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 text-xs text-[#991b1b] dark:text-[#fca5a5] truncate">
          <strong>Sabab:</strong> {noticeText}
        </div>
      )}
    </article>
  );
}
