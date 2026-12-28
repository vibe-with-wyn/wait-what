import * as Tooltip from '@radix-ui/react-tooltip';
import type { ReactElement } from 'react';

interface HintTooltipProps {
  label: string;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactElement;
}

export function HintTooltip({ label, shortcut, side = 'top', children }: HintTooltipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          sideOffset={6}
          collisionPadding={10}
          className="ww-tooltip z-[85] flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] shadow-md select-none"
        >
          <span>{label}</span>
          {shortcut && (
            <kbd className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
              {shortcut}
            </kbd>
          )}
          <Tooltip.Arrow className="fill-[var(--border-strong)]" width={8} height={4} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
