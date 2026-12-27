import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { ArrowsClockwise, ArrowUpRight, BellRinging, Eye, EyeSlash, Tray, WarningCircle } from '@phosphor-icons/react';
import { CategoryTabs } from './components/CategoryTabs';
import { DetailSheet } from './components/DetailSheet';
import { FeedCard } from './components/FeedCard';
import { FeedSkeleton } from './components/FeedSkeleton';
import { FeedToolbar } from './components/FeedToolbar';
import { PaginationBar } from './components/PaginationBar';
import { PinGate } from './components/PinGate';
import { ScrollPanel } from './components/ScrollPanel';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { SettingsSheet } from './components/SettingsSheet';
import { SplashLoader } from './components/SplashLoader';
import { ToastStack, type ToastMessage } from './components/ToastStack';
import { TopBar } from './components/TopBar';
import { useTheme } from './hooks/useTheme';
import { api, UnauthorizedError } from './lib/api';
import { preloadWaitWhat } from './lib/preload';
import { detectPlatform, disableWebPush, enableWebPush } from './lib/pushClient';
import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SortMode, SyncRun, TabKey } from './lib/types';

const DEFAULT_PAGE_SIZE = 6;

const EMPTY_COUNTS: ItemCounts = {
  all: 0,
  skill: 0,
  technique: 0,
  term: 0,
  topic: 0,
  saved: 0,
  known: 0,
};

const EMPTY_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalItems: 0,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

export function App() {
  const { theme, setTheme, systemPrefersDark } = useTheme();
  const platform = useMemo(() => detectPlatform(), []);

  // Global preloading splash screen state
  const [bootState, setBootState] = useState<'loading' | 'exiting' | 'ready'>('loading');
  const [bootProgress, setBootProgress] = useState(10);
  const [bootStage, setBootStage] = useState('Warming up WaitWhat...');

  const [authState, setAuthState] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const [usingDefaultPin, setUsingDefaultPin] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [includeKnown, setIncludeKnown] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('newest');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [globalSimple, setGlobalSimple] = useState(false);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [counts, setCounts] = useState<ItemCounts>(EMPTY_COUNTS);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [selectedItem, setSelectedItem] = useState<FeedItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [runs, setRuns] = useState<SyncRun[]>([]);

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);
  const skipInitialFetchRef = useRef(false);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.filter((t) => t.text !== text).slice(-2), { id, text }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scrollToTop = useCallback(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  }, []);

  // Debounce search query so skeleton transitions stay smooth while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  // Global boot sequence: preload fonts, icons, manifest, SW, session, and initial feed
  useEffect(() => {
    let active = true;
    const startedAt = performance.now();

    void (async () => {
      const boot = await preloadWaitWhat(DEFAULT_PAGE_SIZE, (pct, stage) => {
        if (!active) return;
        setBootProgress(pct);
        setBootStage(stage);
      });
      if (!active) return;

      setUsingDefaultPin(boot.usingDefaultPin);
      setPushEnabled(boot.pushEnabled);

      if (boot.initialFeed) {
        setItems(boot.initialFeed.items);
        setPagination(boot.initialFeed.pagination);
        setCounts(boot.initialFeed.counts);
        skipInitialFetchRef.current = true;
      }
      if (boot.initialSettings) {
        setSettings(boot.initialSettings.settings);
        setRuns(boot.initialSettings.runs);
      }
      if (boot.deepLinkedItem) {
        setSelectedItem(boot.deepLinkedItem);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('item');
        window.history.replaceState({}, '', cleanUrl.toString());
      }

      setAuthState(boot.authenticated ? 'unlocked' : 'locked');

      const elapsed = performance.now() - startedAt;
      const minSplashMs = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
      if (elapsed < minSplashMs) {
        await new Promise((r) => setTimeout(r, minSplashMs - elapsed));
      }
      if (!active) return;

      setBootState('exiting');
      setTimeout(() => {
        if (active) setBootState('ready');
      }, 210);
    })();

    return () => {
      active = false;
    };
  }, []);

  const loadFeed = useCallback(
    async (targetPage = page) => {
      setLoadingFeed(true);
      try {
        const res = await api.getItems({
          category: activeTab,
          saved: activeTab === 'saved',
          includeKnown,
          q: debouncedQuery,
          sort,
          page: targetPage,
          pageSize,
        });
        setItems(res.items);
        setPagination(res.pagination);
        setCounts(res.counts);
        if (res.pagination.page !== targetPage) {
          setPage(res.pagination.page);
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          setAuthState('locked');
        } else {
          notify(err instanceof Error ? err.message : 'Failed to load feed.');
        }
      } finally {
        setLoadingFeed(false);
      }
    },
    [activeTab, includeKnown, debouncedQuery, sort, pageSize, page, notify]
  );

  const loadSettings = useCallback(async () => {
    try {
      const res = await api.getSettings();
      setSettings(res.settings);
      setRuns(res.runs);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthState('locked');
      }
    }
  }, []);

  useEffect(() => {
    if (authState !== 'unlocked') return;
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    void loadFeed(page);
  }, [authState, loadFeed, page]);

  function handleTabChange(nextTab: TabKey) {
    setActiveTab(nextTab);
    setPage(1);
    scrollToTop();
  }

  function handleToggleIncludeKnown() {
    setIncludeKnown((v) => !v);
    setPage(1);
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    setPage(1);
  }

  function handleSortChange(nextSort: SortMode) {
    setSort(nextSort);
    setPage(1);
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage === page || nextPage < 1 || nextPage > pagination.totalPages) return;
    setPage(nextPage);
    scrollToTop();
  }

  async function handleUnlock(pin: string) {
    await api.unlock(pin);
    setPage(1);
    setAuthState('unlocked');
    void loadSettings();
    notify('You are in. Unlocked for 30 days.');
  }

  async function handleLockDevice() {
    await api.lock();
    setSettingsOpen(false);
    setAuthState('locked');
    notify('Locked. Your secret tech radar is safe.');
  }

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await api.syncNow();
      notify(res.note || `Sync finished: ${res.itemsCreated} new card(s).`);
      setPage(1);
      await Promise.all([loadFeed(1), loadSettings()]);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthState('locked');
      } else {
        notify(err instanceof Error ? err.message : 'Sync failed.');
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleMarkStatus(id: number, status: 'new' | 'known') {
    try {
      const res = await api.updateItem(id, { status });
      setCounts(res.counts);
      if (selectedItem?.id === id) setSelectedItem(res.item);

      const removingFromPage = status === 'known' && !includeKnown && activeTab !== 'saved';
      if (removingFromPage) {
        const remainingOnPage = items.filter((it) => it.id !== id).length;
        const nextPage = remainingOnPage === 0 && page > 1 ? page - 1 : page;
        if (nextPage !== page) setPage(nextPage);
        else void loadFeed(page);
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? res.item : it)));
      }

      notify(
        status === 'known'
          ? 'Hidden. WaitWhat will stop lecturing you about this.'
          : 'Back in your feed.'
      );
    } catch (err) {
      if (err instanceof UnauthorizedError) setAuthState('locked');
      else notify('Could not update card.');
    }
  }

  async function handleToggleBookmark(id: number, next: boolean) {
    try {
      const res = await api.updateItem(id, { bookmarked: next });
      setCounts(res.counts);
      if (selectedItem?.id === id) setSelectedItem(res.item);

      if (!next && activeTab === 'saved') {
        const remainingOnPage = items.filter((it) => it.id !== id).length;
        const nextPage = remainingOnPage === 0 && page > 1 ? page - 1 : page;
        if (nextPage !== page) setPage(nextPage);
        else void loadFeed(page);
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? res.item : it)));
      }

      notify(next ? 'Saved for "later" (we both know what that means).' : 'Removed from saved.');
    } catch (err) {
      if (err instanceof UnauthorizedError) setAuthState('locked');
      else notify('Could not update bookmark.');
    }
  }

  async function handleTogglePush(enable: boolean) {
    setPushBusy(true);
    setPushError(null);
    try {
      if (enable) {
        await enableWebPush(platform.deviceLabel);
        setPushEnabled(true);
        notify(`Push alerts are on for ${platform.deviceLabel}. No more blaming the algorithm.`);
      } else {
        await disableWebPush();
        setPushEnabled(false);
        notify('Push alerts muted here. Enjoy the peace and quiet.');
      }
      await loadSettings();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update push subscription.';
      setPushError(msg);
      notify(msg);
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setPushBusy(true);
    try {
      const res = await api.sendTestPush();
      notify(res.note);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Test push failed.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSaveWatchlist(topics: string[]) {
    const res = await api.updateWatchlist(topics);
    setSettings(res.settings);
    notify('Updated watched topics.');
  }

  return (
    <Tooltip.Provider delayDuration={240} skipDelayDuration={150}>
      {bootState !== 'ready' && (
        <SplashLoader
          progress={bootProgress}
          stage={bootStage}
          exiting={bootState === 'exiting'}
        />
      )}

      {authState === 'locked' && (
        <>
          <PinGate usingDefaultPin={usingDefaultPin} onUnlock={handleUnlock} />
          <ToastStack toasts={toasts} onDismiss={dismissToast} />
        </>
      )}

      {authState === 'unlocked' && (
        <ScrollPanel
          className="h-dvh w-full"
          viewportRef={mainScrollRef}
          onScroll={(top) => setShowScrollTop(top > 320)}
        >
          <div className="min-h-dvh pb-20">
            <TopBar
              query={query}
              onQueryChange={handleQueryChange}
              globalSimple={globalSimple}
              onGlobalSimpleChange={setGlobalSimple}
              syncing={syncing}
              onSync={() => void handleSync()}
              pushEnabled={pushEnabled}
              geminiStatus={settings?.geminiStatus ?? 'ok'}
              onOpenSettings={() => {
                setSettingsOpen(true);
                void loadSettings();
              }}
            />

            <CategoryTabs
              activeTab={activeTab}
              onTabChange={handleTabChange}
              counts={counts}
              includeKnown={includeKnown}
              onToggleIncludeKnown={handleToggleIncludeKnown}
            />

            <main className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
              {/* Compact status strip: Push prompt */}
              {!pushEnabled && (platform.supportsPush || platform.needsIosHomeScreen) && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
                  <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                    <BellRinging
                      size={17}
                      weight="duotone"
                      className="shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      {platform.needsIosHomeScreen
                        ? 'Add WaitWhat to your iPhone Home Screen so it can tap you at 08:30 AM before standup.'
                        : 'Turn on push alerts if you actually want to notice new skills and terms at 08:30 AM.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="h-9 shrink-0 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer"
                  >
                    {platform.needsIosHomeScreen ? 'How to install' : 'Enable alerts'}
                  </button>
                </div>
              )}

              {settings && settings.geminiStatus === 'quota_exceeded' && (
                <div
                  role="status"
                  className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3"
                >
                  <div className="flex items-center gap-2.5 text-xs text-[var(--text-primary)]">
                    <WarningCircle
                      size={18}
                      weight="bold"
                      className="shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Gemini free quota hit.</strong> Syncs fell back to raw posts until daily reset at midnight
                      PT ({settings.geminiCallsToday} call{settings.geminiCallsToday === 1 ? '' : 's'} today).
                    </span>
                  </div>
                  <a
                    href="https://aistudio.google.com/rate-limit"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition-colors"
                  >
                    <span>Check limits</span>
                    <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                  </a>
                </div>
              )}

              {settings && settings.geminiStatus === 'overloaded' && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                  <WarningCircle
                    size={16}
                    weight="bold"
                    className="shrink-0 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>Gemini servers were temporarily busy (503) on the last sync. Hit Sync again in a moment.</span>
                </div>
              )}

              {settings && !settings.hasGeminiKey && (
                <div className="mb-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  No <code>GEMINI_API_KEY</code> yet. Starter cards show full humanized + Simple Mode; drop your free
                  Gemini key into <code>.dev.vars</code> or Cloudflare Secrets so live syncs stop looking like raw RSS.
                </div>
              )}

              {/* Custom Sort & Page Size toolbar (Radix Select, zero native selects) */}
              <FeedToolbar
                sort={sort}
                onSortChange={handleSortChange}
                pageSize={pageSize}
                onPageSizeChange={handlePageSizeChange}
                pagination={pagination}
              />

              {/* Mobile "Hide known" toggle */}
              {activeTab !== 'saved' && (
                <div className="mb-3 flex justify-end md:hidden">
                  <button
                    type="button"
                    onClick={handleToggleIncludeKnown}
                    className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] cursor-pointer"
                  >
                    {includeKnown ? <Eye size={14} aria-hidden="true" /> : <EyeSlash size={14} aria-hidden="true" />}
                    <span>{includeKnown ? `Showing known (${counts.known})` : `Hide known (${counts.known})`}</span>
                  </button>
                </div>
              )}

              {/* Feed list with modern card-matched skeleton loading */}
              {loadingFeed ? (
                <FeedSkeleton count={3} />
              ) : items.length === 0 ? (
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <Tray size={22} weight="duotone" aria-hidden="true" />
                  </div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">Surprisingly caught up</h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                    {debouncedQuery
                      ? 'Nothing matches that. Either it is too niche or nobody invented it yet.'
                      : activeTab === 'saved'
                        ? 'Nothing saved yet. Bookmark cards you swear you will read this weekend.'
                        : 'You cleared everything. Hit Sync to see what the internet invented in the last 30 days.'}
                  </p>
                  {activeTab !== 'saved' && !debouncedQuery && (
                    <button
                      type="button"
                      onClick={() => void handleSync()}
                      disabled={syncing}
                      className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      <ArrowsClockwise
                        size={15}
                        weight="bold"
                        className={syncing ? 'animate-spin' : ''}
                        aria-hidden="true"
                      />
                      <span>{syncing ? 'Syncing now...' : 'Sync live signals'}</span>
                    </button>
                  )}
                </section>
              ) : (
                <>
                  <div className="space-y-4">
                    {items.map((item) => (
                      <FeedCard
                        key={item.id}
                        item={item}
                        globalSimple={globalSimple}
                        onMarkStatus={(id, status) => void handleMarkStatus(id, status)}
                        onToggleBookmark={(id, next) => void handleToggleBookmark(id, next)}
                        onOpenDetail={setSelectedItem}
                        onNotify={notify}
                      />
                    ))}
                  </div>

                  <PaginationBar
                    pagination={pagination}
                    loading={loadingFeed}
                    onPageChange={handlePageChange}
                  />
                </>
              )}
            </main>

            <ScrollToTopButton visible={showScrollTop} onClick={scrollToTop} />

            <DetailSheet
              item={selectedItem}
              globalSimple={globalSimple}
              onClose={() => setSelectedItem(null)}
              onMarkStatus={(id, status) => void handleMarkStatus(id, status)}
              onToggleBookmark={(id, next) => void handleToggleBookmark(id, next)}
              onNotify={notify}
            />

            <SettingsSheet
              open={settingsOpen}
              onOpenChange={setSettingsOpen}
              settings={settings}
              runs={runs}
              platform={platform}
              pushEnabled={pushEnabled}
              pushBusy={pushBusy}
              pushError={pushError}
              onTogglePush={handleTogglePush}
              onTestPush={handleTestPush}
              onSaveWatchlist={handleSaveWatchlist}
              theme={theme}
              systemPrefersDark={systemPrefersDark}
              onThemeChange={setTheme}
              onLockDevice={() => void handleLockDevice()}
            />

            <ToastStack toasts={toasts} onDismiss={dismissToast} />
          </div>
        </ScrollPanel>
      )}
    </Tooltip.Provider>
  );
}
