import * as ScrollArea from '@radix-ui/react-scroll-area';
import type { ReactNode, RefObject } from 'react';

interface ScrollPanelProps {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
  orientation?: 'vertical' | 'horizontal' | 'both';
  viewportRef?: RefObject<HTMLDivElement | null>;
  onScroll?: (scrollTop: number) => void;
}

export function ScrollPanel({
  children,
  className = '',
  viewportClassName = '',
  orientation = 'vertical',
  viewportRef,
  onScroll,
}: ScrollPanelProps) {
  const showVertical = orientation === 'vertical' || orientation === 'both';
  const showHorizontal = orientation === 'horizontal' || orientation === 'both';

  return (
    <ScrollArea.Root type="hover" scrollHideDelay={500} className={`ww-scroll-root ${className}`}>
      <ScrollArea.Viewport
        ref={viewportRef}
        onScroll={onScroll ? (e) => onScroll(e.currentTarget.scrollTop) : undefined}
        className={`ww-scroll-viewport ${viewportClassName}`}
      >
        {children}
      </ScrollArea.Viewport>

      {showVertical && (
        <ScrollArea.Scrollbar orientation="vertical" className="ww-scrollbar ww-scrollbar-y">
          <ScrollArea.Thumb className="ww-scrollbar-thumb" />
        </ScrollArea.Scrollbar>
      )}

      {showHorizontal && (
        <ScrollArea.Scrollbar orientation="horizontal" className="ww-scrollbar ww-scrollbar-x">
          <ScrollArea.Thumb className="ww-scrollbar-thumb" />
        </ScrollArea.Scrollbar>
      )}

      {showVertical && showHorizontal && <ScrollArea.Corner className="bg-transparent" />}
    </ScrollArea.Root>
  );
}
