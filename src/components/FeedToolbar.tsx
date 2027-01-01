import * as Select from '@radix-ui/react-select';
import { CaretDown, Check, FunnelSimple, ListNumbers } from '@phosphor-icons/react';
import type { PaginationMeta, SortMode } from '../lib/types';

interface FeedToolbarProps {
  sort: SortMode;
  onSortChange: (next: SortMode) => void;
  pageSize: number;
  onPageSizeChange: (next: number) => void;
  pagination: PaginationMeta;
}

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'popular', label: 'Most discussed' },
];

const PAGE_SIZE_OPTIONS = [6, 12, 24];

export function FeedToolbar({
  sort,
  onSortChange,
  pageSize,
  onPageSizeChange,
  pagination,
}: FeedToolbarProps) {
  const from = pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const to = Math.min(pagination.page * pagination.pageSize, pagination.totalItems);

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
      <p className="font-mono text-[11px] text-[var(--text-muted)]">
        {pagination.totalItems === 0 ? (
          '0 cards'
        ) : (
          <>
            Showing <span className="text-[var(--text-primary)]">{from}-{to}</span> of{' '}
            <span className="text-[var(--text-primary)]">{pagination.totalItems}</span>
          </>
        )}
      </p>

      <div className="flex items-center gap-2">
        {/* Custom Radix Select: Sort order */}
        <Select.Root value={sort} onValueChange={(v) => onSortChange(v as SortMode)}>
          <Select.Trigger
            aria-label="Sort cards"
            className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <FunnelSimple size={14} weight="bold" className="text-[var(--accent)]" aria-hidden="true" />
            <Select.Value />
            <Select.Icon className="text-[var(--text-muted)]">
              <CaretDown size={12} weight="bold" aria-hidden="true" />
            </Select.Icon>
          </Select.Trigger>

          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={6}
              align="end"
              className="ww-select-content z-50 min-w-[164px] overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-lg"
            >
              <Select.Viewport>
                {SORT_OPTIONS.map((opt) => (
                  <Select.Item
                    key={opt.value}
                    value={opt.value}
                    className="flex h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 text-xs font-medium text-[var(--text-primary)] outline-none transition-colors data-[highlighted]:bg-[var(--bg-subtle)] data-[state=checked]:text-[var(--accent)]"
                  >
                    <Select.ItemText>{opt.label}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={13} weight="bold" aria-hidden="true" />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        {/* Custom Radix Select: Cards per page */}
        <Select.Root value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
          <Select.Trigger
            aria-label="Cards per page"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <ListNumbers size={14} weight="bold" className="text-[var(--text-muted)]" aria-hidden="true" />
            <Select.Value />
            <Select.Icon className="text-[var(--text-muted)]">
              <CaretDown size={12} weight="bold" aria-hidden="true" />
            </Select.Icon>
          </Select.Trigger>

          <Select.Portal>
            <Select.Content
              position="popper"
              sideOffset={6}
              align="end"
              className="ww-select-content z-50 min-w-[116px] overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-lg"
            >
              <Select.Viewport>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <Select.Item
                    key={size}
                    value={String(size)}
                    className="flex h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 font-mono text-xs text-[var(--text-primary)] outline-none transition-colors data-[highlighted]:bg-[var(--bg-subtle)] data-[state=checked]:text-[var(--accent)]"
                  >
                    <Select.ItemText>{size} / page</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={13} weight="bold" aria-hidden="true" />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>
    </div>
  );
}
