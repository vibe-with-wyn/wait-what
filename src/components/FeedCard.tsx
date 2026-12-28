import { memo, useEffect, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  BookmarkSimple,
  BookOpenText,
  ChatsCircle,
  Check,
  Copy,
  Eyeglasses,
  FlowArrow,
  TerminalWindow,
} from '@phosphor-icons/react';
import type { FeedCategory, FeedItem } from '../lib/types';
import { safeHttpUrl } from '../lib/userState';
import { HintTooltip } from './HintTooltip';

interface FeedCardProps {
  item: FeedItem;
  deferRender?: boolean;
  globalSimple: boolean;
  onMarkStatus: (id: number, status: 'new' | 'known') => void;
  onToggleBookmark: (id: number, next: boolean) => void;
  onOpenDetail: (item: FeedItem) => void;
  onNotify: (msg: string) => void;
}

const CATEGORY_META: Record<FeedCategory, { label: string; icon: typeof TerminalWindow }> = {
  skill: { label: 'SKILL', icon: TerminalWindow },
  technique: { label: 'TECHNIQUE', icon: FlowArrow },
  term: { label: 'TERM', icon: BookOpenText },
  topic: { label: 'HOT TOPIC', icon: ChatsCircle },
};

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return `${days}d ago`;
}

export const FeedCard = memo(function FeedCard({
  item,
  deferRender = false,
  globalSimple,
  onMarkStatus,
  onToggleBookmark,
  onOpenDetail,
  onNotify,
}: FeedCardProps) {
  const [localOverride, setLocalOverride] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  // Sync card back to the global Plain English preference whenever the user flips the global toggle
  useEffect(() => {
    setLocalOverride(null);
  }, [globalSimple]);

  const isSimple = localOverride !== null ? localOverride : globalSimple;
  const safePrimaryUrl = safeHttpUrl(item.primaryUrl);
  const meta = CATEGORY_META[item.category];
  const CategoryIcon = meta.icon;

  async function handleCopyCmd() {
    if (!item.installCmd) return;
    try {
      await navigator.clipboard.writeText(item.installCmd);
      setCopied(true);
      onNotify('Copied. Go pretend you knew this all along.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Could not copy automatically. Select the text manually.');
    }
  }

  return (
    <article
      className={[
        'ww-card group rounded-xl border bg-[var(--bg-surface)] p-5 sm:p-6 transition-colors',
        deferRender ? 'ww-card-deferred' : '',
        isSimple ? 'border-[var(--sage-border)]' : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]',
        item.status === 'known' ? 'opacity-70' : '',
      ].join(' ')}
    >
      {/* Card meta header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide',
              isSimple
                ? 'border-[var(--sage-border)] bg-[var(--sage-soft)] text-[var(--sage)]'
                : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]',
            ].join(' ')}
          >
            <CategoryIcon size={13} weight="bold" aria-hidden="true" />
            {meta.label}
          </span>

          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {item.sourcePlatform} · {formatRelativeTime(item.createdAt)}
          </span>

          {item.isStarter && (
            <span className="rounded-[4px] border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              starter
            </span>
          )}
        </div>

        {/* Instant per-card Simple Explanation toggle */}
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
          <Eyeglasses
            size={15}
            weight={isSimple ? 'fill' : 'regular'}
            className={isSimple ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'}
            aria-hidden="true"
          />
          <span className={isSimple ? 'text-[var(--sage)]' : 'text-[var(--text-secondary)]'}>
            {isSimple ? 'Plain English' : 'Confused?'}
          </span>
          <Switch.Root
            checked={isSimple}
            onCheckedChange={(checked) => setLocalOverride(checked)}
            aria-label={`Simple explanation mode for ${item.title}`}
            className="ww-switch-root ww-switch-sage"
          >
            <Switch.Thumb className="ww-switch-thumb" />
          </Switch.Root>
        </label>
      </div>

      {/* Title */}
      <h2 className="text-lg font-semibold leading-snug tracking-tight text-[var(--text-primary)]">
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
        >
          {item.title}
        </button>
      </h2>

      {/* Content switches instantaneously between humanized news and plain-English Simple Mode */}
      {isSimple ? (
        <div className="mt-3 space-y-3 rounded-lg border border-[var(--sage-border)] bg-[var(--sage-soft)] p-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sage)]">
              Plain English
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">{item.simple.summary}</p>
          </div>

          <div className="border-t border-[var(--sage-border)] pt-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sage)]">
              Everyday analogy
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{item.simple.analogy}</p>
          </div>

          <div className="border-t border-[var(--sage-border)] pt-2.5">
            <p className="text-xs font-medium text-[var(--text-primary)]">
              <span className="font-mono uppercase tracking-wider text-[var(--sage)]">10-sec take: </span>
              {item.simple.tldr}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 space-y-3">
          {item.sharp.headline && (
            <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">{item.sharp.headline}</p>
          )}
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{item.sharp.summary}</p>

          {(item.sharp.hype || item.sharp.reality) && (
            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  The hype
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{item.sharp.hype}</p>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  The reality
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">{item.sharp.reality}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional install / try command */}
      {item.installCmd && (
        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
          <code className="truncate font-mono text-xs text-[var(--text-primary)]">{item.installCmd}</code>
          <HintTooltip label={copied ? 'Copied!' : 'Copy command'}>
            <button
              type="button"
              onClick={handleCopyCmd}
              aria-label="Copy command"
              className="flex h-8 shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {copied ? (
                <Check size={14} weight="bold" className="text-[var(--sage)]" aria-hidden="true" />
              ) : (
                <Copy size={14} weight="regular" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </HintTooltip>
        </div>
      )}

      {/* Footer actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-[4px] border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onMarkStatus(item.id, item.status === 'known' ? 'new' : 'known')}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
          >
            {item.status === 'known' ? (
              <>
                <ArrowCounterClockwise size={15} weight="bold" aria-hidden="true" />
                <span>Bring back</span>
              </>
            ) : (
              <>
                <Check size={15} weight="bold" aria-hidden="true" />
                <span>Got it</span>
              </>
            )}
          </button>

          <HintTooltip label={item.bookmarked ? 'Remove from saved' : 'Save for later'}>
            <button
              type="button"
              onClick={() => onToggleBookmark(item.id, !item.bookmarked)}
              aria-label={item.bookmarked ? 'Remove from saved' : 'Save card'}
              aria-pressed={item.bookmarked}
              className={[
                'flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer',
                item.bookmarked
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              <BookmarkSimple size={17} weight={item.bookmarked ? 'fill' : 'regular'} aria-hidden="true" />
            </button>
          </HintTooltip>

          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="flex h-10 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span>Details</span>
          </button>

          {safePrimaryUrl && (
            <HintTooltip label={`Open on ${item.sourcePlatform}`}>
              <a
                href={safePrimaryUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open primary source for ${item.title}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <ArrowUpRight size={17} weight="bold" aria-hidden="true" />
              </a>
            </HintTooltip>
          )}
        </div>
      </div>
    </article>
  );
});
