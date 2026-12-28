import { useCallback, useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'waitwhat-color-scheme';

function readStoredTheme(): ThemeChoice {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

function applyThemeMeta(choice: ThemeChoice): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', choice === 'system' ? 'light dark' : choice);
  }

  // Keep mobile PWA status-bar theme-color aligned with explicit Light/Dark overrides
  const existingOverride = document.querySelector('meta[name="theme-color"][data-ww-override="true"]');
  if (choice === 'system') {
    existingOverride?.remove();
  } else {
    const color = choice === 'dark' ? '#111110' : '#F9F8F4';
    if (existingOverride) {
      existingOverride.setAttribute('content', color);
    } else {
      const el = document.createElement('meta');
      el.setAttribute('name', 'theme-color');
      el.setAttribute('data-ww-override', 'true');
      el.setAttribute('content', color);
      document.head.appendChild(el);
    }
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeChoice>(readStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  const setTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    applyThemeMeta(next);
    try {
      if (next === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Theme still applies to current session even if storage is blocked
    }
  }, []);

  useEffect(() => {
    applyThemeMeta(theme);
  }, [theme]);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setThemeState(next);
        applyThemeMeta(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mql.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return { theme, setTheme, systemPrefersDark };
}
