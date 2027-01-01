import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  ArrowsClockwise,
  ArrowUpRight,
  BellRinging,
  Eye,
  EyeSlash,
  Tray,
  WarningCircle,
  WifiSlash,
} from '@phosphor-icons/react';
import { CategoryTabs } from './components/CategoryTabs';
import { FeedCard } from './components/FeedCard';
import { FeedSkeleton } from './components/FeedSkeleton';
import { FeedToolbar } from './components/FeedToolbar';
import { InstallWidget } from './components/InstallWidget';
import { PaginationBar } from './components/PaginationBar';
import { ScrollPanel } from './components/ScrollPanel';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { SplashLoader } from './components/SplashLoader';
import { ToastStack, type ToastMessage } from './components/ToastStack';
import { TopBar } from './components/TopBar';
import { useTheme } from './hooks/useTheme';

declare const __WW_APP_VERSION__: string;
const APP_VERSION = typeof __WW_APP_VERSION__ !== 'undefined' ? __WW_APP_VERSION__ : '1.0.1';
import { api, invalidateFeedCache, type ItemsQueryParams } from './lib/api';
import { preloadWaitWhat } from './lib/preload';
import {
  detectPlatform,
  disableWebPush,
  enableWebPush,
  getCurrentPushSubscription,
  watchServiceWorkerUpdates,
} from './lib/pushClient';
import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SortMode, SyncRun, TabKey } from './lib/types';
import {
  applyUserStateToItem,
  applyUserStateToItems,
  loadUserPreferences,
  loadUserState,
  saveUserPreferences,
  saveUserState,
  setItemKnownState,
  setItemSavedState,
  type UserPreferences,
  type UserState,
} from './lib/userState';

// Code-split heavy modal sheets so initial load only ships the feed shell
const DetailSheet = lazy(() => import('./components/DetailSheet').then((m) => ({ default: m.DetailSheet })));
const SettingsSheet = lazy(() => import('./components/SettingsSheet').then((m) => ({ default: m.SettingsSheet })));
const FeedbackSheet = lazy(() => import('./components/FeedbackSheet').then((m) => ({ default: m.FeedbackSheet })));

const DEFAULT_PAGE_SIZE = 6;
const DAILY_SYNC_LIMIT_MESSAGE =
  'Easy on the Sync button. Manual sync is capped at twice a day so nobody burns through the free Gemini tier by noon. Auto-sync still runs at 08:30 AM, and your two clicks reset at midnight (UTC+8).';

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
  const [bootDone, setBootDone] = useState(false);
  const [bootProgress, setBootProgress] = useState(10);
  const [bootStage, setBootStage] = useState('Warming up WaitWhat...');

  // Per-browser private state (Got it & Saved) and persisted UI preferences
  const initialUserState = useMemo(() => loadUserState(), []);
  const initialPrefs = useMemo(() => loadUserPreferences(), []);
  const userStateRef = useRef<UserState>(initialUserState);
  const initialPrefsRef = useRef<UserPreferences>(initialPrefs);

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [activeTab, setActiveTab] = useState<TabKey>(initialPrefs.activeTab);
  const [includeKnown, setIncludeKnown] = useState(initialPrefs.includeKnown);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<SortMode>(initialPrefs.sort);
  const [pageSize, setPageSize] = useState<number>(initialPrefs.pageSize);
  const [page, setPage] = useState(1);
  const [globalSimple, setGlobalSimple] = useState(initialPrefs.globalSimple);
  const [mutedTopics, setMutedTopics] = useState<string[]>(initialPrefs.mutedTopics);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [counts, setCounts] = useState<ItemCounts>(EMPTY_COUNTS);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [selectedItem, setSelectedItem] = useState<FeedItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [runs, setRuns] = useState<SyncRun[]>([]);

  const [pushEnabled, setPushEnabled] = useState(initialPrefs.pushEnabled);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);
  const skipInitialFetchRef = useRef(false);
  const itemsRef = useRef<FeedItem[]>(items);
  const selectedItemRef = useRef<FeedItem | null>(selectedItem);
  const detailHistoryPushedRef = useRef(false);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const feedAbortRef = useRef<AbortController | null>(null);

  itemsRef.current = items;
  selectedItemRef.current = selectedItem;

  const notify = useCallback(
    (input: string | Omit<ToastMessage, 'id'>) => {
      const id = toastIdRef.current++;
      const next: ToastMessage = typeof input === 'string' ? { id, text: input } : { id, ...input };
      setToasts((prev) => [...prev.filter((t) => t.text !== next.text).slice(-2), next]);
    },
    []
  );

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

  // Watch for newly deployed PWA Service Worker updates and prompt with a Refresh button
  useEffect(() => {
    return watchServiceWorkerUpdates((applyUpdate) => {
      notify({
        title: 'Fresh build ready',
        text: "A new WaitWhat update just deployed. Refresh so you are not staring at yesterday's code.",
        tone: 'warning',
        duration: 60000,
        action: {
          label: 'Refresh now',
          onClick: applyUpdate,
        },
      });
    });
  }, [notify]);

  // Zero-jank IntersectionObserver for Back-to-Top button (no per-frame React scroll listeners)
  useEffect(() => {
    const root = mainScrollRef.current;
    const sentinel = topSentinelRef.current;
    if (!root || !sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setShowScrollTop(!entry.isIntersecting);
      },
      { root, threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Track online/offline transitions for PWA status banner
  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => {
      setIsOffline(false);
      notify('Back online.');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [notify]);

  // Debounce search query so skeleton transitions stay smooth and page resets only once per settled query
  const prevDebouncedQueryRef = useRef(query);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      if (prevDebouncedQueryRef.current !== query) {
        prevDebouncedQueryRef.current = query;
        setPage(1);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  // Persist user UI preferences whenever they change so reloads never reset to defaults
  useEffect(() => {
    saveUserPreferences({ activeTab, includeKnown, sort, pageSize, globalSimple, pushEnabled, mutedTopics });
  }, [activeTab, includeKnown, sort, pageSize, globalSimple, pushEnabled, mutedTopics]);

  // Global boot sequence: preload feed, settings, fonts, and SW in parallel (zero waterfall)
  useEffect(() => {
    let active = true;

    function reconcilePush(hasSub: boolean) {
      if (!active) return;
      if (
        !hasSub &&
        initialPrefsRef.current.pushEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        // User previously opted in and permission is still granted: silently restore dropped push subscription
        void enableWebPush(platform.deviceLabel)
          .then(async () => {
            if (!active) return;
            setPushEnabled(true);
            const refreshed = await api.getSettings({ force: true }).catch(() => null);
            if (active && refreshed) {
              setSettings(refreshed.settings);
              setRuns(refreshed.runs);
            }
          })
          .catch(() => {
            if (active) setPushEnabled(false);
          });
      } else {
        setPushEnabled(hasSub);
      }
    }

    void (async () => {
      const boot = await preloadWaitWhat(initialPrefsRef.current, userStateRef.current, (pct, stage) => {
        if (!active) return;
        setBootProgress(pct);
        setBootStage(stage);
      });
      if (!active) return;

      if (boot.pushEnabled !== null) {
        reconcilePush(boot.pushEnabled);
      } else {
        // SW check timed out during splash: reconcile real browser subscription using the same helper
        void getCurrentPushSubscription()
          .then((sub) => reconcilePush(Boolean(sub)))
          .catch(() => {});
      }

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

      setBootDone(true);

      // Exit splash immediately once initial feed is ready so LCP is never artificially delayed
      setBootState('exiting');
      const exitDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150;
      setTimeout(() => {
        if (active) setBootState('ready');
      }, exitDelay);
    })();

    return () => {
      active = false;
    };
  }, []);

  const loadFeed = useCallback(
    async (targetPage = page, force = false, stateOverride?: UserState) => {
      const activeState = stateOverride ?? userStateRef.current;
      const isSavedTab = activeTab === 'saved';

      const reqParams: ItemsQueryParams = {
        category: activeTab,
        saved: isSavedTab,
        includeKnown,
        excludeIds: !isSavedTab && !includeKnown ? activeState.knownIds : undefined,
        includeIds: isSavedTab ? activeState.savedIds : undefined,
        knownIds: isSavedTab || includeKnown ? activeState.knownIds : undefined,
        savedIds: !isSavedTab ? activeState.savedIds : undefined,
        mutedTopics: mutedTopics.length > 0 ? mutedTopics : undefined,
        q: debouncedQuery,
        sort,
        page: targetPage,
        pageSize,
      };

      // Instant 0ms render from in-memory TTL cache without skeleton flicker or network request
      if (!force) {
        const cached = api.peekItemsCache(reqParams);
        if (cached) {
          setItems(applyUserStateToItems(cached.items, activeState));
          setPagination(cached.pagination);
          setCounts(cached.counts);
          setLoadingFeed(false);
          return;
        }
      }

      feedAbortRef.current?.abort();
      const controller = new AbortController();
      feedAbortRef.current = controller;

      setLoadingFeed(true);
      try {
        const res = await api.getItems(reqParams, { signal: controller.signal, force });
        if (controller.signal.aborted) return;
        setItems(applyUserStateToItems(res.items, activeState));
        setPagination(res.pagination);
        setCounts(res.counts);
        if (res.pagination.page !== targetPage) {
          setPage(res.pagination.page);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        notify(err instanceof Error ? err.message : 'Failed to load feed.');
      } finally {
        if (!controller.signal.aborted) {
          setLoadingFeed(false);
        }
      }
    },
    [activeTab, includeKnown, debouncedQuery, sort, pageSize, page, mutedTopics, notify]
  );

  const loadSettings = useCallback(async (force = false) => {
    try {
      const res = await api.getSettings({ force });
      setSettings(res.settings);
      setRuns(res.runs);
    } catch {
      // Non-fatal: keep existing settings view if offline
    }
  }, []);

  // Keep preferences & Got it / Saved state live-synced across open tabs
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === 'waitwhat-user-prefs-v1') {
        const next = loadUserPreferences();
        setActiveTab(next.activeTab);
        setIncludeKnown(next.includeKnown);
        setSort(next.sort);
        setPageSize(next.pageSize);
        setGlobalSimple(next.globalSimple);
        setPushEnabled(next.pushEnabled);
        setMutedTopics(next.mutedTopics);
      } else if (e.key === 'waitwhat-user-state-v1') {
        const nextState = loadUserState();
        userStateRef.current = nextState;
        invalidateFeedCache();
        setSelectedItem((prev) => (prev ? applyUserStateToItem(prev, nextState) : prev));
        void loadFeed(page, true, nextState);
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [loadFeed, page]);

  useEffect(() => {
    if (!bootDone) return;
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    void loadFeed(page);
  }, [bootDone, loadFeed, page]);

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
  }

  function handleSortChange(nextSort: SortMode) {
    setSort(nextSort);
    setPage(1);
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPage(1);
  }

  function handleToggleTopic(topicId: string) {
    setMutedTopics((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
    setPage(1);
  }

  function handleRestoreAllTopics() {
    setMutedTopics([]);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage === page || nextPage < 1 || nextPage > pagination.totalPages) return;
    setPage(nextPage);
    scrollToTop();
  }

  async function handleSync() {
    if (syncing) return;
    if (isOffline) {
      notify('You are offline. Reconnect to pull fresh signals.');
      return;
    }
    const limit = settings?.manualSyncLimit ?? 2;
    const used = settings?.manualSyncsToday ?? 0;
    if (settings && used >= limit) {
      notify({
        title: `Sync limit hit (${used}/${limit} today)`,
        text: DAILY_SYNC_LIMIT_MESSAGE,
        tone: 'warning',
        duration: 7000,
      });
      return;
    }

    setSyncing(true);
    try {
      const res = await api.syncNow();
      if (res.limitReached) {
        setSettings((prev) =>
          prev
            ? { ...prev, manualSyncsToday: res.manualSyncsToday, manualSyncLimit: res.manualSyncLimit }
            : prev
        );
        notify({
          title: `Sync limit hit (${res.manualSyncsToday}/${res.manualSyncLimit} today)`,
          text: res.note || DAILY_SYNC_LIMIT_MESSAGE,
          tone: 'warning',
          duration: 7000,
        });
        return;
      }
      notify(res.note || `Sync finished: ${res.itemsCreated} new card(s).`);
      setPage(1);
      await Promise.all([loadFeed(1, true), loadSettings(true)]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  const handleMarkStatus = useCallback(
    (id: number, status: 'new' | 'known') => {
      const prevState = userStateRef.current;
      const isKnown = status === 'known';
      if (prevState.knownIds.includes(id) === isKnown) return;

      const nextState = setItemKnownState(prevState, id, isKnown);
      saveUserState(nextState);
      userStateRef.current = nextState;
      invalidateFeedCache();

      const currentItems = itemsRef.current;
      const currentSelected = selectedItemRef.current;
      const targetItem =
        currentItems.find((it) => it.id === id) ?? (currentSelected?.id === id ? currentSelected : null);

      setSelectedItem((prev) => (prev?.id === id ? applyUserStateToItem(prev, nextState) : prev));

      if (targetItem) {
        const delta = isKnown ? -1 : 1;
        // Skip optimistic active-category decrement if viewing Saved while topics are muted (server reconciles)
        const skipActiveDelta = activeTab === 'saved' && mutedTopics.length > 0;
        setCounts((prev) => ({
          ...prev,
          all: skipActiveDelta ? prev.all : Math.max(0, prev.all + delta),
          [targetItem.category]: skipActiveDelta
            ? prev[targetItem.category]
            : Math.max(0, prev[targetItem.category] + delta),
          known: Math.max(0, prev.known - delta),
        }));
      }

      const removingFromPage = isKnown && !includeKnown && activeTab !== 'saved';
      if (removingFromPage) {
        const remaining = currentItems.filter((it) => it.id !== id);
        setItems(remaining);
        if (remaining.length === 0 && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        } else if (pagination.hasNext) {
          void loadFeed(page, true, nextState);
        } else {
          setPagination((prev) => {
            const totalItems = Math.max(0, prev.totalItems - 1);
            const totalPages = Math.max(1, Math.ceil(totalItems / prev.pageSize));
            return {
              ...prev,
              totalItems,
              totalPages,
              hasNext: prev.page < totalPages,
              hasPrev: prev.page > 1,
            };
          });
        }
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? applyUserStateToItem(it, nextState) : it)));
      }

      notify(
        isKnown
          ? 'Hidden on this device. WaitWhat will stop lecturing you about it.'
          : 'Back in your feed.'
      );
    },
    [includeKnown, activeTab, mutedTopics.length, page, pagination.hasNext, loadFeed, notify]
  );

  const handleToggleBookmark = useCallback(
    (id: number, next: boolean) => {
      const prevState = userStateRef.current;
      if (prevState.savedIds.includes(id) === next) return;

      const nextState = setItemSavedState(prevState, id, next);
      saveUserState(nextState);
      userStateRef.current = nextState;
      invalidateFeedCache();

      setSelectedItem((prev) => (prev?.id === id ? applyUserStateToItem(prev, nextState) : prev));
      setCounts((prev) => ({
        ...prev,
        saved: Math.max(0, prev.saved + (next ? 1 : -1)),
      }));

      if (!next && activeTab === 'saved') {
        const remaining = itemsRef.current.filter((it) => it.id !== id);
        setItems(remaining);
        if (remaining.length === 0 && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        } else if (pagination.hasNext) {
          void loadFeed(page, true, nextState);
        } else {
          setPagination((prev) => {
            const totalItems = Math.max(0, prev.totalItems - 1);
            const totalPages = Math.max(1, Math.ceil(totalItems / prev.pageSize));
            return {
              ...prev,
              totalItems,
              totalPages,
              hasNext: prev.page < totalPages,
              hasPrev: prev.page > 1,
            };
          });
        }
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? applyUserStateToItem(it, nextState) : it)));
      }

      notify(
        next ? 'Saved on this device for "later" (we both know what that means).' : 'Removed from saved.'
      );
    },
    [activeTab, page, pagination.hasNext, loadFeed, notify]
  );

  // Mobile Back button closes DetailSheet instead of exiting the PWA
  useEffect(() => {
    function onPopState() {
      if (selectedItemRef.current) {
        detailHistoryPushedRef.current = false;
        setSelectedItem(null);
      }
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleOpenDetail = useCallback((item: FeedItem) => {
    setSelectedItem(item);
    if (!detailHistoryPushedRef.current) {
      try {
        window.history.pushState({ waitwhatDetail: item.id }, '');
        detailHistoryPushedRef.current = true;
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedItem(null);
    if (detailHistoryPushedRef.current) {
      detailHistoryPushedRef.current = false;
      try {
        window.history.back();
      } catch {
        // Ignore history errors
      }
    }
  }, []);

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
      await loadSettings(true);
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
      const sub = await getCurrentPushSubscription();
      if (!sub) {
        notify('Turn Push notifications ON for this device first.');
        return;
      }
      const res = await api.sendTestPush(sub.endpoint);
      notify(res.note);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Test push failed.');
    } finally {
      setPushBusy(false);
    }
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

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-lg focus:border focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--text-primary)] focus:shadow-md"
      >
        Skip to main content
      </a>

      <ScrollPanel className="h-dvh w-full" viewportRef={mainScrollRef}>
        <div className="relative flex min-h-full flex-col">
          {/* Invisible 320px top sentinel observed by IntersectionObserver for Back-to-Top */}
          <div
            ref={topSentinelRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-80"
          />
          <TopBar
            query={query}
            onQueryChange={handleQueryChange}
            globalSimple={globalSimple}
            onGlobalSimpleChange={setGlobalSimple}
            syncing={syncing}
            onSync={() => void handleSync()}
            manualSyncsToday={settings?.manualSyncsToday}
            manualSyncLimit={settings?.manualSyncLimit}
            pushEnabled={pushEnabled}
            geminiStatus={settings?.geminiStatus ?? 'ok'}
            onOpenFeedback={() => setFeedbackOpen(true)}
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

          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 sm:px-6 focus:outline-none">
            {/* Offline mode notice */}
            {isOffline && (
              <div
                role="status"
                className="mb-4 flex items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-primary)]"
              >
                <WifiSlash size={16} weight="bold" className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>You are offline. Browsing cached cards (Simple Mode still works with zero network).</span>
              </div>
            )}

            {/* Compact status strip: Push prompt */}
            {!pushEnabled && !isOffline && (platform.supportsPush || platform.needsIosHomeScreen) && (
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
                  className="flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)] cursor-pointer"
                >
                  {includeKnown ? <Eye size={14} aria-hidden="true" /> : <EyeSlash size={14} aria-hidden="true" />}
                  <span>{includeKnown ? `Showing known (${counts.known})` : `Hide known (${counts.known})`}</span>
                </button>
              </div>
            )}

            {/* Active per-browser muted topics indicator */}
            {mutedTopics.length > 0 && activeTab !== 'saved' && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
                <span className="font-mono text-[11px]">
                  Hiding {mutedTopics.length} muted {mutedTopics.length === 1 ? 'topic' : 'topics'} in this browser.
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent)] cursor-pointer"
                  >
                    Manage topics
                  </button>
                  <button
                    type="button"
                    onClick={handleRestoreAllTopics}
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Restore all
                  </button>
                </div>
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
                      : mutedTopics.length > 0
                        ? 'Your muted topics hid every card in this view. Restore topics in Settings to bring them back.'
                        : 'You cleared everything. Hit Sync to see what the internet invented in the last 30 days.'}
                </p>
                {activeTab !== 'saved' && !debouncedQuery && mutedTopics.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleRestoreAllTopics}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <span>Restore all topics</span>
                  </button>
                ) : (
                  activeTab !== 'saved' &&
                  !debouncedQuery && (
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
                  )
                )}
              </section>
            ) : (
              <>
                <div className="space-y-4">
                  {items.map((item, idx) => (
                    <FeedCard
                      key={item.id}
                      item={item}
                      deferRender={idx >= 2}
                      globalSimple={globalSimple}
                      onMarkStatus={handleMarkStatus}
                      onToggleBookmark={handleToggleBookmark}
                      onOpenDetail={handleOpenDetail}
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

          <footer className="mx-auto mt-6 w-full max-w-4xl px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-[var(--border-hairline)] px-12 pt-3.5 text-center font-mono text-[11px] text-[var(--text-muted)]">
              <span>v{APP_VERSION} · End of the radar · Daily auto-sync {settings?.dailyCronLabel || '08:30 AM (UTC+8)'}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)] hover:decoration-[var(--accent)] cursor-pointer"
              >
                Report issue or suggest
              </button>
            </div>
          </footer>

          <ScrollToTopButton visible={showScrollTop} onClick={scrollToTop} />

          <Suspense fallback={null}>
            {selectedItem && (
              <DetailSheet
                item={selectedItem}
                globalSimple={globalSimple}
                onClose={handleCloseDetail}
                onMarkStatus={handleMarkStatus}
                onToggleBookmark={handleToggleBookmark}
                onNotify={notify}
              />
            )}
          </Suspense>

          <Suspense fallback={null}>
            {feedbackOpen && (
              <FeedbackSheet
                open={feedbackOpen}
                onOpenChange={setFeedbackOpen}
                platform={platform}
                theme={theme}
                isOffline={isOffline}
                onNotify={notify}
              />
            )}
          </Suspense>

          <Suspense fallback={null}>
            {settingsOpen && (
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
                theme={theme}
                systemPrefersDark={systemPrefersDark}
                onThemeChange={setTheme}
                mutedTopics={mutedTopics}
                onToggleTopic={handleToggleTopic}
                onRestoreAllTopics={handleRestoreAllTopics}
                onOpenFeedback={() => setFeedbackOpen(true)}
              />
            )}
          </Suspense>
        </div>
      </ScrollPanel>

      {/* Global overlays rendered outside ScrollPanel so they stay accessible even during SplashLoader */}
      <InstallWidget platform={platform} onNotify={notify} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </Tooltip.Provider>
  );
}
