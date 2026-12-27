interface FeedSkeletonProps {
  count?: number;
}

export function FeedSkeleton({ count = 3 }: FeedSkeletonProps) {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading feed cards">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          {/* Meta header: category tag + platform/time + Confused? switch */}
          <div className="mb-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="ww-skeleton h-5 w-20 rounded-[4px]" />
              <div className="ww-skeleton h-4 w-28 rounded-[4px]" />
            </div>
            <div className="flex items-center gap-2">
              <div className="ww-skeleton h-4 w-16 rounded-[4px]" />
              <div className="ww-skeleton h-[22px] w-[38px] rounded-[6px]" />
            </div>
          </div>

          {/* Card title & summary */}
          <div className="space-y-2.5">
            <div className="ww-skeleton h-6 w-3/4 rounded-md" />
            <div className="ww-skeleton h-4 w-11/12 rounded-[4px]" />
            <div className="ww-skeleton h-4 w-5/6 rounded-[4px]" />
          </div>

          {/* Hype vs Reality 2-column tonal panels */}
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
              <div className="ww-skeleton h-3 w-16 rounded-[3px]" />
              <div className="ww-skeleton h-3.5 w-full rounded-[3px]" />
              <div className="ww-skeleton h-3.5 w-4/5 rounded-[3px]" />
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
              <div className="ww-skeleton h-3 w-20 rounded-[3px]" />
              <div className="ww-skeleton h-3.5 w-full rounded-[3px]" />
              <div className="ww-skeleton h-3.5 w-3/4 rounded-[3px]" />
            </div>
          </div>

          {/* Footer tags & action buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center gap-1.5">
              <div className="ww-skeleton h-5 w-14 rounded-[4px]" />
              <div className="ww-skeleton h-5 w-16 rounded-[4px]" />
              <div className="ww-skeleton h-5 w-12 rounded-[4px]" />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="ww-skeleton h-10 w-20 rounded-lg" />
              <div className="ww-skeleton h-10 w-10 rounded-lg" />
              <div className="ww-skeleton h-10 w-16 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
