import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKey } from '@phosphor-icons/react';

interface PinGateProps {
  usingDefaultPin: boolean;
  onUnlock: (pin: string) => Promise<void>;
}

export function PinGate({ usingDefaultPin, onUnlock }: PinGateProps) {
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pin.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onUnlock(pin.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nope. Try the PIN you actually set.');
      setPin('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh flex items-center justify-center px-5 py-10">
      <section
        aria-labelledby="pin-title"
        className="w-full max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 sm:p-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--accent)]">
            <LockKey size={20} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <h1 id="pin-title" className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              WaitWhat
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">Your personal tech radar. Prove it is actually you.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin-input" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Passcode
            </label>
            <input
              id="pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN goes here"
              className="h-12 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-base tracking-[0.22em] text-[var(--text-primary)] placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--accent)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !pin.trim()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{submitting ? 'Judging your PIN...' : 'Let me in'}</span>
            <ArrowRight size={16} weight="bold" aria-hidden="true" />
          </button>
        </form>

        {usingDefaultPin && (
          <p className="mt-5 border-t border-[var(--border-hairline)] pt-4 font-mono text-[11px] leading-relaxed text-[var(--text-muted)]">
            Local default PIN is <strong className="text-[var(--text-primary)]">1234</strong>. Probably change{' '}
            <code>APP_PIN</code> in <code>.dev.vars</code> before strangers find it.
          </p>
        )}
      </section>
    </main>
  );
}
