import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import type { PaginationMeta } from '../lib/types';

interface PaginationBarProps {
  pagination: PaginationMeta;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
}

function buildPageSlots(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const slots: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) slots.push('ellipsis');
  for (let p = start; p <= end; p++) slots.push(p);
  if (end < total - 1) slots.push('ellipsis');
  slots.push(total);

  return slots;
}

export function PaginationBar({ pagination, loading, onPageChange }: PaginationBarProps) {
  const { page, pageSize, totalItems, totalPages, hasPrev, hasNext } = pagination;
  if (totalItems === 0 || totalPages <= 1) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);
  const slots = buildPageSlots(page, totalPages);

  return (
    <nav
      aria-label="Feed pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-5"
    >
      <p className="font-mono text-xs text-[var(--text-muted)]">
        Showing <span className="text-[var(--text-primary)]">{from}-{to}</span> of{' '}
        <span className="text-[var(--text-primary)]">{totalItems}</span>
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!hasPrev || loading}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          className="flex h-10 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <CaretLeft size={14} weight="bold" aria-hidden="true" />
          <span>Prev</span>
        </button>

        {/* Compact mobile page indicator */}
        <span className="px-2 font-mono text-xs text-[var(--text-secondary)] sm:hidden">
          {page} / {totalPages}
        </span>

        {/* Desktop page numbers */}
        <div className="hidden items-center gap-1 sm:flex">
          {slots.map((slot, idx) =>
            slot === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                className="flex h-10 w-8 items-center justify-center font-mono text-xs text-[var(--text-muted)]"
                aria-hidden="true"
              >
                ...
              </span>
            ) : (
              <button
                key={slot}
                type="button"
                disabled={loading}
                onClick={() => onPageChange(slot)}
                aria-current={slot === page ? 'page' : undefined}
                aria-label={`Page ${slot}`}
                className={[
                  'flex h-10 min-w-10 items-center justify-center rounded-lg border px-2.5 font-mono text-xs font-semibold transition-colors cursor-pointer disabled:cursor-wait',
                  slot === page
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                {slot}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={!hasNext || loading}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          className="flex h-10 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <span>Next</span>
          <CaretRight size={14} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
