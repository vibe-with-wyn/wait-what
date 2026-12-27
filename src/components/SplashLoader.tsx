interface SplashLoaderProps {
  progress: number;
  stage: string;
  exiting: boolean;
}

export function SplashLoader({ progress, stage, exiting }: SplashLoaderProps) {
  const clamped = Math.max(8, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading WaitWhat, ${clamped} percent`}
      className={[
        'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 transition-all duration-200 ease-out',
        exiting ? 'pointer-events-none opacity-0 scale-[1.015]' : 'opacity-100 scale-100',
      ].join(' ')}
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        {/* Animated WaitWhat architectural emblem */}
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-sm">
          <svg
            viewBox="0 0 64 64"
            fill="none"
            className="h-14 w-14"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="10" fill="#111110" />
            <rect x="2.5" y="2.5" width="59" height="59" rx="8" stroke="#2B2823" strokeWidth="1.5" />
            <path
              d="M12 20L18.5 44L25.5 29L32.5 44L39 20"
              stroke="#F9F8F4"
              strokeWidth="4.4"
              strokeLinecap="square"
              strokeLinejoin="miter"
              className="ww-logo-w"
            />
            <path
              d="M44 21H52V31L48.5 33.5V37"
              stroke="#FF7849"
              strokeWidth="4.1"
              strokeLinecap="square"
              strokeLinejoin="miter"
              className="ww-logo-q"
            />
            <rect
              x="46.2"
              y="41.5"
              width="4.6"
              height="4.6"
              rx="1"
              fill="#FF7849"
              className="ww-logo-dot"
            />
          </svg>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">WaitWhat</h1>
        <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">oh great, another new term</p>

        {/* Architectural hairline progress bar (no capsule fill) */}
        <div className="mt-7 w-full">
          <div className="h-1 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-[2px] bg-[var(--accent)] transition-[width] duration-200 ease-out"
              style={{ width: `${clamped}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
            <span className="truncate pr-2">{stage}</span>
            <span className="shrink-0 text-[var(--text-muted)]">{clamped}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
