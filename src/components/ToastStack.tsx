import * as Toast from '@radix-ui/react-toast';
import { WarningCircle, X } from '@phosphor-icons/react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: number;
  title?: string;
  text: string;
  tone?: 'default' | 'warning';
  duration?: number;
  action?: ToastAction;
}

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  return (
    <Toast.Provider swipeDirection="right" duration={4000}>
      {toasts.map((toast) => {
        const isWarning = toast.tone === 'warning';
        return (
          <Toast.Root
            key={toast.id}
            open
            duration={toast.duration ?? (isWarning ? 7000 : 4000)}
            onOpenChange={(open) => {
              if (!open) onDismiss(toast.id);
            }}
            className={[
              'flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs shadow-md',
              isWarning
                ? 'border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
            ].join(' ')}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              {isWarning && (
                <WarningCircle
                  size={16}
                  weight="bold"
                  className="mt-0.5 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                {toast.title && (
                  <Toast.Title
                    className={[
                      'font-semibold',
                      isWarning ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    {toast.title}
                  </Toast.Title>
                )}
                <Toast.Description
                  className={[
                    'leading-relaxed',
                    toast.title ? 'text-[var(--text-secondary)]' : 'font-medium text-[var(--text-primary)]',
                  ].join(' ')}
                >
                  {toast.text}
                </Toast.Description>
                {toast.action && (
                  <div className="pt-1.5">
                    <Toast.Action asChild altText={toast.action.label}>
                      <button
                        type="button"
                        onClick={toast.action.onClick}
                        className="inline-flex h-8 items-center rounded-md bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
                      >
                        {toast.action.label}
                      </button>
                    </Toast.Action>
                  </div>
                )}
              </div>
            </div>
            <Toast.Close
              aria-label="Dismiss notification"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={15} weight="bold" aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      <Toast.Viewport
        aria-label="Notifications"
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none"
      />
    </Toast.Provider>
  );
}
