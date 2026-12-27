import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import {
  AndroidLogo,
  AppleLogo,
  BookOpenText,
  Desktop,
  DownloadSimple,
  Share,
  X,
} from '@phosphor-icons/react';
import { useInstallPrompt } from '../lib/installPrompt';
import type { PlatformInfo } from '../lib/pushClient';
import { HintTooltip } from './HintTooltip';
import { ScrollPanel } from './ScrollPanel';

interface InstallWidgetProps {
  platform: PlatformInfo;
  onNotify: (msg: string) => void;
}

type GuideTab = 'android' | 'ios' | 'desktop';

function defaultTabForPlatform(platform: PlatformInfo): GuideTab {
  if (platform.isIos) return 'ios';
  if (/Android/i.test(navigator.userAgent || '')) return 'android';
  return 'android';
}

export function InstallWidget({ platform, onNotify }: InstallWidgetProps) {
  const { canPromptNatively, isInstalled, triggerInstall } = useInstallPrompt();
  const [bannerOpen, setBannerOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>(() => defaultTabForPlatform(platform));
  const [installing, setInstalling] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Close floating banner when clicking outside or pressing Escape
  useEffect(() => {
    if (!bannerOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setBannerOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setBannerOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [bannerOpen]);

  // Already running as an installed standalone PWA: stay completely out of the way
  if (platform.isStandalone || isInstalled) return null;

  async function handleInstallClick() {
    if (installing) return;
    setInstalling(true);
    try {
      const outcome = await triggerInstall();
      if (outcome === 'accepted') {
        setBannerOpen(false);
        onNotify('Installed. Welcome to your home screen.');
      } else if (outcome === 'dismissed') {
        onNotify('Changed your mind. The install button will wait here.');
      } else {
        // Browser did not provide a native prompt (iOS Safari, Firefox, or suppressed prompt): open manual guide
        setBannerOpen(false);
        setGuideTab(platform.isIos ? 'ios' : /Android/i.test(navigator.userAgent || '') ? 'android' : 'desktop');
        setGuideOpen(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <>
      <div ref={containerRef} className="fixed bottom-5 left-5 z-30 flex flex-col items-start gap-2.5">
        {/* Floating Install Banner */}
        {bannerOpen && (
          <section
            role="region"
            aria-label="Install WaitWhat"
            className="ww-select-content w-[calc(100vw-2.5rem)] max-w-xs rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-lg"
            data-state="open"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon.svg"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-md border border-[var(--border-hairline)]"
                />
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">Install WaitWhat</h2>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">no app store, zero bloat</p>
                </div>
              </div>
              <HintTooltip label="Close" side="left">
                <button
                  type="button"
                  onClick={() => setBannerOpen(false)}
                  aria-label="Close install banner"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={14} weight="bold" aria-hidden="true" />
                </button>
              </HintTooltip>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Skip hunting for that tiny browser install icon. Put WaitWhat on your home screen or desktop so it stops
              disappearing under 40 open tabs.
            </p>

            <div className="mt-3.5 flex flex-col gap-2">
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleInstallClick()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                <span>
                  {installing
                    ? 'Opening prompt...'
                    : canPromptNatively
                      ? 'Install now'
                      : 'Install / See steps'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBannerOpen(false);
                  setGuideOpen(true);
                }}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <BookOpenText size={14} weight="regular" aria-hidden="true" />
                <span>Manual steps (Android &amp; iOS)</span>
              </button>
            </div>
          </section>
        )}

        {/* Small floating WaitWhat icon trigger */}
        <HintTooltip label={bannerOpen ? 'Hide install prompt' : 'Install WaitWhat app'} side="right">
          <button
            type="button"
            onClick={() => setBannerOpen((v) => !v)}
            aria-expanded={bannerOpen}
            aria-label="Install WaitWhat app"
            className={[
              'relative flex h-11 w-11 items-center justify-center rounded-lg border bg-[var(--bg-surface)] shadow-md transition-colors cursor-pointer',
              bannerOpen
                ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
                : 'border-[var(--border-strong)] hover:border-[var(--accent)]',
            ].join(' ')}
          >
            <img src="/favicon.svg" alt="" width={26} height={26} className="h-6.5 w-6.5 rounded-[5px]" />
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-[2px] border border-[var(--bg-canvas)] bg-[var(--accent)]"
            />
          </button>
        </HintTooltip>
      </div>

      {/* Fallback Step-by-Step Guide Modal (Humanized, plain English for Android, iOS, Desktop) */}
      <Dialog.Root open={guideOpen} onOpenChange={setGuideOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="ww-overlay fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content
            aria-describedby={undefined}
            className="ww-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border"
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
                  <HintTooltip label="Close guide" shortcut="Esc" side="left">
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close install guide"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X size={18} weight="bold" aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </HintTooltip>
                </div>

                <Tabs.Root value={guideTab} onValueChange={(v) => setGuideTab(v as GuideTab)}>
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

                  {/* Android Instructions (Humanized, clear, no AI fluff) */}
                  <Tabs.Content value="android" className="mt-4 space-y-3">
                    <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                      <li className="flex gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--accent-soft)] font-mono text-xs font-semibold text-[var(--accent)]">
                          1
                        </span>
                        <span>
                          Open WaitWhat in Chrome, Brave, or Edge. In-app browsers inside Messenger, Instagram, or
                          Reddit cannot install web apps.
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
                          Open WaitWhat from your home screen or app drawer, enter your PIN once, and turn on Push
                          notifications in Settings.
                        </span>
                      </li>
                    </ol>
                  </Tabs.Content>

                  {/* iOS Instructions (Humanized, clear, no AI fluff) */}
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
                          Tap the <Share size={14} className="inline align-text-bottom text-[var(--accent)]" aria-hidden="true" />{' '}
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
                          Close Safari and open WaitWhat from the new Home Screen icon. Enter your PIN, open Settings,
                          and switch Push notifications on.
                        </span>
                      </li>
                    </ol>
                  </Tabs.Content>

                  {/* Desktop Instructions (Humanized, clear) */}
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
                  Why did the automatic button open this guide instead? Browsers hide the one-click install popup on
                  iOS Safari, Firefox, private windows, or right after you dismiss an earlier install prompt.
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
    </>
  );
}
