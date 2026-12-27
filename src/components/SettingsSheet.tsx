import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import {
  BellRinging,
  BellSlash,
  Clock,
  Desktop,
  DeviceMobile,
  LockKey,
  Moon,
  PaperPlaneTilt,
  Plus,
  Share,
  Sun,
  Trash,
  X,
} from '@phosphor-icons/react';
import type { ThemeChoice } from '../hooks/useTheme';
import type { PlatformInfo } from '../lib/pushClient';
import type { AppSettings, SyncRun } from '../lib/types';

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings | null;
  runs: SyncRun[];
  platform: PlatformInfo;
  pushEnabled: boolean;
  pushBusy: boolean;
  onTogglePush: (enable: boolean) => Promise<void>;
  onTestPush: () => Promise<void>;
  onSaveWatchlist: (topics: string[]) => Promise<void>;
  theme: ThemeChoice;
  systemPrefersDark: boolean;
  onThemeChange: (next: ThemeChoice) => void;
  onLockDevice: () => void;
}

export function SettingsSheet({
  open,
  onOpenChange,
  settings,
  runs,
  platform,
  pushEnabled,
  pushBusy,
  onTogglePush,
  onTestPush,
  onSaveWatchlist,
  theme,
  systemPrefersDark,
  onThemeChange,
  onLockDevice,
}: SettingsSheetProps) {
  const [newTopic, setNewTopic] = useState('');
  const [savingTopics, setSavingTopics] = useState(false);

  const topics = settings?.watchlistTopics ?? [];

  async function handleAddTopic(e: FormEvent) {
    e.preventDefault();
    const clean = newTopic.trim();
    if (!clean || topics.includes(clean)) return;
    setSavingTopics(true);
    try {
      await onSaveWatchlist([...topics, clean]);
      setNewTopic('');
    } finally {
      setSavingTopics(false);
    }
  }

  async function handleRemoveTopic(topic: string) {
    if (topics.length <= 1) return;
    setSavingTopics(true);
    try {
      await onSaveWatchlist(topics.filter((t) => t !== topic));
    } finally {
      setSavingTopics(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ww-overlay fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="ww-sheet fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border sm:p-7"
        >
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <Dialog.Title className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  Settings & Alerts
                </Dialog.Title>
                <p className="text-xs text-[var(--text-secondary)]">
                  Decide when this app is allowed to bother you.
                </p>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close settings"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={18} weight="bold" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            {/* Section 1: Push Notifications */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent)]">
                    {pushEnabled ? (
                      <BellRinging size={18} weight="duotone" aria-hidden="true" />
                    ) : (
                      <BellSlash size={18} weight="regular" className="text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">Push notifications</h2>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      This device: <strong className="text-[var(--text-primary)]">{platform.deviceLabel}</strong>.{' '}
                      {settings?.pushDeviceCount ?? 0} device(s) signed up to be interrupted.
                    </p>
                  </div>
                </div>
                <Switch.Root
                  checked={pushEnabled}
                  disabled={pushBusy || platform.needsIosHomeScreen || !platform.supportsPush}
                  onCheckedChange={(checked) => void onTogglePush(checked)}
                  aria-label="Enable push notifications on this device"
                  className="ww-switch-root shrink-0"
                >
                  <Switch.Thumb className="ww-switch-thumb" />
                </Switch.Root>
              </div>

              {platform.needsIosHomeScreen && (
                <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)]">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                    <DeviceMobile size={15} weight="bold" aria-hidden="true" />
                    Apple says you must install this first
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[var(--text-secondary)]">
                    <li>
                      Tap <Share size={13} className="inline align-text-bottom" aria-hidden="true" />{' '}
                      <strong>Share</strong> in Safari.
                    </li>
                    <li>
                      Tap <strong>Add to Home Screen</strong>, then open WaitWhat from the Home Screen icon to flip
                      alerts on.
                    </li>
                  </ol>
                </div>
              )}

              {!platform.supportsPush && !platform.needsIosHomeScreen && (
                <p className="text-xs text-[var(--text-muted)]">
                  This browser context does not expose Web Push. Open WaitWhat over HTTPS (or localhost in Chrome/Edge).
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  VAPID keys: {settings?.hasVapidKeys ? 'ready' : 'missing in secrets'}
                </span>
                <button
                  type="button"
                  disabled={!pushEnabled || pushBusy}
                  onClick={() => void onTestPush()}
                  className="flex h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" />
                  <span>Ping me now</span>
                </button>
              </div>
            </section>

            {/* Section 2: Schedule & AI Status */}
            <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Clock size={15} weight="bold" className="text-[var(--accent)]" aria-hidden="true" />
                <span>Daily Auto-Sync</span>
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Schedule</dt>
                  <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {settings?.dailyCronLabel || '08:30 AM (UTC+8)'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Gemini API
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {settings?.hasGeminiKey ? 'Connected (2.5 Flash)' : 'Missing (raw posts only)'}
                  </dd>
                </div>
              </dl>
              {settings?.lastSyncStatus && (
                <p className="mt-3 border-t border-[var(--border-hairline)] pt-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  Last run: {settings.lastSyncStatus}
                </p>
              )}
              {runs.length > 0 && (
                <details className="mt-2.5 text-xs text-[var(--text-secondary)]">
                  <summary className="cursor-pointer font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Recent sync log ({runs.length})
                  </summary>
                  <ul className="mt-2 space-y-1.5 font-mono text-[11px]">
                    {runs.slice(0, 4).map((run) => (
                      <li key={run.id} className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                        <span className="text-[var(--text-primary)]">{run.source_mode}</span>: {run.items_created} new,{' '}
                        {run.push_sent} pushed ({run.status})
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

            {/* Section 3: Watchlist Topics */}
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Topics you refuse to miss</h2>
              <form onSubmit={handleAddTopic} className="flex gap-2">
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Add another rabbit hole (e.g. voice agents, evals)"
                  className="h-10 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingTopics || !newTopic.trim()}
                  className="flex h-10 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={14} weight="bold" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </form>

              <ul className="flex flex-wrap gap-2">
                {topics.map((topic) => (
                  <li
                    key={topic}
                    className="flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-2.5 pr-1.5 py-1 text-xs text-[var(--text-primary)]"
                  >
                    <span className="font-mono text-[11px]">{topic}</span>
                    {topics.length > 1 && (
                      <button
                        type="button"
                        disabled={savingTopics}
                        onClick={() => void handleRemoveTopic(topic)}
                        aria-label={`Remove topic ${topic}`}
                        className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash size={12} weight="bold" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* Section 4: Appearance (3-state: System / Light / Dark) */}
            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h2>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Color theme">
                {(
                  [
                    {
                      value: 'system',
                      label: `System (${systemPrefersDark ? 'dark' : 'light'})`,
                      icon: Desktop,
                    },
                    { value: 'light', label: 'Light', icon: Sun },
                    { value: 'dark', label: 'Dark', icon: Moon },
                  ] as const
                ).map(({ value, label, icon: Icon }) => {
                  const selected = theme === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onThemeChange(value)}
                      className={[
                        'flex h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                      ].join(' ')}
                    >
                      <Icon size={15} weight={selected ? 'fill' : 'regular'} aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 5: Lock Device */}
            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Stays unlocked 30 days because typing PINs daily is miserable.
              </span>
              <button
                type="button"
                onClick={onLockDevice}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
              >
                <LockKey size={15} weight="bold" aria-hidden="true" />
                <span>Lock device</span>
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
