import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  BookmarkSimple,
  Check,
  Copy,
  Eyeglasses,
  X,
} from '@phosphor-icons/react';
import type { FeedItem } from '../lib/types';
import { safeHttpUrl } from '../lib/userState';
import { HintTooltip } from './HintTooltip';
import { ScrollPanel } from './ScrollPanel';

interface DetailSheetProps {
  item: FeedItem | null;
  globalSimple: boolean;
  onClose: () => void;
  onMarkStatus: (id: number, status: 'new' | 'known') => void;
  onToggleBookmark: (id: number, next: boolean) => void;
  onNotify: (msg: string) => void;
}

export function DetailSheet({
  item,
  globalSimple,
  onClose,
  onMarkStatus,
  onToggleBookmark,
  onNotify,
}: DetailSheetProps) {
  const [localSimple, setLocalSimple] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLocalSimple(null);
  }, [globalSimple]);

  const isSimple = localSimple !== null ? localSimple : globalSimple;

  async function copyCommand(cmd: string) {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      onNotify('Copied. Go pretend you knew this all along.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Copy failed. Highlight the command to copy.');
    }
  }

  return (
    <Dialog.Root
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) {
          setLocalSimple(null);
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="ww-overlay fixed inset-0 z-[64] bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="ww-sheet fixed inset-x-0 bottom-0 z-[65] flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border sm:pb-0"
        >
          {item && (
            <ScrollPanel className="max-h-[90dvh] w-full" viewportClassName="max-h-[90dvh]">
              <div className="space-y-5 p-6 pr-8 sm:p-7 sm:pr-9">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--accent)]">
                    <span>{item.category}</span>
                    <span className="text-[var(--text-muted)]">/</span>
                    <span className="text-[var(--text-muted)]">{item.sourcePlatform}</span>
                  </div>
                  <Dialog.Title className="text-xl font-bold leading-snug tracking-tight text-[var(--text-primary)]">
                    {item.title}
                  </Dialog.Title>
                </div>

                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close detail sheet"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={18} weight="bold" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              {/* Mode toggle bar (full-row label increases mobile touch target) */}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Eyeglasses
                    size={18}
                    weight={isSimple ? 'fill' : 'regular'}
                    className={isSimple ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {isSimple ? 'Plain English mode is on' : 'Still staring at this like "wait, what?"'}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {isSimple
                        ? 'Jargon removed so your brain can take five.'
                        : 'Flip this on for zero jargon and zero extra API wait.'}
                    </p>
                  </div>
                </div>
                <Switch.Root
                  checked={isSimple}
                  onCheckedChange={(checked) => setLocalSimple(checked)}
                  aria-label="Toggle simple explanation in detail view"
                  className="ww-switch-root ww-switch-sage"
                >
                  <Switch.Thumb className="ww-switch-thumb" />
                </Switch.Root>
              </label>

              {/* Body */}
              {isSimple ? (
                <div className="space-y-4 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] p-5">
                  <div>
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--sage)]">
                      Plain English
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">{item.simple.summary}</p>
                  </div>
                  <div className="border-t border-[var(--sage-border)] pt-3.5">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--sage)]">
                      Everyday Analogy
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{item.simple.analogy}</p>
                  </div>
                  <div className="border-t border-[var(--sage-border)] pt-3.5">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--sage)]">
                      Why Care (10 Seconds)
                    </h3>
                    <p className="mt-1.5 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                      {item.simple.tldr}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-base font-medium leading-relaxed text-[var(--text-primary)]">
                    {item.sharp.headline}
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{item.sharp.summary}</p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        The Hype
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{item.sharp.hype}</p>
                    </div>
                    <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
                      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                        The Reality
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">{item.sharp.reality}</p>
                    </div>
                  </div>

                  {item.sharp.whyCare && (
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Why Care
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">{item.sharp.whyCare}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Install / Action Command */}
              {item.installCmd && (
                <div>
                  <h3 className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Try It / Command
                  </h3>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <ScrollPanel orientation="horizontal" className="min-w-0 flex-1" viewportClassName="pb-1">
                      <pre
                        role="region"
                        aria-label="Install command"
                        tabIndex={0}
                        className="font-mono text-xs text-[var(--text-primary)]"
                      >
                        <code>{item.installCmd}</code>
                      </pre>
                    </ScrollPanel>
                    <HintTooltip label={copied ? 'Copied!' : 'Copy command'}>
                      <button
                        type="button"
                        onClick={() => copyCommand(item.installCmd)}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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
                </div>
              )}

              {/* Sources */}
              {item.sources.length > 0 && (
                <div>
                  <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Cited Threads & Sources
                  </h3>
                  <ul className="space-y-2">
                    {item.sources
                      .map((src) => ({ ...src, safeUrl: safeHttpUrl(src.url) }))
                      .filter((src) => src.safeUrl)
                      .map((src, idx) => (
                      <li key={`${src.safeUrl}-${idx}`}>
                        <a
                          href={src.safeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                        >
                          <span className="truncate">{src.title}</span>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                            {src.platform}
                            <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(item.id, !item.bookmarked)}
                  className="flex h-11 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <BookmarkSimple size={16} weight={item.bookmarked ? 'fill' : 'regular'} aria-hidden="true" />
                  <span>{item.bookmarked ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMarkStatus(item.id, item.status === 'known' ? 'new' : 'known');
                    onClose();
                  }}
                  className="flex h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  {item.status === 'known' ? (
                    <>
                      <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
                      <span>Move back to active feed</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} weight="bold" aria-hidden="true" />
                      <span>Got it, spare me next time</span>
                    </>
                  )}
                </button>
              </div>
              </div>
            </ScrollPanel>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
