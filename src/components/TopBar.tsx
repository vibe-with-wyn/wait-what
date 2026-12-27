import * as Switch from '@radix-ui/react-switch';
import {
  ArrowsClockwise,
  BellRinging,
  Eyeglasses,
  MagnifyingGlass,
  SlidersHorizontal,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type { GeminiStatus } from '../lib/types';

interface TopBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  globalSimple: boolean;
  onGlobalSimpleChange: (val: boolean) => void;
  syncing: boolean;
  onSync: () => void;
  pushEnabled: boolean;
  geminiStatus: GeminiStatus;
  onOpenSettings: () => void;
}

export function TopBar({
  query,
  onQueryChange,
  globalSimple,
  onGlobalSimpleChange,
  syncing,
  onSync,
  pushEnabled,
  geminiStatus,
  onOpenSettings,
}: TopBarProps) {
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

            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              className="flex h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:cursor-wait disabled:opacity-60"
            >
              <ArrowsClockwise
                size={16}
                weight="bold"
                className={syncing ? 'animate-spin text-[var(--accent)]' : 'text-[var(--accent)]'}
                aria-hidden="true"
              />
              <span>{syncing ? 'Digging...' : 'Sync'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings and push notification controls"
              className={[
                'relative flex h-10 items-center justify-center gap-1.5 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]',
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
          </div>
        </div>

        {/* Search + mobile Simple Mode row */}
        <div className="flex items-center gap-2">
          <search className="relative flex-1">
            <MagnifyingGlass
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search whatever buzzword someone just dropped in standup..."
              aria-label="Filter feed items"
              className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X size={14} weight="bold" aria-hidden="true" />
              </button>
            )}
          </search>

          <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] sm:hidden">
            <Eyeglasses
              size={16}
              weight={globalSimple ? 'fill' : 'regular'}
              className={globalSimple ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'}
              aria-hidden="true"
            />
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
