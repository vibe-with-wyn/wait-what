import { ArrowUp } from '@phosphor-icons/react';
import { HintTooltip } from './HintTooltip';

interface ScrollToTopButtonProps {
  visible: boolean;
  onClick: () => void;
}

export function ScrollToTopButton({ visible, onClick }: ScrollToTopButtonProps) {
  if (!visible) return null;

  return (
    <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-30">
      <HintTooltip label="Back to top" side="left">
        <button
          type="button"
          onClick={onClick}
          aria-label="Scroll back to top"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-md transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] cursor-pointer"
        >
          <ArrowUp size={18} weight="bold" aria-hidden="true" />
        </button>
      </HintTooltip>
    </div>
  );
}
