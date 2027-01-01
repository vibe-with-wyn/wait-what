import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BookOpenText, DownloadSimple, X } from '@phosphor-icons/react';
import { useInstallPrompt } from '../lib/installPrompt';
import type { PlatformInfo } from '../lib/pushClient';
import { HintTooltip } from './HintTooltip';
import type { GuideTab } from './InstallGuideModal';

const InstallGuideModal = lazy(() =>
  import('./InstallGuideModal').then((m) => ({ default: m.InstallGuideModal }))
);

interface InstallWidgetProps {
  platform: PlatformInfo;
  onNotify: (msg: string) => void;
}

function defaultTabForPlatform(platform: PlatformInfo): GuideTab {
  if (platform.isIos) return 'ios';
  if (/Android/i.test(navigator.userAgent || '')) return 'android';
  return 'desktop';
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
        setBannerOpen(false);
        setGuideTab(defaultTabForPlatform(platform));
        setGuideOpen(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <>
      <div
        ref={containerRef}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-5 z-[60] flex flex-col items-start gap-2.5"
      >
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={15} weight="bold" aria-hidden="true" />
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
                  {installing ? 'Opening prompt...' : canPromptNatively ? 'Install now' : 'Install / See steps'}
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

      <Suspense fallback={null}>
        {guideOpen && (
          <InstallGuideModal
            open={guideOpen}
            onOpenChange={setGuideOpen}
            guideTab={guideTab}
            onGuideTabChange={setGuideTab}
          />
        )}
      </Suspense>
    </>
  );
}
