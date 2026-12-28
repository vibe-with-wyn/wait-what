import { useCallback, useEffect, useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  BookmarkSimple,
  BookOpenText,
  CaretLeft,
  CaretRight,
  ChatsCircle,
  Eye,
  EyeSlash,
  FlowArrow,
  Rows,
  TerminalWindow,
} from '@phosphor-icons/react';
import type { ItemCounts, TabKey } from '../lib/types';
import { HintTooltip } from './HintTooltip';

interface CategoryTabsProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  counts: ItemCounts;
  includeKnown: boolean;
  onToggleIncludeKnown: () => void;
}

const TAB_ITEMS: Array<{
  key: TabKey;
  label: string;
  icon: typeof Rows;
}> = [
  { key: 'all', label: 'All', icon: Rows },
  { key: 'skill', label: 'Skills', icon: TerminalWindow },
  { key: 'technique', label: 'Techniques', icon: FlowArrow },
  { key: 'term', label: 'Terms', icon: BookOpenText },
  { key: 'topic', label: 'Hot Topics', icon: ChatsCircle },
  { key: 'saved', label: 'Saved', icon: BookmarkSimple },
];

interface ScrollMetrics {
  hasOverflow: boolean;
  canScrollLeft: boolean;
  canScrollRight: boolean;
  thumbWidthPct: number;
  thumbOffsetPct: number;
}

const DEFAULT_METRICS: ScrollMetrics = {
  hasOverflow: false,
  canScrollLeft: false,
  canScrollRight: false,
  thumbWidthPct: 100,
  thumbOffsetPct: 0,
};

export function CategoryTabs({
  activeTab,
  onTabChange,
  counts,
  includeKnown,
  onToggleIncludeKnown,
}: CategoryTabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [metrics, setMetrics] = useState<ScrollMetrics>(DEFAULT_METRICS);

  const measureScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const hasOverflow = maxScroll > 4;

    if (!hasOverflow) {
      setMetrics((prev) => (prev.hasOverflow ? DEFAULT_METRICS : prev));
      return;
    }

    const thumbWidthPct = Math.max(18, Math.min(100, (clientWidth / scrollWidth) * 100));
    const progress = maxScroll > 0 ? scrollLeft / maxScroll : 0;
    const thumbOffsetPct = progress * (100 - thumbWidthPct);

    setMetrics({
      hasOverflow: true,
      canScrollLeft: scrollLeft > 4,
      canScrollRight: scrollLeft < maxScroll - 4,
      thumbWidthPct,
      thumbOffsetPct,
    });
  }, []);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      measureScroll();
    });
  }, [measureScroll]);

  useEffect(() => {
    measureScroll();
    const el = listRef.current;
    if (!el) return;

    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(el);
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [measureScroll, scheduleMeasure, counts]);

  // Smoothly keep the active tab visible when selected
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>('[data-state="active"]');
    if (!activeBtn) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeBtn.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [activeTab]);

  function nudgeScroll(direction: -1 | 1) {
    const el = listRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction * Math.max(150, Math.round(el.clientWidth * 0.55)),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  function handleTrackClick(e: React.MouseEvent<HTMLDivElement>) {
    const el = listRef.current;
    const track = trackRef.current;
    if (!el || !track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      left: ratio * maxScroll,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  return (
    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        <Tabs.Root value={activeTab} onValueChange={(v) => onTabChange(v as TabKey)} className="min-w-0 flex-1">
          <div className="relative">
            {/* Left fade + scroll nudge cue when tabs extend off-screen left */}
            {metrics.canScrollLeft && (
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-[var(--bg-canvas)] via-[var(--bg-canvas)]/92 to-transparent pr-5">
                <button
                  type="button"
                  onClick={() => nudgeScroll(-1)}
                  aria-label="Scroll categories left"
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                >
                  <CaretLeft size={14} weight="bold" aria-hidden="true" />
                </button>
              </div>
            )}

            <Tabs.List
              ref={listRef}
              onScroll={scheduleMeasure}
              aria-label="Feed categories"
              className="ww-tabs-scroller flex items-center gap-1 pb-px"
            >
              {TAB_ITEMS.map(({ key, label, icon: Icon }) => {
                const count = counts[key] ?? 0;
                const isActive = activeTab === key;
                return (
                  <Tabs.Trigger
                    key={key}
                    value={key}
                    className={[
                      'group relative flex h-12 shrink-0 snap-start items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors cursor-pointer',
                      isActive
                        ? 'border-[var(--accent)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    <Icon
                      size={16}
                      weight={isActive ? 'duotone' : 'regular'}
                      className={
                        isActive
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                      }
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                    <span
                      className={[
                        'font-mono text-[11px]',
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                      ].join(' ')}
                    >
                      {count}
                    </span>
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>

            {/* Right fade + scroll nudge cue signaling more categories to the right */}
            {metrics.canScrollRight && (
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-[var(--bg-canvas)] via-[var(--bg-canvas)]/92 to-transparent pl-6">
                <button
                  type="button"
                  onClick={() => nudgeScroll(1)}
                  aria-label="Scroll categories right"
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-md border border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] cursor-pointer"
                >
                  <CaretRight size={14} weight="bold" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Emphasized architectural horizontal scrollbar indicator whenever tabs overflow */}
          {metrics.hasOverflow && (
            <div className="flex items-center gap-2 pb-2 pt-0.5">
              <div
                ref={trackRef}
                role="presentation"
                onClick={handleTrackClick}
                aria-hidden="true"
                className="relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]"
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-[2px] bg-[var(--accent)] transition-[width,transform] duration-100 ease-out"
                  style={{
                    width: `${metrics.thumbWidthPct}%`,
                    transform: `translateX(${(metrics.thumbOffsetPct / metrics.thumbWidthPct) * 100}%)`,
                  }}
                />
              </div>
              {metrics.canScrollRight && (
                <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">more -&gt;</span>
              )}
            </div>
          )}
        </Tabs.Root>

        {activeTab !== 'saved' && (
          <HintTooltip
            label={includeKnown ? 'Hide items you already marked Got it' : 'Show items you marked Got it'}
            side="bottom"
          >
            <button
              type="button"
              onClick={onToggleIncludeKnown}
              className="hidden h-9 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:flex cursor-pointer"
            >
              {includeKnown ? (
                <Eye size={14} weight="regular" aria-hidden="true" />
              ) : (
                <EyeSlash size={14} weight="regular" aria-hidden="true" />
              )}
              <span>{includeKnown ? `Showing known (${counts.known})` : `Hide known (${counts.known})`}</span>
            </button>
          </HintTooltip>
        )}
      </div>
    </div>
  );
}
