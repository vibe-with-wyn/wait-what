import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { AndroidLogo, AppleLogo, Desktop, Share, X } from '@phosphor-icons/react';
import { ScrollPanel } from './ScrollPanel';

export type GuideTab = 'android' | 'ios' | 'desktop';

interface InstallGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guideTab: GuideTab;
  onGuideTabChange: (tab: GuideTab) => void;
}

export function InstallGuideModal({
  open,
  onOpenChange,
  guideTab,
  onGuideTabChange,
}: InstallGuideModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ww-overlay fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="ww-sheet fixed inset-x-0 bottom-0 z-[75] flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border sm:pb-0"
        >
          <ScrollPanel className="max-h-[90dvh] w-full" viewportClassName="max-h-[90dvh]">
            <div className="space-y-5 p-6 pr-8 sm:p-7 sm:pr-9">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <Dialog.Title className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                    How to install WaitWhat
                  </Dialog.Title>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Some browsers hide the automatic install prompt. Follow these steps for your device.
                  </p>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close install guide"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={18} weight="bold" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <Tabs.Root value={guideTab} onValueChange={(v) => onGuideTabChange(v as GuideTab)}>
                <Tabs.List
                  aria-label="Choose device instructions"
                  className="grid grid-cols-3 gap-1.5 border-b border-[var(--border-hairline)] pb-3"
                >
                  {(
                    [
                      { key: 'android', label: 'Android', icon: AndroidLogo },
                      { key: 'ios', label: 'iPhone / iPad', icon: AppleLogo },
                      { key: 'desktop', label: 'Desktop', icon: Desktop },
                    ] as const
                  ).map(({ key, label, icon: Icon }) => {
                    const active = guideTab === key;
                    return (
                      <Tabs.Trigger
                        key={key}
                        value={key}
                        className={[
                          'flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer',
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                        ].join(' ')}
                      >
                        <Icon size={15} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </Tabs.Trigger>
                    );
                  })}
                </Tabs.List>

                <Tabs.Content value="android" className="mt-4 space-y-3">
                  <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        1
                      </span>
                      <span>
                        Open WaitWhat in Chrome, Brave, or Edge. In-app browsers inside Messenger, Instagram, or Reddit
                        cannot install web apps.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        2
                      </span>
                      <span>
                        Tap the three-dot menu icon in the browser (top right in Chrome and Edge, bottom right in
                        Brave).
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        3
                      </span>
                      <span>
                        Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong> if your browser shows
                        that label instead), then confirm by tapping <strong>Install</strong>.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        4
                      </span>
                      <span>
                        Open WaitWhat from your home screen or app drawer, open Settings, and turn on Push
                        notifications.
                      </span>
                    </li>
                  </ol>
                </Tabs.Content>

                <Tabs.Content value="ios" className="mt-4 space-y-3">
                  <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        1
                      </span>
                      <span>
                        Open WaitWhat in <strong>Safari</strong>. On iPhone and iPad, Safari is required to install a
                        web app with working push notifications.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        2
                      </span>
                      <span>
                        Tap the{' '}
                        <Share size={14} className="inline align-text-bottom text-[var(--accent)]" aria-hidden="true" />{' '}
                        <strong>Share</strong> button (the square with an upward arrow) in the bottom toolbar.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        3
                      </span>
                      <span>
                        Scroll down the share sheet, tap <strong>Add to Home Screen</strong>, then tap{' '}
                        <strong>Add</strong> in the top right.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        4
                      </span>
                      <span>
                        Close Safari and open WaitWhat from the new Home Screen icon, open Settings, and switch Push
                        notifications on.
                      </span>
                    </li>
                  </ol>
                </Tabs.Content>

                <Tabs.Content value="desktop" className="mt-4 space-y-3">
                  <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        1
                      </span>
                      <span>
                        Check the right side of the address bar for the small monitor-and-arrow{' '}
                        <strong>Install</strong> icon and click it.
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        2
                      </span>
                      <span>
                        If that icon is missing, open the browser menu in the top right and select{' '}
                        <strong>Cast, save, and share -&gt; Install page as app</strong> (Chrome) or{' '}
                        <strong>Apps -&gt; Install this site as an app</strong> (Edge and Brave).
                      </span>
                    </li>
                    <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                        3
                      </span>
                      <span>
                        If you use Brave and push alerts fail after installing, open{' '}
                        <code className="font-mono text-xs">brave://settings/privacy</code>, turn on{' '}
                        <strong>Use Google services for push messaging</strong>, and restart Brave.
                      </span>
                    </li>
                  </ol>
                </Tabs.Content>
              </Tabs.Root>

              <p className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                Why did the automatic button open this guide instead? Browsers hide the one-click install popup on iOS
                Safari, Firefox, private windows, or right after you dismiss an earlier install prompt.
              </p>

              <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="flex h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    Got it
                  </button>
                </Dialog.Close>
              </div>
            </div>
          </ScrollPanel>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
