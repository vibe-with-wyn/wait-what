import * as Tabs from '@radix-ui/react-tabs';
import {
  BookmarkSimple,
  BookOpenText,
  ChatsCircle,
  Eye,
  EyeSlash,
  FlowArrow,
  Rows,
  TerminalWindow,
} from '@phosphor-icons/react';
import type { ItemCounts, TabKey } from '../lib/types';
import { HintTooltip } from './HintTooltip';

interface CategoryTabsProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  counts: ItemCounts;
  includeKnown: boolean;
  onToggleIncludeKnown: () => void;
}

const TAB_ITEMS: Array<{
  key: TabKey;
  label: string;
  icon: typeof Rows;
}> = [
  { key: 'all', label: 'All', icon: Rows },
  { key: 'skill', label: 'Skills', icon: TerminalWindow },
  { key: 'technique', label: 'Techniques', icon: FlowArrow },
  { key: 'term', label: 'Terms', icon: BookOpenText },
  { key: 'topic', label: 'Hot Topics', icon: ChatsCircle },
  { key: 'saved', label: 'Saved', icon: BookmarkSimple },
];

export function CategoryTabs({
  activeTab,
  onTabChange,
  counts,
  includeKnown,
  onToggleIncludeKnown,
}: CategoryTabsProps) {
  return (
    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        <Tabs.Root value={activeTab} onValueChange={(v) => onTabChange(v as TabKey)} className="min-w-0 flex-1">
          <Tabs.List
            aria-label="Feed categories"
            className="ww-tabs-scroller flex items-center gap-1 pb-px"
          >
            {TAB_ITEMS.map(({ key, label, icon: Icon }) => {
              const count = counts[key] ?? 0;
              const isActive = activeTab === key;
              return (
                <Tabs.Trigger
                  key={key}
                  value={key}
                  className={[
                    'group relative flex h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors cursor-pointer',
                    isActive
                      ? 'border-[var(--accent)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  ].join(' ')}
                >
                  <Icon
                    size={16}
                    weight={isActive ? 'duotone' : 'regular'}
                    className={
                      isActive
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                    }
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  <span
                    className={[
                      'font-mono text-[11px]',
                      isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    {count}
                  </span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
        </Tabs.Root>

        {activeTab !== 'saved' && (
          <HintTooltip
            label={includeKnown ? 'Hide items you already marked Got it' : 'Show items you marked Got it'}
            side="bottom"
          >
            <button
              type="button"
              onClick={onToggleIncludeKnown}
              className="hidden h-9 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:flex cursor-pointer"
            >
              {includeKnown ? (
                <Eye size={14} weight="regular" aria-hidden="true" />
              ) : (
                <EyeSlash size={14} weight="regular" aria-hidden="true" />
              )}
              <span>{includeKnown ? `Showing known (${counts.known})` : `Hide known (${counts.known})`}</span>
            </button>
          </HintTooltip>
        )}
      </div>
    </div>
  );
}
