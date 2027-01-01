import { useEffect, useRef } from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  ArrowsClockwise,
  BellRinging,
  ChatCircleText,
  Eyeglasses,
  MagnifyingGlass,
  SlidersHorizontal,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type { GeminiStatus } from '../lib/types';
import { HintTooltip } from './HintTooltip';

interface TopBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  globalSimple: boolean;
  onGlobalSimpleChange: (val: boolean) => void;
  syncing: boolean;
  onSync: () => void;
  manualSyncsToday?: number;
  manualSyncLimit?: number;
  pushEnabled: boolean;
  geminiStatus: GeminiStatus;
  onOpenFeedback: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  query,
  onQueryChange,
  globalSimple,
  onGlobalSimpleChange,
  syncing,
  onSync,
  manualSyncsToday = 0,
  manualSyncLimit = 2,
  pushEnabled,
  geminiStatus,
  onOpenFeedback,
  onOpenSettings,
}: TopBarProps) {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const manualSyncsLeft = Math.max(0, manualSyncLimit - manualSyncsToday);
  const syncLimitHit = manualSyncsLeft === 0;

  // Press "/" anywhere outside an input to jump directly into search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const active = document.activeElement;
      const isEditable =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable);
      if (isEditable) return;
      e.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-md border border-[var(--border-hairline)]"
            />
            <div className="flex items-baseline gap-2">
              <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">WaitWhat</h1>
              <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline">
                oh great, another new term
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Simple Mode toggle */}
            <label className="hidden cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] sm:flex">
              <Eyeglasses
                size={16}
                weight={globalSimple ? 'fill' : 'regular'}
                className={globalSimple ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'}
                aria-hidden="true"
              />
              <span className={globalSimple ? 'text-[var(--sage)]' : ''}>
                {globalSimple ? 'Plain English' : 'Confused?'}
              </span>
              <Switch.Root
                checked={globalSimple}
                onCheckedChange={onGlobalSimpleChange}
                aria-label="Toggle simple explanations globally"
                className="ww-switch-root ww-switch-sage"
              >
                <Switch.Thumb className="ww-switch-thumb" />
              </Switch.Root>
            </label>

            <HintTooltip
              label={
                syncLimitHit
                  ? `Daily manual sync limit hit (${manualSyncsToday}/${manualSyncLimit}). Resets at midnight UTC+8.`
                  : `Fetch last 30 days & rewrite with Gemini (${manualSyncsLeft} of ${manualSyncLimit} left today)`
              }
              side="bottom"
            >
              <button
                type="button"
                onClick={onSync}
                disabled={syncing}
                className={[
                  'flex h-10 items-center gap-2 rounded-lg border bg-[var(--bg-surface)] px-3 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 cursor-pointer',
                  syncLimitHit
                    ? 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]',
                ].join(' ')}
              >
                <ArrowsClockwise
                  size={16}
                  weight="bold"
                  className={
                    syncing
                      ? 'animate-spin text-[var(--accent)]'
                      : syncLimitHit
                        ? 'text-[var(--text-muted)]'
                        : 'text-[var(--accent)]'
                  }
                  aria-hidden="true"
                />
                <span>{syncing ? 'Digging...' : 'Sync'}</span>
                {!syncing && (
                  <span
                    className={[
                      'hidden rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-medium sm:inline-block',
                      syncLimitHit
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    {manualSyncsLeft}/{manualSyncLimit}
                  </span>
                )}
              </button>
            </HintTooltip>

            <HintTooltip label="Report an issue or suggest a topic" side="bottom">
              <button
                type="button"
                onClick={onOpenFeedback}
                aria-label="Report an issue or suggest a topic"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ChatCircleText size={18} weight="regular" aria-hidden="true" />
              </button>
            </HintTooltip>

            <HintTooltip
              label={
                geminiStatus === 'quota_exceeded'
                  ? 'Gemini free quota reached (open Settings)'
                  : pushEnabled
                    ? 'Settings & Push alerts (active)'
                    : 'Settings & Push alerts'
              }
              side="bottom"
            >
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open settings and push notification controls"
                className={[
                  'relative flex h-10 items-center justify-center gap-1.5 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer',
                  geminiStatus === 'quota_exceeded'
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 text-[var(--accent)]'
                    : 'w-10 border-[var(--border-hairline)]',
                ].join(' ')}
              >
                {geminiStatus === 'quota_exceeded' ? (
                  <>
                    <WarningCircle size={16} weight="bold" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wide">Quota</span>
                  </>
                ) : pushEnabled ? (
                  <BellRinging size={18} weight="duotone" className="text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <SlidersHorizontal size={18} weight="regular" aria-hidden="true" />
                )}
              </button>
            </HintTooltip>
          </div>
        </div>

        {/* Custom command-style search + mobile Simple Mode row */}
        <div className="flex items-center gap-2">
          <search className="relative flex-1">
            <MagnifyingGlass
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (query) onQueryChange('');
                  else searchRef.current?.blur();
                }
              }}
              placeholder="Search whatever buzzword someone just dropped in standup..."
              aria-label="Filter feed items"
              className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] transition-colors"
            />
            {query ? (
              <HintTooltip label="Clear search" shortcut="Esc" side="bottom">
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Clear search"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={15} weight="bold" aria-hidden="true" />
                </button>
              </HintTooltip>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline-block"
              >
                /
              </kbd>
            )}
          </search>

          <label className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] sm:hidden">
            <Eyeglasses
              size={16}
              weight={globalSimple ? 'fill' : 'regular'}
              className={globalSimple ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'}
              aria-hidden="true"
            />
            <span className={globalSimple ? 'text-[var(--sage)]' : ''}>Simple</span>
            <Switch.Root
              checked={globalSimple}
              onCheckedChange={onGlobalSimpleChange}
              aria-label="Toggle simple explanations globally"
              className="ww-switch-root ww-switch-sage"
            >
              <Switch.Thumb className="ww-switch-thumb" />
            </Switch.Root>
          </label>
        </div>
      </div>
    </header>
  );
}
